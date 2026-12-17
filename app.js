/* Python Майстерня (learn-python) — редактор Python у браузері: файли, вкладки, консоль >>>, завдання з курсів, посилання з кодом.
   Рушій виконання (Pyodide, tkinter, turtle, підказки) — у engine.js. */

/* ---------- файли ---------- */
const MAXF=5*1024*1024;
const ext=n=>((/\.([^.\/]+)$/.exec(n)||['',''])[1]).toLowerCase();
const TEXTX=/^(py|pyw|txt|csv|tsv|json|md|html|htm|css|js|xml|log|ini|cfg|yaml|yml|svg)$/;
const IMGX=/^(png|gif|jpe?g|bmp|webp|svg|ico)$/;
const MIME={png:'image/png',gif:'image/gif',jpg:'image/jpeg',jpeg:'image/jpeg',bmp:'image/bmp',webp:'image/webp',svg:'image/svg+xml',ico:'image/x-icon',
 py:'text/x-python',txt:'text/plain',csv:'text/csv',json:'application/json',md:'text/markdown',html:'text/html',css:'text/css',js:'text/javascript',xml:'text/xml',zip:'application/zip',mp3:'audio/mpeg',wav:'audio/wav'};
const isPy=f=>!!f&&f.k==='t'&&/^pyw?$/.test(ext(f.n));
const isImg=f=>!!f&&IMGX.test(ext(f.n));
const fsize=n=>n<1024?n+' Б':n<1048576?(n/1024).toFixed(n<10240?1:0)+' КБ':(n/1048576).toFixed(1)+' МБ';
const b64size=d=>Math.floor((d||'').length*3/4);
const FICON=f=>isPy(f)?'i-py':isImg(f)?'i-img':f.k==='t'?'i-txt':'i-file';
function hashStr(s){let h=2166136261;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,16777619)>>>0}return s.length+':'+h.toString(16)}

let WS={files:[],open:[],act:null};
let MY=null,shared=null;   // shared — тимчасові файли з посилання; MY — власні файли на цей час
const fileOf=n=>WS.files.find(f=>f.n===n);
const cur=()=>fileOf(WS.act);
let lastPy=S.get('lastPy',null);

/* ---------- сховище: IndexedDB (зображення можуть бути великими), запасний варіант — localStorage ---------- */
const DB=(()=>{let p=null;
 const open=()=>p||(p=new Promise((res,rej)=>{try{const r=indexedDB.open('lpide',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error)}catch(e){rej(e)}}));
 const tx=(mode,f)=>open().then(db=>new Promise((res,rej)=>{const t=db.transaction('kv',mode),q=f(t.objectStore('kv'));t.oncomplete=()=>res(q&&q.result);t.onerror=t.onabort=()=>rej(t.error)}));
 return {get:k=>tx('readonly',s=>s.get(k)),set:(k,v)=>tx('readwrite',s=>s.put(v,k))};
})();
let saveT=0,dbOk=true;
function saveNow(){clearTimeout(saveT);saveT=0;if(shared)return;
 WS.files.forEach(f=>{if(f&&!f.u)f.u=Date.now()});
 const data={files:WS.files,open:WS.open,act:WS.act};
 const lite=()=>S.set('ws',{files:WS.files.filter(f=>f.k==='t'),open:WS.open,act:WS.act});
 if(!dbOk){lite();return}
 DB.set('ws',data).then(()=>S.set('ws',null)).catch(()=>{dbOk=false;lite();toast('Браузер не дає зберегти зображення — збережено лише текстові файли')});
}
function save(){if(shared)return;clearTimeout(saveT);saveT=setTimeout(saveNow,350)}
addEventListener('pagehide',()=>{if(saveT){flushEd();saveNow()}});
async function loadWS(){
 let v=null;
 try{v=await DB.get('ws')}catch(e){dbOk=false}
 const lite=S.get('ws',null);
 if(lite&&(!v||!v.files||!v.files.length))v=lite;
 if(v&&Array.isArray(v.files)){
  WS.files=v.files.filter(f=>f&&typeof f.n==='string'&&(f.k==='t'?typeof f.c==='string':typeof f.d==='string'));
  WS.open=(v.open||[]).filter(n=>fileOf(n));WS.act=fileOf(v.act)?v.act:(WS.open[0]||null);
 }
}

/* ---------- редактор ---------- */
let errLine=0,gutKey='',LH=21;
const isPyAct=()=>isPy(cur());
window.acSkip=()=>!isPyAct();
function updateGutter(){
 let n=1;for(let i=ta.value.indexOf('\n');i>=0;i=ta.value.indexOf('\n',i+1))n++;
 if(gutKey!==n+':'+errLine){gutKey=n+':'+errLine;let s='';
  for(let i=1;i<=n;i++)s+=(i===errLine?'<span class="er">'+i+'</span>':i)+'\n';
  gut.innerHTML=s}
 hl.innerHTML=(isPyAct()?hlPy(ta.value):E(ta.value))+'\n';
 sync();
}
function sync(){gut.scrollTop=ta.scrollTop;hl.scrollTop=ta.scrollTop;hl.scrollLeft=ta.scrollLeft;
 if(errLine){eband.style.display='block';eband.style.height=LH+'px';eband.style.top=(10+(errLine-1)*LH-ta.scrollTop)+'px'}else eband.style.display='none'}
