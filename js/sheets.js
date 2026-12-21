// 探索者シート: 作成・編集・ココフォリア連携・ダイス/チャットへの反映
import {S,save as saveDice} from './dice-core.js';
import {tot,calc,guessAuto,applyAuto,fillCurrent,SPECIAL,splitName,fullName,setTotal,allocateUnexplained,isVisible,parseRemote,planSync,claimUnowned,AB,abv,SK,CATS,mkSheet,autoInit,normalizeSheet} from './sheet-calc.js';
import {palette,toCoco,ownExport,importAny} from './sheet-io.js';
import {configured,database} from './net.js';
const KEY='coc_sheets',$=i=>document.getElementById(i);
const SUBEX={'芸術':'絵画','芸術/製作':'絵画','製作':'木工','創作':'小説','操縦':'飛行機','運転':'自動車','母国語':'日本語','他言語':'英語','言語(他)':'英語'};   // 名前の欄に薄く出す例
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nk=s=>String(s).normalize('NFKC').replace(/\s+/g,'').replace(/\*/g,'×');
let sheets=[],hidden=[],ed=null,timer=null;
function load(){let all;try{all=JSON.parse(localStorage.getItem(KEY)||'[]');if(!Array.isArray(all))all=[]}catch(e){all=[]}all.forEach(fix);const u=uidNow();sheets=all.filter(s=>isVisible(s,u));hidden=all.filter(s=>!isVisible(s,u));remapEd()}   // 画面に出すのは、自分のもの+持ち主のいないもの
function store(){try{localStorage.setItem(KEY,JSON.stringify([...sheets,...hidden]))}catch(e){alert('保存できませんでした(容量不足の可能性)')}}
// 保存済み・サーバーから読んだシートを、いまの形にそろえる(sheet-calc.js の normalizeSheet。足りない項目を補い、初期値と合計を固定にする)
function fix(s){
 if(s.skills.some(k=>!k.cat)){const m={};Object.entries(SK[s.ver]).forEach(([c,t])=>t.split('|').forEach(x=>m[x.split(':')[0]]=c));s.skills.forEach(k=>{if(!k.cat)k.cat=m[k.n]||'その他'})}
 s.skills.forEach(k=>{if(k.sub===undefined){const p=splitName(k.n);k.n=p.n;k.sub=p.sub}});   // 「運転(自動車)」→ 運転 + 自動車(対象の技能だけ)。出力される名前は、今までと同じ
 const cv=[];s.skills.forEach(k=>{if(k.tot!=null){if(k.cat==='その他'){k.init=+k.tot||0;k.tot=null}else{setTotal(k,+k.tot||0);cv.push(k)}}});if(cv.length){allocateUnexplained(s,cv);s.impNote=true}   // 以前の取り込みで、合計だけを持っていたものは、初期値との差を、職業P→興味P→その他に振り分け直す。説明も出す
 normalizeSheet(s);
 if(!s.auto)s.auto=guessAuto(s)}   // 保存済みのシートは、いまの値が計算結果と同じものだけ「自動」にする(手で決めた値を勝手に上書きしない)
const mk=mkSheet;
const r=(n,m,a)=>{let x=a||0;for(let i=0;i<n;i++)x+=1+Math.floor(Math.random()*m);return x};
const FORM={6:{STR:'3D6',CON:'3D6',POW:'3D6',DEX:'3D6',APP:'3D6',SIZ:'2D6+6',INT:'2D6+6',EDU:'3D6+3'},7:{STR:'3D6×5',CON:'3D6×5',POW:'3D6×5',DEX:'3D6×5',APP:'3D6×5',SIZ:'(2D6+6)×5',INT:'(2D6+6)×5',EDU:'(2D6+6)×5',luck:'3D6×5'}};
const SPEC={6:{STR:[3,6,0,1],CON:[3,6,0,1],POW:[3,6,0,1],DEX:[3,6,0,1],APP:[3,6,0,1],SIZ:[2,6,6,1],INT:[2,6,6,1],EDU:[3,6,3,1]},7:{STR:[3,6,0,5],CON:[3,6,0,5],POW:[3,6,0,5],DEX:[3,6,0,5],APP:[3,6,0,5],SIZ:[2,6,6,5],INT:[2,6,6,5],EDU:[2,6,6,5],luck:[3,6,0,5]}};
function bulk(s){Object.entries(SPEC[s.ver]).forEach(([k,[n,m,add,mul]])=>{let sum=0;for(let i=0;i<n;i++)sum+=1+Math.floor(Math.random()*m);const v=(sum+add)*mul;if(k==='luck')s.luck=v;else s.ab[k]=v});autoInit(s)}   // 振った結果のログは出さない(ユーザー指示)
// ---- ダイス/チャットとの連携 ----
function toSkills(s){const m={},six=s.ver===6,c=calc(s);AB.forEach(k=>m[k+'×5']=six?abv(s,k)*5:abv(s,k));s.skills.forEach(k=>{const f=fullName(k);if(f)m[nk(f)]=tot(k)});
 m['アイデア']=c.idea;m['知識']=c.know;m['幸運']=c.luckV;   // 能力値から決まる判定(6版: INT×5・EDU×5・POW×5 / 7版: INT・EDU・幸運の値)。増加分・一時を足した値。技能の一覧より後に入れる(同じ名前の行があっても、能力値から決まる値を優先)
 m['正気度']=s.san.cur;return m}
