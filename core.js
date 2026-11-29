/* learn-python — спільні дрібниці, потрібні рушію (engine.js) ще до запуску застосунку (app.js) */
const $=s=>document.querySelector(s);
const $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const ta=$('#ta'),gut=$('#gut'),hl=$('#hl'),eband=$('#eband');
let tt;
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),2200)}
function ins(t){ta.focus();if(!document.execCommand||!document.execCommand('insertText',false,t)){ta.setRangeText(t,ta.selectionStart,ta.selectionEnd,'end');ta.dispatchEvent(new Event('input'))}}
/* налаштування — у localStorage (на одному домені з курсами, тому з префіксом lpide:) */
const S={
 get(k,d){try{const v=localStorage.getItem('lpide:'+k);return v==null?d:JSON.parse(v)}catch(e){return d}},
 set(k,v){try{localStorage.setItem('lpide:'+k,JSON.stringify(v))}catch(e){}}
};