function setErr(line){errLine=line||0;updateGutter()}
const scrollMem={};
function flushEd(){const f=cur();if(f&&f.k==='t'&&!ta.hidden&&f.c!==ta.value){f.c=ta.value;f.u=Date.now()}}
function loadEditor(){
 try{AC.hide()}catch(e){}
 const f=cur(),ed=$('#edBox'),view=$('#view'),empty=$('#empty');
 errLine=0;
 if(!f){ed.hidden=true;view.hidden=true;empty.hidden=false;ta.value='';renderTabs();return}
 empty.hidden=true;
 if(f.k==='t'){
  ed.hidden=false;view.hidden=true;ta.readOnly=false;ta.value=f.c;updateGutter();
  ta.scrollTop=scrollMem[f.n]||0;ta.scrollLeft=0;sync();
  ta.setAttribute('aria-label','Код: '+f.n);
 }else{
  ed.hidden=true;view.hidden=false;
  const sz=fsize(b64size(f.d)),e=ext(f.n);
  view.innerHTML=isImg(f)?
   '<div class="iv"><div class="ivb"><img id="ivImg" alt="'+esc(f.n)+'" src="data:'+esc(f.m||MIME[e]||'image/png')+';base64,'+f.d+'"></div>'+
   '<div class="ivi"><b>'+esc(f.n)+'</b><span id="ivSz">'+sz+'</span></div>'+
   '<p class="hint">Покажи зображення у вікні програми:</p><pre><code>'+hlPy('import tkinter as tk\n\nroot = tk.Tk()\nimg = tk.PhotoImage(file="'+f.n+'")\ntk.Label(root, image=img).pack()\nroot.mainloop()')+'</code></pre>'+
   (/^(png|gif)$/.test(e)?'':'<p class="hint">tkinter у браузері показує й .jpg, а у звичайному Python без Pillow PhotoImage відкриває лише .png і .gif.</p>')+
   '<div class="ea"><button class="btn" data-a="save"><svg><use href="#i-down"/></svg>Зберегти на комп\'ютер</button><button class="btn" data-a="snip"><svg><use href="#i-py"/></svg>Створити програму з цим зображенням</button></div></div>':
   '<div class="iv"><svg class="ei"><use href="#i-file"/></svg><div class="ivi"><b>'+esc(f.n)+'</b><span>'+sz+'</span></div><p class="hint">Цей файл не текстовий, тому його не можна редагувати тут. Програма може прочитати його так: <code>open("'+esc(f.n)+'", "rb")</code>.</p><div class="ea"><button class="btn" data-a="save"><svg><use href="#i-down"/></svg>Зберегти на комп\'ютер</button></div></div>';
  const im=$('#ivImg');if(im)im.onload=()=>{$('#ivSz').textContent=im.naturalWidth+' × '+im.naturalHeight+' пікс · '+sz};
 }
 renderTabs();
}
ta.addEventListener('scroll',()=>{sync();const f=cur();if(f)scrollMem[f.n]=ta.scrollTop});
ta.addEventListener('input',()=>{const f=cur();if(f&&f.k==='t'){f.c=ta.value;f.u=Date.now();save();taskSoon()}errLine=0;updateGutter()});
function lineRange(){const v=ta.value,s=ta.selectionStart,en=ta.selectionEnd;const ls=v.lastIndexOf('\n',s-1)+1;const le=v.indexOf('\n',en-(en>s&&v[en-1]==='\n'?1:0));return [ls,le<0?v.length:le]}
function indentSel(back){
 const v=ta.value,[ls,end]=lineRange(),block=v.slice(ls,end);
 const nb=back?block.replace(/^( {1,4}|\t)/gm,''):block.replace(/^/gm,'    ');
 ta.setSelectionRange(ls,end);ins(nb);ta.setSelectionRange(ls,ls+nb.length);
}
function commentSel(){
 const v=ta.value,[ls,end]=lineRange(),lines=v.slice(ls,end).split('\n');
 const all=lines.every(x=>!x.trim()||/^\s*#/.test(x));
 const nb=lines.map(x=>!x.trim()?x:all?x.replace(/^(\s*)# ?/,'$1'):x.replace(/^(\s*)/,'$1# ')).join('\n');
 ta.setSelectionRange(ls,end);ins(nb);ta.setSelectionRange(ls,ls+nb.length);
}
ta.addEventListener('keydown',e=>{
 if(AC.key(e))return;
 const s=ta.selectionStart,en=ta.selectionEnd,v=ta.value;
 if(ta.readOnly)return;
 if(e.key==='Tab'&&!e.ctrlKey&&!e.altKey){
  e.preventDefault();
  if(s!==en&&v.slice(s,en).includes('\n')||e.shiftKey)indentSel(e.shiftKey);else ins('    ');
 }
 else if(e.key==='Enter'&&!e.isComposing&&!e.ctrlKey&&!e.metaKey){
  e.preventDefault();
  const ls=v.lastIndexOf('\n',s-1)+1,line=v.slice(ls,s);
  let ind=line.match(/^\s*/)[0];
  if(isPyAct()){
   if(/:\s*(#.*)?$/.test(line))ind+='    ';
   else if(/^\s*(return|break|continue|pass|raise)\b/.test(line))ind=ind.slice(0,Math.max(0,ind.length-4));
  }
  ins('\n'+ind);
 }
 else if(e.key==='Backspace'&&s===en&&s>0){
  const ls=v.lastIndexOf('\n',s-1)+1,before=v.slice(ls,s);
  if(before.length&&/^ +$/.test(before)&&before.length%4===0){e.preventDefault();ta.setSelectionRange(s-4,s);ins('')}
 }
 else if((e.ctrlKey||e.metaKey)&&e.key==='/'){e.preventDefault();commentSel()}
});
/* дужки й лапки в парі */
ta.addEventListener('beforeinput',e=>{
 if(e.inputType!=='insertText'||!e.data||ta.readOnly)return;
 const P={'(':')','[':']','{':'}','"':'"',"'":"'"},d=e.data,s=ta.selectionStart,en=ta.selectionEnd,v=ta.value,nx=v[en]||'';
 if(')]}"\''.includes(d)&&s===en&&nx===d&&(d!=='"'&&d!=="'"||v[s-1]!=='\\')){e.preventDefault();ta.setSelectionRange(s+1,s+1);return}
 if(!P[d])return;
 if((d==='"'||d==="'")&&(/[\w"']/.test(v[s-1]||'')||/\w/.test(nx)))return;
 if(s===en&&/[\w]/.test(nx))return;
 e.preventDefault();const sel=v.slice(s,en);ins(d+sel+P[d]);ta.setSelectionRange(s+1,s+1+sel.length);
});

/* ---------- вкладки й список файлів ---------- */
function renderTabs(){
 $('#tabs').innerHTML=WS.open.map(n=>{const f=fileOf(n);if(!f)return '';
  return '<div class="tab'+(n===WS.act?' on':'')+'" role="tab" aria-selected="'+(n===WS.act)+'" data-f="'+esc(n)+'" tabindex="0" title="'+esc(n)+'"><svg><use href="#'+FICON(f)+'"/></svg><span>'+esc(n)+'</span><button class="x" data-close="'+esc(n)+'" aria-label="Закрити '+esc(n)+'" tabindex="-1"><svg><use href="#i-x"/></svg></button></div>'}).join('');
 const a=$('#tabs .tab.on');if(a)a.scrollIntoView({block:'nearest',inline:'nearest'});
 renderFiles();
}
function renderFiles(){
 const fl=[...WS.files].sort((a,b)=>(isPy(b)-isPy(a))||a.n.localeCompare(b.n,'uk'));
 $('#flist').innerHTML=fl.map(f=>'<li class="fr'+(f.n===WS.act?' on':'')+'"><button class="fn" data-open="'+esc(f.n)+'"><svg><use href="#'+FICON(f)+'"/></svg><span>'+esc(f.n)+'</span>'+(f.k==='b'?'<small>'+fsize(b64size(f.d))+'</small>':'')+'</button>'+
  '<span class="fa"><button class="ib xs" data-fa="rename" data-n="'+esc(f.n)+'" aria-label="Перейменувати '+esc(f.n)+'" title="Перейменувати"><svg><use href="#i-edit"/></svg></button>'+
  '<button class="ib xs" data-fa="save" data-n="'+esc(f.n)+'" aria-label="Зберегти '+esc(f.n)+' на комп\'ютер" title="Зберегти на комп\'ютер"><svg><use href="#i-down"/></svg></button>'+
  '<button class="ib xs" data-fa="delete" data-n="'+esc(f.n)+'" aria-label="Видалити '+esc(f.n)+'" title="Видалити"><svg><use href="#i-trash"/></svg></button></span></li>').join('');
 $('#dropHint').classList.toggle('big',!WS.files.length);
}
function openFile(n){
 if(!fileOf(n))return;
 flushEd();
 if(!WS.open.includes(n)){const i=WS.open.indexOf(WS.act);WS.open.splice(i<0?WS.open.length:i+1,0,n)}
 WS.act=n;if(isPy(fileOf(n))){lastPy=n;S.set('lastPy',n)}
 loadEditor();save();closeSideM();
 if(!matchMedia('(pointer:coarse)').matches&&cur().k==='t')ta.focus({preventScroll:true});
}
function closeTab(n){
 flushEd();const i=WS.open.indexOf(n);if(i<0)return;
 WS.open.splice(i,1);
 if(WS.act===n)WS.act=WS.open[Math.min(i,WS.open.length-1)]||null;
 loadEditor();save();
}
$('#tabs').addEventListener('click',e=>{
 const x=e.target.closest('[data-close]');if(x){e.stopPropagation();closeTab(x.dataset.close);return}
 const t=e.target.closest('.tab');if(t&&t.dataset.f!==WS.act)openFile(t.dataset.f);
});
$('#tabs').addEventListener('auxclick',e=>{const t=e.target.closest('.tab');if(t&&e.button===1){e.preventDefault();closeTab(t.dataset.f)}});
$('#tabs').addEventListener('keydown',e=>{const t=e.target.closest('.tab');if(t&&(e.key==='Enter'||e.key===' ')){e.preventDefault();openFile(t.dataset.f)}});
$('#flist').addEventListener('click',e=>{
 const a=e.target.closest('[data-fa]');
 if(a){const n=a.dataset.n;if(a.dataset.fa==='rename')renameFile(n);else if(a.dataset.fa==='save')downloadFile(fileOf(n));else deleteFile(n);return}
 const o=e.target.closest('[data-open]');if(o)openFile(o.dataset.open);
});

/* ---------- діалоги ---------- */
const dlg=$('#dlg');let dlgRes=null;
function ask(o){
 return new Promise(res=>{
  if(dlgRes)dlgRes(null);
  dlgRes=res;
  $('#dlgT').textContent=o.title;$('#dlgP').innerHTML=o.text||'';$('#dlgP').hidden=!o.text;
  const i=$('#dlgI');i.hidden=!!o.confirm;i.value=o.value||'';$('#dlgE').hidden=true;
  $('#dlgO').textContent=o.ok||'OK';$('#dlgO').classList.toggle('danger',!!o.danger);
  dlg._v=o.validate;dlg.hidden=false;
  if(o.confirm)$('#dlgO').focus();else{i.focus();const d=i.value.lastIndexOf('.');i.setSelectionRange(0,d>0?d:i.value.length)}
 });
}
const confirmD=(title,text,ok,danger)=>ask({title,text,ok:ok||'Так',confirm:true,danger}).then(v=>v!==null);
function dlgEnd(v){dlg.hidden=true;const r=dlgRes;dlgRes=null;if(r)r(v)}
$('#dlgF').addEventListener('submit',e=>{e.preventDefault();
 if($('#dlgI').hidden){dlgEnd(true);return}
 const v=$('#dlgI').value.trim();const err=dlg._v&&dlg._v(v);
 if(err){const el=$('#dlgE');el.textContent=err;el.hidden=false;$('#dlgI').focus();return}
 dlgEnd(v);
});
$('#dlgC').onclick=()=>dlgEnd(null);
dlg.addEventListener('click',e=>{if(e.target===dlg)dlgEnd(null)});

/* ---------- дії з файлами ---------- */
function fixName(v){v=v.trim();if(v&&!/\.[^.]+$/.test(v))v+='.py';return v}
function badName(v,except){
 v=fixName(v);
 if(!v)return 'Введи назву файлу.';
 if(v.length>60)return 'Задовга назва (до 60 символів).';
 if(/[\\/:*?"<>|]/.test(v)||/^\./.test(v))return 'У назві не можна використовувати символи \\ / : * ? " < > | і крапку на початку.';
 if(v!==except&&fileOf(v))return 'Файл з такою назвою вже є.';
 return '';
}
function uniqueName(n){if(!fileOf(n))return n;const m=/^(.*?)(\.[^.]+)?$/.exec(n);let i=2;while(fileOf(m[1]+'_'+i+(m[2]||'')))i++;return m[1]+'_'+i+(m[2]||'')}
const PYHINT='Для модулів, які підключаєш через <code>import</code>, пиши назву латиницею без пробілів: <code>game.py</code>, <code>my_module.py</code>. Можна створити й <code>.txt</code>, <code>.csv</code> чи <code>.json</code>.';
async function newFile(){
 if(shared){toast('Спершу збережи код з посилання у свої файли');return}
 const n=await ask({title:'Новий файл',value:uniqueName('main.py'),ok:'Створити',validate:v=>badName(v)});
 if(!n)return;addFile({n:fixName(n),k:'t',c:WS.files.length?'':'# Моя програма\nprint("Привіт, Python!")\n'});
}
function addFile(f,noOpen){f.u=Date.now();WS.files.push(f);save();if(!noOpen){showIDE();openFile(f.n)}else renderFiles()}
async function renameFile(n){
 n=n||WS.act;const f=fileOf(n);if(!f)return;
 const v=await ask({title:'Перейменувати файл',value:n,ok:'Перейменувати',validate:x=>badName(x,n)});
 if(!v)return;const nn=fixName(v);if(nn===n)return;
 flushEd();f.n=nn;WS.open=WS.open.map(x=>x===n?nn:x);if(WS.act===n)WS.act=nn;if(lastPy===n){lastPy=nn;S.set('lastPy',nn)}
 for(const k in tBind)if(tBind[k]===n)tBind[k]=nn;S.set('tbind',tBind);
 loadEditor();save();toast('Перейменовано: '+nn);
}
async function deleteFile(n){
 n=n||WS.act;const f=fileOf(n);if(!f)return;
 if(!await confirmD('Видалити файл?','Файл <b>'+esc(n)+'</b> буде видалено з редактора. Якщо він потрібен — спершу збережи його на комп\'ютер.','Видалити',true))return;
 WS.files=WS.files.filter(x=>x!==f);WS.open=WS.open.filter(x=>x!==n);
 if(WS.act===n)WS.act=WS.open[0]||null;
 loadEditor();save();toast('Файл видалено');
}
function blobOf(f){
 if(f.k==='t')return new Blob([f.c],{type:(MIME[ext(f.n)]||'text/plain')+';charset=utf-8'});
 const b=atob(f.d),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);
 return new Blob([u],{type:f.m||MIME[ext(f.n)]||'application/octet-stream'});
}
function dlBlob(blob,name){
 const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.append(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(u),4000);
}
function downloadFile(f){f=f||cur();if(!f){toast('Немає відкритого файлу');return}flushEd();dlBlob(blobOf(f),f.n);toast('Збережено: '+f.n)}
/* .zip без стиснення — щоб забрати всі файли одним архівом */
const CRC=(()=>{const t=new Uint32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;t[n]=c>>>0}return t})();
function crc32(u){let c=0xffffffff;for(let i=0;i<u.length;i++)c=CRC[(c^u[i])&255]^(c>>>8);return (c^0xffffffff)>>>0}
async function saveAll(){
 flushEd();if(!WS.files.length){toast('Немає файлів');return}
 const enc=new TextEncoder(),parts=[],cd=[];let off=0;
 const d=new Date(),dt=((d.getHours()<<11)|(d.getMinutes()<<5)|(d.getSeconds()>>1)),dd=(((d.getFullYear()-1980)<<9)|((d.getMonth()+1)<<5)|d.getDate());
 for(const f of WS.files){
  const data=new Uint8Array(await blobOf(f).arrayBuffer()),name=enc.encode(f.n),crc=crc32(data);
  const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(10,dt,true);h.setUint16(12,dd,true);
  h.setUint32(14,crc,true);h.setUint32(18,data.length,true);h.setUint32(22,data.length,true);h.setUint16(26,name.length,true);
  parts.push(h.buffer,name,data);
  const c=new DataView(new ArrayBuffer(46));c.setUint32(0,0x02014b50,true);c.setUint16(4,20,true);c.setUint16(6,20,true);c.setUint16(8,0x0800,true);c.setUint16(12,dt,true);c.setUint16(14,dd,true);
  c.setUint32(16,crc,true);c.setUint32(20,data.length,true);c.setUint32(24,data.length,true);c.setUint16(28,name.length,true);c.setUint32(42,off,true);
  cd.push(c.buffer,name);off+=30+name.length+data.length;
 }
 const cdLen=cd.reduce((s,x)=>s+(x.byteLength||x.length),0);
 const e=new DataView(new ArrayBuffer(22));e.setUint32(0,0x06054b50,true);e.setUint16(8,WS.files.length,true);e.setUint16(10,WS.files.length,true);e.setUint32(12,cdLen,true);e.setUint32(16,off,true);
 dlBlob(new Blob([...parts,...cd,e.buffer],{type:'application/zip'}),'python-maisternia.zip');toast('Збережено архів python-maisternia.zip');
}
/* завантаження файлів з комп'ютера */
const readAs=(file,how)=>new Promise((res,rej)=>{const r=new FileReader();r.onload=()=>res(r.result);r.onerror=()=>rej(r.error);how==='t'?r.readAsText(file):r.readAsDataURL(file)});
async function handleFiles(list){
 if(shared){toast('Спершу збережи код з посилання у свої файли');return}
 const arr=[...list];if(!arr.length)return;
 let first=null,n=0;
 for(const file of arr){
  if(file.size>MAXF){toast(file.name+': файл більший за 5 МБ');continue}
  const name=file.name.replace(/[\\/:*?"<>|]/g,'_').slice(-60)||'file';
  const txt=TEXTX.test(ext(name))&&ext(name)!=='svg'||(!ext(name)&&/^text\//.test(file.type));
  let f;
  try{
   if(txt)f={n:name,k:'t',c:(await readAs(file,'t')).replace(/\r\n?/g,'\n')};
   else{const u=await readAs(file,'b'),i=u.indexOf(',');f={n:name,k:'b',m:file.type||MIME[ext(name)]||'application/octet-stream',d:u.slice(i+1)}}
  }catch(e){toast('Не вдалося прочитати '+name);continue}
  const old=fileOf(name);
  if(old){
   if(!await confirmD('Замінити файл?','Файл <b>'+esc(name)+'</b> уже є в редакторі. Замінити його новим?','Замінити'))continue;
   Object.assign(old,f);if(f.k==='t')delete old.d;else delete old.c;
  }else WS.files.push(f);
  n++;if(!first||(isPy(f)&&!isPy(first)))first=f;
 }
 if(!n)return;
 save();showIDE();openFile(first.n);
 toast(n===1?'Додано: '+first.n:'Додано файлів: '+n);
}
const fileIn=$('#fileIn');
function pickFiles(kind){fileIn.accept=kind==='img'?'image/*,.csv,.txt,.json':'';fileIn.click()}
fileIn.onchange=()=>{const l=[...fileIn.files];fileIn.value='';handleFiles(l)};
/* перетягування файлів у редактор */
let dragN=0;const dov=$('#dropov');
const hasFiles=e=>e.dataTransfer&&[...e.dataTransfer.types].includes('Files');
addEventListener('dragenter',e=>{if(!hasFiles(e))return;e.preventDefault();dragN++;dov.hidden=false});
addEventListener('dragover',e=>{if(hasFiles(e))e.preventDefault()});
addEventListener('dragleave',e=>{if(!hasFiles(e))return;dragN=Math.max(0,dragN-1);if(!dragN)dov.hidden=true});
addEventListener('drop',e=>{if(!hasFiles(e))return;e.preventDefault();dragN=0;dov.hidden=true;handleFiles(e.dataTransfer.files)});

/* ---------- запуск ---------- */
const R={running:false,sleepT:0,sleepR:null,
 ui(){const alive=this.running||TK.alive()||TT.alive();$('#stop').hidden=!alive;$('#run').classList.toggle('busy',this.running);replUI();gfxUI()}
};
function mainFile(){const f=cur();if(isPy(f))return f;const l=fileOf(lastPy);if(isPy(l))return l;return WS.files.find(isPy)}
const HEAVY=/^\s*(?:import|from)\s+(numpy|pandas|matplotlib|PIL|scipy|sympy|sklearn|networkx|bs4|requests|regex|yaml|lxml|shapely|statsmodels|seaborn|bokeh|altair|plotly|cv2|skimage|pygame|openpyxl|xlrd)\b/m;
async function loadLibs(code){
 if(!py.loadPackagesFromImports)return;
 const heavy=HEAVY.exec(code);let w=null;
 if(heavy)w=CON.sys('<span class="spin"></span>Завантаження бібліотеки '+esc(heavy[1])+'…');
 try{await py.loadPackagesFromImports(code,{messageCallback:()=>{},errorCallback:()=>{}})}
 catch(e){if(heavy)CON.sys('Не вдалося завантажити бібліотеку '+esc(heavy[1])+'. Для першого завантаження потрібен інтернет.')}
 finally{if(w)w.remove()}
 try{if(/\bmatplotlib\b/.test(code))py.runPython('_lpide.hook_plots()');if(/\bPIL\b/.test(code))py.runPython('_lpide.hook_pil()')}catch(e){}
}
const mob=()=>matchMedia('(max-width:900px)').matches;
async function runCode(){
 flushEd();
 const m=mainFile();
 if(!m){toast(WS.files.length?'Відкрий файл .py, щоб запустити його':'Спершу створи файл .py');return}
 if(R.running||replBusy){stopCode();await new Promise(r=>setTimeout(r,60))}
 lastPy=m.n;S.set('lastPy',m.n);
 const txt=WS.files.filter(f=>f.k==='t'&&f!==m),bin=WS.files.filter(f=>f.k==='b');
 const fl=[[m.n,m.c],...txt.map(f=>[f.n,f.c])];
 CON.clear();TK.reset();TT.reset();IMG.clear();setErr(0);LP.queue=[];LP.stop=false;
 R.running=true;R.ui();openCon();
 if(mob())$('#conp').scrollIntoView({block:'nearest',behavior:'smooth'});
 let wait=null;
 if(!py)wait=CON.sys('<span class="spin"></span>'+(PY_HERE?'Запуск Python…':'Завантаження Python… (лише перший раз)'));
 try{
  await loadPy();
  if(wait){wait.remove();wait=null}
  await loadLibs(fl.filter(x=>/\.pyw?$/i.test(x[0])).map(x=>x[1]).join('\n'));
  py.globals.set('_lp_items',JSON.stringify([...fl.map(x=>[x[0],'t',x[1]]),...bin.map(f=>[f.n,'b',f.d])]));
  py.runPython('import _lpide\n_lpide.hashes(_lp_items)\ndel _lp_items');
  LP.busy=true;
  py.globals.set('_lp_payload',JSON.stringify({files:fl,assets:bin.map(f=>[f.n,f.d]),main:m.n}));
  await py.runPythonAsync('import _lp\n_lp.run(_lp_payload)');
 }catch(e){
  if(wait)wait.remove();
  if(!py)CON.sys('Не вдалося завантажити Python. Перевір підключення до інтернету й спробуй ще раз.');
  else{console.error(e);CON.write(String(e&&e.message||e)+'\n','err')}
 }finally{
  LP.busy=false;R.running=false;
  if(LP.stop){TK.close();TT.stopAnim();LP.stop=false;LP.queue=[]}
  const q=LP.queue;LP.queue=[];q.forEach(x=>LP.emit(x));
  TK.focusFirst();R.ui();syncBack();
  taskAfterRun(m);
 }
}
function stopCode(){
 LP.stop=true;
 if(CON.pending){CON.pending('')}
 if(R.sleepR){clearTimeout(R.sleepT);R.sleepR();R.sleepR=null}
 if(!R.running&&!replBusy){TK.close();TT.stopAnim();LP.stop=false}
 R.ui();syncBack();
}
/* файли, які створила чи змінила програма, — у список файлів */
function syncBack(){
 if(!py||shared===undefined)return;
 let items;try{items=JSON.parse(py.runPython('import _lpide\n_lpide.scan()'))}catch(e){return}
 if(!items.length)return;
 const made=[],upd=[];
 for(const it of items){
  const n=it.n;if(n.includes('/')||n.length>60)continue;
  const old=fileOf(n);
  if(old&&isPy(old))continue;           // свої .py не перезаписуємо
  const f=it.t!==undefined?{n,k:'t',c:it.t}:{n,k:'b',m:MIME[ext(n)]||'application/octet-stream',d:it.b};
  if(old){if(old.k==='t'&&f.k==='t'&&old.c===f.c)continue;Object.assign(old,f);if(f.k==='t')delete old.d;else delete old.c;upd.push(n)}
  else{WS.files.push(f);made.push(n)}
 }
 if(!made.length&&!upd.length)return;
 if(upd.includes(WS.act))loadEditor();else renderFiles();
 save();
 toast((made.length?'Програма створила: '+made.join(', '):'')+(made.length&&upd.length?' · ':'')+(upd.length?'оновила: '+upd.join(', '):''));
}
function showError(o){
 const d=document.createElement('div');d.className='eb'+(o.stop?' st':'');
 const fn=o.file==='<консоль>'?'':o.file,main=lastPy;
 const where=o.line?(fn&&fn!==main?fn+', рядок '+o.line:fn?'Рядок '+o.line:'Консоль')+': ':'';
 d.innerHTML='<b>'+esc(where+o.title)+'</b>'+(o.hint?'<span class="h">'+esc(o.hint)+'</span>':'')+(o.raw?'<code>'+esc(o.raw)+'</code>':'');
 if(o.line&&fn!==''){
  const target=fileOf(fn||main);
  if(target&&target.k==='t'){
   const go=()=>{if(WS.act!==target.n)openFile(target.n);
    setErr(o.line);const ls=ta.value.split('\n');let p=0;for(let i=0;i<o.line-1&&i<ls.length;i++)p+=ls[i].length+1;
    ta.scrollTop=Math.max(0,(o.line-4)*LH);sync();
    if(!mob()){ta.focus({preventScroll:true});ta.setSelectionRange(p,p)}};
   d.onclick=go;d.title='Перейти до рядка '+o.line;d.classList.add('go');
   if(target.n===WS.act)setErr(o.line);
  }
 }
 CON.block(d);
}
$('#run').onclick=()=>runCode();
$('#stop').onclick=stopCode;
$('#clr').onclick=()=>{CON.clear();if(!R.running){TK.reset();TT.reset();R.ui()}};

/* ---------- консоль >>> ---------- */
const replIn=$('#replIn');let rbuf='',hist=S.get('hist',[]),hi=-1,replBusy=false;
function replUI(){$('#repl').hidden=R.running||replBusy}
replIn.addEventListener('keydown',async e=>{
 if(e.key==='ArrowUp'||e.key==='ArrowDown'){
  if(!hist.length)return;e.preventDefault();
  hi=e.key==='ArrowUp'?Math.min(hist.length-1,hi+1):Math.max(-1,hi-1);
  replIn.value=hi<0?'':hist[hist.length-1-hi];return}
 if(e.key!=='Enter'||e.isComposing)return;
 e.preventDefault();
 const line=replIn.value;replIn.value='';hi=-1;
 CON.write((rbuf?'... ':'>>> ')+line+'\n','in');
 if(!rbuf&&!line.trim())return;
 if(line.trim()){hist=hist.filter(x=>x!==line).concat(line).slice(-60);S.set('hist',hist)}
 rbuf=rbuf?rbuf+'\n'+line:line;
 replBusy=true;R.ui();
 let wait=null;
 try{
  if(!py)wait=CON.sys('<span class="spin"></span>'+(PY_HERE?'Запуск Python…':'Завантаження Python…'));
  await loadPy();if(wait){wait.remove();wait=null}
  py.globals.set('_lp_src',rbuf);
  if(line.trim()&&py.runPython('import _lpide\n_lpide.need_more(_lp_src)')){$('#rp').textContent='...';return}
  const src=rbuf;rbuf='';$('#rp').textContent='>>>';
  await loadLibs(src);
  py.globals.set('_lp_src',src);
  LP.busy=true;LP.stop=false;
  await py.runPythonAsync('_lpide.repl(_lp_src)');
 }catch(err){if(wait)wait.remove();rbuf='';$('#rp').textContent='>>>';if(!py)CON.sys('Не вдалося завантажити Python. Перевір інтернет.');else CON.write(String(err&&err.message||err)+'\n','err')}
 finally{
  LP.busy=false;replBusy=false;
  if(LP.stop){LP.stop=false;LP.queue=[]}
  const q=LP.queue;LP.queue=[];q.forEach(x=>LP.emit(x));
  R.ui();syncBack();
  if(!mob())replIn.focus({preventScroll:true});
  CON.scroll();
 }
});
$('#out').addEventListener('click',e=>{if(e.target===$('#out')||e.target===con){const s=getSelection();if(!s||s.isCollapsed){const i=con.querySelector('input');(i||(!$('#repl').hidden&&replIn)||con).focus({preventScroll:true})}}});

/* ---------- вікно програми (tkinter / turtle) ---------- */
const gfx=$('#gfx');
function gfxUI(){const on=winsEl.children.length>0;if(gfx.hidden===on){gfx.hidden=!on;$('#work').classList.toggle('wg',on);requestAnimationFrame(fitAll);if(on&&mob())gfx.scrollIntoView({block:'nearest',behavior:'smooth'})}}
new MutationObserver(gfxUI).observe(winsEl,{childList:true});
$('#gfxX').onclick=()=>{stopCode();TK.close();TT.reset();R.ui()};

/* ---------- завдання з курсів ---------- */
const G=f=>((f||[]).find(x=>x[0]==='grades.py')||['',''])[1];
const M=f=>((f||[])[0]||['',''])[1];
const tKey=t=>t.g+'-'+t.n;
const TBY={};TASKS.forEach(t=>{TBY[tKey(t)]=t});
const tBind=S.get('tbind',{}),tMan=S.get('tman',{}),tRes=S.get('tres',{});
let tDone=new Set(S.get('tdone',[])),tG=S.get('tg',0),tCur=null;
const COURSE_T={7:'Python з нуля',8:'Основи Python і графічний інтерфейс',9:'Списки, рядки, словники, файли та ігри'};
function autoTest(x,c,f,r){
 if(!x)return false;
 if(Array.isArray(x))return x.every(y=>autoTest(y,c,f,r));
 if(x instanceof RegExp)return x.test(c);
 if(typeof x==='function'){try{return !!x(c,f,r)}catch(e){return false}}
 const m=/^(.*)\*(\d+)$/.exec(x);
 if(m){let n=0,i=-1;while((i=c.indexOf(m[1],i+1))>=0)n++;return n>=+m[2]}
 return c.includes(x);
}
function noComments(s){return s.split('\n').map(l=>{let q=null;for(let i=0;i<l.length;i++){const ch=l[i];if(q){if(ch==='\\'){i++;continue}if(ch===q)q=null}else if(ch==='"'||ch==="'")q=ch;else if(ch==='#')return l.slice(0,i)}return l}).join('\n')}
const isBonus=x=>/^\s*Бонус/i.test(String(x).replace(/<[^>]+>/g,''));
function tFiles(k){
 const t=TBY[k],main=fileOf(tBind[k]);if(!t||!main||main.k!=='t')return null;
 return [[main.n,main.c],...t.files.slice(1).map(x=>fileOf(x[0])).filter(f=>f&&f.k==='t').map(f=>[f.n,f.c])];
}
function tState(k){
 const t=TBY[k],fl=tFiles(k);
 if(!fl)return t.ok.map(()=>false);
 const raw=fl.map(f=>f[1]).join('\n'),c=noComments(raw),man=tMan[k]||{},tr=tRes[k],h=hashStr(fl[0][1]);
 return t.ok.map((x,i)=>{const r=t.au[i];
  if(r==='@')return !!tr&&tr.h===h&&tr.r.length>0&&tr.r.every(Boolean);
  if(r==null)return !!man[i];
  return autoTest(r,c,fl,raw)});
}
function evalTask(k,fromEdit){
 const t=TBY[k];if(!t)return;
 const st=tState(k);
 if(tCur===k)st.forEach((on,i)=>{const el=$('#tChk input[data-c="'+i+'"]');if(el)el.checked=on});
 const all=t.ok.every((x,i)=>isBonus(x)||st[i]);
 if(all&&!tDone.has(k)&&tFiles(k)){tDone.add(k);S.set('tdone',[...tDone]);renderTaskList();if(tCur===k)markDone();toast('Усі вимоги виконано — завдання зараховано!')}
 else if(!all&&tDone.has(k)&&fromEdit){tDone.delete(k);S.set('tdone',[...tDone]);renderTaskList();if(tCur===k)markDone()}
}
function boundTask(n){for(const k in tBind)if(tBind[k]===n&&TBY[k])return k;
 for(const k in tBind){const t=TBY[k];if(t&&t.files.slice(1).some(x=>x[0]===n))return k}return null}
let tsT=0;function taskSoon(){clearTimeout(tsT);tsT=setTimeout(()=>{const k=boundTask(WS.act);if(k)evalTask(k,true)},500)}
function renderTaskList(){
 const q=($('#tSearch').value||'').trim().toLowerCase();
 $$('.tf .ch').forEach(b=>b.classList.toggle('on',+b.dataset.g===tG));
 let h='',lastG=0;
 TASKS.forEach(t=>{
  if(tG&&t.g!==tG)return;
  if(q&&!(t.t+' '+t.s+' '+t.mk+' '+t.task).toLowerCase().includes(q))return;
  if(t.g!==lastG){lastG=t.g;h+='<h3 class="tgh">'+t.g+' клас</h3>'}
  const k=tKey(t),d=tDone.has(k),b=!!fileOf(tBind[k]);
  h+='<button class="ti'+(d?' d':b?' b':'')+'" data-k="'+k+'"><b aria-hidden="true">'+(d?'<svg><use href="#i-check"/></svg>':t.n)+'</b><span><span class="tt">'+esc(t.s)+'</span>'+'</span></button>';
 });
 $('#tItems').innerHTML=h||'<p class="hint pad">Нічого не знайдено.</p>';
}
$('.tf').onclick=e=>{const b=e.target.closest('[data-g]');if(!b)return;tG=+b.dataset.g;S.set('tg',tG);renderTaskList()};
$('#tSearch').oninput=renderTaskList;
$('#tItems').onclick=e=>{const b=e.target.closest('[data-k]');if(b)openTask(b.dataset.k,false,true)};
function markDone(){const m=$('#tMark');if(m){const d=tDone.has(tCur);m.hidden=!d}}
function openTask(k,noHash,open){
 const t=TBY[k];if(!t)return;
 tCur=k;S.set('tcur',k);setSide('tasks',open);
 const has=!!fileOf(tBind[k]),T=t.T;
 $('#tList').hidden=true;const d=$('#tDet');d.hidden=false;
 d.innerHTML='<button class="tback" id="tBack"><svg><use href="#i-back"/></svg>Усі завдання</button>'+
  '<p class="tmeta">'+t.g+' клас · урок '+t.n+'<span id="tMark" class="tok"'+(tDone.has(k)?'':' hidden')+'><svg><use href="#i-check"/></svg>виконано</span></p>'+
  '<h2 class="tth">'+esc(t.t)+'</h2>'+
  (t.sit?'<p class="tsit">'+t.sit+'</p>':'')+
  '<div class="tbox"><h3>Завдання'+(t.mk?' · '+esc(t.mk):'')+'</h3><p>'+t.task+'</p>'+
  (t.io?'<h4>Приклад результату</h4><pre class="io">'+esc(t.io)+'</pre>':'')+'</div>'+
  '<div class="tacts">'+(has?'<button class="btn pr" id="tIns"><svg><use href="#i-file"/></svg>Відкрити '+esc(tBind[k])+'</button><button class="btn" id="tReset" title="Замінити код заготовкою">Почати заново</button>':'<button class="btn pr" id="tIns"><svg><use href="#i-plus"/></svg>Вставити заготовку</button>')+'</div>'+
  '<h3 class="tsub">Вимоги</h3><ul class="chk" id="tChk">'+t.ok.map((x,i)=>{const r=t.au[i],auto=r!=null;
   return '<li class="'+(auto?'au':'mn')+'"><label><input type="checkbox" data-c="'+i+'"'+(auto?' disabled tabindex="-1"':'')+'><span>'+x+(auto?'<svg class="ai" aria-label="перевіряється автоматично"><title>Перевіряється автоматично</title><use href="#i-bolt"/></svg>':'<small class="tcl">відміть сам</small>')+'</span></label></li>'}).join('')+'</ul>'+
  (T?'<div class="tst"><button class="btn" id="tRun"><svg><use href="#i-task"/></svg>Перевірити завдання</button><span class="hint">Програма запуститься '+(T.some(x=>x.i&&x.i.length)?'з різними даними ':'')+'й результат порівняється з очікуваним.</span><ol class="tsl" id="tsl"></ol></div>':'')+
  (t.hints&&t.hints.length?'<h3 class="tsub">Підказки</h3><div class="hints">'+t.hints.map((x,i)=>'<details><summary>Підказка '+(i+1)+'</summary><p>'+x+'</p></details>').join('')+'</div>':'')+
  '<a class="tlink" href="'+esc(t.u)+'" target="_blank" rel="noopener noreferrer">Теорія до уроку в курсі '+t.g+' класу<svg><use href="#i-ext"/></svg></a>';
 $('#tBack').onclick=()=>{tCur=null;S.set('tcur',null);$('#tDet').hidden=true;$('#tList').hidden=false;renderTaskList();if(location.hash.startsWith('#task='))history.replaceState(null,'','#tasks')};
 $('#tIns').onclick=()=>insertTask(k,false);
 if($('#tReset'))$('#tReset').onclick=()=>insertTask(k,true);
 if($('#tRun'))$('#tRun').onclick=()=>runTests(k,false);
 $('#tChk').onchange=e=>{const i=e.target.dataset.c;if(i===undefined)return;const m=tMan[k]||(tMan[k]={});m[i]=e.target.checked;S.set('tman',tMan);evalTask(k,true)};
 renderTests(k);evalTask(k,false);
 $('#side').scrollTop=0;$('#sTasks').scrollTop=0;
 if(!noHash&&location.hash!=='#task='+k)history.replaceState(null,'','#task='+k);
}
async function insertTask(k,reset){
 if(shared){toast('Спершу збережи код з посилання у свої файли');return}
 const t=TBY[k];let main=fileOf(tBind[k]);
 if(main&&!reset){openFile(main.n);return}
 if(reset&&!await confirmD('Почати заново?','Код у файлі <b>'+esc(main.n)+'</b> буде замінено заготовкою завдання.','Замінити',true))return;
 const head='# Завдання: '+t.g+' клас, урок '+t.n+' — '+t.s+'\n';
 t.files.forEach((x,i)=>{
  if(i===0){const c=head+x[1];if(main){main.c=c}else{main={n:uniqueName('task'+t.g+'_'+t.n+'.py'),k:'t',c};WS.files.push(main)}tBind[k]=main.n;return}
  const f=fileOf(x[0]);if(f&&!reset)return;
  if(f){f.k='t';f.c=x[1];delete f.d}else WS.files.push({n:x[0],k:'t',c:x[1]});
  if(!WS.open.includes(x[0]))WS.open.push(x[0]);
 });
 S.set('tbind',tBind);delete tRes[k];S.set('tres',tRes);
 save();openFile(main.n);if(reset)loadEditor();
 openTask(k,true);toast(reset?'Код замінено заготовкою':'Заготовку вставлено: '+main.n);
}
/* автотести (7 клас): програма запускається з підготовленими даними */
const normO=s=>String(s).toLowerCase().replace(/[ \t]+/g,' ').replace(/ ?\n ?/g,'\n');
function pmatch(p,out,t){if(p instanceof RegExp)return p.test(out);if(typeof p==='function')return !!p(out,t);return normO(out).includes(normO(p))}
let testing=false;
async function runTests(k,quiet){
 const t=TBY[k];if(!t||!t.T||testing)return;
 flushEd();const fl=tFiles(k);
 if(!fl){if(!quiet)toast('Спершу встав заготовку й напиши код');return}
 testing=true;const b=$('#tRun');if(b&&tCur===k){b.disabled=true;b.innerHTML='<span class="spin"></span>Перевіряю…'}
 try{
  await loadPy();
  const code=fl[0][1];
  py.globals.set('_lpc_payload',JSON.stringify({code,tests:t.T.map(x=>({i:x.i||[],seed:x.seed}))}));
  const res=JSON.parse(py.runPython('import _lpcheck\n_lpcheck.run(_lpc_payload)'));
  const pure=o=>o.replace(/\x01[^\x02]*\x02?/g,''),shown=o=>o.replace(/[\x01\x02]/g,'');
  const r=res.map((x,j)=>{const T=t.T[j],o=pure(x.out);return !x.err&&(T.o||[]).every(p=>pmatch(p,o,T))&&!(T.n||[]).some(p=>pmatch(p,o,T))});
  tRes[k]={h:hashStr(code),r,o:res.map(x=>shown(x.out).slice(0,700)),e:res.map(x=>x.err)};S.set('tres',tRes);
  renderTests(k);evalTask(k,true);
  if(!quiet){const n=r.filter(Boolean).length;toast(n===r.length?'Усі тести пройдено!':'Пройдено тестів: '+n+' з '+r.length)}
 }catch(e){console.error(e);if(!quiet)toast('Не вдалося запустити перевірку. Перевір інтернет.')}
 finally{testing=false;const b2=$('#tRun');if(b2){b2.disabled=false;b2.innerHTML='<svg><use href="#i-task"/></svg>Перевірити завдання'}}
}
function renderTests(k){
 const t=TBY[k],box=$('#tsl');if(!box||!t.T)return;
 const r=tRes[k],fl=tFiles(k);
 if(!r){box.innerHTML='';return}
 if(!fl||r.h!==hashStr(fl[0][1])){box.innerHTML='<li class="old">Код змінився після перевірки. Натисни «Перевірити завдання» ще раз.</li>';return}
 box.innerHTML=t.T.map((x,j)=>'<li class="'+(r.r[j]?'ok':'bad')+'"><b><svg><use href="#'+(r.r[j]?'i-check':'i-x')+'"/></svg></b><div><span>Тест '+(j+1)+': '+x.d+'</span>'+
  (r.r[j]?'':(r.e[j]?'<em>'+esc(r.e[j])+'</em>':'')+'<details><summary>Що вивела програма</summary><pre>'+esc(r.o[j]||'(нічого)')+'</pre></details>')+'</div></li>').join('');
}
function taskAfterRun(m){const k=boundTask(m.n);if(!k)return;const t=TBY[k];evalTask(k,true);
 if(t.T&&tFiles(k)&&!(tRes[k]&&tRes[k].h===hashStr(tFiles(k)[0][1])))setTimeout(()=>runTests(k,true),30)}
function checkCurrent(){
 const k=boundTask(WS.act)||tCur;
 if(!k){toast('Цей файл не пов\'язаний із завданням. Відкрий вкладку «Завдання».');setSide('tasks',true);return}
 openTask(k,false,true);if(TBY[k].T)runTests(k,false);else{evalTask(k,true);toast(tDone.has(k)?'Усі вимоги виконано!':'Перевір позначки у списку вимог')}
}

/* ---------- бічна панель ---------- */
function setSide(s,open){
 $$('.st').forEach(b=>b.setAttribute('aria-selected',String(b.dataset.s===s)));
 $('#sFiles').hidden=s!=='files';$('#sTasks').hidden=s!=='tasks';S.set('side',s);
 if(s==='tasks'&&!$('#tList').hidden)renderTaskList();
 if(open){openSideM();if(work.classList.contains('shut'))setShut(false)}
}
$('.stabs').onclick=e=>{const b=e.target.closest('.st');if(b)setSide(b.dataset.s,true)};
function openSideM(){if(!mob())return;$('#side').classList.add('open');$('#sideBtn').setAttribute('aria-expanded','true');$('#scrim').hidden=false}
function closeSideM(){if(!$('#side').classList.contains('open'))return;$('#side').classList.remove('open');$('#sideBtn').setAttribute('aria-expanded','false');if($('#panel').hidden)$('#scrim').hidden=true}
$('#sideBtn').onclick=()=>$('#side').classList.contains('open')?closeSideM():openSideM();

/* ---------- меню ---------- */
let openM=null;
function closeMenus(){if(!openM)return;openM.dd.hidden=true;openM.b.setAttribute('aria-expanded','false');openM=null}
function openMenu(b){
 closeMenus();const dd=b.parentNode.querySelector('.dd');
 refreshMenu();dd.hidden=false;b.setAttribute('aria-expanded','true');openM={b,dd};
 const r=b.getBoundingClientRect(),vw=document.documentElement.clientWidth;
 dd.style.top=(r.bottom+4)+'px';dd.style.left=Math.max(8,Math.min(r.left,vw-dd.offsetWidth-8))+'px';
 dd.style.maxHeight=(innerHeight-r.bottom-16)+'px';
}
function refreshMenu(){
 const f=cur(),t=!!f&&f.k==='t';
 $$('.dd [data-a]').forEach(x=>{const a=x.dataset.a;
  if(['rename','close','delete','save'].includes(a))x.disabled=!f||(shared&&a!=='save'&&a!=='close');
  if(['undo','redo','copyall','selall','comment','indent','dedent'].includes(a))x.disabled=!t;
  if(a==='stop')x.disabled=!(R.running||TK.alive()||TT.alive()||replBusy);
  if(a==='saveall')x.disabled=!WS.files.length;
 });
 $$('[data-a^="th-"]').forEach(x=>x.setAttribute('aria-pressed',String(x.dataset.a==='th-'+document.documentElement.dataset.theme)));
}
$('#menubar').addEventListener('click',e=>{const b=e.target.closest('.mbb');if(!b)return;if(openM&&openM.b===b)closeMenus();else openMenu(b)});
$('#menubar').addEventListener('mouseover',e=>{const b=e.target.closest('.mbb');if(b&&openM&&openM.b!==b)openMenu(b)});
$('#menubar').addEventListener('keydown',e=>{
 if(!openM)return;const items=[...openM.dd.querySelectorAll('.mi:not([disabled]),.ch')];const i=items.indexOf(document.activeElement);
 if(e.key==='ArrowDown'){e.preventDefault();(items[i+1]||items[0]).focus()}
 else if(e.key==='ArrowUp'){e.preventDefault();(items[i-1]||items[items.length-1]).focus()}
 else if(e.key==='ArrowRight'||e.key==='ArrowLeft'){e.preventDefault();const bs=$$('.mbb'),j=bs.indexOf(openM.b);const nb=bs[(j+(e.key==='ArrowRight'?1:bs.length-1))%bs.length];openMenu(nb);nb.focus()}
});
document.addEventListener('pointerdown',e=>{if(openM&&!e.target.closest('.mb'))closeMenus()});
addEventListener('resize',closeMenus);

/* ---------- усі дії (меню, кнопки, панель) ---------- */
function act(a){
 switch(a){
  case 'new':newFile();break;
  case 'open':pickFiles();break;
  case 'addimg':pickFiles('img');break;
  case 'save':downloadFile();break;
  case 'saveall':saveAll();break;
  case 'rename':renameFile();break;
  case 'close':if(WS.act)closeTab(WS.act);break;
  case 'delete':deleteFile();break;
  case 'share':openShare();break;
  case 'home':go('');break;
  case 'undo':ta.focus();document.execCommand('undo');break;
  case 'redo':ta.focus();document.execCommand('redo');break;
  case 'copyall':flushEd();copyText(ta.value).then(()=>toast('Код скопійовано'),()=>toast('Не вдалося скопіювати'));break;
  case 'selall':ta.focus();ta.select();break;
  case 'comment':ta.focus();commentSel();break;
  case 'indent':ta.focus();indentSel(false);break;
  case 'dedent':ta.focus();indentSel(true);break;
  case 'fs-':setFs(fs-1);break;
  case 'fs+':setFs(fs+1);break;
  case 'th-dark':setTheme('dark');break;
  case 'th-light':setTheme('light');break;
  case 'run':runCode();break;
  case 'stop':stopCode();break;
  case 'clear':$('#clr').click();break;
  case 'check':checkCurrent();break;
  case 'tasks':showIDE();setSide('tasks',true);break;
  case 'about':openPanel('pAbout');break;
  case 'keys':openPanel('pKeys');break;
  case 'howfiles':openPanel('pRules');break;
  case 'snip':{const f=cur();if(!f)break;const m=mainFile();const code='import tkinter as tk\n\nroot = tk.Tk()\nimg = tk.PhotoImage(file="'+f.n+'")\ntk.Label(root, image=img).pack()\nroot.mainloop()\n';
   if(m&&!m.c.trim()){m.c=code;openFile(m.n);loadEditor()}else{const n=uniqueName('show_image.py');addFile({n,k:'t',c:code})}break}
 }
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-a]');if(!b||b.disabled)return;
 if(b.closest('.dd'))closeMenus();
 act(b.dataset.a);
});

/* ---------- клавіатура ---------- */
addEventListener('keydown',e=>{
 if(e.key==='Escape'){if(!dlg.hidden){dlgEnd(null);return}if(!$('#shm').hidden){closeShare();return}if(openM){const b=openM.b;closeMenus();b.focus();return}if(!$('#panel').hidden){closePanel();return}closeSideM();return}
 if($('#ide').hidden||!dlg.hidden)return;
 const c=e.ctrlKey||e.metaKey,k=e.key.toLowerCase();
 if((c&&e.key==='Enter')||e.key==='F5'){e.preventDefault();runCode()}
 else if(c&&!e.shiftKey&&(k==='s'||k==='ы'||k==='і')){e.preventDefault();downloadFile()}
 else if(c&&!e.shiftKey&&(k==='o'||k==='щ')){e.preventDefault();pickFiles()}
 else if(e.altKey&&!c&&(e.code==='KeyN')){e.preventDefault();newFile()}
});

/* ---------- панель керування ---------- */
const panel=$('#panel');
function openPanel(sec){
 closeMenus();closeSideM();panel.hidden=false;$('#scrim').hidden=false;
 requestAnimationFrame(()=>panel.classList.add('on'));
 $$('[data-panel]').forEach(b=>b.setAttribute('aria-expanded','true'));
 if(sec){const s=$('#'+sec);if(s)setTimeout(()=>s.scrollIntoView({block:'start',behavior:'smooth'}),60)}else $('#pnX').focus();
}
function closePanel(){panel.classList.remove('on');$$('[data-panel]').forEach(b=>b.setAttribute('aria-expanded','false'));setTimeout(()=>{panel.hidden=true},220);if(!$('#side').classList.contains('open'))$('#scrim').hidden=true}
$$('[data-panel]').forEach(b=>b.onclick=()=>openPanel());
$('#pnX').onclick=closePanel;
$('#scrim').onclick=()=>{if(!panel.hidden)closePanel();closeSideM()};

/* ---------- тема, шрифт, підказки ---------- */
function setTheme(t){document.documentElement.dataset.theme=t;S.set('theme',t);document.querySelector('meta[name=theme-color]').content=t==='dark'?'#0f1117':'#f3f5f9';refreshMenu()}
let fs=S.get('fs',14);
function setFs(v){fs=Math.max(11,Math.min(22,+v||14));LH=Math.round(fs*1.5);document.documentElement.style.setProperty('--efs',fs+'px');document.documentElement.style.setProperty('--elh',LH+'px');$('#fsV').textContent=fs;S.set('fs',fs);gutKey='';if(!$('#edBox').hidden)updateGutter()}
const acBoxes=[$('#acT'),$('#acT2')];
function syncAC(){acBoxes.forEach(b=>b.checked=AC.on)}
acBoxes.forEach(b=>b.onchange=()=>{AC.on=b.checked;syncAC();toast(AC.on?'Підказки увімкнено':'Підказки вимкнено')});

/* ---------- повзунки розмірів ---------- */
function drag(handle,onMove,cursor){
 handle.addEventListener('pointerdown',e=>{if(mob())return;e.preventDefault();handle.setPointerCapture(e.pointerId);document.body.classList.add('drag');document.body.style.cursor=cursor;
  const mv=ev=>onMove(ev),up=()=>{handle.removeEventListener('pointermove',mv);handle.removeEventListener('pointerup',up);document.body.classList.remove('drag');document.body.style.cursor='';fitAll()};
  handle.addEventListener('pointermove',mv);handle.addEventListener('pointerup',up)});
}
const work=$('#work');
/* бічну панель можна повністю сховати; повертає маленька кнопка > посередині */
function setShut(v){work.classList.toggle('shut',v);$('#sideShow').hidden=!v;S.set('shut',v?1:0)}
$('#sideHide').onclick=()=>setShut(true);
$('#sideShow').onclick=()=>setShut(false);
function setSW(w){w=Math.max(200,Math.min(480,w));work.style.setProperty('--sw',w+'px');S.set('sw',w)}
function setCH(h){const max=$('.center').getBoundingClientRect().height-140;h=Math.max(90,Math.min(Math.max(120,max),h));work.style.setProperty('--ch',h+'px');S.set('ch',h)}
drag($('#rzSide'),e=>setSW(e.clientX-work.getBoundingClientRect().left),'col-resize');
drag($('#rzCon'),e=>{if($('#conp').classList.contains('shut'))return;setCH($('.center').getBoundingClientRect().bottom-e.clientY)},'row-resize');
$('#rzSide').onkeydown=e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();setSW(S.get('sw',300)+(e.key==='ArrowRight'?20:-20))}};
$('#rzCon').onkeydown=e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setCH(S.get('ch',230)+(e.key==='ArrowUp'?20:-20))}};
function openCon(){if($('#conp').classList.contains('shut'))toggleCon()}
function toggleCon(){const s=$('#conp').classList.toggle('shut');work.classList.toggle('cshut',s);$('#conTg').setAttribute('aria-expanded',String(!s));S.set('cshut',s)}
$('#conTg').onclick=toggleCon;

/* ---------- посилання з кодом ---------- */
const b64u=u=>{let s='';for(let i=0;i<u.length;i+=8192)s+=String.fromCharCode.apply(null,u.subarray(i,i+8192));return btoa(s).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')};
const ub64=s=>{s=s.replace(/-/g,'+').replace(/_/g,'/');const b=atob(s+'==='.slice((s.length+3)%4));const u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u};
const pipe=(u,t)=>new Response(new Blob([u]).stream().pipeThrough(t)).arrayBuffer().then(b=>new Uint8Array(b));
async function pack(o){
 const u=new TextEncoder().encode(JSON.stringify(o));
 if(window.CompressionStream){try{return '1'+b64u(await pipe(u,new CompressionStream('deflate-raw')))}catch(e){}}
 return '0'+b64u(u);
}
async function unpack(s){
 let u=ub64(decodeURIComponent(s.slice(1)));
 if(s[0]==='1'){if(!window.DecompressionStream)throw new Error('old');u=await pipe(u,new DecompressionStream('deflate-raw'))}
 return JSON.parse(new TextDecoder().decode(u));
}
const shm=$('#shm');let shW='cur';
const BASE='https://whyuxavier.github.io/python-maysternia/';
async function buildShare(){
 flushEd();const f=cur();
 let list=shW==='cur'?(f&&f.k==='t'?[f]:[]):WS.files.filter(x=>x.k==='t');
 if(!list.length&&shW==='cur'){shW='all';list=WS.files.filter(x=>x.k==='t');syncShW()}
 if(!list.length){$('#shL').value='';$('#shN').textContent='Немає текстових файлів, якими можна поділитися.';return}
 const o={v:1,a:list.includes(f)?f.n:list[0].n,f:list.map(x=>[x.n,x.c])};
 const base=/^https?:$/.test(location.protocol)&&location.hostname!=='localhost'?location.origin+location.pathname:BASE;
 const url=base+'#s='+await pack(o);
 $('#shL').value=url;
 const bin=WS.files.some(x=>x.k==='b');
 $('#shN').textContent=(list.length===1?'Файл: '+list[0].n:'Файлів: '+list.length)+' · '+url.length+' символів'+(url.length>8000?' — посилання довге, деякі месенджери можуть його обрізати.':'.')+(bin&&shW==='all'?' Зображення й інші двійкові файли до посилання не додаються.':'');
}
function syncShW(){$$('#shWhat button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.w===shW)))}
async function openShare(){
 if(!WS.files.some(x=>x.k==='t')){toast('Немає файлів, якими можна поділитися');return}
 closeMenus();shW=WS.files.filter(x=>x.k==='t').length>1&&!(cur()&&cur().k==='t')?'all':'cur';syncShW();shm.hidden=false;await buildShare();$('#shCopy').focus();
}
function closeShare(){shm.hidden=true}
$('#shWhat').onclick=e=>{const b=e.target.closest('[data-w]');if(!b)return;shW=b.dataset.w;syncShW();buildShare()};
$('#shX').onclick=closeShare;shm.onclick=e=>{if(e.target===shm)closeShare()};
$('#shCopy').onclick=()=>{const v=$('#shL').value;if(!v)return;copyText(v).then(()=>toast('Посилання скопійовано'),()=>{$('#shL').select();toast('Скопіюй посилання вручну')})};
$('#shareBtn').onclick=openShare;
async function openShared(s){
 let o;
 try{o=await unpack(s)}catch(e){toast('Посилання пошкоджене або браузер застарий');go('#ide',true);return}
 // посилання «Здати роботу» зі старого курсу 8 класу, який був за цією адресою
 if(o&&(o.l!==undefined||o.n!==undefined)&&!o.a){location.replace('../learn-python-8/'+location.hash);return}
 if(!o||!Array.isArray(o.f)||!o.f.length){toast('У посиланні немає коду');go('#ide',true);return}
 if(!shared)MY=WS;
 const files=o.f.slice(0,30).map(f=>({n:String(f[0]||'main.py').replace(/[\\/:*?"<>|]/g,'_').slice(0,60),k:'t',c:String(f[1]||'')}));
 const seen=new Set();files.forEach(f=>{while(seen.has(f.n))f.n='_'+f.n;seen.add(f.n)});
 shared={n:files.length};
 WS={files,open:files.map(f=>f.n),act:files.some(f=>f.n===o.a)?o.a:files[0].n};
 lastPy=isPy(fileOf(WS.act))?WS.act:(files.find(isPy)||{}).n;
 const sb=$('#shbar');sb.hidden=false;
 sb.innerHTML='<svg><use href="#i-link"/></svg><span><b>Код за посиланням</b> · '+(files.length===1?esc(files[0].n):files.length+' файли')+'. Можна запускати й змінювати — щоб не втратити, збережи у свої файли.</span><button class="btn pr sm" id="shSave">Зберегти у мої файли</button><button class="btn sm" id="shClose">Закрити</button>';
 $('#shSave').onclick=keepShared;$('#shClose').onclick=()=>leaveShared(true);
 document.body.classList.add('sv');
 showIDE(true);loadEditor();
}
function leaveShared(nav){
 if(!shared)return;
 WS=MY;MY=null;shared=null;lastPy=S.get('lastPy',null);$('#shbar').hidden=true;document.body.classList.remove('sv');
 loadEditor();if(nav)history.replaceState(null,'','#ide');
}
function keepShared(){
 flushEd();const sf=WS.files,act=WS.act;let actN=act;
 WS=MY;MY=null;shared=null;$('#shbar').hidden=true;document.body.classList.remove('sv');
 sf.forEach(f=>{const n=uniqueName(f.n);if(f.n===act)actN=n;WS.files.push({n,k:'t',c:f.c});if(!WS.open.includes(n))WS.open.push(n)});
 WS.act=actN;save();loadEditor();history.replaceState(null,'','#ide');toast('Збережено у твої файли');
}

/* ---------- головна ↔ редактор ---------- */
function showIDE(noRoute){
 if(!$('#ide').hidden)return;
 $('#home').hidden=true;$('#ide').hidden=false;document.body.classList.add('in-ide');
 if(!noRoute&&!/^#(ide|tasks|task=|s=)/.test(location.hash))history.pushState(null,'','#ide');
 loadEditor();requestAnimationFrame(fitAll);
}
const kindName=f=>isPy(f)?'Python':isImg(f)?'Зображення':f.k==='t'?'Текст':'Файл';
const whenTxt=t=>t?new Date(t).toLocaleString('uk-UA',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}):'';
const HOME_N=3;let homeAll=false;   // на головній — один рядок із 3 файлів, решта за кнопкою
function renderHomeFiles(){
 const all=WS.files.filter(f=>f&&f.n).slice().sort((a,b)=>(b.u||0)-(a.u||0)),more=all.length>HOME_N;
 if(!more)homeAll=false;
 $('#hFiles').hidden=!all.length;
 $('#hFilesG').innerHTML=(homeAll?all:all.slice(0,HOME_N)).map(f=>'<div class="fci"><button class="fcard" data-hf="'+esc(f.n)+'" title="'+esc(f.n)+'"><svg><use href="#'+FICON(f)+'"/></svg><span class="fc-n">'+esc(f.n)+'</span><small><span class="fc-k">'+kindName(f)+(f.u?' · ':'')+'</span>'+whenTxt(f.u)+'</small></button>'+
  '<button class="ib xs fc-x" data-hd="'+esc(f.n)+'" aria-label="Видалити '+esc(f.n)+'" title="Видалити"><svg><use href="#i-trash"/></svg></button></div>').join('');
 const b=$('#hMore');b.hidden=!more;b.setAttribute('aria-expanded',homeAll);
 $('#hMoreT').textContent=homeAll?'Згорнути':'Показати всі · '+all.length;
 const n=WS.files.length;$('#hCont').hidden=!n;$('#hContT').textContent='Продовжити роботу · '+n+' '+(n%10===1&&n%100!==11?'файл':n%10>=2&&n%10<=4&&(n%100<10||n%100>=20)?'файли':'файлів');
}
function showHome(){
 if(shared)leaveShared(false);
 closeSideM();$('#ide').hidden=true;$('#home').hidden=false;document.body.classList.remove('in-ide');
 homeAll=false;renderHomeFiles();
}
function go(h,replace){
 const u=h?h:location.pathname+location.search;
 if(replace)history.replaceState(null,'',u);else history.pushState(null,'',u);
 route();
}
function route(){
 const h=location.hash;
 closeMenus();
 if(h.startsWith('#s=')){openShared(h.slice(3));return}
 if(shared)leaveShared(false);
 if(h==='#ide'){showIDE(true);return}
 if(h==='#tasks'){showIDE(true);setSide('tasks',true);if(tCur&&$('#tBack'))$('#tBack').click();return}
 let m=/^#task=(\d-\d+)$/.exec(h);
 if(m&&TBY[m[1]]){showIDE(true);openTask(m[1],true,true);return}
 showHome();
}
addEventListener('popstate',route);
addEventListener('hashchange',route);
$('#toHome').onclick=e=>{e.preventDefault();go('')};
$$('.brand').forEach(a=>{if(a.id!=='toHome')a.onclick=e=>{e.preventDefault();go('')}});
$('#hNew').onclick=()=>{showIDE();newFile()};
$('#hOpen').onclick=()=>pickFiles();
$('#hTasks').onclick=()=>{go('#tasks')};
$('#hCont').onclick=()=>{showIDE();if(!WS.act&&WS.files.length)openFile(WS.files[0].n)};
$('#hFilesG').onclick=async e=>{const d=e.target.closest('[data-hd]');if(d){await deleteFile(d.dataset.hd);renderHomeFiles();return}
 const b=e.target.closest('[data-hf]');if(!b)return;showIDE();openFile(b.dataset.hf)};
$('#hMore').onclick=()=>{homeAll=!homeAll;renderHomeFiles()};

/* ---------- запуск застосунку ---------- */
(async()=>{
 setTheme(S.get('theme','dark'));setFs(fs);syncAC();
 if(S.get('sw',0))work.style.setProperty('--sw',S.get('sw')+'px');
 if(S.get('shut',0))setShut(true);
 if(S.get('ch',0))work.style.setProperty('--ch',S.get('ch')+'px');
 if(S.get('cshut',false))toggleCon();
 await loadWS();
 renderTabs();renderTaskList();
 const sd=S.get('side','files')==='tasks'?'tasks':'files';
 const tc=S.get('tcur',null);if(tc&&TBY[tc]&&!/^#task=/.test(location.hash))openTask(tc,true);
 setSide(sd);closeSideM();
 route();R.ui();
 if(typeof preloadPy==='function')preloadPy();
 addEventListener('pointerdown',()=>{if(!$('#ide').hidden)preloadPy()},{once:true});
})();

/* ---------- офлайн-режим (PWA) ---------- */
(()=>{
 if(!('serviceWorker' in navigator)||!/^https?:$/.test(location.protocol))return;
 const PYFILES=['pyodide.js','pyodide.asm.js','pyodide.asm.wasm','python_stdlib.zip','pyodide-lock.json'];
 const warm=reg=>{
  const w=reg&&(reg.active||reg.waiting||reg.installing);if(!w||!navigator.onLine)return;
  const fontCss=[...document.querySelectorAll('link[rel="stylesheet"]')].map(l=>l.href).filter(h=>/^https?:/.test(h)&&!h.startsWith(location.origin));
  w.postMessage({type:'warm',urls:PYFILES.map(f=>PYO+f),fontCss});
 };
 addEventListener('load',()=>{
  navigator.serviceWorker.register('sw.js',{updateViaCache:'none'})
   .then(()=>navigator.serviceWorker.ready).then(reg=>{warm(reg);addEventListener('online',()=>{reg.update().catch(()=>{});warm(reg)})}).catch(()=>{});
  try{navigator.storage&&navigator.storage.persist&&navigator.storage.persist().catch(()=>{})}catch(e){}
 });
 let dp=null;
 addEventListener('beforeinstallprompt',e=>{e.preventDefault();dp=e;$('#instB').hidden=false});
 addEventListener('appinstalled',()=>{dp=null;$('#instB').hidden=true});
 $('#instB').onclick=async()=>{if(!dp)return;const p=dp;dp=null;p.prompt();try{await p.userChoice}catch(e){}$('#instB').hidden=true};
})();
