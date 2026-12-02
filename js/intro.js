// 導入演出(英語版)
//  起動ログ → "Press any key to continue . . ." で待機 → tree C:\ 風のコードが高速で流れる
//  → コードは流れたまま画面が暗くなり、完全な暗闇で止まる → ビルドログが流れ、ホームが部品ごとに組み上がる
// 初回アクセスか、設定からの再生時のみ。QUICK START でいつでも即スキップできる。
const KEY='coc_intro';
const LINES=['> Booting investigation terminal...','> Connection to the abyss detected...','> Investigator ID check ........ MISMATCH','> WARNING: Sanity cannot be guaranteed.','> Establishing connection. Do not close your eyes.'];
const LOG=['> npm run build','[1/5] Resolving modules ........ done','[2/5] Compiling css/style.css ... ok','[3/5] Bundling js/bundle.js ..... ok','[4/5] Rendering components ...... ok','[5/5] Linking abyss ............. ok','Build complete. Starting site...'];
// ビルドログの素材
const DIRS=['src/core','src/ui','src/dice','src/chat','src/sheets','src/mythos','assets/fonts','assets/img','lib/vendor','lib/runtime'];
const FILES=['index','dice-core','help','san-meter','sheets','chat','scenarios','recruit','necronomicon','rlyeh','miskatonic','arkham','yog-sothoth','sanity','handout','keeper','investigator','session','theme','kadath'];
const EXT=['.js','.css','.json','.svg','.woff2','.map'];
// 組み上げ(ビルド)演出で順番に現れる部品
const SEL='.sb,.theme,.san-meter,main .view:not([hidden]) :is(.title,.sub,.ext,.card,.sec,.panel,.layout)';
const STREAM=3200;   // キー入力後、暗転が始まるまでの時間(ms)。この間にゆっくり→高速へ加速する
const FADE=2200;     // 暗くなっていく時間。この間もコードは流れ続ける
const HOLD=700;      // 完全な暗闇で止まる時間
const $=i=>document.getElementById(i);
const rnd=n=>Math.floor(Math.random()*n);
let T=[],playing=false,phase='';
const later=(f,ms)=>{T.push(setTimeout(f,ms))};
function mark(){try{localStorage.setItem(KEY,'1')}catch(e){}}
// すぐに終了(QUICK START / Esc)。演出の途中でも即座にホームへ
function finish(){T.forEach(clearTimeout);T=[];playing=false;phase='';mark();const el=$('intro');el.hidden=true;$('qs').hidden=false;el.classList.remove('tree','black','build','fadeout');
 $('introTree').textContent='';$('introBuild').textContent='';$('introHint').hidden=true;
 document.querySelectorAll('.bld').forEach(e=>e.classList.remove('bld','bld-in'));
 document.documentElement.classList.remove('intro-first');document.body.classList.remove('intro-on','building')}
// ビルドログ生成: 処理開始(START/INFO)→ 処理中(RUN/PROG/OK/WARN)の流れ。t は仮想経過時間(ms)
function makeLog(){let i=0,n=0;const total=2048,pick=a=>a[rnd(a.length)];
 const head=[['START','build pipeline v2.4.1 initiated'],['INFO','node v20.11.0 / win32-x64'],['INFO','loading build.config.js'],['INFO','mode = production'],['INFO','cleaning ./dist'],['OK','dist cleaned'],['INFO','resolving '+total+' modules'],['OK',total+' modules resolved'],['START','transform pass 1/3']];
 const ts=t=>{const m=Math.floor(t/60000),s=Math.floor(t%60000/1000),ms=Math.floor(t%1000);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(ms).padStart(3,'0')};
 const path=()=>pick(DIRS)+'/'+pick(FILES)+pick(EXT);
 return t=>{let tag,msg;
  if(i<head.length){[tag,msg]=head[i++]}
  else{n++;const k=((n-1)%total)+1;
   if(n%40===0){tag='PROG';const p=Math.floor(k/total*100);msg='['+'#'.repeat(Math.floor(p/5)).padEnd(20,'.')+'] '+p+'%  transform'}
   else if(n%97===0){tag='WARN';msg='unstable dependency: sanity@0.'+rnd(9)}
   else if(n%53===0){tag='OK';msg='chunk emitted: '+pick(FILES)+pick(EXT)+'  '+(rnd(900)/10+4).toFixed(1)+' kB'}
   else{tag='RUN';msg='processing '+path()+'  ('+String(k).padStart(4,'0')+'/'+total+')'}}
  return '['+ts(t)+'] ['+tag.padEnd(5)+'] '+msg}}
