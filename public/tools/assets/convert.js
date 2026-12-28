'use strict';
(()=>{
 const slides=kind==='slides', image=kind==='image', excel=kind==='excel', ext=slides?'pptx':image?'png':excel?'xlsx':'docx';
 const table=t('| Channel | Visits | Growth |\n| --- | ---: | ---: |\n| Search | 1520 | 18% |\n| Social | 630 | 12% |\n| Direct | 460 | 5% |','| 渠道 | 访问量 | 增长率 |\n| --- | ---: | ---: |\n| 搜索 | 1520 | 18% |\n| 社交媒体 | 630 | 12% |\n| 直接访问 | 460 | 5% |')
 const sample=slides?'# Spring launch\n\n## What shipped\n\n- A faster photo editor\n- Offline document export\n- Keyboard navigation\n\n## Next steps\n\n- Test on smaller screens\n- Compare feedback on Friday':excel?table:image?t('# How to learn faster\n\n**Start with a question.** Pick one small problem you want to solve today.\n\n- Try it without notes.\n- Explain it to a friend.\n- Come back to it tomorrow.\n\n> What can you explain now that you couldn’t yesterday?','# 怎样学得更快？\n\n**从一个问题出发。** 选一件今天就想解决的小事。\n\n- 合上笔记，自己试一次。\n- 用自己的话讲给朋友听。\n- 明天再试一次。\n\n> 昨天没想明白的事，今天能讲清楚了吗？'):t('# Weekly traffic report\n\n**Search** drove the most visits this week. Social traffic came in second.\n\n## Traffic by channel\n\n','# 本周流量简报\n\n本周访问量最高的渠道是**自然搜索**，其次是社交媒体。\n\n## 各渠道表现\n\n')+table+t('\n\n## Next steps\n\n- Update the top two landing pages.\n- Compare return visits next Friday.','\n\n## 下一步\n\n- 更新访问量最高的两个页面。\n- 下周五对比回访数据。')
 const variants=slides?[['ocean','Ocean'],['pine','Pine'],['midnight','Midnight']]:excel?[['auto',t('Auto format','自动格式')],['text',t('Text only','纯文本')]]:image?[['sky',t('Sky','晴空')],['peach',t('Peach','暖桃')],['night',t('Night','夜色')]]:[['modern',t('Modern','现代')],['classic',t('Classic','经典')],['compact',t('Compact','紧凑')]]
 const placeholder=slides?'# Presentation title\n\n## First slide\n- Your key point\n- A supporting detail':excel?t('Paste Markdown tables or tab-separated data…','粘贴 Markdown 表格或制表符分隔的数据…'):t('Paste an AI response or Markdown here…','在这里粘贴 AI 回复或 Markdown 文本…')
 $('#work').innerHTML=`<div class="duo"><section class="panel"><div class="strip"><label for="src">${t('Input','输入内容')}</label><button id="example">${t('Try example','试用示例')}</button><button id="import">${t('Open file','打开文件')}</button><button id="clear">${t('Clear','清空')}</button><input hidden id="file" type="file" accept=".txt,.md,.markdown,.tsv"></div>
 <textarea id="src" spellcheck="false" placeholder="${placeholder}"></textarea><div class="under"><span id="count"></span><span>${t('Processed locally','仅在本地处理')}</span></div></section>
 <section class="panel"><div class="strip"><strong>${t('Preview','预览')}</strong>${image?`<label class="check"><input id="brand" type="checkbox">LittleFish</label>`:''}<select id="variant" aria-label="${t('Format','样式')}">${variants.map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></div><div id="result" tabindex="0"></div><div class="under" id="info" aria-live="polite"></div></section></div>
 <div class="action"><label>${t('File name','文件名')}<input id="name" maxlength="80" value="${slides?'presentation':image?'chat-card':excel?'tables':'document'}">.${ext}</label><button id="export" class="primary" disabled>${t('Download','下载')} ${ext.toUpperCase()}</button></div>`
 const source=$('#src'),result=$('#result'),btn=$('#export'),variant=$('#variant')
 let tables,canvas,deck,delay

 // Only convert a standalone, rectangular table. Mixed selections use the normal
 // plain-text paste so a surrounding message is never silently discarded.
 function clipboardTable(html){
  if(!html || html.length>1000000)return
  const template=document.createElement('template')
  template.innerHTML=html
  const fragment=template.content
  for(const node of fragment.querySelectorAll('script,style,meta,link,iframe,object'))node.remove()
  const tables=fragment.querySelectorAll('table')
  if(tables.length!==1)return
  const table=tables[0]
  table.remove()
  if(fragment.textContent.trim()||table.rows.length<2)return
  for(const br of table.querySelectorAll('br'))br.replaceWith(' ')
  const width=table.rows[0].cells.length
  const rows=[]
  for(const row of table.rows){
   if(!width||row.cells.length!==width)return
   const cells=[]
   for(const cell of row.cells){
    if(cell.colSpan!==1||cell.rowSpan!==1)return
    const value=cell.textContent.trim().replace(/\s+/g,' ')
    cells.push(value.replace(/[\\|`*_[\]<>~$&]/g,'\\$&'))
   }
   rows.push('| '+cells.join(' | ')+' |')
  }
  rows.splice(1,0,'|'+ ' --- |'.repeat(width))
  return rows.join('\n')
 }
 if(excel||kind==='word')source.addEventListener('paste',event=>{
  const markdown=clipboardTable(event.clipboardData?.getData('text/html'))
  if(!markdown)return
  event.preventDefault()
  source.setRangeText(markdown,source.selectionStart,source.selectionEnd,'end')
  source.dispatchEvent(new Event('input'))
 })
 function inputText(){
  if(image||excel)return source.value
  const fenced=/^\s*```(?:md|markdown)[ \t]*\r?\n([\s\S]*?)\r?\n```\s*$/i.exec(source.value)
  return fenced&&!/^```/m.test(fenced[1])?fenced[1]:source.value
 }
 function wordPreview(s){
  const raw=new marked.Renderer()
  raw.html=token=>esc(token.text)
  raw.image=token=>esc(token.text)
  raw.link=token=>'<u>'+esc(token.text)+'</u>'
  const html=marked.parse(s,{renderer:raw})
  const allowed=new Set('P DIV EM STRONG U S DEL OL UL LI H1 H2 H3 H4 H5 H6 HR BR BLOCKQUOTE PRE CODE TABLE THEAD TBODY TH TD TR'.split(' '))
  // Build a new tree from allowlisted elements; no HTML attributes survive.
  const temp=document.createElement('template');temp.innerHTML=html
  function copy(node){
   if(node.nodeType===3)return document.createTextNode(node.nodeValue)
   if(!allowed.has(node.nodeName))return document.createTextNode(node.textContent)
   const next=document.createElement(node.nodeName)
   for(const child of node.childNodes)next.append(copy(child))
   return next
  }
  const paper=document.createElement('div');paper.className='paper '+variant.value
  for(const child of temp.content.childNodes)paper.append(copy(child))
  return paper
 }
 function render(){
  clearTimeout(delay);result.replaceChildren();btn.disabled=true;$('#info').textContent=''
  const text=inputText()
  $('#count').textContent=text.length.toLocaleString()+t(' characters',' 字符')
  if(!text.trim()){
   result.innerHTML=`<div class="hint"><img src="${$('.intro img').src}" width="44" alt=""><p>${t('Paste text or try the example to see a preview.','粘贴内容或试用示例，即可查看效果。')}</p></div>`;return
  }
  try{
   if(text.length>200000)throw Error(t('Limit your input to 200,000 characters.','内容请控制在 20 万个字符以内。'))
   if(slides){
    deck=makeSlides(text)
    result.append(...previewSlides(deck,variant.value))
    $('#info').textContent=deck.length+(deck.length===1?' slide':' slides')+' · Editable text · 16∶9'
   }else if(excel){
    tables=extractTables(text)
    if(tables.length>100)throw Error(t('Limit your input to 100 tables.','请将表格数量控制在 100 张以内。'))
    if(!tables.length)throw Error(t('No table found. Try the example for the expected format.','未识别到表格，请参考示例中的格式。'))
    for(const [i,rows] of tables.slice(0,10).entries()){
     let wrap=document.createElement('section')
     wrap.innerHTML=`<b>${t('Sheet','工作表')} ${i+1} · ${rows.length-1} × ${rows[0].length}</b><table>${rows.slice(0,31).map((row,j)=>'<tr>'+row.slice(0,15).map(c=>j?'<td>'+esc(c)+'</td>':'<th>'+esc(c)+'</th>').join('')+'</tr>').join('')}</table>`
     result.append(wrap)
    }
    $('#info').textContent=t('Sheets','工作表')+' '+tables.length+' · '+t('Preview limit 10 sheets, 30 rows × 15 columns each','预览上限 10 张表，每张 30 行 × 15 列')
   }else if(image){
    canvas=renderCard(text,{theme:variant.value,brand:$('#brand').checked,lang:zh?'zh':'en'})
    result.append(canvas);$('#info').textContent=canvas.width+' × '+canvas.height+' px'
   }else{
    result.append(wordPreview(text));$('#info').textContent=t('Layout and equations may differ in Word.','实际排版和公式以 Word 显示为准。')
   }
   btn.disabled=false
  }catch(e){result.textContent=e instanceof RangeError&&!e.code?t('Shorten the text and try again.','请缩短内容后再试。'):e.message;$('#info').textContent=t('Check input','请检查输入')}
 }
 let edited=false;source.oninput=()=>{if(!edited&&source.value.trim()){edited=true;eventSignal('editor_used')}clearTimeout(delay);btn.disabled=true;delay=setTimeout(render,180)}
 $('#example').onclick=()=>{if(source.value.trim()&&source.value!==sample&&!confirm(t('Replace your text with the example?','将当前内容替换为示例？')))return;source.value=sample;render()}
 $('#clear').onclick=()=>{source.value='';render();source.focus()}
 $('#import').onclick=()=>$('#file').click()
 $('#file').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;e.target.value=''
   if(file.size>800000)return toast(t('Use a file under 800 KB.','文件需小于 800 KB。'))
   try{source.value=await file.text();$('#name').value=file.name.replace(/\.[^.]*$/,'').slice(0,80);render()}catch{toast(t('Could not read this file.','无法读取文件。'))}
 }
 variant.onchange=render;if(image)$('#brand').onchange=render
 btn.onclick=async()=>{
   const name=$('#name').value.trim().replace(/[<>:"/\\|?*\u0000-\u001F]/g,'_').replace(/\.(docx|xlsx|pptx|png)$/i,'')||'littlefish'
   const opts={style:variant.value,title:name,textOnly:variant.value==='text'}
   btn.disabled=true
   try{
    const blob=slides?await exportPptx(deck,variant.value):image?await new Promise(ok=>canvas.toBlob(ok,'image/png')):excel?await exportXlsx(tables,opts):await exportDocx(inputText(),opts)
    if(!blob)throw Error()
    download(blob,name+'.'+ext)
    toast(t('Download started','已发起下载'))
   }catch(e){toast(e.message||t('Export failed. Try a smaller input.','导出失败，请缩短内容。'))}
   finally{render()}
 }
 render()
})();
