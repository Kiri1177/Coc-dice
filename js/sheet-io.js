// 探索者シートの書き出し・読み込み(画面に依存しない純粋な関数。tests/sheetio.js で単体テストする)
//   ・独自方式(方式.txt)  ・ココフォリアの駒(JSON)  ・チャバレ(チャットパレット)
// 読み込みは、貼られた文字の形から、どの方式かを自動で見分ける(detectFormat / importAny)
import {AB,DV,abv,dvAdj,tot,calc,fullName,splitName,setTotal,allocateUnexplained,guessAuto,applyAuto,fillCurrent,mkSheet,autoInit} from './sheet-calc.js';
const n=v=>+v||0;
const nk=s=>String(s).normalize('NFKC').replace(/\s+/g,'').replace(/\*/g,'×');

// ================= チャバレ =================
// 能力値・アイデア・知識・幸運・正気度・技能の、判定の行。コマンドは、シートの cmd(ccb か cc)
export function palette(s){const six=s.ver===6,c=calc(s),C=s.cmd==='cc'?'CC':'CCB',L=[];
 AB.forEach(k=>L.push(`${C}<=${six?abv(s,k)*5:abv(s,k)}【${k}×5】`));
 L.push(`${C}<=${c.idea}【アイデア】`,`${C}<=${c.know}【知識】`,`${C}<=${c.luckV}【幸運】`);
 L.push(`${C}<=${s.san.cur}【正気度】`);
 s.skills.forEach(k=>{const t=tot(k),f=fullName(k);if(t>0&&f)L.push(`${C}<=${t}【${f}】`)});
 return L.join('\n')}

// 判定の行を読んで、シートに入れる。setAb=true のときは、「STR×5」の行から能力値も決める(チャバレには、能力値の欄が無い)
function applyPalette(s,text,setAb){
 const six=s.ver===6,lines=String(text||'').normalize('NFKC').split(/\r?\n/),rows=[];
 lines.forEach(l=>{const m=l.trim().match(/^(CCB?)<=(\d+)\s*【(.+?)】/i);if(m){rows.push({c:m[1].toUpperCase(),v:+m[2],raw:m[3].trim()})}});
 if(rows.some(r=>r.c==='CC')&&!rows.some(r=>r.c==='CCB'))s.cmd='cc';
 if(setAb)rows.forEach(r=>{const m=nk(r.raw).match(/^(STR|CON|POW|DEX|APP|SIZ|INT|EDU)×5$/i);if(m)s.ab[m[1].toUpperCase()]=six?Math.round(r.v/5):r.v});
 autoInit(s);   // 回避・母国語の初期値は、能力値から決まる。先に入れておく(入れないと、初期値0・合計だけ高い、という見え方になる)
 let sanCur=null;const used=new Set();   // 同じ名前の行が2つあっても(「芸術」と「芸術(彫刻)」)、1つの行を2回使わない
 rows.forEach(r=>{const nm=nk(r.raw),v=r.v;
  if(/×5$/.test(nm)||nm==='アイデア'||nm==='アイディア'||nm==='知識')return;   // 能力値から決まる判定は、技能の行にしない
  if(nm==='正気度'){sanCur=v;return}
  if(nm==='幸運'){if(!six)s.luck=v;return}   // 6版の幸運は、POW×5で決まる
  const f=s.skills.find(k=>!used.has(k)&&nk(fullName(k))===nm);
  if(f){used.add(f);setTotal(f,v)}
  else{const sp=splitName(r.raw),g=sp.sub?s.skills.find(k=>!used.has(k)&&k.n===sp.n&&!k.sub&&!k.add):null;   // 「芸術(絵画)」は、まだ名前の無い「芸術」の行に入れる。2つ目からは、新しい行
   if(g){used.add(g);g.sub=sp.sub;setTotal(g,v)}else s.skills.push({...sp,cat:'その他',init:v,job:0,int:0,grow:0,tmp:0,other:0,tot:null,auto:'',add:true})}});   // 一覧に無い(足された)技能は、取り込んだ値をそのまま初期値に入れる。職業P・興味Pの振り分けの対象にしない
 s.auto=guessAuto(s);
 const had=s.skills.some(k=>(+k.other||0)!==0);allocateUnexplained(s,s.skills.filter(k=>(+k.other||0)>0));s.impNote=had;   // 合計だけでは内訳が分からない。初期値との差を、職業P→興味P→その他に振り分けて、説明を出す
 return sanCur}
export function fromChabare(txt,ver){const s=mkSheet(ver===7?7:6);if(!/^\s*CCB?<=\d+/im.test(String(txt).normalize('NFKC')))return null;
 const san=applyPalette(s,txt,true);s.auto={hp:true,mp:true,san:true};applyAuto(s);fillCurrent(s);if(san!==null)s.san.cur=san;return s}

