// コマンド解説・入力サポートのデータ。ここを編集すると、ダイスツールとチャットの一覧が同時に変わります。
// 接頭辞コマンド: 「使う」で入力欄に cmd がセットされ、カーソルがその直後に置かれる
export const PREFIX_CMDS=[
 {cmd:'6dd',desc:'6版の成功判定。続けて技能値(例: 6dd60)'},
 {cmd:'7dd',desc:'7版の成功判定。続けて技能値(例: 7dd60)'},
 {cmd:'dd',desc:'登録キャラの技能名で判定。続けて技能名(例: dd目星)'},
 {cmd:'cc',desc:'チンチロ。続けて回数も打てる(例: cc3)'},
 {cmd:'使用 ',desc:'使用キャラの切り替え。続けて名前か番号'},
 {cmd:'武器 ',desc:'キャラシの武器。続けて「一覧」か番号・名前(持ち物・呪文も同じ)'}];
// 記号をまたぐコマンド: 数値2つ + 「振る」でコマンド文字列を組み立てて実行する
export const FORMS=[
 {title:'能力値対抗(6版)',left:'自分',leftPh:'12',mid:'v',right:'相手',rightPh:'10',lmax:3,rmax:3,build:(x,y)=>x+'v'+y},
 {title:'汎用ダイス',left:'個数',leftPh:'2',mid:'d',right:'面数',rightPh:'6',lmax:3,rmax:4,build:(x,y)=>x+'d'+y}];
export const HELP_DOCS=[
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
export function renderHelp(box,act){act=act||{};box.textContent='';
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
