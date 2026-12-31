// ダイス判定ロジック(Code.gsからの移植)。UIは含まない。

var MAX_CC=20, MAX_LIB=10, AB=['STR','CON','POW','DEX','APP','SIZ','INT','EDU'];
var HELP=[['cc / cc3','チンチロ(回数指定、最大20)'],['dd(60)','CoC6版の成功判定'],['7dd(60)','CoC7版の成功判定'],['2d6 / 3d6+2','汎用ダイス。1d100は決定的成功・致命的失敗を表示'],['1d3+db / 1d6+1d5','補正つきのロール。db は使用中のキャラのダメージボーナス'],
['登録','「登録」の後ろにココフォリアの駒出力(またはいあきゃらのチャットパレット)を貼る。改行して貼ってOK。全技能を出力すること(技能が40件未満だと、出力漏れとして弾かれる)'],['確認','登録キャラのURLを表示'],['武器 一覧','キャラシの武器の、番号つきの一覧。「武器 1」(名前でも可)で成功率・ダメージなどを表示。持ち物・呪文も同じ(持ち物 一覧 / 呪文 一覧)'],['武器使用 1','武器の成功判定(成功率の欄の数字。無ければ技能の欄の技能の値)。名前でも可'],['呪文使用 1','呪文の成功判定(備考の「成功率 60」「1d100<60」を読む)。名前でも可'],['ステータス','HP・MP・SANと能力値を表示'],['san-3','HP・MP・SANの増減。hp+2 / mp=5 / san-1d3 も可'],['履歴','保存したキャラの一覧'],['使用 名前','キャラを切り替える(番号も可)'],
['dd目星','登録した技能で判定。dd 目星+10 のように補正も可'],['開始 A B 自分','行動順(DEX順)を作って一番手を指名。名前は保存キャラ。「自分」は使用中のキャラ'],['終了','次の人の手番へ'],['A 自分 追加','途中参加をDEX順に追加'],['ボス追加 名前 DEX','NPCを行動順に追加'],['除外 名前','行動順から外す(番号も可)'],['戦闘終了','行動順を消す'],['発狂表','一時的狂気・不定の狂気の症状表'],['12v10','能力値対抗(CoC6版)。成功値=50+(自分-相手)×5'],['make','CoC6版のキャラシをランダム作成'],['clear','画面のログを消す']];
function buildHelp(){return HELP.map(function(h){return h[0]+'\n　'+h[1]}).join('\n\n')}

// ---- storage ----
var S={lib:[],active:-1,turn:null,next:1};
function load(){try{var r=localStorage.getItem('coc_dice');if(r)S=Object.assign(S,JSON.parse(r))}catch(e){}}
function save(){try{localStorage.setItem('coc_dice',JSON.stringify(S))}catch(e){}}
load();
function cur(){return S.lib[S.active]||null}
function ri(a,b){return Math.floor(Math.random()*(b-a+1))+a}
function rs(n,s,add){var x=add||0;for(var i=0;i<n;i++)x+=ri(1,s);return x}
function nk(s){return String(s).replace(/[\s　]+/g,'').replace(/\*/g,'×')}
function nn(s){return String(s).normalize('NFKC').replace(/\s+/g,'').toUpperCase()}

// ---- dice ----
function rollNdm(t){var m=t.match(/^(\d{1,3})d(\d{1,4})([+-]\d{1,5})?$/i);if(!m)return null;
 var n=+m[1],s=+m[2],mod=+(m[3]||0);if(n<1||n>100||s<2||s>1000)return 'ダイスの数は1〜100個、面数は2〜1000で指定してください。';
 var r=[];for(var i=0;i<n;i++)r.push(ri(1,s));var tot=r.reduce(function(a,b){return a+b},0)+mod;var ms=mod?(mod>0?'+'+mod:''+mod):'';var mk='';
 if(n===1&&s===100){if(r[0]<=5)mk='[決定的成功]';else if(r[0]>=96)mk='[致命的失敗]'}
 var o=n+'D'+s+ms+' → '+tot+mk;if(n>1)o+=' ('+r.join(',')+')'+ms;return o}
