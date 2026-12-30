// Node 22/24. npm ci --prefix scripts/photo-e2e, then see README.md.
'use strict'
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const pw = require('playwright')
const { toolHeaders } = require('../littlefish-privacy.cjs')

const root = path.resolve(__dirname, '../../public')
const origin = 'https://littlefish.invalid'
const headers = new Map(toolHeaders(root).map(({ source, headers }) =>
  [source, Object.fromEntries(headers.map(h => [h.key, h.value]))]))
const target = '/tools/compress-image-to-kb.html'
const compressor = '/tools/image-compressor.html'
const resizer = '/tools/image-resizer.html'
const assets = new Set([
  'common.js', 'photo-kit.js', 'fit-size.js', 'site.css', 'directory.css', 'reading.css',
  'photo-kit.css', '400Regular.woff', '700Bold.woff', 'italic.woff',
  'fish.svg', 'compress.svg', 'resize.svg', 'image.svg', 'target.svg'
].map(name => '/tools/assets/' + name))
const read = url => fs.readFileSync(path.join(root, url))
const hash = buf => createHash('sha256').update(buf).digest('hex')
const photo = fs.readFileSync(path.join(__dirname, 'grace_hopper.jpg'))
assert.equal(hash(photo), 'a8ca6d734765703b09728ab47fe59f473d93ae3967fc24c7c0288c3c7adb7130')
const engines = (process.env.BROWSERS || 'chromium,firefox,webkit').split(',').map(s => s.trim())
const report = {
  node: process.version, playwright: require('playwright/package.json').version,
  sha256: Object.fromEntries([target, compressor, resizer, '/tools/assets/fit-size.js',
    '/tools/assets/photo-kit.js', '/tools/assets/common.js'].map(url => [url, hash(read(url))])),
  runs: []
}

// Use each engine's native encoder. Never override Canvas, fitImage, or download.
async function fixtures(page) {
  const data = await page.evaluate(async () => {
    const c = document.createElement('canvas')
    const ctx = c.getContext('2d')
    function noise(w, h, seed) {
      c.width = w
      c.height = h
      const pixels = ctx.createImageData(w, h)
      const next = () => {
        seed ^= seed << 13
        seed ^= seed >>> 17
        seed ^= seed << 5
        return seed >>> 24
      }
      for (let i = 0; i < pixels.data.length; i += 4) {
        pixels.data[i] = next()
        pixels.data[i + 1] = next()
        pixels.data[i + 2] = next()
        pixels.data[i + 3] = 255
      }
      ctx.putImageData(pixels, 0, 0)
    }
    const png = () => c.toDataURL('image/png').split(',')[1]
    const encode = (type, q) => new Promise(resolve =>
      c.toBlob(resolve, 'image/' + type, q / 100))
    noise(640, 360, 0x12345678)
    const result = { noise: png(), sizes: {} }
    for (const format of ['jpeg', 'webp']) {
      const sizes = {}
      for (const q of [0, 1, 7, 42]) {
        const blob = await encode(format, q)
        if (blob?.type !== 'image/' + format) break
        sizes[q] = blob.size
      }
      if (sizes[42]) result.sizes[format] = sizes
    }
    // Select by measured size, not UA. The byte-level check below also works
    // if a future encoder produces different lengths for both known seeds.
    for (const [n, seed] of [[106, 35], [82, 186]]) {
      noise(n, n, seed)
      if ((await encode('jpeg', 0)).size === 1000 && (await encode('jpeg', 42)).size > 1000) {
        result.tie = { n, seed, png: png() }
        break
      }
    }
    c.width = c.height = 8
    result.tiny = png()
    c.width = 192
    c.height = 96
    ctx.fillStyle = 'rgba(0, 0, 255, 0.5)'
    ctx.fillRect(64, 0, 64, 96)
    ctx.fillStyle = 'rgb(255, 0, 0)'
    ctx.fillRect(128, 0, 64, 96)
    // Give the transparent PNG enough texture to fit either format without
    // changing any of the three sampled areas.
    const strip = ctx.createImageData(192, 12)
    for (let i = 0; i < strip.data.length; i++) strip.data[i] = (i * 131 + (i >> 3) * 71) & 255
    ctx.putImageData(strip, 0, 0)
    result.alpha = png()
    return result
  })
  const png = base64 => ({ buffer: Buffer.from(base64, 'base64'), mimeType: 'image/png', name: 'input.png' })
  return {
    photo: { buffer: photo, mimeType: 'image/jpeg', name: 'photo.jpg' },
    webp: { buffer: read('/tools/assets/fish.webp'), mimeType: 'image/webp', name: 'sample.webp' },
    noise: png(data.noise), tiny: png(data.tiny), alpha: png(data.alpha), sizes: data.sizes,
    tie: data.tie && png(data.tie.png), tieParams: data.tie && [data.tie.n, data.tie.seed]
  }
}

