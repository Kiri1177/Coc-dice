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
const DEF={name:'',icon:'user',color:COLORS[0],bio:'',img:'',pub:true,bioPub:true};   // pub / bioPub: true=公開。画面では「非公開にする」のチェック(初めはオフ=公開。ただし、ログイン中で画像・自己紹介があるときだけ実際に公開される)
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
export const publicUid=()=>{const a=acct();return a&&a.uid&&configured()&&((P.pub&&P.img)||(P.bioPub&&P.bio))?a.uid:''};   // 画像か自己紹介を公開しているときだけ、発言に自分のuidを付ける(相手が、画像とプロフィールを読みに行ける)
export const canImage=()=>{const a=acct();return !!(a&&a.uid&&configured())};

// ---- 画像のアイコン: 正方形に切り抜いて 96×96 に縮め、WebP(だめならJPEG)で数KBにする ----
function checkIconFile(file){
 if(!file||!/^image\//.test(file.type||''))throw new Error('画像ファイルを選んでください');
 if(file.size>8*1024*1024)throw new Error('画像が大きすぎます(8MBまで)')}
// 画像の (sx,sy) から side×side の正方形を 96×96 に縮めて、WebP(だめならJPEG)で数KBにする
function toIcon(bmp,sx,sy,side){
 const cv=document.createElement('canvas');cv.width=96;cv.height=96;const ctx=cv.getContext('2d');ctx.drawImage(bmp,sx,sy,side,side,0,0,96,96);
 for(const type of ['image/webp','image/jpeg'])for(const q of [0.85,0.7,0.55,0.4]){
  const u=cv.toDataURL(type,q);if(cleanImg(u))return u}
 throw new Error('画像を小さくできませんでした。別の画像を選んでください')}
export async function compressIcon(file){   // 切り抜きの画面を通さず、中央を正方形に切り抜く(従来の動き)
 checkIconFile(file);
 const bmp=await createImageBitmap(file);
 try{const side=Math.min(bmp.width,bmp.height),sx=Math.floor((bmp.width-side)/2),sy=Math.floor((bmp.height-side)/2);return toIcon(bmp,sx,sy,side)}
 finally{if(bmp.close)bmp.close()}}
// 切り抜きの範囲。zoom=1 は短いほうの辺いっぱい、大きくするほど狭い範囲。(cx,cy) は範囲の中心(元の画像の座標)。画像の外にはみ出さない
export function cropRect(bw,bh,zoom,cx,cy){const z=Math.min(4,Math.max(1,+zoom||1)),side=Math.max(1,Math.floor(Math.min(bw,bh)/z));
 const cl=(v,hi)=>Math.min(Math.max(Math.round(v),0),hi);return{sx:cl(cx-side/2,bw-side),sy:cl(cy-side/2,bh-side),side}}

// ---- 画像のアイコンの履歴(新しい順に5つまで。アカウントごとに、この端末の中だけ) ----
const HK='coc_icon_hist',HMAX=5;
const histUid=()=>{const a=acct();return a&&a.uid&&configured()?a.uid:''};
export function histList(){const u=histUid();if(!u)return[];try{const o=JSON.parse(localStorage.getItem(HK)||'{}'),l=o&&o[u];return Array.isArray(l)?l.map(cleanImg).filter(Boolean).slice(0,HMAX):[]}catch(e){return[]}}
function histSave(l){const u=histUid();if(!u)return;try{let o=JSON.parse(localStorage.getItem(HK)||'{}');if(!o||typeof o!=='object'||Array.isArray(o))o={};o[u]=l;localStorage.setItem(HK,JSON.stringify(o))}catch(e){}}
export function histAdd(img){img=cleanImg(img);if(!img)return;const l=histList();if(l.includes(img))return;histSave([img,...l].slice(0,HMAX))}   // 新しいものを先頭に。あふれた古いものから消える。すでにあるものは動かさない(押している途中で並びが変わらないように)
function histDel(img){histSave(histList().filter(x=>x!==img))}

export function setProfile(p){P={...P,...clean(p)};save();
 if('name' in p){try{localStorage.setItem('coc_nick',P.name)}catch(e){}}   // 以前のチャットの表示名(coc_nick)も同じにしておく(空にしたとき、古い名前が残らないように)
 document.dispatchEvent(new CustomEvent('profile:change'));push();return profile()}

// ---- アカウントとの同期(ログイン中だけ。サーバーにあればそちらを使う。無ければ、いまの内容を送る) ----
let lastUid=null;
try{lastUid=localStorage.getItem('coc_profile_uid')||null}catch(e){}
let pubStatus='',pushSeq=0;   // pubStatus: 公開の場所(profiles/<uid>)に画像が実際に置かれたか。'ok'=読み戻して確認できた / 'err'=置けなかった / ''=公開しない・まだ
const isDenied=e=>!!e&&(e.code==='PERMISSION_DENIED'||/permission_denied/i.test(String(e.message||'')));
async function push(){const a=acct();if(!a||!a.uid||!configured())return;const seq=++pushSeq;
 const own={name:P.name,icon:P.icon,color:P.color,bio:P.bio,img:P.img,pub:P.pub,bioPub:P.bioPub};
 const pubNode={};if(P.pub&&P.img)pubNode.img=P.img;if(P.bioPub&&P.bio)pubNode.bio=P.bio;   // 公開にしたものだけ、ほかの人が読める場所に置く(画像・自己紹介を別々に選べる)。両方やめたら消す
 let failed=false,denied=false,pub='';
 try{const d=await database();
  // 自分用の保存と、公開の場所への書き込みは、別々に試す(片方が失敗しても、もう片方は止めない)。失敗は握りつぶさず、画面に知らせる
  try{await d.ref('users/'+a.uid+'/profile').set(own)}catch(e){failed=true;denied=denied||isDenied(e)}
  try{await d.ref('profiles/'+a.uid).set(Object.keys(pubNode).length?pubNode:null);
   if(pubNode.img){const back=(await d.ref('profiles/'+a.uid+'/img').once('value')).val();pub=back===pubNode.img?'ok':'err';if(pub==='err')failed=true}}   // 書いただけで安心せず、読み戻して確かめる
  catch(e){failed=true;denied=denied||isDenied(e);if(pubNode.img)pub='err'}
 }catch(e){failed=true}
 if(seq!==pushSeq)return;   // もっと新しい保存が走っていたら、古い結果は出さない
 pubStatus=pub;document.dispatchEvent(new CustomEvent('profile:sync',{detail:{failed,denied,pub}}))}
async function pull(){const a=acct();if(!a||!a.uid||!configured())return;
 if(lastUid&&lastUid!==a.uid){P={...DEF};save()}   // 別のアカウントに切り替えたら、前のアカウントの内容を持ち込まない
 lastUid=a.uid;try{localStorage.setItem('coc_profile_uid',a.uid)}catch(e){}
 try{const d=await database();const v=(await d.ref('users/'+a.uid+'/profile').once('value')).val();
  let needPush=false;
  if(v&&typeof v==='object'){P={...DEF,...clean(v)};save();document.dispatchEvent(new CustomEvent('profile:change'))}
  else if(P.name||P.bio||P.img||P.icon!==DEF.icon||P.color!==DEF.color)needPush=true;
  // 「初めは公開」にしたときの移行(ユーザー指示)。以前の版は初めが非公開だったので、保存済みの非公開は「選んだ」のではなく初期値のままの可能性が高い。
  // 端末ごと・アカウントごとに1回だけ、公開に直す。そのあとに自分で選んだ「非公開」は、そのまま守る。印が付けられないとき(保存できない設定)は、毎回やり直さないよう何もしない
  const mk='coc_pubdef_'+a.uid;let marked=false,done=false;
  try{done=localStorage.getItem(mk)==='1';if(!done){localStorage.setItem(mk,'1');marked=localStorage.getItem(mk)==='1'}}catch(e){}
  if(marked&&(!P.pub||!P.bioPub)){P={...P,pub:true,bioPub:true};save();document.dispatchEvent(new CustomEvent('profile:change'));needPush=true}
  if(needPush)push()}catch(e){}}

// ---- ほかの人の画像(公開されているものだけ)。uid ごとに1回だけ読んで覚える ----
const AV=new Map();   // uid -> {v: 画像(データURL。'' は画像なし), t: 取得時刻}。相手が画像を変えた・公開したときに気づけるよう、一定時間たったら読み直す
const AV_TTL_NONE=20000,AV_TTL_HIT=90000;
export const peekAvatar=uid=>AV.has(uid)?AV.get(uid).v:undefined;
export async function fetchAvatars(uids){if(!configured())return;
 const now=Date.now();const todo=[...new Set(uids)].filter(u=>{if(typeof u!=='string'||!UID_RE.test(u))return false;const e=AV.get(u);return !e||now-e.t>(e.v?AV_TTL_HIT:AV_TTL_NONE)}).slice(0,20);   // uidの形でないものは読まない(変なパスを読ませない)
 if(!todo.length)return;todo.forEach(u=>AV.set(u,{v:AV.has(u)?AV.get(u).v:'',t:now}));   // 読み込み中の印(二重に読まない。前の画像は読み直しが終わるまで残す)
 try{const d=await database();let any=false;
  await Promise.all(todo.map(async u=>{try{const v=cleanImg((await d.ref('profiles/'+u+'/img').once('value')).val());const old=AV.get(u).v;AV.set(u,{v,t:Date.now()});if(v!==old)any=true}catch(e){}}));
  if(any)document.dispatchEvent(new CustomEvent('avatar:loaded'))}catch(e){}}

// ---- ほかの人のプロフィール(公開されている画像と自己紹介だけ)。名前やアイコンを押したときの表示用 ----
const PVC=new Map();
export async function fetchProfile(uid){if(!configured()||typeof uid!=='string'||!UID_RE.test(uid))return null;
 const e=PVC.get(uid);if(e&&Date.now()-e.t<30000)return e.v;
 try{const d=await database();const v=(await d.ref('profiles/'+uid).once('value')).val()||{};
  const r={img:cleanImg(v.img),bio:typeof v.bio==='string'?v.bio.slice(0,200):''};PVC.set(uid,{v:r,t:Date.now()});return r}catch(err){return null}}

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

// ---- プロフィールの表示(チャットの名前・アイコンを押したとき) ----
let pvTok=0;
const pvClose=()=>{pvTok++;$('pvModal').hidden=true};
export function showProfile(o){o=o||{};const tok=++pvTok,mine=!!o.mine,uid=mine?'':o.uid;
 $('pvName').textContent=mine?displayName():String(o.name||'名無し');
 const av=(img)=>{const s=$('pvAv');s.textContent='';s.append(avatarNode(mine?avatarSpec():o.spec,{big:true,img,uid}));redraw()};
 av(mine?(canImage()?ownImg():''):'');
 const bio=$('pvBio'),note=$('pvNote');note.textContent='';$('pvEdit').hidden=!mine;
 const none='自己紹介は、公開されていません(または、まだありません)。';
 if(mine){bio.textContent=P.bio||'(自己紹介は、まだありません)';
  note.textContent=!P.bio?'':(canImage()&&P.bioPub)?'この自己紹介は公開中です。ほかの人にも、同じように見えます。':'この自己紹介は、いまは自分だけに見えています(非公開、またはログインしていません)。'}
 else if(uid&&configured()){bio.textContent='読み込み中…';
  fetchProfile(uid).then(r=>{if(tok!==pvTok)return;if(!r){bio.textContent='読み込めませんでした。通信を確認して、もう一度開いてください。';return}
   bio.textContent=r.bio||none;if(r.img)av(r.img)})}
 else bio.textContent=none;
 $('pvModal').hidden=false;try{$('pvClose').focus()}catch(e){}}

// ---- アイコン画像の切り抜き(画像を選んだあと。ドラッグで位置、バーで大きさ。円の中がアイコンになる) ----
const CW=240;let CR=null;
function drawCrop(){if(!CR)return;const r=cropRect(CR.bmp.width,CR.bmp.height,CR.zoom,CR.cx,CR.cy);CR.cx=r.sx+r.side/2;CR.cy=r.sy+r.side/2;   // はみ出さないよう、中心も直す
 const ctx=$('cropCv').getContext('2d');ctx.clearRect(0,0,CW,CW);ctx.drawImage(CR.bmp,r.sx,r.sy,r.side,r.side,0,0,CW,CW)}
function closeCrop(){const c=CR;CR=null;$('cropModal').hidden=true;if(c&&c.bmp&&c.bmp.close)c.bmp.close()}
async function openCrop(file){checkIconFile(file);const bmp=await createImageBitmap(file);
 if(CR&&CR.bmp&&CR.bmp.close)CR.bmp.close();
 CR={bmp,zoom:1,cx:bmp.width/2,cy:bmp.height/2};$('cropZoom').value='1';$('cropModal').hidden=false;drawCrop();try{$('cropOk').focus()}catch(e){}}
async function cropDone(){const c=CR;if(!c)return;
 const r=cropRect(c.bmp.width,c.bmp.height,c.zoom,c.cx,c.cy);
 try{const img=toIcon(c.bmp,r.sx,r.sy,r.side);if(CR!==c)return;closeCrop();histAdd(img);draft.img=img;paint();commit(true)}
 catch(err){say(err&&err.message?err.message:'画像を処理できませんでした')}}
function initCrop(){let drag=null;const cv=$('cropCv');
 const px=()=>(cv.clientWidth||CW);   // 画面上の大きさ(CSSで縮んでいても、ずれないように)
 const move=(dx,dy)=>{if(!CR)return;const side=Math.min(CR.bmp.width,CR.bmp.height)/Math.min(4,Math.max(1,CR.zoom));CR.cx-=dx*side/px();CR.cy-=dy*side/px();drawCrop()};
 cv.addEventListener('pointerdown',e=>{if(!CR)return;drag={x:e.clientX,y:e.clientY};try{cv.setPointerCapture(e.pointerId)}catch(err){}});
 cv.addEventListener('pointermove',e=>{if(!drag)return;move(e.clientX-drag.x,e.clientY-drag.y);drag={x:e.clientX,y:e.clientY}});
 const end=()=>{drag=null};cv.addEventListener('pointerup',end);cv.addEventListener('pointercancel',end);
 cv.addEventListener('wheel',e=>{if(!CR)return;e.preventDefault&&e.preventDefault();CR.zoom=Math.min(4,Math.max(1,CR.zoom*(e.deltaY<0?1.08:1/1.08)));$('cropZoom').value=String(CR.zoom);drawCrop()});
 cv.addEventListener('keydown',e=>{const k={ArrowLeft:[-12,0],ArrowRight:[12,0],ArrowUp:[0,-12],ArrowDown:[0,12]}[e.key];if(k){e.preventDefault&&e.preventDefault();move(-k[0],-k[1])}});
 $('cropZoom').addEventListener('input',e=>{if(!CR)return;CR.zoom=Math.min(4,Math.max(1,parseFloat(e.target.value)||1));drawCrop()});
 $('cropOk').addEventListener('click',cropDone);$('cropCancel').addEventListener('click',closeCrop);
 $('cropModal').addEventListener('click',e=>{if(e.target===$('cropModal'))closeCrop()});
 $('pvClose').addEventListener('click',pvClose);$('pvModal').addEventListener('click',e=>{if(e.target===$('pvModal'))pvClose()});
 $('pvEdit').addEventListener('click',()=>{pvClose();location.hash='#mypage'});
 document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(CR)closeCrop();else if(!$('pvModal').hidden)pvClose()})}

