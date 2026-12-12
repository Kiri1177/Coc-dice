// 動き(ユーザー指示: 画面の切り替え・ダイスの出目・数値の変化。配色と特殊効果は変えない)。CSSの動きの本体は css/fx.css
const reduce=()=>{try{return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}};
const seen={};
// 数値の表示。値が変わったときだけ、前の値から新しい値まで数え直す。表示は、まず正しい値にしてから動かす(途中で止まっても、正しい値が残る)
export function tweenNum(el,key,v,fmt){const f=fmt||String,old=seen[key];seen[key]=v;el.textContent=f(v);
 if(typeof v!=='number'||typeof old!=='number'||old===v||reduce()||typeof requestAnimationFrame!=='function')return;
 el.className=((el.className||'')+' num-pop').trim();
 const t0=typeof performance!=='undefined'?performance.now():Date.now(),dur=420;
 const step=t=>{const p=Math.min(1,Math.max(0,((t||t0)-t0)/dur));el.textContent=f(p>=1?v:Math.round(old+(v-old)*(1-Math.pow(1-p,3))));if(p<1)requestAnimationFrame(step)};
 requestAnimationFrame(step)}

// タッチ操作の端末(スマホ・タブレット)か。Enterキーの扱いを変えるために使う(スマホには Shift+Enter が無いので、Enterを改行にする)
export const isTouch=()=>!!(window.matchMedia&&window.matchMedia('(hover: none) and (pointer: coarse)').matches);
// 入力欄(textarea)を、改行したぶん、最大 max px まで縦に伸ばす。戻すときは、el.style.height='' にする
export function autoGrow(el,max){if(!el||!el.addEventListener)return;const m=max||120;
 el.addEventListener('input',()=>{el.style.height='';const h=el.scrollHeight;if(h>el.clientHeight+1)el.style.height=Math.min(h+2,m)+'px'})}

// ダイスの「間」: 出目を計算してから、結果を見せるまでの時間(ms)。この間は「ダイスを振っています…」と、振った人の名前だけを見せる
export const ROLL_MS=800;

