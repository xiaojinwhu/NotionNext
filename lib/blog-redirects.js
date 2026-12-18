// A previous locale configuration left these precise paths orphaned.
// Respect real locale routes if the corresponding Notion locale returns.
const legacyEnglish = [
  'article/best-practices-syncing-data-sources-vector-stores-langchain',
  'article/prompt-2',
  'article/spacy-llm',
  'article/tailscale-derp',
  'article/understanding-rope',
  'article/wsl-setup-1',
  'category',
  'page/2',
  'tag/ChatGPT'
]

/** @param {string[]} locales */
function legacyBlogRedirects(locales) {
  const active = new Set(locales.map(name => name.toLowerCase()))
  const rules = []
  if (!active.has('en')) {
    for (const path of legacyEnglish) {
      rules.push({ source: '/en/' + path, destination: '/' + path, permanent: true, locale: false })
    }
  }
  if (!active.has('zh')) {
    rules.push({ source: '/zh', destination: '/blog', permanent: true, locale: false })
  }
  // Some themes derive their pagination prefix from the current list URL.
  rules.push({ source: '/blog/page/:page(\\d+)', destination: '/page/:page', permanent: true })
  return rules
}

module.exports = { legacyBlogRedirects }
