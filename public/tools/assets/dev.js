'use strict';
(()=>{
 const work=$('#work')
 if(kind==='json'){
  work.innerHTML=`<section class="panel"><div class="strip"><label for="src">JSONL</label><button id="example">${t('Try example','试用示例')}</button><button id="open">${t('Open file','打开文件')}</button><button id="clear">${t('Clear','清空')}</button><input type="file" hidden id="file" accept=".jsonl,.ndjson,.txt,.json"></div><textarea id="src" spellcheck="false" placeholder="${t('Paste one JSON record per line…','粘贴数据，每行一条 JSON 记录…')}"></textarea></section>
  <div class="jsonbar"><input type="search" id="find" aria-label="${t('Search records','搜索记录')}" placeholder="${t('Search records…','搜索记录…')}"><label class="check"><input type="checkbox" id="errors">${t('Errors only','只看错误')}</label><button id="export" class="primary">${t('Export valid rows','导出有效行')}</button></div><p role="status" id="summary"></p><div id="rows"></div><div class="paging"><button id="prev">${t('Previous','上一页')}</button><span id="page"></span><button id="next">${t('Next','下一页')}</button></div>`
  const src=$('#src');let items=[],page=0,subset=[],timer,problem=''
  $('#open').onclick=()=>$('#file').click()
  $('#file').onchange=async e=>{
   const file=e.target.files[0];if(!file)return;e.target.value=''
   if(file.size>5000000)return toast(t('Choose a file up to 5 MB.','文件请勿超过 5 MB。'))
   try{src.value=await file.text();reset()}catch{toast(t('Unable to read file.','无法读取文件。'))}
  }
  function reset(){$('#find').value='';$('#errors').checked=false;parse()}
  $('#example').onclick=()=>{if(src.value.trim()&&!confirm(t('Replace your text with sample data?','使用示例替换当前内容？')))return;src.value='{"model":"A","score":0.92}\n{"model":"B","score":0.87}\n{"model":"C","score":}';reset()}
  $('#clear').onclick=()=>{src.value='';reset();src.focus()}
  function parse(){
   clearTimeout(timer);problem='';items=[]
   if(new Blob([src.value]).size>5000000)problem=t('Input exceeds 5 MB.','输入超过 5 MB。')
   else{
    const lines=src.value.split('\n',50001)
    if(lines.length>50000)problem=t('Please limit input to 50,000 lines.','请将输入控制在 5 万行内。')
    else lines.forEach((line,i)=>{
     if(!line.trim())return
     let error=''
     try{JSON.parse(line)}catch(e){error=e.message}
     items.push({line,i:i+1,error})
    })
   }
   search()
  }
  function search(){
   const q=$('#find').value.toLowerCase()
   subset=items.filter(o=>(!$('#errors').checked||o.error)&&o.line.toLowerCase().includes(q))
   page=0;display()
  }
  function display(){
   let count=items.filter(o=>o.error).length
   $('#summary').textContent=problem||t(items.length+(items.length===1?' record · ':' records · ')+count+(count===1?' error · ':' errors · ')+subset.length+' matched',items.length+' 条记录 · '+count+' 条错误 · 匹配 '+subset.length+' 条')
   const dest=$('#rows');dest.replaceChildren()
   for(const {i,line,error} of subset.slice(page*20,page*20+20)){
    const d=document.createElement('details');if(error)d.className='bad'
    const s=document.createElement('summary');s.textContent='#'+i+'   '+(error?t('Invalid JSON','JSON 格式错误')+' · ':'')+line.slice(0,155)+(line.length>155?'…':'')
    d.append(s);dest.append(d)
    d.ontoggle=()=>{if(!d.open||d.querySelector('pre'))return
     const pre=document.createElement('pre');let v=line
     if(error)v=error+'\n'+line
     else if(line.length<25000)try{v=JSON.stringify(JSON.parse(line),null,2)}catch{}
     pre.textContent=v;d.append(pre)
    }
   }
   $('.paging').hidden=subset.length<=20;$('#prev').disabled=page===0;$('#next').disabled=(page+1)*20>=subset.length;$('#page').textContent=page+1+' / '+Math.ceil(subset.length/20)
   $('#export').disabled=!subset.some(o=>!o.error)
  }
  $('#next').onclick=()=>{page++;display()};$('#prev').onclick=()=>{page--;display()}
  $('#export').onclick=()=>{parse();const valid=subset.filter(o=>!o.error);if(valid.length)download(new Blob([valid.map(o=>o.line).join('\n')+'\n'],{type:'application/x-ndjson'}),'records.jsonl')}
  src.oninput=()=>{clearTimeout(timer);$('#export').disabled=true;timer=setTimeout(parse,200)}
  $('#find').oninput=search;$('#errors').onchange=search;parse();return
 }
 const mem=kind==='vram'
 const fields=mem?[
 ['params',t('Parameters (billions)','参数量（十亿）'),8,.001,'any'],
 ['bits',t('Weight bits','权重位宽'),4,[2,3,4,5,6,8,16,32]],
 ['ctx',t('Tokens per sequence','每序列 Token 数'),8192,1],
 ['batch',t('Concurrent sequences','并发序列数'),1,1],
 ['layers',t('Layers','层数'),32,1],
 ['heads',t('KV heads','KV 头数'),8,1],
 ['dim',t('Head dimension','头维度'),128,1],
 ['bytes',t('KV bytes per value','KV 元素字节数'),2,[1,2,4]],
 ['over',t('Overhead (GiB)','额外开销（GiB）'),2,0,'any'],
 ['gpu',t('GPU capacity (GiB)','单卡显存（GiB）'),12,.01,'any']
 ]:[
 ['requests',t('Requests per day','每日请求数'),1000,0],
 ['input',t('Input tokens per request','每次输入 Token 数'),2000,0],
 ['output',t('Output tokens per request','每次输出 Token 数'),500,0],
 ['cache',t('Cached input (%)','输入缓存比例（%）'),0,0,'any',100],
 ['ip',t('Input ($ / 1M tokens)','输入（美元 / 百万 Token）'),2,0,'any'],
 ['op',t('Output ($ / 1M tokens)','输出（美元 / 百万 Token）'),8,0,'any'],
 ['cp',t('Cached input ($ / 1M)','缓存输入（美元 / 百万 Token）'),.5,0,'any']
 ]
 const make=([id,label,value,min,step=1,max=1e12])=>`<label>${label}${Array.isArray(min)?`<select id="${id}">${min.map(v=>`<option ${v===value?'selected':''}>${v}</option>`).join('')}</select>`:`<input id="${id}" type="number" required step="${step}" min="${min}" max="${max}" value="${value}">`}</label>`
 work.innerHTML=`<div class="duo"><section class="panel"><div class="strip"><strong>${mem?t('Configuration','模型配置'):t('Usage and example rates','用量和示例单价')}</strong><button id="reset">${t('Reset','重置')}</button></div><form id="fields">${fields.map(make).join('')}</form></section><section id="estimate" class="panel" aria-live="polite"></section></div>`
 const dest=$('#estimate')
 function update(){
   const vals=fields.map(([id])=>+$('#'+id).value)
   if(!$('#fields').checkValidity()){dest.innerHTML='<p>'+t('Check the highlighted values. Use nonnegative rates and whole token counts.','请检查标红的输入项。用量需为整数，单价不能为负。')+'</p>';return}
   let total,label,note,parts,extra,format
   if(mem){
    const [b,bits,l,n,layers,heads,d,bytes,reserve,gpu]=vals
    const weights=b*1e9*bits/8/(2**30),kv=2*layers*heads*d*l*n*bytes/(2**30)
    total=weights+kv+reserve;format=x=>x>0&&x<.01?'<0.01 GiB':x.toLocaleString('en-US',{maximumFractionDigits:2,minimumFractionDigits:2})+' GiB'
    label=t('Estimated memory','显存需求估算')
    parts=[[t('Weights','模型权重'),weights],[t('KV cache','KV 缓存'),kv],[t('Overhead','预留开销'),reserve]]
    note=total<=gpu?t('Fits with '+format(gpu-total)+' to spare','预计可运行，剩余 '+format(gpu-total)):t('Over capacity by '+format(total-gpu),'预计超出 '+format(total-gpu))
    extra=total>gpu?'bad':'good'
   }else{
    const [r,i,o,h,ip,op,cp]=vals,k=r*30/1e6
    parts=[[t('Regular input','普通输入'),i*(1-h/100)*ip*k],[t('Cached input','缓存输入'),i*h/100*cp*k],[t('Output','输出'),o*op*k]]
    total=parts.reduce((n,p)=>n+p[1],0)
    format=x=>x>0&&x<.000001?'<$0.000001':x.toLocaleString('en-US',{style:'currency',currency:'USD',maximumFractionDigits:x<.1?6:2})
    label=t('Monthly estimate','每月费用估算')
    note=format(total/30)+t(' per day',' / 天')+' · '+ format(r?total/(r*30):0)+t(' per request',' / 次')
    extra=''
   }
   dest.innerHTML=`<h2>${label}</h2><div class="total">${esc(format(total))}</div><p class="${extra}">${esc(note)}</p><div class="meter">${parts.map(p=>`<div style="width:${total?p[1]/total*100:0}%"></div>`).join('')}</div>${parts.map(p=>`<div class="metric"><span>${p[0]}</span><b>${esc(format(p[1]))}</b></div>`).join('')}<p class="fine">${mem?t('Example geometry only. Enter your model’s actual architecture for a better estimate.','默认参数仅作演示，请按实际模型架构输入。'):t('30 days · Example rates in USD. Enter your actual pricing.','按 30 天计算。示例为美元单价，请替换为实际价格。')}</p>`
 }
 let changed=false;$('#fields').oninput=()=>{update();if(!changed&&$('#fields').checkValidity()){changed=true;eventSignal('estimate_changed')}};$('#fields').onsubmit=e=>e.preventDefault();$('#reset').onclick=()=>{$('#fields').reset();update()};update()
})();
