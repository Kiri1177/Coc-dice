// LINEボットとの連携(マイページの「LINEボットと連携」)
// 流れ: ①ここで「連携コードを発行」→ Firebase の linkCodes/<コード> に {uid, exp} を置く
//       ②LINEのボットに、1対1のトークで「連携 コード」と送る → ボット(line-bot/Firebase.gs)がコードを確かめ、結びつけて、users/<uid>/linked を true にする
//       ③連携中は、LINEで変えた HP・MP・SAN などが、サイトのキャラシに入る。開いている間は、一定の間隔でサイトも取り込み直す(sheets.js の 'sheets:refresh')
// 解除: users/<uid>/linked を false にする(ルール上、サイトから書けるのは false だけ)。ボット側は、数分以内に止まる
import {configured,database} from './net.js';
const $=i=>document.getElementById(i);
const uidNow=()=>{try{const a=JSON.parse(localStorage.getItem('coc_account')||'null');return a&&typeof a.uid==='string'?a.uid:''}catch(e){return ''}};
const ALPHA='ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // 紛らわしい文字(0 O 1 I L)を除く。ルールの /^[A-Z2-9]{6}$/ に合う
export const CODE_MS=570000;   // 約9.5分。ルールは「いまから700秒以内」。端末の時計が少しずれていても通るよう、10分より短くしてある
export const LIVE_MS=20000;    // 連携中、サイトのキャラシを取り込み直す間隔
export const POLL_MS=4000;     // コードを発行したあと、連携できたかを見に行く間隔
export function makeCode(){const a=new Uint32Array(6),c=globalThis.crypto;if(c&&c.getRandomValues)c.getRandomValues(a);else for(let i=0;i<6;i++)a[i]=Math.floor(Math.random()*4294967296);return Array.from(a,v=>ALPHA[v%ALPHA.length]).join('')}
let linked=false,lastCode='',codeT=0,pollT=0,liveT=0,endAt=0,busy=false;
const say=(t,bad)=>{const m=$('lineMsg');if(!m)return;m.textContent=t||'';m.style.color=bad?'var(--bad,#c33)':''};
const errText=e=>e&&e.code==='PERMISSION_DENIED'?'許可されませんでした。Firebaseのルールが、最新(firebase-rules.json)になっているか確認してください。':'通信できませんでした。もう一度試してください。';
function stopCode(){clearInterval(pollT);clearInterval(codeT);pollT=codeT=0;$('lineCodeBox').hidden=true}
function setLinked(b){linked=!!b;
 $('lineState').textContent=linked?'連携中です。LINEでキャラを使うと、判定はこのサイトのキャラシの最新の値で行い、HP・MP・SANの増減もキャラシに反映されます。LINEで使うキャラは、LINEで「履歴」と送ると見られます。':'サイトのキャラシを、LINEのダイスボットでも使えます。連携すると、判定はサイトの最新のキャラシで行い、HP・MP・SANの増減もサイトに反映されます。';
 $('lineIssue').textContent=linked?'別のLINEを連携するコードを発行':'連携コードを発行';$('lineUnlink').hidden=!linked;
 clearInterval(liveT);liveT=0;if(linked)liveT=setInterval(live,LIVE_MS)}
function live(){if(!linked||!uidNow())return;if(typeof document.visibilityState==='string'&&document.visibilityState!=='visible')return;document.dispatchEvent(new CustomEvent('sheets:refresh'))}   // 画面が見えているときだけ
async function refresh(){const u=uidNow();$('lineBox').hidden=!(u&&configured());if(!u||!configured()){setLinked(false);stopCode();return}
 try{const d=await database();const v=(await d.ref('users/'+u+'/linked').once('value')).val();if(uidNow()===u)setLinked(v===true)}catch(e){}}
async function poll(){const u=uidNow();if(!u)return;
 try{const d=await database();const v=(await d.ref('users/'+u+'/linked').once('value')).val();
  if(v===true){stopCode();setLinked(true);say('連携しました。LINEで「履歴」と送ると、サイトのキャラシが並びます。');live()}}catch(e){}}
function tick(){const left=Math.max(0,Math.ceil((endAt-Date.now())/1000));if(left<=0){stopCode();say('コードの期限が切れました。もう一度、発行してください。');return}
 $('lineLeft').textContent='残り '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')}
async function issue(){const u=uidNow();if(!u||busy)return;busy=true;$('lineIssue').disabled=true;say('');
 try{const d=await database();
  if(lastCode){try{await d.ref('linkCodes/'+lastCode).remove()}catch(e){}lastCode=''}   // 前のコードは、使えないようにする
  const code=makeCode();await d.ref('linkCodes/'+code).set({uid:u,exp:Date.now()+CODE_MS});
  lastCode=code;endAt=Date.now()+CODE_MS;$('lineCode').textContent=code;$('lineCodeBox').hidden=false;
  clearInterval(codeT);clearInterval(pollT);tick();codeT=setInterval(tick,1000);pollT=setInterval(poll,POLL_MS)}
 catch(e){say(errText(e),true)}finally{busy=false;$('lineIssue').disabled=false}}
async function unlink(){const u=uidNow();if(!u||busy)return;if(typeof confirm==='function'&&!confirm('LINEボットとの連携を解除しますか?\n(LINEに取り込んだキャラは、LINEにそのまま残ります。サイトとは同期されなくなります)'))return;
 busy=true;try{const d=await database();await d.ref('users/'+u+'/linked').set(false);stopCode();setLinked(false);say('連携を解除しました。LINE側は、数分以内に止まります。')}catch(e){say(errText(e),true)}finally{busy=false}}
export function init(){if(!$('lineBox'))return;
 $('lineIssue').addEventListener('click',issue);$('lineUnlink').addEventListener('click',unlink);
 document.addEventListener('account:change',()=>{stopCode();say('');lastCode='';refresh()});
 document.addEventListener('view',e=>{if(e.detail==='mypage')refresh()});
 if(typeof document.addEventListener==='function')document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')live()});
 refresh()}
