// 探索者シートの自動計算(画面に依存しない純粋な計算。tests/sheet.js で単体テストする)
const n=v=>+v||0;
export const AB=['STR','CON','POW','DEX','APP','SIZ','INT','EDU'];
// 能力値の「いまの値」=初期値(ab)+増加分(abAdd。成長など)+一時的な増減(abTmp)。計算・出力は、すべてこれを使う
export const abv=(s,k)=>n(s.ab&&s.ab[k])+n(s.abAdd&&s.abAdd[k])+n(s.abTmp&&s.abTmp[k]);
// HP・MP・SAN・アイデア・幸運の「増加分(a)」と「一時(t)」(独自方式にある項目)
export const DV=['HP','MP','SAN','IDE','LUCK'];
export const dvAdj=(s,k)=>{const d=s.dv&&s.dv[k];return d?n(d.a)+n(d.t):0};
// 技能の合計。初期値と合計は、画面から直接は変えられない(合計は、必ず内訳の足し算)。tmp=一時的な増加
export const tot=k=>n(k.init)+n(k.job)+n(k.int)+n(k.grow)+n(k.tmp)+n(k.other);
// ダメージボーナス・ビルド(STR+SIZ から)
export function dbBuild(six,sum){
 if(six){const t=sum<=12?'-1D6':sum<=16?'-1D4':sum<=24?'±0':sum<=32?'+1D4':sum<=40?'+1D6':'+'+(1+Math.ceil((sum-40)/16))+'D6';return{db:t,build:null}}
 if(sum<=64)return{db:'-2',build:-2};if(sum<=84)return{db:'-1',build:-1};if(sum<=124)return{db:'0',build:0};
 if(sum<=164)return{db:'+1D4',build:1};if(sum<=204)return{db:'+1D6',build:2};
 const k=Math.floor((sum-205)/80);return{db:'+'+(2+k)+'D6',build:3+k}}
// 7版の移動率(能力値と年齢から)
export function mov7(a,age){const S=n(a.STR),D=n(a.DEX),Z=n(a.SIZ);let m=S<Z&&D<Z?7:S>Z&&D>Z?9:8,adj=0;
 const y=parseInt(String(age==null?'':age).normalize('NFKC'),10);if(y>=40)adj=-Math.min(5,Math.floor(y/10)-3);return{mov:m+adj,base:m,adj}}
