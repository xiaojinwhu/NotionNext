// Run with Node 22+ from the repository root. Only English outputs and the
// shared sitemap are generated here. The original Chinese pages stay intact.
const fs = require('node:fs')
const path = require('node:path')
const { createHash } = require('node:crypto')
const {
  icons, tools, guides, assets, directory, renderDirectory, header, footer, bookmark,
  homeTitle, homeDescription
} = require('../lib/fish-catalog.js')
const { guideConfig, guideMarkup, policy, homeConfig } = require('./littlefish-privacy.cjs')
const copy = require('./littlefish-copy.cjs')
const articles = require('./littlefish-guides.cjs')
const notes = require('./littlefish-notes.cjs')
const host = 'https://www.xiaoiluo.com'
const workflows = {
  word: ['marked', 'zip', 'word', 'convert'],
  excel: ['marked', 'zip', 'excel', 'convert'],
  image: ['marked', 'share', 'convert'],
  plain: ['marked', 'text-kit'], count: ['text-kit'],
  slides: ['marked', 'zip', 'slides', 'convert'],
  target: ['fit-size', 'photo-kit'], compress: ['fit-size', 'photo-kit'], resize: ['photo-kit'],
  csv: ['data-kit'], records: ['data-kit'],
  vram: ['dev'], cost: ['dev'], json: ['dev']
}
const urls = []
const escape = str => str.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
const width = 'width=device-width,initial-scale=1'
const css = name => `<link rel="stylesheet" href="${assets}${name}.css">`
// Keep cached editors and encoders in sync across deployments.
const script = name => {
  const src = assets + name + '.js'
  const version = ['fit-size', 'photo-kit', 'text-kit'].includes(name)
    ? '?v=' + createHash('sha256').update(fs.readFileSync(path.join('public', src))).digest('hex').slice(0, 12)
    : ''
  return `<script defer src="${src}${version}"></script>`
}
const tool = id => tools.find(t => t.id === id)

function suggestions (ids, slug) {
  const guide = guides.find(g => g.slug === slug)
  return `<aside class="suggest"><h2>Related tools</h2>
    ${ids.map(tool).map(t => `<a href="${t.href}"><img src="${t.icon}" width="32" height="32" alt="">${t.name}</a>`).join('')}
    ${guide ? `<a href="${guide.href}">${icons.BookOpen}${guide.title}</a>` : ''}</aside>`
}

function page ({ href, name, title, description, content, id, schema, preview = false }) {
  const url = host + href
  const zh = href.replace('/tools/', '/tools/zh/')
  const bilingual = !preview && fs.existsSync(path.join('public', zh))
  if (!preview) urls.push(url)
  if (bilingual) urls.push(host + zh)
  const listing = id === 'home'
  const js = workflows[id] || []
  const kit = js.find(file => file.endsWith('-kit'))
  const metadata = { '@context': 'https://schema.org', name, url, description, inLanguage: 'en', ...schema }
  const ad = guideConfig(id, href)
  const inline = listing
    ? `import {mountDirectory} from '${assets}directory.js';mountDirectory(document.querySelector('.lf-site'))`
    : "try{if(localStorage.getItem('lf-dark')==='1')document.documentElement.classList.add('dark')}catch{}"
  const protection = preview || ad ? '' : policy(id, inline)
  const body = ad ? content.replace('</article>', guideMarkup(ad) + '</article>') : content
  if (ad && (body === content || /<(?:input|textarea|iframe)\b|contenteditable/i.test(body))) throw Error('Expected a read-only guide')
  const html = `<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="${width}">
<meta name="referrer" content="no-referrer">
${protection}
<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}">
<link rel="canonical" href="${url}">
${bilingual ? `<link rel="alternate" hreflang="en" href="${url}">
<link rel="alternate" hreflang="zh-CN" href="${host + zh}">` : ''}
<meta property="og:title" content="${escape(title)}">
<meta property="og:description" content="${escape(description)}">
<meta property="og:url" content="${url}">
<meta property="og:type" content="${id === 'guide' ? 'article' : 'website'}">
<meta property="og:image" content="${host + assets}fish.webp">
<link rel="icon" type="image/svg+xml" href="${assets}fish.svg">
${listing ? '<style>body{margin:0}</style>' : css('site')}${css('directory')}${listing ? '' : css('reading')}${kit ? css(kit) : ''}
<script type="application/ld+json">${JSON.stringify(metadata).replaceAll('<', '\\u003c')}</script>
${listing ? `<script type="module">${inline}</script>` : `<script>${inline}</script>
${script('common')}${js.map(script).join('')}`}
${ad ? css('guide-ad') + script('guide-ad') + '\n' : ''}</head><body data-tool="${id}">
${listing ? `<div class="lf-site">${content}</div>` : header(id, bilingual ? zh : undefined) + body + footer(Boolean(ad))}
</body></html>\n`
  if (preview) return html
  fs.writeFileSync(path.join('public', href), html.replace(/[ \t]+$/gm, ''))
}

