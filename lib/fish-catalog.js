// This small module contains curated, trusted copy shared by the Next.js home
// and the static English directory. Never interpolate visitor or Notion input.
const icons = require('./fish-icons.json')
const root = '/tools/'
const assets = root + 'assets/'
const directory = root + 'index.html'
const homeTitle = 'Free Online Tools for Documents, Images & Data | LittleFish'
const homeDescription = 'Turn ChatGPT replies into Word files, compress photos, count words and convert spreadsheets with free browser tools. No file uploads or sign-up required.'
const groups = [
  ['all', 'All tools', 'Grid2X2'], ['docs', 'Documents', 'Files'],
  ['photos', 'Images', 'Image'], ['text', 'Text', 'FileText'],
  ['data', 'Data', 'Database'], ['ai', 'AI calculators', 'Calculator']
]
const tools = [
  ['word', 'chatgpt-to-word', 'docs', 'ChatGPT to Word', 'Turn a chat reply into an editable Word document with tables and headings.', 'docx gpt markdown export ai report microsoft'],
  ['compress', 'image-compressor', 'photos', 'Image Compressor', 'Shrink a photo and compare file sizes before you download.', 'reduce jpg jpeg png webp picture smaller kilobytes quality'],
  ['excel', 'markdown-to-excel', 'docs', 'Markdown to Excel', 'Save ChatGPT or Markdown tables as separate sheets in one Excel workbook.', 'xlsx chatgpt spreadsheet tsv gpt ai'],
  ['target', 'compress-image-to-kb', 'photos', 'Compress Image to KB', 'Fit a photo under 100 KB, 200 KB or a custom file size limit.', 'reduce file size jpg jpeg png webp 50kb 100kb 200kb 500kb upload smaller'],
  ['slides', 'chatgpt-to-powerpoint', 'docs', 'ChatGPT to PowerPoint', 'Turn a Markdown outline into editable PowerPoint slides with titles and bullet points.', 'ppt pptx gpt ai presentation deck outline claude gemini export microsoft'],
  ['count', 'word-counter', 'text', 'Word Counter', 'Count words, characters and sentences, and estimate reading time.', 'wordcount length spaces paragraph essay read speed wpm'],
  ['resize', 'image-resizer', 'photos', 'Image Resizer', 'Set exact pixel dimensions or scale a photo to fit without stretching.', 'resize jpg jpeg png webp picture scale pixels width height'],
  ['csv', 'json-to-csv', 'data', 'JSON to CSV', 'Flatten nested records into rows and columns for a spreadsheet.', 'array object delimiter export excel table tsv'],
  ['plain', 'markdown-to-text', 'text', 'Markdown to Plain Text', 'Remove Markdown formatting and keep just the text you need.', 'strip links chatgpt clean copy paste md txt'],
  ['image', 'chatgpt-to-image', 'photos', 'ChatGPT to Image', 'Make a shareable PNG from a chat, code snippet or Markdown note.', 'card screenshot social poster export gpt ai'],
  ['records', 'csv-to-json', 'data', 'CSV to JSON', 'Convert a CSV or TSV file to JSON while keeping leading zeros.', 'spreadsheet excel array table delimiter'],
  ['vram', 'llm-vram-calculator', 'ai', 'LLM VRAM Calculator', 'Estimate GPU memory for model weights, KV cache and longer contexts.', 'inference llama vllm gpu quantization token attention mha'],
  ['cost', 'llm-api-cost-calculator', 'ai', 'LLM API Cost Calculator', 'Calculate your monthly API bill from token usage and cache rates.', 'price pricing budget ai openai gpt spend costs'],
  ['json', 'jsonl-viewer', 'data', 'JSONL Viewer', 'Find broken lines in a JSONL file and export the valid records.', 'ndjson validator viewer dataset ai filter newline formatted']
].map(([id, slug, group, name, description, keywords]) => ({
  id, slug, name, description, group, keywords, href: root + slug + '.html',
  icon: assets + id + '.svg'
}))
const guides = [
  ['chatgpt-to-word-formatting', 'How to keep formatting when copying ChatGPT into Word', 'Documents', 'word'],
  ['markdown-table-to-excel', 'How to move a Markdown table into Excel without losing IDs', 'Spreadsheets', 'excel'],
  ['kv-cache-memory', 'How much GPU memory does the KV cache use?', 'AI inference', 'vram']
].map(([slug, title, topic, id]) => ({ slug, title, topic, id, href: root + slug + '.html' }))

const articles = [
  ['mha', 'Multi-head attention explained'],
  ['citation-langchain-post-processing', 'Adding citations to RAG answers with LangChain'],
  ['understanding-rope', 'How rotary position embeddings work'],
  ['ssh-tunnel', 'A practical guide to SSH tunnels']
]

function header (mode = 'tool', chinese = '/tools/zh/index.html') {
  const listing = mode === 'home' || mode === 'catalog'
  return `<header class="lf-header"><div class="lf-width lf-bar">
    <a class="lf-logo" href="/" aria-label="LittleFish home"><img src="${assets}fish.svg" alt="" width="42" height="36">LittleFish</a>
    <nav aria-label="Main"><a id="allnav" class="${mode === 'guide' ? '' : 'current'}" href="${directory}">Tools</a>
    <a class="${mode === 'guide' ? 'current' : ''}" href="${listing ? '#guides' : directory + '#guides'}">Guides</a>
    <a href="/blog">Blog</a></nav>
    <div class="lf-utility">
      <a id="savednav" href="${listing ? '#saved' : directory + '#saved'}" aria-label="Saved tools">${icons.Bookmark}<span>Saved</span></a>
      <a href="${chinese}" id="lang" lang="zh-CN" aria-label="中文工具箱">${icons.Globe}<span>中文</span></a>
      <button id="mode" type="button" aria-label="Toggle color theme">${icons.Moon}${icons.Sun}</button>
    </div></div></header>`
}

