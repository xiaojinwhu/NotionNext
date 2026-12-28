// Static pages live outside the Next.js router and keep their .html suffix.
const pages = [
  'index',
  'chatgpt-to-word',
  'markdown-to-excel',
  'chatgpt-to-image',
  'llm-vram-calculator',
  'llm-api-cost-calculator',
  'jsonl-viewer'
]

const englishExtras = [
  'compress-image-to-kb', 'chatgpt-to-powerpoint',
  'image-compressor', 'image-resizer', 'word-counter', 'markdown-to-text',
  'json-to-csv', 'csv-to-json', 'chatgpt-to-word-formatting',
  'markdown-table-to-excel', 'kv-cache-memory'
]

const isChinese = lang => /^zh(?:$|[-_])/i.test(lang)
const hrefFor = (page, lang) =>
  `/tools/${isChinese(lang) ? 'zh/' : ''}${page}.html`

export function toolSitemapFields(baseUrl) {
  if (!baseUrl) return []
  const host = baseUrl.replace(/\/+$/, '')
  return ['en', 'zh'].flatMap(lang =>
    (lang === 'en' ? pages.concat(englishExtras) : pages).map(page => ({
      loc: host + hrefFor(page, lang),
      changefreq: 'monthly'
    }))
  )
}

export function withToolsMenu(items, lang) {
  const links = Array.isArray(items) ? items : []
  const hasTools = link =>
    link?.show !== false &&
    (/^(?:https?:\/\/(?:www\.)?xiaoiluo\.com)?\/tools(?:\/zh)?(?:\/index\.html|\/)?(?:[?#].*)?$/i.test(
      link?.href
    ) ||
      (Array.isArray(link?.subMenus) && link.subMenus.some(hasTools)))

  if (links.some(hasTools)) return links
  return links.concat({
    id: 'littlefish-tools',
    icon: 'fas fa-tools',
    name: isChinese(lang) ? '小鱼工具箱' : 'LittleFish Tools',
    href: hrefFor('index', lang),
    show: true
  })
}

const suggestions = [
  {
    slugs: ['understanding-rope', 'mha', 'vllm-docker-server', 'docker-vllm-gpu', 'vllm-gpu-ray-multigpu'],
    page: 'llm-vram-calculator',
    en: 'Estimate how context length affects GPU memory',
    zh: '算一算上下文长度会占用多少显存'
  },
  {
    slugs: ['citation-langchain-post-processing', 'long-summarize', 'prompt-1', 'prompt-2'],
    page: 'llm-api-cost-calculator',
    en: 'Estimate your monthly API bill from token usage',
    zh: '根据每次对话的 Token 用量估算每月 API 费用'
  },
  {
    slugs: ['summary-evaluate', 'best-practices-syncing-data-sources-vector-stores-langchain'],
    page: 'jsonl-viewer',
    en: 'Check your JSONL records and locate invalid lines',
    zh: '在浏览器里检查 JSONL 数据，定位出错行'
  }
]

export function relatedTool(post, lang) {
  if (post?.type !== 'Post' || !post.slug) return null
  const slug = String(post.slug)
    .split(/[?#]/)[0]
    .replace(/\/+$/, '')
    .split('/')
    .pop()
    .replace(/\.html$/i, '')
  const match = suggestions.find(s => s.slugs.includes(slug))
  if (!match) return null
  return {
    href: hrefFor(match.page, lang),
    title: isChinese(lang) ? match.zh : match.en
  }
}

// The blog's first page moved, but /page/2 and later pages did not.
// Use the final URL in Next links as client-side routing can skip redirects.
export function listPagePath(router, page) {
  const prefix = router.asPath
    .split(/[?#]/)[0]
    .replace(/\.html$/, '')
    .replace(/\/$/, '')
    .replace(/\/page\/[1-9]\d*$/, '')
  const blog = prefix === '/blog' || (!prefix && router.locale === router.defaultLocale)
  if (page <= 1) return blog ? '/blog' : prefix || '/'
  return (blog ? '' : prefix) + '/page/' + page
}
