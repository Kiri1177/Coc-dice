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
