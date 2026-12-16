/* LittleFish Tools · Local GFM tables / TSV → Excel. Requires marked and JSZip. */
(function () {
  'use strict';
  const decode = text => text.replace(/&(amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6});/gi, (all, key) => {
    if (key.startsWith('#')) {
      const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2), 16) : Number(key.slice(1));
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : all;
    }
    return ({amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'})[key.toLowerCase()] ?? all;
  });
  function plain(tokens) {
    return tokens.map(t => {
      if (t.type === 'br' || (t.type === 'html' && /^<br\s*\/?\s*>$/i.test(t.raw))) return '\n';
      if (t.type === 'html' && /^<\/?(?:b|i|s|u|sub|sup|strong|em|span|code)(?:\s[^>]*)?>$/i.test(t.raw)) return '';
      if (t.type === 'codespan' || t.type === 'escape') return t.text;
      return t.tokens ? plain(t.tokens) : decode(t.text ?? t.raw ?? '');
    }).join('');
  }

  // Excel and Sheets put quoted, multiline fields on the clipboard.
  function tsv(text) {
    const result = [];
    let rows = [], field = '', row = [], quoted = false;
    const finish = () => {
      if (rows.length >= 2) {
        const width = rows.reduce((n,r) => Math.max(n,r.length),0);
        if (width > 16384 || width * rows.length > 1e6) throw Error('Table too large to process locally.');
        for (const r of rows) while (r.length < width) r.push('');
        result.push(rows);
      }
      rows = [];
    };
    for (let i = 0; i <= text.length; i++) {
      const c = text[i] ?? '\n';
      if (quoted && i < text.length) {
        if (c !== '"') field += c;
        else if (text[i+1] === '"') { field += '"'; i++; }
        else quoted = false;
      } else if (c === '"' && !field) quoted = true;
      else if (c === '\t' || c === '\n') {
        row.push(field);
        field = '';
        if (c === '\n') {
          if (row.length > 1) rows.push(row);
          else finish();
          row = [];
        }
      } else field += c;
    }
    finish();
    return result;
  }
  window.extractTables = function extractTables(markdown) {
    const input = String(markdown ?? '').replace(/^\uFEFF/,'').replace(/\r\n?/g,'\n');
    const tables = [];
    function walk(blocks, insideCode = false) {
      for (const b of blocks) {
        if (b.type === 'table') {
          const rows = [b.header, ...b.rows].map(r => r.map(c => c.tokens ? plain(c.tokens) : c.text));
          tables.push(rows);
        } else if (b.type === 'blockquote') walk(b.tokens, insideCode);
        else if (b.type === 'list') for (const item of b.items) walk(item.tokens, insideCode);
        else if (!insideCode && b.type === 'code' && /^(?:md|markdown|text|tsv|plaintext)?$/i.test(b.lang || '')) {
          // AI tools sometimes return tables inside a fenced code block.
          const before = tables.length;
          if (b.text.includes('|')) walk(marked.lexer(b.text, {gfm:true}), true);
          if (before === tables.length && b.text.includes('\t')) tables.push(...tsv(b.text));
        }
      }
    }
    if (input.includes('|') || input.includes('\t')) walk(marked.lexer(input, {gfm:true}));
    return tables.length ? tables : input.includes('\t') ? tsv(input) : [];
  };

  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const header = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const xml = value => String(value)
    .replace(/_x[\da-f]{4}_/gi, m => '_x005F_' + m.slice(1))
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ud800-\udfff\ufffe\uffff]/gu,'\uFFFD')
    .replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
  function col(i) {
    let letters = '';
    for (i++; i > 0; i = Math.floor((i-1)/26)) letters = String.fromCharCode(65 + (i-1)%26) + letters;
    return letters;
  }
  function styles() {
    const font = bold => '<font>' + (bold?'<b/>':'') + '<sz val="11"/><color rgb="' + (bold?'FFFFFFFF':'FF183A48') + '"/><name val="Calibri"/></font>';
    const formats = [0,0,0,3,3,164,164,165,165,166,166];
    const xfs = formats.map((fmt,i) => {
      const isHeader = i === 0;
      const align = isHeader ? 'left' : i >= 3 ? 'right' : 'left';
      return '<xf xfId="0" numFmtId="'+fmt+'" fontId="'+Number(isHeader)+'" fillId="'+(isHeader?2:i%2?0:3)+'" borderId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="'+align+'" vertical="center" indent="1" wrapText="1"/></xf>';
    }).join('');
    return '<styleSheet xmlns="'+ns+'">' +
      '<numFmts count="3"><numFmt numFmtId="164" formatCode="#,##0.0##############"/><numFmt numFmtId="165" formatCode="0%"/><numFmt numFmtId="166" formatCode="0.0#########%"/></numFmts>' +
      '<fonts count="2">'+font(false)+font(true)+'</fonts>' +
      '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>' +
      ['FF145866','FFF0F8F9'].map(rgb=>'<fill><patternFill patternType="solid"><fgColor rgb="'+rgb+'"/><bgColor indexed="64"/></patternFill></fill>').join('') +
      '</fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
      '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
      '<cellXfs count="12"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'+xfs+'</cellXfs>' +
      '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  }
  function width(text) {
    let w = 0;
    for (const ch of text) w += ch.codePointAt(0) >= 0x1100 ? 2 : 1;
    return w;
  }
  // Treat ambiguous IDs, long numbers and prefixed formulas as literal strings.
  const isKey = value => /(?:^|[^a-z])(?:id|sku|code|zip|isbn|phone|mobile|tel|uid|ean|upc|serial|barcode|postal|account|identifier|no\.?)(?:$|[^a-z])|编号|编码|代码|邮编|手机|电话|账号|证号|条码|序列号|单号|身份证/i.test(value);
  function numeric(text) {
    if (!/^-?(?:0|[1-9]\d*|[1-9]\d{0,2}(?:,\d{3})+)(?:\.\d+)?%?$/.test(text)) return;
    const s = text.replace(/[,％%]/g,'');
    if (s.replace(/\D/g,'').length > 15) return;
    const pct = text.endsWith('%'), decimal = s.includes('.');
    return {value: pct ? Number(s+'e-2') : Number(s), style: 4 + (pct?4:0) + (decimal?2:0)};
  }
  function worksheet(rows, options) {
    const n = rows.reduce((w,r) => Math.max(w,r.length),0);
    if (!n || n > 16384 || rows.length > 1048576 || n * rows.length > 1e6) throw Error('Unsupported table dimensions.');
    const bounds = 'A1:' + col(n-1) + rows.length;
    const cols = Array.from({length:n}, (_,i) => ({letter:col(i),width:14,text:options.textOnly || isKey(rows[0][i])}));
    for (let i=0;i<rows.length;i++) rows[i].forEach((value,j) => {
      const text = String(value ?? '');
      if (text.length > 32767) throw Error('Cell '+cols[j].letter+(i+1)+' exceeds the Excel limit of 32,767 characters.');
      for (const line of text.split('\n')) cols[j].width = Math.min(58, Math.max(cols[j].width, Math.ceil(width(line)*1.1) + (i?5:8)));
    });
    const data = rows.map((row,i) => {
      let height = i ? 24 : 30;
      const cells = row.map((value,j) => {
        const c = cols[j], s = String(value ?? ''), ref = c.letter + (i+1);
        const num = i > 0 && !c.text && numeric(s);
        const band = i % 2 ? 0 : 1;
        if (num) return '<c r="'+ref+'" s="'+(num.style+band)+'" t="n"><v>'+num.value+'</v></c>';
        const lines = s.split('\n').reduce((h,line) => h+Math.max(1,Math.ceil(width(line)/(c.width-(i?4:7)))),0);
        height = Math.min(409,Math.max(height, 16*lines+8));
        return '<c r="'+ref+'" s="'+(i?2+band:1)+'" t="inlineStr"><is><t xml:space="preserve">'+xml(s)+'</t></is></c>';
      }).join('');
      return '<row r="'+(i+1)+'" ht="'+height+'" customHeight="1">'+cells+'</row>';
    }).join('');
    return '<worksheet xmlns="'+ns+'"><dimension ref="'+bounds+'"/>' +
      '<sheetViews><sheetView showGridLines="0" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>' +
      '<sheetFormatPr defaultRowHeight="24"/><cols>'+cols.map((c,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+c.width+'" customWidth="1"/>').join('')+'</cols>' +
      '<sheetData>'+data+'</sheetData><autoFilter ref="'+bounds+'"/></worksheet>';
  }
  window.exportXlsx = async function exportXlsx(tables, options = {}) {
    if (!Array.isArray(tables) || !tables.length) throw Error('No tables to export.');
    const zip = new JSZip(), put = (path,body) => zip.file(path,header+body,{createFolders:false});
    const relationships = content => '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+content+'</Relationships>';
    const link = (id,type,target) => '<Relationship Id="rId'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>';
    const type = (file,kind) => '<Override PartName="/xl/'+file+'" ContentType="'+mime+'.'+kind+'+xml"/>';
    let types = type('workbook.xml','sheet.main') + type('styles.xml','styles');
    let links = link(tables.length+1,'styles','styles.xml'), sheets = '';
    tables.forEach((table,i)=>{
      const id = i+1, file = 'worksheets/sheet'+id+'.xml';
      types += type(file,'worksheet');
      links += link(id,'worksheet',file);
      sheets += '<sheet name="Table '+id+'" sheetId="'+id+'" r:id="rId'+id+'"/>';
      put('xl/'+file,worksheet(table,options));
    });
    put('[Content_Types].xml','<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+types+'</Types>');
    put('_rels/.rels',relationships(link(1,'officeDocument','xl/workbook.xml')));
    put('xl/_rels/workbook.xml.rels',relationships(links));
    put('xl/workbook.xml','<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets>'+sheets+'</sheets></workbook>');
    put('xl/styles.xml',styles());
    return zip.generateAsync({type:'blob',mimeType:mime+'.sheet',compression:'DEFLATE',compressionOptions:{level:5}});
  };
})();
