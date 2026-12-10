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
