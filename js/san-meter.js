// サイト内SAN値メーターと「画面侵食」演出。状態は localStorage('coc_san') に保存。
const KEY='coc_san';
const $=i=>document.getElementById(i);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const st={cur:65,max:65,fx:!reduced};
try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(r&&typeof r==='object'){const m=+r.max>0?+r.max:65;st.max=m;st.cur=Math.max(0,Math.min(m,Number.isFinite(+r.cur)?+r.cur:m));if(typeof r.fx==='boolean')st.fx=r.fx}}catch(e){}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const d=k=>1+Math.floor(Math.random()*k);
// 段階: 0=通常 / 1=SAN40-59 / 2=SAN20-39 / 3=SAN1-19 / 4=SAN0
const stage=()=>st.cur<=0?4:st.cur<=19?3:st.cur<=39?2:st.cur<=59?1:0;
export const getSan=()=>st.cur;
export const getFx=()=>st.fx;
export const rollLoss=k=>d(k);
let deadT=[],gTimer=null;

function apply(){repair();const b=document.body.classList;[1,2,3,4].forEach(i=>b.remove('san-'+i));const s=stage();if(s)b.add('san-'+s);b.toggle('fx-off',!st.fx);
 document.body.style.setProperty('--red',Math.max(0,Math.min(1,(30-st.cur)/30)).toFixed(3));   // 赤い縁・彩度低下の強さ(SAN30で0 → SAN0で1)
 document.body.style.setProperty('--dark',Math.max(0,Math.min(1,(45-st.cur)/45)).toFixed(3));   // 四隅の暗さ(SAN45で0 → SAN0で1)
 $('sanCur').textContent=st.cur;$('sanMax').textContent=st.max;$('sanRescue').hidden=st.cur>0||st.fx;   // 画面荒れON中は演出側のボタン/メーターのメニューがあるので出さない。OFFのとき(演出なし)だけ、SAN0で出す
 
 document.querySelectorAll('[data-san-fx]').forEach(c=>{c.checked=st.fx});
 document.querySelectorAll('[data-san-state]').forEach(p=>{p.textContent='現在 SAN '+st.cur+' / '+st.max});
 document.dispatchEvent(new CustomEvent('san:change'))}
function flash(n){const f=$('sanFlash');f.textContent='−'+n;f.classList.remove('go');void f.offsetWidth;f.classList.add('go')}
// SAN 0 の演出: ノイズが画面全体に広がる → 固まる → 急に落ちて真っ暗 → 文字が荒れながら現れる
const DEAD_TEXT='探索者は深淵に呑まれた';
const GL=['▓','▒','░','█','◆','■','●','縺','繧','繝','蜷','蛹','荳','蠎','譁','螟','譛','蜉'];
const rg=()=>GL[Math.floor(Math.random()*GL.length)];
const rr=(a,b)=>a+Math.random()*(b-a);
const SPREAD=3600,FREEZE=3800,CRASH=4700,P2=5600,END=P2+7000;   // ms
function hideDead(){deadT.forEach(clearTimeout);deadT=[];const e=$('dead');e.hidden=true;e.className='';$('deadT').classList.remove('gx');$('deadBars').textContent='';document.body.classList.remove('dead-play')}
// ノイズがじわじわ激しくなり、最後に画面を覆い尽くす(本物の砂嵐: 低解像度の乱数画像を毎フレーム描き直して拡大表示)
//  p(激化の度合い)= (経過/SPREAD)^2.2 …最初はゆっくり、後半ほど一気に。
//  粒の数(cover)・明るさ(amp)・色つきの粒(col)・走査線とロール(--p)がすべて p に連動し、p≥0.8 で隙間なく覆う
const NW=480,NH=270,FRAME=50;
const intensity=t=>Math.min(1,Math.pow(Math.max(0,t)/SPREAD,2.2));
function staticLoop(){const cv=$('deadNoise'),e=$('dead');cv.width=NW;cv.height=NH;const ctx=cv.getContext('2d');if(!ctx)return;const img=ctx.createImageData(NW,NH),d=img.data;let t=0;
 (function frame(){const p=intensity(t),cover=Math.min(1,p*1.25),amp=.35+.65*p,col=Math.max(0,(p-.45)/.55),a0=Math.round(110+145*p);
  for(let i=0,o=0;i<NW*NH;i++,o+=4){
   if(Math.random()<cover){const v=Math.round(40+Math.random()*215*amp);
    if(Math.random()<col*.45){d[o]=Math.random()*255;d[o+1]=Math.random()*255;d[o+2]=Math.random()*255}else{d[o]=d[o+1]=d[o+2]=v}
    d[o+3]=cover>=1?255:a0}
   else d[o+3]=0}
  ctx.putImageData(img,0,0);e.style.setProperty('--p',p.toFixed(3));
  t+=FRAME;if(t<=FREEZE)deadT.push(setTimeout(frame,FRAME))})()}   // FREEZE で止まる = 最後の砂嵐のまま固まる
