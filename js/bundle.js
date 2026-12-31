(function(){
var M={};
M['config']=(function(){
// 外部リンク。ここを書き換えると全ページに反映されます。
const LINKS = { discord: "https://discord.gg/4HYUXEgx3", line: "https://lin.ee/PlMwYTl" };
// タブ名・トップのタイトル・サブタイトルの上書き。空欄('')なら index.html に書いてある文字がそのまま使われます。
const SITE = { tabTitle: "", title: "", subtitle: "" };

return {LINKS,SITE};})();
M['motion']=(function(){
// 動き(ユーザー指示: 画面の切り替え・ダイスの出目・数値の変化。配色と特殊効果は変えない)。CSSの動きの本体は css/fx.css
const reduce=()=>{try{return !!(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)}catch(e){return false}};
const seen={};
// 数値の表示。値が変わったときだけ、前の値から新しい値まで数え直す。表示は、まず正しい値にしてから動かす(途中で止まっても、正しい値が残る)
function tweenNum(el,key,v,fmt){const f=fmt||String,old=seen[key];seen[key]=v;el.textContent=f(v);
 if(typeof v!=='number'||typeof old!=='number'||old===v||reduce()||typeof requestAnimationFrame!=='function')return;
 el.className=((el.className||'')+' num-pop').trim();
 const t0=typeof performance!=='undefined'?performance.now():Date.now(),dur=420;
 const step=t=>{const p=Math.min(1,Math.max(0,((t||t0)-t0)/dur));el.textContent=f(p>=1?v:Math.round(old+(v-old)*(1-Math.pow(1-p,3))));if(p<1)requestAnimationFrame(step)};
 requestAnimationFrame(step)}

// タッチ操作の端末(スマホ・タブレット)か。Enterキーの扱いを変えるために使う(スマホには Shift+Enter が無いので、Enterを改行にする)
const isTouch=()=>!!(window.matchMedia&&window.matchMedia('(hover: none) and (pointer: coarse)').matches);
// 入力欄(textarea)を、改行したぶん、最大 max px まで縦に伸ばす。戻すときは、el.style.height='' にする
function autoGrow(el,max){if(!el||!el.addEventListener)return;const m=max||120;
 el.addEventListener('input',()=>{el.style.height='';const h=el.scrollHeight;if(h>el.clientHeight+1)el.style.height=Math.min(h+2,m)+'px'})}

// ダイスの「間」: 出目を計算してから、結果を見せるまでの時間(ms)。この間は「ダイスを振っています…」と、振った人の名前だけを見せる
const ROLL_MS=800;

// スマホ: チャット・ダイスツールの入力欄を押してキーボードが出たとき、画面が勝手にずれるのを抑え、上のボタンを画面の上部に保つ。
// iPhone は、入力欄を押すと OS が画面(見えている範囲)を勝手に動かす。イベントを待つと追いつかないので、
//   ① 入力欄にいる間と、キーボードを閉じたあとしばらくは、毎フレーム「見えている範囲(visualViewport)」を読み直して追う
//   ② 見えている範囲の上端のずれ(--vvt)は、スマホ幅では、キーボードの判定に関係なく常に css へ渡す(画面固定のボタンが、いつも上部に出る)
//   ③ キーボードが出ている間(<html class="kb-on">)は、ページ自体のスクロールを止め、動いていたら先頭に戻す
// 見た目は css/fx.css の「kb-on」。実機で確かめるときは、アドレスの最後に ?kbdebug=1 を付けると、数値が画面に出る
const KB_VER=4;
function initKeyboard(){
 if(typeof document==='undefined'||!document.documentElement)return;
 let on=false;   // キーボード中(スマホ幅で、チャット・ダイスの入力欄にいる間)
 // ---- 指のドラッグで、部屋ごと動かない ----
 // 動かせるのは、スクロールできる要素(チャットログ・ツールの欄など)の中だけ。それ以外(上のバー・入力欄まわり・ログの端でさらに引っぱる)は、ページが動いてしまうので、受け付けない。
 // 対象: スマホ幅で、チャット・ダイスの部屋の中、またはキーボード中。横の動き・2本指(拡大)には触らない
 let tx=0,ty=0;
 const scrollable=el=>{const cs=window.getComputedStyle?window.getComputedStyle(el):null,oy=cs?cs.overflowY:'';return (oy==='auto'||oy==='scroll')&&el.scrollHeight>el.clientHeight+1};
 const inRoom=el=>!!(el&&el.closest&&el.closest('#chat-layout,#dice-layout'));
 document.addEventListener('touchstart',e=>{const t=e.touches&&e.touches[0];if(t){tx=t.clientX;ty=t.clientY}},{passive:true});
 document.addEventListener('touchmove',e=>{
  if(window.innerWidth>760||!e.touches||e.touches.length!==1||!(on||inRoom(e.target)))return;
  const t=e.touches[0],dx=t.clientX-tx,dy=t.clientY-ty;if(Math.abs(dx)>Math.abs(dy))return;
  let el=e.target;while(el&&el!==document.body&&el!==document.documentElement&&!scrollable(el))el=el.parentElement;
  if(!el||el===document.body||el===document.documentElement){e.preventDefault();return}   // スクロールできる所が無い=ページを動かそうとしている
  if((dy>0&&el.scrollTop<=0)||(dy<0&&el.scrollTop+el.clientHeight>=el.scrollHeight-1))e.preventDefault()   // 端でさらに引っぱると、ページが動くので止める
 },{passive:false});
 const vv=window.visualViewport;if(!vv)return;
 const root=document.documentElement,raf=typeof requestAnimationFrame==='function'?requestAnimationFrame:null;let lastT=null,lastH=null,rafId=0,idleUntil=0;
 const logs=()=>['clog','dlog'].map(i=>document.getElementById(i)).filter(Boolean);
 const typing=()=>{const a=document.activeElement;return !!a&&(a.id==='cinp'||a.id==='dinp')};
 const lastCH=new Map();   // ログごとの、前に見た高さ
 // ログの高さが変わったとき(キーボードで縮む・閉じて戻る)だけ、下の端に見えていた発言が、そのまま下の端に残るよう、スクロール位置をずらす。
 // (前の版は、毎フレーム「末尾の近くなら末尾へ戻す」としていたため、下の端から上へスクロールしようとしても引き戻され、スクロールできなかった)
 const anchor=()=>logs().forEach(l=>{const ch=l.clientHeight,p=lastCH.get(l);lastCH.set(l,ch);if(!p||!ch||p===ch)return;l.scrollTop=Math.max(0,l.scrollTop+(p-ch))});
 const nowMs=()=>(typeof performance!=='undefined'&&performance.now)?performance.now():Date.now();
 const dbg=/[?&]kbdebug\b/.test((window.location&&window.location.search)||'');let dbgEl=null;
 const showDbg=()=>{if(!dbg||!document.body||!document.createElement)return;
  if(!dbgEl){dbgEl=document.createElement('div');dbgEl.style.cssText='position:fixed;left:4px;top:60px;z-index:9999;font:11px/1.4 ui-monospace,monospace;background:rgba(0,0,0,.8);color:#7f7;padding:4px 6px;pointer-events:none;white-space:pre;translate:0 var(--vvt,0px)';document.body.append(dbgEl)}
  dbgEl.textContent='kb v'+KB_VER+' '+(on?'ON':'off')+'\nvv h='+Math.round(vv.height)+' top='+Math.round(vv.offsetTop)+'\ninner h='+Math.round(window.innerHeight)+' w='+Math.round(window.innerWidth)+'\nscrollY='+Math.round(window.scrollY||0)+' typing='+typing()};
 const apply=()=>{
  const mobile=window.innerWidth<=760,top=mobile?Math.round(vv.offsetTop):0;
  if(top!==lastT){lastT=top;root.style.setProperty('--vvt',top+'px')}   // ②
  const want=mobile&&typing();   // スマホ幅で、チャット・ダイスの入力欄にいる間。キーボードが出たかを高さで判定すると、iPhoneで外れて、ルーム名の行などが動かなかった(ユーザー報告)ため、判定しない。キーボードが無ければ、見える高さ=ふだんの高さなので、害はない
  if(want){const h=Math.round(vv.height);if(h!==lastH){lastH=h;root.style.setProperty('--vvh',h+'px')}}
  if(want!==on){on=want;root.classList.toggle('kb-on',want)}
  if(on&&window.scrollY>0)window.scrollTo(0,0);   // ③ ページ自体が動いていたら戻す
  anchor();   // 押す前に見ていた位置を保つ
  showDbg()};
 const loop=()=>{rafId=0;apply();if(typing()||on||nowMs()<idleUntil)rafId=raf(loop)};   // ① 毎フレーム
 const kick=(ms)=>{idleUntil=Math.max(idleUntil,nowMs()+(ms||800));if(raf&&!rafId)rafId=raf(loop)};
 const go=()=>{apply();kick()};
 vv.addEventListener('resize',go);vv.addEventListener('scroll',go);
 document.addEventListener('focusin',go);
 document.addEventListener('focusout',()=>{setTimeout(apply,60);kick(1000)});   // 閉じるアニメーションの間も追う
 window.addEventListener&&window.addEventListener('resize',go);apply()}

return {tweenNum,isTouch,autoGrow,ROLL_MS,KB_VER,initKeyboard};})();
M['help']=(function(){
// コマンド解説・入力サポートのデータ。ここを編集すると、ダイスツールとチャットの一覧が同時に変わります。
// 接頭辞コマンド: 「使う」で入力欄に cmd がセットされ、カーソルがその直後に置かれる
const PREFIX_CMDS=[
 {cmd:'6dd',desc:'6版の成功判定。続けて技能値(例: 6dd60)'},
 {cmd:'7dd',desc:'7版の成功判定。続けて技能値(例: 7dd60)'},
 {cmd:'dd',desc:'登録キャラの技能名で判定。続けて技能名(例: dd目星)'},
 {cmd:'cc',desc:'チンチロ。続けて回数も打てる(例: cc3)'},
 {cmd:'使用 ',desc:'使用キャラの切り替え。続けて名前か番号'},
 {cmd:'武器 ',desc:'キャラシの武器。続けて「一覧」か番号・名前(持ち物・呪文も同じ)'}];
// 記号をまたぐコマンド: 数値2つ + 「振る」でコマンド文字列を組み立てて実行する
const FORMS=[
 {title:'能力値対抗(6版)',left:'自分',leftPh:'12',mid:'v',right:'相手',rightPh:'10',lmax:3,rmax:3,build:(x,y)=>x+'v'+y},
 {title:'汎用ダイス',left:'個数',leftPh:'2',mid:'d',right:'面数',rightPh:'6',lmax:3,rmax:4,build:(x,y)=>x+'d'+y}];
const HELP_DOCS=[
 {title:"ダイス",items:[["1d100 / 2d6 / 3d6+2","汎用ダイス。1d100は決定的成功・致命的失敗を表示"],["1d3+db / 1d6+1d5","補正つきのロール。db は使用中のキャラのダメージボーナス"],["cc / cc3","チンチロ。数字は回数(最大20)"]]},
 {title:"判定",items:[["dd60 / 6dd60","6版の成功判定(技能値60)"],["7dd60","7版の成功判定(クリティカル〜ファンブル表示)"],["dd目星 / dd目星+10","登録キャラの技能で判定。補正も可"],["12v10","能力値対抗(6版)。成功値=50+(自分-相手)×5"]]},
 {title:"キャラ",items:[["登録 (駒JSONを貼る)","ココフォリアの駒出力またはチャットパレットを登録。全技能を出力すること(技能40件未満は弾かれる。技能が少ないキャラは「キャラシ作成・管理」で登録)"],["履歴","登録済みキャラの一覧"],["使用 名前","使用キャラの切り替え(番号も可)"],["確認","キャラのURLを表示"]]},
 {title:"武器・持ち物・呪文",items:[["武器 一覧","キャラシの武器の、番号つきの一覧"],["武器 1 / 武器 ヴァンダル","番号か名前で、成功率・ダメージ・射程・備考などを表示"],["持ち物 一覧 / 持ち物 1","キャラシの持ち物(単価・個数・価格・備考)"],["武器使用 1 / 武器使用 ヴァンダル","武器の成功判定。成功率の欄の数字(例: 35)で1D100。欄が空なら、技能の欄の技能の値で振る"],["呪文使用 1","呪文の成功判定。備考に書いた成功率(「成功率 60」「1d100<60」「60%」)を読んで振る"],["呪文 一覧 / 呪文 1","魔導書・呪文・アーティファクト(種別・備考)"]]},
 {title:"ステータス",items:[["ステータス","HP・MP・SANと能力値を表示"],["san-1d3 / hp+2 / mp=5","増減・設定。ダイスも可"]]},
 {title:"行動順",items:[["開始 A B 自分","DEX順の行動順を作る(名前は登録キャラ)"],["終了","次の手番へ"],["A 追加 / ボス追加 名前 DEX / 除外 名前","途中参加・NPC・除外"],["戦闘終了","行動順を消す"]]},
 {title:"その他",items:[["発狂表","一時的狂気・不定の狂気の症状表"],["make","6版キャラのランダム作成"]]}
];
const el=(t,c,x)=>{const e=document.createElement(t);if(c)e.className=c;if(x!=null)e.textContent=x;return e};
// act.use(cmd): 入力欄にセット / act.run(cmd): そのまま実行(ダイス画面なら実行、チャットなら投稿)
function renderHelp(box,act){act=act||{};box.textContent='';
 box.append(el('h4',null,'入力サポート'),el('p','hnote','「使う」を押すと入力欄に型がセットされます。続けて数字などを打つだけで送信できます。'));
 PREFIX_CMDS.forEach(p=>{const r=el('div','hrow'),t=el('div','htxt');t.append(el('code',null,p.cmd.trim()),el('span','hd',p.desc));
  const b=el('button','ghost','使う');b.type='button';b.addEventListener('click',()=>{if(act.use)act.use(p.cmd)});r.append(t,b);box.append(r)});
 box.append(el('h4',null,'数値を入れて実行'));
 FORMS.forEach(f=>{const w=el('div','mfw'),row=el('div','mf'),msg=el('div','hd err');w.append(el('div','hd',f.title));
  const fld=(lab,ph,mx)=>{row.append(el('span',null,lab));const i=el('input');i.type='text';i.inputMode='numeric';i.maxLength=mx;i.placeholder=ph;i.setAttribute('aria-label',lab);row.append(i);return i};
  const a=fld(f.left,f.leftPh,f.lmax);row.append(el('span','sep',f.mid));const b=fld(f.right,f.rightPh,f.rmax);
  const go=el('button','btn sm','振る');go.type='button';
  const fire=()=>{const x=a.value.trim(),y=b.value.trim();if(!/^\d{1,4}$/.test(x)||!/^\d{1,4}$/.test(y)){msg.textContent='数字を2つ入れてください';return}msg.textContent='';if(act.run)act.run(f.build(x,y))};
  go.addEventListener('click',fire);[a,b].forEach(i=>i.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();fire()}}));
  row.append(go);w.append(row,msg);box.append(w)});
 HELP_DOCS.forEach(s=>{const h=el('h4',null,s.title),dl=el('dl');s.items.forEach(([c,d])=>{dl.append(el('dt',null,c),el('dd',null,d))});box.append(h,dl)})}

return {PREFIX_CMDS,FORMS,HELP_DOCS,renderHelp};})();
M['dice-core']=(function(){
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




return {handle,S,cur,save,statMax,statCur};})();
M['san-meter']=(function(){
// サイト内SAN値メーターと「画面侵食」演出。状態は localStorage('coc_san') に保存。
const KEY='coc_san';
const $=i=>document.getElementById(i);
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
const st={cur:65,max:65,fx:!reduced};
try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(r&&typeof r==='object'){const m=+r.max>0?+r.max:65;st.max=m;st.cur=Math.max(0,Math.min(m,Number.isFinite(+r.cur)?+r.cur:m));if(typeof r.fx==='boolean')st.fx=r.fx}}catch(e){}
const persist=()=>{try{localStorage.setItem(KEY,JSON.stringify(st))}catch(e){}};
const d=k=>1+Math.floor(Math.random()*k);
// 段階: 0=通常 / 1=SAN40-59 / 2=SAN20-39 / 3=SAN1-19 / 4=SAN0
const stage=()=>st.cur<=0?4:st.cur<=19?3:st.cur<=39?2:st.cur<=59?1:0;
const getSan=()=>st.cur;
const getFx=()=>st.fx;
const rollLoss=k=>d(k);
let deadT=[],gTimer=null;

function apply(){repair();const b=document.body.classList;[1,2,3,4].forEach(i=>b.remove('san-'+i));const s=stage();if(s)b.add('san-'+s);b.toggle('fx-off',!st.fx);
 document.body.style.setProperty('--red',Math.max(0,Math.min(1,(30-st.cur)/30)).toFixed(3));   // 赤い縁・彩度低下の強さ(SAN30で0 → SAN0で1)
 document.body.style.setProperty('--dark',Math.max(0,Math.min(1,(45-st.cur)/45)).toFixed(3));   // 四隅の暗さ(SAN45で0 → SAN0で1)
 $('sanCur').textContent=st.cur;$('sanMax').textContent=st.max;$('sanRescue').hidden=st.cur>0||st.fx;   // 画面荒れON中は演出側のボタン/メーターのメニューがあるので出さない。OFFのとき(演出なし)だけ、SAN0で出す
 
 document.querySelectorAll('[data-san-fx]').forEach(c=>{c.checked=st.fx});
 document.querySelectorAll('[data-san-state]').forEach(p=>{p.textContent='現在 SAN '+st.cur+' / '+st.max});
 document.dispatchEvent(new CustomEvent('san:change'))}
function flash(n){const f=$('sanFlash');f.textContent='−'+n;f.classList.remove('go');void f.offsetWidth;f.classList.add('go')}
// SAN 0 の演出: ノイズが画面全体に広がる → 固まる → 急に落ちて真っ暗 → 文字が荒れながら現れる
const DEAD_TEXT='探索者は深淵に呑まれた';
const GL=['▓','▒','░','█','◆','■','●','縺','繧','繝','蜷','蛹','荳','蠎','譁','螟','譛','蜉'];
const rg=()=>GL[Math.floor(Math.random()*GL.length)];
const rr=(a,b)=>a+Math.random()*(b-a);
const SPREAD=3600,FREEZE=3800,CRASH=4700,P2=5600,END=P2+7000;   // ms
function hideDead(){deadT.forEach(clearTimeout);deadT=[];const e=$('dead');e.hidden=true;e.className='';$('deadT').classList.remove('gx');$('deadBars').textContent='';document.body.classList.remove('dead-play')}
// ノイズがじわじわ激しくなり、最後に画面を覆い尽くす(本物の砂嵐: 低解像度の乱数画像を毎フレーム描き直して拡大表示)
//  p(激化の度合い)= (経過/SPREAD)^2.2 …最初はゆっくり、後半ほど一気に。
//  粒の数(cover)・明るさ(amp)・色つきの粒(col)・走査線とロール(--p)がすべて p に連動し、p≥0.8 で隙間なく覆う
const NW=480,NH=270,FRAME=50;
const intensity=t=>Math.min(1,Math.pow(Math.max(0,t)/SPREAD,2.2));
function staticLoop(){const cv=$('deadNoise'),e=$('dead');cv.width=NW;cv.height=NH;const ctx=cv.getContext('2d');if(!ctx)return;const img=ctx.createImageData(NW,NH),d=img.data;let t=0;
 (function frame(){const p=intensity(t),cover=Math.min(1,p*1.25),amp=.35+.65*p,col=Math.max(0,(p-.45)/.55),a0=Math.round(110+145*p);
  for(let i=0,o=0;i<NW*NH;i++,o+=4){
   if(Math.random()<cover){const v=Math.round(40+Math.random()*215*amp);
    if(Math.random()<col*.45){d[o]=Math.random()*255;d[o+1]=Math.random()*255;d[o+2]=Math.random()*255}else{d[o]=d[o+1]=d[o+2]=v}
    d[o+3]=cover>=1?255:a0}
   else d[o+3]=0}
  ctx.putImageData(img,0,0);e.style.setProperty('--p',p.toFixed(3));
  t+=FRAME;if(t<=FREEZE)deadT.push(setTimeout(frame,FRAME))})()}   // FREEZE で止まる = 最後の砂嵐のまま固まる
// 画面の横帯を数本、一瞬だけ不規則にずらす
function tear(n){const box=$('deadBars');box.textContent='';
 for(let i=0;i<n;i++){const d=document.createElement('div');d.className='bar';d.style.setProperty('top',rr(0,96).toFixed(1)+'%');d.style.setProperty('height',rr(1,9).toFixed(1)+'%');d.style.setProperty('transform','translateX('+rr(-35,35).toFixed(1)+'vw)');box.append(d)}
 deadT.push(setTimeout(()=>{box.textContent=''},rr(70,130)))}
// 文字化けのまま1文字ずつ、不規則なタイミングで正体を現す。赤い「呑まれた」は一度現れたあと、2回ぶれる
function decode(sp){const lock=sp.map((_,i)=>600+i*120+Math.random()*280),last=Math.max(...lock)+500;let T=0;
 (function step(){sp.forEach((s,i)=>{const L=lock[i],red=i>=7,bad=T<L||(red&&((T>=L&&T<L+80)||(T>=L+220&&T<L+290)));s.textContent=bad?rg():DEAD_TEXT[i]});
  T+=60;if(T<=last)deadT.push(setTimeout(step,60))})()}
// 文字と画面が一瞬ガタッとずれる
function jolt(){const t=$('deadT');t.classList.add('gx');t.style.setProperty('--dx',rr(-14,14).toFixed(1)+'px');tear(Math.floor(rr(2,5)));deadT.push(setTimeout(()=>t.classList.remove('gx'),rr(80,150)))}
function showDead(){if(!st.fx)return;hideDead();const e=$('dead'),t=$('deadT'),at=(ms,f)=>deadT.push(setTimeout(f,ms));
 t.textContent='';const sp=[...DEAD_TEXT].map((ch,i)=>{const s=document.createElement('span');s.textContent=rg();s.dataset.i=String(i);if(i>=7)s.className='r';t.append(s);return s});
 document.body.classList.add('dead-play');e.hidden=false;e.style.setProperty('--p','0');
 staticLoop();
 [300,700,1050,1350,1650,1900,2150,2400,2600,2800,3000,3200,3400].forEach((ms,i)=>{at(ms,()=>burst(i%2?'warp':'chroma'));at(ms+60,()=>tear(1+Math.floor(intensity(ms)*5)))});   // 激しくなるほど背後のページも崩れ、横帯が増える
 at(FREEZE,()=>e.classList.add('frz'));                 // 固まる
 at(CRASH,()=>e.classList.add('crash'));                // 急に真っ暗(落ちる)
 at(P2,()=>{e.classList.add('p2');decode(sp);tear(5);at(140,()=>tear(4));at(310,()=>tear(5))});
 let j=P2+1500;(function sched(){j+=rr(450,1300);if(j<END-1200){at(j,jolt);sched()}})();
 at(END,()=>{e.classList.add('off');at(380,hideDead)})}
function sanLoss(n){n=Math.min(Math.max(0,n|0),st.cur);if(!n)return 0;const prev=st.cur;st.cur-=n;persist();apply();flash(n);if(prev>0&&st.cur===0)showDead();return n}
function resetSan(){st.cur=st.max;persist();hideDead();apply()}
// 自分の記録の部屋のコマンド用: SANを直接書き換える。0になればSAN0演出、減ればノイズの閃き、0から上げれば演出を止める。実際の値を返す
function editSan(n){const prev=st.cur;st.cur=Math.max(0,Math.min(st.max,n|0));persist();apply();if(st.cur>0)hideDead();else if(prev>0)showDead();if(st.cur<prev)flash(prev-st.cur);return st.cur}
function setSan(n){st.cur=Math.max(0,Math.min(st.max,n|0));persist();hideDead();apply()}   // 分岐点に戻るとき、その地点に合うSAN値にする
// ダイスの結果文字列にファンブルが含まれていたらSANを1D3減らす
function checkFumble(cmd,res){if(typeof res!=='string'||/^\s*(help|発狂表)\s*$/i.test(cmd))return 0;return /致命的失敗|ファンブル/.test(res)?sanLoss(d(3)):0}

// 操作パネル(右下メーターのポップアップと「設定」の両方に同じものを置く)
function mountControls(el){const w=document.createElement('div');w.className='san-ctl';
 w.innerHTML='<h3>SAN値・演出</h3><p class="muted small" data-san-state></p><p class="warn small">※点滅・ノイズ・色ずれを含みます。光の刺激で気分が悪くなる方は、エフェクトをOFFにしてください。</p><div class="ctl"><button class="ghost" type="button" data-san-act="reset">SAN値全回復(リセット)</button><label class="chk"><input type="checkbox" data-san-fx> 画面荒れエフェクト</label><button class="ghost" type="button" data-san-act="intro">導入演出をもう一度見る</button></div>';el.append(w);apply()}
function pop(o){$('sanPop').hidden=!o;$('sanMeter').setAttribute('aria-expanded',String(o))}

// --- 画面荒れ(SAN40以下で文字・枠が一瞬グリッチ) ---
const GARB='▓▒░█#@%&§¶ｱｲｳｴｵ縺繧ｼ';
const garble=t=>[...t].map(c=>/\s/.test(c)||Math.random()>.55?c:GARB[Math.floor(Math.random()*GARB.length)]).join('');
const pick=sel=>{const a=[...document.querySelectorAll('.view:not([hidden]) :is('+sel+')')];return a.length?a[Math.floor(Math.random()*a.length)]:null};
const hit=new WeakSet();
// 文字化け中の文字は保存してある元の文字から必ず戻す(同じ要素に重ねて当たっても、化けた文字を「元」と取り違えない)
function repair(){document.querySelectorAll('[data-gl0]').forEach(e=>{e.textContent=e.dataset.gl0;delete e.dataset.gl0;e.classList.remove('gl-hit');hit.delete(e)})}
function hitText(){const els=[...document.querySelectorAll('.view:not([hidden]) :is(h1,h2,h3,h4,.sub,.lead,.card p,.scn p,.sb-item span)')].filter(e=>!e.id&&!e.children.length&&e.textContent.trim().length>1&&!hit.has(e)&&e.dataset.gl0===undefined);
 if(!els.length)return;const e=els[Math.floor(Math.random()*els.length)],o=e.textContent;hit.add(e);e.dataset.gl0=o;e.textContent=garble(o);e.classList.add('gl-hit');
 setTimeout(()=>{if(e.dataset.gl0!==undefined){e.textContent=e.dataset.gl0;delete e.dataset.gl0}e.classList.remove('gl-hit');hit.delete(e)},110+Math.random()*140)}
function hitBox(){const e=pick('.card,.panel,.cat,.san-card,.scn article,.msg');if(!e)return;e.classList.add('gl-box');setTimeout(()=>e.classList.remove('gl-box'),160)}
// 色ずれ(chroma)・波打つ歪み(warp)を一瞬だけ画面全体にかける
function burst(kind){const mn=document.querySelector('main');if(!mn)return;const c='fx-'+kind;mn.classList.add(c);let n=0;
 const t=setInterval(()=>{if(kind==='warp'){const T=$('warpT');if(T){T.setAttribute('seed',String(1+Math.floor(Math.random()*90)));T.setAttribute('baseFrequency',(0.002+Math.random()*0.006).toFixed(4)+' '+(0.02+Math.random()*0.05).toFixed(4))}}
  if(++n>=5){clearInterval(t);mn.classList.remove(c)}},70)}
function tick(){repair();const s=stage();let wait=4000+Math.random()*4000;
 if(st.fx&&!document.hidden&&s>=1){
  if(s===1){if(Math.random()<.25)burst('chroma');wait=6000+Math.random()*6000}
  else if(s===2){for(let i=0;i<2;i++)hitText();if(Math.random()<.45)hitBox();if(Math.random()<.5)burst('chroma');wait=1800+Math.random()*2400}
  else{for(let i=0;i<3;i++)hitText();if(Math.random()<.8)hitBox();burst(Math.random()<.7?'warp':'chroma');wait=900+Math.random()*1500}}
 gTimer=setTimeout(tick,wait)}

function init(){mountControls($('sanPop'));
 $('sanMeter').addEventListener('click',e=>{e.stopPropagation();pop($('sanPop').hidden)});
 document.addEventListener('click',e=>{if(!$('sanPop').hidden&&!e.target.closest('#sanPop'))pop(false);
  const b=e.target.closest('[data-san-act]');if(!b)return;
  if(b.dataset.sanAct==='reset')resetSan();
  if(b.dataset.sanAct==='intro'){pop(false);document.dispatchEvent(new CustomEvent('intro:play'))}});
 document.addEventListener('change',e=>{if(e.target.matches&&e.target.matches('[data-san-fx]')){st.fx=!!e.target.checked;persist();apply();if(!st.fx){hideDead()}}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'){pop(false);if(!$('dead').hidden)hideDead()}});
 $('sanRescue').addEventListener('click',resetSan);$('deadReset').addEventListener('click',resetSan);
 apply();tick()}

return {getSan,getFx,rollLoss,sanLoss,resetSan,editSan,setSan,checkFumble,mountControls,burst,init};})();
M['net']=(function(){
// 端末をまたぐチャットの共有(Firebase Realtime Database)。
// js/firebase-config.js に接続設定が入っているときだけ動く。空なら何もしない(今までどおり、この端末の中だけ)。
// 物語の部屋(ABYSS / SYSTEM / 自分の記録の部屋)は共有しない(chat.js 側で呼ばない)。
const CFG=()=>window.COC_FIREBASE||{};
const configured=()=>{const c=CFG();return !!(c.apiKey&&c.databaseURL)};
const SDK='https://www.gstatic.com/firebasejs/10.12.5/';   // 公式SDK(compat版。固定バージョン)
let app=null,loading=null;
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('load '+src));(document.head||document.documentElement).append(s)})}
function sdk(){if(window.firebase&&window.firebase.database)return Promise.resolve();
 return loading||(loading=loadScript(SDK+'firebase-app-compat.js').then(()=>loadScript(SDK+'firebase-database-compat.js')))}
