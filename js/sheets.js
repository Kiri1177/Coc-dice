// 探索者シート: 作成・編集・ココフォリア連携・ダイス/チャットへの反映
import {S,save as saveDice} from './dice-core.js';
import {tot,calc,guessAuto,applyAuto,fillCurrent} from './sheet-calc.js';
const KEY='coc_sheets',AB=['STR','CON','POW','DEX','APP','SIZ','INT','EDU'],$=i=>document.getElementById(i);
const SK={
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
const CATS=['戦闘','探索','行動','交渉','知識','その他'];
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nk=s=>String(s).normalize('NFKC').replace(/\s+/g,'').replace(/\*/g,'×');
let sheets=[],ed=null,timer=null;
function load(){try{sheets=JSON.parse(localStorage.getItem(KEY)||'[]')}catch(e){sheets=[]}sheets.forEach(fix);if(ed){const n=sheets.find(x=>x.id===ed.id);if(n)ed=n}}
function store(){try{localStorage.setItem(KEY,JSON.stringify(sheets))}catch(e){alert('保存できませんでした(容量不足の可能性)')}}
function mkSkills(v){return Object.entries(SK[v]).flatMap(([cat,t])=>t.split('|').map(x=>{const [n,i]=x.split(':'),a=i[0]==='@';return{n,cat,init:a?0:+i,job:0,int:0,grow:0,other:0,tot:null,auto:a?i.slice(1):''}}))}
function fix(s){if(!s.auto)s.auto=guessAuto(s);   // 保存済みのシートは、いまの値が計算結果と同じものだけ「自動」にする(手で決めた値を勝手に上書きしない)
 if(s.skills.some(k=>!k.cat)){const m={};Object.entries(SK[s.ver]).forEach(([c,t])=>t.split('|').forEach(x=>m[x.split(':')[0]]=c));s.skills.forEach(k=>{if(!k.cat)k.cat=m[k.n]||'その他'})}}
function mk(v){const ab={};AB.forEach(k=>ab[k]=0);const s={id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),ver:v,basic:{name:'',job:'',age:'',sex:'',origin:'',school:'',url:''},ab,hp:{cur:0,max:0,min:0},mp:{cur:0,max:0,min:0},san:{cur:0,max:99,min:0},luck:0,auto:{hp:true,mp:true,san:true},skills:mkSkills(v),weapons:[],items:[],spells:[],bg:{history:'',memo:''}};return s}
function autoInit(s){const d=+s.ab.DEX||0,e=+s.ab.EDU||0;s.skills.forEach(k=>{if(k.auto==='d')k.init=s.ver===6?d*2:Math.floor(d/2);if(k.auto==='l')k.init=s.ver===6?e*5:e})}
const r=(n,m,a)=>{let x=a||0;for(let i=0;i<n;i++)x+=1+Math.floor(Math.random()*m);return x};
const FORM={6:{STR:'3D6',CON:'3D6',POW:'3D6',DEX:'3D6',APP:'3D6',SIZ:'2D6+6',INT:'2D6+6',EDU:'3D6+3'},7:{STR:'3D6×5',CON:'3D6×5',POW:'3D6×5',DEX:'3D6×5',APP:'3D6×5',SIZ:'(2D6+6)×5',INT:'(2D6+6)×5',EDU:'(2D6+6)×5',luck:'3D6×5'}};
const SPEC={6:{STR:[3,6,0,1],CON:[3,6,0,1],POW:[3,6,0,1],DEX:[3,6,0,1],APP:[3,6,0,1],SIZ:[2,6,6,1],INT:[2,6,6,1],EDU:[3,6,3,1]},7:{STR:[3,6,0,5],CON:[3,6,0,5],POW:[3,6,0,5],DEX:[3,6,0,5],APP:[3,6,0,5],SIZ:[2,6,6,5],INT:[2,6,6,5],EDU:[2,6,6,5],luck:[3,6,0,5]}};
function bulk(s){Object.entries(SPEC[s.ver]).forEach(([k,[n,m,add,mul]])=>{let sum=0;for(let i=0;i<n;i++)sum+=1+Math.floor(Math.random()*m);const v=(sum+add)*mul;if(k==='luck')s.luck=v;else s.ab[k]=v});autoInit(s)}   // 振った結果のログは出さない(ユーザー指示)
// ---- ダイス/チャットとの連携 ----
function toSkills(s){const m={},six=s.ver===6;AB.forEach(k=>m[k+'×5']=six?s.ab[k]*5:s.ab[k]);s.skills.forEach(k=>{if(k.n)m[nk(k.n)]=tot(k)});if(s.ver===7)m['幸運']=s.luck;m['正気度']=s.san.cur;return m}
export function syncToDice(){load();const act=S.lib[S.active];
 sheets.forEach(s=>{let e=S.lib.find(x=>x.sid===s.id);if(!e){e={sid:s.id,id:S.next++,url:s.basic.url,t:Date.now()};S.lib.push(e)}
  const sig=[s.hp.cur,s.mp.cur,s.san.cur].join();e.name=s.basic.name||'名無し';e.ver=s.ver;e.url=s.basic.url;e.skills=toSkills(s);e.hpMax=s.hp.max;e.mpMax=s.mp.max;
  if(e.sig!==sig){e.hp=+s.hp.cur;e.mp=+s.mp.cur;e.san=+s.san.cur;e.sig=sig}else e.skills['正気度']=e.san});
 S.lib=S.lib.filter(e=>!e.sid||sheets.some(s=>s.id===e.sid));S.active=act&&S.lib.includes(act)?S.lib.indexOf(act):(S.lib.length?Math.min(S.active,S.lib.length-1):-1);saveDice()}