// 画面の横帯を数本、一瞬だけ不規則にずらす
function tear(n){const box=$('deadBars');box.textContent='';
 for(let i=0;i<n;i++){const d=document.createElement('div');d.className='bar';d.style.setProperty('top',rr(0,96).toFixed(1)+'%');d.style.setProperty('height',rr(1,9).toFixed(1)+'%');d.style.setProperty('transform','translateX('+rr(-35,35).toFixed(1)+'vw)');box.append(d)}
 deadT.push(setTimeout(()=>{box.textContent=''},rr(70,130)))}
// 文字化けのまま1文字ずつ、不規則なタイミングで正体を現す。赤い「呑まれた」は一度現れたあと、2回ぶれる
function decode(sp){const lock=sp.map((_,i)=>600+i*120+Math.random()*280),last=Math.max(...lock)+500;let T=0;
 (function step(){sp.forEach((s,i)=>{const L=lock[i],red=i>=7,bad=T<L||(red&&((T>=L&&T<L+80)||(T>=L+220&&T<L+290)));s.textContent=bad?rg():DEAD_TEXT[i]});
  T+=60;if(T<=last)deadT.push(setTimeout(step,60))})()}
// 文字と画面が一瞬ガタッとずれる
function jolt(){const t=$('deadT');t.classList.add('gx');t.style.setProperty('--dx',rr(-14,14).toFixed(1)+'px');tear(Math.floor(rr(2,5)));deadT.push(setTimeout(()=>t.classList.remove('gx'),rr(80,150)))}
function showDead(){if(!st.fx)return;hideDead();const e=$('dead'),t=$('deadT'),at=(ms,f)=>deadT.push(setTimeout(f,ms));
 t.textContent='';const sp=[...DEAD_TEXT].map((ch,i)=>{const s=document.createElement('span');s.textContent=rg();s.dataset.i=String(i);if(i>=7)s.className='r';t.append(s);return s});
 document.body.classList.add('dead-play');e.hidden=false;e.style.setProperty('--p','0');
 staticLoop();
 [300,700,1050,1350,1650,1900,2150,2400,2600,2800,3000,3200,3400].forEach((ms,i)=>{at(ms,()=>burst(i%2?'warp':'chroma'));at(ms+60,()=>tear(1+Math.floor(intensity(ms)*5)))});   // 激しくなるほど背後のページも崩れ、横帯が増える
 at(FREEZE,()=>e.classList.add('frz'));                 // 固まる
 at(CRASH,()=>e.classList.add('crash'));                // 急に真っ暗(落ちる)
 at(P2,()=>{e.classList.add('p2');decode(sp);tear(5);at(140,()=>tear(4));at(310,()=>tear(5))});
 let j=P2+1500;(function sched(){j+=rr(450,1300);if(j<END-1200){at(j,jolt);sched()}})();
 at(END,()=>{e.classList.add('off');at(380,hideDead)})}
export function sanLoss(n){n=Math.min(Math.max(0,n|0),st.cur);if(!n)return 0;const prev=st.cur;st.cur-=n;persist();apply();flash(n);if(prev>0&&st.cur===0)showDead();return n}
export function resetSan(){st.cur=st.max;persist();hideDead();apply()}
// 自分の記録の部屋のコマンド用: SANを直接書き換える。0になればSAN0演出、減ればノイズの閃き、0から上げれば演出を止める。実際の値を返す
export function editSan(n){const prev=st.cur;st.cur=Math.max(0,Math.min(st.max,n|0));persist();apply();if(st.cur>0)hideDead();else if(prev>0)showDead();if(st.cur<prev)flash(prev-st.cur);return st.cur}
export function setSan(n){st.cur=Math.max(0,Math.min(st.max,n|0));persist();hideDead();apply()}   // 分岐点に戻るとき、その地点に合うSAN値にする
// ダイスの結果文字列にファンブルが含まれていたらSANを1D3減らす
export function checkFumble(cmd,res){if(typeof res!=='string'||/^\s*(help|発狂表)\s*$/i.test(cmd))return 0;return /致命的失敗|ファンブル/.test(res)?sanLoss(d(3)):0}