// 共有の入口(アプリ本体とデータベース)。チャットとアカウントの両方が使う
async function firebaseApp(){await sdk();if(!app)app=window.firebase.initializeApp(CFG());return app}
async function db(){const a=await firebaseApp();return window.firebase.database(a)}
const database=db;

// 部屋の識別子: 「ルーム名+パスワード」のSHA-256。サーバーには名前もパスワードも送らない(同じ組み合わせの人だけが、同じ部屋にたどり着く)
async function roomId(name,pass){const s='coc-room\u0000'+String(name).normalize('NFKC').trim()+'\u0000'+String(pass);
 try{const c=window.crypto&&window.crypto.subtle;if(c){const b=new Uint8Array(await c.digest('SHA-256',new TextEncoder().encode(s)));return[...b].map(x=>x.toString(16).padStart(2,'0')).join('')}}catch(e){}
 let h1=5381,h2=52711;for(const ch of s){h1=((h1<<5)+h1+ch.charCodeAt(0))>>>0;h2=((h2<<5)^h2^ch.charCodeAt(0))>>>0}
 return 'x'+h1.toString(36)+h2.toString(36)+s.length.toString(36)}

// 部屋につないで、届いたメッセージ(直近200件+これから)を onMsg に渡す。onState: 'connecting' | 'ok' | 'err'。戻り値=切断する関数
function connect(id,onMsg,onState){let off=false,ref=null,conn=null,everOk=false;
 const t=setTimeout(()=>{if(!everOk&&!off)onState('err')},10000);   // 10秒つながらなければ「共有できません」
 (async()=>{try{const d=await db();if(off)return;
  conn=d.ref('.info/connected');conn.on('value',s=>{if(s.val()){everOk=true;clearTimeout(t);onState('ok')}else if(everOk)onState('connecting')});
  ref=d.ref('rooms/'+id).limitToLast(200);
  const h=s=>{const v=s.val();if(v&&typeof v==='object')onMsg({...v,i:s.key})};
  ref.on('child_added',h,()=>onState('err'));ref.on('child_changed',h)
 }catch(e){if(!off){clearTimeout(t);onState('err')}}})();
 return()=>{off=true;clearTimeout(t);try{ref&&ref.off('child_added');ref&&ref.off('child_changed');conn&&conn.off('value')}catch(e){}}}

// 1件送る。m.i(メッセージID)をそのままキーにするので、自分の送信が戻ってきても重複しない。時刻はサーバー時刻
function send(id,m){return db().then(d=>{const v={n:String(m.n||'').slice(0,60),t:String(m.t||'').slice(0,500),ts:window.firebase.database.ServerValue.TIMESTAMP};
 if(m.u)v.u=String(m.u).slice(0,60);if(m.a)v.a=String(m.a).slice(0,40);if(m.p)v.p=String(m.p).slice(0,40);if(m.r)v.r=String(m.r).slice(0,2000);return d.ref('rooms/'+id+'/'+m.i).set(v)})}

