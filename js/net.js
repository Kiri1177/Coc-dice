// 端末をまたぐチャットの共有(Firebase Realtime Database)。
// js/firebase-config.js に接続設定が入っているときだけ動く。空なら何もしない(今までどおり、この端末の中だけ)。
// 物語の部屋(ABYSS / SYSTEM / 自分の記録の部屋)は共有しない(chat.js 側で呼ばない)。
const CFG=()=>window.COC_FIREBASE||{};
export const configured=()=>{const c=CFG();return !!(c.apiKey&&c.databaseURL)};
export const SDK='https://www.gstatic.com/firebasejs/10.12.5/';   // 公式SDK(compat版。固定バージョン)
let app=null,loading=null;
export function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('load '+src));(document.head||document.documentElement).append(s)})}
function sdk(){if(window.firebase&&window.firebase.database)return Promise.resolve();
 return loading||(loading=loadScript(SDK+'firebase-app-compat.js').then(()=>loadScript(SDK+'firebase-database-compat.js')))}
// 共有の入口(アプリ本体とデータベース)。チャットとアカウントの両方が使う
export async function firebaseApp(){await sdk();if(!app)app=window.firebase.initializeApp(CFG());return app}
async function db(){const a=await firebaseApp();return window.firebase.database(a)}
export const database=db;

// 部屋の識別子: 「ルーム名+パスワード」のSHA-256。サーバーには名前もパスワードも送らない(同じ組み合わせの人だけが、同じ部屋にたどり着く)
export async function roomId(name,pass){const s='coc-room\u0000'+String(name).normalize('NFKC').trim()+'\u0000'+String(pass);
 try{const c=window.crypto&&window.crypto.subtle;if(c){const b=new Uint8Array(await c.digest('SHA-256',new TextEncoder().encode(s)));return[...b].map(x=>x.toString(16).padStart(2,'0')).join('')}}catch(e){}
 let h1=5381,h2=52711;for(const ch of s){h1=((h1<<5)+h1+ch.charCodeAt(0))>>>0;h2=((h2<<5)^h2^ch.charCodeAt(0))>>>0}
 return 'x'+h1.toString(36)+h2.toString(36)+s.length.toString(36)}

// 部屋につないで、届いたメッセージ(直近200件+これから)を onMsg に渡す。onState: 'connecting' | 'ok' | 'err'。戻り値=切断する関数
export function connect(id,onMsg,onState){let off=false,ref=null,conn=null,everOk=false;
 const t=setTimeout(()=>{if(!everOk&&!off)onState('err')},10000);   // 10秒つながらなければ「共有できません」
 (async()=>{try{const d=await db();if(off)return;
  conn=d.ref('.info/connected');conn.on('value',s=>{if(s.val()){everOk=true;clearTimeout(t);onState('ok')}else if(everOk)onState('connecting')});
  ref=d.ref('rooms/'+id).limitToLast(200);
  const h=s=>{const v=s.val();if(v&&typeof v==='object')onMsg({...v,i:s.key})};
  ref.on('child_added',h,()=>onState('err'));ref.on('child_changed',h)
 }catch(e){if(!off){clearTimeout(t);onState('err')}}})();
 return()=>{off=true;clearTimeout(t);try{ref&&ref.off('child_added');ref&&ref.off('child_changed');conn&&conn.off('value')}catch(e){}}}

// 1件送る。m.i(メッセージID)をそのままキーにするので、自分の送信が戻ってきても重複しない。時刻はサーバー時刻
export function send(id,m){return db().then(d=>{const v={n:String(m.n||'').slice(0,60),t:String(m.t||'').slice(0,500),ts:window.firebase.database.ServerValue.TIMESTAMP};
 if(m.u)v.u=String(m.u).slice(0,60);if(m.a)v.a=String(m.a).slice(0,40);if(m.p)v.p=String(m.p).slice(0,40);if(m.r)v.r=String(m.r).slice(0,2000);return d.ref('rooms/'+id+'/'+m.i).set(v)})}