function coc7(t){var m=t.match(/^7dd\(?(\d{1,3})\)?$/i);if(!m)return null;var k=+m[1],r=ri(1,100),x;
 if(r===1)x='クリティカル';else if((k<50&&r>=96)||(k>=50&&r===100))x='ファンブル';else if(r<=Math.floor(k/5))x='イクストリーム成功';else if(r<=Math.floor(k/2))x='ハード成功';else if(r<=k)x='レギュラー成功';else x='失敗';
 return '1D100<='+k+' → '+r+' '+x}
function judge6(k){var r=ri(1,100),ok=r<=k,mk='';if(ok&&r<=5)mk='[決定的成功]';else if(!ok&&r>=96)mk='[致命的失敗]';return '1D100<='+k+' → '+r+mk+' '+(ok?'成功':'失敗')}
function coc6(t){var m=t.match(/^dd\s*\(?(\d{1,3})\)?$/i);return m?judge6(+m[1]):null}
function resist(t){var m=t.match(/^\(?(\d{1,3})\)?v\(?(\d{1,3})\)?$/i);if(!m)return null;var a=+m[1],b=+m[2],rate=Math.max(0,Math.min(100,50+(a-b)*5)),r=ri(1,100),ok=r<=rate,mk='';
 if(ok&&r<=5)mk='[決定的成功]';else if(!ok&&r>=96)mk='[致命的失敗]';return a+'v'+b+' 1D100<='+rate+' → '+r+mk+' '+(ok?'成功':'失敗')}

// ---- 補正つきのロール(1d3+db・1d6+1d5・2d6+1d4+2 など)。line-bot/Code.gs の rollExpr と同じ ----
var EXPR_RE=/^(?:\d{1,3}d\d{1,4}|\d{1,5}|db)(?:\s*[+\-−]\s*(?:\d{1,3}d\d{1,4}|\d{1,5}|db))+$/i;
// キャラの db(STR+SIZ)。7版は能力値そのまま、6版は×5で持っている。版の無い登録キャラは、能力値が30を超えていれば7版とみなす
function charDb(c){var s=c.skills['STR×5'],z=c.skills['SIZ×5'];if(s===undefined||z===undefined)return null;
 if(c.ver!==7){s/=5;z/=5}var seven=c.ver===7||(c.ver!==6&&(s>30||z>30)),t=s+z;
 if(!seven)return db(t);
 if(t<=64)return '-2';if(t<=84)return '-1';if(t<=124)return '0';if(t<=164)return '+1D4';if(t<=204)return '+1D6';return '+'+(2+Math.floor((t-205)/80))+'D6'}
function rollExpr(t){if(!EXPR_RE.test(t)||!/d/i.test(t))return null;
 var tk=('+'+t.replace(/\s+/g,'').replace(/−/g,'-')).match(/[+-][^+-]+/g);if(tk.length>10)return '一度に足せるのは10項目までです。';
 var total=0,head='',detail='',usedDb=false,dice=0;
 for(var i=0;i<tk.length;i++){var sign=tk[i].charAt(0)==='-'?-1:1,w=tk[i].slice(1),label=w.toUpperCase(),val=w;
  if(label==='DB'){var c=cur();if(!c)return noChar();var d=charDb(c);if(d===null)return 'このキャラには STR・SIZ が登録されていないので、db を計算できません。「1d3+1d4」のように数字で指定してください。';
   usedDb=true;label='DB('+d+')';val=d.replace(/^\+/,'');if(val.charAt(0)==='-'){sign=-sign;val=val.slice(1)}}
  var m=val.match(/^(\d+)d(\d+)$/i),sub,shown;
  if(m){var n=+m[1],f=+m[2];dice+=n;if(n<1||dice>100||f<2||f>1000)return 'ダイスの数は合わせて1〜100個、面数は2〜1000で指定してください。';
   var r=[];for(var k=0;k<n;k++)r.push(ri(1,f));sub=r.reduce(function(a,b){return a+b},0);shown='['+r.join(',')+']'}
  else{sub=+val;shown=String(sub)}
  total+=sign*sub;head+=(i?(tk[i].charAt(0)):'')+label;detail+=(i?(sign<0?' - ':' + '):(sign<0?'-':''))+shown}
 if(usedDb&&total<0){total=0;detail+=' → 0未満は0'}
 return head+' → '+total+' ('+detail+')'}

