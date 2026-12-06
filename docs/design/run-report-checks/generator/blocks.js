const { chromium } = require('playwright'); const path=require('path');
(async()=>{const b=await chromium.launch();const r={};
for (const [w,h] of [[1440,900],[390,844]]){const p=await b.newPage({viewport:{width:w,height:h}});
for (const f of ['C-checks','C-leak','C-timing','C-folds','C-calib','C-luck','C-drivers','C-tested','C-falls','A-leakage','A-leakage-open','B-ev-leak']){
await p.goto('file://'+path.join(__dirname,'boards',f+'.html'));await p.evaluate(()=>document.fonts.ready);
const m=await p.evaluate(()=>{const o={};document.querySelectorAll('[data-block],.card').forEach(e=>{const k=e.dataset.block||(e.querySelector('h3')||{}).textContent;if(k&&e.offsetHeight)o[k]=Math.max(o[k]||0,e.offsetHeight)});const mn=document.getElementById('main');o.__main=mn.offsetHeight;o.__page=document.documentElement.scrollHeight;return o});
r[f+'@'+w]=m;}}
console.log(JSON.stringify(r,null,0));await b.close();})();