function pull(){load();let ch=false;sheets.forEach(s=>{const e=S.lib.find(x=>x.sid===s.id);if(!e||e.hp==null)return;
 if(s.hp.cur!=e.hp||s.mp.cur!=e.mp||s.san.cur!=e.san){s.hp.cur=e.hp;s.mp.cur=e.mp;s.san.cur=e.san;e.sig=[s.hp.cur,s.mp.cur,s.san.cur].join();ch=true}});if(ch){store();saveDice()}}
// ---- ココフォリア ----
function palette(s){const six=s.ver===6,L=[];AB.forEach(k=>L.push(`CCB<=${six?s.ab[k]*5:s.ab[k]}【${k}×5】`));if(s.ver===7)L.push(`CCB<=${s.luck}【幸運】`);L.push(`CCB<=${s.san.cur}【正気度】`);s.skills.forEach(k=>{const t=tot(k);if(t>0&&k.n)L.push(`CCB<=${t}【${k.n}】`)});return L.join('\n')}
function toCoco(s){return JSON.stringify({kind:'character',data:{name:s.basic.name,memo:s.bg.memo,initiative:+s.ab.DEX||0,externalUrl:s.basic.url,status:[['HP',s.hp],['MP',s.mp],['SAN',s.san]].map(([l,x])=>({label:l,value:+x.cur,max:+x.max})),params:AB.map(k=>({label:k,value:String(s.ab[k])})),commands:palette(s)}})}
function fromCoco(txt,ver){let o;try{o=JSON.parse(txt)}catch(e){return null}const d=o&&o.data?o.data:o;if(!d||typeof d!=='object')return null;
 const cmd=String(d.commands||'').normalize('NFKC'),ps=d.params||[];const s=mk(ver===7?7:6);
 s.basic.name=String(d.name||'');s.basic.url=String(d.externalUrl||'');s.bg.memo=String(d.memo||'');
 ps.forEach(p=>{const k=String(p.label).normalize('NFKC').toUpperCase();if(AB.includes(k)&&!isNaN(+p.value))s.ab[k]=+p.value});
 (d.status||[]).forEach(x=>{let l=String(x.label).normalize('NFKC').toUpperCase();if(l==='正気度'||l==='SAN値')l='SAN';const t=l==='HP'?s.hp:l==='MP'?s.mp:l==='SAN'?s.san:null;if(t){t.cur=+x.value||0;t.max=x.max!==''&&x.max!=null?+x.max:t.cur}});
 cmd.split(/\r?\n/).forEach(l=>{const m=l.trim().match(/^CCB?<=(\d+)\s*【(.+?)】/i);if(!m)return;const n=nk(m[2]),v=+m[1];if(/×5$/.test(n)||n==='正気度')return;if(n==='幸運'){s.luck=v;return}
  const f=s.skills.find(k=>nk(k.n)===n);if(f)f.tot=v;else s.skills.push({n:m[2],cat:'その他',init:0,job:0,int:0,grow:0,other:0,tot:v,auto:''})});
 s.auto=guessAuto(s);return s}