return {configured,SDK,loadScript,firebaseApp,database,roomId,connect,send};})();
M['auth']=(function(){
// アカウント(Firebase Authentication)。js/firebase-config.js が空なら何もしない(設定画面のアカウント欄も出ない)。
// ログイン方法: メールアドレス+パスワード / Google。ユーザー名は重複不可(names/<名前> に持ち主のuidを書いて予約する)。
// ログイン中のユーザー名は localStorage の coc_account = {"uid","name","email"} に写し、abyss.js の accountName() がそこから読む
// (自分の記録の名前・自分の記録の部屋のルーム名)。ログアウトすると「名無し」に戻る。
const {configured,firebaseApp,database,loadScript,SDK}=M['net'];
const $=i=>document.getElementById(i);
const RESERVED=['SYSTEM','ABYSS','ADMIN','ADMINISTRATOR','観測者','名無し','管理者'];   // 物語の部屋名・既定名と紛らわしいものは使えない
const normName=s=>String(s||'').normalize('NFKC').trim();
const validName=n=>n.length>=1&&n.length<=20&&!/[\u0000-\u001f\u007f]/.test(n);
const nameKey=n=>encodeURIComponent(normName(n).toLowerCase()).replace(/\./g,'%2E');   // 大文字小文字・全角半角のちがいは同じ名前として扱う
const E=m=>new Error(m);
const MSG={
 'auth/email-already-in-use':'このメールアドレスは、すでに登録されています',
 'auth/invalid-email':'メールアドレスの形が正しくありません',
 'auth/weak-password':'パスワードは6文字以上にしてください',
 'auth/missing-password':'パスワードを入力してください',
 'auth/user-not-found':'メールアドレスかパスワードが違います','auth/wrong-password':'メールアドレスかパスワードが違います','auth/invalid-credential':'メールアドレスかパスワードが違います',
 'auth/too-many-requests':'試行回数が多すぎます。しばらく待ってから、もう一度試してください',
 'auth/popup-closed-by-user':'ログインがキャンセルされました','auth/cancelled-popup-request':'ログインがキャンセルされました',
 'auth/popup-blocked':'ポップアップがブロックされました。許可してから、もう一度試してください',
 'auth/network-request-failed':'通信できません。ネットワークを確認してください',
 'auth/unauthorized-domain':'このサイトのドメインが、Firebaseの「承認済みドメイン」に入っていません',
 'auth/operation-not-allowed':'このログイン方法が、Firebaseで有効になっていません'};
const mapErr=e=>(e&&e.code&&MSG[e.code])||(e&&e.message&&!e.code?e.message:'失敗しました'+(e&&e.code?'('+e.code+')':''));
// ---- 以前ログインしたアカウント(この端末の中だけ。名前・メール・uid・Googleかどうか・最後に使った時刻。パスワードや認証の情報は覚えない) ----
// 押したときの動き: Googleのアカウントは、そのメールをヒントにGoogleのログイン画面を開く / メール+パスワードのアカウントは、メール欄に入れてパスワードの入力を待つ。
// (Firebaseの仕組み上、パスワードなしで切り替えることはできない。通信も増えない)
const AK='coc_accounts',AMAX=5;
function pastRead(){try{const r=JSON.parse(localStorage.getItem(AK)||'[]');if(!Array.isArray(r))return[];
 return r.filter(x=>x&&typeof x.uid==='string'&&x.uid&&x.uid.length<=40&&typeof x.name==='string'&&typeof x.email==='string').map(x=>({uid:x.uid,name:x.name.slice(0,20),email:x.email.slice(0,100),g:x.g===true,t:+x.t||0})).sort((a,b)=>b.t-a.t).slice(0,AMAX)}catch(e){return[]}}
const pastWrite=a=>{try{localStorage.setItem(AK,JSON.stringify(a))}catch(e){}};
function remember(u,n){if(!u||!u.uid||!n)return;const g=!!(u.providerData&&u.providerData.some(p=>p&&p.providerId==='google.com'));
 pastWrite([{uid:u.uid,name:String(n).slice(0,20),email:String(u.email||'').slice(0,100),g,t:Date.now()},...pastRead().filter(x=>x.uid!==u.uid)].slice(0,AMAX))}
const forget=uid=>{pastWrite(pastRead().filter(x=>x.uid!==uid));render()};
let fu=null,name=null,mode='in',busy=false;
const writeLocal=a=>{try{localStorage.setItem('coc_account',JSON.stringify(a||null))}catch(e){}};
const syncName=()=>{$('acctNewName').value=name||''};
const mkb=(cls,txt)=>{const e=document.createElement('button');e.type='button';e.className=cls;if(txt!=null)e.textContent=txt;return e};
const say=(m,ok)=>{const e=$('acctMsg');e.textContent=m||'';e.dataset.ok=ok?'1':''};
async function authObj(){const app=await firebaseApp();if(!window.firebase.auth)await loadScript(SDK+'firebase-auth-compat.js');return window.firebase.auth(app)}

function setMode(m){mode=m;$('acctNameRow').hidden=m!=='up';$('acctGo').textContent=m==='up'?'登録する':'ログイン';
 $('acctPass').autocomplete=m==='up'?'new-password':'current-password';$('acctTabIn').setAttribute('aria-pressed',m==='in'?'true':'false');$('acctTabUp').setAttribute('aria-pressed',m==='up'?'true':'false');say('')}
function render(){const needName=!!fu&&!name;
 $('acctOut').hidden=!!fu;$('acctIn').hidden=!fu;
 $('acctStatus').textContent=fu?(needName?'ログイン中です。ユーザー名を決めてください':'ログイン中: '+name):'未ログイン(名無しとして遊べます)';
 $('acctEmail').textContent=fu?(fu.email||'(Googleアカウント)'):'';
 $('acctRenameGo').textContent=needName?'決定':'変更';   // ※入力欄(acctNewName)は、ここでは触らない(入力中の名前が消えるため)。名前が決まったときだけ syncName() で入れる
 ['acctGo','acctGoogle','acctRenameGo','acctLogout','acctReset'].forEach(id=>{$(id).disabled=busy});renderLists()}
const LK={};   // 中身が変わっていない一覧は作り直さない(押したボタンのフォーカスが消えないように)
function listInto(boxId,listId,items){const box=$(boxId),list=$(listId);box.hidden=!items.length;
 const key=JSON.stringify(items.map(x=>[x.uid,x.name,x.email,x.g]));if(LK[listId]===key)return;LK[listId]=key;list.textContent='';
 items.forEach(x=>{const row=document.createElement('div');row.className='acct-row';
  const pick=mkb('ghost acct-pick');const n=document.createElement('b');n.className='acct-name';n.textContent=x.name;const m=document.createElement('small');m.className='acct-sub';m.textContent=(x.g?'Google':'メール')+(x.email?' / '+x.email:'');pick.append(n,m);
  pick.addEventListener('click',()=>switchTo(x));
  const del=mkb('ghost acct-del','×');del.setAttribute('aria-label','「'+x.name+'」を一覧から消す(この端末から忘れる)');del.title='一覧から消す';del.addEventListener('click',()=>forget(x.uid));
  row.append(pick,del);list.append(row)})}
function renderLists(){const all=pastRead();listInto('acctPastBox','acctPast',fu?[]:all);listInto('acctSwitchBox','acctSwitch',fu?all.filter(x=>x.uid!==fu.uid):[])}
// 一覧のアカウントを押した
function switchTo(x){if(busy)return;
 if(x.g)return task(async()=>{const a=await authObj();const p=new window.firebase.auth.GoogleAuthProvider();if(p.setCustomParameters&&x.email)p.setCustomParameters({login_hint:x.email});await a.signInWithPopup(p)},'ログインしました');   // ログイン中でも、そのまま別のGoogleアカウントに替わる(ポップアップは押した直後に開く必要があるので、先にログアウトしない)
 task(async()=>{if(fu){const a=await authObj();await a.signOut()}setMode('in');$('acctMail').value=x.email;$('acctPass').value='';if(x.email)setTimeout(()=>{try{$('acctPass').focus()}catch(e){}},50)},'「'+x.name+'」のパスワードを入力してください')}
async function readName(uid){const d=await database();return (await d.ref('users/'+uid+'/name').once('value')).val()}

// ユーザー名を予約する(自分のものか、まだ誰のものでもない名前だけ)。前の名前は手放す
async function claimName(raw){const n=normName(raw);
 if(!validName(n))throw E('ユーザー名は1〜20文字で入力してください');
 if(RESERVED.includes(n.toUpperCase()))throw E('その名前は使えません');
 const a=await authObj(),u=a.currentUser;if(!u)throw E('ログインしてください');
 const d=await database(),ref=d.ref('names/'+nameKey(n));
 const tx=await ref.transaction(cur=>cur===null||cur===u.uid?u.uid:undefined);
 if(!tx.committed)throw E('そのユーザー名は、すでに使われています');
 const old=await readName(u.uid);await d.ref('users/'+u.uid+'/name').set(n);
 if(old&&nameKey(old)!==nameKey(n))await d.ref('names/'+nameKey(old)).set(null);
 name=n;syncName();remember(u,n);writeLocal({uid:u.uid,name:n,email:u.email||''});render();document.dispatchEvent(new CustomEvent('account:change'));return n}
async function nameFree(raw){const n=normName(raw);if(!validName(n))throw E('ユーザー名は1〜20文字で入力してください');if(RESERVED.includes(n.toUpperCase()))throw E('その名前は使えません');
 const d=await database();if((await d.ref('names/'+nameKey(n)).once('value')).val())throw E('そのユーザー名は、すでに使われています')}

async function task(fn,okMsg){if(busy)return;busy=true;render();say('処理中…');
 try{await fn();say(okMsg||'',true)}catch(e){say(mapErr(e))}finally{busy=false;render()}}

function init(){const box=$('acct');if(!configured()){box.hidden=true;return}
 box.hidden=false;$('acctOut').hidden=true;$('acctIn').hidden=true;$('acctStatus').textContent='ログイン状態を確認中…';
 setMode('in');
 $('acctTabIn').addEventListener('click',()=>setMode('in'));$('acctTabUp').addEventListener('click',()=>setMode('up'));
 $('acctForm').addEventListener('submit',e=>{e.preventDefault&&e.preventDefault();
  const mail=$('acctMail').value.trim(),pass=$('acctPass').value,nm=$('acctName').value;
  if(mode==='up')task(async()=>{await nameFree(nm);const a=await authObj();await a.createUserWithEmailAndPassword(mail,pass);await claimName(nm)},'登録しました');
  else task(async()=>{const a=await authObj();await a.signInWithEmailAndPassword(mail,pass)},'ログインしました');
  $('acctPass').value=''});
 $('acctGoogle').addEventListener('click',()=>task(async()=>{const a=await authObj();await a.signInWithPopup(new window.firebase.auth.GoogleAuthProvider())},'ログインしました'));
 $('acctReset').addEventListener('click',()=>task(async()=>{const mail=$('acctMail').value.trim();if(!mail)throw E('メールアドレスを入力してください');const a=await authObj();await a.sendPasswordResetEmail(mail)},'パスワード再設定のメールを送りました。届かなければ、迷惑メールも確認してください'));
 $('acctRename').addEventListener('submit',e=>{e.preventDefault&&e.preventDefault();const v=$('acctNewName').value;task(()=>claimName(v),'ユーザー名を決めました')});   // 押した時点の入力を先に読む
 $('acctLogout').addEventListener('click',()=>task(async()=>{const a=await authObj();await a.signOut()},'ログアウトしました'));
 (async()=>{try{const a=await authObj();
  a.onAuthStateChanged(async u=>{const prev=fu;fu=u;
   if(!u){name=null;syncName();writeLocal(null);render();document.dispatchEvent(new CustomEvent('account:change'));return}
   if(!prev||prev.uid!==u.uid)name=null;
   let nm=null;try{nm=await readName(u.uid)}catch(e){}
   if(fu!==u)return;                       // 読んでいる間に別の状態になっていたら、やめる
   if(nm)name=nm;
   syncName();if(name)remember(u,name);
   writeLocal(name?{uid:u.uid,name,email:u.email||''}:null);render();document.dispatchEvent(new CustomEvent('account:change'))})
 }catch(e){$('acctStatus').textContent='アカウント機能に接続できません(この端末だけで遊べます)'}})()}

return {init};})();
M['profile']=(function(){
// マイページ: 表示名・アイコン・自己紹介。チャットとダイスツールの名前は「表示名(使っているキャラシの名前)」で出す。
// 保存先は localStorage の coc_profile。ログイン中は、アカウント(users/<uid>/profile)にも保存して、別の端末へ引き継ぐ。
// アイコンは「線画+色」か「画像」。画像は96×96に縮めて(数KB)、ログイン中だけ使える。ほかの人に見せるのは「公開」にしたときだけ(profiles/<uid>)。
const {cur}=M['dice-core'];
const {configured,database}=M['net'];
const $=i=>document.getElementById(i);
// 線画のアイコンは絵文字ではなく Lucide。メッセージには「アイコン名:色」の短い文字だけを付ける
const ICONS=['user','ghost','skull','eye','cat','moon','flame','book-open','key-round','flask-conical','feather','anchor'];
const COLORS=['#c9a45c','#6fae9a','#b05a5a','#8fa3d8','#b78fd8','#c8c8c8'];
const K='coc_profile';
const IMG_MAX=24000;   // 画像(データURL)の最大文字数。96px の WebP/JPEG なら、たいてい 3,000〜10,000 字
const IMG_RE=/^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+\/=]+$/;
const cleanImg=s=>typeof s==='string'&&s.length<=IMG_MAX&&IMG_RE.test(s)?s:'';   // 受け取った画像は、これを通ったものだけ画面に出す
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
const profile=()=>({...P});

// 表示名 = マイページで決めた名前 → (無ければ)アカウントのユーザー名 → (無ければ)以前のチャットの表示名 → 名無し
function displayName(){const a=acct();return P.name||(a&&a.name)||legacyNick()||'名無し'}
// 使っているキャラシの名前。選んでいなければ KP
const charLabel=()=>{const c=cur();return c?c.name:'KP'};
const fullName=()=>displayName()+'('+charLabel()+')';
const avatarSpec=()=>P.icon+':'+P.color;
const ownImg=()=>P.img;
// 届いたアイコンの指定は、許可した名前と色だけを通す(それ以外は既定)
function parseAvatar(a){const [i,c]=String(a||'').split(':');return{icon:ICONS.includes(i)?i:'user',color:COLORS.includes(c)?c:COLORS[0]}}
// 「自分のメッセージ」の判定に使う目印。ログイン中はアカウントのuid、そうでなければ端末ごとのランダムな値(表示名が同じ別の人と混ざらない)
function myId(){const a=acct();if(a&&a.uid)return a.uid;try{let d=localStorage.getItem('coc_dev');if(!d){d='d'+Date.now().toString(36)+Math.random().toString(36).slice(2,10);localStorage.setItem('coc_dev',d)}return d}catch(e){return'd0'}}
// ほかの人に画像を見せられるのは、ログイン中で、画像があり、「公開」にしているときだけ。そのときだけ、メッセージに自分のuidを付ける
const publicUid=()=>{const a=acct();return a&&a.uid&&configured()&&((P.pub&&P.img)||(P.bioPub&&P.bio))?a.uid:''};   // 画像か自己紹介を公開しているときだけ、発言に自分のuidを付ける(相手が、画像とプロフィールを読みに行ける)
const canImage=()=>{const a=acct();return !!(a&&a.uid&&configured())};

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
async function compressIcon(file){   // 切り抜きの画面を通さず、中央を正方形に切り抜く(従来の動き)
 checkIconFile(file);
 const bmp=await createImageBitmap(file);
 try{const side=Math.min(bmp.width,bmp.height),sx=Math.floor((bmp.width-side)/2),sy=Math.floor((bmp.height-side)/2);return toIcon(bmp,sx,sy,side)}
 finally{if(bmp.close)bmp.close()}}
// 切り抜きの範囲。zoom=1 は短いほうの辺いっぱい、大きくするほど狭い範囲。(cx,cy) は範囲の中心(元の画像の座標)。画像の外にはみ出さない
function cropRect(bw,bh,zoom,cx,cy){const z=Math.min(4,Math.max(1,+zoom||1)),side=Math.max(1,Math.floor(Math.min(bw,bh)/z));
 const cl=(v,hi)=>Math.min(Math.max(Math.round(v),0),hi);return{sx:cl(cx-side/2,bw-side),sy:cl(cy-side/2,bh-side),side}}

// ---- 画像のアイコンの履歴(新しい順に5つまで。アカウントごとに、この端末の中だけ) ----
const HK='coc_icon_hist',HMAX=5;
const histUid=()=>{const a=acct();return a&&a.uid&&configured()?a.uid:''};
function histList(){const u=histUid();if(!u)return[];try{const o=JSON.parse(localStorage.getItem(HK)||'{}'),l=o&&o[u];return Array.isArray(l)?l.map(cleanImg).filter(Boolean).slice(0,HMAX):[]}catch(e){return[]}}
function histSave(l){const u=histUid();if(!u)return;try{let o=JSON.parse(localStorage.getItem(HK)||'{}');if(!o||typeof o!=='object'||Array.isArray(o))o={};o[u]=l;localStorage.setItem(HK,JSON.stringify(o))}catch(e){}}
function histAdd(img){img=cleanImg(img);if(!img)return;const l=histList();if(l.includes(img))return;histSave([img,...l].slice(0,HMAX))}   // 新しいものを先頭に。あふれた古いものから消える。すでにあるものは動かさない(押している途中で並びが変わらないように)
function histDel(img){histSave(histList().filter(x=>x!==img))}

function setProfile(p){P={...P,...clean(p)};save();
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
const peekAvatar=uid=>AV.has(uid)?AV.get(uid).v:undefined;
async function fetchAvatars(uids){if(!configured())return;
 const now=Date.now();const todo=[...new Set(uids)].filter(u=>{if(typeof u!=='string'||!UID_RE.test(u))return false;const e=AV.get(u);return !e||now-e.t>(e.v?AV_TTL_HIT:AV_TTL_NONE)}).slice(0,20);   // uidの形でないものは読まない(変なパスを読ませない)
 if(!todo.length)return;todo.forEach(u=>AV.set(u,{v:AV.has(u)?AV.get(u).v:'',t:now}));   // 読み込み中の印(二重に読まない。前の画像は読み直しが終わるまで残す)
 try{const d=await database();let any=false;
  await Promise.all(todo.map(async u=>{try{const v=cleanImg((await d.ref('profiles/'+u+'/img').once('value')).val());const old=AV.get(u).v;AV.set(u,{v,t:Date.now()});if(v!==old)any=true}catch(e){}}));
  if(any)document.dispatchEvent(new CustomEvent('avatar:loaded'))}catch(e){}}

// ---- ほかの人のプロフィール(公開されている画像と自己紹介だけ)。名前やアイコンを押したときの表示用 ----
const PVC=new Map();
async function fetchProfile(uid){if(!configured()||typeof uid!=='string'||!UID_RE.test(uid))return null;
 const e=PVC.get(uid);if(e&&Date.now()-e.t<30000)return e.v;
 try{const d=await database();const v=(await d.ref('profiles/'+uid).once('value')).val()||{};
  const r={img:cleanImg(v.img),bio:typeof v.bio==='string'?v.bio.slice(0,200):''};PVC.set(uid,{v:r,t:Date.now()});return r}catch(err){return null}}

// ---- アイコンの部品(チャット・ダイスツール・マイページで共通) ----
const mk=(tag,cls)=>{const e=document.createElement(tag);if(cls)e.className=cls;return e};
// opt: {img: 自分の画像, uid: 相手のuid(公開されている画像を使う), big: 大きいサイズ}
function avatarNode(spec,opt={}){const {icon,color}=parseAvatar(spec);const s=mk('span','av'+(opt.big?' av-lg':'')+(opt.cls?' '+opt.cls:''));s.style.color=color;
 const img=cleanImg(opt.img)||(opt.uid&&UID_RE.test(opt.uid)?peekAvatar(opt.uid):'');
 if(img){const i=mk('img','av-img');i.src=img;i.alt='';i.setAttribute('loading','lazy');s.append(i);s.dataset.img='1'}
 else{const i=mk('i');i.setAttribute('data-lucide',icon);s.append(i)}
 return s}
const avatarEl=avatarNode;
const redraw=()=>{if(window.lucide&&window.lucide.createIcons)window.lucide.createIcons()};

// ---- プロフィールの表示(チャットの名前・アイコンを押したとき) ----
let pvTok=0;
const pvClose=()=>{pvTok++;$('pvModal').hidden=true};
function showProfile(o){o=o||{};const tok=++pvTok,mine=!!o.mine,uid=mine?'':o.uid;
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
function init(){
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

return {ICONS,COLORS,cleanImg,profile,displayName,charLabel,fullName,avatarSpec,ownImg,parseAvatar,myId,publicUid,canImage,compressIcon,cropRect,histList,histAdd,setProfile,peekAvatar,fetchAvatars,fetchProfile,avatarNode,avatarEl,showProfile,init};})();
M['abyss']=(function(){
// SAN値連動の隠しギミック「ABYSS」: ヒント(SAN35以下) / 1回目の突入演出 / 機密観測アーカイブ / 2回目の突入(完結編チャットイベント)
const {getSan,getFx,resetSan,setSan,editSan,burst}=M['san-meter'];
const $=i=>document.getElementById(i);
const KEY='coc_abyss';
const rnd=n=>Math.floor(Math.random()*n);
let S={open:false,read:false,sn:0,br:false,v:0,fin:false,ends:[],sys:0,sysFin:false,hint:0,cp:[],self:false,tamper:false,bak:null};   // tamper:自分の記録の部屋でSANを書き換えた bak:書き換える前のSAN(バックアップ) / self:自分の記録の部屋に入った / hint:見せたヒントの数 / sys/sysFin: 「SYSTEM」ルートの進行   // open:アーカイブ到達 read:DEEP-000閲覧済み sn:届いたセリフ数 br:分岐に入った v:1d100の出目 fin:完結
try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(r&&typeof r==='object')S={...S,...r}}catch(e){}
// アカウント(今後作る)の差し込み口: localStorage の coc_account = {"name":"…"}。無いあいだは「名無し」
// 自分の記録の名前=アカウント名=個室名、自分の記録の件番号=パスワード。件番号は今は固定(アカウントができたら人ごとに変える場所)
const accountName=()=>{try{const a=JSON.parse(localStorage.getItem('coc_account')||'null');return(a&&a.name&&String(a.name).trim())||'名無し'}catch(e){return'名無し'}};
const RECORD_NO=2207;   // ★仮の件番号(ユーザーが決めたら、ここだけ変える。件数・中略の件数・直前の記録は、ここから自動で決まる)
const recordNo=()=>RECORD_NO;
const pad4=n=>String(n).padStart(4,'0'),comma=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
const selfRoom=()=>[accountName(),String(recordNo())];
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
const isUnlocked=()=>S.open;
let T=[];
const later=(f,ms)=>{T.push(setTimeout(f,ms))};

// ---------- 1. SAN35以下のヒント ----------
function hint(){const s=getSan(),on=s<=35;['hintHome','hintSan'].forEach(i=>{$(i).hidden=!on});
 document.body.style.setProperty('--ah',(on?0.12+0.43*Math.min(1,(35-s)/35):0).toFixed(3))}   // SANが低いほど濃い

// ---------- 入室判定 ----------
// 'first'=初回(演出→アーカイブへ) / 'event'=DEEP-000を読んだ後(完結編) / 'normal'=ただの個室 / null=ABYSSではない
// SYSTEM に入れるのは、ABYSSで1d100が51以上だったあと(観測者が「観測データに追加しました」と刻んだあと)。DEEP-000を読んだだけでは入れない
const sysOpen=()=>!!S.fin&&(S.v||0)>=51&&!S.sysFin;
const sysBack=()=>!!S.fin&&(S.v||0)>=51&&!!S.sysFin;   // 記録を読み終えたあとの再入場
function abyssEntry(name,pass){const n=String(name).normalize('NFKC').trim().toUpperCase(),p=String(pass).normalize('NFKC').trim();
 if(n==='SYSTEM'&&p==='1927'){if(sysOpen())return 'sys';if(sysBack())return S.tamper?'tamper':'sys-again';return null}   // 再入場: SANを書き換えていれば改変の検知(tamper)、そうでなければ記録をそのまま見られる   // 管理用チャンネル。出目51以上のあと(パスワードは入力しなくても自動で入る)
 if(n==='ABYSS'&&p==='1928'){if(!S.open)return 'first';if(S.read&&!S.fin)return 'event';return 'normal'}
 // 自分の記録の部屋: ルーム名=アカウント名(無ければ名無し) / パスワード=自分の記録の件番号。SYSTEMの記録を読み終えたあとだけ
 if(S.sysFin&&n===accountName().normalize('NFKC').trim().toUpperCase()&&p===String(recordNo()))return 'self';
 return null}
// 自分の記録の部屋(今後の物語の入口。いまは入室を記録するだけ)
function startSelf(api){if(!S.self){S.self=true;save()}}
// 自分の記録の部屋で san-3 / san+5 / san=20 / san-1d3 を送ると、探索者シートのSANではなく「サイト側のSAN(画面荒れ)」が書き換わる。
// 書き換えると改変として記録され(tamper)、元の値をバックアップ(bak)に控える。戻り値=結果の文字列(SANコマンドでなければ null)
function selfSan(text){const m=String(text).normalize('NFKC').trim().match(/^san\s*([=+-])\s*(\d{1,2}d\d{1,3}|\d{1,3})$/i);if(!m)return null;
 const op=m[1],ex=m[2],dm=ex.match(/^(\d+)d(\d+)$/i);let v;
 if(dm){v=0;for(let i=0;i<Math.min(+dm[1],20);i++)v+=1+rnd(Math.max(1,+dm[2]))}else v=+ex;
 const old=getSan(),want=op==='='?v:op==='+'?old+v:old-v,now=editSan(Math.max(0,want));
 if(now!==old&&!S.tamper){S.tamper=true;S.bak=old;save()}
 return accountName()+' SAN '+old+' → '+now+' ('+op+ex+(dm?'='+v:'')+')'}
// SANを書き換えたあとに SYSTEM へ再入場すると: 改変の検知 → ノイズ → ブラックアウト → ビルド → バックアップのSANに戻して再起動(ホームへ)
const TAMPER_MSG='SANの改変を検知しました。バックアップから再ビルドして再起動します';
function finishRebuild(api){T.forEach(clearTimeout);T=[];busy=false;evOn=false;
 if(S.bak!=null)setSan(S.bak);S.tamper=false;S.bak=null;save();
 api.leave();location.hash='#home';
 const o=$('abFx');o.classList.add('out');later(()=>{o.hidden=true;o.className='';$('abCode').textContent=''},600)}
function startTamper(api){if(evOn||busy)return;evOn=true;
 later(()=>{api.typing('SYSTEM');later(()=>{api.typing(null);api.post('SYSTEM',TAMPER_MSG,'red');
  later(()=>runCinema('> BACKUP RESTORED\n> 再起動します...',()=>finishRebuild(api)),2200)},typeMs(TAMPER_MSG))},2500)}

// ---------- 2. 1回目の突入: ノイズ → ブラックアウト → 復号コード → アーカイブへ ----------
let busy=false;
const NOISE=1800,HOLD=700,CODE=3300;
const NW=360,NH=200;
// 砂嵐(低解像度の乱数画像を描き直して拡大)。ms の間だけ、だんだん激しくなる
function staticFor(ms,after){const cv=$('abNoise');cv.width=NW;cv.height=NH;const ctx=cv.getContext('2d');if(!ctx){after&&after();return}
 const img=ctx.createImageData(NW,NH),d=img.data;let t=0;
 (function frame(){const p=Math.min(1,Math.pow(t/ms,1.8)),cover=Math.min(1,.15+p*1.05);
  for(let i=0,o=0;i<NW*NH;i++,o+=4){if(Math.random()<cover){const v=Math.round(30+Math.random()*190*(.4+.6*p));d[o]=v;d[o+1]=Math.round(v*.9);d[o+2]=Math.round(v*.92);d[o+3]=cover>=1?255:150+Math.round(90*p)}else d[o+3]=0}
  ctx.putImageData(img,0,0);t+=60;if(t<=ms)later(frame,60);else after&&after()})()}
const HEX='0123456789ABCDEF';
const hx=n=>{let s='';for(let i=0;i<n;i++)s+=HEX[rnd(16)];return s};
const WORDS=['DECRYPT','VERIFY','UNPACK','MOUNT','SEEK','READ','LINK'];
function codeLine(i){const k=rnd(40);
 if(k===0)return '[WARN ] checksum mismatch @0x'+hx(8)+' ... retry';
 if(k<4)return '[ OK  ] block 0x'+hx(6)+' restored';
 return '[ '+WORDS[rnd(WORDS.length)]+' ] 0x'+hx(8)+'  '+hx(16)+'  ... '+String(i%1000).padStart(3,'0')}
function enterArchive(){T.forEach(clearTimeout);T=[];busy=false;const o=$('abFx');o.classList.add('out');
 S.open=true;save();menu();location.hash='#abyss';
 later(()=>{o.hidden=true;o.className='';$('abCode').textContent=''},600)}
// ノイズ → ブラックアウト → ビルド風の復号コード → tail → after()。初回突入と、SAN改変後の再ビルドで共通
let skip=null;
function runCinema(tail,after){busy=true;skip=after;const o=$('abFx'),pre=$('abCode');o.hidden=false;o.className='n';pre.textContent='';
 const fx=getFx();
 const toCode=()=>{o.className='k';later(()=>{o.className='c';const buf=[];let i=0,tv=0;
   (function step(){const k=4;for(let j=0;j<k;j++)buf.push(codeLine(i++));if(buf.length>60)buf.splice(0,buf.length-60);pre.textContent=buf.join('\n');tv+=18;
    if(tv<CODE)later(step,18);else{pre.textContent=buf.slice(-6).join('\n')+'\n\n'+tail;later(after,900)}})()},HOLD)};
 if(fx){[300,700,1000,1250,1500].forEach(ms=>later(()=>burst(ms%2?'warp':'chroma'),ms));staticFor(NOISE,toCode)}
 else{later(toCode,500)}}   // 画面荒れOFFの人には、ノイズを出さず暗転から始める
function firstEntry(){if(busy)return;runCinema('> ARCHIVE KEY ACCEPTED\n> 機密観測アーカイブへ接続します...',enterArchive)}
// 完結編の「一瞬のノイズ」
function noiseFlash(){if(!getFx())return;const o=$('abFx');o.hidden=false;o.className='n';burst('chroma');staticFor(600,()=>{o.hidden=true;o.className=''})}

// ---------- 3. 機密観測アーカイブ ----------
const FILES=[
 {name:'LOG-047-A.dat',cap:'未送信セッションログ',icon:'database',
  head:['【記録ID：LOG-047-A // 未送信チャットログ復旧データ】','日時：2026/11/24 23:41 〜 23:47'],
  body:['23:41 [KP]：じゃあ、部屋の奥にある古い鏡を覗き込んだ探索者は、SANチェックね。1/1d6。','23:41 [探索者_K]：了解、振ります。 7dd55','23:41 [SYSTEM]：1d100 -> 99 (致命的失敗 / ファンブル)','23:42 [探索者_K]：うわ最悪、ファンブルだｗ 減少値振るね 1d6','23:42 [SYSTEM]：1d6 -> 6','23:42 [KP]：おっ、一気に6減ったから不定の狂気だね。狂気表振ろうか。','23:43 [探索者_K]：あれ？ちょっと待って、画面の右下の数字何これ。','23:43 [KP]：右下？そんなの実装してないけど。','23:44 [探索者_K]：いや、さっきから視界が砂嵐みたいにチカチカしてて、','23:45 [探索者_K]：ちょ、待って、鏡の奥に {{redact:████████████|誰かいる}}','23:45 [SYSTEM]：[ERROR] 探索者_K の正気度が 0 になりました。','23:46 [KP]：おい、通話も切れたぞ。どうした？','23:47 [探索者_K]：{{redact:████████████████|後ろを見るな}}','23:47 ...アクセスが拒否されました']},
 {name:'DEV-MEMO-09.txt',cap:'開発者非公開メモ',icon:'file-text',
  head:['【記録ID：DEV-MEMO-09 // 管理者ローカルメモ】','作成者：不明（接続元：127.0.0.1）'],
  body:['このサイトを公開してからかなり経つが、妙な現象が続いている。','サーバーのデータベース容量が、誰の操作もなしに増え続けているのだ。','毎晩午前2時を過ぎると、誰も作成していないはずの個室『ABYSS』に膨大なテキストデータが書き込まれる。','中身を確認した。そこに、アクセスしてきたユーザーの「現在地」と {{redact:██████████████|減少してゆく正気度}} がリスト化されていた。','もし、このファイルを読んでいる人間がいるなら忠告しておく。','画面右下の数値が『0』になる前に、今すぐブラウザを閉じろ。','そして{{redact:████████████████████|正気を保て。失ったとしても、決して振り返るな。}}','健闘を祈る。']},
 {name:'OBS-LIVE.log',cap:'リアルタイム観測データ',icon:'activity',
  head:['【記録ID：OBS-LIVE // リアルタイム観測システム】','ステータス：対象と同期中'],
  body:['新しい観測対象を確認。','領域の鍵（ABYSS）を開いたな','自ら正気を失いながら、何を求める？','結構。前置きが長いのは性に合わない。','――ようこそ、深淵へ。歓迎するよ。','私が何者か気になるようだが、それはまた先の話だ。','...どうしても知りたいと言うのならば、{{redact:████████████████████|もう一度自らの手で正気を失って戻ってこい}}','話はそこからだ']},
 {name:'DEEP-000.exe',cap:'接続確認 / ロック付きファイル',icon:'lock',deep:true,
  head:['【記録ID：DEEP-000 // 接続確認】'],
  body:['――本当に、ここまで正気度を削って戻ってきたのか。','なら、君のお望み通り...とはいかない。','第二の試練だ。私を探してみろ','追記：{{redact:███████|私は待っている。鍵を開けた、あの場所に。}}','[ SYSTEM : 現実世界との同期率 99.8%... 観測を終了します ]']}];
// {{redact:表面の黒塗り|透ける赤文字}} を、触れると赤文字が透ける黒塗りにする(インラインなので枠からはみ出さず折り返す)
// 黒塗りに触れている間、赤文字がノイズで化けては戻る(SAN減少時の文字化けと同じ質感)。画面荒れOFFなら化けない
const GARB='▓▒░█#@%&§¶ｱｲｳｴｵ縺繧ｼ';
const GL=new Set();
function glitcher(b,real){let t=null;
 const step=()=>{if(b.isConnected===false){stop();return}b.textContent=Math.random()<.6?[...real].map(c=>Math.random()<.55?GARB[rnd(GARB.length)]:c).join(''):real;t=setTimeout(step,100+rnd(150))};
 const stop=()=>{clearTimeout(t);t=null;b.textContent=real;GL.delete(stop)};
 return{start:()=>{if(t||!getFx())return;GL.add(stop);step()},stop}}
function rich(el,line){if(!line.includes('{{redact:')){el.textContent=line;return}
 const re=/\{\{redact:([^|}]*)\|([^}]*)\}\}/g;let i=0,m;
 while((m=re.exec(line))){if(m.index>i)el.append(line.slice(i,m.index));
  const r=document.createElement('span');r.className='rd';r.tabIndex=0;r.setAttribute('role','button');r.setAttribute('aria-label','黒塗り(触れると見えます)');
  const a=document.createElement('span'),b=document.createElement('span');a.className='a';a.textContent=m[1];b.className='b';b.textContent=m[2];r.append(a,b);
  const g=glitcher(b,m[2]);
  r.addEventListener('mouseenter',g.start);r.addEventListener('focus',g.start);
  r.addEventListener('mouseleave',()=>{if(!r.classList.contains('on'))g.stop()});r.addEventListener('blur',()=>{if(!r.classList.contains('on'))g.stop()});
  r.addEventListener('click',()=>{r.classList.toggle('on');r.classList.contains('on')?g.start():g.stop()});el.append(r);i=m.index+m[0].length}
 if(i<line.length)el.append(line.slice(i))}
const BT=[];
// DEEP-000 は SAN20以下のときだけ現れる(21以上では、そこに無い)
function lockState(){BT.forEach(({btn,f})=>{btn.hidden=f.deep?getSan()>20:false})}
function openFile(f){if(f.deep&&getSan()>20)return;
 $('abTitle').textContent=f.name;const h=$('abHead'),t=$('abText');h.textContent='';t.textContent='';
 f.head.forEach(l=>{const p=document.createElement('p');p.textContent=l;h.append(p)});
 f.body.forEach(l=>{const p=document.createElement('p');rich(p,l);t.append(p)});
 $('abModal').hidden=false;$('abClose').focus();
 if(f.deep&&!S.read){S.read=true;save();lockState()}}
const closeFile=()=>{[...GL].forEach(f=>f());$('abModal').hidden=true};
function buildFiles(){const box=$('abFiles');let ptr='mouse';
 box.addEventListener('pointerdown',e=>{ptr=e.pointerType||'mouse'});
 FILES.forEach(f=>{const b=document.createElement('button');b.type='button';b.className='ab-file';b.setAttribute('role','listitem');
  const ic=document.createElement('i');ic.setAttribute('data-lucide',f.icon);const n=document.createElement('b');n.textContent=f.name;const c=document.createElement('small');c.textContent=f.cap;c.className='cap';b.append(ic,n,c);
  // PC: ダブルクリックで開く / スマホ(タッチ)・キーボードのEnter: すぐ開く
  b.addEventListener('click',e=>{if(ptr==='touch'||ptr==='pen'||e.detail===0||innerWidth<=760)openFile(f);else{box.querySelectorAll('.ab-file.sel').forEach(x=>x.classList.remove('sel'));b.classList.add('sel')}});
  b.addEventListener('dblclick',()=>openFile(f));
  BT.push({btn:b,f});
  box.append(b)});lockState()}

// ---------- 4. 2回目の突入: 完結編のチャットイベント ----------
const SCRIPT=[
 ['？？？','……来たか。'],
 ['？？？','本当に、鍵を開けたこの場所まで戻ってくるとは思わなかったよ。'],
 ['？？？','お前が見た「管理者ローカルメモ」に書いてあったはずだ――『毎晩午前2時を過ぎると、誰もいないはずの個室ABYSSのデータ容量が膨張し続けている』と。'],
 ['？？？','……あれはバグなどではない。私が書き込んでいるのだ。'],
 ['？？？','このサイトを訪れ、たかが数字の羅列（ダイス）に一喜一憂し、自ら正気度を削りながら深淵を覗き込もうとする愚かで愛おしい人間たち……。'],
 ['観測者','私はその「狂気と選択の記録」を、この『ABYSS』の底でずっと観測し、収集し続けている存在――ただの『観測者』だ。'],
 ['観測者','膨張し続けていたデータの正体は、お前より先にここへ辿り着き、深淵に呑まれた無数の探索者たちの「成れの果て」さ。'],
 ['観測者','……さあ、約束通り答えは教えたぞ。次はお前の番だ。'],
 ['観測者','お前のデータもこの『ABYSS』の新たな1ページとして刻まれるのか、それとも抗って日常へ帰るのか――最後に、お前の手で『1d100』を振ってみろ。']];
const LOW=['……ほう、奇跡的に抗ってみせたか。','面白い。今回のところは「観測終了」として見逃してやろう。','だが忘れるな。お前が再びこのサイトでダイスを振る限り、私はいつでも画面の向こうから見ているぞ――。'];
const HIGH=['……クク、やはりダイスは正直だな。','ようこそ、膨張し続ける『ABYSS』の新たな記録（データ）へ。お前の正気度も、今夜の午前2時に私が綺麗に整理しておこう――。'];
const typeMs=t=>900+Math.min(1800,t.length*32),gapMs=()=>900+rnd(700);
const RV=SCRIPT.findIndex(x=>x[0]==='観測者');   // 最初の「観測者」のセリフ。ここで既出の ？？？ も観測者に置き換わる
let evOn=false;
// api: {post(who,text,cls) typing(who|null) relabel(from,to) leave() nick()}  ※チャット側が用意する
function startEvent(api){if(evOn||S.fin)return;
 if(S.br){if(S.v<=50){resetSan();addEnd(1)}S.fin=true;save();return}   // 分岐の途中で閉じられていた場合は、結果だけ反映して終える
 evOn=true;
 const main=()=>{const i=S.sn;if(i>=SCRIPT.length){evOn=false;return}
  const [who,t]=SCRIPT[i];
  api.typing(who);later(()=>{api.typing(null);if(i===RV)api.relabel('？？？','観測者');api.post(who,t,'obs');S.sn=i+1;save();if(S.sn>=SCRIPT.length)reach('abyss-q');later(main,gapMs())},typeMs(t))};
 later(main,S.sn?1500:3000)}   // 入室して数秒後から始まる
// 1d100 を振ったら分岐する(出目 <=50: 抗う / >=51: 記録される)
function onRoll(cmd,res,api){if(S.fin||S.br||S.sn<SCRIPT.length||evOn)return;
 if(!/^1d100$/i.test(String(cmd).normalize('NFKC').replace(/\s/g,'')))return;
 const m=/→\s*(\d+)/.exec(String(res));if(!m)return;const v=+m[1];S.br=true;S.v=v;save();evOn=true;
 const say=(t,next)=>{api.typing('観測者');later(()=>{api.typing(null);api.post('観測者',t,'obs');next&&later(next,gapMs())},typeMs(t))};
 const chain=(a,end)=>{const go=i=>say(a[i],i+1<a.length?()=>go(i+1):end);later(()=>go(0),1200)};
 if(v<=50)chain(LOW,()=>later(()=>{resetSan();   // 観測者の最後の言葉のあと、SAN全回復 → END No.1 を見せて → 静かに退室
   endCard(1,'undefined',()=>{addEnd(1);S.fin=true;save();evOn=false;api.leave()})},1500));
 else chain(HIGH,()=>{later(()=>{noiseFlash();later(()=>{api.post('','[SYSTEM] 観測データに「'+accountName()+'」を追加しました','red');S.fin=true;save();evOn=false},350)},1000)})}

// ---------- 分岐点(チェックポイント): 通った分岐には、いつでも戻れる ----------
// 物語の分岐が増えても、全部を最初からやり直さなくていいようにする。分岐を足すときは:
//  ① CHECKPOINTS に1つ足す(patch=その地点の進行状態 / san=戻ったときのSAN値 / rooms=チャットの部屋に最初から入れておく発言)
//  ② その地点に着いたときに reach('id') を呼ぶ
// 「到達した結末(ends)」「通った分岐点(cp)」「見せたヒント(hint)」は、戻っても消えない。
const seedQ=()=>SCRIPT.map(([,t])=>({n:'観測者',t,c:'obs'}));
// 流れ: DEEP-000を読む → ABYSS(観測者の問い) → 1d100 → 50以下=END No.1 / 51以上=記録される → SYSTEM。
// (DEEP-000を読むかどうかは、ABYSSに行けるかどうかだけの違いなので、分岐点にはしない)
const CHECKPOINTS=[
 {id:'abyss-q',title:'観測者の問い',note:'1d100の出目で、結末が分かれる地点。',patch:{read:true,sn:SCRIPT.length,br:false,v:0,fin:false,sys:0,sysFin:false,tamper:false,bak:null},rooms:()=>({ABYSS:seedQ(),SYSTEM:[]}),guide:'ABYSSの個室に入ると、観測者の問いの続きから始まります。'},
 {id:'sys-gate',title:'SYSTEMへの入口',note:'出目51以上のあと。SYSTEMに触れる前。',patch:{read:true,sn:SCRIPT.length,br:true,v:70,fin:true,sys:0,sysFin:false,tamper:false,bak:null},san:20,
  rooms:()=>({ABYSS:[...seedQ(),...HIGH.map(t=>({n:'観測者',t,c:'obs'})),{n:'',t:'[SYSTEM] 観測データに「'+accountName()+'」を追加しました',c:'red'}],SYSTEM:[]}),guide:'SAN値を20にしました。観測データに記された、そのあとから。'}];
function mark(id){if(!S.cp)S.cp=[];if(!S.cp.includes(id)){S.cp.push(id);save()}}
function reach(id){mark(id);cpView()}
function backfill(){if((S.sn||0)>=SCRIPT.length)mark('abyss-q');if(S.sys>0||S.sysFin)mark('sys-gate')}   // 以前の保存データにも、通った分岐点を付ける
function cpView(){const box=$('abCp'),list=$('abCpList'),ids=S.cp||[],rows=CHECKPOINTS.filter(c=>ids.includes(c.id));
 box.hidden=!rows.length;list.textContent='';
 rows.forEach(c=>{const d=document.createElement('div');d.className='cp-row';
  const t=document.createElement('b');t.className='cp-t';t.textContent=c.title;const n=document.createElement('small');n.className='cp-n';n.textContent=c.note;
  const w=document.createElement('div');w.className='cp-text';w.append(t,n);
  const b=document.createElement('button');b.type='button';b.className='ghost cp-btn';b.textContent='ここに戻る';let armed=null;
  b.addEventListener('click',()=>{if(!armed){b.textContent='本当に戻る(もう一度押す)';armed=setTimeout(()=>{armed=null;b.textContent='ここに戻る'},4000);return}clearTimeout(armed);armed=null;jumpTo(c.id)});
  d.append(w,b);list.append(d)})}
function jumpTo(id){const c=CHECKPOINTS.find(x=>x.id===id);if(!c||!(S.cp||[]).includes(id))return false;
 T.forEach(clearTimeout);T=[];evOn=false;busy=false;pullStop();pulled=false;
 S={...S,...c.patch};save();if(c.san!=null)setSan(c.san);
 menu();lockState();endsView();closeFile();
 const o=$('abFx');o.hidden=true;o.className='';$('abCode').textContent='';const ec=$('abEnd');ec.hidden=true;ec.className='';
 document.dispatchEvent(new CustomEvent('abyss:rooms',{detail:typeof c.rooms==='function'?c.rooms():c.rooms}));
 cpView();$('abCpMsg').textContent='「'+c.title+'」に戻しました。'+c.guide;return true}
function menu(){$('sbAbyss').hidden=!S.open;hintsView()}
// パスワードの自動入力: 出目51以上のあと(sysOpen)、SAN20以下で、個室名に SYSTEM と入れると、パスワードが一文字ずつ(約0.5〜1秒おき)入る
const PASS='1927';let pullT=null,pulled=false;
const nameIsSystem=()=>String($('rname').value).normalize('NFKC').trim().toUpperCase()==='SYSTEM';
function pullStop(){clearTimeout(pullT);pullT=null}
function onName(){
 const ok=nameIsSystem()&&(sysBack()||(sysOpen()&&getSan()<=20));   // 再入場のときは、SANに関係なく入る
 if(!ok){pullStop();if(pulled){$('rpass').value='';pulled=false}return}
 if(pullT||pulled)return;
 pulled=true;$('rpass').value='';let i=0;
 const step=()=>{if(!nameIsSystem()){pullStop();$('rpass').value='';pulled=false;return}
  $('rpass').value=PASS.slice(0,++i);pullT=i<PASS.length?setTimeout(step,500+rnd(500)):null};
 pullT=setTimeout(step,900)}
function gateSetup(){const p=$('rpass');
 if(typeof CSS!=='undefined'&&CSS.supports&&!CSS.supports('-webkit-text-security','disc')&&!CSS.supports('text-security','disc')){p.type='password';p.setAttribute('autocomplete','new-password')}   // 伏せ字CSSに対応しない環境だけ、通常のパスワード欄に戻す
 $('rname').addEventListener('input',onName)}
// 設定の「物語のヒント」: 押すたびに1つずつ増える(物語を始めた人にだけ出る)
const HINTS=['管理者ローカルメモの、黒塗りの文をもう一度読んでみよう。','「失ったとしても、決して振り返るな」――正気を失った人間は、何かに引き寄せられる。','正気がかなり削れた状態で、ログにあった名前を、個室の名前に入力してみよう。'];
function hintsView(){$('storyHint').hidden=!S.open;const n=Math.min(S.hint||0,HINTS.length),l=$('hintList');l.textContent='';
 HINTS.slice(0,n).forEach(t=>{const li=document.createElement('li');li.textContent=t;l.append(li)});
 const b=$('hintBtn');b.disabled=n>=HINTS.length;b.textContent=n>=HINTS.length?'ヒントは以上です':'物語のヒントを見る（'+n+'/'+HINTS.length+'）'}
// ---------- 「SYSTEM」ルート ----------
// 個室名 SYSTEM は、観測者のセリフ後のログから読み取らせる。パスワード(1927)は入力しなくていい:
// ABYSSで1d100が51以上だったあと(sysOpen)、SANがかなり低い(20以下)ときに個室名へ SYSTEM と入れると、パスワード欄に勝手に一文字ずつゆっくり入る(正気を失った者が何かに引かれる、という比喩。見た目の演出は足さない)。
// ヒントは、管理者ローカルメモの黒塗り「正気を保て。失ったとしても、決して振り返るな。」(文は変えない)と、設定の「物語のヒント」。
// ※このセリフは仮。本文が決まったら差し替える
// SYSTEM に書かれているもの: 観測者が言った「深淵に呑まれた無数の探索者たちの成れの果て」の記録。その最後に、自分(No.1928)も載っている。
// ※記録の並び・件数・文面は仮。{name}=アカウント名(無ければ名無し) {no}=自分の件番号 {prev}=それまでの件数 {omit}=中略する件数 {last}=直前の件番号 {san}=いまのSAN値。赤文字('red')は自分の記録。エンディングは無い(今後の分岐の入口)
const SYS=[
 ['認証を確認。観測データベースを開きます。','sys'],
 ['登録件数：{prev}件。古い記録から順に表示します。','sys'],
 ['No.0001｜探索者_K｜最終位置：個室ABYSS｜正気度：0','sys'],
 ['No.0002｜（名称不明）｜最終位置：個室ABYSS｜正気度：0','sys'],
 ['No.0003｜（名称不明）｜最終位置：個室ABYSS｜正気度：0','sys'],
 ['……中略（{omit}件）。すべて、同じ場所で記録が止まっています。','sys'],
 ['No.{last}｜（名称不明）｜最終位置：個室ABYSS｜正気度：0','sys'],
 ['No.{no}｜{name}｜現在地：個室SYSTEM｜正気度：{san}','red'],
 ['この記録は、まだ更新されています。','sys']];
function startSystem(api){if(evOn||S.sysFin)return;evOn=true;reach('sys-gate');
 const go=()=>{const i=S.sys||0;
  if(i>=SYS.length){S.sysFin=true;save();evOn=false;api.typing(null);return}   // 結末のカードも退室も無い。そのまま部屋に残る
  const [t0,cls]=SYS[i],t=t0.replace('{prev}',comma(recordNo()-1)).replace('{omit}',comma(recordNo()-5)).replace('{last}',pad4(recordNo()-1)).replace('{no}',pad4(recordNo())).replace('{name}',accountName()).replace('{san}',String(getSan()));
  api.typing('SYSTEM');later(()=>{api.typing(null);api.post('SYSTEM',t,cls);S.sys=i+1;save();later(go,gapMs())},typeMs(t))};
 later(go,S.sys?1500:3000)}
// ---------- エンディング ----------
// 結末は番号とタイトルで記録する(END No.1 = 「undefined」)。別ルートを足すときは ENDS に追加する
const ENDS={1:'undefined'};   // END No.2 は廃止(SYSTEMルートは、記録を見せるだけで結末は無い)
function addEnd(n){S.ends=[...new Set([...(S.ends||[]),n])].sort((a,b)=>a-b);save();endsView()}
function endsView(){const p=$('abEnds');const e=(S.ends||[]).filter(n=>ENDS[n]);p.hidden=!e.length;p.textContent=e.length?'到達した結末: '+e.map(n=>'END No.'+n+'  '+ENDS[n]).join(' / '):''}
// 暗い幕の中央に「END No.n / タイトル」を静かに浮かべる(点滅なし。ゆっくり現れてゆっくり消える)
function endCard(n,title,after){const c=$('abEnd');$('abEndNo').textContent='END No.'+n;$('abEndT').textContent=title;c.hidden=false;c.className='';void c.offsetWidth;c.className='on';
 later(()=>{c.className='off';later(()=>{c.hidden=true;c.className='';after&&after()},1200)},4800)}
// 設定の「物語のリセット」: 隠された物語の進行を最初に戻す(SAN値などは触らない)
function resetStory(){T.forEach(clearTimeout);T=[];evOn=false;busy=false;
 S={open:false,read:false,sn:0,br:false,v:0,fin:false,ends:[],sys:0,sysFin:false,hint:0,cp:[],self:false,tamper:false,bak:null};save();menu();lockState();endsView();cpView();$('abCpMsg').textContent='';
 const o=$('abFx');o.hidden=true;o.className='';$('abCode').textContent='';const ec=$('abEnd');ec.hidden=true;ec.className='';closeFile();$('abTitle').textContent='';
 document.dispatchEvent(new CustomEvent('abyss:reset'));if(location.hash==='#abyss')location.hash='#home'}
function bindReset(){const b=$('storyReset'),m=$('storyMsg');let armed=null;
 b.addEventListener('click',()=>{
  if(!armed){b.textContent='本当にリセットする(もう一度押す)';m.textContent='';armed=setTimeout(()=>{armed=null;b.textContent='物語をリセット'},4000);return}
  clearTimeout(armed);armed=null;b.textContent='物語をリセット';resetStory();m.textContent='物語を最初に戻しました。'})}
function init(){S.ends=(S.ends||[]).filter(n=>ENDS[n]);   // 廃止した結末(No.2)が保存されていても消す
 hint();menu();buildFiles();bindReset();endsView();backfill();cpView();gateSetup();$('hintBtn').addEventListener('click',()=>{if((S.hint||0)<HINTS.length){S.hint=(S.hint||0)+1;save();hintsView()}});
 document.addEventListener('san:change',()=>{hint();lockState()});
 $('abClose').addEventListener('click',closeFile);
 $('abModal').addEventListener('click',e=>{if(e.target===$('abModal'))closeFile()});
 document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('abModal').hidden)closeFile();else if(busy&&skip)skip()})}   // 演出中のEscで、演出を飛ばして次へ(初回=アーカイブ / 再ビルド=SAN復元して戻る)

