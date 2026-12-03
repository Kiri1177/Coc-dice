// アカウント(Firebase Authentication)。js/firebase-config.js が空なら何もしない(設定画面のアカウント欄も出ない)。
// ログイン方法: メールアドレス+パスワード / Google。ユーザー名は重複不可(names/<名前> に持ち主のuidを書いて予約する)。
// ログイン中のユーザー名は localStorage の coc_account = {"uid","name","email"} に写し、abyss.js の accountName() がそこから読む
// (自分の記録の名前・自分の記録の部屋のルーム名)。ログアウトすると「名無し」に戻る。
import {configured,firebaseApp,database,loadScript,SDK} from './net.js';
const $=i=>document.getElementById(i);
const RESERVED=['SYSTEM','ABYSS','ADMIN','ADMINISTRATOR','観測者','名無し','管理者'];   // 物語の部屋名・既定名と紛らわしいものは使えない
const normName=s=>String(s||'').normalize('NFKC').trim();
const validName=n=>n.length>=1&&n.length<=20&&!/[\u0000-\u001f\u007f]/.test(n);
const nameKey=n=>encodeURIComponent(normName(n).toLowerCase()).replace(/\./g,'%2E');   // 大文字小文字・全角半角のちがいは同じ名前として扱う
const E=m=>new Error(m);
const MSG={
 'auth/email-already-in-use':'このメールアドレスは、すでに登録されています',
 'auth/invalid-email':'メールアドレスの形が正しくありません',
 'auth/weak-password':'パスワードは6文字以上にしてください',
 'auth/missing-password':'パスワードを入力してください',
 'auth/user-not-found':'メールアドレスかパスワードが違います','auth/wrong-password':'メールアドレスかパスワードが違います','auth/invalid-credential':'メールアドレスかパスワードが違います',
 'auth/too-many-requests':'試行回数が多すぎます。しばらく待ってから、もう一度試してください',
 'auth/popup-closed-by-user':'ログインがキャンセルされました','auth/cancelled-popup-request':'ログインがキャンセルされました',
 'auth/popup-blocked':'ポップアップがブロックされました。許可してから、もう一度試してください',
 'auth/network-request-failed':'通信できません。ネットワークを確認してください',
 'auth/unauthorized-domain':'このサイトのドメインが、Firebaseの「承認済みドメイン」に入っていません',
 'auth/operation-not-allowed':'このログイン方法が、Firebaseで有効になっていません'};
const mapErr=e=>(e&&e.code&&MSG[e.code])||(e&&e.message&&!e.code?e.message:'失敗しました'+(e&&e.code?'('+e.code+')':''));
let fu=null,name=null,mode='in',busy=false;
const writeLocal=a=>{try{localStorage.setItem('coc_account',JSON.stringify(a||null))}catch(e){}};
const syncName=()=>{$('acctNewName').value=name||''};
const say=(m,ok)=>{const e=$('acctMsg');e.textContent=m||'';e.dataset.ok=ok?'1':''};
async function authObj(){const app=await firebaseApp();if(!window.firebase.auth)await loadScript(SDK+'firebase-auth-compat.js');return window.firebase.auth(app)}

function setMode(m){mode=m;$('acctNameRow').hidden=m!=='up';$('acctGo').textContent=m==='up'?'登録する':'ログイン';
 $('acctPass').autocomplete=m==='up'?'new-password':'current-password';$('acctTabIn').setAttribute('aria-pressed',m==='in'?'true':'false');$('acctTabUp').setAttribute('aria-pressed',m==='up'?'true':'false');say('')}
function render(){const needName=!!fu&&!name;
 $('acctOut').hidden=!!fu;$('acctIn').hidden=!fu;
 $('acctStatus').textContent=fu?(needName?'ログイン中です。ユーザー名を決めてください':'ログイン中: '+name):'未ログイン(名無しとして遊べます)';
 $('acctEmail').textContent=fu?(fu.email||'(Googleアカウント)'):'';
 $('acctRenameGo').textContent=needName?'決定':'変更';   // ※入力欄(acctNewName)は、ここでは触らない(入力中の名前が消えるため)。名前が決まったときだけ syncName() で入れる
 ['acctGo','acctGoogle','acctRenameGo','acctLogout','acctReset'].forEach(id=>{$(id).disabled=busy})}