// ---- chinchiro ----
function jc(d){var s=d.slice().sort(function(a,b){return a-b});
 if(s[0]===1&&s[2]===1)return{n:'ピンゾロ',m:5};if(s[0]===s[2])return{n:'ゾロ目('+s[0]+')',m:3};if(s[0]===4&&s[1]===5&&s[2]===6)return{n:'シゴロ',m:2};if(s[0]===1&&s[1]===2&&s[2]===3)return{n:'ヒフミ',m:-2};
 if(s[0]===s[1])return{n:s[2]+'の役',m:1};if(s[1]===s[2])return{n:s[0]+'の役',m:1};return{n:'役なし',m:0}}
function ccOnce(){var th=[];for(var i=0;i<3;i++){var d=[ri(1,6),ri(1,6),ri(1,6)],j=jc(d);th.push(d.join(',')+'　　'+j.n);
 if(j.n!=='役なし'){var f=j.m<0?j.n+' 負け'+Math.abs(j.m)+'倍':j.m===1?j.n:j.n+' 勝ち'+j.m+'倍';return{th:th,f:f}}}return{th:th,f:'役なし 負け'}}
function chinchiro(t){var m=t.match(/^cc(\d{1,2})?$/i);if(!m)return null;var n=+(m[1]||1);if(n<1||n>MAX_CC)return '回数は1〜'+MAX_CC+'で指定してください。';
 var b=[];for(var i=1;i<=n;i++){var r=ccOnce(),l=[i+'回目'];r.th.forEach(function(x,k){l.push((k+1)+'投目: '+x)});l.push('結果: '+r.f);b.push(l.join('\n'))}return 'チンチロ\n'+b.join('\n\n')}

// ---- make ----
function db(t){if(t<=12)return '-1D6';if(t<=16)return '-1D4';if(t<=24)return '0';if(t<=32)return '+1D4';if(t<=40)return '+1D6';return '+'+(1+Math.ceil((t-40)/16))+'D6'}
function make(t){if(t.toLowerCase()!=='make')return null;var STR=rs(3,6),CON=rs(3,6),POW=rs(3,6),DEX=rs(3,6),APP=rs(3,6),SIZ=rs(2,6,6),INT=rs(2,6,6),EDU=rs(3,6,3);
 return ['名前：　　　性別：','職業：　　　年齢：','STR：'+STR,'CON：'+CON,'POW：'+POW,'DEX：'+DEX,'APP：'+APP,'SIZ：'+SIZ,'INT：'+INT,'EDU：'+EDU,'',
 'HP：'+Math.ceil((CON+SIZ)/2)+'　　MP：'+POW+'　　正気度：'+POW*5+'　　IDE：'+INT*5+'　　幸運：'+POW*5+'　　知識：'+EDU*5+'　　回避：'+DEX*2+'　　db：'+db(STR+SIZ),
 '―――――――','[技能](職業技能点：'+EDU*20+'　興味技能点：'+INT*10+')','','[持ち物]','','[プロフィール]'].join('\n')}

// ---- insanity ----
var INS=[['一時的狂気(1D10)',['気絶する、または悲鳴をあげて立ちすくむ','その場から逃げ出す(パニック)','泣く・笑う・叫ぶなど感情が爆発する','早口で意味の通らない言葉をまくし立てる','近くにいる相手に攻撃を加えようとする','ありもしないものが見える、聞こえる(幻覚・妄想)','他人の言葉や動作を無意識に繰り返す','食べ物ではないものを口にしようとする','ぼんやりして反応できなくなる','体が固まって動けなくなる']],
['不定の狂気(1D10)',['記憶があいまいになる(健忘)','理由のない恐れが続く(恐怖症)','特定の物や行動に強くこだわる(強迫観念・収集癖)','周囲が自分を狙っていると思い込む(被害妄想)','性格や好みが変わってしまう','暴力的になり、すぐ手が出る','ささいなことで笑い出す・泣き出す(情緒不安定)','ものを盗んだり隠したりしてしまう(盗癖)','眠れない、または悪夢が続く','現実感が薄れ、自分が自分でないように感じる']]];
function insanity(t){return t==='発狂表'?INS.map(function(x){return x[0]+'\n'+x[1].map(function(l,i){return (i+1)+'. '+l}).join('\n')}).join('\n\n'):null}