return {accountName,selfRoom,isUnlocked,abyssEntry,startSelf,selfSan,startTamper,firstEntry,startEvent,onRoll,jumpTo,startSystem,resetStory,init};})();
M['sheet-calc']=(function(){
// 探索者シートの自動計算(画面に依存しない純粋な計算。tests/sheet.js で単体テストする)
const n=v=>+v||0;
const AB=['STR','CON','POW','DEX','APP','SIZ','INT','EDU'];
// 能力値の「いまの値」=初期値(ab)+増加分(abAdd。成長など)+一時的な増減(abTmp)。計算・出力は、すべてこれを使う
const abv=(s,k)=>n(s.ab&&s.ab[k])+n(s.abAdd&&s.abAdd[k])+n(s.abTmp&&s.abTmp[k]);
// HP・MP・SAN・アイデア・幸運の「増加分(a)」と「一時(t)」(独自方式にある項目)
const DV=['HP','MP','SAN','IDE','LUCK'];
const dvAdj=(s,k)=>{const d=s.dv&&s.dv[k];return d?n(d.a)+n(d.t):0};
// 技能の合計。初期値と合計は、画面から直接は変えられない(合計は、必ず内訳の足し算)。tmp=一時的な増加
const tot=k=>n(k.init)+n(k.job)+n(k.int)+n(k.grow)+n(k.tmp)+n(k.other);
// ダメージボーナス・ビルド(STR+SIZ から)
function dbBuild(six,sum){
 if(six){const t=sum<=12?'-1D6':sum<=16?'-1D4':sum<=24?'±0':sum<=32?'+1D4':sum<=40?'+1D6':'+'+(1+Math.ceil((sum-40)/16))+'D6';return{db:t,build:null}}
 if(sum<=64)return{db:'-2',build:-2};if(sum<=84)return{db:'-1',build:-1};if(sum<=124)return{db:'0',build:0};
 if(sum<=164)return{db:'+1D4',build:1};if(sum<=204)return{db:'+1D6',build:2};
 const k=Math.floor((sum-205)/80);return{db:'+'+(2+k)+'D6',build:3+k}}
// 7版の移動率(能力値と年齢から)
function mov7(a,age){const S=n(a.STR),D=n(a.DEX),Z=n(a.SIZ);let m=S<Z&&D<Z?7:S>Z&&D>Z?9:8,adj=0;
 const y=parseInt(String(age==null?'':age).normalize('NFKC'),10);if(y>=40)adj=-Math.min(5,Math.floor(y/10)-3);return{mov:m+adj,base:m,adj}}
function calc(s){const a0=s.ab||{},six=s.ver===6,A={};AB.forEach(k=>A[k]=abv(s,k));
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
function guessAuto(s){const c=calc(s);return{hp:n(s.hp.max)===c.hpMax,mp:n(s.mp.max)===c.mpMax,san:n(s.san.max)===c.sanMax}}
// 能力値などを変えたあとに、「自動」の項目の【上限だけ】を計算し直す。現在値には触らない(能力値を変えても、いまのHP・MP・SANはそのままにしたい人が多いため。ユーザー指示)
function applyAuto(s){const c=calc(s),au=s.auto||{};
 if(au.hp)s.hp.max=c.hpMax;if(au.mp)s.mp.max=c.mpMax;if(au.san)s.san.max=c.sanMax;
 return c}
// 「現在のHP・MP・SANを上限にする」ボタン。HP・MPは上限まで。SANは、上限(99−神話)ではなく、POWから決まる初期値まで(上限を超えない)
function fillCurrent(s){const c=calc(s);s.hp.cur=n(s.hp.max);s.mp.cur=n(s.mp.max);s.san.cur=Math.min(c.sanInit,n(s.san.max))}
// ---- 「芸術(絵画)」のように、名前を足して使う技能 ----
// 技能は「基本の名前 n」(芸術)と「名前 sub」(絵画)を別々に持つ。ダイス・ココフォリア・絞り込みには、組み立てた名前 fullName を使う
const SPECIAL=['芸術','芸術/製作','製作','創作','操縦','運転','母国語','他言語','言語(他)'];
// 保存済み・初期の「運転(自動車)」のような名前を、基本の名前と名前に分ける(対象の技能だけ。「近接戦闘(格闘)」などは、そのまま)
function splitName(n){const m=String(n==null?'':n).match(/^(.*?)[(\uFF08]([^)\uFF09]*)[)\uFF09]\s*$/);   // 半角・全角どちらのカッコも読む
 if(m&&SPECIAL.includes(m[1].trim()))return{n:m[1].trim(),sub:m[2].trim()};return{n:String(n==null?'':n),sub:''}}
function fullName(k){const n=String(k.n==null?'':k.n),sub=String(k.sub==null?'':k.sub).trim();if(!sub)return n;return n.replace(/[(\uFF08]他[)\uFF09]$/,'')+'('+sub+')'}

// ---- 取り込み: 合計だけが分かっているとき(ココフォリアの駒には、職業P・興味P・成長の内訳が書かれていない) ----
// 初期値より高い分は、内訳が分からないので「その他」に入れる(初期値+その他=合計。内訳が0なのに初期値より高い、という見え方にならない)
function setTotal(k,v){k.other=v-n(k.init)-n(k.job)-n(k.int)-n(k.grow)-n(k.tmp);k.tot=null;return k}

// 内訳が分からない差(rows の other に入っている、初期値との差)を、職業P→興味P→その他の順に振り分ける(ユーザー案)
// ・職業Pの上限は EDU から、興味Pの上限は INT から決まる(6版: EDU×20・INT×10 / 7版: EDU×4・INT×2 の目安)。すでに技能に入っている職業・興味の分は、上限から引く
// ・差の大きい技能から順に(実際のキャラは、職業技能のほうが大きく伸ばす傾向があるため)。1つの技能の途中で職業Pが足りなくなったら、残りは興味P、それでも余れば「その他」
// ・クトゥルフ神話は、職業P・興味Pでは上げられないので「その他」のまま / 7版の信用は、職業Pでしか上げられないので、興味Pには入れない
// ・合計(初期+職業+興味+成長+その他)は変わらない。実際の割り振りと同じとは限らない(内訳は、元のデータから分からないため)
function allocateUnexplained(s,rows){const c=calc(s);let jl=Math.max(0,c.jobP-c.jobUsed),il=Math.max(0,c.intP-c.intUsed);
 const todo=rows.map((k,i)=>({k,i})).filter(({k})=>n(k.other)>0&&k.n!=='クトゥルフ神話').sort((x,y)=>n(y.k.other)-n(x.k.other)||x.i-y.i);
 for(const {k} of todo){let d=n(k.other);
  const j=Math.min(d,jl);k.job=n(k.job)+j;d-=j;jl-=j;
  if(d>0&&!(s.ver===7&&k.n==='信用')){const t=Math.min(d,il);k.int=n(k.int)+t;d-=t;il-=t}
  k.other=d}}

// ---- 標準の技能の一覧(初期値)・新規シート・保存済みシートの補完 ----
// @d=回避(DEX×2 / 7版は DEX÷2)・@l=母国語(EDU×5 / 7版は EDU)。能力値で決まる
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
// 標準の技能なら、その初期値(能力値で決まるものは、いまの能力値から)。標準でない(足した)技能は null
function stdInitOf(s,k){const t=SK[s.ver]&&SK[s.ver][k.cat];if(!t||!k.n)return null;
 const hit=t.split('|').map(x=>x.split(':')).find(([nm])=>splitName(nm).n===k.n);if(!hit)return null;const v=hit[1];
 if(v[0]==='@')return v[1]==='d'?(s.ver===6?abv(s,'DEX')*2:Math.floor(abv(s,'DEX')/2)):(s.ver===6?abv(s,'EDU')*5:abv(s,'EDU'));return +v}
function mkSkills(v){return Object.entries(SK[v]).flatMap(([cat,t])=>t.split('|').map(x=>{const [nm,i]=x.split(':'),a=i[0]==='@';return{...splitName(nm),cat,init:a?0:+i,job:0,int:0,grow:0,tmp:0,other:0,tot:null,auto:a?i.slice(1):''}}))}
function autoInit(s){s.skills.forEach(k=>{if(k.auto){const v=stdInitOf(s,k);if(v!==null)k.init=v}})}
function mkSheet(v){const ab={};AB.forEach(k=>ab[k]=0);
 const s={id:'s'+Date.now().toString(36)+Math.random().toString(36).slice(2,5),ver:v,basic:{},ab,hp:{cur:0,max:0,min:0},mp:{cur:0,max:0,min:0},san:{cur:0,max:99,min:0},luck:0,auto:{hp:true,mp:true,san:true},skills:mkSkills(v),bg:{history:'',memo:''}};
 return normalizeSheet(s)}
const BASIC=['name','job','age','sex','origin','school','url','height','weight','skin','eye','hair'];
// 保存済み・サーバーから読んだシートを、いまの形にそろえる(足りない項目を補う。値は変えない)。何度やっても同じ
// ・初期値と合計は、固定。標準の技能の初期値は、標準の値(違っていたら、差を「その他」に移す。合計は変わらない)
// ・足した技能(標準にない)は add=true(初期値だけ、足したときに決められる)
// ・以前あった「合計の上書き(tot)」は、「その他」に移す(合計は変わらない)
function normalizeSheet(s){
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
const isVisible=(s,uid)=>!s.owner||s.owner===uid;
// サーバーから読んだ { id: 文字列 } を、使えるシートだけの { id: シート } にする(壊れたもの・大きすぎるものは捨てる)
function parseRemote(val){const m={};if(!val||typeof val!=='object')return m;
 for(const [id,str] of Object.entries(val)){if(typeof str!=='string'||str.length>60000)continue;let o;try{o=JSON.parse(str)}catch(e){continue}
  if(o&&typeof o==='object'&&o.id===id&&(o.ver===6||o.ver===7)&&o.ab&&typeof o.ab==='object'&&Array.isArray(o.skills)&&o.hp&&o.mp&&o.san&&o.basic&&typeof o.basic==='object')m[id]=normalizeSheet(o)}
 return m}
// all=端末にある全シート / remote=parseRemote の結果 / deleted=この端末で消した印(サーバーに残っていたら消す)
// 戻り: sheets=突き合わせたあとの全シート / up=サーバーに送るid / drop=他の端末で消されたので、端末から外したid / remove=サーバーから消すid
function planSync(all,remote,uid,deleted=[]){const out=[],up=[],drop=[],seen=new Set(),del=new Set(deleted),have=new Set(all.map(s=>s.id));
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
function claimUnowned(all,uid,now){const ids=[];const sheets=all.map(s=>{if(s.owner)return s;ids.push(s.id);return{...s,owner:uid,u:Math.max(n(s.u),now),sy:0}});return{sheets,ids}}

return {AB,abv,DV,dvAdj,tot,dbBuild,mov7,calc,guessAuto,applyAuto,fillCurrent,SPECIAL,splitName,fullName,setTotal,allocateUnexplained,SK,CATS,stdInitOf,mkSkills,autoInit,mkSheet,normalizeSheet,isVisible,parseRemote,planSync,claimUnowned};})();
M['sheet-io']=(function(){
// 探索者シートの書き出し・読み込み(画面に依存しない純粋な関数。tests/sheetio.js で単体テストする)
//   ・独自方式(方式.txt)  ・ココフォリアの駒(JSON)  ・チャバレ(チャットパレット)  ・いあきゃらテキスト(読み込みだけ)
// 読み込みは、貼られた文字の形から、どの方式かを自動で見分ける(detectFormat / importAny)
const {AB,DV,abv,dvAdj,tot,calc,fullName,splitName,setTotal,allocateUnexplained,guessAuto,applyAuto,fillCurrent,mkSheet,autoInit}=M['sheet-calc'];
const n=v=>+v||0;
const nk=s=>String(s).normalize('NFKC').replace(/\s+/g,'').replace(/\*/g,'×');
// 「運転」(名前を足していない)は、標準の「運転(自動車)」の行に入れる。名前は、書かれたまま「運転」にする(足した名前が無いので)
const stdBase=(s,name,used)=>{const r=s.skills.find(k=>!used.has(k)&&!k.add&&k.sub&&nk(k.n)===nk(name));if(r)r.sub='';return r};

// ================= チャバレ =================
// 能力値・アイデア・知識・幸運・正気度・技能の、判定の行。コマンドは、シートの cmd(ccb か cc)
function palette(s){const six=s.ver===6,c=calc(s),C=s.cmd==='cc'?'CC':'CCB',L=[];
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
  let f=s.skills.find(k=>!used.has(k)&&nk(fullName(k))===nm);if(!f&&!splitName(r.raw).sub)f=stdBase(s,r.raw,used);
  if(f){used.add(f);setTotal(f,v)}
  else{const sp=splitName(r.raw),g=sp.sub?s.skills.find(k=>!used.has(k)&&k.n===sp.n&&!k.sub&&!k.add):null;   // 「芸術(絵画)」は、まだ名前の無い「芸術」の行に入れる。2つ目からは、新しい行
   if(g){used.add(g);g.sub=sp.sub;setTotal(g,v)}else s.skills.push({...sp,cat:'その他',init:v,job:0,int:0,grow:0,tmp:0,other:0,tot:null,auto:'',add:true})}});   // 一覧に無い(足された)技能は、取り込んだ値をそのまま初期値に入れる。職業P・興味Pの振り分けの対象にしない
 s.auto=guessAuto(s);
 const had=s.skills.some(k=>(+k.other||0)!==0);allocateUnexplained(s,s.skills.filter(k=>(+k.other||0)>0));s.impNote=had;   // 合計だけでは内訳が分からない。初期値との差を、職業P→興味P→その他に振り分けて、説明を出す
 return sanCur}
function fromChabare(txt,ver){const s=mkSheet(ver===7?7:6);if(!/^\s*CCB?<=\d+/im.test(String(txt).normalize('NFKC')))return null;
 const san=applyPalette(s,txt,true);s.auto={hp:true,mp:true,san:true};applyAuto(s);fillCurrent(s);if(san!==null)s.san.cur=san;return s}

// ================= ココフォリア =================
function toCoco(s){return JSON.stringify({kind:'character',data:{name:s.basic.name,memo:s.bg.memo,initiative:abv(s,'DEX'),externalUrl:s.basic.url,
 status:[['HP',s.hp],['MP',s.mp],['SAN',s.san]].map(([l,x])=>({label:l,value:+x.cur,max:+x.max})),params:AB.map(k=>({label:k,value:String(abv(s,k))})),commands:palette(s)}})}
function fromCoco(txt,ver){let o;try{o=JSON.parse(txt)}catch(e){return null}const d=o&&o.data?o.data:o;if(!d||typeof d!=='object')return null;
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
function ownExport(s){const b=s.basic,c=calc(s),six=s.ver===6,L=[];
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
function fromOwn(txt){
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
  if(!row){const sp=splitName(name),g=sp.sub?s.skills.find(k=>!used.has(k)&&k.n===sp.n&&!k.sub&&!k.add):null;if(g){g.sub=sp.sub;row=g}else if(!sp.sub)row=stdBase(s,name,used)}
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

// ================= いあきゃらテキスト(読み込みだけ) =================
// いあきゃらの「キャラ出力」のテキスト。1行目が「いあきゃらテキスト 6版 v2.0.1」(版が書かれている)。
// 【基本情報】【アイコン】【能力値】【技能値】【武器】【冒険の装備とその他の所持品】【収入と財産】【新たに得た知識・経験】【メモ】 の順。
// ・能力値の表: 現在値 / 能力値(初期値) / 増加分 / 一時的。HP・MP・正気度・IDE・幸運の「増加分・一時的」も読む。「正気度 現在 / 上限」の行は、いまのSAN
// ・技能の表: 合計 / 初期値 / 職業P / 興味P / 成長分 / その他(内訳がそのまま入る。ココフォリアやチャバレと違い、振り分けの推測は要らない)
// ・武器の表は、見出しと列が揃っていない(行どうしの位置が、1文字ほど揺れる)ので、列の目安の位置に近いほうへ入れる
// ・アイコンのURLは、シートに入れる場所が無いので、読まない。タグ・名前のふりがな(カッコ)も読まない
// ・「[名前]」の下の複数行の備考は、1行の入力欄に入るよう、空白でつなぐ
const IA_CAT={'戦闘技能':'戦闘','探索技能':'探索','行動技能':'行動','交渉技能':'交渉','知識技能':'知識'};
const IA_BASIC=[['名前','name'],['職業','job'],['年齢','age'],['性別','sex'],['身長','height'],['体重','weight'],['出身','origin'],['髪の色','hair'],['瞳の色','eye'],['肌の色','skin'],['学位','school'],['学校','school']];
const IA_DV={HP:'HP',MP:'MP','正気度':'SAN',SAN:'SAN',IDE:'IDE','アイデア':'IDE','アイディア':'IDE','幸運':'LUCK',LUCK:'LUCK'};
const IA_WCOL=[0,15,39,54,69,84,99,113.5],IA_WKEY=['n','prob','dmg','range','hits','ammo','dur','note'];
const iaTok=l=>{const o=[],re=/[^ ]+(?: [^ ]+)*/g;let m;while((m=re.exec(l)))o.push({t:m[0],p:m.index});return o};   // 空白(半角)2つ以上で区切る。全角の空白は、区切りにしない
const iaWeapon=l=>{const tk=iaTok(l);if(!tk.length||tk[0].p!==0)return null;
 const w={n:tk[0].t.trim(),skill:'',prob:'',dmg:'',range:'',hits:'',ammo:'',dur:'',brk:'',note:''};
 tk.slice(1).forEach(({t,p})=>{let c=1,best=1e9;IA_WCOL.forEach((a,j)=>{if(j&&Math.abs(p-a)<best){best=Math.abs(p-a);c=j}});const k=IA_WKEY[c];w[k]=(w[k]?w[k]+' ':'')+t.trim()});
 if(/^\d{1,3}$/.test(w.note)){w.brk=w.note;w.note=''}   // 故障その他の欄が数字だけなら、故障ナンバー
 return w};
const iaItem=l=>{const tk=iaTok(l);if(!tk.length||tk[0].p!==0)return null;
 const rest=tk.slice(1).map(x=>x.t.trim()),nums=rest.filter(t=>/^-?[\d,]+(?:\.\d+)?$/.test(t)),text=rest.filter(t=>!nums.includes(t));
 const it={n:tk[0].t.trim(),unit:'',qty:1,price:'',note:text.join(' ')};
 if(nums.length>=3){it.unit=nums[0];it.qty=nums[1];it.price=nums[2]}else if(nums.length===2){it.qty=nums[0];it.price=nums[1]}else if(nums.length===1)it.qty=nums[0];
 return it};
function fromIachara(txt){
 const lines=String(txt==null?'':txt).replace(/^\uFEFF/,'').replace(/\r/g,'').split('\n');
 const fi=lines.findIndex(l=>l.trim()!=='');if(fi<0)return null;
 const hm=lines[fi].normalize('NFKC').match(/^\s*いあきゃらテキスト\s*([67])\s*版/);if(!hm)return null;
 const s=mkSheet(+hm[1]),six=s.ver===6;
 // 【見出し】ごとに分ける(【メモ】から後ろは、全部メモ。メモの中の【…】で、区切らない)
 const secs=[];let cur=null;
 for(let i=fi+1;i<lines.length;i++){const l=lines[i],m=(cur&&cur.name==='メモ')?null:l.match(/^【(.+?)】\s*$/);if(m){cur={name:m[1],lines:[]};secs.push(cur)}else if(cur)cur.lines.push(l)}
 const sec=nm=>secs.find(x=>x.name===nm),lns=nm=>(sec(nm)||{lines:[]}).lines;
 // 基本情報(1行に「年齢: 25 / 性別: 男」のように並ぶ)
 const kre=new RegExp('('+IA_BASIC.map(x=>x[0]).concat(['タグ']).join('|')+')\\s*[:：]','g');
 lns('基本情報').forEach(l=>{const ms=[...l.matchAll(kre)];ms.forEach((m,j)=>{const v=l.slice(m.index+m[0].length,j+1<ms.length?ms[j+1].index:l.length).replace(/\s*\/\s*$/,'').trim();const f=IA_BASIC.find(x=>x[0]===m[1]);if(!f)return;
  if(f[1]==='name'){const nm=v.match(/^(.*?)\s*[(（][^)）]*[)）]\s*$/);s.basic.name=nm?nm[1].trim():v}else if(v!==''||!s.basic[f[1]])s.basic[f[1]]=v})});
 // 能力値
 const ar=/^(STR|CON|POW|DEX|APP|SIZ|INT|EDU|HP|MP|正気度|SAN|IDE|アイデア|アイディア|幸運|LUCK|知識)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s*$/;
 const cl=/^(HP|MP|正気度|SAN)\s+(-?\d+)\s*\/\s*(-?\d+)\s*$/;const rows={},curv={};
 lns('能力値').forEach(l=>{const t=l.trim();let m=t.match(ar);
  if(m){const k=m[1],a={cur:+m[2],base:+m[3],add:+m[4],tmp:+m[5]};if(AB.includes(k)){s.ab[k]=a.base;s.abAdd[k]=a.add;s.abTmp[k]=a.tmp}
   else if(IA_DV[k]){const d=IA_DV[k];s.dv[d]={a:a.add,t:a.tmp};rows[d]=a;if(d==='LUCK'&&!six)s.luck=a.base}return}
  if((m=t.match(cl)))curv[IA_DV[m[1]]]={cur:+m[2],max:+m[3]}});
 autoInit(s);   // 回避・母国語の初期値は、能力値から決まる。技能を入れる前に決めておく
 // 技能
 let cat='その他';const used=new Set(),kr=/^(.+?)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s+(-?\d+)\s*$/;
 lns('技能値').forEach(l=>{const t=l.trim();const hm2=t.match(/^『(.+?)』$/);if(hm2){cat=IA_CAT[hm2[1]]||'その他';return}
  const m=t.match(kr);if(!m||m[1]==='技能名')return;
  const name=m[1].trim(),r=+m[2],v=+m[3],job=+m[4],int=+m[5],grow=+m[6],oth=+m[7];
  let row=s.skills.find(k=>!used.has(k)&&nk(fullName(k))===nk(name));
  if(!row){const sp=splitName(name);
   if(sp.sub){row=s.skills.find(k=>!used.has(k)&&k.n===sp.n&&!k.sub&&!k.add);if(row)row.sub=sp.sub}   // 「芸術(影の海)」は、名前の無い「芸術」の行に入れる
   else row=stdBase(s,name,used)}   // 「運転」は、標準の「運転(自動車)」の行に入れる(名前は、書かれたまま「運転」)
  if(row)used.add(row);
  if(row&&!row.add){row.job=job;row.int=int;row.grow=grow;row.other=oth;row.tmp=0;row.other+=r-tot(row)}   // 標準の技能。初期値は固定なので、合計に合うよう、差は「その他」に入れる
  else{const sp=splitName(name),k={...sp,cat,init:v,job,int,grow,tmp:0,other:oth,tot:null,auto:'',add:true};k.other+=r-tot(k);s.skills.push(k)}});   // 標準にない技能は、足す(区分は、書かれた区分)
 // HP・MP・SAN(上限は計算。ファイルの値と違えば、手で決めた値なので、ファイルの値を使う)
 s.auto={hp:true,mp:true,san:true};const c=applyAuto(s);
 if(rows.HP&&rows.HP.cur!==c.hpMax){s.auto.hp=false;s.hp.max=rows.HP.cur}
 if(rows.MP&&rows.MP.cur!==c.mpMax){s.auto.mp=false;s.mp.max=rows.MP.cur}
 if(curv.SAN&&curv.SAN.max!==c.sanMax){s.auto.san=false;s.san.max=curv.SAN.max}
 s.hp.cur=curv.HP?curv.HP.cur:s.hp.max;s.mp.cur=curv.MP?curv.MP.cur:s.mp.max;s.san.cur=curv.SAN?curv.SAN.cur:Math.min(c.sanInit,s.san.max);
 // 武器・装備
 lns('武器').forEach(l=>{if(l.trim()===''||/^名前\s+成功率/.test(l.trim()))return;const w=iaWeapon(l);if(w)s.weapons.push(w)});
 lns('冒険の装備とその他の所持品').forEach(l=>{if(l.trim()===''||/^名称\s+単価/.test(l.trim()))return;const it=iaItem(l);if(it)s.items.push(it)});
 // 収入と財産
 const mk={'収入':'income','手持ち現金':'hand','預金':'bank','個人資産':'assets','不動産':'real'};
 lns('収入と財産').forEach(l=>{const m=l.trim().match(/^(収入|手持ち現金|預金|個人資産|不動産)\s*[:：]\s*(.*)$/);if(m)s.money[mk[m[1]]]=m[2].trim()});
 // 新たに得た知識・経験: 〈見出し〉の下に、[名前] と、その備考(次の[名前]・〈見出し〉まで)
 let kind=null,ent=null;
 const flush=()=>{if(ent&&kind&&ent.n){const note=ent.lines.map(x=>x.trim()).filter(Boolean).join(' ');const o={n:ent.n,note};if(kind==='spells')o.kind='魔導書';s[kind].push(o)}ent=null};
 lns('新たに得た知識・経験').forEach(l=>{const t=l.trim();let m=t.match(/^〈(.+?)〉$/);
  if(m){flush();kind=/魔導書|呪文|アーティファクト/.test(m[1])?'spells':/超自然|遭遇/.test(m[1])?'entities':/シナリオ/.test(m[1])?'scenarios':null;return}
  if((m=t.match(/^\[(.+?)\]$/))&&kind){flush();ent={n:m[1].trim(),lines:[]};return}
  if(ent)ent.lines.push(l)});flush();
 // メモ・そのほかの見出し(知らない見出しは、経歴に、見出しごと入れる=なくさない)
 s.bg.memo=lns('メモ').join('\n').replace(/\s+$/,'');
 const known=['基本情報','アイコン','能力値','技能値','武器','冒険の装備とその他の所持品','収入と財産','新たに得た知識・経験','メモ'];
 s.bg.history=secs.filter(x=>!known.includes(x.name)).map(x=>'【'+x.name+'】\n'+x.lines.join('\n').replace(/^\n+|\s+$/g,'')).filter(t=>/\S\s*$/.test(t.replace(/^【.*】\n?/,''))).join('\n\n');
 return s}

// ================= 自動判別 =================
function detectFormat(text){const t=String(text==null?'':text).normalize('NFKC').trim();if(!t)return '';
 if(/^いあきゃらテキスト\s*[67]\s*版/.test(t))return 'iachara';
 if(t[0]==='{'||t[0]==='[')return 'coco';
 if(/^\s*(?:STR|CON|POW|DEX|APP|SIZ|INT|EDU)\b.*\bv-?\d+\s*a-?\d+\s*t-?\d+/im.test(t)&&/^[67]\s*版?\s*$/m.test(t))return 'own';
 if(/^\s*CCB?<=\d+/im.test(t))return 'chabare';return ''}
// 戻り: {sheet, format} か null。ココフォリア・チャバレには版が書かれていないので、ver(6か7)で決める。独自方式・いあきゃらテキストは、書かれた版
function importAny(text,ver){const f=detectFormat(text);let s=null;
 if(f==='coco')s=fromCoco(text,ver);else if(f==='own')s=fromOwn(text);else if(f==='chabare')s=fromChabare(text,ver);else if(f==='iachara')s=fromIachara(text);
 return s?{sheet:s,format:f}:null}

return {palette,fromChabare,toCoco,fromCoco,ownExport,fromOwn,fromIachara,detectFormat,importAny};})();
M['sheets']=(function(){
// 探索者シート: 作成・編集・ココフォリア連携・ダイス/チャットへの反映
const {S,save:saveDice}=M['dice-core'];
const {tot,calc,guessAuto,applyAuto,fillCurrent,SPECIAL,splitName,fullName,setTotal,allocateUnexplained,isVisible,parseRemote,planSync,claimUnowned,AB,abv,SK,CATS,mkSheet,autoInit,normalizeSheet}=M['sheet-calc'];
const {palette,toCoco,ownExport,importAny}=M['sheet-io'];
const {configured,database}=M['net'];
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
function syncToDice(){load();const act=S.lib[S.active];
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
function init(){load();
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

return {syncToDice,init};})();
M['line']=(function(){
// LINEボットとの連携(マイページの「LINEボットと連携」)
// 流れ: ①ここで「連携コードを発行」→ Firebase の linkCodes/<コード> に {uid, exp} を置く
//       ②LINEのボットに、1対1のトークで「連携 コード」と送る → ボット(line-bot/Firebase.gs)がコードを確かめ、結びつけて、users/<uid>/linked を true にする
//       ③連携中は、LINEで変えた HP・MP・SAN などが、サイトのキャラシに入る。開いている間は、一定の間隔でサイトも取り込み直す(sheets.js の 'sheets:refresh')
// 解除: users/<uid>/linked を false にする(ルール上、サイトから書けるのは false だけ)。ボット側は、数分以内に止まる
const {configured,database}=M['net'];
const $=i=>document.getElementById(i);
const uidNow=()=>{try{const a=JSON.parse(localStorage.getItem('coc_account')||'null');return a&&typeof a.uid==='string'?a.uid:''}catch(e){return ''}};
const ALPHA='ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // 紛らわしい文字(0 O 1 I L)を除く。ルールの /^[A-Z2-9]{6}$/ に合う
const CODE_MS=570000;   // 約9.5分。ルールは「いまから700秒以内」。端末の時計が少しずれていても通るよう、10分より短くしてある
const LIVE_MS=20000;    // 連携中、サイトのキャラシを取り込み直す間隔
const POLL_MS=4000;     // コードを発行したあと、連携できたかを見に行く間隔
function makeCode(){const a=new Uint32Array(6),c=globalThis.crypto;if(c&&c.getRandomValues)c.getRandomValues(a);else for(let i=0;i<6;i++)a[i]=Math.floor(Math.random()*4294967296);return Array.from(a,v=>ALPHA[v%ALPHA.length]).join('')}
let linked=false,lastCode='',codeT=0,pollT=0,liveT=0,endAt=0,busy=false;
const say=(t,bad)=>{const m=$('lineMsg');if(!m)return;m.textContent=t||'';m.style.color=bad?'var(--bad,#c33)':''};
const errText=e=>e&&e.code==='PERMISSION_DENIED'?'許可されませんでした。Firebaseのルールが、最新(firebase-rules.json)になっているか確認してください。':'通信できませんでした。もう一度試してください。';
function stopCode(){clearInterval(pollT);clearInterval(codeT);pollT=codeT=0;$('lineCodeBox').hidden=true}
function setLinked(b){linked=!!b;
 $('lineState').textContent=linked?'連携中です。LINEでキャラを使うと、判定はこのサイトのキャラシの最新の値で行い、HP・MP・SANの増減もキャラシに反映されます。LINEで使うキャラは、LINEで「履歴」と送ると見られます。':'サイトのキャラシを、LINEのダイスボットでも使えます。連携すると、判定はサイトの最新のキャラシで行い、HP・MP・SANの増減もサイトに反映されます。';
 $('lineIssue').textContent=linked?'別のLINEを連携するコードを発行':'連携コードを発行';$('lineUnlink').hidden=!linked;
 clearInterval(liveT);liveT=0;if(linked)liveT=setInterval(live,LIVE_MS)}
function live(){if(!linked||!uidNow())return;if(typeof document.visibilityState==='string'&&document.visibilityState!=='visible')return;document.dispatchEvent(new CustomEvent('sheets:refresh'))}   // 画面が見えているときだけ
async function refresh(){const u=uidNow();$('lineBox').hidden=!(u&&configured());if(!u||!configured()){setLinked(false);stopCode();return}
 try{const d=await database();const v=(await d.ref('users/'+u+'/linked').once('value')).val();if(uidNow()===u)setLinked(v===true)}catch(e){}}
async function poll(){const u=uidNow();if(!u)return;
 try{const d=await database();const v=(await d.ref('users/'+u+'/linked').once('value')).val();
  if(v===true){stopCode();setLinked(true);say('連携しました。LINEで「履歴」と送ると、サイトのキャラシが並びます。');live()}}catch(e){}}
function tick(){const left=Math.max(0,Math.ceil((endAt-Date.now())/1000));if(left<=0){stopCode();say('コードの期限が切れました。もう一度、発行してください。');return}
 $('lineLeft').textContent='残り '+Math.floor(left/60)+':'+String(left%60).padStart(2,'0')}
async function issue(){const u=uidNow();if(!u||busy)return;busy=true;$('lineIssue').disabled=true;say('');
 try{const d=await database();
  if(lastCode){try{await d.ref('linkCodes/'+lastCode).remove()}catch(e){}lastCode=''}   // 前のコードは、使えないようにする
  const code=makeCode();await d.ref('linkCodes/'+code).set({uid:u,exp:Date.now()+CODE_MS});
  lastCode=code;endAt=Date.now()+CODE_MS;$('lineCode').textContent=code;$('lineCodeBox').hidden=false;
  clearInterval(codeT);clearInterval(pollT);tick();codeT=setInterval(tick,1000);pollT=setInterval(poll,POLL_MS)}
 catch(e){say(errText(e),true)}finally{busy=false;$('lineIssue').disabled=false}}
async function unlink(){const u=uidNow();if(!u||busy)return;if(typeof confirm==='function'&&!confirm('LINEボットとの連携を解除しますか?\n(LINEに取り込んだキャラは、LINEにそのまま残ります。サイトとは同期されなくなります)'))return;
 busy=true;try{const d=await database();await d.ref('users/'+u+'/linked').set(false);stopCode();setLinked(false);say('連携を解除しました。LINE側は、数分以内に止まります。')}catch(e){say(errText(e),true)}finally{busy=false}}
function init(){if(!$('lineBox'))return;
 $('lineIssue').addEventListener('click',issue);$('lineUnlink').addEventListener('click',unlink);
 document.addEventListener('account:change',()=>{stopCode();say('');lastCode='';refresh()});
 document.addEventListener('view',e=>{if(e.detail==='mypage')refresh()});
 if(typeof document.addEventListener==='function')document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')live()});
 refresh()}

return {CODE_MS,LIVE_MS,POLL_MS,makeCode,init};})();
M['dice-view']=(function(){
const {handle,S,cur,save,statMax,statCur}=M['dice-core'];
const {renderHelp}=M['help'];
const {checkFumble}=M['san-meter'];
const {fullName,avatarSpec,avatarNode,ownImg}=M['profile'];
const {tweenNum}=M['motion'];
const {ROLL_MS}=M['motion'];
const $=i=>document.getElementById(i);
const AB=['STR','CON','POW','DEX','APP','SIZ','INT','EDU'];
// 自分の入力には、チャットと同じ「アイコン 表示名(探索者の名前)」を付ける
function add(cls,t,who){const d=document.createElement('div');d.className='msg '+cls+' msg-in';d.textContent=t;   // 新しい発言・出目は、ふわっと出る(結果の文字は変えない)
 if(who){const w=document.createElement('div');w.className='who';w.textContent=who;w.prepend(avatarNode(avatarSpec(),{img:ownImg(),cls:'av-sm'}));d.prepend(w)}
 $('dlog').append(d);$('dlog').scrollTop=1e9;if(who&&window.lucide&&window.lucide.createIcons)window.lucide.createIcons()}
// ダイスの結果: 先に「振った人の名前 + ダイスを振っています…」を出し、少し間をおいて結果にする(すぐ返ると、誰の結果か分かりにくいため。名前は、結果のところに付ける)
function roll(r,who,done){const d=document.createElement('div');d.className='msg bot msg-in';
  const w=document.createElement('span');w.className='res-who';w.textContent=who+' の結果';
  const b=document.createElement('div');b.className='rolling';b.textContent='ダイスを振っています…';
  d.append(w,b);$('dlog').append(d);$('dlog').scrollTop=1e9;
  setTimeout(()=>{b.className='res-body';b.textContent=r;$('dlog').scrollTop=1e9;if(done)done()},ROLL_MS)}
function fillPc(){const s=$('dpc');s.textContent='';s.add(new Option('指定なし',-1));S.lib.forEach((c,i)=>s.add(new Option(c.name,i)));s.value=S.active}
function stat(){const b=$('dstat'),c=cur();b.textContent='';if(!c){b.textContent='探索者を選ぶか、「登録」で駒出力を貼ると使えます';return}
 const mx=statMax(c);['HP','MP','SAN'].forEach(k=>{const v=statCur(c,k),s=document.createElement('span');tweenNum(s,'dstat:'+(c.name||'')+':'+k,v,x=>k+' '+(x===undefined?'?':x)+(mx[k]===undefined?'':'/'+mx[k]));b.append(s)})}
// 能力値の表示値(6版は値、7版は%値)
function abil(c,k){const v=c.skills[k+'×5'];return v===undefined?undefined:(c.ver===7?v:v/5)}
function ref(){const box=$('dref'),c=cur();box.textContent='';
 if(!c){box.textContent='探索者を選ぶと、能力値と技能値がここに表示されます。';return}
 const ab=document.createElement('div');ab.className='ab';
 AB.forEach(k=>{const v=abil(c,k);if(v===undefined)return;const s=document.createElement('span'),b=document.createElement('b');b.textContent=v;s.append(k+' ',b);ab.append(s)});
 const f=document.createElement('input');f.placeholder='技能を絞り込む';f.setAttribute('aria-label','技能を絞り込む');
 const list=document.createElement('div');list.className='sklist';
 const draw=()=>{list.textContent='';const q=f.value.trim().toUpperCase();
  Object.keys(c.skills).filter(k=>!/×5$/.test(k)&&(!q||k.toUpperCase().includes(q))).forEach(k=>{const r=document.createElement('div'),a=document.createElement('span'),v=document.createElement('span');r.className='r';a.textContent=k;v.textContent=c.skills[k];r.append(a,v);list.append(r)})};
 f.addEventListener('input',draw);draw();box.append(ab,f,list)}
const closeMobile=()=>{if(innerWidth<=760){$('dice-layout').classList.remove('open');document.body.classList.remove('drawer')}};
function exec(v){add('me',v,fullName());
 if(v.toLowerCase()==='help'){$('dice-layout').classList.add('open');return}
 const r=handle(v);checkFumble(v,r);   // 計算・保存は、すぐ。見せるのだけ、少し間をおく
  if(r===null){add('bot','コマンドが見つかりません。右の「ツール」から入力サポートとコマンド一覧を開けます。');stat();ref();return}
  roll(r,fullName(),()=>{stat();ref()})}
function send(){const v=$('dinp').value.trim();if(!v)return;$('dinp').value='';exec(v)}
// 入力サポート: 型をセットしてカーソルを末尾に / 組み立てたコマンドをそのまま実行
function use(p){const i=$('dinp');i.value=p;closeMobile();i.focus();try{i.setSelectionRange(p.length,p.length)}catch(e){}}
function run(c){closeMobile();exec(c)}
function init(){renderHelp($('helpDice'),{use,run});fillPc();stat();ref();
 document.addEventListener('view',e=>{if(e.detail==='dice'){fillPc();stat();ref()}});
 $('dpc').addEventListener('change',e=>{S.active=+e.target.value;save();stat();ref()});
 $('dsend').addEventListener('click',send);
 $('dinp').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send()}})}

return {init};})();
M['chat']=(function(){
const {handle,S,cur,save,statMax,statCur}=M['dice-core'];
const {renderHelp}=M['help'];
const {checkFumble}=M['san-meter'];
const {configured,roomId,connect,send:netSend}=M['net'];
const {ROLL_MS}=M['motion'];
const {isTouch,autoGrow}=M['motion'];
const {displayName,fullName,avatarSpec,avatarNode,publicUid,fetchAvatars,setProfile,myId,ownImg,canImage,showProfile}=M['profile'];
const {abyssEntry,firstEntry,startEvent,startSystem,startSelf,startTamper,selfSan,selfRoom,onRoll}=M['abyss'];
const {tweenNum}=M['motion'];
const $=i=>document.getElementById(i);
let key=null,nick='',roomLabel='',ak=null,sk=null;   // sk: 自分の記録の部屋のキー(SANコマンドがサイトのSANを動かす)   // ak: ABYSS 部屋のキー(完結編イベント用)
function hash(s){let x=5381;for(const c of s)x=((x<<5)+x+c.charCodeAt(0))>>>0;return x.toString(36)}
// ---- 端末をまたぐ共有(js/firebase-config.js に設定があるときだけ。物語の部屋は共有しない) ----
let netOff=null,netKey=null,netId=null,netVer=0;
let fresh=true,shownKey='',shownLast='';   // fresh: 部屋を開いた直後(最初の描画は、必ず末尾から)
   // 前に描いた部屋と、その最後の発言のid(新しく増えた発言だけを、ふわっと出すため)
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
function setNet(st){const e=$('netState');e.textContent=st==='ok'?'リアルタイム共有中':st==='connecting'?'共有: 接続中…':st==='err'?'共有できません(この端末だけに保存されます)':'';e.dataset.st=st}
function stopShare(){netVer++;if(netOff){netOff();netOff=null}netKey=null;netId=null;setNet('')}
async function startShare(k,spec){stopShare();if(!configured())return;const ver=netVer;setNet('connecting');
 let id;try{id=spec.open?'open':await roomId(spec.n,spec.p)}catch(e){if(ver===netVer)setNet('err');return}
 if(ver!==netVer||key!==k)return;netKey=k;netId=id;
 netOff=connect(id,m=>mergeIn(k,m),st=>{if(ver===netVer)setNet(st)})}
// 届いたメッセージを、この端末の保存に取り込む(IDで重複を防ぎ、サーバー時刻の順に並べる)
function mergeIn(k,m){const a=msgsOf(k),j=a.findIndex(x=>x.i===m.i);
 if(j>=0){if(a[j].ts===m.ts)return;a[j].ts=m.ts}else a.push({u:m.u||'',n:m.n,t:m.t,r:m.r||'',a:m.a||'',p:m.p||'',i:m.i,ts:m.ts});
 a.sort((x,y)=>(x.ts||0)-(y.ts||0));
 try{localStorage.setItem('coc_chat_'+k,JSON.stringify(a.slice(-300)))}catch(e){}if(key===k)render()}
function msgs(){return msgsOf(key)}
function msgsOf(k){try{return JSON.parse(localStorage.getItem('coc_chat_'+k)||'[]')}catch(e){return[]}}
function putTo(k,m){const a=msgsOf(k);a.push(m);try{localStorage.setItem('coc_chat_'+k,JSON.stringify(a.slice(-300)))}catch(e){}if(key===k)render()}
function put(m){const pu=publicUid();m={...m,a:avatarSpec(),...(pu?{p:pu}:{}),i:uid(),ts:Date.now()};putTo(key,m);if(netId&&netKey===key)netSend(netId,m).catch(()=>setNet('err'))}   // 共有中の部屋なら、相手にも送る(物語の演出の発言は putTo で直接書くので、共有されない)
function myName(){return fullName()}   // 表示名(使っている探索者の名前。選んでいなければ KP)
function hhmm(ts){const d=new Date(ts);return String(d.getHours()).padStart(2,'0')+':'+String(d.getMinutes()).padStart(2,'0')}
// LINE風: 相手のメッセージは「左にアイコン・上に名前・吹き出し・横に時刻」、自分のは右寄せの吹き出し。演出・システムのメッセージ(c付き)は従来の枠
// 何番目から新しい発言か。部屋を開いたときの最初の描画は動かさない / 前が空だったら全部が新しい / 見つからなければ動かさない
// 結果を見せるまでの「間」: 新しく届いた(送った)出目は、少しのあいだ「ダイスを振っています…」と名前だけ見せる。他の人の発言が間に入っても、誰の結果か分かるように、結果の上に名前を付ける
const rollAt=new Map();   // 発言のid -> 結果を見せる時刻
function rollLeft(m,isNew){if(!m.r||!m.i)return 0;let t=rollAt.get(m.i);
  if(t===undefined){if(!isNew)return 0;if(rollAt.size>500)rollAt.clear();t=Date.now()+ROLL_MS;rollAt.set(m.i,t);setTimeout(()=>{rollAt.set(m.i,0);if(key)render()},ROLL_MS+40)}   // 鳴ったら、時計のずれに関係なく、必ず結果を見せる
  return Math.max(0,t-Date.now())}
function newFrom(ms){if(shownKey!==key)return ms.length;if(!shownLast)return 0;const j=ms.findIndex(x=>x.i===shownLast);return j<0?ms.length:j+1}
function clk(el,f){el.classList.add('clk');el.tabIndex=0;el.setAttribute('role','button');el.setAttribute('aria-label','プロフィールを見る');el.addEventListener('click',f);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();f()}})}   // 名前・アイコンを押すとプロフィールが開く
 function render(){const box=$('clog');
 const sameRoom=!fresh&&shownKey===key,sh0=box.scrollHeight,st0=box.scrollTop,ch0=box.clientHeight;   // 読んでいる途中の位置を覚える(再描画で、末尾へ飛ばされないように)
 box.textContent='';const ms=msgs(),from=newFrom(ms);
 fetchAvatars(ms.map(m=>m.p).filter(Boolean));   // 公開されている相手の画像を、まとめて取りに行く(読み込めたら描き直す)
 ms.forEach((m,idx)=>{const mine=m.u===myId()||m.u===nick,plain=!m.c&&!!m.n;
  const d=document.createElement('div');d.className='msg'+(plain?' line '+(mine?'me':'them'):(mine?' me':''))+(m.c?' '+m.c:'')+(idx>=from?' msg-in':'');
  if(plain){
   const av=mine?avatarNode(avatarSpec(),{img:canImage()?ownImg():'',cls:'av-msg'}):avatarNode(m.a,{uid:m.p,cls:'av-msg'});clk(av,()=>showProfile(mine?{mine:true}:{uid:m.p,spec:m.a,name:m.n}));d.append(av);   // 自分は、いまのマイページのアイコン(変えたら過去の発言にも反映)。相手は発言に付いた指定+公開されている画像
   const col=document.createElement('div');col.className='bcol';
   if(!mine){const w=document.createElement('div');w.className='who';w.textContent=m.n;clk(w,()=>showProfile({uid:m.p,spec:m.a,name:m.n}));col.append(w)}
   const row=document.createElement('div');row.className='brow';
   const bub=document.createElement('div');bub.className='bub';bub.textContent=m.t;
   if(m.r){const left=rollLeft(m,idx>=from),r=document.createElement('div'),w=document.createElement('span'),b=document.createElement('div');r.className='res';
     w.className='res-who';w.textContent=m.n+' の結果';b.className=left?'rolling':'res-body';b.textContent=left?'ダイスを振っています…':m.r;r.append(w,b);bub.append(r)}
   row.append(bub);
   if(typeof m.ts==='number'){const tm=document.createElement('small');tm.className='time';tm.textContent=hhmm(m.ts);row.append(tm)}
   col.append(row);d.append(col)
  }else{
   const t=document.createElement('div');t.textContent=m.t;
   if(m.n){const w=document.createElement('div');w.className='who';w.textContent=m.n;d.append(w)}d.append(t);
   if(m.r){const r=document.createElement('div');r.className='res';r.textContent=m.r;d.append(r)}
  }
  box.append(d)});
 shownKey=key;shownLast=ms.length?(ms[ms.length-1].i||''):'';
 const lastMine=ms.length>0&&ms[ms.length-1].u===myId(),reading=sameRoom&&!lastMine&&[sh0,st0,ch0].every(v=>typeof v==='number')&&sh0-st0-ch0>=80;   // 上のほうを読んでいる(末尾から80px以上上)ときは、新しい発言や結果の表示で、位置を動かさない。自分が送ったときと、部屋を開いたときは、末尾へ
 box.scrollTop=reading?st0:1e9;fresh=false;if(window.lucide&&window.lucide.createIcons)window.lucide.createIcons()}