// スマホ: チャット・ダイスツールの入力欄を押してキーボードが出たとき、画面が勝手にずれるのを抑え、上のボタンを画面の上部に保つ。
// iPhone は、入力欄を押すと OS が画面(見えている範囲)を勝手に動かす。イベントを待つと追いつかないので、
//   ① 入力欄にいる間と、キーボードを閉じたあとしばらくは、毎フレーム「見えている範囲(visualViewport)」を読み直して追う
//   ② 見えている範囲の上端のずれ(--vvt)は、スマホ幅では、キーボードの判定に関係なく常に css へ渡す(画面固定のボタンが、いつも上部に出る)
//   ③ キーボードが出ている間(<html class="kb-on">)は、ページ自体のスクロールを止め、動いていたら先頭に戻す
// 見た目は css/fx.css の「kb-on」。実機で確かめるときは、アドレスの最後に ?kbdebug=1 を付けると、数値が画面に出る
export const KB_VER=4;
export function initKeyboard(){
 if(typeof document==='undefined'||!document.documentElement)return;
 let on=false;   // キーボード中(スマホ幅で、チャット・ダイスの入力欄にいる間)
 // ---- 指のドラッグで、部屋ごと動かない ----
 // 動かせるのは、スクロールできる要素(チャットログ・ツールの欄など)の中だけ。それ以外(上のバー・入力欄まわり・ログの端でさらに引っぱる)は、ページが動いてしまうので、受け付けない。
 // 対象: スマホ幅で、チャット・ダイスの部屋の中、またはキーボード中。横の動き・2本指(拡大)には触らない
 let tx=0,ty=0;
 const scrollable=el=>{const cs=window.getComputedStyle?window.getComputedStyle(el):null,oy=cs?cs.overflowY:'';return (oy==='auto'||oy==='scroll')&&el.scrollHeight>el.clientHeight+1};
 const inRoom=el=>!!(el&&el.closest&&el.closest('#chat-layout,#dice-layout'));
 document.addEventListener('touchstart',e=>{const t=e.touches&&e.touches[0];if(t){tx=t.clientX;ty=t.clientY}},{passive:true});
 document.addEventListener('touchmove',e=>{
  if(window.innerWidth>760||!e.touches||e.touches.length!==1||!(on||inRoom(e.target)))return;
  const t=e.touches[0],dx=t.clientX-tx,dy=t.clientY-ty;if(Math.abs(dx)>Math.abs(dy))return;
  let el=e.target;while(el&&el!==document.body&&el!==document.documentElement&&!scrollable(el))el=el.parentElement;
  if(!el||el===document.body||el===document.documentElement){e.preventDefault();return}   // スクロールできる所が無い=ページを動かそうとしている
  if((dy>0&&el.scrollTop<=0)||(dy<0&&el.scrollTop+el.clientHeight>=el.scrollHeight-1))e.preventDefault()   // 端でさらに引っぱると、ページが動くので止める
 },{passive:false});
 const vv=window.visualViewport;if(!vv)return;
 const root=document.documentElement,raf=typeof requestAnimationFrame==='function'?requestAnimationFrame:null;let lastT=null,lastH=null,rafId=0,idleUntil=0;
 const logs=()=>['clog','dlog'].map(i=>document.getElementById(i)).filter(Boolean);
 const typing=()=>{const a=document.activeElement;return !!a&&(a.id==='cinp'||a.id==='dinp')};
 const lastCH=new Map();   // ログごとの、前に見た高さ
 // ログの高さが変わったとき(キーボードで縮む・閉じて戻る)だけ、下の端に見えていた発言が、そのまま下の端に残るよう、スクロール位置をずらす。
 // (前の版は、毎フレーム「末尾の近くなら末尾へ戻す」としていたため、下の端から上へスクロールしようとしても引き戻され、スクロールできなかった)
 const anchor=()=>logs().forEach(l=>{const ch=l.clientHeight,p=lastCH.get(l);lastCH.set(l,ch);if(!p||!ch||p===ch)return;l.scrollTop=Math.max(0,l.scrollTop+(p-ch))});
 const nowMs=()=>(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
 const dbg=/[?&]kbdebug\b/.test((window.location&&window.location.search)||'');let dbgEl=null;
 const showDbg=()=>{if(!dbg||!document.body||!document.createElement)return;
  if(!dbgEl){dbgEl=document.createElement('div');dbgEl.style.cssText='position:fixed;left:4px;top:60px;z-index:9999;font:11px/1.4 ui-monospace,monospace;background:rgba(0,0,0,.8);color:#7f7;padding:4px 6px;pointer-events:none;white-space:pre;translate:0 var(--vvt,0px)';document.body.append(dbgEl)}
  dbgEl.textContent='kb v'+KB_VER+' '+(on?'ON':'off')+'\nvv h='+Math.round(vv.height)+' top='+Math.round(vv.offsetTop)+'\ninner h='+Math.round(window.innerHeight)+' w='+Math.round(window.innerWidth)+'\nscrollY='+Math.round(window.scrollY||0)+' typing='+typing()};
 const apply=()=>{
  const mobile=window.innerWidth<=760,top=mobile?Math.round(vv.offsetTop):0;
  if(top!==lastT){lastT=top;root.style.setProperty('--vvt',top+'px')}   // ②
  const want=mobile&&typing();   // スマホ幅で、チャット・ダイスの入力欄にいる間。キーボードが出たかを高さで判定すると、iPhoneで外れて、ルーム名の行などが動かなかった(ユーザー報告)ため、判定しない。キーボードが無ければ、見える高さ=ふだんの高さなので、害はない
  if(want){const h=Math.round(vv.height);if(h!==lastH){lastH=h;root.style.setProperty('--vvh',h+'px')}}
  if(want!==on){on=want;root.classList.toggle('kb-on',want)}
  if(on&&window.scrollY>0)window.scrollTo(0,0);   // ③ ページ自体が動いていたら戻す
  anchor();   // 押す前に見ていた位置を保つ
  showDbg()};
 const loop=()=>{rafId=0;apply();if(typing()||on||nowMs()<idleUntil)rafId=raf(loop)};   // ① 毎フレーム
 const kick=(ms)=>{idleUntil=Math.max(idleUntil,nowMs()+(ms||800));if(raf&&!rafId)rafId=raf(loop)};
 const go=()=>{apply();kick()};
 vv.addEventListener('resize',go);vv.addEventListener('scroll',go);
 document.addEventListener('focusin',go);
 document.addEventListener('focusout',()=>{setTimeout(apply,60);kick(1000)});   // 閉じるアニメーションの間も追う
 window.addEventListener&&window.addEventListener('resize',go);apply()}