// 最初はゆっくり(約5行/秒)、徐々に追い上げて高速(約500行/秒)になる。暗転が完了するまで止まらない
function runTree(){phase='tree';$('qs').hidden=true;const el=$('intro'),pre=$('introTree'),g=makeLog(),buf=[];el.classList.add('tree');$('introHint').hidden=true;let tv=0,total=0,run=true;
 (function step(){if(!run)return;const p=Math.min(1,tv/3000),delay=Math.round(190*Math.pow(1-p,2)+14),k=1+Math.floor(p*p*7);
  for(let j=0;j<k;j++){buf.push(g(tv+Math.floor(j*delay/k)));total++}if(buf.length>70)buf.splice(0,buf.length-70);
  pre.textContent=buf.join('\n');pre.dataset.n=String(total);tv+=delay;later(step,delay)})();
 later(()=>{el.classList.add('black');later(()=>{run=false;later(build,HOLD)},FADE)},STREAM)}   // 暗転が完了するまで run=true のまま流れ続ける
// ブラックアウトが晴れる: ビルドログが流れ、ページの部品が1つずつ「ビルド」されて現れる
function build(){phase='build';const el=$('intro'),log=$('introBuild'),tg=[...document.querySelectorAll(SEL)],n=tg.length,shown=[];let k=0,li=0,fin=0;
 tg.forEach(e=>e.classList.add('bld'));document.body.classList.add('building');el.classList.add('build');
 const draw=()=>{const p=n?k/n:1,f=Math.round(p*24);log.textContent=shown.join('\n')+'\n['+'#'.repeat(f)+'.'.repeat(24-f)+'] '+Math.round(p*100)+'%'};
 const done=()=>{if(++fin===2)later(()=>{el.classList.add('fadeout');later(finish,800)},800)};
 const rev=()=>{if(k<n){tg[k++].classList.add('bld-in');draw();later(rev,170)}else done()};
 const lg=()=>{if(li<LOG.length){shown.push(LOG[li++]);draw();later(lg,240)}else done()};
 draw();later(rev,300);later(lg,100)}
function ready(){phase='ready';$('introTerm').textContent+='\nPress any key to continue . . . ';$('introHint').hidden=false}
function play(){if(playing)return;playing=true;phase='typing';const el=$('intro'),term=$('introTerm');
 el.hidden=false;$('qs').hidden=false;el.classList.remove('tree','black','build','fadeout');document.body.classList.add('intro-on');term.textContent='';$('introTree').textContent='';$('introBuild').textContent='';$('introHint').hidden=true;el.focus();
 let li=0;
 function line(){if(li>=LINES.length){later(ready,450);return}
  const s=LINES[li++];let i=0;
  (function ch(){term.textContent+=s[i++];
   if(i<s.length)later(ch,14+Math.random()*22);
   else{term.textContent+='\n';later(line,380)}})()}
 later(line,500)}
export function init(){
 const go=()=>{if(playing&&phase==='ready')runTree()};
 $('qs').addEventListener('click',finish);
 $('intro').addEventListener('pointerdown',e=>{if(e.target&&e.target.closest&&e.target.closest('#qs'))return;go()});   // クリック / タップ
 document.addEventListener('keydown',e=>{if(!playing)return;
  if(e.key==='Escape'){finish();return}
  if(e.target&&e.target.id==='qs')return;
  if(['Shift','Control','Alt','Meta','CapsLock','Tab'].includes(e.key))return;
  if(phase==='ready'){e.preventDefault();go()}});                                                                   // 何かのキー
 document.addEventListener('intro:play',play);
 let seen=null;try{seen=localStorage.getItem(KEY)}catch(e){}
 if(!seen){if(matchMedia('(prefers-reduced-motion: reduce)').matches){mark();document.documentElement.classList.remove('intro-first')}else play()}}