function enter(k,label,spec){fresh=true;nick=($('nick').value.trim()||displayName()).slice(0,20);if(nick!==displayName())setProfile({name:nick});try{localStorage.setItem('coc_nick',nick)}catch(e){}key=k;roomLabel=label;
 $('gate').hidden=true;$('chat-layout').hidden=false;$('roomLabel').textContent=label;render();side();if(spec)startShare(k,spec);else stopShare()}
function side(){const sel=$('pc');sel.textContent='';const o0=new Option('キャラなし / KP',-1);sel.add(o0);S.lib.forEach((c,i)=>sel.add(new Option(c.name,i)));sel.value=S.active;vit();skills()}
function vit(){const box=$('vitals');box.textContent='';const c=cur();if(!c){return}const mx=statMax(c);
 const amt=document.createElement('input');amt.value='1';amt.setAttribute('aria-label','増減量(1d3も可)');amt.style.cssText='width:90px;margin:6px 10px';
 ['HP','MP','SAN'].forEach(k=>{const row=document.createElement('div');row.className='vit';const s=document.createElement('span');const v=statCur(c,k);tweenNum(s,'vit:'+(c.name||'')+':'+k,v,x=>k+' '+(x===undefined?'?':x)+(mx[k]===undefined?'':'/'+mx[k]));   // 値が変わったときは、前の値から数え直す
  [['−','-'],['＋','+']].forEach(([l,op])=>{const b=document.createElement('button');b.className='ghost';b.textContent=l;b.addEventListener('click',()=>{const r=handle(k.toLowerCase()+op+(amt.value.trim()||'1'));put({u:myId(),n:myName(),t:k+' '+op+amt.value,r:r||'変更できませんでした'});vit();skills()});row.append(b)});
  row.prepend(s);box.append(row)});box.append(amt)}
