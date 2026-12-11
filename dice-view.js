import {handle,S,cur,save,statMax,statCur} from './dice-core.js';
import {renderHelp} from './help.js';
import {checkFumble} from './san-meter.js';
import {fullName,avatarSpec,avatarNode,ownImg} from './profile.js';
import {tweenNum} from './motion.js';
import {ROLL_MS} from './motion.js';
const $=i=>document.getElementById(i);
const AB=['STR','CON','POW','DEX','APP','SIZ','INT','EDU'];
// 自分の入力には、チャットと同じ「アイコン 表示名(探索者の名前)」を付ける
function add(cls,t,who){const d=document.createElement('div');d.className='msg '+cls+' msg-in';d.textContent=t;   // 新しい発言・出目は、ふわっと出る(結果の文字は変えない)
 if(who){const w=document.createElement('div');w.className='who';w.textContent=who;w.prepend(avatarNode(avatarSpec(),{img:ownImg(),cls:'av-sm'}));d.prepend(w)}
 $('dlog').append(d);$('dlog').scrollTop=1e9;if(who&&window.lucide&&window.lucide.createIcons)window.lucide.createIcons()}
// ダイスの結果: 先に「振った人の名前 + ダイスを振っています…」を出し、少し間をおいて結果にする(すぐ返ると、誰の結果か分かりにくいため。名前は、結果のところに付ける)
function roll(r,who,done){const d=document.createElement('div');d.className='msg bot msg-in';
  const w=document.createElement('span');w.className='res-who';w.textContent=who+' の結果';
  const b=document.createElement('div');b.className='rolling';b.textContent='ダイスを振っています…';
  d.append(w,b);$('dlog').append(d);$('dlog').scrollTop=1e9;
  setTimeout(()=>{b.className='res-body';b.textContent=r;$('dlog').scrollTop=1e9;if(done)done()},ROLL_MS)}
function fillPc(){const s=$('dpc');s.textContent='';s.add(new Option('指定なし',-1));S.lib.forEach((c,i)=>s.add(new Option(c.name,i)));s.value=S.active}
function stat(){const b=$('dstat'),c=cur();b.textContent='';if(!c){b.textContent='探索者を選ぶか、「登録」で駒出力を貼ると使えます';return}
 const mx=statMax(c);['HP','MP','SAN'].forEach(k=>{const v=statCur(c,k),s=document.createElement('span');tweenNum(s,'dstat:'+(c.name||'')+':'+k,v,x=>k+' '+(x===undefined?'?':x)+(mx[k]===undefined?'':'/'+mx[k]));b.append(s)})}
// 能力値の表示値(6版は値、7版は%値)
function abil(c,k){const v=c.skills[k+'×5'];return v===undefined?undefined:(c.ver===7?v:v/5)}
function ref(){const box=$('dref'),c=cur();box.textContent='';
 if(!c){box.textContent='探索者を選ぶと、能力値と技能値がここに表示されます。';return}
 const ab=document.createElement('div');ab.className='ab';
 AB.forEach(k=>{const v=abil(c,k);if(v===undefined)return;const s=document.createElement('span'),b=document.createElement('b');b.textContent=v;s.append(k+' ',b);ab.append(s)});
 const f=document.createElement('input');f.placeholder='技能を絞り込む';f.setAttribute('aria-label','技能を絞り込む');
 const list=document.createElement('div');list.className='sklist';
 const draw=()=>{list.textContent='';const q=f.value.trim().toUpperCase();
  Object.keys(c.skills).filter(k=>!/×5$/.test(k)&&(!q||k.toUpperCase().includes(q))).forEach(k=>{const r=document.createElement('div'),a=document.createElement('span'),v=document.createElement('span');r.className='r';a.textContent=k;v.textContent=c.skills[k];r.append(a,v);list.append(r)})};
 f.addEventListener('input',draw);draw();box.append(ab,f,list)}
const closeMobile=()=>{if(innerWidth<=760){$('dice-layout').classList.remove('open');document.body.classList.remove('drawer')}};
function exec(v){add('me',v,fullName());
 if(v.toLowerCase()==='help'){$('dice-layout').classList.add('open');return}
 const r=handle(v);checkFumble(v,r);   // 計算・保存は、すぐ。見せるのだけ、少し間をおく
  if(r===null){add('bot','コマンドが見つかりません。右の「ツール」から入力サポートとコマンド一覧を開けます。');stat();ref();return}
  roll(r,fullName(),()=>{stat();ref()})}
function send(){const v=$('dinp').value.trim();if(!v)return;$('dinp').value='';exec(v)}
// 入力サポート: 型をセットしてカーソルを末尾に / 組み立てたコマンドをそのまま実行
function use(p){const i=$('dinp');i.value=p;closeMobile();i.focus();try{i.setSelectionRange(p.length,p.length)}catch(e){}}
function run(c){closeMobile();exec(c)}
export function init(){renderHelp($('helpDice'),{use,run});fillPc();stat();ref();
 document.addEventListener('view',e=>{if(e.detail==='dice'){fillPc();stat();ref()}});
 $('dpc').addEventListener('change',e=>{S.active=+e.target.value;save();stat();ref()});
 $('dsend').addEventListener('click',send);
 $('dinp').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}})}
