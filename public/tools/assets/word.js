/* LittleFish Tools · local Markdown to DOCX. Needs marked and JSZip UMD builds. */
(() => {
  'use strict';
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const M = 'http://schemas.openxmlformats.org/officeDocument/2006/math';
  const PKG = 'http://schemas.openxmlformats.org/package/2006';
  const OFFICE = 'application/vnd.openxmlformats-officedocument.wordprocessingml.';
  const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const xml = v => String(v ?? '').replace(/[^\x09\x0a\x0d\x20-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');
  const decode = text => text.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-fA-F]{1,6});/g, (s,k) => {
    if (k[0] !== '#') return {amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'}[k];
    const n = k[1] === 'x' ? parseInt(k.slice(2),16) : Number(k.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : s;
  });
  const rel = (id,type,target,external=false) => `<Relationship Id="rId${id}" Type="${type}" Target="${xml(target)}"${external?' TargetMode="External"':''}/>`;
  const rels = entries => `<Relationships xmlns="${PKG}/relationships">${entries.join('')}</Relationships>`;
  const color = c => `<w:color w:val="${c}"/>`;
  const size = n => `<w:sz w:val="${n}"/><w:szCs w:val="${n}"/>`;
  const font = (latin, cjk) => `<w:rFonts w:ascii="${latin}" w:hAnsi="${latin}" w:eastAsia="${cjk}"/>`;
  const fill = c => `<w:shd w:val="clear" w:fill="${c}"/>`;
  const space = (before,after,line=300) => `<w:spacing w:before="${before}" w:after="${after}" w:line="${line}" w:lineRule="auto"/>`;
  const para = (body,props='') => `<w:p><w:pPr>${props}</w:pPr>${body}</w:p>`;
  const style = (id,label,p,r,base=true) =>
    `<w:style w:type="paragraph" w:styleId="${id}"${base?'':' w:default="1"'}><w:name w:val="${label}"/>` +
    (base?'<w:basedOn w:val="Normal"/><w:next w:val="Normal"/>':'') +
    `<w:qFormat/><w:pPr>${p}</w:pPr><w:rPr>${r}</w:rPr></w:style>`;
  const use = id => `<w:pStyle w:val="${id}"/>`;
  function run(text,props='') {
    if (!text) return '';
    const parts = text.split(/(\r\n|[\n\r\t])/).map(s => s==='\t' ? '<w:tab/>' : /^[\n\r]/.test(s) ?
      '<w:br/>' : s ? `<w:t xml:space="preserve">${xml(s)}</w:t>` : '');
    return `<w:r><w:rPr>${props}</w:rPr>${parts.join('')}</w:r>`;
  }

  // A deliberately small TeX subset. Unsupported expressions stay intact as source.
  function equation(src) {
    if (!src || src.length > 700) return '';
    const symbols = {alpha:'α',beta:'β',gamma:'γ',delta:'δ',theta:'θ',lambda:'λ',pi:'π',mu:'μ',sigma:'σ',tau:'τ',omega:'ω',rho:'ρ',infty:'∞',cdot:'·',times:'×',pm:'±',le:'≤',ge:'≥',neq:'≠',approx:'≈',to:'→'};
    let i=0;
    const text = s => `<m:r><m:t xml:space="preserve">${xml(s)}</m:t></m:r>`;
    function atom(d) {
      if (d>18 || i>=src.length) throw Error();
      const c=src[i++];
      if (c==='{') {
        const inner=group(d+1);
        if (src[i++]!=='}' || !inner) throw Error();
        return inner;
      }
      if (c==='\\') {
        const key=/^[a-zA-Z]+/.exec(src.slice(i))?.[0];
        if (!key) throw Error();
        i+=key.length;
        if (key==='frac') return `<m:f><m:num>${atom(d+1)}</m:num><m:den>${atom(d+1)}</m:den></m:f>`;
        if (key==='sqrt') {
          if (src[i]==='[') throw Error();
          return `<m:rad><m:radPr><m:degHide m:val="1"/></m:radPr><m:deg/><m:e>${atom(d+1)}</m:e></m:rad>`;
        }
        if (!Object.hasOwn(symbols,key)) throw Error();
        return text(symbols[key]);
      }
      if (/[\^_}$%#&~\r\n\ud800-\udfff]/.test(c)) throw Error();
      return text(c);
    }
    function group(d) {
      let result='';
      while (i<src.length && src[i]!=='}') {
        const base=atom(d);
        let sub='',sup='';
        while (src[i]==='_' || src[i]==='^') {
          if (src[i++]==='_') { if(sub) throw Error(); sub=`<m:sub>${atom(d+1)}</m:sub>`; }
          else { if(sup) throw Error(); sup=`<m:sup>${atom(d+1)}</m:sup>`; }
        }
        const key = sub && sup ? 'sSubSup' : sub ? 'sSub' : sup ? 'sSup' : '';
        result += key ? `<m:${key}><m:e>${base}</m:e>${sub}${sup}</m:${key}>` : base;
      }
      return result;
    }
    try {
      const out=group(0);
      return out && i===src.length ? `<m:oMath>${out}</m:oMath>` : '';
    } catch { return ''; }
  }
  const math = {
    name:'fishMath',level:'inline',
    start(s){return s.search(/\$|\\[\[(]/);},
    tokenizer(s) {
      const m = /^(?:\$\$([\s\S]{1,5000}?)\$\$|\$(?!\s)([^$\n]{1,5000}?)\$(?!\d)|\\\(([\s\S]{1,5000}?)\\\)|\\\[([\s\S]{1,5000}?)\\\])/.exec(s);
      if (m) return {type:'fishMath',raw:m[0],text:(m[1]||m[2]||m[3]||m[4]).trim()};
    }
  };

  window.exportDocx = async function exportDocx(markdown,options={}) {
    const zip=new JSZip();
    const write=(name,s)=>zip.file(name,XML+s);
    const classic=options.style==='classic', compact=options.style==='compact';
    const normal = classic ? font('Times New Roman','SimSun') : font('Calibri','Microsoft YaHei');
    const mono = font('Consolas','Microsoft YaHei');
    const ink=classic?'232323':'1B283C', accent=classic?'383838':'235AC4';
    const light=classic?'EEEEEE':'E8EFFD', stripe=classic?'F8F8F8':'F6F9FD';
    const margin=compact?850:1300, width=11906-2*margin;
    const fs=classic?24:compact?20:22;
    const docRels=[rel(1,R+'/styles','styles.xml'),rel(2,R+'/numbering','numbering.xml')];
    const numbers=[],abstracts=[];
    const title=String(options.title||'').slice(0,255);
    const lexer = marked.Marked ? new marked.Marked({gfm:true,extensions:[math]}) : marked;
    const tokens=lexer.lexer(String(markdown));
    const headingSizes=compact?[34,29,25,23,22,21]:[44,34,29,26,24,23];
    write('word/styles.xml',`<w:styles xmlns:w="${W}">` +
      style('Normal','Normal','<w:widowControl/>'+space(0,compact?80:150,compact?265:315),normal+color(ink)+size(fs),false) +
      headingSizes.map((n,i)=>style('Heading'+(i+1),'heading '+(i+1),'<w:keepNext/><w:keepLines/>'+
        space(compact?140:i===0?120:260,compact?75:140,270)+`<w:outlineLvl w:val="${i}"/>`,
        '<w:b/>'+color(i===1?accent:ink)+size(n))).join('') +
      style('CodeBlock','Code Block',fill('F1F4F8')+space(80,180,276)+'<w:ind w:left="180" w:right="180"/>',mono+size(fs-2))+
      style('Quote','Quote',`<w:pBdr><w:left w:val="single" w:sz="16" w:space="9" w:color="${accent}"/></w:pBdr><w:ind w:left="300"/>`,color('47556C'))+
      '</w:styles>');

    function inline(nodes,flags={}) {
      return nodes.map(t => {
        const rp = (flags.bold?'<w:b/>':'')+(flags.italic?'<w:i/>':'')+(flags.strike?'<w:strike/>':'')+
          (flags.link?color(accent)+'<w:u w:val="single"/>':'');
        switch(t.type) {
          case 'fishMath': return equation(t.text)||run(t.raw,rp);
          case 'strong': return inline(t.tokens,{...flags,bold:true});
          case 'em': return inline(t.tokens,{...flags,italic:true});
          case 'del': return inline(t.tokens,{...flags,strike:true});
          case 'codespan': return run(t.text,mono+rp+size(fs-2)+fill('EDEFF4'));
          case 'html': return run(/^<br\s*\/?\s*>$/i.test(t.raw)?'\n':t.raw,rp);
          case 'br': return run('\n',rp);
          case 'image': return run(t.text||'[Image]',rp);
          case 'checkbox': return run(t.checked?'☑ ':'☐ ',rp);
          case 'link': {
            let uri;
            try {
              const url = new URL(decode(t.href));
              if (['http:','https:'].includes(url.protocol) && !url.username && !url.password && url.href.length<2048) uri=url.href;
            } catch {}
            if(!uri || flags.link) return inline(t.tokens,flags);
            const id=docRels.length+1;
            docRels.push(rel(id,R+'/hyperlink',uri,true));
            return `<w:hyperlink r:id="rId${id}">${inline(t.tokens,{...flags,link:true})}</w:hyperlink>`;
          }
          default: return t.tokens?inline(t.tokens,flags):run(decode(t.text??t.raw??''),rp);
        }
      }).join('');
    }

    function table(t) {
      if(!t.header.length) return '';
      if(t.header.length>63) return para(run(t.raw),use('CodeBlock'));
      const rows=[t.header,...t.rows];
      const weights=t.header.map((_,i) => Math.sqrt(rows.slice(0,64).reduce((n,r)=>Math.max(n,Math.min(52,r[i].text.length)),6)));
      const total=weights.reduce((a,b)=>a+b,0);
      const widths=weights.map(n=>Math.floor(n*width/total));
      widths[widths.length-1]+=width-widths.reduce((a,b)=>a+b,0);
      const borders=['top','left','bottom','right','insideH','insideV'].map(side=>`<w:${side} w:val="single" w:sz="4" w:color="D6DEE9"/>`).join('');
      const padding=['top','left','bottom','right'].map(side=>`<w:${side} w:w="${compact?65:105}" w:type="dxa"/>`).join('');
      const props=`<w:tblPr><w:tblW w:w="${width}" w:type="dxa"/><w:tblBorders>${borders}</w:tblBorders><w:tblCellMar>${padding}</w:tblCellMar></w:tblPr>`;
      const grid=widths.map(n=>`<w:gridCol w:w="${n}"/>`).join('');
      const body=rows.map((r,j)=>'<w:tr>'+(j===0?'<w:trPr><w:tblHeader/></w:trPr>':'')+r.map((c,i)=>{
        const align=['left','center','right'].includes(c.align)?c.align:'left';
        const p=para(inline(c.tokens,{bold:j===0}),space(0,0,270)+`<w:jc w:val="${align}"/>`);
        return `<w:tc><w:tcPr><w:tcW w:w="${widths[i]}" w:type="dxa"/>${fill(j===0?light:j%2?'FFFFFF':stripe)}<w:vAlign w:val="center"/></w:tcPr>${p}</w:tc>`;
      }).join('')+'</w:tr>').join('');
      return `<w:tbl>${props}<w:tblGrid>${grid}</w:tblGrid>${body}</w:tbl>`+para('',space(0,0,110)+'<w:rPr><w:sz w:val="8"/></w:rPr>');
    }

    function list(t,depth,quote) {
      const id=numbers.length+1;
      const left=Math.min(8,depth+1)*395;
      const start=t.ordered && Number.isInteger(t.start)?t.start:1;
      const label=t.ordered?'%1.':['•','◦','▪'][depth%3];
      abstracts.push(`<w:abstractNum w:abstractNumId="${id}"><w:multiLevelType w:val="singleLevel"/><w:lvl w:ilvl="0"><w:start w:val="${start}"/><w:numFmt w:val="${t.ordered?'decimal':'bullet'}"/><w:lvlText w:val="${label}"/><w:lvlJc w:val="left"/><w:pPr><w:tabs><w:tab w:val="num" w:pos="${left}"/></w:tabs><w:ind w:left="${left}" w:hanging="340"/></w:pPr><w:rPr>${normal}${color(accent)}</w:rPr></w:lvl></w:abstractNum>`);
      numbers.push(`<w:num w:numId="${id}"><w:abstractNumId w:val="${id}"/></w:num>`);
      return t.items.map(item => {
        const inner=item.tokens.filter(a=>a.type!=='space' && a.type!=='checkbox');
        const first=['heading','paragraph','text'].includes(inner[0]?.type)?inner.shift():null;
        const checkbox=item.task?run(item.checked?'☑ ':'☐ '):'';
        const marker=item.task?`<w:ind w:left="${left}" w:hanging="340"/>`:`<w:numPr><w:ilvl w:val="0"/><w:numId w:val="${id}"/></w:numPr>`;
        const gap=space(0,compact?40:80,288);
        return para(checkbox+(first?inline(first.tokens||[first]):''),(quote?use('Quote'):'')+
          (item.task?gap+marker:marker+gap)) + blocks(inner,depth+1,quote);
      }).join('');
    }
    function blocks(nodes,depth=0,quote=false) {
      return nodes.map(t=>{
        switch (t.type) {
          case 'space': return '';
          case 'heading': return para(inline(t.tokens),use('Heading'+t.depth));
          case 'list': return list(t,depth,quote);
          case 'table': return table(t);
          case 'code': return para(run(t.text),use('CodeBlock'));
          case 'blockquote': return blocks(t.tokens,depth,true);
          case 'hr': return para('','<w:pBdr><w:bottom w:val="single" w:sz="7" w:color="C7D2E1"/></w:pBdr>'+space(0,140,80));
          default: return para(t.tokens?inline(t.tokens):run(t.text??t.raw), (quote?use('Quote'):'')+(depth?`<w:ind w:left="${Math.min(depth,8)*395}"/>`:''));
        }
      }).join('');
    }
    const body=blocks(tokens)||para('');
    const section=`<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="${margin}" w:right="${margin}" w:bottom="${margin}" w:left="${margin}" w:header="540" w:footer="540" w:gutter="0"/></w:sectPr>`;
    write('word/document.xml',`<w:document xmlns:w="${W}" xmlns:r="${R}" xmlns:m="${M}"><w:body>${body}${section}</w:body></w:document>`);
    write('word/numbering.xml',`<w:numbering xmlns:w="${W}">${abstracts.join('')}${numbers.join('')}</w:numbering>`);
    write('word/_rels/document.xml.rels',rels(docRels));
    write('_rels/.rels',rels([rel(1,R+'/officeDocument','word/document.xml'),rel(2,PKG+'/relationships/metadata/core-properties','docProps/core.xml')]));
    write('docProps/core.xml',`<cp:coreProperties xmlns:cp="${PKG}/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${xml(title)}</dc:title></cp:coreProperties>`);
    const parts=['document','numbering','styles'].map(n=>`<Override PartName="/word/${n}.xml" ContentType="${OFFICE}${n==='document'?'document.main':n}+xml"/>`).join('');
    write('[Content_Types].xml',`<Types xmlns="${PKG}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${parts}<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/></Types>`);
    return zip.generateAsync({type:'blob',mimeType:OFFICE+'document',compression:'DEFLATE'});
  };
})();
