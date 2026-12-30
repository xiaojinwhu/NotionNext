'use strict';

// Keep user text in memory. Source, output and file contents are never inserted as HTML.
;(() => {
  const maxLength = 200000
  const segment = granularity => typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('en', { granularity })
    : null
  const words = segment('word')
  const sentences = segment('sentence')
  const characters = segment('grapheme')
  const count = (iterator, test) => {
    let n = 0
    for (const part of iterator) if (test(part)) n++
    return n
  }
  function measure(text) {
    const wordCount = words
      ? count(words.segment(text), part => part.isWordLike)
      : (text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) || []).length
    let total = 0
    let compact = 0
    for (const part of characters ? characters.segment(text) : text) {
      total++
      if (/\S/u.test(characters ? part.segment : part)) compact++
    }
    const sentenceCount = sentences
      ? count(sentences.segment(text), part => /[\p{L}\p{N}]/u.test(part.segment))
      : text.split(/[.!?。！？\n]+/).filter(s => /[\p{L}\p{N}]/u.test(s)).length
    const paragraphs = text.trim() ? text.trim().split(/\n[\t ]*\n(?:[\t ]*\n)*/).length : 0
    return {
      Words: wordCount,
      Characters: total,
      'Characters without spaces': compact,
      Sentences: sentenceCount,
      Paragraphs: paragraphs,
      'Words per paragraph': paragraphs ? Math.round(10 * wordCount / paragraphs) / 10 : '—'
    }
  }

  function duration(n, speed) {
    const seconds = Math.ceil(n * 60 / speed)
    if (seconds < 60) return seconds + ' sec'
    return Math.floor(seconds / 60) + ' min' + (seconds % 60 ? ' ' + seconds % 60 + ' sec' : '')
  }

  const entities = { amp: '&', lt: '<', gt: '>', apos: "'", quot: '"', nbsp: '\u00a0' }
  let decoder
  function decode(text) {
    return text.replace(/&(?:#[0-9]{1,7}|#[xX][a-fA-F0-9]{1,6}|[a-zA-Z][a-zA-Z0-9]{1,31});/g, entity => {
      // Only a single entity, guaranteed by the expression above, can reach the decoder.
      const key = entity.slice(1, -1)
      if (Object.hasOwn(entities, key)) return entities[key]
      if (key[0] === '#') {
        const n = /^#x/i.test(key) ? parseInt(key.slice(2), 16) : Number(key.slice(1))
        return n > 0 && n <= 0x10ffff && (n < 0xd800 || n > 0xdfff) ? String.fromCodePoint(n) : '\uFFFD'
      }
      if (typeof document === 'undefined') return entity
      decoder ||= document.createElement('textarea')
      decoder.innerHTML = entity
      return decoder.value
    })
  }
  function plainText(source, keepUrls) {
    let linkLength = 0
    function inline(tokens) {
      return tokens.map(token => {
        switch (token.type) {
          case 'br': return '\n'
          case 'codespan':
          case 'escape': return token.text
          case 'html': return /^<br\b/i.test(token.text) ? '\n' : ''
          case 'link': {
            const label = inline(token.tokens)
            if (!keepUrls || !token.href || token.href === label || token.href === 'mailto:' + label) return label
            // A reference-style link can repeat a large definition many times.
            linkLength += token.href.length
            if (linkLength > 1000000) throw new RangeError()
            const url = decode(token.href)
            return label ? label + ' (' + url + ')' : url
          }
          default: return token.tokens ? inline(token.tokens) : decode(token.text || '')
        }
      }).join('')
    }
    function block(token) {
      switch (token.type) {
        case 'heading':
        case 'text':
        case 'paragraph': return inline(token.tokens)
        case 'code': return token.text
        case 'blockquote': return blocks(token.tokens)
        case 'html':
          return decode(token.text.replace(/<!--[\s\S]*?-->/g, '')
            .replace(/<\/?(?:br|p|div|li|h[1-6])\b[^>]*>/gi, '\n')
            .replace(/<[^>]+>/g, '').trim())
        case 'list':
          return token.items.map((item, i) => {
            let marker = token.ordered ? (token.start + i) + '. ' : '• '
            if (item.task) marker = item.checked ? '☑ ' : '☐ '
            const content = item.tokens.map(block).filter(Boolean).join('\n')
            return marker + content.replace(/\n/g, '\n  ')
          }).join('\n')
        case 'table':
          return [token.header, ...token.rows].map(row =>
            row.map(cell => inline(cell.tokens).replace(/\n/g, ' ')).join('\t')
          ).join('\n')
        default: return ''
      }
    }
    const blocks = tokens => tokens.map(block).filter(Boolean).join('\n\n')
    return blocks(marked.lexer(source))
  }

  if (typeof module !== 'undefined' && module.exports && typeof document === 'undefined') {
    module.exports = { measure, duration, plainText }
    return
  }
  const plain = kind === 'plain'
  const sample = plain
    ? '# Field notes\n\n**Three friends** are taking the train to [Portland](https://www.portland.gov/).\n\n- [x] Reserve seats\n- [ ] Pack a camera\n\n| Day | Plan |\n| --- | --- |\n| Friday | Bookshop |\n| Saturday | River walk |'
    : 'The last ferry leaves at six. From my kitchen window, I can see the passengers racing down the hill.\n\nToday I’m one of them.'
  const label = plain ? 'Markdown' : 'Your text'
  const placeholder = plain ? 'Paste Markdown or an AI response here…' : 'Type or paste a draft to count words and characters…'
  const resultPanel = plain
    ? `<div class="strip"><label for="result">Plain text</label>
         <label class="check"><input type="checkbox" id="urls"> Keep link URLs</label></div>
       <textarea id="result" readonly placeholder="Your converted text will appear here…"></textarea>
       <div class="under" id="info" role="status"></div>`
    : `<div class="strip"><strong>Text statistics</strong>
         <label class="check" for="speed">Reading speed</label>
         <select id="speed" aria-label="Reading speed in words per minute">
           <option value="130">130 wpm</option><option value="150">150 wpm</option>
           <option value="200" selected>200 wpm</option><option value="250">250 wpm</option><option value="300">300 wpm</option>
         </select></div>
       <dl id="stats" aria-live="polite" aria-atomic="true"></dl>
       <div class="under" id="info" role="status"></div>`
  $('#work').innerHTML = `
    <div class="duo">
      <section class="panel">
        <div class="strip"><label for="src">${label}</label>
          <button id="example">Try example</button><button id="import">Open file</button><button id="clear">Clear</button>
          <input type="file" id="file" hidden accept=".md,.markdown,.txt,text/plain,text/markdown">
        </div>
        <textarea id="src" placeholder="${placeholder}" spellcheck="false"></textarea>
        <div class="under"><span>TXT or MD · UTF-8</span><span>Processed locally</span></div>
      </section>
      <section class="panel">${resultPanel}</section>
    </div>
    <div class="action">
      <button id="copy" disabled>${plain ? 'Copy text' : 'Copy statistics'}</button>
      <button id="export" class="primary" disabled>${plain ? 'Download TXT' : 'Download statistics (.txt)'}</button>
    </div>
    ${plain ? '' : '<textarea readonly id="report" hidden aria-label="Statistics to copy"></textarea>'}`
  const source = $('#src')
  const output = $(plain ? '#result' : '#report')
  const info = $('#info')
  const copy = $('#copy')
  const save = $('#export')
  let delay, edited = false, version = 0
  function render() {
    clearTimeout(delay)
    version++
    output.value = ''
    output.hidden = !plain
    save.disabled = copy.disabled = true
    info.classList.remove('bad')
    const text = source.value
    if (!plain) $('#stats').replaceChildren()
    if (text.length > maxLength) {
      info.textContent = 'Shorten your text to 200,000 characters or fewer.'
      info.classList.add('bad')
      return
    }
    try {
      if (plain) {
        output.value = text.trim() ? plainText(text, $('#urls').checked) : ''
        info.textContent = !text.trim() ? 'Paste Markdown or try the example.'
          : !output.value.trim() ? 'No text found. Check your Markdown.'
          : 'Ready to copy or download.'
      } else {
        const data = measure(text)
        const speed = Number($('#speed').value)
        data['Reading time'] = duration(data.Words, speed)
        for (const [key, value] of Object.entries(data)) {
          const name = document.createElement('dt')
          const amount = document.createElement('dd')
          name.textContent = key
          amount.textContent = value.toLocaleString('en-US')
          $('#stats').append(name, amount)
        }
        output.value = Object.entries(data).map(([k, v]) => k + ': ' + v).join('\n') + ' at ' + speed + ' wpm'
        info.textContent = 'A blank line separates paragraphs.'
      }
      save.disabled = copy.disabled = !text.trim() || !output.value.trim()
    } catch (error) {
      info.classList.add('bad')
      info.textContent = 'Could not process this text. Try a shorter excerpt.'
    }
  }
  source.oninput = () => {
    if (!edited && source.value.trim()) { edited = true; eventSignal('editor_used') }
    version++
    save.disabled = copy.disabled = true
    clearTimeout(delay)
    delay = setTimeout(render, 120)
  }
  $(plain ? '#urls' : '#speed').onchange = render
  $('#example').onclick = () => {
    if (source.value.trim() && source.value !== sample && !confirm('Replace your text with the example?')) return
    source.value = sample
    render()
  }
  $('#clear').onclick = () => {
    source.value = ''
    render()
    source.focus()
  }
  $('#import').onclick = () => $('#file').click()
  $('#file').onchange = async e => {
    const file = e.target.files[0]
    if (!file) return
    e.target.value = ''
    if (file.size > 4 * maxLength) return toast('Choose a file under 800 KB.')
    const whenOpened = version
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (whenOpened !== version) return
      if (text.includes('\u0000')) throw new Error()
      if (text.length > maxLength) return toast('Choose a file with up to 200,000 characters.')
      if (source.value.trim() && !confirm('Replace your text with the file contents?')) return
      source.value = text
      render()
    } catch {
      toast('Choose a UTF-8 text or Markdown file.')
    }
  }
  copy.onclick = async () => {
    const current = version
    try {
      await navigator.clipboard.writeText(output.value)
      toast(plain ? 'Text copied' : 'Statistics copied')
    } catch {
      if (current !== version) return
      output.hidden = false
      output.focus()
      output.select()
      toast('Use your device’s Copy command on the selected text.')
    }
  }
  save.onclick = () => {
    try {
      download(new Blob([output.value], { type: 'text/plain;charset=utf-8' }), plain ? 'plain-text.txt' : 'word-count.txt')
    } catch {
      toast('Download unavailable. Try copying instead.')
    }
  }
  render()
})()
