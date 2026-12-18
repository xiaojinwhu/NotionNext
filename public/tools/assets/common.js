'use strict';
const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s)), zh=document.documentElement.lang.startsWith('zh'), t=(en,cn)=>zh?cn:en, kind=document.body.dataset.tool;
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
let timeout;
function toast(msg){
 clearTimeout(timeout); $('#toast').textContent=msg;$('#toast').hidden=false;
 timeout=setTimeout(()=>$('#toast').hidden=true,2800)
}
// Only fixed action names, tool slugs and UI language. No automatic reporting.
function eventSignal(action){
 document.dispatchEvent(new CustomEvent('littlefish:action',{detail:{action,tool:kind,language:zh?'zh':'en'}}))
}
function download(blob,filename){
 const link=document.createElement('a');
 link.href=URL.createObjectURL(blob);link.download=filename;
 document.body.append(link);link.click();link.remove();eventSignal("download_requested");setTimeout(()=>URL.revokeObjectURL(link.href),60000)
}
function put(k,v){try{localStorage.setItem(k,v)}catch{toast(t('Changes will only last in this tab.','设置仅在此标签页有效。'))}}
$('#mode').onclick=()=>put('lf-dark',document.documentElement.classList.toggle('dark')?'1':'0')
function language(on){$('#langs').hidden=!on;$('#lang').setAttribute('aria-expanded',on)}
if ($('#langs')) {
  $('#lang').onclick=()=>language($('#langs').hidden);
  document.addEventListener('click',e=>{if(!e.target.closest('#lang'))language(false)})
  document.addEventListener('keydown',e=>{if(e.key==='Escape')language(false)})
}
$('#privacy').onclick=()=>$('dialog').showModal()
let saved=new Set()
try{saved=new Set(JSON.parse(localStorage.getItem('lf-saved')||'[]'))}catch{}
function sync(){
 all('.save').forEach(b=>{
  const active=saved.has(b.dataset.save),tool=(b.closest('article')?.querySelector('h2')||$('h1')).textContent
  b.setAttribute('aria-pressed',active);b.title=(active?t('Unsave','取消收藏'):t('Save','收藏'))+' '+tool;b.setAttribute('aria-label',b.title)
 })
}
sync()
all('.save').forEach(b=>b.onclick=()=>{
 const k=b.dataset.save;
 if(saved.has(k)){saved.delete(k);toast(t('Removed from saved tools','已取消收藏'))}
 else{saved.add(k);eventSignal('saved');toast(t('Saved on this device','已收藏到此设备'))}
 put('lf-saved',JSON.stringify([...saved]));sync();if(kind==='home')filter()
})
let group='0'
function filter(){
 const q=$('#search').value.trim().toLowerCase(),only=location.hash==='#saved'
 $('#allnav').classList.toggle('current',!only);$('#savednav').classList.toggle('current',only)
 const choices=all('.tool')
 for(const c of choices)c.hidden=(only&&!saved.has(c.querySelector('button').dataset.save))||(group!=='0'&&c.dataset.group!==group)||!(c.dataset.keys+' '+c.textContent).toLowerCase().includes(q)
 const empty=only&&!choices.some(c=>saved.has(c.querySelector('button').dataset.save))
 $('.empty').hidden=choices.some(c=>!c.hidden)
 $('.empty h2').textContent=empty?t('No saved tools yet','还没有收藏工具'):t('No matching tools','没有匹配的工具')
 $('.empty p').textContent=empty?t('Select the bookmark on a tool to keep it here.','可点击工具右上角的书签收藏。仅提供英文版的工具可在英文目录查看。'):t('Try another search or clear your filters.','试试其他关键词，或清除筛选。')
 $('.posts').hidden=only
 if($('#lf-ad')?.children.length)$('#lf-ad').hidden=only||!!q||group!=='0'
 all('[data-filter]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.filter===group))
}
if(kind==='home'){
 $('#search').oninput=filter
 all('[data-filter]').forEach(b=>b.onclick=()=>{group=b.dataset.filter;filter()})
 window.addEventListener('hashchange',()=>{$('#search').value='';group='0';filter()})
 document.addEventListener('keydown',e=>{if(e.key==='/'&&!e.ctrlKey&&!e.metaKey&&!$('dialog').open&&e.target!==$('#search')){e.preventDefault();$('#search').focus()}})
 filter();
}
