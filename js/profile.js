// マイページ: 表示名・アイコン・自己紹介。チャットとダイスツールの名前は「表示名(使っているキャラシの名前)」で出す。
// 保存先は localStorage の coc_profile。ログイン中は、アカウント(users/<uid>/profile)にも保存して、別の端末へ引き継ぐ。
import {cur} from './dice-core.js';
import {configured,database} from './net.js';
const $=i=>document.getElementById(i);
// アイコンは絵文字ではなく線画(Lucide)+色。ほかの人にも見えるよう、メッセージには「アイコン名:色」の短い文字だけを付ける
export const ICONS=['user','ghost','skull','eye','cat','moon','flame','book-open','key-round','flask-conical','feather','anchor'];
export const COLORS=['#c9a45c','#6fae9a','#b05a5a','#8fa3d8','#b78fd8','#c8c8c8'];
const K='coc_profile';
const DEF={name:'',icon:'user',color:COLORS[0],bio:''};
let P={...DEF};
try{const r=JSON.parse(localStorage.getItem(K)||'null');if(r&&typeof r==='object')P={...DEF,...clean(r)}}catch(e){}
function clean(r){const o={};
 if(typeof r.name==='string')o.name=r.name.normalize('NFKC').trim().slice(0,20);
 if(ICONS.includes(r.icon))o.icon=r.icon;if(COLORS.includes(r.color))o.color=r.color;
 if(typeof r.bio==='string')o.bio=r.bio.trim().slice(0,200);return o}
const save=()=>{try{localStorage.setItem(K,JSON.stringify(P))}catch(e){}};
const acct=()=>{try{return JSON.parse(localStorage.getItem('coc_account')||'null')}catch(e){return null}};
const legacyNick=()=>{try{return localStorage.getItem('coc_nick')||''}catch(e){return''}};
export const profile=()=>({...P});

// 表示名 = マイページで決めた名前 → (無ければ)アカウントのユーザー名 → (無ければ)以前のチャットの表示名 → 名無し
export function displayName(){const a=acct();return P.name||(a&&a.name)||legacyNick()||'名無し'}
// 使っているキャラシの名前。選んでいなければ KP
export const charLabel=()=>{const c=cur();return c?c.name:'KP'};
export const fullName=()=>displayName()+'('+charLabel()+')';
export const avatarSpec=()=>P.icon+':'+P.color;
// 届いたアイコンの指定は、許可した名前と色だけを通す(それ以外は既定)
export function parseAvatar(a){const [i,c]=String(a||'').split(':');return{icon:ICONS.includes(i)?i:'user',color:COLORS.includes(c)?c:COLORS[0]}}
// 「自分のメッセージ」の判定に使う目印。ログイン中はアカウントのuid、そうでなければ端末ごとのランダムな値(表示名が同じ別の人と混ざらない)
export function myId(){const a=acct();if(a&&a.uid)return a.uid;try{let d=localStorage.getItem('coc_dev');if(!d){d='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);localStorage.setItem('coc_dev',d)}return d}catch(e){return'd0'}}

export function setProfile(p){P={...P,...clean(p)};save();
 if('name' in p){try{localStorage.setItem('coc_nick',P.name)}catch(e){}}   // 以前のチャットの表示名(coc_nick)も同じにしておく(空にしたとき、古い名前が残らないように)
 document.dispatchEvent(new CustomEvent('profile:change'));push();return profile()}

// ---- アカウントとの同期(ログイン中だけ。サーバーにあればそちらを使う。無ければ、いまの内容を送る) ----
let lastUid=null;
try{lastUid=localStorage.getItem('coc_profile_uid')||null}catch(e){}
async function push(){const a=acct();if(!a||!a.uid||!configured())return;try{const d=await database();await d.ref('users/'+a.uid+'/profile').set({name:P.name,icon:P.icon,color:P.color,bio:P.bio})}catch(e){}}
async function pull(){const a=acct();if(!a||!a.uid||!configured())return;
 if(lastUid&&lastUid!==a.uid){P={...DEF};save()}   // 別のアカウントに切り替えたら、前のアカウントの内容を持ち込まない
 lastUid=a.uid;try{localStorage.setItem('coc_profile_uid',a.uid)}catch(e){}
 try{const d=await database();const v=(await d.ref('users/'+a.uid+'/profile').once('value')).val();
  if(v&&typeof v==='object'){P={...DEF,...clean(v)};save();document.dispatchEvent(new CustomEvent('profile:change'))}
  else if(P.name||P.bio||P.icon!==DEF.icon||P.color!==DEF.color)push()}catch(e){}}

// ---- マイページの画面 ----
const mk=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
export function avatarEl(spec,big){const {icon,color}=parseAvatar(spec);const s=mk('span','av'+(big?' av-lg':''));s.style.color=color;const i=mk('i');i.setAttribute('data-lucide',icon);s.append(i);return s}
const redraw=()=>{if(window.lucide&&window.lucide.createIcons)window.lucide.createIcons()};
let draft={...P};   // 画面で編集中の内容(「保存」で確定)
function paint(){const nm=(draft.name||'').trim(),shown=nm||displayName();
 const av=$('mpAv');av.textContent='';av.append(avatarEl(draft.icon+':'+draft.color,true).firstChild);av.style.color=draft.color;
 $('mpName').textContent=shown;$('mpBioView').textContent=draft.bio||'(自己紹介は、まだありません)';
 $('mpFull').textContent='チャットとダイスには「'+shown+'('+charLabel()+')」と表示されます。カッコの中は、ダイスツールで選んでいる探索者(選んでいなければ KP)です。';
 $('mpCount').textContent=(draft.bio||'').length+' / 200';
 [...$('mpIcons').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===draft.icon?'true':'false'));
 [...$('mpColors').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===draft.color?'true':'false'));
 const a=acct();$('mpAcct').textContent=a&&a.name?'ログイン中: '+a.name+'(この内容は、アカウントにも保存されます)':'未ログインです。設定の「アカウント」からログインすると、別の端末でも同じ内容を使えます。';
 redraw()}
function load(){draft={...P};$('mpNameIn').value=P.name;$('mpBio').value=P.bio;paint()}
export function init(){
 const ic=$('mpIcons'),co=$('mpColors');
 ICONS.forEach(v=>{const b=mk('button','ghost mp-ic');b.type='button';b.dataset.v=v;b.setAttribute('aria-label','アイコン: '+v);const i=mk('i');i.setAttribute('data-lucide',v);b.append(i);b.addEventListener('click',()=>{draft.icon=v;paint()});ic.append(b)});
 COLORS.forEach(v=>{const b=mk('button','mp-co');b.type='button';b.dataset.v=v;b.style.background=v;b.setAttribute('aria-label','色 '+v);b.addEventListener('click',()=>{draft.color=v;paint()});co.append(b)});
 $('mpNameIn').addEventListener('input',e=>{draft.name=e.target.value.slice(0,20);paint()});
 $('mpBio').addEventListener('input',e=>{draft.bio=e.target.value.slice(0,200);paint()});
 $('mpForm').addEventListener('submit',e=>{e.preventDefault&&e.preventDefault();setProfile(draft);load();const m=$('mpMsg');m.textContent='保存しました';m.dataset.ok='1'});
 document.addEventListener('view',e=>{if(e.detail==='mypage'){load();$('mpMsg').textContent=''}});
 document.addEventListener('profile:change',()=>{load()});
 document.addEventListener('account:change',()=>{pull().then(()=>load())});
 load();pull()}
