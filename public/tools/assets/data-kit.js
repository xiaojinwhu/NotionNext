'use strict';
(() => {
  const rowLimit = 20000, columnLimit = 500, cellLimit = 200000
  const maxInput = 1000000, maxOutput = 4000000

  function checkSize(rows, cols) {
    if (rows > rowLimit) throw Error('Use up to 20,000 records at a time.')
    if (cols > columnLimit) throw Error('Use up to 500 columns.')
    if (rows * cols > cellLimit) throw Error('Split your data into blocks of up to 200,000 cells.')
  }

  function joinLines(lines, separator, count, fields) {
    let length = 0
    const output = []
    for (const line of lines) {
      length += line.length + separator.length
      if (length > maxOutput) throw Error('Output is too large. Convert fewer records at once.')
      output.push(line)
    }
    return { text: output.join(separator), count, fields }
  }

  // Collect the union of columns before writing any records. A literal dot
  // must never silently merge a key with a nested path of the same name.
  function toCSV(input, delimiter, { flatten = true, protect = true }) {
    const data = JSON.parse(input, (_, value) => {
      if (typeof value === 'number' &&
          (!Number.isFinite(value) || (Number.isInteger(value) && !Number.isSafeInteger(value)))) {
        throw Error('Put very large numbers and IDs in double quotes to preserve their digits.')
      }
      return value
    })
    const rows = Array.isArray(data) ? data : [data]
    const columns = new Set()
    const object = item => item !== null && typeof item === 'object' && !Array.isArray(item)
    checkSize(rows.length, 0)
    const records = rows.map((item, index) => {
      if (!object(item)) throw Error(`Record ${index + 1} must be an object. Paste one object or an array of objects.`)
      const record = new Map()
      function add(obj, prefix, depth) {
        if (depth > 32) throw Error('Too many nested levels. Turn off “Flatten objects” and try again.')
        for (const [key, value] of Object.entries(obj)) {
          if (!key.trim()) throw Error(`Record ${index + 1} has an empty field name.`)
          if (flatten && key.includes('.')) throw Error('A key contains a dot. Turn off “Flatten objects” to keep literal dots.')
          const name = prefix + key
          if (name.length > 1024) throw Error('Use column names up to 1,024 characters long.')
          if (flatten && object(value) && Object.keys(value).length) {
            add(value, name + '.', depth + 1)
          } else {
            columns.add(name)
            checkSize(rows.length, columns.size)
            record.set(name, value)
          }
        }
      }
      add(item, '', 1)
      return record
    })
    if (!columns.size) throw Error('Include at least one object with a named field.')
    let protectedCount = 0
    function cell(value) {
      if (value == null) return ''
      let text = typeof value === 'object' ? JSON.stringify(value) : String(value)
      if (text.includes('\0')) throw Error('Remove null characters from your data.')
      // Escape risky text, including headings. Preserve actual negative numbers.
      if (protect && typeof value === 'string' && /^(?:[\t\r\n]|[\s\x00-\x1f\u200b-\u200f]*[=+@\-＝＋＠－])/u.test(text)) {
        text = "'" + text
        protectedCount++
      }
      return /[",;\t\r\n]|^\s|\s$/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text
    }
    const keys = [...columns]
    const headings = keys.map(cell)
    if (new Set(headings).size !== keys.length) {
      throw Error('Two headers would be identical after formula protection. Rename one of them.')
    }
    function *lines() {
      yield headings.join(delimiter)
      // The only field in a one-column record may be empty. Quote it so
      // CSV readers can distinguish that record from a blank line.
      for (const record of records) yield keys.map(key => cell(record.get(key))).join(delimiter) || '""'
    }
    return { ...joinLines(lines(), '\r\n', rows.length, keys.length), protectedCount }
  }

  // Outside a quoted field, CR, LF and CRLF each end a record. Inside one,
  // preserve newlines and decode doubled quotes. Skip only truly empty lines.
  function toJSON(input, delimiter, { header = true, pretty = true }) {
    const data = []
    let keys, line = 1, startLine = 1, row = [], field = '', quoted = false, closed = false
    function endField() {
      row.push(field)
      checkSize(0, row.length)
      field = ''
      closed = false
    }
    function endRow() {
      if (!row.length && !closed && !field) return
      endField()
      if (!keys) {
        keys = header ? row : row.map((_, i) => 'column_' + (i + 1))
        if (keys.some(key => !key.trim())) throw Error('Name each header or uncheck “First row is a header”.')
        if (new Set(keys).size !== keys.length) throw Error('Headers must be unique. Rename duplicate columns.')
        if (header) { row = []; return }
      }
      if (row.length !== keys.length) {
        throw Error(`Line ${startLine} has ${row.length} fields. Expected ${keys.length}. Check the separator and quotes.`)
      }
      checkSize(data.length + 1, keys.length)
      data.push(row)
      row = []
    }
    for (let i = 0; i < input.length; i++) {
      const ch = input[i]
      if (ch === '\n' || ch === '\r') {
        const crlf = ch === '\r' && input[i + 1] === '\n'
        if (quoted) field += crlf ? '\r\n' : ch
        else { endRow(); startLine = line + 1 }
        if (crlf) i++
        line++
      } else if (quoted) {
        if (ch !== '"') field += ch
        else if (input[i + 1] === '"') { field += '"'; i++ }
        else { quoted = false; closed = true }
      } else if (ch === delimiter) endField()
      else if (closed) throw Error(`Line ${line} has text after a closing quote. Check the separator.`)
      else if (ch === '"') {
        if (field) throw Error(`Unexpected quote on line ${line}. Quote the full field and double any quotes inside.`)
        quoted = true
      } else field += ch
    }
    if (quoted) throw Error(`Missing closing quote in the record starting on line ${startLine}.`)
    endRow()
    if (!data.length) throw Error('Add at least one data row, or uncheck “First row is a header”.')
    const separator = pretty ? '\n' : ''
    const indent = pretty ? '  ' : ''
    const names = keys.map(key => JSON.stringify(key) + (pretty ? ': ' : ':'))
    // Keep even integer-like and "__proto__" keys in the original CSV order.
    function *lines() {
      yield '['
      for (const [index, values] of data.entries()) {
        const fields = names.map((name, i) => indent + indent + name + JSON.stringify(values[i]))
        yield indent + '{' + separator + fields.join(',' + separator) + separator + indent + '}' +
          (index === data.length - 1 ? '' : ',')
      }
      yield ']'
    }
    return joinLines(lines(), separator, data.length, keys.length)
  }

  function convert(input, csv, { delimiter = ',', ...options } = {}) {
    if (input.length > maxInput || new Blob([input]).size > maxInput) throw Error('Use up to 1 MB of input.')
    input = input.replace(/^\uFEFF/, '')
    if (!input.trim()) throw Error('Paste data or open a file.')
    if (input.includes('\0')) throw Error('Remove null characters or save your file as UTF-8.')
    if (![',', ';', '\t'].includes(delimiter)) throw Error('Choose a supported separator.')
    return csv ? toCSV(input, delimiter, options) : toJSON(input, delimiter, options)
  }

  if (typeof document === 'undefined') {
    if (typeof module !== 'undefined') module.exports = convert
    return
  }

  const csv = kind === 'csv', from = csv ? 'JSON' : 'CSV', to = csv ? 'CSV' : 'JSON'
  const sample = csv ? JSON.stringify([
    { order: '0017', customer: { city: 'Portland, OR' }, items: ['mug', 'tea'] },
    { order: '0018', customer: { city: 'Boston, MA' }, items: ['coffee'] }
  ], null, 2) : 'order,city,items\n0017,"Portland, OR","mug, tea"\n0018,"Boston, MA",coffee'
  const options = csv ? ['Flatten objects', 'Protect against formulas'] : ['First row is a header', 'Pretty print']
  $('#work').innerHTML = `
    <div class="duo">
      <section class="panel">
        <div class="strip"><label for="src">${from}</label><button id="example">Try example</button>
          <button id="import">Open file</button><button id="clear">Clear</button>
          <input id="file" type="file" hidden accept="${csv ? '.json,.txt' : '.csv,.tsv,.txt'}">
        </div>
        <textarea id="src" spellcheck="false" autocapitalize="off" placeholder="${csv ? 'Paste a JSON object or an array of objects…' : 'Paste your CSV rows here…'}"></textarea>
        <div class="under"><span id="count">1 MB limit</span><span>Processed locally</span></div>
      </section>
      <section class="panel">
        <div class="strip"><label for="result">${to} output</label><button id="copy" disabled>Copy ${to}</button></div>
        <textarea id="result" readonly spellcheck="false" placeholder="Your ${to} will appear here."></textarea>
        <div class="under" role="status" id="info"></div>
      </section>
    </div>
    <div class="action data-options">
      <label>Separator <select id="delimiter"><option value=",">Comma</option><option value=";">Semicolon</option><option value="tab">Tab</option></select></label>
      <label class="check"><input type="checkbox" checked id="first">${options[0]}</label>
      <label class="check"><input type="checkbox" checked id="second">${options[1]}</label>
      <button class="primary" id="export" disabled>Download ${to}</button>
    </div>
    <p class="data-note" id="note"></p>`
  const src = $('#src'), result = $('#result'), info = $('#info'), note = $('#note')
  const delimiter = $('#delimiter'), first = $('#first'), second = $('#second')
  const save = $('#export'), copy = $('#copy')
  let output, timer, importedText, edited = false, revision = 0
  function reset() {
    revision++
    clearTimeout(timer)
    timer = null
    save.disabled = copy.disabled = true
    output = null
    result.value = info.textContent = ''
    info.classList.remove('bad')
    src.removeAttribute('aria-invalid')
  }
  function update() {
    reset()
    // A textarea normalizes CRLF. Use the original file until the first edit.
    const input = importedText ?? src.value
    const tab = delimiter.value === 'tab'
    save.textContent = 'Download ' + (csv && tab ? 'TSV' : to)
    $('#count').textContent = input ? input.length.toLocaleString('en-US') + ' characters' : '1 MB limit'
    note.classList.toggle('bad', csv && !second.checked)
    note.textContent = !csv ? 'All values stay as strings, including leading zeros and empty cells.' :
      second.checked ? 'Risky text cells get a leading apostrophe. Import IDs as text to keep leading zeros.' :
        'Formula protection is off. Only open trusted data in spreadsheet apps.'
    if (input.length <= maxInput && !input.trim()) { info.textContent = 'Waiting for input'; return }
    try {
      output = convert(input, csv, {
        delimiter: tab ? '\t' : delimiter.value,
        flatten: first.checked, protect: second.checked, header: first.checked, pretty: second.checked
      })
      result.value = output.text
      const { count, fields, protectedCount } = output
      info.textContent = `${count} row${count === 1 ? '' : 's'} · ${fields} column${fields === 1 ? '' : 's'}` +
        (protectedCount ? ' · ' + protectedCount + ' protected' : '')
      save.disabled = copy.disabled = false
    } catch (error) {
      info.classList.add('bad')
      src.setAttribute('aria-invalid', 'true')
      info.textContent = error instanceof RangeError ? 'Data is nested too deeply. Try a simpler structure.' :
        error instanceof SyntaxError ? 'Invalid JSON. ' + error.message.slice(0, 140) : error.message
    }
  }
  src.setAttribute('aria-describedby', 'info')
  src.oninput = () => {
    importedText = null
    reset()
    if (!edited && src.value.trim()) { edited = true; eventSignal('editor_used') }
    timer = setTimeout(update, 180)
  }
  for (const control of [delimiter, first, second]) control.onchange = update
  $('#clear').onclick = () => { importedText = null; src.value = ''; update(); src.focus() }
  $('#example').onclick = () => {
    if (src.value.trim() && src.value !== sample && !confirm('Replace your data with the example?')) return
    importedText = null
    src.value = sample
    if (!csv) { delimiter.value = ','; first.checked = true }
    update()
  }
  $('#import').onclick = () => $('#file').click()
  $('#file').onchange = async event => {
    const file = event.target.files[0]
    if (!file) return
    event.target.value = ''
    if (file.size > maxInput) return toast('Choose a file up to 1 MB.')
    if (src.value.trim() && !confirm('Replace your data with this file?')) return
    if (timer) update()
    const request = ++revision
    try {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(await file.arrayBuffer())
      if (revision !== request) return
      if (!csv) delimiter.value = /\.tsv$/i.test(file.name) ? 'tab' : ','
      importedText = text
      src.value = text
      update()
    } catch { toast('Unable to read this file. Use UTF-8 text.') }
  }
  copy.onclick = async () => {
    if (!output) return
    const current = output
    try { await navigator.clipboard.writeText(current.text); toast('Copied to clipboard') }
    catch {
      if (current !== output) return
      result.focus()
      result.select()
      toast('Output selected. Use your device’s Copy command.')
    }
  }
  save.onclick = () => {
    if (!output) return
    const tab = delimiter.value === 'tab'
    const type = !csv ? 'application/json' : tab ? 'text/tab-separated-values' : 'text/csv'
    const ext = !csv ? 'json' : tab ? 'tsv' : 'csv'
    download(new Blob([csv ? '\uFEFF' : '', output.text], { type: type + ';charset=utf-8' }), 'records.' + ext)
  }
  update()
})()
