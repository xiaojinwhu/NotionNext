/* LittleFish · Browser-local Markdown poster. Requires marked.lexer.
   No markup is injected into the document. Images are represented by alt text. */
(() => {
  'use strict';
  const themes = {
    sky: {
      bg: ['#adccff', '#d0e3ff', '#aaa6fc'], light: '#ebfaff', paper: '#ffffff',
      ink: '#16264b', text: '#2d3a56', muted: '#526180', accent: '#465fdc',
      soft: '#eef3ff', border: '#d9e3f5', code: '#172543', syntax: '#e3edff', shade: '#364a9a30'
    },
    peach: {
      bg: ['#ffb398', '#ffe1ba', '#fa9eab'], light: '#fff0d0', paper: '#fffdfa',
      ink: '#412129', text: '#563b3a', muted: '#876053', accent: '#b54132',
      soft: '#ffede4', border: '#f2d9d1', code: '#38232d', syntax: '#fff0e6', shade: '#80362730'
    },
    night: {
      bg: ['#182943', '#343661', '#664fad'], light: '#50549b', paper: '#151a2a',
      ink: '#f9f8ff', text: '#d8dff0', muted: '#adb9d4', accent: '#acb6ff',
      soft: '#252d48', border: '#35405d', code: '#090f20', syntax: '#dbe7ff', shade: '#070b225c'
    }
  };
  const sans = 'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, "PingFang SC", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif';
  const serif = 'Georgia, "Iowan Old Style", "Times New Roman", "Songti SC", "Noto Serif CJK SC", serif';
  const mono = 'Menlo, Consolas, "Liberation Mono", monospace';
  const graphemes = typeof Intl.Segmenter === 'function' ? new Intl.Segmenter(undefined, {granularity:'grapheme'}) : null;
  const entities = {amp:'&', lt:'<', gt:'>', quot:'"', apos:"'", nbsp:' ', mdash:'—', ndash:'–', hellip:'…'};
  function decode(str) {
    return str.replace(/&(#\d{1,7}|#x[\da-f]{1,6}|\w{1,8});/gi, (s, key) => {
      if (key[0] !== '#') return Object.hasOwn(entities, key) ? entities[key] : s;
      const n = key[1].toLowerCase() === 'x' ? parseInt(key.slice(2),16) : Number(key.slice(1));
      return n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : s;
    });
  }
  function rounded(ctx,x,y,w,h,r,color) {
    ctx.beginPath();
    r = Math.min(r, w/2, h/2);
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r);
    ctx.closePath(); ctx.fillStyle=color; ctx.fill();
  }
  function inline(tokens, style={}, result=[], depth=0) {
    for (const t of tokens || []) {
      if (t.type === 'br' || (t.type === 'html' && /^<br\s*\/?>$/i.test(t.text))) {
        result.push({text:'\n', style}); continue;
      }
      if (t.type === 'checkbox') continue;
      if (depth < 32 && t.tokens && t.type !== 'image') {
        const prop = {strong:'bold', em:'italic', link:'link', del:'strike'}[t.type];
        inline(t.tokens, prop ? {...style, [prop]:true} : style, result, depth+1);
      } else if (t.type === 'codespan') {
        result.push({text:t.text,style:{...style, mono:true}});
      } else {
        const raw = t.text ?? t.raw ?? '';
        const text = t.type === 'image' ? '[' + (raw || 'Image') + ']' : decode(raw);
        result.push({text,style});
      }
    }
    return result;
  }

  window.renderCard = function renderCard(markdown, options={}) {
    const content = String(markdown ?? '').trim();
    const title = String(options.title ?? '').trim();
    const zh = String(options.lang || document.documentElement?.lang || '').startsWith('zh');
    const W=1200, HMAX=12000, pad=64, inset=72, X=pad+inset, bodyWidth=W-2*X;
    const c = Object.hasOwn(themes, options.theme) ? themes[options.theme] : themes.sky;
    function tooLarge() {
      const e = new RangeError(zh ? '内容过长或表格过宽，请分段导出。' : 'This image is too long or the table is too wide. Export smaller sections.');
      e.code='CARD_TOO_LARGE'; throw e;
    }
    if (content.length + title.length > 30000) tooLarge();
    const tokens = window.marked.lexer(content,{gfm:true,breaks:true});
    if (title && !(tokens[0]?.type === 'heading' && tokens[0].text.trim() === title)) {
      tokens.unshift({type:'heading',depth:1,text:title,tokens:[{type:'text',text:title}]});
    }
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error(zh ? '浏览器无法生成图片。' : 'Your browser could not create a canvas.');
    // Measure before allocating the full canvas. Keep background and glyphs as separate passes.
    const back = [], front = [];
    const base = content.length < 380 ? 36 : 33;
    const measure = (text,font) => {ctx.font=font; return ctx.measureText(text).width;};
    function typeset(runs,x,y,w,size,lineH,opts={}) {
      if (w < size+8) tooLarge();
      const lines = [];
      let parts=[], used=0, pending=0;
      function next() {
        lines.push({parts,used}); parts=[]; used=0; pending=0;
        if (y+lines.length*lineH>HMAX) tooLarge();
      }
      for (const {text,style} of runs) {
        const family = style.mono ? mono : opts.family || sans;
        const fontSize = style.mono ? Math.round(size*.88) : size;
        const weight = style.bold || opts.bold ? 700 : 400;
        const font = (style.italic ? 'italic ' : '') + weight + ' ' + fontSize + 'px ' + family;
        const color = style.link || style.mono ? c.accent : style.bold && !opts.code ? c.ink : opts.color||c.text;
        const margin = style.mono ? 5 : 0;
        function add(word, width) {
          const span = width+2*margin;
          if (span > w+.01) tooLarge();
          if (parts.length && used+pending+span>w+.01) next();
          if (parts.length) used+=pending;
          pending=0;
          parts.push({word,font,color,style,left:used+margin,width});
          used+=span;
        }
        const words = text.replace(/\t/g,'    ').match(/\n|[^\S\n]+|[\p{L}\p{N}\p{M}_]+(?:[’'-][\p{L}\p{N}\p{M}_]+)*|[^\s\p{L}\p{N}\p{M}_]+/gu)||[];
        for (const word of words) {
          if (word === '\n') {next(); continue;}
          if (!opts.code && /^\s+$/.test(word)) {pending=measure(' ',font);continue;}
          const width = measure(word,font);
          // CJK can wrap anywhere; Latin words wrap intact unless wider than the column.
          if (width+2*margin<=w && !(used+width+pending>w && /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u.test(word))) {
            add(word,width);
          } else {
            let buffer='', total=0;
            for (const entry of graphemes ? graphemes.segment(word) : word) {
              const ch = entry.segment ?? entry;
              const dx=measure(ch,font);
              if (used+pending+total+dx+2*margin > w) {
                if (buffer) add(buffer,measure(buffer,font));
                if (parts.length) next();
                buffer='';total=0;
              }
              buffer+=ch;total+=dx;
            }
            if (buffer) add(buffer,measure(buffer,font));
          }
        }
      }
      if (parts.length || !lines.length) next();
      front.push(() => {
        lines.forEach((line,i) => {
          const origin = x + (opts.align==='right' ? w-line.used : opts.align==='center' ? (w-line.used)/2 : 0);
          const mid = y + (i+.5)*lineH;
          for (const p of line.parts) {
            const left=origin+p.left;
            if (p.style.mono) rounded(ctx,left-5,mid-size*.60,p.width+10,size*1.2,6,c.soft);
            ctx.font=p.font; ctx.fillStyle=p.color;
            ctx.fillText(p.word,left,mid+size*.035);
            if (p.style.strike) ctx.fillRect(left,mid,p.width,2);
          }
        });
      });
      return lines.length*lineH;
    }
    function table(t,x,y,w) {
      const n=t.header.length;
      if (!n || n>12) tooLarge();
      const fs=Math.min(29,Math.floor(w/n*.35));
      if (fs<18) tooLarge();
      const gutter = Math.floor(fs*.53), h=Math.round(fs*1.45);
      const rows=[t.header,...t.rows];
      const weights=t.header.map((_,i)=>{
        let max=0;
        for (const row of rows) max=Math.max(max,Math.min(540,measure(row[i]?.text||'','500 '+fs+'px '+sans)));
        return Math.max(1,Math.sqrt(max));
      });
      const total=weights.reduce((a,b)=>a+b,0);
      const min=Math.min(w/n,fs*2.25+gutter*2);
      const widths=weights.map(a=>min+(w-min*n)*a/total);
      let top=y;
      for (let i=0;i<rows.length;i++) {
        const sy=top;
        let height=h, sx=x;
        for (let j=0;j<n;j++) {
          const cell=rows[i][j];
          const runs=inline(cell?.tokens || [{type:'text',text:cell?.text||''}]);
          height=Math.max(height, typeset(runs,sx+gutter,sy+13,widths[j]-2*gutter,fs,h,
            {bold:!i,align:t.align?.[j],color:i?c.text:c.ink}));
          sx+=widths[j];
        }
        const rh=height+26;
        back.push(()=>{
          if (i===0) {ctx.fillStyle=c.soft; ctx.fillRect(x,sy,w,rh);}
          ctx.fillStyle=c.border;
          ctx.fillRect(x,sy+rh-1,w,1.5);
        });
        top+=rh;
      }
      return top;
    }
    function blocks(items,x,y,w,depth=0) {
      if (depth>12 || w<96) tooLarge();
      const start=y;
      for (const t of items) {
        if (t.type==='space' || t.type==='def' || t.type==='checkbox') continue;
        if (y!==start) y+=t.type==='heading' ? 34 : depth ? 14 : 24;
        const top=y;
        if (t.type==='heading') {
          const size = t.depth===1 ? 60 : t.depth===2 ? 44 : 37;
          y+=typeset(inline(t.tokens),x,y,w,size,Math.round(size*1.25),
            {bold:true,family:t.depth===1 ? serif : sans,color:c.ink});
        } else if (t.type==='hr') {
          back.push(()=>{ctx.fillStyle=c.border;ctx.fillRect(x,top+8,w,2);}); y+=18;
        } else if (t.type==='code') {
          const height=typeset([{text:t.text,style:{}}],x+28,y+24,w-56,27,41,
            {family:mono,code:true,color:c.syntax})+48;
          back.push(()=>rounded(ctx,x,top,w,height,18,c.code));
          y+=height;
        } else if (t.type==='blockquote') {
          const i=back.length;
          y=blocks(t.tokens,x+34,y+20,w-62,depth+1)+20;
          const height=y-top;
          back.splice(i,0,()=>{
            rounded(ctx,x,top,w,height,14,c.soft);
            rounded(ctx,x,top,7,height,3,c.accent);
          });
        } else if (t.type==='list') {
          const indent=t.ordered ? Math.max(56,measure(String(Number(t.start)+t.items.length-1)+'.','700 30px '+sans)+14):42;
          t.items.forEach((item,i)=>{
            if (i) y+=12;
            const cy=y+Math.round(base*.77);
            front.push(()=>{
              if (item.task || t.ordered) {
                ctx.font='700 30px '+sans;ctx.fillStyle=c.accent;
                ctx.fillText(item.task ? (item.checked?'☑':'☐') : (Number(t.start)+i)+'.',x,cy);
              } else {
                ctx.fillStyle=c.accent;ctx.beginPath();ctx.arc(x+13,cy,6.3,0,Math.PI*2);ctx.fill();
              }
            });
            y=Math.max(y+Math.round(base*1.48),blocks(item.tokens,x+indent,y,w-indent,depth+1));
          });
        } else if (t.type==='table') {
          y=table(t,x,y,w);
        } else {
          const runs=inline(t.tokens || [t]);
          if (runs.length) y+=typeset(runs,x,y,w,base,Math.round(base*1.5));
        }
        if (y>HMAX) tooLarge();
      }
      return y;
    }

    const top=pad+inset;
    const end=blocks(tokens,X,top+46,bodyWidth);
    const height=Math.ceil(end+(options.brand ? 110 : 0)+pad+inset);
    if (height>HMAX) tooLarge();
    canvas.width=W;canvas.height=height;
    const bg=ctx.createLinearGradient(0,0,W,height);
    c.bg.forEach((v,i)=>bg.addColorStop(i/2,v));
    ctx.fillStyle=bg;ctx.fillRect(0,0,W,height);
    const glow=ctx.createRadialGradient(W*.8,0,5,W*.8,0,W*.77);
    glow.addColorStop(0,c.light);glow.addColorStop(1,c.light+'00');
    ctx.fillStyle=glow;ctx.fillRect(0,0,W,height);
    ctx.save();
    ctx.shadowColor=c.shade;ctx.shadowBlur=38;ctx.shadowOffsetY=15;
    rounded(ctx,pad,pad,W-2*pad,height-2*pad,38,c.paper);
    ctx.restore();
    rounded(ctx,X,top,79,9,4.5,c.accent);
    ctx.textBaseline='middle';
    for (const paint of back) paint();
    for (const paint of front) paint();
    if (options.brand) {
      ctx.fillStyle=c.border;ctx.fillRect(X,end+40,bodyWidth,2);
      const fy=end+94;
      ctx.fillStyle=c.accent;
      ctx.beginPath();ctx.moveTo(X,fy-11);ctx.lineTo(X+12,fy-3);
      ctx.bezierCurveTo(X+23,fy-19,X+42,fy-8,X+45,fy);
      ctx.bezierCurveTo(X+42,fy+8,X+23,fy+19,X+12,fy+3);
      ctx.lineTo(X,fy+11);ctx.closePath();ctx.fill();
      ctx.fillStyle=c.paper;ctx.beginPath();ctx.arc(X+34,fy-2,2.3,0,Math.PI*2);ctx.fill();
      ctx.font='600 26px '+sans;ctx.fillStyle=c.muted;
      ctx.fillText('LittleFish Tools',X+60,fy+1);
    }
    return canvas;
  };
})();