// ================= ココフォリア =================
export function toCoco(s){return JSON.stringify({kind:'character',data:{name:s.basic.name,memo:s.bg.memo,initiative:abv(s,'DEX'),externalUrl:s.basic.url,
 status:[['HP',s.hp],['MP',s.mp],['SAN',s.san]].map(([l,x])=>({label:l,value:+x.cur,max:+x.max})),params:AB.map(k=>({label:k,value:String(abv(s,k))})),commands:palette(s)}})}
export function fromCoco(txt,ver){let o;try{o=JSON.parse(txt)}catch(e){return null}const d=o&&o.data?o.data:o;if(!d||typeof d!=='object')return null;
 const ps=d.params||[],s=mkSheet(ver===7?7:6);
 s.basic.name=String(d.name||'');s.basic.url=String(d.externalUrl||'');s.bg.memo=String(d.memo||'');
 ps.forEach(p=>{const k=String(p.label).normalize('NFKC').toUpperCase();if(AB.includes(k)&&!isNaN(+p.value))s.ab[k]=+p.value});
 applyPalette(s,String(d.commands||''),false);
 (d.status||[]).forEach(x=>{let l=String(x.label).normalize('NFKC').toUpperCase();if(l==='正気度'||l==='SAN値')l='SAN';const t=l==='HP'?s.hp:l==='MP'?s.mp:l==='SAN'?s.san:null;if(t){t.cur=+x.value||0;t.max=x.max!==''&&x.max!=null?+x.max:t.cur}});
 return s}

// ================= 独自方式(方式.txt) =================
// 1行目: 名前　職業 年齢 性別 出身 学校・学位 身長 体重 肌色 瞳色 髪色 キャラ保管所URL   (空の項目は「-」、項目の中の空白は「_」)
// 2行目: 6版 か 7版 / 3行目: ccb か cc
// 能力値: STR 合計値 v初期値 a増加分 t一時(合計値は頭文字なしの数字。合計=v+a+t)   HP/MP/SAN/IDE/LUCK も同じ形(合計値・v=足す前の値)。HP・MP・SANは、現在値を c で添える(独自の追加)
// 技能: 名前 r成功率 v初期値 o職業P i興味P g成長 o その他 [t一時増加]   (t は 0 でなければ付く。独自の追加)
// 続く見出し: weapon / Equipment & Items / Income & Assets / magic / Supernatural entities encountered / Scenarios completed / memo / history(独自の追加=経歴)
const HEADS=[['weapons','weapon'],['items','Equipment & Items'],['money','Income & Assets'],['spells','magic'],['entities','Supernatural entities encountered'],['scenarios','Scenarios completed'],['memo','memo'],['history','history']];
const SP=v=>{v=String(v==null?'':v).trim().replace(/\s+/g,'_');return v===''?'-':v};
const UN=v=>{v=String(v==null?'':v);return v==='-'?'':v.replace(/_/g,' ')};
const TK=v=>String(v==null?'':v).trim().replace(/\s+/g,'_');
const FREE=v=>String(v==null?'':v).replace(/\r?\n/g,' ').trim();
const KINDS=['呪文','AF','その他'];
export function ownExport(s){const b=s.basic,c=calc(s),six=s.ver===6,L=[];
 L.push(SP(b.name)+'　'+[b.job,b.age,b.sex,b.origin,b.school,b.height,b.weight,b.skin,b.eye,b.hair,b.url].map(SP).join(' '));
 L.push(s.ver+'版');L.push(s.cmd==='cc'?'cc':'ccb');
 AB.forEach(k=>L.push(`${k} ${abv(s,k)} v${n(s.ab[k])} a${n(s.abAdd&&s.abAdd[k])} t${n(s.abTmp&&s.abTmp[k])}`));
 const base={HP:c.hpBase,MP:c.mpBase,SAN:c.sanBase,IDE:c.ideaBase,LUCK:c.luckBase},cur={HP:s.hp.cur,MP:s.mp.cur,SAN:s.san.cur};
 DV.forEach(k=>{const d=(s.dv&&s.dv[k])||{};L.push(`${k} ${n(base[k])+n(d.a)+n(d.t)} v${base[k]} a${n(d.a)} t${n(d.t)}`+(k in cur?` c${n(cur[k])}`:''))});
 s.skills.forEach(k=>{const f=fullName(k);if(!f)return;L.push(`${SP(f)} r${tot(k)} v${n(k.init)} o${n(k.job)} i${n(k.int)} g${n(k.grow)} o${n(k.other)}`+(n(k.tmp)?` t${n(k.tmp)}`:''))});
 L.push('weapon');(s.weapons||[]).forEach(w=>L.push(`${SP(w.n)} p${TK(w.prob)} d${TK(w.dmg)} r${TK(w.range)} n${TK(w.hits)} a${TK(w.ammo)} d${TK(w.dur)} b${TK(w.brk)} ${(w.skill?'【'+FREE(w.skill)+'】':'')+FREE(w.note)}`.trimEnd()));
 L.push('Equipment & Items');(s.items||[]).forEach(x=>L.push(`${SP(x.n)} ${SP(x.unit)} ${SP(x.qty)} ${SP(x.price)} ${FREE(x.note)}`.trimEnd()));
 L.push('Income & Assets');const m=s.money||{};L.push([m.income,m.hand,m.bank,m.assets,m.real].map(SP).join(' '));
 L.push('magic');(s.spells||[]).forEach(x=>L.push(`${SP(x.n)} ${(x.kind&&x.kind!=='魔導書'?'【'+x.kind+'】':'')+FREE(x.note)}`.trimEnd()));
 L.push('Supernatural entities encountered');(s.entities||[]).forEach(x=>L.push(`${SP(x.n)} ${FREE(x.note)}`.trimEnd()));
 L.push('Scenarios completed');(s.scenarios||[]).forEach(x=>L.push(`${SP(x.n)} ${FREE(x.note)}`.trimEnd()));
 L.push('memo');L.push(String(s.bg&&s.bg.memo||''));
 if(s.bg&&s.bg.history){L.push('history');L.push(String(s.bg.history))}
 return L.join('\n')}
