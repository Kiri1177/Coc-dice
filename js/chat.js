import {handle,S,cur,save,statMax,statCur} from './dice-core.js';
import {renderHelp} from './help.js';
import {checkFumble} from './san-meter.js';
import {configured,roomId,connect,send as netSend} from './net.js';
import {ROLL_MS} from './motion.js';
import {isTouch,autoGrow} from './motion.js';
import {displayName,fullName,avatarSpec,avatarNode,publicUid,fetchAvatars,setProfile,myId,ownImg,canImage,showProfile} from './profile.js';
import {abyssEntry,firstEntry,startEvent,startSystem,startSelf,startTamper,selfSan,selfRoom,onRoll} from './abyss.js';
import {tweenNum} from './motion.js';
const $=i=>document.getElementById(i);
let key=null,nick='',roomLabel='',ak=null,sk=null;   // sk: 自分の記録の部屋のキー(SANコマンドがサイトのSANを動かす)   // ak: ABYSS 部屋のキー(完結編イベント用)
function hash(s){let x=5381;for(const c of s)x=((x<<5)+x+c.charCodeAt(0))>>>0;return x.toString(36)}
// ---- 端末をまたぐ共有(js/firebase-config.js に設定があるときだけ。物語の部屋は共有しない) ----
let netOff=null,netKey=null,netId=null,netVer=0;
let fresh=true,shownKey='',shownLast='';   // fresh: 部屋を開いた直後(最初の描画は、必ず末尾から)
   // 前に描いた部屋と、その最後の発言のid(新しく増えた発言だけを、ふわっと出すため)
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function setNet(st){const e=$('netState');e.textContent=st==='ok'?'リアルタイム共有中':st==='connecting'?'共有: 接続中…':st==='err'?'共有できません(この端末だけに保存されます)':'';e.dataset.st=st}
function stopShare(){netVer++;if(netOff){netOff();netOff=null}netKey=null;netId=null;setNet('')}
async function startShare(k,spec){stopShare();if(!configured())return;const ver=netVer;setNet('connecting');
 let id;try{id=spec.open?'open':await roomId(spec.n,spec.p)}catch(e){if(ver===netVer)setNet('err');return}
 if(ver!==netVer||key!==k)return;netKey=k;netId=id;
 netOff=connect(id,m=>mergeIn(k,m),st=>{if(ver===netVer)setNet(st)})}
// 届いたメッセージを、この端末の保存に取り込む(IDで重複を防ぎ、サーバー時刻の順に並べる)
function mergeIn(k,m){const a=msgsOf(k),j=a.findIndex(x=>x.i===m.i);
 if(j>=0){if(a[j].ts===m.ts)return;a[j].ts=m.ts}else a.push({u:m.u||'',n:m.n,t:m.t,r:m.r||'',a:m.a||'',p:m.p||'',i:m.i,ts:m.ts});
 a.sort((x,y)=>(x.ts||0)-(y.ts||0));
 try{localStorage.setItem('coc_chat_'+k,JSON.stringify(a.slice(-300)))}catch(e){}if(key===k)render()}
