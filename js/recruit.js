// 卓募集メーカー。入力内容はリアルタイムでプレビューに反映される。
const $=i=>document.getElementById(i);
export const VERS=[{k:'7',label:'新クトゥルフ神話TRPG（7版）'},{k:'6',label:'クトゥルフ神話TRPG（6版）'},{k:'both',label:'6版・7版どちらも可'}];
export const TAGS=['初心者歓迎','RP重視','推理・探索','戦闘あり','ロスト率低','ロスト率高','茶番あり','重厚シリアス','秘匿HOあり'];
const FIELDS=[['rcTitle','scenario'],['rcDate','date'],['rcTime','time'],['rcReg','reg'],['rcStyle','style'],['rcSkills','skills'],['rcNote','note']];
const F={ver:'7',scenario:'',date:'',time:'',reg:'',style:'',skills:'',tags:[],note:''};
let pending=null,verBtns=[],tagBtns=[];
// シナリオ一覧の「このシナリオで募集文を作る」から呼ばれる。次に募集メーカーを開いたときに自動入力される
export function setPrefill(o){pending=o}
// 定型文の組み立て。空欄は「未定」(推奨技能は「特になし」)。雰囲気は選んだものだけ、備考は空なら行ごと省略
export function buildText(f){const t=s=>(s||'').trim()||'未定',v=VERS.find(x=>x.k===f.ver)||VERS[0];
 const L=['【クトゥルフ神話TRPG 卓募集】','■使用版: '+v.label,'■シナリオ: '+t(f.scenario),'■日程: '+t(f.date),'■時間: '+t(f.time),'■レギュレーション: '+t(f.reg),'■セッション形式: '+t(f.style),'■推奨技能: '+((f.skills||'').trim()||'特になし')];
 const tg=TAGS.filter(x=>f.tags.includes(x));if(tg.length)L.push('■雰囲気・傾向: '+tg.join(' / '));
 if((f.note||'').trim())L.push('■備考: '+f.note.trim());
 return L.join('\n')}
function paint(){FIELDS.forEach(([id,k])=>{const e=$(id);if(e.value!==F[k])e.value=F[k]});
 verBtns.forEach(([k,b])=>b.setAttribute('aria-checked',String(F.ver===k)));tagBtns.forEach(([k,b])=>b.setAttribute('aria-pressed',String(F.tags.includes(k))));
 $('rcPrev').textContent=buildText(F)}
let msgT=null;
function say(t){const m=$('rcMsg');m.textContent=t;clearTimeout(msgT);msgT=setTimeout(()=>{m.textContent=''},3000)}
async function copy(){const txt=buildText(F);
 try{await navigator.clipboard.writeText(txt);say('コピーしました')}
 catch(e){const ta=document.createElement('textarea');ta.value=txt;ta.style.cssText='position:fixed;opacity:0';document.body.append(ta);ta.select();let ok=false;try{ok=document.execCommand('copy')}catch(_){}ta.remove();say(ok?'コピーしました':'コピーできませんでした。プレビューを選択してコピーしてください')}}
function applyPrefill(p){if(p.title!=null)F.scenario=p.title;if(p.vers)F.ver=p.vers.length>1?'both':(p.vers[0]===7?'7':'6');if(p.time!=null)F.time=p.time;if(p.skills!=null)F.skills=p.skills}
export function init(){
 VERS.forEach(v=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=v.label;b.setAttribute('role','radio');b.addEventListener('click',()=>{F.ver=v.k;paint()});$('rcVerBtns').append(b);verBtns.push([v.k,b])});
 TAGS.forEach(t=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=t;b.addEventListener('click',()=>{const i=F.tags.indexOf(t);i>=0?F.tags.splice(i,1):F.tags.push(t);paint()});$('rcTags').append(b);tagBtns.push([t,b])});
 FIELDS.forEach(([id,k])=>$(id).addEventListener('input',e=>{F[k]=e.target.value;paint()}));
 $('rcCopy').addEventListener('click',copy);
 document.addEventListener('view',e=>{if(e.detail==='recruit'&&pending){applyPrefill(pending);pending=null;paint()}});
 paint()}