async function readName(uid){const d=await database();return (await d.ref('users/'+uid+'/name').once('value')).val()}

// ユーザー名を予約する(自分のものか、まだ誰のものでもない名前だけ)。前の名前は手放す
async function claimName(raw){const n=normName(raw);
 if(!validName(n))throw E('ユーザー名は1〜20文字で入力してください');
 if(RESERVED.includes(n.toUpperCase()))throw E('その名前は使えません');
 const a=await authObj(),u=a.currentUser;if(!u)throw E('ログインしてください');
 const d=await database(),ref=d.ref('names/'+nameKey(n));
 const tx=await ref.transaction(cur=>cur===null||cur===u.uid?u.uid:undefined);
 if(!tx.committed)throw E('そのユーザー名は、すでに使われています');
 const old=await readName(u.uid);await d.ref('users/'+u.uid+'/name').set(n);
 if(old&&nameKey(old)!==nameKey(n))await d.ref('names/'+nameKey(old)).set(null);
 name=n;syncName();writeLocal({uid:u.uid,name:n,email:u.email||''});render();document.dispatchEvent(new CustomEvent('account:change'));return n}
async function nameFree(raw){const n=normName(raw);if(!validName(n))throw E('ユーザー名は1〜20文字で入力してください');if(RESERVED.includes(n.toUpperCase()))throw E('その名前は使えません');
 const d=await database();if((await d.ref('names/'+nameKey(n)).once('value')).val())throw E('そのユーザー名は、すでに使われています')}

async function task(fn,okMsg){if(busy)return;busy=true;render();say('処理中…');
 try{await fn();say(okMsg||'',true)}catch(e){say(mapErr(e))}finally{busy=false;render()}}

export function init(){const box=$('acct');if(!configured()){box.hidden=true;return}
 box.hidden=false;$('acctOut').hidden=true;$('acctIn').hidden=true;$('acctStatus').textContent='ログイン状態を確認中…';
 setMode('in');
 $('acctTabIn').addEventListener('click',()=>setMode('in'));$('acctTabUp').addEventListener('click',()=>setMode('up'));
 $('acctForm').addEventListener('submit',e=>{e.preventDefault&&e.preventDefault();
  const mail=$('acctMail').value.trim(),pass=$('acctPass').value,nm=$('acctName').value;
  if(mode==='up')task(async()=>{await nameFree(nm);const a=await authObj();await a.createUserWithEmailAndPassword(mail,pass);await claimName(nm)},'登録しました');
  else task(async()=>{const a=await authObj();await a.signInWithEmailAndPassword(mail,pass)},'ログインしました');
  $('acctPass').value=''});
 $('acctGoogle').addEventListener('click',()=>task(async()=>{const a=await authObj();await a.signInWithPopup(new window.firebase.auth.GoogleAuthProvider())},'ログインしました'));
 $('acctReset').addEventListener('click',()=>task(async()=>{const mail=$('acctMail').value.trim();if(!mail)throw E('メールアドレスを入力してください');const a=await authObj();await a.sendPasswordResetEmail(mail)},'パスワード再設定のメールを送りました。届かなければ、迷惑メールも確認してください'));
 $('acctRename').addEventListener('submit',e=>{e.preventDefault&&e.preventDefault();const v=$('acctNewName').value;task(()=>claimName(v),'ユーザー名を決めました')});   // 押した時点の入力を先に読む
 $('acctLogout').addEventListener('click',()=>task(async()=>{const a=await authObj();await a.signOut()},'ログアウトしました'));
 (async()=>{try{const a=await authObj();
  a.onAuthStateChanged(async u=>{const prev=fu;fu=u;
   if(!u){name=null;syncName();writeLocal(null);render();document.dispatchEvent(new CustomEvent('account:change'));return}
   if(!prev||prev.uid!==u.uid)name=null;
   let nm=null;try{nm=await readName(u.uid)}catch(e){}
   if(fu!==u)return;                       // 読んでいる間に別の状態になっていたら、やめる
   if(nm)name=nm;
   syncName();
   writeLocal(name?{uid:u.uid,name,email:u.email||''}:null);render();document.dispatchEvent(new CustomEvent('account:change'))})
 }catch(e){$('acctStatus').textContent='アカウント機能に接続できません(この端末だけで遊べます)'}})()}