function skills(){const box=$('skills');box.textContent='';const c=cur();if(!c)return;const f=$('skf').value.trim().toUpperCase();
 Object.keys(c.skills).filter(k=>!/×5$/.test(k)&&(!f||k.toUpperCase().includes(f))).forEach(k=>{const b=document.createElement('button');const a=document.createElement('span'),v=document.createElement('span');a.textContent=k;v.textContent=c.skills[k];b.append(a,v);
  b.addEventListener('click',()=>{$('cinp').value='dd'+k;$('cinp').focus()});box.append(b)})}
function sendText(v){const own=sk&&key===sk?selfSan(v):null;   // 自分の記録の部屋では san-3 などが、サイト側のSANを動かす
 const r=own!==null?own:handle(v);if(own===null)checkFumble(v,r);put({u:myId(),n:myName(),t:v,r:r||''});if(r)setTimeout(()=>{vit();skills()},ROLL_MS);else{vit();skills()}   // HP・SANの表示も、結果を見せるときに合わせる
  if(ak&&key===ak)onRoll(v,r,evApi())}
function send(){const v=$('cinp').value.trim();if(!v)return;$('cinp').value='';$('cinp').style.height='';sendText(v)}   // 送ったら、伸びた入力欄を元の高さへ
function leaveRoom(){$('chat-layout').hidden=true;$('gate').hidden=false;$('ctyp').hidden=true;key=null;ak=null;sk=null;stopShare()}
// 完結編イベント用: 入室した部屋(k)に書き込む。途中で退室していても、別の部屋に混ざらない
function evApi(){const k=key;return{
 post:(n,t,c)=>putTo(k,{u:'\u0000abyss',n,t,c}),
 typing:n=>{if(key!==k)return;const e=$('ctyp');e.hidden=!n;e.textContent=n?n+'が入力しています…':''},
 relabel:(a,b)=>{const m=msgsOf(k).map(x=>x.n===a?{...x,n:b}:x);try{localStorage.setItem('coc_chat_'+k,JSON.stringify(m))}catch(e){}if(key===k)render()},
 leave:()=>{if(key===k)leaveRoom()},
 nick:()=>nick}}