// Decode the actual saved bytes with an HTMLImageElement, independently of
// the editor's createImageBitmap and the preview dimensions reported by the UI.
async function inspect(page, file, format) {
  if (format === 'jpeg') {
    assert.equal(file.subarray(0, 3).toString('hex'), 'ffd8ff')
    assert.equal(file.subarray(-2).toString('hex'), 'ffd9')
    assert(!file.includes(Buffer.from('Exif\0\0')) && !file.includes('File source:'))
  } else {
    assert.equal(file.toString('ascii', 0, 4), 'RIFF')
    assert.equal(file.readUInt32LE(4) + 8, file.length)
    assert.equal(file.toString('ascii', 8, 12), 'WEBP')
    assert(!file.includes('EXIF'))
  }
  return page.evaluate(async url => {
    const image = new Image()
    image.src = url
    await image.decode()
    const c = document.createElement('canvas')
    const w = c.width = image.naturalWidth
    const h = c.height = image.naturalHeight
    const ctx = c.getContext('2d')
    ctx.drawImage(image, 0, 0)
    const pixels = [1, 3, 5].map(k =>
      [...ctx.getImageData(Math.floor(k * w / 6), Math.floor(h / 2), 1, 1).data])
    return { w, h, pixels }
  }, 'data:image/' + format + ';base64,' + file.toString('base64'))
}

function checkAlpha(pixels, format) {
  const expected = format === 'jpeg'
    ? [[255, 255, 255, 255], [127, 127, 255, 255], [255, 0, 0, 255]]
    : [[0, 0, 0, 0], [0, 0, 255, 128], [255, 0, 0, 255]]
  for (const [i, rgba] of pixels.entries()) {
    const ref = expected[i]
    assert(Math.abs(rgba[3] - ref[3]) <= 1, 'wrong opacity ' + rgba)
    if (ref[3]) assert(rgba.slice(0, 3).every((v, j) => Math.abs(v - ref[j]) <= 12),
      'wrong color or background ' + rgba)
  }
}

// Only the requested HTML and known static dependencies can be read. No HTTP
// server, external CDN, real endpoint or application modification is needed.
async function openTool(browser, route) {
  const context = await browser.newContext({ acceptDownloads: true, serviceWorkers: 'block', locale: 'en-US' })
  context.setDefaultTimeout(20000)
  const errors = []
  let loaded = false
  await context.route('**/*', async r => {
    const req = r.request()
    const url = new URL(req.url())
    // WebKit routes local object URLs through Playwright too. No HTTP here.
    if (url.protocol === 'blob:' && url.origin === origin && req.method() === 'GET') return r.continue()
    const expectedQuery = ['/tools/assets/fit-size.js', '/tools/assets/photo-kit.js'].includes(url.pathname)
      ? '?v=' + hash(read(url.pathname)).slice(0, 12) : ''
    if (loaded || url.origin !== origin || req.method() !== 'GET' || url.search !== expectedQuery ||
        (url.pathname !== route && !assets.has(url.pathname))) {
      errors.push('unexpected ' + req.method() + ' ' + req.resourceType())
      return r.abort()
    }
    await r.fulfill({ path: path.join(root, url.pathname), headers: headers.get(url.pathname) })
  })
  await context.routeWebSocket(/.*/, socket => {
    errors.push('unexpected WebSocket')
    return socket.close()
  })
  await context.addInitScript(() => {
    window.testActions = []
    window.testViolations = []
    document.addEventListener('littlefish:action', e => window.testActions.push(structuredClone(e.detail)))
    document.addEventListener('securitypolicyviolation', e => window.testViolations.push(e.violatedDirective))
  })
  const page = await context.newPage()
  page.on('pageerror', e => errors.push(e.message))
  const downloads = []
  page.on('download', d => downloads.push(d))
  await page.goto(origin + route)
  await page.evaluate(() => document.fonts.ready.then(() => true))
  await page.locator('#pk-choose').waitFor()
  loaded = true
  return { page, context, errors, downloads }
}

