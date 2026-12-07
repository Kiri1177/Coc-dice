// 探索者シートの自動計算(画面に依存しない純粋な計算。tests/sheet.js で単体テストする)
const n=v=>+v||0;
export const tot=k=>k.tot!=null?k.tot:n(k.init)+n(k.job)+n(k.int)+n(k.grow)+n(k.other);
// ダメージボーナス・ビルド(STR+SIZ から)
export function dbBuild(six,sum){
 if(six){const t=sum<=12?'-1D6':sum<=16?'-1D4':sum<=24?'±0':sum<=32?'+1D4':sum<=40?'+1D6':'+'+(1+Math.ceil((sum-40)/16))+'D6';return{db:t,build:null}}
 if(sum<=64)return{db:'-2',build:-2};if(sum<=84)return{db:'-1',build:-1};if(sum<=124)return{db:'0',build:0};
 if(sum<=164)return{db:'+1D4',build:1};if(sum<=204)return{db:'+1D6',build:2};
 const k=Math.floor((sum-205)/80);return{db:'+'+(2+k)+'D6',build:3+k}}
// 7版の移動率(能力値と年齢から)
export function mov7(a,age){const S=n(a.STR),D=n(a.DEX),Z=n(a.SIZ);let m=S<Z&&D<Z?7:S>Z&&D>Z?9:8,adj=0;
 const y=parseInt(String(age==null?'':age).normalize('NFKC'),10);if(y>=40)adj=-Math.min(5,Math.floor(y/10)-3);return{mov:m+adj,base:m,adj}}
export function calc(s){const a=s.ab||{},six=s.ver===6,my=(s.skills||[]).find(k=>k.n==='クトゥルフ神話'),sum=n(a.STR)+n(a.SIZ),d=dbBuild(six,sum);
 const hpMax=six?Math.ceil((n(a.CON)+n(a.SIZ))/2):Math.floor((n(a.CON)+n(a.SIZ))/10);
 const r={hpMax,mpMax:six?n(a.POW):Math.floor(n(a.POW)/5),sanInit:six?n(a.POW)*5:n(a.POW),sanMax:99-(my?tot(my):0),
  idea:six?n(a.INT)*5:n(a.INT),know:six?n(a.EDU)*5:n(a.EDU),luck:six?n(a.POW)*5:null,db:d.db,build:d.build,
  jobP:six?n(a.EDU)*20:n(a.EDU)*4,intP:six?n(a.INT)*10:n(a.INT)*2,
  jobUsed:(s.skills||[]).reduce((x,k)=>x+n(k.job),0),intUsed:(s.skills||[]).reduce((x,k)=>x+n(k.int),0)};
 if(!six){const m=mov7(a,s.basic&&s.basic.age);r.mov=m.mov;r.movAdj=m.adj}
 return r}
// 保存済み・取り込んだシートで、いまの値が計算結果と同じなら「自動」とみなす(違う=手で決めた値なので、勝手に上書きしない)
export function guessAuto(s){const c=calc(s);return{hp:n(s.hp.max)===c.hpMax,mp:n(s.mp.max)===c.mpMax,san:n(s.san.max)===c.sanMax}}
// 能力値などを変えたあとに、「自動」の項目の【上限だけ】を計算し直す。現在値には触らない(能力値を変えても、いまのHP・MP・SANはそのままにしたい人が多いため。ユーザー指示)
export function applyAuto(s){const c=calc(s),au=s.auto||{};
 if(au.hp)s.hp.max=c.hpMax;if(au.mp)s.mp.max=c.mpMax;if(au.san)s.san.max=c.sanMax;
 return c}
// 「現在のHP・MP・SANを上限にする」ボタン。HP・MPは上限まで。SANは、上限(99−神話)ではなく、POWから決まる初期値まで(上限を超えない)
export function fillCurrent(s){const c=calc(s);s.hp.cur=n(s.hp.max);s.mp.cur=n(s.mp.max);s.san.cur=Math.min(c.sanInit,n(s.san.max))}
// ---- 「芸術(絵画)」のように、名前を足して使う技能 ----
// 技能は「基本の名前 n」(芸術)と「名前 sub」(絵画)を別々に持つ。ダイス・ココフォリア・絞り込みには、組み立てた名前 fullName を使う
export const SPECIAL=['芸術','芸術/製作','製作','創作','操縦','運転','母国語','他言語','言語(他)'];
// 保存済み・初期の「運転(自動車)」のような名前を、基本の名前と名前に分ける(対象の技能だけ。「近接戦闘(格闘)」などは、そのまま)
export function splitName(n){const m=String(n==null?'':n).match(/^(.*?)[(\uFF08]([^)\uFF09]*)[)\uFF09]\s*$/);   // 半角・全角どちらのカッコも読む
 if(m&&SPECIAL.includes(m[1].trim()))return{n:m[1].trim(),sub:m[2].trim()};return{n:String(n==null?'':n),sub:''}}
