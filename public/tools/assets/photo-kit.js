/* global download, eventSignal, fitImage, fitQuality */
;(() => {
  'use strict'
  const work = document.getElementById('work')
  const target = document.body.dataset.tool === 'target'
  const compress = target || document.body.dataset.tool === 'compress'
  const get = id => work.querySelector('#' + id)
  const maxSide = 8192, maxPixels = 16000000
  const formats = {
    jpeg: 'JPEG', png: 'PNG'
  }
  if (document.createElement('canvas').toDataURL('image/webp').startsWith('data:image/webp')) {
    formats.webp = 'WebP'
  }

  if (target) delete formats.png
  const limits = `
    <label>File size limit (KB)<input id="pk-kb" type="number" min="1" max="20000" required inputmode="numeric" value="100"></label>
    <div class="pk-presets" aria-label="File size limit" role="group">
      ${[50, 100, 200, 500].map(n => `<button type="button" data-kb="${n}">${n} KB</button>`).join('')}
    </div>
    <label class="check"><input type="checkbox" id="pk-auto" checked> Allow resizing if needed</label>`
  const sizing = `
    <div class="pk-dimensions">
      <label>Width (px)<input id="pk-width" type="number" min="1" max="${maxSide}" required inputmode="numeric"></label>
      <label>Height (px)<input id="pk-height" type="number" min="1" max="${maxSide}" required inputmode="numeric"></label>
    </div>
    <label class="check"><input type="checkbox" id="pk-lock" checked> Keep aspect ratio</label>
    <div class="pk-presets" aria-label="Scale from original size" role="group">
      ${[25, 50, 75, 100].map(n => `<button type="button" data-percent="${n}">${n}%</button>`).join('')}
    </div>`
  const encoding = `
    <label>Output format<select id="pk-format">
      ${Object.entries(formats).map(([type, name]) => `<option value="${type}">${name}</option>`).join('')}
    </select></label>
    <p id="pk-note"></p>
    <label id="pk-slider">Quality <output for="pk-quality" id="pk-percent"></output>
      <input type="range" id="pk-quality" aria-label="Quality" min="1" max="100" value="80">
    </label>`

  work.innerHTML = `
    <input hidden type="file" id="pk-file" accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp">
    <section id="pk-drop" aria-label="Image selection">
      <svg aria-hidden="true" width="52" height="52" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
        <rect x="5" y="7" width="38" height="34" rx="7"/>
        <circle cx="17" cy="18" r="4"/><path d="m6 35 9-8 6 5 11-12 11 11"/>
      </svg>
      <h2>Drop an image here</h2>
      <p>JPG, PNG or WebP · Up to 20 MB and 16 megapixels</p>
      <button type="button" class="primary" id="pk-choose">Choose image</button>
      <button type="button" id="pk-sample">Try a sample image</button>
    </section>
    <div id="pk-editor" hidden>
      <section class="panel" aria-label="Image preview">
        <div class="strip">
          <strong id="pk-name"></strong>
          <button type="button" id="pk-change">Replace</button>
          <button type="button" id="pk-remove">Remove</button>
        </div>
        <div id="pk-preview"><img id="pk-image" alt="Preview"></div>
        <div class="pk-stats">
          <button type="button" id="pk-before">Original<span></span></button>
          <button type="button" id="pk-after">Output<span></span></button>
        </div>
      </section>
      <section class="panel pk-settings" aria-label="Export settings">
        ${target ? limits + encoding + '<div hidden>' + sizing + '</div>' : compress ? encoding + sizing : sizing + encoding}
        ${compress ? '<label class="check"><input type="checkbox" id="pk-cap" checked> Limit file size to the original</label>' : ''}
        <p role="status" id="pk-info"></p>
        <button type="button" class="primary" id="pk-save" disabled>Download</button>
      </section>
    </div>
    <p id="pk-error" role="alert" class="bad"></p>
    <p class="pk-limit">Images stay in this tab. Each side can be up to 8,192 pixels. Exports are still images and omit the original EXIF metadata.</p>`

  const width = get('pk-width'), height = get('pk-height'), lock = get('pk-lock')
  const format = get('pk-format'), quality = get('pk-quality'), save = get('pk-save')
  const before = get('pk-before'), after = get('pk-after'), info = get('pk-info')
  const image = get('pk-image'), alert = get('pk-error')
  const cap = get('pk-cap')
  const file = get('pk-file'), drop = get('pk-drop'), editor = get('pk-editor')
  let source, output, timer, sequence = 0

  function checkSize(w, h) {
    if (!Number.isInteger(w) || !Number.isInteger(h) ||
        Math.min(w, h) < 1 || Math.max(w, h) > maxSide || w * h > maxPixels) {
      throw Error('Use whole numbers from 1 to 8,192 pixels and keep the total at or below 16 megapixels.')
    }
  }

  // Inspect raster headers before decoding to reject oversized images and other file types.
  async function identify(blob) {
    if (blob.size > 20000000) throw Error('Choose an image no larger than 20 MB.')
    const v = new DataView(await blob.arrayBuffer())
    const u8 = p => v.getUint8(p)
    const u16 = p => v.getUint16(p)
    const le24 = p => v.getUint16(p, true) + (u8(p + 2) << 16)
    if (v.byteLength >= 24 && v.getUint32(0) === 0x89504e47 && v.getUint32(12) === 0x49484452) {
      checkSize(v.getUint32(16), v.getUint32(20))
      return 'png'
    }
    if (v.byteLength >= 30 && v.getUint32(0) === 0x52494646 && v.getUint32(8) === 0x57454250) {
      switch (v.getUint32(12)) {
        case 0x56503858: // VP8X
          checkSize(le24(24) + 1, le24(27) + 1)
          return 'webp'
        case 0x5650384c: // VP8L
          checkSize((le24(21) & 16383) + 1, ((le24(22) >> 6) & 16383) + 1)
          return 'webp'
        case 0x56503820: // VP8
          checkSize(v.getUint16(26, true) & 16383, v.getUint16(28, true) & 16383)
          return 'webp'
      }
    }
    if (v.byteLength > 10 && u16(0) === 0xffd8) {
      for (let p = 2; p + 9 < v.byteLength && u8(p) === 0xff;) {
        const marker = u8(p + 1)
        if (marker === 0xff) { p++; continue }
        if ([0xc0, 0xc1, 0xc2].includes(marker)) {
          checkSize(u16(p + 7), u16(p + 5))
          return 'jpeg'
        }
        if (marker === 0xda || marker === 0xd9 || u16(p + 2) < 2) break
        p += 2 + u16(p + 2)
      }
    }
    throw Error('Choose one valid JPG, PNG or WebP image.')
  }

  function size(bytes) {
    return bytes < 1000 ? bytes + ' B' : bytes < 1000000
      ? (bytes / 1000).toFixed(1) + ' KB' : (bytes / 1000000).toFixed(2) + ' MB'
  }

  function showOriginal(original) {
    image.src = original ? source.url : output.url
    image.alt = original ? 'Original image' : 'Export preview'
    before.setAttribute('aria-pressed', String(original))
    after.setAttribute('aria-pressed', String(!original))
  }

  function invalidate() {
    clearTimeout(timer)
    sequence++
    save.disabled = after.disabled = true
    alert.textContent = info.textContent = ''
    info.className = ''
    if (output) URL.revokeObjectURL(output.url)
    output = null
    after.querySelector('span').textContent = '—'
  }

  function reset() {
    invalidate()
    image.removeAttribute('src')
    if (source) {
      URL.revokeObjectURL(source.url)
      source.bitmap.close()
      source = null
    }
    editor.hidden = true
    drop.hidden = false
    get('pk-name').textContent = ''
    file.value = ''
  }

  async function load(files) {
    reset()
    const id = sequence
    try {
      if (files.length !== 1) throw Error('Select one image at a time.')
      const blob = files[0]
      const type = await identify(blob)
      if (id !== sequence) return
      const bitmap = await createImageBitmap(blob).catch(() => null)
      if (id !== sequence) { bitmap?.close(); return }
      if (!bitmap) throw Error('Could not decode this image. Try another JPG, PNG or WebP file.')
      source = { bitmap, url: URL.createObjectURL(blob), name: blob.name }
      const w = bitmap.width, h = bitmap.height
      checkSize(w, h)
      width.value = w
      height.value = h
      lock.checked = true
      if (cap) cap.checked = true
      format.value = target ? 'jpeg' : compress && formats.webp ? 'webp' : formats[type] ? type : 'png'
      quality.value = compress ? 80 : 92
      get('pk-name').textContent = blob.name
      before.querySelector('span').textContent = `${w} × ${h} · ${size(blob.size)}`
      drop.hidden = true
      editor.hidden = false
      source.bytes = blob.size
      eventSignal('editor_used')
      update()
    } catch (error) {
      if (id !== sequence) return
      reset()
      alert.textContent = error.message
    }
  }

  function update() {
    if (!source) return
    invalidate()
    const id = sequence, type = format.value
    const w = width.valueAsNumber, h = height.valueAsNumber
    const q = quality.valueAsNumber
    const maxBytes = cap?.checked ? source.bytes : Infinity
    showOriginal(true)
    get('pk-slider').hidden = target || type === 'png'
    get('pk-percent').value = (cap?.checked ? 'Up to ' : '') + q + '%'
    get('pk-note').textContent = type === 'png' ? 'Lossless PNG keeps transparency.'
      : type === 'jpeg' ? 'JPEG fills transparent areas with white.'
        : 'WebP keeps transparent areas.'
    save.textContent = 'Download ' + formats[type]
    try { checkSize(w, h) } catch (error) {
      alert.textContent = error.message
      return
    }
    info.textContent = 'Updating preview…'
    timer = setTimeout(async () => {
      const canvas = document.createElement('canvas')
      canvas.width = 0
      const encode = async (cw, ch, quality) => {
        if (id !== sequence) throw Error()
        if (canvas.width !== cw || canvas.height !== ch) {
          canvas.width = cw
          canvas.height = ch
          const ctx = canvas.getContext('2d')
          if (type === 'jpeg') {
            ctx.fillStyle = '#fff'
            ctx.fillRect(0, 0, cw, ch)
          }
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(source.bitmap, 0, 0, cw, ch)
        }
        const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/' + type, quality / 100))
        if (!blob || !blob.size || blob.type !== 'image/' + type) throw Error('Could not export this size or format.')
        return blob
      }
      try {
        const kb = target && get('pk-kb').valueAsNumber
        if (target && !get('pk-kb').validity.valid) throw Error('Enter a whole number from 1 to 20,000 KB.')
        let result
        if (target) {
          result = await fitImage(w, h, kb * 1000, get('pk-auto').checked, encode, maxBytes)
        } else if (cap?.checked && type !== 'png') {
          result = await fitQuality(w, h, q, maxBytes, encode)
        } else {
          result = { blob: await encode(w, h, q), w, h }
        }
        if (id !== sequence) return
        const { blob } = result
        if (blob.size > maxBytes) {
          throw Error('This export would be larger than the original. Try another format or turn off the original size limit.')
        }
        output = { blob, url: URL.createObjectURL(blob) }
        const bytes = target ? blob.size.toLocaleString('en-US') + ' bytes' : size(blob.size)
        after.querySelector('span').textContent = `${result.w} × ${result.h} · ${bytes}`
        const diff = (source.bytes - blob.size) / source.bytes
        info.textContent = target ? `Under ${kb} KB · ${result.quality}% quality`
          : Math.abs(diff) < 0.001 ? 'About the same file size.'
            : (100 * Math.abs(diff)).toFixed(1) + (diff > 0 ? '% smaller' : '% larger than the original')
        if (!target && result.quality < q) info.textContent += ` · ${result.quality}% quality`
        if (target && diff < 0) info.textContent += ' · Larger than the original'
        if (diff >= 0 && (target || diff > 0.001)) info.className = 'good'
        save.disabled = after.disabled = false
        showOriginal(false)
      } catch (error) {
        if (id !== sequence) return
        info.textContent = ''
        alert.textContent = error.message || 'Try a smaller image or another format.'
      } finally { canvas.width = 0 }
    }, 180)
  }

  function syncSize(fromWidth) {
    const field = fromWidth ? width : height
    if (lock.checked && field.validity.valid) {
      const ratio = source.bitmap.width / source.bitmap.height
      const n = field.valueAsNumber * (fromWidth ? 1 / ratio : ratio)
      const other = fromWidth ? height : width
      other.value = Math.max(1, Math.round(n))
    }
    update()
  }

  if (target) {
    const field = get('pk-kb')
    const presets = work.querySelectorAll('[data-kb]')
    field.oninput = () => {
      for (const b of presets) b.setAttribute('aria-pressed', Number(b.dataset.kb) === field.valueAsNumber)
      update()
    }
    for (const b of presets) b.onclick = () => { field.value = b.dataset.kb; field.oninput() }
    get('pk-auto').onchange = update
    field.oninput()
  }
  if (cap) cap.onchange = update
  width.oninput = () => syncSize(true)
  height.oninput = () => syncSize(false)
  lock.onchange = () => syncSize(true)
  format.onchange = quality.oninput = update
  work.querySelectorAll('[data-percent]').forEach(button => {
    button.onclick = () => {
      const scale = Number(button.dataset.percent) / 100
      width.value = Math.max(1, Math.round(source.bitmap.width * scale))
      height.value = Math.max(1, Math.round(source.bitmap.height * scale))
      update()
    }
  })
  before.onclick = () => showOriginal(true)
  after.onclick = () => showOriginal(false)
  save.onclick = () => {
    const name = source.name.replace(/\.[^.]+$/, '') || 'image'
    const ext = format.value === 'jpeg' ? 'jpg' : format.value
    download(output.blob, name + (compress ? '-compressed.' : '-resized.') + ext)
  }
  get('pk-choose').onclick = get('pk-change').onclick = () => file.click()
  get('pk-remove').onclick = () => { reset(); get('pk-choose').focus() }
  file.onchange = () => { if (file.files.length) load(Array.from(file.files)) }
  work.ondragover = e => { e.preventDefault(); work.classList.add('pk-over') }
  work.ondragleave = e => { if (!work.contains(e.relatedTarget)) work.classList.remove('pk-over') }
  work.ondrop = e => {
    e.preventDefault()
    work.classList.remove('pk-over')
    load(e.dataTransfer.files)
  }
  get('pk-sample').onclick = async () => {
    const id = ++sequence
    try {
      const response = await fetch('/tools/assets/fish.webp')
      if (!response.ok) throw Error()
      const blob = await response.blob()
      if (id === sequence) load([new File([blob], 'littlefish.webp', { type: 'image/webp' })])
    } catch {
      if (id === sequence) alert.textContent = 'Sample unavailable. Choose a local image instead.'
    }
  }
})()