async function checkCase(browser, inputs, spec, row) {
  const { input, format, kb, auto = false, smaller, error, manual } = spec
  const tool = spec.resize ? resizer : manual ? compressor : target
  row.sourceBytes = inputs[input].buffer.length
  const { page, context, errors, downloads } = await openTool(browser, tool)
  const control = key => page.locator('#pk-' + key)
  const ready = () => page.waitForFunction(() =>
    document.querySelector('#pk-error').textContent || !document.querySelector('#pk-save').disabled)
  try {
    const choice = page.waitForEvent('filechooser')
    await control('choose').click()
    await (await choice).setFiles(inputs[input])
    await control('editor').waitFor()
    const original = await control('before').locator('span').innerText()
    const [, width, height] = original.match(/^(\d+) × (\d+)/).map(Number)
    const [w, h] = { tiny: [8, 8], noise: [640, 360], photo: [512, 600], alpha: [192, 96],
      webp: [2003, 785], tie: [inputs.tieParams?.[0], inputs.tieParams?.[0]] }[input]
    assert.deepEqual([width, height], [w, h])
    const offered = await control('format').locator('option').evaluateAll(opts => opts.map(o => o.value))
    assert.equal(offered.includes('webp'), !!inputs.sizes.webp)
    assert.equal(offered.includes('png'), !!manual)
    if (spec.resize) assert.equal(await control('cap').count(), 0)
    else {
      assert(await control('cap').isChecked(), 'original file limit must default on')
      if (spec.allowGrowth) await control('cap').uncheck()
    }
    await control('format').selectOption(format)
    if (spec.highSlider) {
      await control('quality').press('End')
      assert.equal(await control('quality').inputValue(), '100')
    }
    if (!manual) {
      await control('auto').setChecked(auto)
      if (error && !spec.blockGrowth) {
        // A previous valid output must not survive invalidation.
        await ready()
        assert(await control('save').isEnabled())
      }
      if (spec.preset) await page.locator('[data-kb="' + kb + '"]').click()
      else await control('kb').fill(String(kb))
      assert.equal(await control('kb').inputValue(), String(kb))
    }
    await ready()
    const msg = await control('error').textContent()
    if (error) {
      assert.match(msg, error)
      assert(await control('save').isDisabled() && await control('after').isDisabled())
      assert.equal(await control('after').locator('span').textContent(), '—')
      assert.equal(await control('info').textContent(), '')
      row.rejected = msg
    } else {
      assert.equal(msg, '')
      assert(await control('save').isEnabled())
      const info = await control('info').innerText()
      if (!manual) {
        assert(info.startsWith('Under ' + kb + ' KB · '), info)
        row.q = Number(info.match(/(\d+)% quality/)[1])
        assert(row.q >= 0 && row.q <= 96)
        if (spec.low) assert(row.q >= 7 && row.q < 42, info)
        if (spec.high) assert(row.q >= 42, info)
        if (spec.zero) assert.equal(row.q, 0)
      }
      await control('before').click()
      assert.equal(await control('image').getAttribute('alt'), 'Original image')
      await control('after').click()
      const preview = await control('image').evaluate(async img => {
        await img.decode()
        return [img.naturalWidth, img.naturalHeight]
      })
      const [download] = await Promise.all([page.waitForEvent('download'), control('save').click()])
      const name = inputs[input].name.replace(/\.[^.]+$/, '') + (spec.resize ? '-resized.' : '-compressed.') + (format === 'jpeg' ? 'jpg' : 'webp')
      assert.equal(download.suggestedFilename(), name)
      assert.equal(await download.failure(), null)
      const file = fs.readFileSync(await download.path())
      row.bytes = file.length
      assert(row.bytes > 0)
      if (!spec.allowGrowth && !spec.resize) assert(row.bytes <= row.sourceBytes, 'compression enlarged the file')
      if (spec.expectGrowth) {
        assert(row.bytes > row.sourceBytes)
        assert.match(info, /larger than the original/i)
      }
      if (spec.highSlider) {
        assert.match(info, /[0-9]+% quality/)
        assert.equal(await control('quality').inputValue(), '100')
      }
      if (!manual) assert(file.length < kb * 1000, 'exceeded strict decimal KB cap')
      const decoded = await inspect(page, file, format)
      const { w: x, h: y } = decoded
      row.pixels = [x, y]
      assert.deepEqual(preview, [x, y])
      if (smaller) {
        assert(x > 0 && y > 0 && x < w && y < h)
        assert(Math.abs(x * h - y * w) < Math.max(w, h), 'aspect ratio changed')
      } else assert.deepEqual([x, y], [w, h])
      if (!manual) assert.equal(await control('after').locator('span').textContent(),
        x + ' × ' + y + ' · ' + file.length.toLocaleString('en-US') + ' bytes')
      if (input === 'alpha') {
        checkAlpha(decoded.pixels, format)
        row.rgba = decoded.pixels
      }
      if (input === 'photo') assert(new Set(decoded.pixels.map(p => p.join(','))).size > 1, 'flat image')
      await download.delete()
    }
    if (spec.expectGrowth && !spec.resize) {
      await control('cap').check()
      await ready()
      assert.match(await control('error').textContent(), /larger than the original/)
      assert(await control('save').isDisabled() && await control('after').isDisabled())
    }
    await control('remove').click()
    await control('drop').waitFor()
    assert.equal(await control('image').getAttribute('src'), null)
    assert.equal(await control('file').inputValue(), '')
    const state = await page.evaluate(() => ({
      actions: window.testActions, violations: window.testViolations,
      keys: [...Object.keys(localStorage), ...Object.keys(sessionStorage)], cookies: document.cookie,
      url: location.href
    }))
    const actions = error ? ['editor_used'] : ['editor_used', 'download_requested']
    assert.deepEqual(state.actions, actions.map(action => ({
      action, tool: spec.resize ? 'resize' : manual ? 'compress' : 'target', language: 'en'
    })))
    assert.deepEqual(state.keys, [])
    assert.equal(state.cookies, '')
    assert.equal(state.url, origin + tool)
    assert.deepEqual(state.violations, [])
    assert.equal(downloads.length, error ? 0 : 1)
  } finally {
    await context.close()
    assert.deepEqual(errors, [])
  }
}