// ---- マイページの画面 ----
let draft={...P};   // 画面で編集中の内容(「保存」で確定)
let HT=[],HSIG='';
function paintHist(can){const l=can?histList():[],sig=l.map(x=>x.length+x.slice(-16)).join(',')+'#'+l.indexOf(draft.img)+(can?'y':'n');
 $('mpHistNote').hidden=!can;if(sig===HSIG)return;HSIG=sig;
 HT.forEach(e=>e.remove());HT=[];
 l.forEach(h=>{const w=mk('span','mp-hw'),sel=h===draft.img;
  const b=mk('button','ghost mp-hs');b.type='button';b.setAttribute('aria-pressed',sel?'true':'false');b.setAttribute('aria-label','前にアップロードした画像を使う');
  const i=mk('img','mp-thumb');i.src=h;i.alt='';b.append(i);b.addEventListener('click',()=>{draft.img=h;paint();commit()});w.append(b);
  if(!sel){const x=mk('button','mp-hx');x.type='button';x.textContent='×';x.setAttribute('aria-label','この画像を履歴から消す');x.addEventListener('click',()=>{histDel(h);HSIG='';paint()});w.append(x)}   // 使っている画像は、消せない(消しても、すぐ履歴に戻るため)
  $('mpIcons').append(w);HT.push(w)})}