// 武器・持ち物・呪文(line-bot/Gear.gs の sheetGear と同じ変換。長さ・件数に上限。空の行は捨てる)
const gs_=(v,n)=>String(v==null?'':v).replace(/[\r\n]+/g,' ').trim().slice(0,n);
function toGear(s){const rows=(a,max,mk,keep)=>(Array.isArray(a)?a:[]).filter(r=>r&&typeof r==='object').map(mk).filter(keep).slice(0,max);
 return{w:rows(s.weapons,20,r=>({n:gs_(r.n,100),skill:gs_(r.skill,100),prob:gs_(r.prob,100),dmg:gs_(r.dmg,100),range:gs_(r.range,100),hits:gs_(r.hits,100),ammo:gs_(r.ammo,100),dur:gs_(r.dur,100),brk:gs_(r.brk,100),note:gs_(r.note,600)}),x=>Object.keys(x).some(k=>x[k]!=='')),
  i:rows(s.items,40,r=>({n:gs_(r.n,100),unit:gs_(r.unit,100),qty:gs_(r.qty,100),price:gs_(r.price,100),note:gs_(r.note,600)}),x=>x.n!==''||x.unit!==''||x.price!==''||x.note!==''),   // 個数(初めから1)だけの行は、空の行
  s:rows(s.spells,30,r=>({kind:gs_(r.kind,20),n:gs_(r.n,100),note:gs_(r.note,600)}),x=>x.n!==''||x.note!=='')}}
export function syncToDice(){load();const act=S.lib[S.active];
 sheets.forEach(s=>{let e=S.lib.find(x=>x.sid===s.id);if(!e){e={sid:s.id,id:S.next++,url:s.basic.url,t:Date.now()};S.lib.push(e)}
  const sig=[s.hp.cur,s.mp.cur,s.san.cur].join();e.name=s.basic.name||'名無し';e.ver=s.ver;e.url=s.basic.url;e.skills=toSkills(s);e.gear=toGear(s);e.hpMax=s.hp.max;e.mpMax=s.mp.max;
  if(e.sig!==sig){e.hp=+s.hp.cur;e.mp=+s.mp.cur;e.san=+s.san.cur;e.sig=sig}else e.skills['正気度']=e.san});
 S.lib=S.lib.filter(e=>!e.sid||sheets.some(s=>s.id===e.sid));S.active=act&&S.lib.includes(act)?S.lib.indexOf(act):(S.lib.length?Math.min(S.active,S.lib.length-1):-1);saveDice()}
function pull(){load();let ch=false;const touched=[];sheets.forEach(s=>{const e=S.lib.find(x=>x.sid===s.id);if(!e||e.hp==null)return;
 if(s.hp.cur!=e.hp||s.mp.cur!=e.mp||s.san.cur!=e.san){s.hp.cur=e.hp;s.mp.cur=e.mp;s.san.cur=e.san;e.sig=[s.hp.cur,s.mp.cur,s.san.cur].join();s.u=Date.now();touched.push(s.id);ch=true}});if(ch){store();saveDice();touched.forEach(queuePush)}}