// An exact limit in bytes is not always expressible in whole KB. In addition
// to the UI tests, pass native Canvas blobs to the real fitImage at two ties.
async function byteEdges(browser, inputs, row) {
  const { page, context, errors } = await openTool(browser, target)
  try {
    const result = await page.evaluate(async base64 => {
      const image = new Image()
      image.src = 'data:image/png;base64,' + base64
      await image.decode()
      const c = document.createElement('canvas')
      c.width = image.naturalWidth
      c.height = image.naturalHeight
      c.getContext('2d').drawImage(image, 0, 0)
      const encode = (w, h, q) => new Promise(resolve => c.toBlob(resolve, 'image/jpeg', q / 100))
      const fit = cap => window.fitImage(c.width, c.height, cap, false, encode)
      const floor = (await encode(c.width, c.height, 0)).size
      const pivot = (await encode(c.width, c.height, 42)).size
      let message = ''
      try { await fit(floor) } catch (e) { message = e.message }
      const lower = await fit(pivot)
      const plusOne = await fit(floor + 1)
      return { floor, pivot, message, lower: lower.blob.size, quality: lower.quality, plusOne: plusOne.blob.size }
    }, inputs.noise.buffer.toString('base64'))
    Object.assign(row, result)
    assert.match(result.message, /Cannot fit/)
    assert(result.lower < result.pivot && result.quality < 42)
    assert(result.plusOne <= result.floor)
    assert.deepEqual(errors, [])
  } finally { await context.close() }
}

