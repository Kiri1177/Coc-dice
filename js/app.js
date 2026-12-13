import {LINKS,SITE} from './config.js';
import {initKeyboard} from './motion.js';
import {init as dice} from './dice-view.js';
import {init as chat} from './chat.js';
import {init as account} from './auth.js';
import {init as profile} from './profile.js';
import {init as scn} from './scenarios.js';
import {init as sheets} from './sheets.js';
import {init as line} from './line.js';
import {init as san} from './san.js';
import {init as recruit} from './recruit.js';
import {init as meter,mountControls} from './san-meter.js';
import {init as intro} from './intro.js';
import {init as abyss,isUnlocked} from './abyss.js';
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
