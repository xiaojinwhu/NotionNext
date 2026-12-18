const isAbsoluteHttpUrl = value =>
  typeof value === 'string' && /^(https?:)?\/\//i.test(value.trim())

export const normalizeSitemapBaseUrl = link => {
  if (typeof link !== 'string') return ''
  // Match the production redirect for articles, SEO tags and sitemap entries.
  return link.trim().replace(/\/+$/, '').replace(
    /^https?:\/\/(?:www\.)?xiaoiluo\.com(?=[/?#]|$)/i,
    'https://www.xiaoiluo.com'
  )
}

export const pianPanSitemapFields = link => {
  const base = normalizeSitemapBaseUrl(link)
  if (base !== 'https://www.xiaoiluo.com') return []
  return ['/pianpan', '/pianpan/zh'].map(path => ({
    loc: base + path,
    changefreq: 'monthly'
  }))
}

export const normalizeSitemapLocale = locale => {
  if (!locale) return ''
  const value = String(locale).trim()
  if (!value) return ''
  return value.startsWith('/') ? value : `/${value}`
}

export const toSitemapDateString = (
  dateInput,
  fallbackDate = new Date().toISOString().split('T')[0]
) => {
  const date = new Date(dateInput)
  if (Number.isNaN(date.getTime())) {
    return fallbackDate
  }
  return date.toISOString().split('T')[0]
}

export const buildSitemapLoc = ({
  baseUrl,
  locale = '',
  slug
} = {}) => {
  const normalizedBaseUrl = normalizeSitemapBaseUrl(baseUrl)
  if (!normalizedBaseUrl) return null

  const normalizedLocale = normalizeSitemapLocale(locale)

  if (slug === undefined || slug === null || slug === '') {
    return `${normalizedBaseUrl}${normalizedLocale}`
  }

  const rawSlug = String(slug).trim()
  if (!rawSlug || rawSlug === '#') {
    return null
  }

  if (isAbsoluteHttpUrl(rawSlug)) {
    try {
      const absolute = new URL(rawSlug, normalizedBaseUrl)
      const targetUrl = new URL(normalizeSitemapBaseUrl(absolute.href))
      const siteUrl = new URL(normalizedBaseUrl)

      // sitemap 仅收录本站链接，避免外链混入
      if (targetUrl.hostname !== siteUrl.hostname) {
        return null
      }

      return targetUrl.toString().replace(/\/+$/, '')
    } catch (error) {
      return null
    }
  }

  const normalizedSlug = rawSlug.replace(/^\/+/, '')
  if (!normalizedSlug) {
    return `${normalizedBaseUrl}${normalizedLocale}`
  }

  return `${normalizedBaseUrl}${normalizedLocale}/${normalizedSlug}`
}

export const normalizeSiteUrl = normalizeSitemapBaseUrl

export const createSiteUrl = (baseUrl, slug) =>
  buildSitemapLoc({ baseUrl, slug })

// Avoid presenting a crawl or rebuild date as the last edit.
export const sitemapPostDate = post => {
  const candidates = [
    post?.lastEditedTime,
    post?.lastEditedDate,
    post?.lastEditedDay,
    post?.publishDate,
    post?.publishDay
  ]
  for (const date of candidates) {
    if (!date) continue
    const result = toSitemapDateString(date, null)
    if (result) return result
  }
  return undefined
}