async function suite(engine, run) {
  assert(['chromium', 'firefox', 'webkit'].includes(engine))
  const executablePath = process.env[engine.toUpperCase() + '_EXECUTABLE_PATH']
  const browser = await pw[engine].launch({ executablePath })
  try {
    run.version = browser.version()
    const blank = await browser.newPage()
    const inputs = await fixtures(blank)
    await blank.close()
    run.native = inputs.sizes
    run.tie = inputs.tieParams
    console.log(engine, run.version, run.native)
    const cases = []
    for (const format of ['jpeg', 'webp']) {
      const sizes = inputs.sizes[format]
      if (!sizes && format === 'webp') {
        run.skips.push('WebP export unavailable. JPEG cases check that WebP is hidden.')
        continue
      }
      const lowKB = Math.floor(sizes[7] / 1000) + 1
      assert(sizes[0] > 1000 && sizes[7] < lowKB * 1000 && sizes[42] >= lowKB * 1000,
        'Fixture no longer separates native quality levels')
      cases.push(
        { id: 'photo', format, input: 'photo', preset: true, kb: format === 'jpeg' ? 100 : 50, high: true },
        { id: 'loose-limit', format, input: 'photo', kb: 500, auto: true, high: true },
        { id: 'manual-max', format, input: 'photo', manual: true, highSlider: true },
        { id: 'photo-low', format, input: 'photo', kb: 12, low: true, auto: true },
        { id: 'photo-shrink', format, input: 'photo', kb: 2, smaller: true, auto: true },
        { id: 'low-fixed', format, input: 'noise', kb: lowKB, low: true },
        { id: 'low-auto', format, input: 'noise', kb: lowKB, low: true, auto: true },
        { id: 'impossible', format, input: 'noise', kb: 1, error: /Cannot fit/ },
        { id: 'shrink', format, input: 'noise', kb: 1, auto: true, smaller: true },
        { id: 'alpha', format, input: 'alpha', kb: 50 },
        { id: 'manual', format, input: 'photo', manual: true }
      )
      if (format === 'webp') {
        const kb = Math.floor(sizes[0] / 1000) + 1
        if (sizes[1] >= kb * 1000) cases.push({ id: 'zero', format, input: 'noise', kb, zero: true })
        else run.skips.push('No whole KB limit separates WebP quality 0 and 1.')
      }
    }
    cases.push({ id: 'webp-input', input: 'webp', format: 'jpeg', kb: 200, preset: true })
    cases.push(
      { id: 'same-webp', input: 'webp', format: inputs.sizes.webp ? 'webp' : 'jpeg', kb: 500 },
      { id: 'tiny-blocked', input: 'tiny', format: 'jpeg', kb: 100, auto: true,
        error: /larger than the original/, blockGrowth: true },
      { id: 'tiny-opt-in', input: 'tiny', format: 'jpeg', kb: 100, allowGrowth: true, expectGrowth: true },
      { id: 'strict-opt-out', input: 'photo', format: 'jpeg', kb: 12, allowGrowth: true, low: true },
      { id: 'png-blocked', input: 'photo', format: 'png', manual: true, error: /larger than the original/ },
      { id: 'resizer', input: 'tiny', format: 'jpeg', manual: true, resize: true, expectGrowth: true }
    )
    if (inputs.tie) cases.push({ id: 'exact-1000', input: 'tie', format: 'jpeg', kb: 1, error: /Cannot fit/ })
    else run.skips.push('No native 1000-byte JPEG tie. Byte-level ties still required.')
    for (const kb of [0, 1.5, 20001, ''])
      cases.push({ id: 'invalid-' + (kb || (kb === 0 ? '0' : 'empty')), input: 'photo',
        format: 'jpeg', kb, error: /whole number/ })
    cases.push({ id: 'byte-edges', format: 'jpeg', input: 'noise' })
    for (const spec of cases) {
      const row = { id: spec.id, input: spec.input, format: spec.format, kb: spec.kb,
        auto: spec.kb === undefined ? undefined : !!spec.auto }
      run.cases.push(row)
      try {
        if (spec.id === 'byte-edges') await byteEdges(browser, inputs, row)
        else await checkCase(browser, inputs, spec, row)
        row.ok = true
        console.log('PASS', engine, row.id, row.format, row.bytes ?? '—', row.pixels || '', row.q ?? '')
      } catch (err) {
        row.ok = false
        row.error = err.message.slice(0, 800)
        process.exitCode = 1
        console.error('FAIL', engine, row.id, row.format, err.stack)
        if (process.env.FAIL_FAST === '1') break
      }
    }
  } finally { await browser.close() }
}

async function main() {
  for (const engine of engines) {
    const run = { engine, cases: [], skips: [] }
    report.runs.push(run)
    try { await suite(engine, run) } catch (err) {
      process.exitCode = 1
      run.error = err.message.slice(0, 800)
      console.error(engine, err.stack)
    }
    for (const reason of run.skips) console.warn('SKIP', engine, reason)
    console.log(engine, run.cases.filter(row => row.ok).length, '/', run.cases.length, 'passed')
    if (process.env.REPORT) fs.writeFileSync(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  }
}
main().catch(err => { console.error(err); process.exitCode = 1 })