// 操作パネル(右下メーターのポップアップと「設定」の両方に同じものを置く)
export function mountControls(el){const w=document.createElement('div');w.className='san-ctl';
 w.innerHTML='<h3>SAN値・演出</h3><p class="muted small" data-san-state></p><p class="warn small">※点滅・ノイズ・色ずれを含みます。光の刺激で気分が悪くなる方は、エフェクトをOFFにしてください。</p><div class="ctl"><button class="ghost" type="button" data-san-act="reset">SAN値全回復(リセット)</button><label class="chk"><input type="checkbox" data-san-fx> 画面荒れエフェクト</label><button class="ghost" type="button" data-san-act="intro">導入演出をもう一度見る</button></div>';el.append(w);apply()}
function pop(o){$('sanPop').hidden=!o;$('sanMeter').setAttribute('aria-expanded',String(o))}

// --- 画面荒れ(SAN40以下で文字・枠が一瞬グリッチ) ---
const GARB='▓▒░█#@%&§¶ｱｲｳｴｵ縺繧ｼ';
const garble=t=>[...t].map(c=>/\s/.test(c)||Math.random()>.55?c:GARB[Math.floor(Math.random()*GARB.length)]).join('');
const pick=sel=>{const a=[...document.querySelectorAll('.view:not([hidden]) :is('+sel+')')];return a.length?a[Math.floor(Math.random()*a.length)]:null};
const hit=new WeakSet();
// 文字化け中の文字は保存してある元の文字から必ず戻す(同じ要素に重ねて当たっても、化けた文字を「元」と取り違えない)
function repair(){document.querySelectorAll('[data-gl0]').forEach(e=>{e.textContent=e.dataset.gl0;delete e.dataset.gl0;e.classList.remove('gl-hit');hit.delete(e)})}
function hitText(){const els=[...document.querySelectorAll('.view:not([hidden]) :is(h1,h2,h3,h4,.sub,.lead,.card p,.scn p,.sb-item span)')].filter(e=>!e.id&&!e.children.length&&e.textContent.trim().length>1&&!hit.has(e)&&e.dataset.gl0===undefined);
 if(!els.length)return;const e=els[Math.floor(Math.random()*els.length)],o=e.textContent;hit.add(e);e.dataset.gl0=o;e.textContent=garble(o);e.classList.add('gl-hit');
 setTimeout(()=>{if(e.dataset.gl0!==undefined){e.textContent=e.dataset.gl0;delete e.dataset.gl0}e.classList.remove('gl-hit');hit.delete(e)},110+Math.random()*140)}
function hitBox(){const e=pick('.card,.panel,.cat,.san-card,.scn article,.msg');if(!e)return;e.classList.add('gl-box');setTimeout(()=>e.classList.remove('gl-box'),160)}
// 色ずれ(chroma)・波打つ歪み(warp)を一瞬だけ画面全体にかける
export function burst(kind){const mn=document.querySelector('main');if(!mn)return;const c='fx-'+kind;mn.classList.add(c);let n=0;
 const t=setInterval(()=>{if(kind==='warp'){const T=$('warpT');if(T){T.setAttribute('seed',String(1+Math.floor(Math.random()*90)));T.setAttribute('baseFrequency',(0.002+Math.random()*0.006).toFixed(4)+' '+(0.02+Math.random()*0.05).toFixed(4))}}
  if(++n>=5){clearInterval(t);mn.classList.remove(c)}},70)}
function tick(){repair();const s=stage();let wait=4000+Math.random()*4000;
 if(st.fx&&!document.hidden&&s>=1){
  if(s===1){if(Math.random()<.25)burst('chroma');wait=6000+Math.random()*6000}
  else if(s===2){for(let i=0;i<2;i++)hitText();if(Math.random()<.45)hitBox();if(Math.random()<.5)burst('chroma');wait=1800+Math.random()*2400}
  else{for(let i=0;i<3;i++)hitText();if(Math.random()<.8)hitBox();burst(Math.random()<.7?'warp':'chroma');wait=900+Math.random()*1500}}
 gTimer=setTimeout(tick,wait)}

export function init(){mountControls($('sanPop'));
 $('sanMeter').addEventListener('click',e=>{e.stopPropagation();pop($('sanPop').hidden)});
 document.addEventListener('click',e=>{if(!$('sanPop').hidden&&!e.target.closest('#sanPop'))pop(false);
  const b=e.target.closest('[data-san-act]');if(!b)return;
  if(b.dataset.sanAct==='reset')resetSan();
  if(b.dataset.sanAct==='intro'){pop(false);document.dispatchEvent(new CustomEvent('intro:play'))}});
 document.addEventListener('change',e=>{if(e.target.matches&&e.target.matches('[data-san-fx]')){st.fx=!!e.target.checked;persist();apply();if(!st.fx){hideDead()}}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){pop(false);if(!$('dead').hidden)hideDead()}});
 $('sanRescue').addEventListener('click',resetSan);$('deadReset').addEventListener('click',resetSan);
 apply();tick()}
