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
// ---- 以前ログインしたアカウント(この端末の中だけ。名前・メール・uid・Googleかどうか・最後に使った時刻。パスワードや認証の情報は覚えない) ----
// 押したときの動き: Googleのアカウントは、そのメールをヒントにGoogleのログイン画面を開く / メール+パスワードのアカウントは、メール欄に入れてパスワードの入力を待つ。
// (Firebaseの仕組み上、パスワードなしで切り替えることはできない。通信も増えない)
const AK='coc_accounts',AMAX=5;
function pastRead(){try{const r=JSON.parse(localStorage.getItem(AK)||'[]');if(!Array.isArray(r))return[];
 return r.filter(x=>x&&typeof x.uid==='string'&&x.uid&&x.uid.length<=40&&typeof x.name==='string'&&typeof x.email==='string').map(x=>({uid:x.uid,name:x.name.slice(0,20),email:x.email.slice(0,100),g:x.g===true,t:+x.t||0})).sort((a,b)=>b.t-a.t).slice(0,AMAX)}catch(e){return[]}}
const pastWrite=a=>{try{localStorage.setItem(AK,JSON.stringify(a))}catch(e){}};
function remember(u,n){if(!u||!u.uid||!n)return;const g=!!(u.providerData&&u.providerData.some(p=>p&&p.providerId==='google.com'));
 pastWrite([{uid:u.uid,name:String(n).slice(0,20),email:String(u.email||'').slice(0,100),g,t:Date.now()},...pastRead().filter(x=>x.uid!==u.uid)].slice(0,AMAX))}
const forget=uid=>{pastWrite(pastRead().filter(x=>x.uid!==uid));render()};
let fu=null,name=null,mode='in',busy=false;
const writeLocal=a=>{try{localStorage.setItem('coc_account',JSON.stringify(a||null))}catch(e){}};
const syncName=()=>{$('acctNewName').value=name||''};
const mkb=(cls,txt)=>{const e=document.createElement('button');e.type='button';e.className=cls;if(txt!=null)e.textContent=txt;return e};
const say=(m,ok)=>{const e=$('acctMsg');e.textContent=m||'';e.dataset.ok=ok?'1':''};
async function authObj(){const app=await firebaseApp();if(!window.firebase.auth)await loadScript(SDK+'firebase-auth-compat.js');return window.firebase.auth(app)}

function setMode(m){mode=m;$('acctNameRow').hidden=m!=='up';$('acctGo').textContent=m==='up'?'登録する':'ログイン';
 $('acctPass').autocomplete=m==='up'?'new-password':'current-password';$('acctTabIn').setAttribute('aria-pressed',m==='in'?'true':'false');$('acctTabUp').setAttribute('aria-pressed',m==='up'?'true':'false');say('')}
function render(){const needName=!!fu&&!name;
 $('acctOut').hidden=!!fu;$('acctIn').hidden=!fu;
 $('acctStatus').textContent=fu?(needName?'ログイン中です。ユーザー名を決めてください':'ログイン中: '+name):'未ログイン(名無しとして遊べます)';
 $('acctEmail').textContent=fu?(fu.email||'(Googleアカウント)'):'';
 $('acctRenameGo').textContent=needName?'決定':'変更';   // ※入力欄(acctNewName)は、ここでは触らない(入力中の名前が消えるため)。名前が決まったときだけ syncName() で入れる
 ['acctGo','acctGoogle','acctRenameGo','acctLogout','acctReset'].forEach(id=>{$(id).disabled=busy});renderLists()}
const LK={};   // 中身が変わっていない一覧は作り直さない(押したボタンのフォーカスが消えないように)
function listInto(boxId,listId,items){const box=$(boxId),list=$(listId);box.hidden=!items.length;
 const key=JSON.stringify(items.map(x=>[x.uid,x.name,x.email,x.g]));if(LK[listId]===key)return;LK[listId]=key;list.textContent='';
 items.forEach(x=>{const row=document.createElement('div');row.className='acct-row';
  const pick=mkb('ghost acct-pick');const n=document.createElement('b');n.className='acct-name';n.textContent=x.name;const m=document.createElement('small');m.className='acct-sub';m.textContent=(x.g?'Google':'メール')+(x.email?' / '+x.email:'');pick.append(n,m);
  pick.addEventListener('click',()=>switchTo(x));
  const del=mkb('ghost acct-del','×');del.setAttribute('aria-label','「'+x.name+'」を一覧から消す(この端末から忘れる)');del.title='一覧から消す';del.addEventListener('click',()=>forget(x.uid));
  row.append(pick,del);list.append(row)})}
function renderLists(){const all=pastRead();listInto('acctPastBox','acctPast',fu?[]:all);listInto('acctSwitchBox','acctSwitch',fu?all.filter(x=>x.uid!==fu.uid):[])}
// 一覧のアカウントを押した
function switchTo(x){if(busy)return;
 if(x.g)return task(async()=>{const a=await authObj();const p=new window.firebase.auth.GoogleAuthProvider();if(p.setCustomParameters&&x.email)p.setCustomParameters({login_hint:x.email});await a.signInWithPopup(p)},'ログインしました');   // ログイン中でも、そのまま別のGoogleアカウントに替わる(ポップアップは押した直後に開く必要があるので、先にログアウトしない)
 task(async()=>{if(fu){const a=await authObj();await a.signOut()}setMode('in');$('acctMail').value=x.email;$('acctPass').value='';if(x.email)setTimeout(()=>{try{$('acctPass').focus()}catch(e){}},50)},'「'+x.name+'」のパスワードを入力してください')}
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
 name=n;syncName();remember(u,n);writeLocal({uid:u.uid,name:n,email:u.email||''});render();document.dispatchEvent(new CustomEvent('account:change'));return n}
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
   syncName();if(name)remember(u,name);
   writeLocal(name?{uid:u.uid,name,email:u.email||''}:null);render();document.dispatchEvent(new CustomEvent('account:change'))})
 }catch(e){$('acctStatus').textContent='アカウント機能に接続できません(この端末だけで遊べます)'}})()}