// ---- character ----
function parsePalette(text){var o={};String(text).normalize('NFKC').split(/\r?\n/).forEach(function(l){var m=l.trim().match(/^CCB<=([0-9*]+)\s*【(.+?)】/i);if(!m)return;var p=m[1].split('*');if(p.length>2||p.some(function(x){return x===''}))return;o[nk(m[2])]=p.reduce(function(a,b){return a*parseInt(b,10)},1)});return o}
function parseCoco(body){var obj;try{obj=JSON.parse(body)}catch(e){return null}var d=obj&&obj.data;if(!d||typeof d!=='object')return null;var st={},mx={},ab={};
 (d.status||[]).forEach(function(s){var l=String(s.label).normalize('NFKC').toUpperCase();if(l==='正気度'||l==='SAN値')l='SAN';var v=Number(s.value);if(!isNaN(v))st[l]=v;var m=Number(s.max);if(s.max!=null&&s.max!==''&&!isNaN(m))mx[l]=m});
 (d.params||[]).forEach(function(p){var k=String(p.label).normalize('NFKC').toUpperCase(),v=parseInt(p.value,10);if(AB.indexOf(k)>=0&&!isNaN(v))ab[k]=v});
 return{name:d.name?String(d.name):'',url:d.externalUrl?String(d.externalUrl).trim():'',commands:String(d.commands||''),st:st,mx:mx,ab:ab}}