// ---- アカウントでの管理: 端末の保存は残したまま、ログイン中は users/<uid>/sheets と同期する ----
// ・各シートは owner(持ち主のuid。''=アカウントに移していない)・u(最後に変えた時刻)・sy(サーバーに置いたことがあるか)を持つ
// ・画面に出すのは「自分のもの+持ち主のいないもの」だけ(sheets)。ほかのアカウントのものは、消さずに hidden にしまっておく
// ・同じシートを複数の端末で変えたら、u が新しいほうを使う。他の端末で消したものは、この端末からも消える(突き合わせは sheet-calc.js の planSync)
const uidNow=()=>{try{const a=JSON.parse(localStorage.getItem('coc_account')||'null');return a&&typeof a.uid==='string'?a.uid:''}catch(e){return ''}};
const canSync=()=>!!uidNow()&&configured();
const DELK=u=>'coc_sheets_del_'+u,NOK=u=>'coc_sheets_no_'+u;
const readDel=u=>{try{const a=JSON.parse(localStorage.getItem(DELK(u))||'[]');return Array.isArray(a)?a.filter(x=>typeof x==='string').slice(0,100):[]}catch(e){return[]}};
const writeDel=(u,a)=>{try{localStorage.setItem(DELK(u),JSON.stringify(a))}catch(e){}};
const pushT={};let syncBusy=false,syncMsg='';
const errText=e=>e&&(e.code==='PERMISSION_DENIED'||/permission_denied/i.test(String(e.message||'')))?'アカウントへの保存が拒否されました。Firebaseの「ルール」に、最新の firebase-rules.json を貼って「公開」してください。':'アカウントと通信できませんでした。あとで、もう一度「いま同期する」を押してください。';
function setSync(m,err){syncMsg=m;const e=$('sync-st');if(e){e.textContent=m;e.dataset.err=err?'1':''}}
const remapEd=()=>{if(ed){const n=sheets.find(x=>x.id===ed.id);if(n)ed=n}};
function closeIfGone(){if(ed&&!sheets.some(x=>x.id===ed.id)){ed=null;$('sheet-layout').hidden=true;$('sheet-list').hidden=false}}   // 開いていたシートが、ログアウトや他の端末での削除で見えなくなったら、一覧へ戻す
const refreshList=()=>{if($('sheet-list')&&!$('sheet-list').hidden)list()};
function queuePush(id){if(!canSync())return;const s=sheets.find(x=>x.id===id);if(!s||s.owner!==uidNow())return;clearTimeout(pushT[id]);pushT[id]=setTimeout(()=>pushNow(id),1200)}
async function pushNow(id){const u=uidNow(),s=sheets.find(x=>x.id===id);if(!u||!s||s.owner!==u||!configured())return;
 try{const d=await database();await d.ref('users/'+u+'/sheets/'+id).set(JSON.stringify(s));s.sy=1;store();setSync('アカウントに保存しました。別の端末でも使えます。',false)}catch(e){setSync(errText(e),true)}}   // sy(サーバーに置いた印)は、書き込みが成功してから付ける。失敗したのに付けると、あとで「他の端末で消された」と取り違えてしまう
async function removeRemote(s){const u=uidNow();if(!s||!u||s.owner!==u||!configured())return;writeDel(u,[...new Set([...readDel(u),s.id])]);   // 消す印を先に残す(通信に失敗しても、次の同期で消せる)
 try{const d=await database();await d.ref('users/'+u+'/sheets/'+s.id).remove();writeDel(u,readDel(u).filter(x=>x!==s.id))}catch(e){setSync(errText(e),true)}}
async function syncDown(quiet){const u=uidNow();if(!u||!configured()||syncBusy)return;syncBusy=true;if(!quiet)setSync('同期しています…',false);   // quiet: 自動の取り込み(LINE連携中)。メッセージは、失敗したときだけ
 try{const d=await database(),snap=await d.ref('users/'+u+'/sheets').once('value'),remote=parseRemote(snap.val());
  load();const plan=planSync([...sheets,...hidden],remote,u,readDel(u));
  sheets=plan.sheets.filter(s=>isVisible(s,u));hidden=plan.sheets.filter(s=>!isVisible(s,u));remapEd();store();closeIfGone();
  const still=[];for(const id of plan.remove){try{await d.ref('users/'+u+'/sheets/'+id).remove()}catch(e){still.push(id)}}writeDel(u,still);
  for(const id of plan.up)await pushNow(id);
  if(!quiet)setSync('同期しました。別の端末でも使えます。',false)}
 catch(e){setSync(errText(e),true)}finally{syncBusy=false}}
function claimAll(u){const r=claimUnowned([...sheets,...hidden],u,Date.now());sheets=r.sheets.filter(s=>isVisible(s,u));hidden=r.sheets.filter(s=>!isVisible(s,u));remapEd();store();r.ids.forEach(queuePush)}
async function onAccount(){load();const u=uidNow();
 if(u&&configured()){const un=sheets.filter(s=>!s.owner);let no=false;try{no=localStorage.getItem(NOK(u))==='1'}catch(e){}
  if(un.length&&!no){if(confirm('この端末には、アカウントに保存されていないキャラシが'+un.length+'件あります。\nログイン中のアカウントに移して、別の端末でも使えるようにしますか?\n(移さなくても、この端末では使えます。あとから、キャラシの一覧のボタンで移せます)'))claimAll(u);else{try{localStorage.setItem(NOK(u),'1')}catch(e){}}}
  await syncDown()}
 closeIfGone();syncToDice();refreshList()}