const closeMobile=()=>{if(innerWidth<=760){$('chat-layout').classList.remove('open');document.body.classList.remove('drawer')}};
// 入力サポート: 型を入力欄にセット / 組み立てたコマンドをチャットへ投稿
function use(p){const i=$('cinp');i.value=p;closeMobile();i.focus();try{i.setSelectionRange(p.length,p.length)}catch(e){}}
function run(c){closeMobile();sendText(c)}
// 物語の部屋(ABYSS / SYSTEM)のログの作り直し。「物語のリセット」と「分岐点に戻る」から呼ばれる
// detail: { 部屋名: [その地点までに届いているメッセージ…] }  空配列ならログを空にする。入室中なら退室させる
const STORY_ROOMS={ABYSS:'1928',SYSTEM:'1927'};
function rebuildRooms(map){Object.keys(map).forEach(name=>{const k='p:'+hash(name+'\u0000'+STORY_ROOMS[name]);
  try{localStorage.setItem('coc_chat_'+k,JSON.stringify((map[name]||[]).map(m=>({u:'\u0000abyss',...m}))))}catch(e){}
  if(key===k)leaveRoom()});
 const e=document.getElementById('ctyp');if(e)e.hidden=true}
document.addEventListener('abyss:reset',()=>rebuildRooms({ABYSS:[],SYSTEM:[]}));
document.addEventListener('abyss:rooms',e=>rebuildRooms((e&&e.detail)||{}));
function init(){renderHelp($('helpChat'),{use,run});{const dn=displayName();$('nick').value=dn==='名無し'?'':dn}document.addEventListener('avatar:loaded',()=>{if(key)render()});document.addEventListener('profile:change',()=>{const dn=displayName();$('nick').value=dn==='名無し'?'':dn});
 $('goPrivate').addEventListener('click',()=>{const n=$('rname').value.trim(),p=$('rpass').value;if(!n||!p){alert('ルーム名とパスワードを入力してください');return}
  const ab=abyssEntry(n,p);$('rname').value='';$('rpass').value='';   // 入力欄は空に戻す(ブラウザの保存・自動入力の対象にしない)
  if(ab==='first'){firstEntry();return}   // 初回の「ABYSS」は、演出を経て隠しページへ
  const sysRoom=ab==='sys'||ab==='sys-again'||ab==='tamper';const [nn,pp]=sysRoom?['SYSTEM','1927']:ab==='self'?selfRoom():ab?['ABYSS','1928']:[n,p];enter('p:'+hash(nn+'\u0000'+pp),'個室: '+nn,ab?null:{n:nn,p:pp});ak=ab==='event'?key:null;sk=ab==='self'?key:null;if(ab==='event')startEvent(evApi());if(ab==='sys')startSystem(evApi());if(ab==='tamper')startTamper(evApi());if(ab==='self')startSelf(evApi())});
 $('goOpen').addEventListener('click',()=>enter('open','オープンチャット',{open:true}));
 $('leave').addEventListener('click',leaveRoom);
 $('pc').addEventListener('change',e=>{S.active=+e.target.value;save();vit();skills()});$('skf').addEventListener('input',skills);
 $('csend').addEventListener('click',send);$('cinp').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing&&!isTouch()){e.preventDefault();send()}});   // パソコン: Enterで送信(Shift+Enterで改行)。スマホ(タッチ操作)は、Shift+Enter が無いので、Enterは改行、送信はボタン
 autoGrow($('cinp'));
 window.addEventListener('storage',e=>{if(key&&e.key==='coc_chat_'+key)render()});
 document.addEventListener('view',e=>{if(e.detail==='chat'&&key)side()})}