function msgs(){return msgsOf(key)}
function msgsOf(k){try{return JSON.parse(localStorage.getItem('coc_chat_'+k)||'[]')}catch(e){return[]}}
function putTo(k,m){const a=msgsOf(k);a.push(m);try{localStorage.setItem('coc_chat_'+k,JSON.stringify(a.slice(-300)))}catch(e){}if(key===k)render()}
function put(m){const pu=publicUid();m={...m,a:avatarSpec(),...(pu?{p:pu}:{}),i:uid(),ts:Date.now()};putTo(key,m);if(netId&&netKey===key)netSend(netId,m).catch(()=>setNet('err'))}   // 共有中の部屋なら、相手にも送る(物語の演出の発言は putTo で直接書くので、共有されない)
function myName(){return fullName()}   // 表示名(使っている探索者の名前。選んでいなければ KP)
function hhmm(ts){const d=new Date(ts);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
// LINE風: 相手のメッセージは「左にアイコン・上に名前・吹き出し・横に時刻」、自分のは右寄せの吹き出し。演出・システムのメッセージ(c付き)は従来の枠
// 何番目から新しい発言か。部屋を開いたときの最初の描画は動かさない / 前が空だったら全部が新しい / 見つからなければ動かさない
// 結果を見せるまでの「間」: 新しく届いた(送った)出目は、少しのあいだ「ダイスを振っています…」と名前だけ見せる。他の人の発言が間に入っても、誰の結果か分かるように、結果の上に名前を付ける
const rollAt=new Map();   // 発言のid -> 結果を見せる時刻
function rollLeft(m,isNew){if(!m.r||!m.i)return 0;let t=rollAt.get(m.i);
  if(t===undefined){if(!isNew)return 0;if(rollAt.size>500)rollAt.clear();t=Date.now()+ROLL_MS;rollAt.set(m.i,t);setTimeout(()=>{rollAt.set(m.i,0);if(key)render()},ROLL_MS+40)}   // 鳴ったら、時計のずれに関係なく、必ず結果を見せる
  return Math.max(0,t-Date.now())}
function newFrom(ms){if(shownKey!==key)return ms.length;if(!shownLast)return 0;const j=ms.findIndex(x=>x.i===shownLast);return j<0?ms.length:j+1}
function clk(el,f){el.classList.add('clk');el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','プロフィールを見る');el.addEventListener('click',f);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f()}})}   // 名前・アイコンを押すとプロフィールが開く
 function render(){const box=$('clog');
 const sameRoom=!fresh&&shownKey===key,sh0=box.scrollHeight,st0=box.scrollTop,ch0=box.clientHeight;   // 読んでいる途中の位置を覚える(再描画で、末尾へ飛ばされないように)
 box.textContent='';const ms=msgs(),from=newFrom(ms);
 fetchAvatars(ms.map(m=>m.p).filter(Boolean));   // 公開されている相手の画像を、まとめて取りに行く(読み込めたら描き直す)
 ms.forEach((m,idx)=>{const mine=m.u===myId()||m.u===nick,plain=!m.c&&!!m.n;
  const d=document.createElement('div');d.className='msg'+(plain?' line '+(mine?'me':'them'):(mine?' me':''))+(m.c?' '+m.c:'')+(idx>=from?' msg-in':'');
  if(plain){
   const av=mine?avatarNode(avatarSpec(),{img:canImage()?ownImg():'',cls:'av-msg'}):avatarNode(m.a,{uid:m.p,cls:'av-msg'});clk(av,()=>showProfile(mine?{mine:true}:{uid:m.p,spec:m.a,name:m.n}));d.append(av);   // 自分は、いまのマイページのアイコン(変えたら過去の発言にも反映)。相手は発言に付いた指定+公開されている画像
   const col=document.createElement('div');col.className='bcol';
   if(!mine){const w=document.createElement('div');w.className='who';w.textContent=m.n;clk(w,()=>showProfile({uid:m.p,spec:m.a,name:m.n}));col.append(w)}
   const row=document.createElement('div');row.className='brow';
   const bub=document.createElement('div');bub.className='bub';bub.textContent=m.t;
   if(m.r){const left=rollLeft(m,idx>=from),r=document.createElement('div'),w=document.createElement('span'),b=document.createElement('div');r.className='res';
     w.className='res-who';w.textContent=m.n+' の結果';b.className=left?'rolling':'res-body';b.textContent=left?'ダイスを振っています…':m.r;r.append(w,b);bub.append(r)}
   row.append(bub);
   if(typeof m.ts==='number'){const tm=document.createElement('small');tm.className='time';tm.textContent=hhmm(m.ts);row.append(tm)}
   col.append(row);d.append(col)
  }else{
   const t=document.createElement('div');t.textContent=m.t;
   if(m.n){const w=document.createElement('div');w.className='who';w.textContent=m.n;d.append(w)}d.append(t);
   if(m.r){const r=document.createElement('div');r.className='res';r.textContent=m.r;d.append(r)}
  }
  box.append(d)});
 shownKey=key;shownLast=ms.length?(ms[ms.length-1].i||''):'';
 const lastMine=ms.length>0&&ms[ms.length-1].u===myId(),reading=sameRoom&&!lastMine&&[sh0,st0,ch0].every(v=>typeof v==='number')&&sh0-st0-ch0>=80;   // 上のほうを読んでいる(末尾から80px以上上)ときは、新しい発言や結果の表示で、位置を動かさない。自分が送ったときと、部屋を開いたときは、末尾へ
 box.scrollTop=reading?st0:1e9;fresh=false;if(window.lucide&&window.lucide.createIcons)window.lucide.createIcons()}
function enter(k,label,spec){fresh=true;nick=($('nick').value.trim()||displayName()).slice(0,20);if(nick!==displayName())setProfile({name:nick});try{localStorage.setItem('coc_nick',nick)}catch(e){}key=k;roomLabel=label;
 $('gate').hidden=true;$('chat-layout').hidden=false;$('roomLabel').textContent=label;render();side();if(spec)startShare(k,spec);else stopShare()}
function side(){const sel=$('pc');sel.textContent='';const o0=new Option('キャラなし / KP',-1);sel.add(o0);S.lib.forEach((c,i)=>sel.add(new Option(c.name,i)));sel.value=S.active;vit();skills()}
function vit(){const box=$('vitals');box.textContent='';const c=cur();if(!c){return}const mx=statMax(c);
 const amt=document.createElement('input');amt.value='1';amt.setAttribute('aria-label','増減量(1d3も可)');amt.style.cssText='width:90px;margin:6px 10px';
 ['HP','MP','SAN'].forEach(k=>{const row=document.createElement('div');row.className='vit';const s=document.createElement('span');const v=statCur(c,k);tweenNum(s,'vit:'+(c.name||'')+':'+k,v,x=>k+' '+(x===undefined?'?':x)+(mx[k]===undefined?'':'/'+mx[k]));   // 値が変わったときは、前の値から数え直す
  [['−','-'],['＋','+']].forEach(([l,op])=>{const b=document.createElement('button');b.className='ghost';b.textContent=l;b.addEventListener('click',()=>{const r=handle(k.toLowerCase()+op+(amt.value.trim()||'1'));put({u:myId(),n:myName(),t:k+' '+op+amt.value,r:r||'変更できませんでした'});vit();skills()});row.append(b)});
  row.prepend(s);box.append(row)});box.append(amt)}
function skills(){const box=$('skills');box.textContent='';const c=cur();if(!c)return;const f=$('skf').value.trim().toUpperCase();
 Object.keys(c.skills).filter(k=>!/×5$/.test(k)&&(!f||k.toUpperCase().includes(f))).forEach(k=>{const b=document.createElement('button');const a=document.createElement('span'),v=document.createElement('span');a.textContent=k;v.textContent=c.skills[k];b.append(a,v);
  b.addEventListener('click',()=>{$('cinp').value='dd'+k;$('cinp').focus()});box.append(b)})}
function sendText(v){const own=sk&&key===sk?selfSan(v):null;   // 自分の記録の部屋では san-3 などが、サイト側のSANを動かす
 const r=own!==null?own:handle(v);if(own===null)checkFumble(v,r);put({u:myId(),n:myName(),t:v,r:r||''});if(r)setTimeout(()=>{vit();skills()},ROLL_MS);else{vit();skills()}   // HP・SANの表示も、結果を見せるときに合わせる
  if(ak&&key===ak)onRoll(v,r,evApi())}
function send(){const v=$('cinp').value.trim();if(!v)return;$('cinp').value='';$('cinp').style.height='';sendText(v)}   // 送ったら、伸びた入力欄を元の高さへ
function leaveRoom(){$('chat-layout').hidden=true;$('gate').hidden=false;$('ctyp').hidden=true;key=null;ak=null;sk=null;stopShare()}
// 完結編イベント用: 入室した部屋(k)に書き込む。途中で退室していても、別の部屋に混ざらない
function evApi(){const k=key;return{
 post:(n,t,c)=>putTo(k,{u:'\u0000abyss',n,t,c}),
 typing:n=>{if(key!==k)return;const e=$('ctyp');e.hidden=!n;e.textContent=n?n+'が入力しています…':''},
 relabel:(a,b)=>{const m=msgsOf(k).map(x=>x.n===a?{...x,n:b}:x);try{localStorage.setItem('coc_chat_'+k,JSON.stringify(m))}catch(e){}if(key===k)render()},
 leave:()=>{if(key===k)leaveRoom()},
 nick:()=>nick}}
const closeMobile=()=>{if(innerWidth<=760){$('chat-layout').classList.remove('open');document.body.classList.remove('drawer')}};
// 入力サポート: 型を入力欄にセット / 組み立てたコマンドをチャットへ投稿
function use(p){const i=$('cinp');i.value=p;closeMobile();i.focus();try{i.setSelectionRange(p.length,p.length)}catch(e){}}
function run(c){closeMobile();sendText(c)}
// 物語の部屋(ABYSS / SYSTEM)のログの作り直し。「物語のリセット」と「分岐点に戻る」から呼ばれる
// detail: { 部屋名: [その地点までに届いているメッセージ…] }  空配列ならログを空にする。入室中なら退室させる
const STORY_ROOMS={ABYSS:'1928',SYSTEM:'1927'};
function rebuildRooms(map){Object.keys(map).forEach(name=>{const k='p:'+hash(name+'\u0000'+STORY_ROOMS[name]);
  try{localStorage.setItem('coc_chat_'+k,JSON.stringify((map[name]||[]).map(m=>({u:'\u0000abyss',...m}))))}catch(e){}
  if(key===k)leaveRoom()});
 const e=document.getElementById('ctyp');if(e)e.hidden=true}
document.addEventListener('abyss:reset',()=>rebuildRooms({ABYSS:[],SYSTEM:[]}));
document.addEventListener('abyss:rooms',e=>rebuildRooms((e&&e.detail)||{}));
export function init(){renderHelp($('helpChat'),{use,run});{const dn=displayName();$('nick').value=dn==='名無し'?'':dn}document.addEventListener('avatar:loaded',()=>{if(key)render()});document.addEventListener('profile:change',()=>{const dn=displayName();$('nick').value=dn==='名無し'?'':dn});
 $('goPrivate').addEventListener('click',()=>{const n=$('rname').value.trim(),p=$('rpass').value;if(!n||!p){alert('ルーム名とパスワードを入力してください');return}
  const ab=abyssEntry(n,p);$('rname').value='';$('rpass').value='';   // 入力欄は空に戻す(ブラウザの保存・自動入力の対象にしない)
  if(ab==='first'){firstEntry();return}   // 初回の「ABYSS」は、演出を経て隠しページへ
  const sysRoom=ab==='sys'||ab==='sys-again'||ab==='tamper';const [nn,pp]=sysRoom?['SYSTEM','1927']:ab==='self'?selfRoom():ab?['ABYSS','1928']:[n,p];enter('p:'+hash(nn+'\u0000'+pp),'個室: '+nn,ab?null:{n:nn,p:pp});ak=ab==='event'?key:null;sk=ab==='self'?key:null;if(ab==='event')startEvent(evApi());if(ab==='sys')startSystem(evApi());if(ab==='tamper')startTamper(evApi());if(ab==='self')startSelf(evApi())});
 $('goOpen').addEventListener('click',()=>enter('open','オープンチャット',{open:true}));
 $('leave').addEventListener('click',leaveRoom);
 $('pc').addEventListener('change',e=>{S.active=+e.target.value;save();vit();skills()});$('skf').addEventListener('input',skills);
 $('csend').addEventListener('click',send);$('cinp').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!isTouch()){e.preventDefault();send()}});   // パソコン: Enterで送信(Shift+Enterで改行)。スマホ(タッチ操作)は、Shift+Enter が無いので、Enterは改行、送信はボタン
 autoGrow($('cinp'));
 window.addEventListener('storage',e=>{if(key&&e.key==='coc_chat_'+key)render()});
 document.addEventListener('view',e=>{if(e.detail==='chat'&&key)side()})}