export function calc(s){const a0=s.ab||{},six=s.ver===6,A={};AB.forEach(k=>A[k]=abv(s,k));
 const my=(s.skills||[]).find(k=>k.n==='クトゥルフ神話'),sum=A.STR+A.SIZ,d=dbBuild(six,sum);
 const hp0=six?Math.ceil((A.CON+A.SIZ)/2):Math.floor((A.CON+A.SIZ)/10),mp0=six?A.POW:Math.floor(A.POW/5),san0=six?A.POW*5:A.POW,idea0=six?A.INT*5:A.INT,luck0=six?A.POW*5:n(s.luck);
 const r={hpMax:hp0+dvAdj(s,'HP'),mpMax:mp0+dvAdj(s,'MP'),sanInit:san0+dvAdj(s,'SAN'),sanMax:99-(my?tot(my):0),
  idea:idea0+dvAdj(s,'IDE'),know:six?A.EDU*5:A.EDU,luck:six?luck0+dvAdj(s,'LUCK'):null,db:d.db,build:d.build,
  hpBase:hp0,mpBase:mp0,sanBase:san0,ideaBase:idea0,luckBase:luck0,   // 増加分・一時を足す前の値(独自方式の v)
  jobP:six?n(a0.EDU)*20:n(a0.EDU)*4,intP:six?n(a0.INT)*10:n(a0.INT)*2,   // 技能Pは、初期値の能力値から
  jobUsed:(s.skills||[]).reduce((x,k)=>x+n(k.job),0),intUsed:(s.skills||[]).reduce((x,k)=>x+n(k.int),0)};
 r.luckV=six?r.luck:luck0+dvAdj(s,'LUCK');   // 幸運(7版は、保存した値+増加分+一時)
 if(!six){const m=mov7(A,s.basic&&s.basic.age);r.mov=m.mov;r.movAdj=m.adj}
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
export function setTotal(k,v){k.other=v-n(k.init)-n(k.job)-n(k.int)-n(k.grow)-n(k.tmp);k.tot=null;return k}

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

// ---- 標準の技能の一覧(初期値)・新規シート・保存済みシートの補完 ----
// @d=回避(DEX×2 / 7版は DEX÷2)・@l=母国語(EDU×5 / 7版は EDU)。能力値で決まる
export const SK={
6:{戦闘:"回避:@d|キック:25|組み付き:25|こぶし(パンチ):50|頭突き:10|投擲:25|マーシャルアーツ:1|拳銃:20|サブマシンガン:15|ショットガン:30|マシンガン:15|ライフル:25",
探索:"応急手当:30|鍵開け:1|隠す:15|隠れる:10|聞き耳:25|忍び歩き:10|写真術:10|精神分析:1|追跡:10|登攀:40|図書館:25|目星:25",
行動:"運転(自動車):20|機械修理:20|重機械操作:1|乗馬:5|水泳:25|製作:1|操縦:1|跳躍:25|電気修理:10|電子工学:1|ナビゲート:10|変装:1",
交渉:"言いくるめ:5|信用:15|説得:15|値切り:5|母国語:@l",
知識:"医学:5|オカルト:5|化学:1|クトゥルフ神話:0|芸術:5|経理:10|考古学:1|コンピューター:1|心理学:5|人類学:1|生物学:1|地質学:1|天文学:1|博物学:10|物理学:1|法律:5|薬学:1|歴史:20|他言語:1"},
7:{戦闘:"回避:@d|近接戦闘(格闘):25|投擲:20|射撃(拳銃):20|射撃(ライフル/ショットガン):25|射撃(サブマシンガン):15|射撃(マシンガン):10",
探索:"応急手当:30|鍵開け:1|手さばき:10|隠密:20|聞き耳:20|精神分析:1|追跡:10|登攀:20|図書館:20|目星:25",
行動:"運転:20|機械修理:10|重機械操作:1|乗馬:5|水泳:20|跳躍:20|電気修理:10|ナビゲート:10|変装:5|サバイバル:10",
交渉:"威圧:15|言いくるめ:5|信用:0|説得:10|魅惑:15|母国語:@l",
知識:"医学:1|オカルト:5|化学:1|クトゥルフ神話:0|芸術/製作:5|経理:5|考古学:1|コンピューター:5|心理学:10|人類学:1|生物学:1|地質学:1|電子工学:1|天文学:1|博物学:10|物理学:1|法律:5|薬学:1|歴史:5|言語(他):1"}};
export const CATS=['戦闘','探索','行動','交渉','知識','その他'];
// 標準の技能なら、その初期値(能力値で決まるものは、いまの能力値から)。標準でない(足した)技能は null
export function stdInitOf(s,k){const t=SK[s.ver]&&SK[s.ver][k.cat];if(!t||!k.n)return null;
 const hit=t.split('|').map(x=>x.split(':')).find(([nm])=>splitName(nm).n===k.n);if(!hit)return null;const v=hit[1];
 if(v[0]==='@')return v[1]==='d'?(s.ver===6?abv(s,'DEX')*2:Math.floor(abv(s,'DEX')/2)):(s.ver===6?abv(s,'EDU')*5:abv(s,'EDU'));return +v}
export function mkSkills(v){return Object.entries(SK[v]).flatMap(([cat,t])=>t.split('|').map(x=>{const [nm,i]=x.split(':'),a=i[0]==='@';return{...splitName(nm),cat,init:a?0:+i,job:0,int:0,grow:0,tmp:0,other:0,tot:null,auto:a?i.slice(1):''}}))}
export function autoInit(s){s.skills.forEach(k=>{if(k.auto){const v=stdInitOf(s,k);if(v!==null)k.init=v}})}
export function mkSheet(v){const ab={};AB.forEach(k=>ab[k]=0);
 const s={id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),ver:v,basic:{},ab,hp:{cur:0,max:0,min:0},mp:{cur:0,max:0,min:0},san:{cur:0,max:99,min:0},luck:0,auto:{hp:true,mp:true,san:true},skills:mkSkills(v),bg:{history:'',memo:''}};
 return normalizeSheet(s)}
