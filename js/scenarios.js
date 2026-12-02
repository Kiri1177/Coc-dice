// トップページ「遊べるシナリオ」。ここを書き換えるだけで掲載内容を差し替えられます。
//   title  : シナリオ名            vers   : 対応版 [6] / [7] / [6,7]
//   time   : プレイ時間の目安      players: 推奨人数           text: 紹介文
//   skills : 推奨技能(募集メーカーに自動入力される)            url : 配布先ページ(空 or '#' のあいだは「未設定」表示)
// ※ url・time・players・skills は未確認の仮値です。配布ページで確認して差し替えてください。
import {setPrefill} from './recruit.js';
export const SCENARIOS=[
 {title:'毒入りスープ',author:'泥紳士',vers:[6,7],time:'約1〜2時間',players:'1〜4人',skills:'目星・聞き耳',
  text:'目覚めると正方形の部屋。机の上には真っ赤なスープが一つ。制限時間つきの脱出を描く短編。',url:''},
 {title:'悪霊の家',author:'',vers:[6,7],time:'約3〜5時間',players:'2〜4人',skills:'図書館・目星・聞き耳',
  text:'幽霊屋敷の謎を調べる、入門向けの定番シナリオ。探索と推理の基本を一通り味わえる。',url:''}];
const $=i=>document.getElementById(i);
const has=u=>u&&u!=='#';
export function init(){const box=$('slist');box.textContent='';
 SCENARIOS.forEach(s=>{const a=document.createElement('article'),h=document.createElement('h3'),p=document.createElement('p'),m=document.createElement('p'),acts=document.createElement('div');
  h.textContent=s.title;p.textContent=s.text;m.className='meta';
  m.textContent=[s.vers.map(x=>x+'版').join('・'),s.time,s.players,s.author?'作者: '+s.author:''].filter(Boolean).join(' / ');
  acts.className='acts';
  const l=document.createElement(has(s.url)?'a':'span');l.className='mini'+(has(s.url)?'':' off');
  if(has(s.url)){l.href=s.url;l.target='_blank';l.rel='noopener';l.textContent='配布先ページへ'}else{l.textContent='配布先(URL未設定)'}
  const r=document.createElement('button');r.type='button';r.className='mini accent';r.textContent='このシナリオで募集文を作る';
  r.addEventListener('click',()=>{setPrefill({title:s.title,vers:s.vers,time:s.time,skills:s.skills});location.hash='#recruit'});
  acts.append(l,r);a.append(h,p,m,acts);box.append(a)})}
