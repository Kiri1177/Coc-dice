// SAN値連動の隠しギミック「ABYSS」: ヒント(SAN35以下) / 1回目の突入演出 / 機密観測アーカイブ / 2回目の突入(完結編チャットイベント)
import {getSan,getFx,resetSan,setSan,editSan,burst} from './san-meter.js';
const $=i=>document.getElementById(i);
const KEY='coc_abyss';
const rnd=n=>Math.floor(Math.random()*n);
let S={open:false,read:false,sn:0,br:false,v:0,fin:false,ends:[],sys:0,sysFin:false,hint:0,cp:[],self:false,tamper:false,bak:null};   // tamper:自分の記録の部屋でSANを書き換えた bak:書き換える前のSAN(バックアップ) / self:自分の記録の部屋に入った / hint:見せたヒントの数 / sys/sysFin: 「SYSTEM」ルートの進行   // open:アーカイブ到達 read:DEEP-000閲覧済み sn:届いたセリフ数 br:分岐に入った v:1d100の出目 fin:完結
try{const r=JSON.parse(localStorage.getItem(KEY)||'null');if(r&&typeof r==='object')S={...S,...r}}catch(e){}
// アカウント(今後作る)の差し込み口: localStorage の coc_account = {"name":"…"}。無いあいだは「名無し」
// 自分の記録の名前=アカウント名=個室名、自分の記録の件番号=パスワード。件番号は今は固定(アカウントができたら人ごとに変える場所)
export const accountName=()=>{try{const a=JSON.parse(localStorage.getItem('coc_account')||'null');return(a&&a.name&&String(a.name).trim())||'名無し'}catch(e){return'名無し'}};
const RECORD_NO=2207;   // ★仮の件番号(ユーザーが決めたら、ここだけ変える。件数・中略の件数・直前の記録は、ここから自動で決まる)
const recordNo=()=>RECORD_NO;
const pad4=n=>String(n).padStart(4,'0'),comma=n=>String(n).replace(/\B(?=(\d{3})+(?!\d))/g,',');
export const selfRoom=()=>[accountName(),String(recordNo())];
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){}};
export const isUnlocked=()=>S.open;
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
export function abyssEntry(name,pass){const n=String(name).normalize('NFKC').trim().toUpperCase(),p=String(pass).normalize('NFKC').trim();
 if(n==='SYSTEM'&&p==='1927'){if(sysOpen())return 'sys';if(sysBack())return S.tamper?'tamper':'sys-again';return null}   // 再入場: SANを書き換えていれば改変の検知(tamper)、そうでなければ記録をそのまま見られる   // 管理用チャンネル。出目51以上のあと(パスワードは入力しなくても自動で入る)
 if(n==='ABYSS'&&p==='1928'){if(!S.open)return 'first';if(S.read&&!S.fin)return 'event';return 'normal'}
 // 自分の記録の部屋: ルーム名=アカウント名(無ければ名無し) / パスワード=自分の記録の件番号。SYSTEMの記録を読み終えたあとだけ
 if(S.sysFin&&n===accountName().normalize('NFKC').trim().toUpperCase()&&p===String(recordNo()))return 'self';
 return null}
// 自分の記録の部屋(今後の物語の入口。いまは入室を記録するだけ)
export function startSelf(api){if(!S.self){S.self=true;save()}}
// 自分の記録の部屋で san-3 / san+5 / san=20 / san-1d3 を送ると、探索者シートのSANではなく「サイト側のSAN(画面荒れ)」が書き換わる。
// 書き換えると改変として記録され(tamper)、元の値をバックアップ(bak)に控える。戻り値=結果の文字列(SANコマンドでなければ null)
export function selfSan(text){const m=String(text).normalize('NFKC').trim().match(/^san\s*([=+-])\s*(\d{1,2}d\d{1,3}|\d{1,3})$/i);if(!m)return null;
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
export function startTamper(api){if(evOn||busy)return;evOn=true;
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
export function firstEntry(){if(busy)return;runCinema('> ARCHIVE KEY ACCEPTED\n> 機密観測アーカイブへ接続します...',enterArchive)}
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
export function startEvent(api){if(evOn||S.fin)return;
 if(S.br){if(S.v<=50){resetSan();addEnd(1)}S.fin=true;save();return}   // 分岐の途中で閉じられていた場合は、結果だけ反映して終える
 evOn=true;
 const main=()=>{const i=S.sn;if(i>=SCRIPT.length){evOn=false;return}
  const [who,t]=SCRIPT[i];
  api.typing(who);later(()=>{api.typing(null);if(i===RV)api.relabel('？？？','観測者');api.post(who,t,'obs');S.sn=i+1;save();if(S.sn>=SCRIPT.length)reach('abyss-q');later(main,gapMs())},typeMs(t))};
 later(main,S.sn?1500:3000)}   // 入室して数秒後から始まる
// 1d100 を振ったら分岐する(出目 <=50: 抗う / >=51: 記録される)
export function onRoll(cmd,res,api){if(S.fin||S.br||S.sn<SCRIPT.length||evOn)return;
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
export function jumpTo(id){const c=CHECKPOINTS.find(x=>x.id===id);if(!c||!(S.cp||[]).includes(id))return false;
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
export function startSystem(api){if(evOn||S.sysFin)return;evOn=true;reach('sys-gate');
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
export function resetStory(){T.forEach(clearTimeout);T=[];evOn=false;busy=false;
 S={open:false,read:false,sn:0,br:false,v:0,fin:false,ends:[],sys:0,sysFin:false,hint:0,cp:[],self:false,tamper:false,bak:null};save();menu();lockState();endsView();cpView();$('abCpMsg').textContent='';
 const o=$('abFx');o.hidden=true;o.className='';$('abCode').textContent='';const ec=$('abEnd');ec.hidden=true;ec.className='';closeFile();$('abTitle').textContent='';
 document.dispatchEvent(new CustomEvent('abyss:reset'));if(location.hash==='#abyss')location.hash='#home'}
function bindReset(){const b=$('storyReset'),m=$('storyMsg');let armed=null;
 b.addEventListener('click',()=>{
  if(!armed){b.textContent='本当にリセットする(もう一度押す)';m.textContent='';armed=setTimeout(()=>{armed=null;b.textContent='物語をリセット'},4000);return}
  clearTimeout(armed);armed=null;b.textContent='物語をリセット';resetStory();m.textContent='物語を最初に戻しました。'})}
export function init(){S.ends=(S.ends||[]).filter(n=>ENDS[n]);   // 廃止した結末(No.2)が保存されていても消す
 hint();menu();buildFiles();bindReset();endsView();backfill();cpView();gateSetup();$('hintBtn').addEventListener('click',()=>{if((S.hint||0)<HINTS.length){S.hint=(S.hint||0)+1;save();hintsView()}});
 document.addEventListener('san:change',()=>{hint();lockState()});
 $('abClose').addEventListener('click',closeFile);
 $('abModal').addEventListener('click',e=>{if(e.target===$('abModal'))closeFile()});
 document.addEventListener('keydown',e=>{if(e.key!=='Escape')return;if(!$('abModal').hidden)closeFile();else if(busy&&skip)skip()})}   // 演出中のEscで、演出を飛ばして次へ(初回=アーカイブ / 再ビルド=SAN復元して戻る)
