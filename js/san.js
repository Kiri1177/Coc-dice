import {getSan,sanLoss,rollLoss} from './san-meter.js';
const $=i=>document.getElementById(i);
const now=()=>{$('sanNow').textContent=getSan()};
export function init(){document.addEventListener('san:change',now);now();
 $('sanroll').addEventListener('click',()=>{const s=getSan(),n=rollLoss(100);$('sdie').textContent=n;
  const r=$('sres');r.textContent='';const sp=document.createElement('span');let loss=0,msg;
  if(s>0&&n<=5){sp.className='ok';msg='クリティカル。何も見なかったことにできた。'}
  else if(s>0&&n<=s){sp.className='ok';msg='成功。まだ正気です。'}
  else if(n>=96){sp.className='ng';msg='ファンブル。最悪の形で目が合った。';loss=rollLoss(10)}
  else{sp.className='ng';msg='失敗。耳鳴りが止まらない。';loss=rollLoss(6)}
  if(loss){const got=sanLoss(loss);msg+=got?' SAN -'+got:''}
  sp.textContent=msg;r.append(sp);now()})}