function paint(){const nm=(draft.name||'').trim(),shown=nm||displayName(),can=canImage();
 const av=$('mpAv');av.textContent='';av.style.color=draft.color;
 const node=avatarNode(draft.icon+':'+draft.color,{img:draft.img});av.append(node.firstChild);
 $('mpName').textContent=shown;$('mpBioView').textContent=draft.bio||'(自己紹介は、まだありません)';
 $('mpFull').textContent='チャットとダイスには「'+shown+'('+charLabel()+')」と表示されます。カッコの中は、ダイスツールで選んでいる探索者(選んでいなければ KP)です。';
 $('mpCount').textContent=(draft.bio||'').length+' / 200';
 [...$('mpIcons').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===draft.icon&&!draft.img?'true':'false'));
 // 画像のタイルは、いつも「画像を追加」。アップロードした画像は、そのとなりに履歴のタイルとして並ぶ(新しい順に5つまで)
 { const t=$('mpImgPick');t.hidden=!can;paintHist(can) }
 [...$('mpColors').children].forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===draft.color?'true':'false'));
 $('mpImgBox').hidden=!(can&&draft.img);$('mpBioPubBox').hidden=!can;   // ログインが必要な項目(画像のアイコン・自己紹介の公開)は、ログインしてから出す。画像の公開の切り替えは、画像を選んだときだけ
 const bioOk=!!(draft.bio||'').trim();
 $('mpBioPub').disabled=!can||!bioOk;$('mpBioPub').checked=!(can&&bioOk&&draft.bioPub);   // チェック=非公開(使えないときは、実際に非公開なのでチェック済みで見せる)
 $('mpBioNote').textContent=!can?'自己紹介を公開するには、ログインが必要です。いまは、自分だけが見られます。':!bioOk?'自己紹介を書くと、公開・非公開を選べます。':draft.bioPub?'公開中: ほかの人が読める場所に置かれます。見せたくないときは、上のチェックをオンにしてください。ほかの人が見られる画面は、これから追加します。':'非公開にしています。自分だけが見られます。';
 $('mpPub').disabled=!can||!draft.img;$('mpPub').checked=!(can&&draft.img&&draft.pub);
 $('mpImgNote').textContent=!can||!draft.img?'':draft.pub?'公開中: ほかの人のチャットに、この画像が表示されます。見せたくないときは、上の「非公開にする」のチェックをオンにしてください。画像をやめるときは、線画のアイコンを選びます。'+(pubStatus==='ok'?'(サーバーに置かれたことを確認しました)':pubStatus==='err'?'(ただし、サーバーへの公開に失敗しています。上の通知を確認してください)':''):'非公開にしています。ほかの人の画面では、この画像ではなく、線画のアイコンになります。画像を見せたいときは、上の「非公開にする」のチェックをオフにしてください。画像をやめるときは、線画のアイコンを選びます。';
 const a=acct();$('mpAcct').textContent=!configured()?'':a&&a.name?'この内容は、アカウントにも保存されます(別の端末でも同じ内容を使えます)。':'上の「アカウント」でログインすると、画像のアイコンと自己紹介の公開が使えるようになります。別の端末でも同じ内容を使えます。';
 redraw()}