const nm2=v=>+v;
export function fromOwn(txt){
 const lines=String(txt==null?'':txt).replace(/\r/g,'').split('\n');let i=0;
 const next=()=>{while(i<lines.length&&lines[i].trim()==='')i++;return i<lines.length?lines[i++]:null};
 const h=next();if(h==null)return null;
 const hs=h.trim(),p=hs.indexOf('　');let name,rest;
 if(p>=0){name=hs.slice(0,p);rest=hs.slice(p+1)}else{const m=hs.match(/^(\S+)\s*(.*)$/);name=m?m[1]:hs;rest=m?m[2]:''}
 const f=rest.trim()===''?[]:rest.trim().split(/\s+/);let url='';if(f.length&&/^https?:\/\//i.test(f[f.length-1]))url=f.pop();
 const vl=next(),vm=vl&&vl.normalize('NFKC').match(/^\s*([67])\s*版?\s*$/);if(!vm)return null;
 const s=mkSheet(+vm[1]);
 const b=s.basic;b.name=UN(name);[b.job,b.age,b.sex,b.origin,b.school,b.height,b.weight,b.skin,b.eye,b.hair]=['job','age','sex','origin','school','height','weight','skin','eye','hair'].map((k,j)=>UN(f[j]));b.url=url;
 const save=i,cl=next();if(cl&&/^\s*(ccb?)\s*$/i.test(cl))s.cmd=/^\s*cc\s*$/i.test(cl)?'cc':'ccb';else i=save;
 const abl=[],dvl=[],skl=[],sec={weapons:[],items:[],money:[],spells:[],entities:[],scenarios:[],memo:[],history:[]};let cur='head';
 const NUM='(-?\\d+(?:\\.\\d+)?)';
 const reA=new RegExp('^(STR|CON|POW|DEX|APP|SIZ|INT|EDU)\\s*(?:\\([^)]*\\)|-?\\d+(?:\\.\\d+)?)?\\s*v'+NUM+'\\s*a'+NUM+'\\s*t'+NUM,'i');
 const reD=new RegExp('^(HP|MP|SAN|IDE|LUCK)\\s*(?:\\([^)]*\\)|-?\\d+(?:\\.\\d+)?)?\\s*v'+NUM+'\\s*a'+NUM+'\\s*t'+NUM+'(?:\\s*c'+NUM+')?','i');
 const reS=new RegExp('^(\\S+)\\s+r'+NUM+'\\s+v'+NUM+'\\s+o'+NUM+'\\s+i'+NUM+'\\s+g'+NUM+'\\s+o'+NUM+'(?:\\s+t'+NUM+')?\\s*$');
 for(;i<lines.length;i++){const ln=lines[i],t=ln.trim();
  const hd=HEADS.find(([,w])=>w.toLowerCase()===t.toLowerCase());if(hd){cur=hd[0];continue}
  if(cur==='memo'||cur==='history'){sec[cur].push(ln);continue}
  if(t==='')continue;
  if(cur==='head'){let m;if((m=t.match(reA)))abl.push(m);else if((m=t.match(reD)))dvl.push(m);else if((m=t.match(reS)))skl.push(m);continue}
  sec[cur].push(t)}
 abl.forEach(m=>{const k=m[1].toUpperCase();s.ab[k]=+m[2];s.abAdd[k]=+m[3];s.abTmp[k]=+m[4]});
 let curs={};dvl.forEach(m=>{const k=m[1].toUpperCase();s.dv[k]={a:+m[3],t:+m[4]};if(k==='LUCK'&&s.ver===7)s.luck=+m[2];if(m[5]!==undefined)curs[k]=+m[5]});
 autoInit(s);
 const used=new Set();
 skl.forEach(m=>{const name=UN(m[1]),r=+m[2],v=+m[3],job=+m[4],int=+m[5],grow=+m[6],oth=+m[7],tmp=m[8]!==undefined?+m[8]:0;
  let row=s.skills.find(k=>!used.has(k)&&nk(fullName(k))===nk(name));
  if(!row){const sp=splitName(name),g=sp.sub?s.skills.find(k=>!used.has(k)&&k.n===sp.n&&!k.sub&&!k.add):null;if(g){g.sub=sp.sub;row=g}}
  if(row)used.add(row);
  if(row&&!row.add){row.job=job;row.int=int;row.grow=grow;row.other=oth;row.tmp=tmp;row.other+=r-tot(row)}   // 標準の技能。初期値は固定なので、合計(r)に合うよう、差は「その他」に入れる
  else{const sp=splitName(name);const k={...sp,cat:'その他',init:v,job,int,grow,tmp,other:oth,tot:null,auto:'',add:true};k.other+=r-tot(k);s.skills.push(k)}});
 s.auto={hp:true,mp:true,san:true};const c=applyAuto(s);
 s.hp.cur=curs.HP!==undefined?curs.HP:s.hp.max;s.mp.cur=curs.MP!==undefined?curs.MP:s.mp.max;s.san.cur=curs.SAN!==undefined?curs.SAN:Math.min(c.sanInit,s.san.max);
 // 一覧
 sec.weapons.forEach(t=>{const m=t.match(/^(\S+)\s+p(\S*)\s+d(\S*)\s+r(\S*)\s+n(\S*)\s+a(\S*)\s+d(\S*)\s+b(\S*)(?:\s+(.*))?$/);if(!m)return;
  let note=m[9]||'',skill='';const sm=note.match(/^【([^】]*)】\s*(.*)$/);if(sm){skill=sm[1];note=sm[2]}
  s.weapons.push({n:UN(m[1]),skill,prob:UN(m[2]),dmg:UN(m[3]),range:UN(m[4]),hits:UN(m[5]),ammo:UN(m[6]),dur:UN(m[7]),brk:UN(m[8]),note})});
 sec.items.forEach(t=>{const m=t.match(/^(\S+)\s+(\S+)\s+(\S+)\s+(\S+)(?:\s+(.*))?$/);if(!m)return;s.items.push({n:UN(m[1]),unit:UN(m[2]),qty:UN(m[3])===''?1:UN(m[3]),price:UN(m[4]),note:m[5]||''})});
 if(sec.money.length){const q=sec.money[0].split(/\s+/);const mo=s.money;[mo.income,mo.hand,mo.bank,mo.assets,mo.real]=[0,1,2,3,4].map(j=>UN(q[j]))}
 const two=(arr,out,deco)=>arr.forEach(t=>{const m=t.match(/^(\S+)(?:\s+(.*))?$/);if(!m)return;let note=m[2]||'',kind;if(deco){const km=note.match(/^【([^】]*)】\s*(.*)$/);if(km&&KINDS.includes(km[1])){kind=km[1];note=km[2]}}out.push(deco?{kind:kind||'魔導書',n:UN(m[1]),note}:{n:UN(m[1]),note})});
 two(sec.spells,s.spells,true);two(sec.entities,s.entities,false);two(sec.scenarios,s.scenarios,false);
 s.bg.memo=sec.memo.join('\n').replace(/\n+$/,'');s.bg.history=sec.history.join('\n').replace(/\n+$/,'');
 return s}

// ================= 自動判別 =================
export function detectFormat(text){const t=String(text==null?'':text).normalize('NFKC').trim();if(!t)return '';
 if(t[0]==='{'||t[0]==='[')return 'coco';
 if(/^\s*(?:STR|CON|POW|DEX|APP|SIZ|INT|EDU)\b.*\bv-?\d+\s*a-?\d+\s*t-?\d+/im.test(t)&&/^[67]\s*版?\s*$/m.test(t))return 'own';
 if(/^\s*CCB?<=\d+/im.test(t))return 'chabare';return ''}
// 戻り: {sheet, format} か null。ココフォリア・チャバレには版が書かれていないので、ver(6か7)で決める。独自方式は、書かれた版
export function importAny(text,ver){const f=detectFormat(text);let s=null;
 if(f==='coco')s=fromCoco(text,ver);else if(f==='own')s=fromOwn(text);else if(f==='chabare')s=fromChabare(text,ver);
 return s?{sheet:s,format:f}:null}