// ---- 画面 ----
const SECS=[['basic','基本情報'],['ab','能力値'],['skill','技能一覧'],['weapon','武器・戦闘'],['item','所持品'],['spell','魔導書・呪文・AF'],['bg','経歴・メモ']];
const inp=(p,v,n,c)=>`<input data-p="${p}" ${n?'data-n type="number"':''} value="${esc(v)}"${c?` class="${c}"`:''}>`;
const fld=(l,h)=>`<label>${l}${h}</label>`;
function table(key,heads,cols,sel){const s=ed;return `<div class="tw"><table><thead><tr>${heads.map(h=>`<th>${h}</th>`).join('')}<th></th></tr></thead><tbody>${s[key].map((x,i)=>`<tr>${cols.map(c=>`<td>${c==='kind'?`<select data-p="${key}.${i}.kind">${['魔導書','呪文','AF','その他'].map(o=>`<option${x.kind===o?' selected':''}>${o}</option>`).join('')}</select>`:inp(`${key}.${i}.${c}`,x[c],c==='qty')}</td>`).join('')}<td><button class="ghost" data-del="${key}.${i}" aria-label="行を削除">×</button></td></tr>`).join('')}</tbody></table></div><button class="ghost" data-add="${key}">行を追加</button>`}
function cats(){const s=ed,hd=[['技能',''],['初期','初期値'],['職業','職業技能P'],['興味','興味技能P'],['成長','成長'],['他','その他'],['合計','合計']];
 return CATS.map(c=>{const rows=s.skills.map((k,i)=>[k,i]).filter(([k])=>k.cat===c);
  return `<div class="cat"><h4>${c==='その他'?'その他の技能':c+'技能'}</h4><table><thead><tr>${hd.map(([l,t])=>`<th title="${t}">${l}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map(([k,i])=>`<tr data-n="${esc(k.n)}" data-i="${i}"><td>${k.n?`<span class="skn">${esc(k.n)}</span>`:inp(`skills.${i}.n`,k.n)}</td>${[['init','初期'],['job','職業'],['int','興味'],['grow','成長'],['other','他']].map(([f,l])=>`<td data-l="${l}">${inp(`skills.${i}.${f}`,k[f],1)}</td>`).join('')}<td data-l="合計"><input data-p="skills.${i}.tot" data-n type="number" value="${tot(k)}"></td><td><button class="ghost" data-del="skills.${i}" aria-label="行を削除">×</button></td></tr>`).join('')}</tbody></table><button class="ghost" data-add="skills:${c}">行を追加</button></div>`}).join('')}
function calcHtml(){const s=ed,c=calc(s),six=s.ver===6;
 const it=[['アイデア',c.idea],['知識',c.know]];if(six)it.push(['幸運',c.luck]);it.push(['ダメージボーナス',c.db]);if(!six){it.push(['ビルド',c.build]);it.push(['MOV',c.mov+(c.movAdj?`(年齢${c.movAdj})`:'')])}
 const pt=(l,u,t)=>`<span${u>t?' class="over"':''}>${l} <b>${u}</b> / ${t}(残り ${t-u})</span>`;
 return `<div class="calc">${it.map(([l,v])=>`<span class="ci"><small>${l}</small><b>${esc(v)}</b></span>`).join('')}</div><p class="pts">${pt('職業技能P',c.jobUsed,c.jobP)}${pt('興味技能P',c.intUsed,c.intP)}</p>${six?'':'<p class="muted small">7版の職業技能Pは、職業で式が違います。ここは標準の「EDU×4」の目安です。</p>'}`}
// 「自動」の項目を計算し直して、画面の数字だけを書き換える(入力中の欄は作り直さない)
function autoSync(){applyAuto(ed);['hp','mp','san'].forEach(k=>['cur','max'].forEach(f=>{const el=document.querySelector(`[data-p="${k}.${f}"]`);if(el&&+el.value!==+ed[k][f])el.value=ed[k][f]}));const c=$('calc');if(c)c.innerHTML=calcHtml()}
function form(){const s=ed,b=s.basic,six=s.ver===6;const bl=[['name','名前'],['job','職業'],['age','年齢'],['sex','性別'],['origin','出身'],['school','学校・学位'],['url','キャラ保管所URL']];
 const st=(l,k)=>{const au=!!(s.auto&&s.auto[k]),mx=inp(k+'.max',s[k].max,1);return `<tr><th>${l}</th><td>${inp(k+'.cur',s[k].cur,1)}</td><td>${au?mx.replace('<input ','<input readonly '):mx}</td><td>${inp(k+'.min',s[k].min,1)}</td><td><input type="checkbox" data-auto="${k}"${au?' checked':''} aria-label="${l}の上限を能力値から自動で計算する"></td></tr>`};
 return `<h2>${esc(b.name||'名無し')}<small class="muted"> ${s.ver}版</small></h2>
<section id="sec-basic"><h3>基本情報</h3><div class="f">${bl.map(([k,l])=>fld(l,inp('basic.'+k,b[k])).replace('<label>','<label>')).join('')}</div></section>
<section id="sec-ab"><h3>能力値</h3><div class="f4">${AB.map(k=>fld(k+` <small class="muted">${FORM[s.ver][k]}</small>`,inp('ab.'+k,s.ab[k],1))).join('')}${six?'':fld(`幸運 <small class="muted">${FORM[7].luck}</small>`,inp('luck',s.luck,1))}</div>
<div class="tb2"><button class="ghost" data-act="bulk">一括振り</button></div>
<div class="tw stg"><table><thead><tr><th></th><th>現在</th><th>上限</th><th>下限</th><th>自動</th></tr></thead><tbody>${st('HP','hp')}${st('MP','mp')}${st('SAN','san')}</tbody></table></div>
<div class="tb2"><button class="ghost" data-act="fill">現在のHP・MP・SANを上限にする</button></div>
<p class="muted small">「自動」にチェックがあると、能力値を変えたとき、<b>上限だけ</b>が自動で計算されます。現在値は変わりません。上限を書くのが面倒なときは、上のボタンで、現在値をそろえられます(SANだけは、上限ではなく、POWから決まる初期値になります。上限は 99−クトゥルフ神話)。</p>
<div id="calc">${calcHtml()}</div></section>
<section id="sec-skill"><h3>技能一覧</h3><input id="skfilter" placeholder="技能を絞り込む" aria-label="技能絞り込み"><div class="cats">${cats()}</div></section>
<section id="sec-weapon"><h3>武器・戦闘</h3>${table('weapons',['名前','技能','ダメージ','射程','回数','装弾','備考'],['n','skill','dmg','range','hits','ammo','note'])}</section>
<section id="sec-item"><h3>所持品</h3>${table('items',['名前','数','備考'],['n','qty','note'])}</section>
<section id="sec-spell"><h3>魔導書・呪文・AF</h3>${table('spells',['種別','名前','備考'],['kind','n','note'])}</section>
<section id="sec-bg"><h3>経歴・メモ</h3><label>経歴<textarea data-p="bg.history" rows="6">${esc(s.bg.history)}</textarea></label><label>メモ<textarea data-p="bg.memo" rows="4">${esc(s.bg.memo)}</textarea></label></section>`}
const rowNew={skills:(c)=>({n:'',cat:c||'その他',init:0,job:0,int:0,grow:0,other:0,tot:null,auto:''}),weapons:()=>({n:'',skill:'',dmg:'',range:'',hits:'',ammo:'',note:''}),items:()=>({n:'',qty:1,note:''}),spells:()=>({kind:'魔導書',n:'',note:''})};
function setP(o,p,v){const a=p.split('.');for(let i=0;i<a.length-1;i++)o=o[a[i]];o[a[a.length-1]]=v}
function dirty(){clearTimeout(timer);timer=setTimeout(()=>{store();syncToDice()},300)}
function renderForm(){const y=$('sheet-pane').scrollTop;$('sheet-form').innerHTML=form();$('sheet-pane').scrollTop=y;const t=$('toc');t.textContent='';SECS.forEach(([i,l])=>{const a=document.createElement('a');a.href='#sec-'+i;a.textContent=l;a.className='toca';a.addEventListener('click',e=>{e.preventDefault();document.getElementById('sec-'+i).scrollIntoView({behavior:'smooth',block:'start'});if(innerWidth<=760){$('sheet-layout').classList.remove('open');document.body.classList.remove('drawer')}});t.append(a)})}
function list(){pull();const g=$('sgrid');g.textContent='';if(!sheets.length){g.textContent='探索者はまだいません。新規作成か、ココフォリアの駒のインポートから始めてください。'}
 sheets.forEach(s=>{const c=document.createElement('a');c.className='card';c.href='#sheets';const h=document.createElement('h2');h.textContent=s.basic.name||'名無し';const p=document.createElement('p');p.textContent=`${s.ver}版 / ${s.basic.job||'職業未設定'} / HP ${s.hp.cur} MP ${s.mp.cur} SAN ${s.san.cur}`;c.append(h,p);c.addEventListener('click',e=>{e.preventDefault();open_(s.id)});g.append(c)})}
function clearOut(){$('outmsg').textContent='';$('outbox').hidden=true}
function open_(id){ed=sheets.find(s=>s.id===id);if(!ed)return;$('sheet-list').hidden=true;$('sheet-layout').hidden=false;clearOut();renderForm();if(window.lucide)lucide.createIcons()}
function back(){clearOut();ed=null;$('sheet-layout').hidden=true;$('sheet-list').hidden=false;list()}
function create(s){sheets.push(s);store();syncToDice();open_(s.id)}
export function init(){load();
 document.addEventListener('view',e=>{clearOut();if(e.detail==='dice'||e.detail==='chat')syncToDice();if(e.detail==='sheets'){if(ed)pull(),ed=sheets.find(s=>s.id===ed.id),ed?renderForm():back();else list()}});
 document.querySelectorAll('[data-new]').forEach(b=>b.addEventListener('click',()=>{const s=mk(+b.dataset.new);autoInit(s);create(s)}));
 [6,7].forEach(v=>$('imp'+v).addEventListener('click',()=>{const s=fromCoco($('impta').value.trim(),v),m=$('impmsg');if(!s){m.textContent='読み取れませんでした。ココフォリアで駒をコピーした内容をそのまま貼ってください。';return}
  const vals=Object.values(s.ab).filter(x=>x>0),big=vals.filter(x=>x>30).length>=3,small=vals.length&&vals.every(x=>x<=18);
  if(v===6&&big&&!confirm('能力値の大半が30を超えているので、7版の駒のようです。このまま6版として取り込みますか?'))return;
  if(v===7&&small&&!confirm('能力値が小さいので6版の駒のようです。このまま7版として取り込みますか?'))return;
  $('impta').value='';m.textContent='';create(s)}));
 const pane=$('sheet-pane');
 pane.addEventListener('input',e=>{const t=e.target;if(t.id==='skfilter'){const q=t.value.trim().toUpperCase();document.querySelectorAll('.cats tbody tr').forEach(tr=>{tr.hidden=!!q&&!tr.dataset.n.toUpperCase().includes(q)});return}
  const p=t.dataset.p;if(!p||!ed)return;let v=t.value;if(t.hasAttribute('data-n'))v=v===''?0:+v;setP(ed,p,v);if(/^skills\.\d+\.n$/.test(p)){const tr=t.closest('tr');if(tr)tr.dataset.n=String(v)}
  const m=p.match(/^skills\.(\d+)\.(init|job|int|grow|other)$/);if(m){ed.skills[+m[1]].tot=null;t.closest('tr').querySelector('[data-p$=".tot"]').value=tot(ed.skills[+m[1]])}
  if(/^ab\.(DEX|EDU)$/.test(p)){autoInit(ed);document.querySelectorAll('.cats tbody tr').forEach(tr=>{const i=+tr.dataset.i,k=ed.skills[i];if(k&&k.auto){const el=tr.querySelector(`[data-p="skills.${i}.init"]`);el.value=k.init;if(k.tot==null)tr.querySelector('[data-p$=".tot"]').value=tot(k)}})}
  autoSync();dirty()});
 pane.addEventListener('change',e=>{const t=e.target,k=t.dataset&&t.dataset.auto;if(!k||!ed)return;ed.auto=ed.auto||{};ed.auto[k]=!!t.checked;if(t.checked)applyAuto(ed);dirty();renderForm()});   // 「自動」のチェック
 pane.addEventListener('click',e=>{const b=e.target.closest('button');if(!b||!ed)return;
  if(b.dataset.act==='bulk'){bulk(ed);applyAuto(ed);dirty();renderForm()}else if(b.dataset.act==='fill'){fillCurrent(ed);dirty();renderForm()}
  else if(b.dataset.add){const [k,c]=b.dataset.add.split(':');ed[k].push(rowNew[k](c));dirty();renderForm()}
  else if(b.dataset.del){const [k,i]=b.dataset.del.split('.');ed[k].splice(+i,1);dirty();renderForm()}
  else if(b.dataset.act==='list'){store();syncToDice();back()}
  else if(b.dataset.act==='copy'){const t=toCoco(ed),o=$('outbox');o.value=t;o.hidden=false;o.select();(navigator.clipboard?navigator.clipboard.writeText(t).then(()=>{$('outmsg').textContent='コピーしました。ココフォリアで貼り付けてください。'},()=>{$('outmsg').textContent='下の文字列をコピーしてください。'}):Promise.resolve($('outmsg').textContent='下の文字列をコピーしてください。'))}
  else if(b.dataset.act==='del'){if(confirm('「'+(ed.basic.name||'名無し')+'」を削除しますか?')){sheets=sheets.filter(s=>s!==ed);store();syncToDice();back()}}});
 list()}
