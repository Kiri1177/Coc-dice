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
 const vv=window.visualViewport;if(!vv||typeof document==='undefined'||!document.documentElement)return;
 const root=document.documentElement,raf=typeof requestAnimationFrame==='function'?requestAnimationFrame:null;let on=false,lastT=null,lastH=null,rafId=0,idleUntil=0;
 const logs=()=>['clog','dlog'].map(i=>document.getElementById(i)).filter(Boolean);
 const typing=()=>{const a=document.activeElement;return !!a&&(a.id==='cinp'||a.id==='dinp')};
 const near=l=>l.scrollHeight-l.scrollTop-l.clientHeight<80;
 const nowMs=()=>(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
 const dbg=/[?&]kbdebug\b/.test((window.location&&window.location.search)||'');let dbgEl=null;
 const showDbg=()=>{if(!dbg||!document.body||!document.createElement)return;
  if(!dbgEl){dbgEl=document.createElement('div');dbgEl.style.cssText='position:fixed;left:4px;top:60px;z-index:9999;font:11px/1.4 ui-monospace,monospace;background:rgba(0,0,0,.8);color:#7f7;padding:4px 6px;pointer-events:none;white-space:pre;translate:0 var(--vvt,0px)';document.body.append(dbgEl)}
  dbgEl.textContent='kb v'+KB_VER+' '+(on?'ON':'off')+'\nvv h='+Math.round(vv.height)+' top='+Math.round(vv.offsetTop)+'\ninner h='+Math.round(window.innerHeight)+' w='+Math.round(window.innerWidth)+'\nscrollY='+Math.round(window.scrollY||0)+' typing='+typing()};
 const apply=()=>{
  const mobile=window.innerWidth<=760,top=mobile?Math.round(vv.offsetTop):0;
  if(top!==lastT){lastT=top;root.style.setProperty('--vvt',top+'px')}   // ②
  const want=mobile&&typing();   // スマホ幅で、チャット・ダイスの入力欄にいる間。キーボードが出たかを高さで判定すると、iPhoneで外れて、ルーム名の行などが動かなかった(ユーザー報告)ため、判定しない。キーボードが無ければ、見える高さ=ふだんの高さなので、害はない
  const keep=logs().map(l=>[l,near(l)]);
  if(want){const h=Math.round(vv.height);if(h!==lastH){lastH=h;root.style.setProperty('--vvh',h+'px')}}
  if(want!==on){on=want;root.classList.toggle('kb-on',want)}
  if(on&&window.scrollY>0)window.scrollTo(0,0);   // ③ ページ自体が動いていたら戻す
  keep.forEach(([l,n])=>{if(n)l.scrollTop=1e9});   // 高さが変わっても、末尾を見ていたなら末尾のまま
  showDbg()};
 const loop=()=>{rafId=0;apply();if(typing()||on||nowMs()<idleUntil)rafId=raf(loop)};   // ① 毎フレーム
 const kick=(ms)=>{idleUntil=Math.max(idleUntil,nowMs()+(ms||800));if(raf&&!rafId)rafId=raf(loop)};
 const go=()=>{apply();kick()};
 vv.addEventListener('resize',go);vv.addEventListener('scroll',go);
 document.addEventListener('focusin',go);
 document.addEventListener('focusout',()=>{setTimeout(apply,60);kick(1000)});   // 閉じるアニメーションの間も追う
 window.addEventListener&&window.addEventListener('resize',go);apply()}