var MIN_SKILLS=40;   // 「登録」で読み取れた技能(能力値×5を除く)がこれより少ないと、全技能の出力漏れとみなして登録しない(標準は6版60件・7版53件)
function register(text){var m=String(text).trim().match(/^登録(?:[\s　]+([\s\S]*))?$/);if(!m)return null;var body=(m[1]||'').trim(),name='',url='',sk,ab={},st={},mx={};
 if(body.charAt(0)==='{'){var c=parseCoco(body);if(!c)return 'ココフォリアのデータを読み取れませんでした。コピーした内容が途中で切れていないか確認してください。';name=c.name;url=/^https?:\/\//.test(c.url)?c.url:'';ab=c.ab;st=c.st;mx=c.mx;sk=parsePalette(c.commands)}
 else{sk=parsePalette(body);AB.forEach(function(k){if(sk[k+'×5']!==undefined)ab[k]=sk[k+'×5']/5})}
 AB.forEach(function(k){if(ab[k]!==undefined&&sk[k+'×5']===undefined)sk[k+'×5']=ab[k]*5});
 var names=Object.keys(sk);if(!names.length)return '「登録」の後ろに、ココフォリアの駒出力を貼り付けてください。\n(いあきゃらのチャットパレットでも可。URLだけでは読み込めません)';
 var cnt=names.filter(function(k){return !/×5$/.test(k)}).length;
 if(cnt<MIN_SKILLS)return '技能が'+cnt+'件しか読み取れませんでした。いあきゃらの全技能を出力すると'+MIN_SKILLS+'件以上になります。\nいあきゃらで全技能をチャバレまたはココフォリア駒出力して、もう一度「登録」で貼り付けてください。\n(この技能数で合っているキャラは、「キャラシ作成・管理」のほうで登録してください)';
 var calc=(ab.CON!==undefined&&ab.SIZ!==undefined)?Math.ceil((ab.CON+ab.SIZ)/2):undefined;
 var hp=st.HP!==undefined?st.HP:calc,mp=st.MP!==undefined?st.MP:ab.POW,san=st.SAN!==undefined?st.SAN:(ab.POW!==undefined?ab.POW*5:undefined);
 if(san!==undefined)sk['正気度']=san;
 var ch={name:name||'名無し',url:url,skills:sk,hp:hp,mp:mp,san:san,hpMax:mx.HP!==undefined?mx.HP:(calc!==undefined?calc:hp),mpMax:mx.MP!==undefined?mx.MP:(ab.POW!==undefined?ab.POW:mp),t:Date.now()};
 var i=S.lib.findIndex(function(x){return x.name===ch.name});
 if(i>=0){ch.id=S.lib[i].id;S.lib[i]=ch}else{if(S.lib.length>=MAX_LIB){var o=0;S.lib.forEach(function(x,k){if(x.t<S.lib[o].t)o=k});S.lib.splice(o,1)}ch.id=S.next++;S.lib.push(ch);i=S.lib.length-1}
 S.active=S.lib.indexOf(ch)>=0?S.lib.indexOf(ch):i;save();
 var L=['登録しました:'+ch.name+'(技能'+cnt+'件)'];var al=AB.filter(function(k){return ab[k]!==undefined}).map(function(k){return k+ab[k]});if(al.length)L.push(al.join(' '));
 var s2=[];if(hp!==undefined)s2.push('HP'+hp);if(mp!==undefined)s2.push('MP'+mp);if(san!==undefined)s2.push('正気度'+san);if(s2.length)L.push(s2.join(' '));L.push('例: dd(目星)');return L.join('\n')}
function abil(c,k){var v=c.skills[k+'×5'];return v===undefined?undefined:v/5}
function statMax(c){var con=abil(c,'CON'),siz=abil(c,'SIZ'),pow=abil(c,'POW');return{HP:c.hpMax!==undefined?c.hpMax:(con!==undefined&&siz!==undefined?Math.ceil((con+siz)/2):undefined),MP:c.mpMax!==undefined?c.mpMax:pow,SAN:99-(c.skills['クトゥルフ神話']||0)}}
function statCur(c,k){var v=c[k.toLowerCase()];if(v!=null)return v;if(k==='SAN'){var p=abil(c,'POW');return p!==undefined?p*5:undefined}return statMax(c)[k]}
function statusCmd(t){if(t!=='ステータス')return null;var c=cur();if(!c)return noChar();var mx=statMax(c);
 function one(l,k){var v=statCur(c,k),m=mx[k];return l+' '+(v===undefined?'?':v)+(m===undefined?'':'/'+m)}
 var ab=AB.filter(function(k){return abil(c,k)!==undefined}).map(function(k){return k+abil(c,k)});var L=[c.name,one('HP','HP')+'　'+one('MP','MP')+'　'+one('SAN','SAN')];if(ab.length)L.push(ab.join(' '));return L.join('\n')}
function noChar(){return '登録されていません。「登録」のあとにココフォリアの駒出力を貼り付けてください。'}
function statusUpd(t){var m=t.match(/^(hp|mp|san|正気度)\s*([+\-−ー=])\s*(\d{1,4}|\d{1,2}d\d{1,3})$/i);if(!m)return null;var c=cur();if(!c)return noChar();
 var w=m[1].toLowerCase(),key=w==='hp'?'HP':w==='mp'?'MP':'SAN',op=(m[2]==='+'||m[2]==='=')?m[2]:'-',v=statCur(c,key);if(v===undefined)return key+'の値が登録されていません。';
 var amt,ex=m[3].toUpperCase(),dm=m[3].match(/^(\d+)d(\d+)$/i);if(dm){amt=rs(+dm[1],+dm[2]);ex+='='+amt}else amt=parseInt(m[3],10);
 var nx=op==='+'?v+amt:op==='-'?v-amt:amt,mx=statMax(c)[key],note='';if(mx!==undefined&&nx>mx){nx=mx;note=',上限'}if(nx<0)nx=0;
 c[key.toLowerCase()]=nx;if(key==='SAN')c.skills['正気度']=nx;c.t=Date.now();save();return c.name+' '+key+' '+v+' → '+nx+' ('+op+ex+note+')'}
// ---- 武器・持ち物・呪文(キャラシのもの)。line-bot/Gear.gs と、返す文字を同じにしてある ----
var GEAR={w:{label:'武器',f:[['skill','技能'],['prob','成功率'],['dmg','ダメージ'],['range','射程'],['hits','攻撃回数'],['ammo','装弾数'],['dur','耐久力'],['brk','故障ナンバー'],['note','備考']]},i:{label:'持ち物',f:[['unit','単価'],['qty','個数'],['price','価格'],['note','備考']]},s:{label:'呪文',f:[['kind','種別'],['note','備考']]}};
var GEAR_AL={'武器':'w','持ち物':'i','持物':'i','所持品':'i','呪文':'s','魔導書':'s'};
function gnorm(s){return String(s).normalize('NFKC').replace(/\s+/g,'').toUpperCase()}
function gtrunc(s,n){return s.length>n?s.slice(0,n)+'…':s}
function gname(r){return r.n||'(名前なし)'}
function gline(r,k){return (k+1)+'. '+gtrunc(gname(r),40)}
// 番号か名前から、行を決める。戻り: {idx} か、決まらないときの {msg}
function gfind(rows,def,a){var q=gnorm(a);
 if(/^\d+$/.test(q)){var idx=parseInt(q,10)-1;return (idx<0||idx>=rows.length)?{msg:def.label+'は'+rows.length+'件です。1〜'+rows.length+'の番号で指定してください。'}:{idx:idx}}
 var hit=[];rows.forEach(function(r,k){if(gnorm(gname(r))===q)hit.unshift(k);else if(gnorm(gname(r)).indexOf(q)>=0)hit.push(k)});
 if(!hit.length)return {msg:'「'+a+'」という'+def.label+'は見つかりません。「'+def.label+' 一覧」で確認できます。'};
 var exact=rows.filter(function(r){return gnorm(gname(r))===q}).length===1;
 if(hit.length>1&&!exact)return {msg:'候補:\n'+hit.map(function(k){return gline(rows[k],k)}).join('\n')+'\n\n番号で指定してください(「'+def.label+' 番号」)'};
 return {idx:hit[0]}}
// 成功率を、文から読む: 「1d100<=35」「1d100<60」「成功率 45」「60%」の順(全角半角は区別しない)。「<」でも「<=」でも、出目が成功率以下なら成功(CoCの判定と同じ)。bare=true なら、数字だけの欄(例: 35)も読む
function grate(text,bare){var s=String(text==null?'':text).normalize('NFKC');
 var m=s.match(/1d100\s*(?:<=|≦|≤|<)\s*(\d{1,3})(?!\d)/i)||s.match(/成功率\s*[:：]?\s*(\d{1,3})(?!\d)/)||s.match(/(\d{1,3})\s*%/);
 if(!m&&bare)m=s.trim().match(/^(\d{1,3})$/);return m?parseInt(m[1],10):null}
// 武器の成功率: 「成功率」の欄の数字 → 無ければ、「技能」の欄の名前で、キャラの技能の値
function gweaponRate(c,w){var r=grate(w.prob,true);if(r!==null)return {rate:r,from:'成功率'};
 var sk=gnorm(w.skill||'');if(sk&&c.skills){var key=Object.keys(c.skills).filter(function(k){return gnorm(k)===sk})[0];if(key!==undefined&&typeof c.skills[key]==='number')return {rate:c.skills[key],from:'技能「'+key+'」'}}
 return null}
function gear(t){var um=t.match(/^(武器|呪文|魔導書)\s*使用\s+(.+)$/),m=um||t.match(/^(武器|持ち物|持物|所持品|呪文|魔導書)\s+(.+)$/);if(!m)return null;var c=cur();if(!c)return noChar();
 var kind=GEAR_AL[m[1]],def=GEAR[kind];if(!c.gear)return 'このキャラには、武器・持ち物・呪文の情報がありません。サイトの「キャラシ」で作った(取り込んだ)キャラで見られます。';
 var rows=c.gear[kind]||[];if(!rows.length)return def.label+'は登録されていません。';
 var a=(m[2]||'').trim();
 if(um){var f=gfind(rows,def,a);if(f.msg)return f.msg;var r=rows[f.idx],head=def.label+' '+(f.idx+1)+': '+gname(r),got;
  if(kind==='w')got=gweaponRate(c,r);else{var v=grate(r.note,false);got=v===null?null:{rate:v,from:'成功率'}}
  if(!got)return kind==='w'?head+'\n成功率が読み取れません。キャラシの成功率の欄に数字(例: 35)を入れるか、技能の欄にキャラの技能名を入れてください。':head+'\n備考から成功率が読み取れません。備考に「成功率 60」か「1d100<60」のように書いてください。';
  var sk=Math.max(0,got.rate);return head+'('+got.from+sk+')\n'+(c.ver===7?coc7('7dd'+sk):judge6(sk))}
 if(a===''||/^(一覧|リスト|list)$/i.test(a))return def.label+'一覧('+c.name+')\n'+rows.map(gline).join('\n')+'\n\nくわしくは「'+def.label+' 番号」で(名前でも可)';
 var f2=gfind(rows,def,a);if(f2.msg)return f2.msg;
 var r2=rows[f2.idx],out=def.f.filter(function(f){return r2[f[0]]!==undefined&&r2[f[0]]!==''}).map(function(f){return f[1]+': '+r2[f[0]]});
 return def.label+' '+(f2.idx+1)+': '+gname(r2)+'\n'+(out.length?out.join('\n'):'(くわしい情報は、登録されていません)')}
function confirmCmd(t){if(t!=='確認')return null;var c=cur();if(!c)return noChar();return c.url?c.name+'\n'+c.url:c.name+'\n(URLは登録されていません)'}
function history(t){if(t!=='履歴')return null;if(!S.lib.length)return '保存されたキャラはありません。';var a=cur();return '保存済みのキャラ\n'+S.lib.map(function(c,k){return (k+1)+'. '+c.name+(c===a?'(使用中)':'')}).join('\n')+'\n\n切り替えは「使用 名前」(番号でも可)'}
function findLib(q0){var q=nn(q0),i;if(/^\d+$/.test(q)&&S.lib[+q-1])return{c:S.lib[+q-1]};
 var ex=S.lib.filter(function(c){return nn(c.name)===q});if(ex.length)return{c:ex[0]};var pre=S.lib.filter(function(c){return nn(c.name).indexOf(q)===0});
 if(pre.length===1)return{c:pre[0]};return{cands:pre}}
function useCmd(t){var m=t.match(/^使用\s+(.+)$/);if(!m)return null;var r=findLib(m[1]);if(!r.c)return r.cands.length?'候補: '+r.cands.map(function(c){return c.name}).join(', '):'「'+m[1]+'」は見つかりません。「履歴」で確認できます。';
 S.active=S.lib.indexOf(r.c);save();return '使用キャラを「'+r.c.name+'」に切り替えました。'}
function ddNamed(t){var m=t.match(/^dd(?:\s+|(?=[(\d]|[^\x00-\x7F]|SAN(?![A-Z])|(?:STR|CON|POW|DEX|APP|SIZ|INT|EDU)[×*]))(.+)$/i);if(!m)return null;var inner=m[1].trim();if(inner.charAt(0)==='('&&inner.slice(-1)===')')inner=inner.slice(1,-1);
 var mm=inner.match(/^(.+?)([+-]\d{1,3})?$/),mod=parseInt(mm[2]||'0',10),inp=nk(mm[1]),base,label;
 if(/^\d+$/.test(inp)){base=+inp;label=inp}else{var c=cur();if(!c)return noChar();var AL={'SAN':'正気度','IDE':'アイデア','IDEA':'アイデア','アイディア':'アイデア','LUCK':'幸運'},q=(AL[inp.toUpperCase()]||inp).toUpperCase(),keys=Object.keys(c.skills),f=keys.filter(function(k){return k.toUpperCase()===q})[0];
  if(!f){var cs=keys.filter(function(k){return k.toUpperCase().indexOf(q)===0});if(cs.length!==1)return cs.length?'候補: '+cs.join(', '):'技能「'+mm[1]+'」が見つかりません。';f=cs[0]}base=c.skills[f];label=f}
 return label+(mod?(mod>0?'+'+mod:''+mod):'')+' '+judge6(Math.max(0,base+mod))}

// ---- turn order ----
function dexOf(c){var v=c.skills['DEX×5'];return v===undefined?undefined:v/5}
function pick(tokens){var out=[],miss=[],seen={};tokens.forEach(function(w){var c;if(w==='自分')c=cur();else{var r=findLib(w);c=r.c}
 if(!c){miss.push(w);return}if(seen[c.name])return;seen[c.name]=1;var d=dexOf(c);if(d===undefined){miss.push(c.name);return}out.push({n:c.name,d:d,r:Math.random()})});
 out.sort(function(a,b){return (b.d-a.d)||(a.r-b.r)});return{e:out,miss:miss}}
function ml(a){return a.length?'\n(登録なし・DEXなし: '+a.join(' ')+')':''}
function olist(T,mark){return T.order.map(function(e,k){return (mark&&k===T.i?'▶':'')+(k+1)+'. '+e.n+'　DEX'+e.d}).join('\n')}
function ins(T,e){var p=T.order.length;for(var k=0;k<T.order.length;k++)if(T.order[k].d<e.d){p=k;break}T.order.splice(p,0,e);if(p<=T.i){T.i++;return true}return false}
function prompt_(T,head){return (head||'')+T.order[T.i].n+'の手番です('+(T.i+1)+'/'+T.order.length+')'}
function turn(raw){var t=raw.normalize('NFKC').trim(),m;
 if(t==='終了'){if(!S.turn)return null;var T=S.turn,h='';T.i++;if(T.i>=T.order.length){T.i=0;T.r++;h='ラウンド'+T.r+'\n'}save();return prompt_(T,h)}
 if(t==='戦闘終了'){if(!S.turn)return null;S.turn=null;save();return '行動順を終了しました。'}
 if((m=t.match(/^(?:ボス|敵|NPC)追加\s+(.+?)\s+(\d{1,3})$/i))){if(!S.turn)return '行動順がありません。先に「開始」してください。';var e={n:m[1],d:+m[2]},nx=ins(S.turn,e);save();return '追加しました\n・'+e.n+'(DEX'+e.d+') '+(nx?'次のラウンドから':'このラウンドから')+'\n\n行動順 ラウンド'+S.turn.r+'\n'+olist(S.turn,true)}
 if((m=t.match(/^除外\s+(.+)$/))){if(!S.turn)return null;var T2=S.turn,q=nn(m[1]),idx=-1;if(/^\d+$/.test(q)&&T2.order[+q-1])idx=+q-1;else{var h2=[];T2.order.forEach(function(e,k){if(nn(e.n)===q)h2.unshift(k);else if(nn(e.n).indexOf(q)===0)h2.push(k)});if(h2.length>1&&nn(T2.order[h2[0]].n)!==q)return '候補: '+h2.map(function(k){return (k+1)+'. '+T2.order[k].n}).join(', ');if(h2.length)idx=h2[0]}
  if(idx<0)return '「'+m[1]+'」は行動順にいません。';var rm=T2.order.splice(idx,1)[0];if(!T2.order.length){S.turn=null;save();return '「'+rm.n+'」を外しました。行動順が空になったので終了しました。'}
  var note='「'+rm.n+'」を行動順から外しました。';if(idx<T2.i)T2.i--;else if(idx===T2.i){var hh=note+'\n';if(T2.i>=T2.order.length){T2.i=0;T2.r++;hh+='ラウンド'+T2.r+'\n'}save();return prompt_(T2,hh)}save();return note+'\n\n行動順 ラウンド'+T2.r+'\n'+olist(T2,true)}
 var tk=t.split(/\s+/);
 if(tk[tk.length-1]==='追加'||tk[0]==='追加'){if(!S.turn)return null;var ws=tk.filter(function(w){return w!=='追加'});if(!ws.length)return null;var p=pick(ws),ad=[],dup=[];
  p.e.forEach(function(e){if(S.turn.order.some(function(o){return o.n===e.n})){dup.push(e.n);return}var nx2=ins(S.turn,{n:e.n,d:e.d});ad.push('・'+e.n+'(DEX'+e.d+') '+(nx2?'次のラウンドから':'このラウンドから'))});
  if(!ad.length&&!dup.length)return '追加できませんでした。'+ml(p.miss);save();var L=[];if(ad.length)L.push('追加しました\n'+ad.join('\n'));if(dup.length)L.push('(すでに参加: '+dup.join(' ')+')');return L.join('\n')+ml(p.miss)+'\n\n行動順 ラウンド'+S.turn.r+'\n'+olist(S.turn,true)}
 if(tk[0]==='開始'||tk[tk.length-1]==='開始'){var ws2=tk.filter(function(w){return w!=='開始'});if(!ws2.length)return null;var p2=pick(ws2);if(!p2.e.length)return '行動順を作れませんでした。'+ml(p2.miss);
  S.turn={order:p2.e.map(function(e){return{n:e.n,d:e.d}}),i:0,r:1};save();return '行動順\n'+olist(S.turn,false)+ml(p2.miss)+'\n\n'+prompt_(S.turn,'ラウンド1\n')}
 return null}

// ---- dispatch ----
function handle(raw){var t=raw.normalize('NFKC').trim();if(/^6dd/i.test(t))t=t.slice(1);if(t.toLowerCase()==='help')return buildHelp();
 return turn(raw)||make(t)||register(raw)||confirmCmd(t)||history(t)||useCmd(t)||statusUpd(t)||statusCmd(t)||gear(t)||insanity(t)||resist(t)||chinchiro(t)||coc7(t)||coc6(t)||ddNamed(t)||rollNdm(t)||rollExpr(t)||null}


export {handle,S,cur,save,statMax,statCur};