const BASIC=['name','job','age','sex','origin','school','url','height','weight','skin','eye','hair'];
// 保存済み・サーバーから読んだシートを、いまの形にそろえる(足りない項目を補う。値は変えない)。何度やっても同じ
// ・初期値と合計は、固定。標準の技能の初期値は、標準の値(違っていたら、差を「その他」に移す。合計は変わらない)
// ・足した技能(標準にない)は add=true(初期値だけ、足したときに決められる)
// ・以前あった「合計の上書き(tot)」は、「その他」に移す(合計は変わらない)
export function normalizeSheet(s){
 if(!s.ab||typeof s.ab!=='object')s.ab={};
 ['abAdd','abTmp'].forEach(f=>{if(!s[f]||typeof s[f]!=='object'||Array.isArray(s[f]))s[f]={}});
 AB.forEach(k=>{if(s.ab[k]==null)s.ab[k]=0;if(s.abAdd[k]==null)s.abAdd[k]=0;if(s.abTmp[k]==null)s.abTmp[k]=0});
 if(!s.dv||typeof s.dv!=='object'||Array.isArray(s.dv))s.dv={};
 DV.forEach(k=>{const d=s.dv[k]=(s.dv[k]&&typeof s.dv[k]==='object')?s.dv[k]:{};if(d.a==null)d.a=0;if(d.t==null)d.t=0});
 s.cmd=s.cmd==='cc'?'cc':'ccb';
 const b=s.basic=(s.basic&&typeof s.basic==='object')?s.basic:{};BASIC.forEach(k=>{if(b[k]==null)b[k]=''});
 if(s.luck==null)s.luck=0;
 const m=s.money=(s.money&&typeof s.money==='object')?s.money:{};['income','hand','bank','assets','real'].forEach(k=>{if(m[k]==null)m[k]=''});
 ['weapons','items','spells','entities','scenarios'].forEach(k=>{if(!Array.isArray(s[k]))s[k]=[]});
 const fill=(arr,fs)=>arr.forEach(x=>{for(const f of fs){if(x[f]==null)x[f]=''}});
 fill(s.weapons,['n','skill','prob','dmg','range','hits','ammo','dur','brk','note']);fill(s.items,['n','unit','price','note']);s.items.forEach(x=>{if(x.qty==null||x.qty==='')x.qty=1});
 fill(s.spells,['n','note']);s.spells.forEach(x=>{if(!x.kind)x.kind='魔導書'});fill(s.entities,['n','note']);fill(s.scenarios,['n','note']);
 if(!s.bg||typeof s.bg!=='object')s.bg={};if(s.bg.history==null)s.bg.history='';if(s.bg.memo==null)s.bg.memo='';
 if(!Array.isArray(s.skills))s.skills=[];
 s.skills.forEach(k=>{if(k.tmp==null)k.tmp=0;
  if(k.tot!=null){const sum=n(k.init)+n(k.job)+n(k.int)+n(k.grow)+n(k.tmp)+n(k.other);k.other=n(k.other)+(+k.tot||0)-sum;k.tot=null}
  const sv=stdInitOf(s,k);
  if(sv===null)k.add=true;else{if(n(k.init)!==sv){k.other=n(k.other)+n(k.init)-sv;k.init=sv}delete k.add}});
 return s}

// ---- アカウントでの管理: 端末の保存と、サーバー users/<uid>/sheets の突き合わせ ----
// 各シートは owner(持ち主のuid。''=アカウントに移していない)・u(最後に変えた時刻)・sy(サーバーに置いたことがあるか)を持つ
export const isVisible=(s,uid)=>!s.owner||s.owner===uid;
// サーバーから読んだ { id: 文字列 } を、使えるシートだけの { id: シート } にする(壊れたもの・大きすぎるものは捨てる)
export function parseRemote(val){const m={};if(!val||typeof val!=='object')return m;
 for(const [id,str] of Object.entries(val)){if(typeof str!=='string'||str.length>60000)continue;let o;try{o=JSON.parse(str)}catch(e){continue}
  if(o&&typeof o==='object'&&o.id===id&&(o.ver===6||o.ver===7)&&o.ab&&typeof o.ab==='object'&&Array.isArray(o.skills)&&o.hp&&o.mp&&o.san&&o.basic&&typeof o.basic==='object')m[id]=normalizeSheet(o)}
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