function load(){if(P.img)histAdd(P.img);draft={...P};$('mpNameIn').value=P.name;$('mpBio').value=P.bio;paint()}
let sayT=null;
const say=(m,ok)=>{const e=$('mpMsg');e.textContent=m;e.dataset.ok=ok?'1':'';if(sayT){clearTimeout(sayT);sayT=null}if(m&&ok)sayT=setTimeout(()=>{e.textContent='';e.dataset.ok='';sayT=null},2200)};   // 画面下に出る小さな通知。保存できた知らせは自動で消える
// ---- 自動保存: アイコン・色・画像・公開の切り替えはすぐ、表示名・自己紹介は入力が止まって少ししたら(入力欄から離れたときもすぐ) ----
let saveT=null,selfEv=false;
function commit(force){if(saveT){clearTimeout(saveT);saveT=null}
 const before=JSON.stringify(P),next=JSON.stringify({...P,...clean(draft)});
 if(!force&&before===next)return;
 selfEv=true;try{setProfile(draft)}finally{selfEv=false}   // 自分で起こした変更では、画面の入力欄を作り直さない(入力中のカーソルが飛ぶため)
 say('保存しました',true);paint()}
const later=()=>{if(saveT)clearTimeout(saveT);saveT=setTimeout(()=>{saveT=null;commit()},700)};
export function init(){
 const ic=$('mpIcons'),co=$('mpColors');
 ICONS.forEach(v=>{const b=mk('button','ghost mp-ic');b.type='button';b.dataset.v=v;b.setAttribute('aria-label','アイコン: '+v);const i=mk('i');i.setAttribute('data-lucide',v);b.append(i);b.addEventListener('click',()=>{draft.icon=v;draft.img='';paint();commit()});ic.append(b)});   // 線画を選ぶと、画像はやめる
 ic.append($('mpImgPick'));   // 画像のタイルは、線画のアイコンの最後に並べる
 COLORS.forEach(v=>{const b=mk('button','mp-co');b.type='button';b.dataset.v=v;b.style.background=v;b.setAttribute('aria-label','色 '+v);b.addEventListener('click',()=>{draft.color=v;paint();commit()});co.append(b)});
 $('mpNameIn').addEventListener('input',e=>{draft.name=e.target.value.slice(0,20);paint();later()});
 $('mpNameIn').addEventListener('change',()=>commit());
 $('mpBio').addEventListener('input',e=>{draft.bio=e.target.value.slice(0,200);paint();later()});
 $('mpBio').addEventListener('change',()=>commit());
 $('mpImgPick').addEventListener('click',()=>$('mpImgFile').click());
 $('mpImgFile').addEventListener('change',async e=>{const f=e.target.files&&e.target.files[0];if(!f)return;say('画像を処理中…');
  try{await openCrop(f);say('')}catch(err){say(err&&err.message?err.message:'画像を読み込めませんでした')}
  e.target.value='';paint()});
 $('mpPub').addEventListener('change',e=>{draft.pub=!e.target.checked;paint();commit()});
 $('mpBioPub').addEventListener('change',e=>{draft.bioPub=!e.target.checked;paint();commit()});
 initCrop();
 $('mpForm').addEventListener('submit',e=>{e.preventDefault&&e.preventDefault();commit()});   // 入力欄で Enter を押したとき
 document.addEventListener('view',e=>{if(e.detail==='mypage'){load();say('')}else{if(CR)closeCrop();if(saveT)commit()}});   // 入力の途中でほかの画面へ移っても、保存する
 document.addEventListener('profile:change',()=>{if(!selfEv)load()});
 document.addEventListener('profile:sync',e=>{const d=e.detail||{};paint();
  if(d.denied)say('アカウントへの保存が拒否されました。Firebaseの「ルール」に、最新の firebase-rules.json を貼って「公開」してください。');
  else if(d.failed)say('アカウントへの保存・公開に失敗しました。通信を確認して、もう一度お試しください。')});
 document.addEventListener('account:change',()=>{pull().then(()=>load())});
 load();pull()}
