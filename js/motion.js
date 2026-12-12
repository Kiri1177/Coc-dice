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

// スマホ: チャット・ダイスツールの入力欄を押してキーボードが出たとき、画面全体が下にずれないよう、
// 「いま見えている範囲(visualViewport)」に画面の高さを合わせる。チャットログは、末尾を見ていたなら末尾のまま。
// 仕組み: キーボード中だけ <html class="kb-on"> を付け、--vvh(見える高さ)と --vvt(上のずれ)を渡す。見た目は css/fx.css の「kb-on」
export function initKeyboard(){
 const vv=window.visualViewport;if(!vv||typeof document==='undefined'||!document.documentElement)return;
 const root=document.documentElement;let on=false;
 const logs=()=>['clog','dlog'].map(i=>document.getElementById(i)).filter(Boolean);
 const typing=()=>{const a=document.activeElement;return !!a&&(a.id==='cinp'||a.id==='dinp')};
 const near=l=>l.scrollHeight-l.scrollTop-l.clientHeight<80;
 const apply=()=>{
  const want=window.innerWidth<=760&&typing()&&(window.innerHeight-vv.height>100);   // 100px以上縮んでいたら、キーボードが出ているとみなす
  const keep=logs().map(l=>[l,near(l)]);
  if(want){root.style.setProperty('--vvh',vv.height+'px');root.style.setProperty('--vvt',vv.offsetTop+'px');if(window.scrollY>0)window.scrollTo(0,0)}   // ページ自体が動いていたら戻す(動いたままだと、上の部品が、ずれて見える)
  if(want!==on){on=want;root.classList.toggle('kb-on',want)}
  keep.forEach(([l,n])=>{if(n)l.scrollTop=1e9})};   // 高さが変わっても、末尾を見ていたなら末尾のまま
 vv.addEventListener('resize',apply);vv.addEventListener('scroll',apply);
 document.addEventListener('focusin',apply);
 document.addEventListener('focusout',()=>setTimeout(apply,60))}