return {init};})();
M['recruit']=(function(){
// 卓募集メーカー。入力内容はリアルタイムでプレビューに反映される。
const $=i=>document.getElementById(i);
const VERS=[{k:'7',label:'新クトゥルフ神話TRPG（7版）'},{k:'6',label:'クトゥルフ神話TRPG（6版）'},{k:'both',label:'6版・7版どちらも可'}];
const TAGS=['初心者歓迎','RP重視','推理・探索','戦闘あり','ロスト率低','ロスト率高','茶番あり','重厚シリアス','秘匿HOあり'];
const FIELDS=[['rcTitle','scenario'],['rcDate','date'],['rcTime','time'],['rcReg','reg'],['rcStyle','style'],['rcSkills','skills'],['rcNote','note']];
const F={ver:'7',scenario:'',date:'',time:'',reg:'',style:'',skills:'',tags:[],note:''};
let pending=null,verBtns=[],tagBtns=[];
// シナリオ一覧の「このシナリオで募集文を作る」から呼ばれる。次に募集メーカーを開いたときに自動入力される
function setPrefill(o){pending=o}
// 定型文の組み立て。空欄は「未定」(推奨技能は「特になし」)。雰囲気は選んだものだけ、備考は空なら行ごと省略
function buildText(f){const t=s=>(s||'').trim()||'未定',v=VERS.find(x=>x.k===f.ver)||VERS[0];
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
function init(){
 VERS.forEach(v=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=v.label;b.setAttribute('role','radio');b.addEventListener('click',()=>{F.ver=v.k;paint()});$('rcVerBtns').append(b);verBtns.push([v.k,b])});
 TAGS.forEach(t=>{const b=document.createElement('button');b.type='button';b.className='chip';b.textContent=t;b.addEventListener('click',()=>{const i=F.tags.indexOf(t);i>=0?F.tags.splice(i,1):F.tags.push(t);paint()});$('rcTags').append(b);tagBtns.push([t,b])});
 FIELDS.forEach(([id,k])=>$(id).addEventListener('input',e=>{F[k]=e.target.value;paint()}));
 $('rcCopy').addEventListener('click',copy);
 document.addEventListener('view',e=>{if(e.detail==='recruit'&&pending){applyPrefill(pending);pending=null;paint()}});
 paint()}

return {VERS,TAGS,setPrefill,buildText,init};})();
M['scenarios']=(function(){
// トップページ「遊べるシナリオ」。ここを書き換えるだけで掲載内容を差し替えられます。
//   title  : シナリオ名            vers   : 対応版 [6] / [7] / [6,7]
//   time   : プレイ時間の目安      players: 推奨人数           text: 紹介文
//   skills : 推奨技能(募集メーカーに自動入力される)            url : 配布先ページ(空 or '#' のあいだは「未設定」表示)
// ※ url・time・players・skills は未確認の仮値です。配布ページで確認して差し替えてください。
const {setPrefill}=M['recruit'];
const SCENARIOS=[
 {title:'毒入りスープ',author:'泥紳士',vers:[6,7],time:'約1〜2時間',players:'1〜4人',skills:'目星・聞き耳',
  text:'目覚めると正方形の部屋。机の上には真っ赤なスープが一つ。制限時間つきの脱出を描く短編。',url:''},
 {title:'悪霊の家',author:'',vers:[6,7],time:'約3〜5時間',players:'2〜4人',skills:'図書館・目星・聞き耳',
  text:'幽霊屋敷の謎を調べる、入門向けの定番シナリオ。探索と推理の基本を一通り味わえる。',url:''}];
const $=i=>document.getElementById(i);
const has=u=>u&&u!=='#';
function init(){const box=$('slist');box.textContent='';
 SCENARIOS.forEach(s=>{const a=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p'),m=document.createElement('p'),acts=document.createElement('div');
  h.textContent=s.title;p.textContent=s.text;m.className='meta';
  m.textContent=[s.vers.map(x=>x+'版').join('・'),s.time,s.players,s.author?'作者: '+s.author:''].filter(Boolean).join(' / ');
  acts.className='acts';
  const l=document.createElement(has(s.url)?'a':'span');l.className='mini'+(has(s.url)?'':' off');
  if(has(s.url)){l.href=s.url;l.target='_blank';l.rel='noopener';l.textContent='配布先ページへ'}else{l.textContent='配布先(URL未設定)'}
  const r=document.createElement('button');r.type='button';r.className='mini accent';r.textContent='このシナリオで募集文を作る';
  r.addEventListener('click',()=>{setPrefill({title:s.title,vers:s.vers,time:s.time,skills:s.skills});location.hash='#recruit'});
  acts.append(l,r);a.append(h,p,m,acts);box.append(a)})}

return {SCENARIOS,init};})();
M['san']=(function(){
const {getSan,sanLoss,rollLoss}=M['san-meter'];
const $=i=>document.getElementById(i);
const now=()=>{$('sanNow').textContent=getSan()};
function init(){document.addEventListener('san:change',now);now();
 $('sanroll').addEventListener('click',()=>{const s=getSan(),n=rollLoss(100);$('sdie').textContent=n;
  const r=$('sres');r.textContent='';const sp=document.createElement('span');let loss=0,msg;
  if(s>0&&n<=5){sp.className='ok';msg='クリティカル。何も見なかったことにできた。'}
  else if(s>0&&n<=s){sp.className='ok';msg='成功。まだ正気です。'}
  else if(n>=96){sp.className='ng';msg='ファンブル。最悪の形で目が合った。';loss=rollLoss(10)}
  else{sp.className='ng';msg='失敗。耳鳴りが止まらない。';loss=rollLoss(6)}
  if(loss){const got=sanLoss(loss);msg+=got?' SAN -'+got:''}
  sp.textContent=msg;r.append(sp);now()})}

return {init};})();
M['intro']=(function(){
// 導入演出(英語版)
//  起動ログ → "Press any key to continue . . ." で待機 → tree C:\ 風のコードが高速で流れる
//  → コードは流れたまま画面が暗くなり、完全な暗闇で止まる → ビルドログが流れ、ホームが部品ごとに組み上がる
// 初回アクセスか、設定からの再生時のみ。QUICK START でいつでも即スキップできる。
const KEY='coc_intro';
const LINES=['> Booting investigation terminal...','> Connection to the abyss detected...','> Investigator ID check ........ MISMATCH','> WARNING: Sanity cannot be guaranteed.','> Establishing connection. Do not close your eyes.'];
const LOG=['> npm run build','[1/5] Resolving modules ........ done','[2/5] Compiling css/style.css ... ok','[3/5] Bundling js/bundle.js ..... ok','[4/5] Rendering components ...... ok','[5/5] Linking abyss ............. ok','Build complete. Starting site...'];
// ビルドログの素材
const DIRS=['src/core','src/ui','src/dice','src/chat','src/sheets','src/mythos','assets/fonts','assets/img','lib/vendor','lib/runtime'];
const FILES=['index','dice-core','help','san-meter','sheets','chat','scenarios','recruit','necronomicon','rlyeh','miskatonic','arkham','yog-sothoth','sanity','handout','keeper','investigator','session','theme','kadath'];
const EXT=['.js','.css','.json','.svg','.woff2','.map'];
// 組み上げ(ビルド)演出で順番に現れる部品
const SEL='.sb,.theme,.san-meter,main .view:not([hidden]) :is(.title,.sub,.ext,.card,.sec,.panel,.layout)';
const STREAM=3200;   // キー入力後、暗転が始まるまでの時間(ms)。この間にゆっくり→高速へ加速する
const FADE=2200;     // 暗くなっていく時間。この間もコードは流れ続ける
const HOLD=700;      // 完全な暗闇で止まる時間
const $=i=>document.getElementById(i);
const rnd=n=>Math.floor(Math.random()*n);
let T=[],playing=false,phase='';
const later=(f,ms)=>{T.push(setTimeout(f,ms))};
function mark(){try{localStorage.setItem(KEY,'1')}catch(e){}}
// すぐに終了(QUICK START / Esc)。演出の途中でも即座にホームへ
function finish(){T.forEach(clearTimeout);T=[];playing=false;phase='';mark();const el=$('intro');el.hidden=true;$('qs').hidden=false;el.classList.remove('tree','black','build','fadeout');
 $('introTree').textContent='';$('introBuild').textContent='';$('introHint').hidden=true;
 document.querySelectorAll('.bld').forEach(e=>e.classList.remove('bld','bld-in'));
 document.documentElement.classList.remove('intro-first');document.body.classList.remove('intro-on','building')}
// ビルドログ生成: 処理開始(START/INFO)→ 処理中(RUN/PROG/OK/WARN)の流れ。t は仮想経過時間(ms)
function makeLog(){let i=0,n=0;const total=2048,pick=a=>a[rnd(a.length)];
 const head=[['START','build pipeline v2.4.1 initiated'],['INFO','node v20.11.0 / win32-x64'],['INFO','loading build.config.js'],['INFO','mode = production'],['INFO','cleaning ./dist'],['OK','dist cleaned'],['INFO','resolving '+total+' modules'],['OK',total+' modules resolved'],['START','transform pass 1/3']];
 const ts=t=>{const m=Math.floor(t/60000),s=Math.floor(t%60000/1000),ms=Math.floor(t%1000);return String(m).padStart(2,'0')+':'+String(s).padStart(2,'0')+'.'+String(ms).padStart(3,'0')};
 const path=()=>pick(DIRS)+'/'+pick(FILES)+pick(EXT);
 return t=>{let tag,msg;
  if(i<head.length){[tag,msg]=head[i++]}
  else{n++;const k=((n-1)%total)+1;
   if(n%40===0){tag='PROG';const p=Math.floor(k/total*100);msg='['+'#'.repeat(Math.floor(p/5)).padEnd(20,'.')+'] '+p+'%  transform'}
   else if(n%97===0){tag='WARN';msg='unstable dependency: sanity@0.'+rnd(9)}
   else if(n%53===0){tag='OK';msg='chunk emitted: '+pick(FILES)+pick(EXT)+'  '+(rnd(900)/10+4).toFixed(1)+' kB'}
   else{tag='RUN';msg='processing '+path()+'  ('+String(k).padStart(4,'0')+'/'+total+')'}}
  return '['+ts(t)+'] ['+tag.padEnd(5)+'] '+msg}}
// 最初はゆっくり(約5行/秒)、徐々に追い上げて高速(約500行/秒)になる。暗転が完了するまで止まらない
function runTree(){phase='tree';$('qs').hidden=true;const el=$('intro'),pre=$('introTree'),g=makeLog(),buf=[];el.classList.add('tree');$('introHint').hidden=true;let tv=0,total=0,run=true;
 (function step(){if(!run)return;const p=Math.min(1,tv/3000),delay=Math.round(190*Math.pow(1-p,2)+14),k=1+Math.floor(p*p*7);
  for(let j=0;j<k;j++){buf.push(g(tv+Math.floor(j*delay/k)));total++}if(buf.length>70)buf.splice(0,buf.length-70);
  pre.textContent=buf.join('\n');pre.dataset.n=String(total);tv+=delay;later(step,delay)})();
 later(()=>{el.classList.add('black');later(()=>{run=false;later(build,HOLD)},FADE)},STREAM)}   // 暗転が完了するまで run=true のまま流れ続ける
// ブラックアウトが晴れる: ビルドログが流れ、ページの部品が1つずつ「ビルド」されて現れる
function build(){phase='build';const el=$('intro'),log=$('introBuild'),tg=[...document.querySelectorAll(SEL)],n=tg.length,shown=[];let k=0,li=0,fin=0;
 tg.forEach(e=>e.classList.add('bld'));document.body.classList.add('building');el.classList.add('build');
 const draw=()=>{const p=n?k/n:1,f=Math.round(p*24);log.textContent=shown.join('\n')+'\n['+'#'.repeat(f)+'.'.repeat(24-f)+'] '+Math.round(p*100)+'%'};
 const done=()=>{if(++fin===2)later(()=>{el.classList.add('fadeout');later(finish,800)},800)};
 const rev=()=>{if(k<n){tg[k++].classList.add('bld-in');draw();later(rev,170)}else done()};
 const lg=()=>{if(li<LOG.length){shown.push(LOG[li++]);draw();later(lg,240)}else done()};
 draw();later(rev,300);later(lg,100)}
function ready(){phase='ready';$('introTerm').textContent+='\nPress any key to continue . . . ';$('introHint').hidden=false}
function play(){if(playing)return;playing=true;phase='typing';const el=$('intro'),term=$('introTerm');
 el.hidden=false;$('qs').hidden=false;el.classList.remove('tree','black','build','fadeout');document.body.classList.add('intro-on');term.textContent='';$('introTree').textContent='';$('introBuild').textContent='';$('introHint').hidden=true;el.focus();
 let li=0;
 function line(){if(li>=LINES.length){later(ready,450);return}
  const s=LINES[li++];let i=0;
  (function ch(){term.textContent+=s[i++];
   if(i<s.length)later(ch,14+Math.random()*22);
   else{term.textContent+='\n';later(line,380)}})()}
 later(line,500)}
function init(){
 const go=()=>{if(playing&&phase==='ready')runTree()};
 $('qs').addEventListener('click',finish);
 $('intro').addEventListener('pointerdown',e=>{if(e.target&&e.target.closest&&e.target.closest('#qs'))return;go()});   // クリック / タップ
 document.addEventListener('keydown',e=>{if(!playing)return;
  if(e.key==='Escape'){finish();return}
  if(e.target&&e.target.id==='qs')return;
  if(['Shift','Control','Alt','Meta','CapsLock','Tab'].includes(e.key))return;
  if(phase==='ready'){e.preventDefault();go()}});                                                                   // 何かのキー
 document.addEventListener('intro:play',play);
 let seen=null;try{seen=localStorage.getItem(KEY)}catch(e){}
 if(!seen){if(matchMedia('(prefers-reduced-motion: reduce)').matches){mark();document.documentElement.classList.remove('intro-first')}else play()}}

return {init};})();
M['app']=(function(){
const {LINKS,SITE}=M['config'];
const {initKeyboard}=M['motion'];
const {init:dice}=M['dice-view'];
const {init:chat}=M['chat'];
const {init:account}=M['auth'];
const {init:profile}=M['profile'];
const {init:scn}=M['scenarios'];
const {init:sheets}=M['sheets'];
const {init:line}=M['line'];
const {init:san}=M['san'];
const {init:recruit}=M['recruit'];
const {init:meter,mountControls}=M['san-meter'];
const {init:intro}=M['intro'];
const {init:abyss,isUnlocked}=M['abyss'];
const $=i=>document.getElementById(i);
const VIEWS=['home','dice','sheets','chat','recruit','mypage','abyss'];
const mobile=()=>innerWidth<=760;

// --- テーマ ---
function theme(t){document.documentElement.dataset.theme=t;try{localStorage.setItem('coc_theme',t)}catch(e){}}
let t0=null;try{t0=localStorage.getItem('coc_theme')}catch(e){}
theme(t0||(matchMedia('(prefers-color-scheme: light)').matches?'light':'dark'));
$('theme').addEventListener('click',()=>theme(document.documentElement.dataset.theme==='light'?'dark':'light'));
if(SITE.tabTitle)document.title=SITE.tabTitle;
if(SITE.title){const t=document.querySelector('.title');if(t)t.textContent=SITE.title}
if(SITE.subtitle){const t=document.querySelector('.sub');if(t)t.textContent=SITE.subtitle}
document.querySelectorAll('[data-link]').forEach(a=>{a.href=LINKS[a.dataset.link]||'#'});

// --- 左サイドバー(PC: 細い縦バー⇔幅広 / スマホ: ドロワー) ---
function setSb(open){const b=document.body.classList;open?b.add('sb-open'):b.remove('sb-open');$('sbToggle').setAttribute('aria-expanded',String(!!open));$('mobMenu').setAttribute('aria-expanded',String(!!open))}
const sbOpen=()=>document.body.classList.contains('sb-open');
$('sbToggle').addEventListener('click',()=>setSb(!sbOpen()));
$('mobMenu').addEventListener('click',()=>setSb(true));
$('sbBackdrop').addEventListener('click',()=>setSb(false));

// --- 設定モーダル(中身は #settingsBody に追加していく) ---
function settings(open){$('settings').hidden=!open;if(open)$('stClose').focus()}
$('openSettings').addEventListener('click',()=>{settings(true);if(mobile())setSb(false)});
$('stClose').addEventListener('click',()=>settings(false));
$('settings').addEventListener('click',e=>{if(e.target===$('settings'))settings(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('settings').hidden)settings(false)});

document.addEventListener('intro:play',()=>settings(false));

// --- ツール内のサイドバー(目次・コマンド一覧など) ---
document.addEventListener('click',e=>{const b=e.target.closest('[data-toggle]');if(b){document.getElementById(b.dataset.toggle).classList.toggle('open');document.body.classList.toggle('drawer',document.querySelector('.layout.open')&&innerWidth<=760)}});
$('backdrop').addEventListener('click',()=>{document.querySelectorAll('.layout.open').forEach(l=>l.classList.remove('open'));document.body.classList.remove('drawer')});

// --- ルーティング ---
function route(){let v=location.hash.replace(/^#\/?/,'')||'home';if(!VIEWS.includes(v)||(v==='abyss'&&!isUnlocked()))v='home';
 document.querySelectorAll('.view').forEach(s=>{s.hidden=s.dataset.view!==v});
 document.querySelectorAll('.sb-nav a').forEach(a=>a.classList.toggle('on',a.dataset.route===v));
 document.body.classList.remove('drawer');if(mobile())setSb(false);
 window.scrollTo(0,0);if(window.lucide)lucide.createIcons();document.dispatchEvent(new CustomEvent('view',{detail:v}))}
sheets();dice();chat();recruit();scn();san();abyss();account();profile();line();addEventListener('hashchange',route);route();initKeyboard();
meter();mountControls($('settingsBody'));intro();

return {};})();
})();