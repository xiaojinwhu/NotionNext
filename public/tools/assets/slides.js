/* global marked, JSZip */
// Text only. Never resolve links, fetch images or carry HTML into the file.
;(() => {
  'use strict'
  const palettes = {
    ocean: ['F2F6FC', '102849', '1559C1'],
    pine: ['F3F8F4', '113D35', '007464'],
    midnight: ['14233C', 'FFFFFF', '88E1DA']
  }
  const plain = tokens => tokens.map(t => {
    if (t.type === 'html') return ' '
    if (t.type === 'image') return t.text
    if (t.type === 'list') return ' ' + t.items.map(item => plain(item.tokens)).join(' · ')
    return t.tokens ? plain(t.tokens) : (t.text ?? t.raw)
  }).join('').replace(/\s+/g, ' ').trim()

  // Conservative width estimates for Latin and wide characters. Never truncate a section.
  function wrap(text, max) {
    const lines = []
    let current = '', width = 0
    for (const word of text.split(' ')) {
      const units = ch => /[^\x00-\x7F]|[MW@]/.test(ch) ? 2 : 1
      const cost = Array.from(word).reduce((sum, c) => sum + units(c), 0)
      if (current && width + cost + 1 > max) {
        lines.push(current)
        current = ''
        width = 0
      }
      if (current) { current += ' '; width++ }
      for (const ch of word) {
        if (width + units(ch) > max) {
          lines.push(current)
          current = ''
          width = 0
        }
        current += ch
        width += units(ch)
      }
    }
    if (current) lines.push(current)
    return lines
  }

  window.makeSlides = function makeSlides(input) {
    const slides = []
    let title = '', rows = []
    function flush() {
      if (!title && !rows.length) return
      if (slides.length >= 60) throw Error('Split this outline into decks of up to 60 slides each.')
      slides.push({ title, rows })
      title = ''
      rows = []
    }
    function add(text) {
      for (const line of wrap(text, 54)) {
        if (rows.length === 7) {
          const heading = title
          flush()
          title = heading
        }
        rows.push(line)
      }
    }
    function visit(blocks) {
      for (const b of blocks) {
        if (b.type === 'space') continue
        if (b.type === 'heading' || b.type === 'hr') {
          flush()
          if (b.type === 'heading') {
            title = plain(b.tokens)
            if (wrap(title, 36).length > 2) throw Error('Shorten the heading beginning with “' + title.slice(0, 24) + '…”.')
          }
        } else if (b.type === 'list') {
          b.items.forEach((item, i) => add((b.ordered ? (Number(b.start) + i) + '. ' : '• ') + plain(item.tokens)))
        } else if (b.type === 'table') {
          for (const row of [b.header, ...b.rows]) add(row.map(cell => plain(cell.tokens)).join('  /  '))
        } else if (b.type === 'blockquote') visit(b.tokens)
        else if (b.type === 'html' || b.type === 'code') {
          for (const line of b.text.split('\n')) add(line)
        } else add(b.tokens ? plain(b.tokens) : b.text || '')
      }
    }
    visit(marked.lexer(input))
    flush()
    if (!slides.length) throw Error('Add a heading or some text to start your slides.')
    return slides
  }

  window.previewSlides = function previewSlides(slides, theme) {
    const [bg, ink, accent] = palettes[theme]
    return slides.map(({ title, rows }, i) => {
      const card = document.createElement('section')
      card.className = 'slide-card'
      const cover = !rows.length
      card.classList.toggle('slide-cover', cover)
      card.style.backgroundColor = '#' + (cover ? accent : bg)
      card.style.color = cover ? (theme === 'midnight' ? '#14233C' : '#FFFFFF') : '#' + ink
      const label = document.createElement('b')
      label.textContent = String(i + 1).padStart(2, '0') + '   /   ' + slides.length
      label.style.color = cover ? 'inherit' : '#' + accent
      const heading = document.createElement('strong')
      heading.textContent = title
      card.append(label, heading, document.createTextNode(rows.join('\n')))
      return card
    })
  }

  const ns = 'http://schemas.openxmlformats.org/'
  const r = ns + 'officeDocument/2006/relationships'
  const xmlns = `xmlns:p="${ns}presentationml/2006/main" xmlns:a="${ns}drawingml/2006/main" xmlns:r="${r}"`
  const types = 'application/vnd.openxmlformats-officedocument.'
  const text = s => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  const fill = c => `<a:solidFill><a:srgbClr val="${c}"/></a:solidFill>`
  const tree = shapes => `<p:spTree><p:nvGrpSpPr><p:cNvPr id="1" name=""/><p:cNvGrpSpPr/><p:nvPr/></p:nvGrpSpPr><p:grpSpPr/>${shapes}</p:spTree>`
  const colors = 'bg1="lt1" tx1="dk1" bg2="lt2" tx2="dk2" accent1="accent1" accent2="accent2" accent3="accent3" accent4="accent4" accent5="accent5" accent6="accent6" hlink="hlink" folHlink="folHlink"'
  function themeXml() {
    const scheme = ['121E33','FFFFFF','254562','EDF1F8','205FCC','007864','DC6930','4774BA','485AA1','AD3861','285FA8','733F98']
    const names = 'dk1 lt1 dk2 lt2 accent1 accent2 accent3 accent4 accent5 accent6 hlink folHlink'.split(' ')
    const fonts = '<a:latin typeface="Calibri"/><a:ea typeface=""/><a:cs typeface=""/>'
    const solid = '<a:solidFill><a:schemeClr val="phClr"/></a:solidFill>'
    return `<a:theme ${xmlns} name="Outline"><a:themeElements><a:clrScheme name="Outline">
      ${names.map((n, i) => `<a:${n}><a:srgbClr val="${scheme[i]}"/></a:${n}>`).join('')}</a:clrScheme>
      <a:fontScheme name="Outline"><a:majorFont>${fonts}</a:majorFont><a:minorFont>${fonts}</a:minorFont></a:fontScheme>
      <a:fmtScheme name="Outline"><a:fillStyleLst>${solid.repeat(3)}</a:fillStyleLst>
      <a:lnStyleLst>${('<a:ln w="12700">' + solid + '</a:ln>').repeat(3)}</a:lnStyleLst>
      <a:effectStyleLst>${'<a:effectStyle><a:effectLst/></a:effectStyle>'.repeat(3)}</a:effectStyleLst>
      <a:bgFillStyleLst>${solid.repeat(3)}</a:bgFillStyleLst></a:fmtScheme></a:themeElements></a:theme>`
  }

  // Positions in points on a 960 × 540 slide. Native text boxes remain editable.
  function box(id, name, y, h, lines, size, color) {
    const paragraphs = lines.map(s => `<a:p><a:r><a:rPr sz="${size * 100}" b="${id === 4 ? 0 : 1}">${fill(color)}<a:latin typeface="Calibri"/></a:rPr><a:t>${text(s)}</a:t></a:r></a:p>`)
    return `<p:sp><p:nvSpPr><p:cNvPr id="${id}" name="${name}"/><p:cNvSpPr txBox="1"/><p:nvPr/></p:nvSpPr>
      <p:spPr><a:xfrm><a:off x="762000" y="${y * 12700}"/><a:ext cx="10668000" cy="${h * 12700}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom><a:noFill/></p:spPr>
      <p:txBody><a:bodyPr anchor="ctr" lIns="0" tIns="0" rIns="0" bIns="0"><a:normAutofit/></a:bodyPr><a:lstStyle/>${paragraphs.join('')}</p:txBody></p:sp>`
  }

  window.exportPptx = async function exportPptx(slides, theme) {
    const [bg, ink, accent] = palettes[theme]
    const zip = new JSZip()
    const parts = []
    const write = (path, xml, type) => {
      zip.file(path, '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + xml)
      if (type) parts.push(`<Override PartName="/${path}" ContentType="${types}${type}+xml"/>`)
    }
    const rels = (path, links) => write(path, `<Relationships xmlns="${ns}package/2006/relationships">${links.map(([type, target], i) =>
      `<Relationship Id="rId${i + 1}" Type="${r}/${type}" Target="${target}"/>`).join('')}</Relationships>`)
    rels('_rels/.rels', [['officeDocument', 'ppt/presentation.xml']])
    rels('ppt/_rels/presentation.xml.rels', [['slideMaster', 'slideMasters/slideMaster1.xml'], ...slides.map((_, i) => ['slide', `slides/slide${i + 1}.xml`])])
    write('ppt/presentation.xml', `<p:presentation ${xmlns}>
      <p:sldMasterIdLst><p:sldMasterId id="2147483648" r:id="rId1"/></p:sldMasterIdLst>
      <p:sldIdLst>${slides.map((_, i) => `<p:sldId id="${256 + i}" r:id="rId${i + 2}"/>`).join('')}</p:sldIdLst>
      <p:sldSz cx="12192000" cy="6858000"/><p:notesSz cx="6858000" cy="9144000"/></p:presentation>`, 'presentationml.presentation.main')
    write('ppt/theme/theme1.xml', themeXml(), 'theme')
    write('ppt/slideMasters/slideMaster1.xml', `<p:sldMaster ${xmlns}><p:cSld>${tree('')}</p:cSld><p:clrMap ${colors}/>
      <p:sldLayoutIdLst><p:sldLayoutId id="2147483649" r:id="rId1"/></p:sldLayoutIdLst></p:sldMaster>`, 'presentationml.slideMaster')
    rels('ppt/slideMasters/_rels/slideMaster1.xml.rels', [['slideLayout', '../slideLayouts/slideLayout1.xml'], ['theme', '../theme/theme1.xml']])
    write('ppt/slideLayouts/slideLayout1.xml', `<p:sldLayout ${xmlns} type="blank" preserve="1"><p:cSld name="Blank">${tree('')}</p:cSld></p:sldLayout>`, 'presentationml.slideLayout')
    rels('ppt/slideLayouts/_rels/slideLayout1.xml.rels', [['slideMaster', '../slideMasters/slideMaster1.xml']])
    slides.forEach(({ title, rows }, i) => {
      const cover = !rows.length
      const contrast = theme === 'midnight' ? '14233C' : 'FFFFFF'
      let shapes = box(2, 'Page', 34, 26, [String(i + 1).padStart(2, '0') + '   /   ' + slides.length], 15, cover ? contrast : accent)
      if (title) shapes += box(3, 'Heading', rows.length ? 70 : 160, rows.length ? 106 : 220, [title], rows.length ? 34 : 42, cover ? contrast : ink)
      if (rows.length) shapes += box(4, 'Outline', title ? 191 : 90, title ? 296 : 360, rows, 23, ink)
      write(`ppt/slides/slide${i + 1}.xml`, `<p:sld ${xmlns}><p:cSld><p:bg><p:bgPr>${fill(cover ? accent : bg)}</p:bgPr></p:bg>${tree(shapes)}</p:cSld></p:sld>`, 'presentationml.slide')
      rels(`ppt/slides/_rels/slide${i + 1}.xml.rels`, [['slideLayout', '../slideLayouts/slideLayout1.xml']])
    })
    write('[Content_Types].xml', `<Types xmlns="${ns}package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>${parts.join('')}</Types>`)
    return zip.generateAsync({ mimeType: types + 'presentationml.presentation' })
  }
})()