function renderSyncBox(){const b=$('sync-box');if(!b)return;const cf=configured(),u=uidNow();b.hidden=!cf;if(!cf)return;
 $('sync-now').hidden=!u;$('sync-claim').hidden=!(u&&sheets.some(s=>!s.owner));
 if(!syncMsg||!u)setSync(u?'アカウントに保存されます(別の端末でも使えます)。':'いまは、この端末だけに保存されています。マイページでログインすると、アカウントに保存されて、別の端末でも使えます。',false)}

// ---- ココフォリア ----
// ---- 画面 ----
const SECS=[['basic','基本情報'],['ab','能力値'],['skill','技能一覧'],['weapon','武器・戦闘'],['item','所持品'],['money','収入・資産'],['spell','魔導書・呪文・AF'],['entity','遭遇した超自然的存在'],['scenario','通過したシナリオ'],['bg','経歴・メモ']];
const inp=(p,v,n,c)=>`<input data-p="${p}" ${n?'data-n type="number"':''} value="${esc(v)}"${c?` class="${c}"`:''}>`;
const fld=(l,h)=>`<label>${l}${h}</label>`;
function table(key,heads,cols,sel){const s=ed;return `<div class="tw"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}<th></th></tr></thead><tbody>${s[key].map((x,i)=>`<tr>${cols.map(c=>`<td>${c==='kind'?`<select data-p="${key}.${i}.kind">${['魔導書','呪文','AF','その他'].map(o=>`<option${x.kind===o?' selected':''}>${o}</option>`).join('')}</select>`:inp(`${key}.${i}.${c}`,x[c],c==='qty')}</td>`).join('')}<td><button class="ghost" data-del="${key}.${i}" aria-label="行を削除">×</button></td></tr>`).join('')}</tbody></table></div><button class="ghost" data-add="${key}">行を追加</button>`}
function cats(){const s=ed,hd=[['技能',''],['初期','初期値(固定)'],['職業','職業技能P'],['興味','興味技能P'],['成長','成長'],['一時','一時的な増減'],['他','その他'],['合計','合計(固定。左の足し算)']];
 return CATS.map(c=>{const rows=s.skills.map((k,i)=>[k,i]).filter(([k])=>k.cat===c);
  return `<div class="cat"><h4>${c==='その他'?'その他の技能':c+'技能'}</h4><table><thead><tr>${hd.map(([l,t])=>`<th title="${t}">${l}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(([k,i])=>`<tr data-n="${esc(fullName(k))}" data-i="${i}"><td><div class="nmw">${k.n?`<span class="skn">${esc(k.n)}</span>`:inp(`skills.${i}.n`,k.n)}${SPECIAL.includes(k.n)?`<input class="sub" data-p="skills.${i}.sub" value="${esc(k.sub)}" maxlength="30" placeholder="例:${esc(SUBEX[k.n]||'')}" aria-label="${esc(k.n)}の名前">`:''}</div></td>${[['init','初期'],['job','職業'],['int','興味'],['grow','成長'],['tmp','一時'],['other','他']].map(([f,l])=>`<td data-l="${l}">${f==='init'&&!k.add?`<span class="fx" data-v="init">${esc(k.init)}</span>`:inp(`skills.${i}.${f}`,k[f],1)}</td>`).join('')}<td data-l="合計"><span class="fx tot" data-tot>${tot(k)}</span></td><td><button class="ghost" data-del="skills.${i}" aria-label="行を削除">×</button></td></tr>`).join('')}</tbody></table><button class="ghost" data-add="skills:${c}">行を追加</button></div>`}).join('')}
const impNoteHtml=()=>'<div class="impnote"><p class="small">ココフォリアの駒には、各技能の内訳(職業P・興味P・成長)が書かれていません。そのため、初期値との差を、差が大きい技能から順に、職業P→興味P→その他と振り分けました(職業P・興味Pの上限は、EDUとINTから計算しています。合計は、取り込んだ値と同じです)。一覧に無い技能は、取り込んだ値を、そのまま初期値に入れています。実際の割り振りと違うことがあるので、必要なら、各技能の欄を書き直してください。</p><button class="ghost" type="button" data-act="impok">わかった(この表示を消す)</button></div>';
function calcHtml(){const s=ed,c=calc(s),six=s.ver===6;
 const it=[['アイデア',c.idea],['知識',c.know]];if(six)it.push(['幸運',c.luck]);it.push(['ダメージボーナス',c.db]);if(!six){it.push(['ビルド',c.build]);it.push(['MOV',c.mov+(c.movAdj?`(年齢${c.movAdj})`:'')])}
 const pt=(l,u,t)=>`<span${u>t?' class="over"':''}>${l} <b>${u}</b> / ${t}(残り ${t-u})</span>`;
 return `<div class="calc">${it.map(([l,v])=>`<span class="ci"><small>${l}</small><b>${esc(v)}</b></span>`).join('')}</div><p class="pts">${pt('職業技能P',c.jobUsed,c.jobP)}${pt('興味技能P',c.intUsed,c.intP)}</p>${six?'':'<p class="muted small">7版の職業技能Pは、職業で式が違います。ここは標準の「EDU×4」の目安です。</p>'}`}
// 「自動」の項目を計算し直して、画面の数字だけを書き換える(入力中の欄は作り直さない)
function refreshAb(){const c=calc(ed);document.querySelectorAll('[data-abt]').forEach(el=>{el.textContent=abv(ed,el.dataset.abt)});
 const dv={HP:[c.hpBase,c.hpMax],MP:[c.mpBase,c.mpMax],SAN:[c.sanBase,c.sanInit],IDE:[c.ideaBase,c.idea],LUCK:[c.luckBase,c.luckV]};
 Object.entries(dv).forEach(([k,[b,t]])=>{const bb=document.querySelector(`[data-dvb="${k}"]`),tt=document.querySelector(`[data-dvt="${k}"]`);if(bb&&bb.tagName!=='INPUT')bb.textContent=b;if(tt)tt.textContent=t})}   // 能力値・HPなどの「合計」の欄の数字だけを書き換える(入力中の欄は作り直さない)
function autoSync(){applyAuto(ed);refreshAb();['hp','mp','san'].forEach(k=>['cur','max'].forEach(f=>{const el=document.querySelector(`[data-p="${k}.${f}"]`);if(el&&+el.value!==+ed[k][f])el.value=ed[k][f]}));const c=$('calc');if(c)c.innerHTML=calcHtml()}
function form(){const s=ed,b=s.basic,six=s.ver===6,c=calc(s);const bl=[['name','名前'],['job','職業'],['age','年齢'],['sex','性別'],['origin','出身'],['school','学校・学位'],['height','身長'],['weight','体重'],['skin','肌色'],['eye','瞳色'],['hair','髪色'],['url','キャラ保管所URL']];
 const st=(l,k)=>{const au=!!(s.auto&&s.auto[k]),mx=inp(k+'.max',s[k].max,1);return `<tr><th>${l}</th><td>${inp(k+'.cur',s[k].cur,1)}</td><td>${au?mx.replace('<input ','<input readonly '):mx}</td><td>${inp(k+'.min',s[k].min,1)}</td><td><input type="checkbox" data-auto="${k}"${au?' checked':''} aria-label="${l}の上限を能力値から自動で計算する"></td></tr>`};
 const abRow=k=>`<tr><th>${k} <small class="muted">${FORM[s.ver][k]}</small></th><td>${inp('ab.'+k,s.ab[k],1)}</td><td>${inp('abAdd.'+k,s.abAdd[k],1)}</td><td>${inp('abTmp.'+k,s.abTmp[k],1)}</td><td class="fx tot" data-abt="${k}">${abv(s,k)}</td></tr>`;
 const dvRow=(k,l,base,total,baseHtml)=>`<tr class="dvr"><th>${l}</th><td>${baseHtml||`<span class="fx" data-dvb="${k}">${base}</span>`}</td><td>${inp('dv.'+k+'.a',s.dv[k].a,1)}</td><td>${inp('dv.'+k+'.t',s.dv[k].t,1)}</td><td class="fx tot" data-dvt="${k}">${total}</td></tr>`;
 return `<h2>${esc(b.name||'名無し')}<small class="muted"> ${s.ver}版</small></h2>
<section id="sec-basic"><h3>基本情報</h3><div class="f">${bl.map(([k,l])=>fld(l,inp('basic.'+k,b[k]))).join('')}</div></section>
<section id="sec-ab"><h3>能力値</h3><div class="tw abt"><table><thead><tr><th></th><th>初期値</th><th title="成長などの増加分">増加</th><th title="一時的な増減">一時</th><th>合計</th></tr></thead><tbody>${AB.map(abRow).join('')}${dvRow('HP','HP',c.hpBase,c.hpMax)}${dvRow('MP','MP',c.mpBase,c.mpMax)}${dvRow('SAN','SAN(初期)',c.sanBase,c.sanInit)}${dvRow('IDE','アイデア',c.ideaBase,c.idea)}${dvRow('LUCK','幸運',c.luckBase,c.luckV,six?'':inp('luck',s.luck,1))}</tbody></table></div>
<p class="muted small">初期値=最初の値 / 増加=成長などで増えた分 / 一時=その場の増減(あとで戻せます)。合計は、3つの足し算で、技能・HP・MPなどの計算に使われます。HP・MP・SAN・アイデア・幸運の「初期値」は、能力値から計算した値です(7版の幸運だけ、書き込めます)。</p>
<div class="tb2"><button class="ghost" data-act="bulk">一括振り</button></div>
<div class="tw stg"><table><thead><tr><th></th><th>現在</th><th>上限</th><th>下限</th><th>自動</th></tr></thead><tbody>${st('HP','hp')}${st('MP','mp')}${st('SAN','san')}</tbody></table></div>
<div class="tb2"><button class="ghost" data-act="fill">現在のHP・MP・SANを上限にする</button></div>
<p class="muted small">「自動」にチェックがあると、能力値を変えたとき、<b>上限だけ</b>が自動で計算されます。現在値は変わりません。上限を書くのが面倒なときは、上のボタンで、現在値をそろえられます(SANだけは、上限ではなく、POWから決まる初期値になります。上限は 99−クトゥルフ神話)。</p>
<div id="calc">${calcHtml()}</div></section>
<section id="sec-skill"><h3>技能一覧</h3><p class="muted small">初期値と合計は、書き換えられません(合計は、初期+職業+興味+成長+一時+その他)。足した技能の初期値だけ、書き込めます。</p><input id="skfilter" placeholder="技能を絞り込む" aria-label="技能絞り込み">${s.impNote?impNoteHtml():''}<div class="cats">${cats()}</div></section>
<section id="sec-weapon"><h3>武器・戦闘</h3>${table('weapons',['名前','技能','成功率','ダメージ','射程','回数','装弾数','耐久力','故障','備考'],['n','skill','prob','dmg','range','hits','ammo','dur','brk','note'])}</section>
<section id="sec-item"><h3>所持品</h3>${table('items',['名前','単価','個数','価格','備考'],['n','unit','qty','price','note'])}<p class="muted small">単価と個数が数字のときは、価格が自動で入ります(あとで書き換えられます)。</p></section>
<section id="sec-money"><h3>収入・資産</h3><div class="f">${[['income','収入'],['hand','手持ち現金'],['bank','預金'],['assets','個人資産'],['real','不動産']].map(([k,l])=>fld(l,inp('money.'+k,s.money[k]))).join('')}</div></section>
<section id="sec-spell"><h3>魔導書・呪文・AF</h3>${table('spells',['種別','名前','備考'],['kind','n','note'])}</section>
<section id="sec-entity"><h3>遭遇した超自然的存在</h3>${table('entities',['名前','備考'],['n','note'])}</section>
<section id="sec-scenario"><h3>通過したシナリオ</h3>${table('scenarios',['名前','備考'],['n','note'])}</section>
<section id="sec-bg"><h3>経歴・メモ</h3><label>経歴<textarea data-p="bg.history" rows="6">${esc(s.bg.history)}</textarea></label><label>メモ<textarea data-p="bg.memo" rows="4">${esc(s.bg.memo)}</textarea></label></section>`}
const rowNew={skills:(c)=>({n:'',sub:'',cat:c||'その他',init:0,job:0,int:0,grow:0,tmp:0,other:0,tot:null,auto:'',add:true}),weapons:()=>({n:'',skill:'',prob:'',dmg:'',range:'',hits:'',ammo:'',dur:'',brk:'',note:''}),items:()=>({n:'',unit:'',qty:1,price:'',note:''}),spells:()=>({kind:'魔導書',n:'',note:''}),entities:()=>({n:'',note:''}),scenarios:()=>({n:'',note:''})};
function setP(o,p,v){const a=p.split('.');for(let i=0;i<a.length-1;i++)o=o[a[i]];o[a[a.length-1]]=v}
function dirty(){if(ed)ed.u=Date.now();const id=ed&&ed.id;clearTimeout(timer);timer=setTimeout(()=>{store();syncToDice();if(id)queuePush(id)},300)}
function renderForm(){const y=$('sheet-pane').scrollTop;$('sheet-form').innerHTML=form();$('sheet-pane').scrollTop=y;const t=$('toc');t.textContent='';SECS.forEach(([i,l])=>{const a=document.createElement('a');a.href='#sec-'+i;a.textContent=l;a.className='toca';a.addEventListener('click',e=>{e.preventDefault();document.getElementById('sec-'+i).scrollIntoView({behavior:'smooth',block:'start'});if(innerWidth<=760){$('sheet-layout').classList.remove('open');document.body.classList.remove('drawer')}});t.append(a)})}
function list(){pull();renderSyncBox();const g=$('sgrid');g.textContent='';if(!sheets.length){g.textContent='探索者はまだいません。新規作成か、ココフォリアの駒のインポートから始めてください。'}
 sheets.forEach(s=>{const c=document.createElement('a');c.className='card';c.href='#sheets';const h=document.createElement('h2');h.textContent=s.basic.name||'名無し';const p=document.createElement('p');p.textContent=`${s.ver}版 / ${s.basic.job||'職業未設定'} / HP ${s.hp.cur} MP ${s.mp.cur} SAN ${s.san.cur}`+(uidNow()&&!s.owner?' / この端末だけ':'');c.append(h,p);c.addEventListener('click',e=>{e.preventDefault();open_(s.id)});g.append(c)})}
function clearOut(){$('outmsg').textContent='';$('outbox').hidden=true}
function open_(id){ed=sheets.find(s=>s.id===id);if(!ed)return;$('sheet-list').hidden=true;$('sheet-layout').hidden=false;clearOut();renderForm();if(window.lucide)lucide.createIcons()}
function back(){clearOut();ed=null;$('sheet-layout').hidden=true;$('sheet-list').hidden=false;list()}
function create(s){s.owner=uidNow();s.u=Date.now();s.sy=0;sheets.push(s);store();syncToDice();queuePush(s.id);open_(s.id)}
export function init(){load();
 document.addEventListener('view',e=>{clearOut();if(e.detail==='dice'||e.detail==='chat')syncToDice();if(e.detail==='sheets'){if(ed)pull(),ed=sheets.find(s=>s.id===ed.id),ed?renderForm():back();else list();if(canSync()&&!ed)syncDown().then(refreshList)}});
 document.querySelectorAll('[data-new]').forEach(b=>b.addEventListener('click',()=>{const s=mk(+b.dataset.new);autoInit(s);create(s)}));
 const doImport=v=>{const r=importAny($('impta').value.trim(),v),m=$('impmsg');if(!r){m.textContent='読み取れませんでした。独自方式・ココフォリアの駒・チャバレ・いあきゃらテキストのどれかを、コピーした内容のまま(またはファイルのまま)入れてください。';return}
  const s=r.sheet;
  if(r.format!=='own'&&r.format!=='iachara'){const vals=Object.values(s.ab).filter(x=>x>0),big=vals.filter(x=>x>30).length>=3,small=vals.length&&vals.every(x=>x<=18);   // 独自方式・いあきゃらテキストは、版が書かれている。ほかは、ボタンの版で決まるので、能力値と食い違えば確かめる
   if(v===6&&big&&!confirm('能力値の大半が30を超えているので、7版のもののようです。このまま6版として取り込みますか?'))return;
   if(v===7&&small&&!confirm('能力値が小さいので6版のもののようです。このまま7版として取り込みますか?'))return}
  $('impta').value='';m.textContent=({own:'独自方式',coco:'ココフォリア',chabare:'チャバレ',iachara:'いあきゃらテキスト'})[r.format]+'として取り込みました。';create(s)};
  [6,7].forEach(v=>$('imp'+v).addEventListener('click',()=>doImport(v)));
  // ファイルを選ぶ: 中身を入れる。版が書かれた形式(いあきゃらテキスト・独自方式)は、そのまま取り込む。ココフォリア駒・チャバレは、版を選んでもらう
  $('impfilebtn').addEventListener('click',()=>$('impfile').click());
  $('impfile').addEventListener('change',async()=>{const fl=$('impfile').files,f=fl&&fl[0],m=$('impmsg');if(!f)return;
   if(f.size>1000000){m.textContent='ファイルが大きすぎます(1MBまで)。';$('impfile').value='';return}
   let t='';try{t=await f.text()}catch(e){m.textContent='ファイルを読み込めませんでした。';$('impfile').value='';return}
   $('impfile').value='';$('impta').value=t;const r=importAny(t.trim(),6);   // 形式を調べる(取り込むかどうかは、下で決める)
   if(!r){m.textContent='読み取れない形式のようです。独自方式・ココフォリアの駒・チャバレ・いあきゃらテキストのファイルを選んでください。';return}
   if(r.format==='own'||r.format==='iachara')doImport(6);   // 版は、ファイルに書かれたもの(ボタンの6は使われない)
   else m.textContent=({coco:'ココフォリア駒',chabare:'チャバレ'})[r.format]+'のファイルを読み込みました。版を選んで、取り込んでください。'});
 const pane=$('sheet-pane');
 pane.addEventListener('input',e=>{const t=e.target;if(t.id==='skfilter'){const q=t.value.trim().toUpperCase();document.querySelectorAll('.cats tbody tr').forEach(tr=>{tr.hidden=!!q&&!tr.dataset.n.toUpperCase().includes(q)});return}
  const p=t.dataset.p;if(!p||!ed)return;let v=t.value;if(t.hasAttribute('data-n'))v=v===''?0:+v;setP(ed,p,v);if(/^skills\.\d+\.(n|sub)$/.test(p)){const tr=t.closest('tr'),k=ed.skills[+p.split('.')[1]];if(tr&&k)tr.dataset.n=fullName(k)}   // 絞り込みが、組み立てた名前を探すように
  const m=p.match(/^skills\.(\d+)\.(init|job|int|grow|tmp|other)$/);if(m){const tr=t.closest('tr'),el=tr&&tr.querySelector('[data-tot]');if(el)el.textContent=tot(ed.skills[+m[1]])}   // 合計は、足し算の結果を表示するだけ(書き換えられない)
  const mi=p.match(/^items\.(\d+)\.(unit|qty)$/);if(mi){const x=ed.items[+mi[1]],u=String(x.unit).replace(/[,\s]/g,'');if(/^\d+(\.\d+)?$/.test(u)&&isFinite(+x.qty)){x.price=String(Math.round(+u*(+x.qty)*100)/100);const el=document.querySelector(`[data-p="items.${mi[1]}.price"]`);if(el)el.value=x.price}}   // 単価×個数を、価格に入れる(単価が数字のときだけ。あとで書き換えられる)
   if(/^(ab|abAdd|abTmp)\.(DEX|EDU)$/.test(p)){autoInit(ed);document.querySelectorAll('.cats tbody tr').forEach(tr=>{const i=+tr.dataset.i,k=ed.skills[i];if(k&&k.auto){const el=tr.querySelector('[data-v="init"]');if(el)el.textContent=k.init;const tt=tr.querySelector('[data-tot]');if(tt)tt.textContent=tot(k)}})}   // 回避・母国語の初期値は、能力値(増加・一時を足した値)から決まる
  autoSync();dirty()});
 pane.addEventListener('change',e=>{const t=e.target,k=t.dataset&&t.dataset.auto;if(!k||!ed)return;ed.auto=ed.auto||{};ed.auto[k]=!!t.checked;if(t.checked)applyAuto(ed);dirty();renderForm()});   // 「自動」のチェック
 pane.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!ed)return;
  if(b.dataset.act==='bulk'){bulk(ed);applyAuto(ed);dirty();renderForm()}else if(b.dataset.act==='fill'){fillCurrent(ed);dirty();renderForm()}else if(b.dataset.act==='impok'){delete ed.impNote;dirty();renderForm()}
  else if(b.dataset.add){const [k,c]=b.dataset.add.split(':');ed[k].push(rowNew[k](c));dirty();renderForm()}
  else if(b.dataset.del){const [k,i]=b.dataset.del.split('.');ed[k].splice(+i,1);dirty();renderForm()}
  else if(b.dataset.act==='list'){store();syncToDice();back()}
   else if(/^copy-/.test(b.dataset.act||'')){const kind=b.dataset.act.slice(5),t=kind==='own'?ownExport(ed):kind==='coco'?toCoco(ed):palette(ed),o=$('outbox'),lab=({own:'独自方式',coco:'ココフォリア駒',pal:'チャバレ'})[kind],to=({own:'この形式に対応した場所',coco:'ココフォリア',pal:'チャットパレット'})[kind];o.value=t;o.hidden=false;o.select();(navigator.clipboard?navigator.clipboard.writeText(t).then(()=>{$('outmsg').textContent=lab+'をコピーしました。'+to+'に貼り付けてください。'},()=>{$('outmsg').textContent='下の文字列をコピーしてください。'}):Promise.resolve($('outmsg').textContent='下の文字列をコピーしてください。'))}
  else if(b.dataset.act==='del'){if(confirm('「'+(ed.basic.name||'名無し')+'」を削除しますか?')){const gone=ed;sheets=sheets.filter(s=>s!==gone);store();removeRemote(gone);syncToDice();back()}}});
 $('sync-now').addEventListener('click',()=>syncDown().then(refreshList));
 $('sync-claim').addEventListener('click',async()=>{const u=uidNow();if(!u)return;claimAll(u);try{localStorage.removeItem(NOK(u))}catch(e){}await syncDown();refreshList()});
 document.addEventListener('account:change',onAccount);
 document.addEventListener('sheets:refresh',()=>{if(!uidNow()||syncBusy)return;syncDown(true).then(()=>{syncToDice();refreshList()})});   // LINEで変えた HP・SAN などを、開いている間も取り込む(js/line.js が一定間隔で送る)
 list();onAccount()}