/** @param {{id: string, name: string}} it */
function bookmark (it) {
  return `<button type="button" class="save icon" data-save="${it.id}" aria-pressed="false" aria-label="Save ${it.name}">${icons.Bookmark}</button>`
}

function footer (guideAds = false) {
  return `<footer class="lf-foot"><div class="lf-width">
  <a href="/" class="lf-logo"><img src="${assets}fish.svg" width="32" height="28" alt="">LittleFish</a>
  <a href="/archive">Blog archive</a><a href="/pianpan">PianPan</a><a href="/about">About</a>
  <button type="button" id="privacy">${icons.ShieldCheck}Privacy</button>${guideAds ? '<button type="button" id="lf-choices" hidden>Cookie settings</button>' : ''}</div></footer>
  <dialog aria-labelledby="lf-privacy"><form method="dialog"><button aria-label="Close">${icons.X}</button></form>
  <h2 id="lf-privacy">Your files stay on your device</h2>
  <p>The tools process text and files in your browser. They do not send your inputs to a conversion service. Saved tools and your theme preference use local storage. Clear site data to remove them.</p>
  <p>The site and its hosting providers receive page requests, including your IP address and the requested URL. Cloudflare may collect page performance data. Keep private data out of URLs. ${guideAds ? 'This page uses Cookiebot to manage your choices. With permission, Google and other ad partners may read or set cookies and use your IP address, device details, this page and past visits here and on other sites to personalize and measure ads. You can refuse or withdraw using Cookie settings. See the vendor list there or <a href="https://www.youronlinechoices.com/" rel="noreferrer">manage other vendors</a>. ' : ''}The home page and blog may use advertising and analytics cookies. Read <a href="https://policies.google.com/technologies/partner-sites">how Google uses site data</a> or manage <a href="https://myadcenter.google.com/">your ad preferences</a>.</p></dialog>
  <div role="status" id="toast" hidden></div>`
}

function renderDirectory (home, placement = null) {
  if (placement && (!/^ca-pub-\d{16}$/.test(placement.client) || !/^\d{10}$/.test(placement.slot) ||
      !/^[a-f0-9-]{36}$/i.test(placement.cbid))) throw Error('Invalid homepage placement')
  const hero = home ? `<h1>Free online tools<br><em>for everyday tasks.</em></h1>
    <p>Convert documents, edit images and clean up data. <br>Everything runs in your browser.</p>` :
    `<h1>All online tools</h1><p>Browse by task or search by file type, from DOCX to WebP.</p>`
  return `${header(home ? 'home' : 'catalog')}
    <main>
    <section class="lf-hero${home ? '' : ' lf-compact'}"><div class="lf-width">
      <div class="lf-copy">${hero}
        <form role="search" class="lf-search">${icons.Search}<input id="search" type="search" aria-label="Search tools" placeholder="Search tools or file types…" maxlength="100" autocomplete="off" spellcheck="false"><kbd>/</kbd><button type="button" hidden aria-label="Clear search">${icons.X}</button></form>
      </div>
      ${home ? `<img class="lf-fish" src="${assets}fish.webp" width="2003" height="785" fetchpriority="high" alt="">` : ''}
    </div></section>
    <section class="lf-width lf-tools" aria-label="Tools" id="tools">
      <div class="lf-control"><div class="lf-filters" role="group" aria-label="Filter by category">
        ${groups.map(([id, label, icon]) => `<button type="button" data-filter="${id}" aria-pressed="${id === 'all'}">${icons[icon]}${label}</button>`).join('')}
      </div><span id="lf-results" role="status">${tools.length} tools</span></div>
      <div class="lf-grid">${tools.map(t => `<article class="lf-tool" data-group="${t.group}" data-keys="${t.keywords} ${groups.find(g => g[0] === t.group)[1]}">
        <a href="${t.href}"><img src="${t.icon}" width="50" height="50" alt="">
        <h2>${t.name}</h2><p>${t.description}</p></a>${bookmark(t)}</article>`).join('')}
      </div>
      <div class="lf-none" hidden><h2>No matching tools</h2><p></p><button type="button">Show all tools</button></div>
    </section>
    <aside id="lf-ad" hidden></aside>
    <section class="lf-width lf-guides" id="guides"><h2>Practical guides</h2>
    <div class="lf-grid">${guides.map(g => `<a href="${g.href}"><span>${icons.BookOpen}${g.topic}</span><h3>${g.title}</h3></a>`).join('')}</div></section>
    ${home ? `<section class="lf-width lf-posts"><div><h2>From the blog</h2><a href="/archive">All articles</a></div>
      ${articles.map(([slug, title]) => `<a href="/article/${slug}">${title}<span lang="zh-CN">中文</span></a>`).join('')}</section>` : ''}
    ${home && placement ? `<aside class="lf-promotion lf-home-unit" aria-label="Advertisements" data-client="${placement.client}" data-slot="${placement.slot}" data-cbid="${placement.cbid}"><small hidden>Advertisements</small></aside>` : ''}</main>${footer(Boolean(home && placement))}`
}

module.exports = { icons, homeTitle, homeDescription, tools, guides, assets, directory, header, footer, bookmark, renderDirectory }