export function fullName(k){const n=String(k.n==null?'':k.n),sub=String(k.sub==null?'':k.sub).trim();if(!sub)return n;return n.replace(/[(\uFF08]他[)\uFF09]$/,'')+'('+sub+')'}

// ---- 取り込み: 合計だけが分かっているとき(ココフォリアの駒には、職業P・興味P・成長の内訳が書かれていない) ----
// 初期値より高い分は、内訳が分からないので「その他」に入れる(初期値+その他=合計。内訳が0なのに初期値より高い、という見え方にならない)
export function setTotal(k,v){k.other=v-n(k.init)-n(k.job)-n(k.int)-n(k.grow);k.tot=null;return k}

// 内訳が分からない差(rows の other に入っている、初期値との差)を、職業P→興味P→その他の順に振り分ける(ユーザー案)
// ・職業Pの上限は EDU から、興味Pの上限は INT から決まる(6版: EDU×20・INT×10 / 7版: EDU×4・INT×2 の目安)。すでに技能に入っている職業・興味の分は、上限から引く
// ・差の大きい技能から順に(実際のキャラは、職業技能のほうが大きく伸ばす傾向があるため)。1つの技能の途中で職業Pが足りなくなったら、残りは興味P、それでも余れば「その他」
// ・クトゥルフ神話は、職業P・興味Pでは上げられないので「その他」のまま / 7版の信用は、職業Pでしか上げられないので、興味Pには入れない
// ・合計(初期+職業+興味+成長+その他)は変わらない。実際の割り振りと同じとは限らない(内訳は、元のデータから分からないため)
export function allocateUnexplained(s,rows){const c=calc(s);let jl=Math.max(0,c.jobP-c.jobUsed),il=Math.max(0,c.intP-c.intUsed);
 const todo=rows.map((k,i)=>({k,i})).filter(({k})=>n(k.other)>0&&k.n!=='クトゥルフ神話').sort((x,y)=>n(y.k.other)-n(x.k.other)||x.i-y.i);
 for(const {k} of todo){let d=n(k.other);
  const j=Math.min(d,jl);k.job=n(k.job)+j;d-=j;jl-=j;
  if(d>0&&!(s.ver===7&&k.n==='信用')){const t=Math.min(d,il);k.int=n(k.int)+t;d-=t;il-=t}
  k.other=d}}

// ---- アカウントでの管理: 端末の保存と、サーバー users/<uid>/sheets の突き合わせ ----
// 各シートは owner(持ち主のuid。''=アカウントに移していない)・u(最後に変えた時刻)・sy(サーバーに置いたことがあるか)を持つ
export const isVisible=(s,uid)=>!s.owner||s.owner===uid;
// サーバーから読んだ { id: 文字列 } を、使えるシートだけの { id: シート } にする(壊れたもの・大きすぎるものは捨てる)
export function parseRemote(val){const m={};if(!val||typeof val!=='object')return m;
 for(const [id,str] of Object.entries(val)){if(typeof str!=='string'||str.length>60000)continue;let o;try{o=JSON.parse(str)}catch(e){continue}
  if(o&&typeof o==='object'&&o.id===id&&(o.ver===6||o.ver===7)&&o.ab&&typeof o.ab==='object'&&Array.isArray(o.skills)&&o.hp&&o.mp&&o.san&&o.basic&&typeof o.basic==='object')m[id]=o}
 return m}
// all=端末にある全シート / remote=parseRemote の結果 / deleted=この端末で消した印(サーバーに残っていたら消す)
// 戻り: sheets=突き合わせたあとの全シート / up=サーバーに送るid / drop=他の端末で消されたので、端末から外したid / remove=サーバーから消すid
export function planSync(all,remote,uid,deleted=[]){const out=[],up=[],drop=[],seen=new Set(),del=new Set(deleted),have=new Set(all.map(s=>s.id));
 for(const s of all){
  if(s.owner!==uid){out.push(s);continue}   // 持ち主がいない・ほかのアカウントのものには、触らない
  seen.add(s.id);const r=remote[s.id];
  if(r){if(n(r.u)>n(s.u))out.push({...r,owner:uid,sy:1});else{out.push({...s,sy:1});if(n(s.u)>n(r.u))up.push(s.id)}}   // 新しいほうを使う
  else if(s.sy)drop.push(s.id);   // 一度サーバーに置いたのに無い = 他の端末で消された
  else{out.push(s);up.push(s.id)}   // まだ一度も置いていない
 }
 for(const [id,r] of Object.entries(remote)){if(have.has(id)||del.has(id))continue;out.push({...r,owner:uid,sy:1})}   // サーバーにだけあるもの(別の端末で作った)。端末に同じidのものがある(別の持ち主など)ときは、重ねて入れない
 return{sheets:out,up,drop,remove:[...del].filter(id=>remote[id])}}
// この端末の「持ち主のいない」シートを、アカウントに移す
export function claimUnowned(all,uid,now){const ids=[];const sheets=all.map(s=>{if(s.owner)return s;ids.push(s.id);return{...s,owner:uid,u:Math.max(n(s.u),now),sy:0}});return{sheets,ids}}
