// マイページ: 表示名・アイコン・自己紹介。チャットとダイスツールの名前は「表示名(使っているキャラシの名前)」で出す。
// 保存先は localStorage の coc_profile。ログイン中は、アカウント(users/<uid>/profile)にも保存して、別の端末へ引き継ぐ。
// アイコンは「線画+色」か「画像」。画像は96×96に縮めて(数KB)、ログイン中だけ使える。ほかの人に見せるのは「公開」にしたときだけ(profiles/<uid>)。
import {cur} from './dice-core.js';
import {configured,database} from './net.js';
const $=i=>document.getElementById(i);
// 線画のアイコンは絵文字ではなく Lucide。メッセージには「アイコン名:色」の短い文字だけを付ける
export const ICONS=['user','ghost','skull','eye','cat','moon','flame','book-open','key-round','flask-conical','feather','anchor'];
export const COLORS=['#c9a45c','#6fae9a','#b05a5a','#8fa3d8','#b78fd8','#c8c8c8'];
const K='coc_profile';
const IMG_MAX=24000;   // 画像(データURL)の最大文字数。96px の WebP/JPEG なら、たいてい 3,000〜10,000 字
const IMG_RE=/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/;
export const cleanImg=s=>typeof s==='string'&&s.length<=IMG_MAX&&IMG_RE.test(s)?s:'';   // 受け取った画像は、これを通ったものだけ画面に出す
const UID_RE=/^[A-Za-z0-9]{10,40}$/;
const DEF={name:'',icon:'user',color:COLORS[0],bio:'',img:'',pub:false,bioPub:false};
let P={...DEF};
try{const r=JSON.parse(localStorage.getItem(K)||'null');if(r&&typeof r==='object')P={...DEF,...clean(r)}}catch(e){}
function clean(r){const o={};
 if(typeof r.name==='string')o.name=r.name.normalize('NFKC').trim().slice(0,20);
 if(ICONS.includes(r.icon))o.icon=r.icon;if(COLORS.includes(r.color))o.color=r.color;
 if(typeof r.bio==='string')o.bio=r.bio.trim().slice(0,200);
 if('img' in r)o.img=cleanImg(r.img);if('pub' in r)o.pub=r.pub===true;if('bioPub' in r)o.bioPub=r.bioPub===true;return o}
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
export const ownImg=()=>P.img;
// 届いたアイコンの指定は、許可した名前と色だけを通す(それ以外は既定)
export function parseAvatar(a){const [i,c]=String(a||'').split(':');return{icon:ICONS.includes(i)?i:'user',color:COLORS.includes(c)?c:COLORS[0]}}
// 「自分のメッセージ」の判定に使う目印。ログイン中はアカウントのuid、そうでなければ端末ごとのランダムな値(表示名が同じ別の人と混ざらない)
export function myId(){const a=acct();if(a&&a.uid)return a.uid;try{let d=localStorage.getItem('coc_dev');if(!d){d='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);localStorage.setItem('coc_dev',d)}return d}catch(e){return'd0'}}
// ほかの人に画像を見せられるのは、ログイン中で、画像があり、「公開」にしているときだけ。そのときだけ、メッセージに自分のuidを付ける
export const publicUid=()=>{const a=acct();return a&&a.uid&&P.pub&&P.img&&configured()?a.uid:''};
export const canImage=()=>{const a=acct();return !!(a&&a.uid&&configured())};

// ---- 画像のアイコン: 正方形に切り抜いて 96×96 に縮め、WebP(だめならJPEG)で数KBにする ----
export async function compressIcon(file){
 if(!file||!/^image\//.test(file.type||''))throw new Error('画像ファイルを選んでください');
 if(file.size>8*1024*1024)throw new Error('画像が大きすぎます(8MBまで)');
 const bmp=await createImageBitmap(file);
 const side=Math.min(bmp.width,bmp.height),sx=Math.floor((bmp.width-side)/2),sy=Math.floor((bmp.height-side)/2);
 const cv=document.createElement('canvas');cv.width=96;cv.height=96;const ctx=cv.getContext('2d');ctx.drawImage(bmp,sx,sy,side,side,0,0,96,96);
 if(bmp.close)bmp.close();
 for(const type of ['image/webp','image/jpeg'])for(const q of [0.85,0.7,0.55,0.4]){
  const u=cv.toDataURL(type,q);if(cleanImg(u))return u}
 throw new Error('画像を小さくできませんでした。別の画像を選んでください')}

export function setProfile(p){P={...P,...clean(p)};save();
 if('name' in p){try{localStorage.setItem('coc_nick',P.name)}catch(e){}}   // 以前のチャットの表示名(coc_nick)も同じにしておく(空にしたとき、古い名前が残らないように)
 document.dispatchEvent(new CustomEvent('profile:change'));push();return profile()}

// ---- アカウントとの同期(ログイン中だけ。サーバーにあればそちらを使う。無ければ、いまの内容を送る) ----
let lastUid=null;
try{lastUid=localStorage.getItem('coc_profile_uid')||null}catch(e){}
async function push(){const a=acct();if(!a||!a.uid||!configured())return;
 try{const d=await database();await d.ref('users/'+a.uid+'/profile').set({name:P.name,icon:P.icon,color:P.color,bio:P.bio,img:P.img,pub:P.pub,bioPub:P.bioPub});
  const pubNode={};if(P.pub&&P.img)pubNode.img=P.img;if(P.bioPub&&P.bio)pubNode.bio=P.bio;   // 公開にしたものだけ、ほかの人が読める場所に置く(画像・自己紹介を別々に選べる)。両方やめたら消す
  await d.ref('profiles/'+a.uid).set(Object.keys(pubNode).length?pubNode:null)}catch(e){}}
async function pull(){const a=acct();if(!a||!a.uid||!configured())return;
 if(lastUid&&lastUid!==a.uid){P={...DEF};save()}   // 別のアカウントに切り替えたら、前のアカウントの内容を持ち込まない
 lastUid=a.uid;try{localStorage.setItem('coc_profile_uid',a.uid)}catch(e){}
 try{const d=await database();const v=(await d.ref('users/'+a.uid+'/profile').once('value')).val();
  if(v&&typeof v==='object'){P={...DEF,...clean(v)};save();document.dispatchEvent(new CustomEvent('profile:change'))}
  else if(P.name||P.bio||P.img||P.icon!==DEF.icon||P.color!==DEF.color)push()}catch(e){}}

// ---- ほかの人の画像(公開されているものだけ)。uid ごとに1回だけ読んで覚える ----
const AV=new Map();   // uid -> 画像(データURL)。'' は「画像なし」
export const peekAvatar=uid=>AV.has(uid)?AV.get(uid):undefined;
export async function fetchAvatars(uids){if(!configured())return;
 const todo=[...new Set(uids)].filter(u=>typeof u==='string'&&UID_RE.test(u)&&!AV.has(u)).slice(0,20);   // uidの形でないものは読まない(変なパスを読ませない)
 if(!todo.length)return;todo.forEach(u=>AV.set(u,''));   // 読み込み中の印(二重に読まない)
 try{const d=await database();let any=false;
  await Promise.all(todo.map(async u=>{try{const v=cleanImg((await d.ref('profiles/'+u+'/img').once('value')).val());if(v){AV.set(u,v);any=true}}catch(e){}}));
  if(any)document.dispatchEvent(new CustomEvent('avatar:loaded'))}catch(e){}}

// ---- アイコンの部品(チャット・ダイスツール・マイページで共通) ----
const mk=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
// opt: {img: 自分の画像, uid: 相手のuid(公開されている画像を使う), big: 大きいサイズ}
export function avatarNode(spec,opt={}){const {icon,color}=parseAvatar(spec);const s=mk('span','av'+(opt.big?' av-lg':'')+(opt.cls?' '+opt.cls:''));s.style.color=color;
 const img=cleanImg(opt.img)||(opt.uid&&UID_RE.test(opt.uid)?peekAvatar(opt.uid):'');
 if(img){const i=mk('img','av-img');i.src=img;i.alt='';i.setAttribute('loading','lazy');s.append(i);s.dataset.img='1'}
 else{const i=mk('i');i.setAttribute('data-lucide',icon);s.append(i)}
 return s}
export const avatarEl=avatarNode;
const redraw=()=>{if(window.lucide&&window.lucide.createIcons)window.lucide.createIcons()};

// ---- マイページの画面 ----
let draft={...P};   // 画面で編集中の内容(「保存」で確定)
function paint(){const nm=(draft.name||'').trim(),shown=nm||displayName(),can=canImage();
 const av=$('mpAv');av.textContent='';av.style.color=draft.color;
 const node=avatarNode(draft.icon+':'+draft.color,{img:draft.img});av.append(node.firstChild);
 $('mpName').textContent=shown;$('mpBioView').textContent=draft.bio||'(自己紹介は、まだありません)';
 $('mpFull').textContent='チャットとダイスには「'+shown+'('+charLabel()+')」と表示されます。カッコの中は、ダイスツールで選んでいる探索者(選んでいなければ KP)です。';
 $('mpCount').textContent=(draft.bio||'').length+' / 200';
 [...$('mpIcons').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===draft.icon&&!draft.img?'true':'false'));
 [...$('mpColors').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===draft.color?'true':'false'));
 $('mpBioPub').disabled=!can||!(draft.bio||'').trim();$('mpBioPub').checked=!!draft.bioPub&&!!(draft.bio||'').trim();
 $('mpBioNote').textContent=!can?'自己紹介を公開するには、ログインが必要です。いまは、自分だけが見られます。':!(draft.bio||'').trim()?'自己紹介を書くと、公開するかどうかを選べます。':draft.bioPub?'公開中: ほかの人が読める場所に置かれます(保存すると反映されます)。ほかの人が見られる画面は、これから追加します。':'いまは非公開です。自分だけが見られます。';
 $('mpImgPick').disabled=!can;$('mpImgClear').disabled=!draft.img;$('mpPub').disabled=!can||!draft.img;$('mpPub').checked=!!draft.pub&&!!draft.img;
 $('mpImgNote').textContent=!can?'画像のアイコンは、ログインすると使えます(ほかの人に見せるために、アカウントが必要です)。':!draft.img?'画像を選ぶと、自分の画面のプレビューが画像になります。':draft.pub?'公開中: ほかの人のチャットに、この画像が表示されます(保存すると反映されます)。':'いまは非公開です。ほかの人には、選んだ線画のアイコンが表示されます。見せたいときは、下のチェックをオンにしてください。';
 const a=acct();$('mpAcct').textContent=a&&a.name?'ログイン中: '+a.name+'(この内容は、アカウントにも保存されます)':'未ログインです。設定の「アカウント」からログインすると、別の端末でも同じ内容を使えます。';
 redraw()}
function load(){draft={...P};$('mpNameIn').value=P.name;$('mpBio').value=P.bio;paint()}
const say=(m,ok)=>{const e=$('mpMsg');e.textContent=m;e.dataset.ok=ok?'1':''};
export function init(){
 const ic=$('mpIcons'),co=$('mpColors');
 ICONS.forEach(v=>{const b=mk('button','ghost mp-ic');b.type='button';b.dataset.v=v;b.setAttribute('aria-label','アイコン: '+v);const i=mk('i');i.setAttribute('data-lucide',v);b.append(i);b.addEventListener('click',()=>{draft.icon=v;draft.img='';draft.pub=false;paint()});ic.append(b)});   // 線画を選ぶと、画像はやめる
 COLORS.forEach(v=>{const b=mk('button','mp-co');b.type='button';b.dataset.v=v;b.style.background=v;b.setAttribute('aria-label','色 '+v);b.addEventListener('click',()=>{draft.color=v;paint()});co.append(b)});
 $('mpNameIn').addEventListener('input',e=>{draft.name=e.target.value.slice(0,20);paint()});
 $('mpBio').addEventListener('input',e=>{draft.bio=e.target.value.slice(0,200);if(!draft.bio.trim())draft.bioPub=false;paint()});
 $('mpImgPick').addEventListener('click',()=>$('mpImgFile').click());
 $('mpImgFile').addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;say('画像を処理中…');
  try{draft.img=await compressIcon(f);say('画像を選びました。「保存」で確定します',true)}catch(err){say(err&&err.message?err.message:'画像を読み込めませんでした')}
  e.target.value='';paint()});
 $('mpImgClear').addEventListener('click',()=>{draft.img='';draft.pub=false;say('');paint()});
 $('mpPub').addEventListener('change',e=>{draft.pub=!!e.target.checked&&!!draft.img;paint()});
 $('mpBioPub').addEventListener('change',e=>{draft.bioPub=!!e.target.checked&&!!(draft.bio||'').trim();paint()});
 $('mpForm').addEventListener('submit',e=>{e.preventDefault&&e.preventDefault();setProfile(draft);load();say('保存しました',true)});
 document.addEventListener('view',e=>{if(e.detail==='mypage'){load();say('')}});
 document.addEventListener('profile:change',()=>{load()});
 document.addEventListener('account:change',()=>{pull().then(()=>load())});
 load();pull()}
