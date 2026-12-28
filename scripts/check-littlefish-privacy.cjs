const assert = require('node:assert/strict')
const fs = require('node:fs')
const { createHash } = require('node:crypto')
const { toolHeaders } = require('./littlefish-privacy.cjs')
const { tools, directory, guides } = require('../lib/fish-catalog.js')
const routes = toolHeaders()
const map = new Map(routes.map(row => [row.source, Object.fromEntries(row.headers.map(({ key, value }) => [key, value]))]))
assert.equal(map.size, 2 + tools.length + guides.length)
assert.deepEqual(map.get('/tools'), map.get(directory))
assert.ok(!map.has('/') && !map.has('/blog') && !map.has('/tools/zh/index.html'))
const ads = process.env.LF_GUIDE_ADS === '1'
const protectedPaths = [directory, ...tools.map(t => t.href)]
for (const { href } of guides) {
  const html = fs.readFileSync('public' + href, 'utf8')
  const enabled = ads && ['/tools/chatgpt-to-word-formatting.html', '/tools/markdown-table-to-excel.html', '/tools/kv-cache-memory.html'].includes(href)
  assert.equal(html.includes('src="/tools/assets/guide-ad.js"'), enabled, href)
  assert.equal(html.includes('id="lf-choices"'), enabled, href)
  if (enabled) {
    assert.ok(!html.includes('id="work"') && !html.includes('<textarea'))
    assert.equal((html.match(/class="lf-promotion"/g) || []).length, 1)
    assert.ok(html.indexOf('class="lf-promotion"') > html.indexOf('class="suggest"'))
  } else protectedPaths.push(href)
}
for (const href of protectedPaths) {
  const html = fs.readFileSync('public' + href, 'utf8')
  const headers = map.get(href)
  const csp = headers['Content-Security-Policy']
  assert.equal(headers['Referrer-Policy'], 'no-referrer')
  assert.ok(csp.includes("frame-ancestors 'none'"))
  assert.ok(!/portal\.js|guide-ad\.js|adsbygoogle|googlesyndication|googletagmanager|cookiebot\.com/i.test(html), href)
  const inline = html.match(/<script(?: type="module")?>([^<]+)<\/script>/)
  assert.ok(inline, href)
  const hash = createHash('sha256').update(inline[1]).digest('base64')
  assert.ok(csp.includes("script-src 'self' 'sha256-" + hash + "'"), href)
  assert.ok(csp.includes(/data-tool="(resize|compress|target)"/.test(html) ? "connect-src 'self'" : "connect-src 'none'"), href)
}
console.log('PASS', routes.length, 'static routes including /tools,', protectedPaths.length, 'CSP pages, guide ads', ads ? 'enabled' : 'off')