function build () {
  // Validate before the first write so bad settings leave all checked-in pages intact.
  homeConfig()
  for (const item of guides) guideConfig('guide', item.href)
  page({
    href: directory, id: 'home', name: 'LittleFish Tools',
    title: 'All Free Browser Tools – Converters & Calculators | LittleFish',
    description: `Search ${tools.length} tools by file type or task. Convert Markdown to Word, export Excel tables, resize images, check JSONL and estimate LLM costs in your browser.`,
    content: renderDirectory(false),
    schema: { '@type': 'CollectionPage', mainEntity: {
      '@type': 'ItemList', itemListElement: tools.map((t, i) => ({
        '@type': 'ListItem', position: i + 1, name: t.name, url: host + t.href
      }))
    } }
  })
  for (const t of tools) {
    const [title, instructions, example, limits, related, guide] = copy[t.id]
    const note = notes[t.id]
    page({
      href: t.href, id: t.id, name: t.name, title: title + ' | LittleFish', description: note?.description || t.description + ' Free to use in your browser, with no upload or sign-up.',
      schema: { '@type': 'WebApplication', applicationCategory: 'UtilitiesApplication', operatingSystem: 'Any',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' } },
      content: `<main class="wrap"><div class="crumb"><a href="${directory}">All tools</a> / ${t.name}</div>
        <section class="intro"><img class="appicon" src="${t.icon}" width="54" height="54" alt="">
        <div><h1>${t.name}</h1><p>${t.description}</p></div>${bookmark(t)}</section>
        <div id="work"><noscript>Enable JavaScript to use this tool. Files are processed locally.</noscript></div>
        <div class="explain"><section><h2>${escape(note?.heading || 'How to use ' + t.name)}</h2><p>${escape(instructions)}</p>
        <h2>${escape(note?.example || 'Worked example')}</h2><p>${escape(example)}</p>
        <h2>What to check</h2><p>${escape(limits)}</p>${note?.body || ''}</section>
        ${suggestions(related, guide)}</div></main>`
    })
  }
  for (const a of articles) {
    const { href } = guides.find(g => g.slug === a.slug)
    page({
      href, id: 'guide', name: a.title, title: a.title + ' | LittleFish', description: a.summary,
      schema: { '@type': 'TechArticle', headline: a.title, image: host + assets + 'fish.webp' },
      content: `<main class="wrap"><article class="reading">
      <div class="crumb"><a href="${directory}#guides">Guides</a> / ${tool(a.tools[0]).name}</div>
      <h1>${a.title}</h1>${a.body}${suggestions(a.tools)}</article></main>`
    })
  }
  const xml = urls.map(url => `  <url><loc>${url}</loc></url>`).join('\n')
  fs.writeFileSync('public/tools/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${xml}\n</urlset>\n`)
  console.log('Generated English workspaces and guides, sitemap entries:', urls.length)
}

if (require.main === module) build()
exports.renderPreview = () => page({href: '/', name: 'LittleFish', id: 'home', preview: true,
  title: homeTitle, description: homeDescription, content: renderDirectory(true), schema: { '@type': 'WebSite' } })
