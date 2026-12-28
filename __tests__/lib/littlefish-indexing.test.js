import {
  buildSitemapLoc,
  normalizeSiteUrl,
  sitemapPostDate
} from '@/lib/sitemap-utils'
import { buildRobotsTxt } from '@/lib/utils/robots.txt'
import { toolSitemapFields } from '@/lib/littlefish'

const canonical = 'https://www.xiaoiluo.com'
const bare = 'https://xiaoiluo.com'

describe('LittleFish indexing', () => {
  it('shares one canonical hostname across SEO, posts and bilingual tools', () => {
    expect(normalizeSiteUrl(bare + '/')).toBe(canonical)
    expect(normalizeSiteUrl(canonical + '/')).toBe(canonical)
    expect(normalizeSiteUrl('https://example.org')).toBe('https://example.org')
    for (const slug of ['article/post', bare + '/article/post', '//xiaoiluo.com/article/post']) {
      expect(buildSitemapLoc({ baseUrl: bare, slug })).toBe(canonical + '/article/post')
    }
    expect(buildSitemapLoc({ baseUrl: bare, slug: bare + '.example/post' })).toBeNull()
    const fields = toolSitemapFields(normalizeSiteUrl(bare))
    expect(new Set(fields.map(row => row.loc)).size).toBe(25)
    for (const slug of ['compress-image-to-kb', 'chatgpt-to-powerpoint']) {
      expect(fields.map(row => row.loc)).toContain(canonical + '/tools/' + slug + '.html')
    }
    expect(fields.filter(row => row.loc.includes('/tools/zh/'))).toHaveLength(7)
    for (const page of ['index', 'chatgpt-to-word', 'markdown-to-excel', 'chatgpt-to-image', 'llm-vram-calculator', 'llm-api-cost-calculator', 'jsonl-viewer']) {
      for (const lang of ['', 'zh/']) {
        expect(fields.map(f => f.loc)).toContain(canonical + '/tools/' + lang + page + '.html')
      }
    }
    expect(fields.every(row => row.loc.startsWith(canonical + '/tools/'))).toBe(true)
  })

  it('advertises the two canonical sitemap URLs without restricting crawling', () => {
    expect(buildRobotsTxt(bare + '/')).toBe(
      'User-agent: *\nAllow: /\n\n' +
        'Sitemap: https://www.xiaoiluo.com/sitemap.xml\n' +
        'Sitemap: https://www.xiaoiluo.com/tools/sitemap.xml\n'
    )
    expect(buildRobotsTxt()).not.toContain('undefined')
    expect(buildRobotsTxt('https://example.org')).not.toContain('xiaoiluo')
  })

  it('uses a real update date or publication date, never a build date', () => {
    const page = { publishDay: '2025-10-12', lastEditedDay: '2026-02-03' }
    expect(sitemapPostDate(page)).toBe('2026-02-03')
    expect(sitemapPostDate({ publishDay: page.publishDay })).toBe('2025-10-12')
    expect(sitemapPostDate({ publishDay: 'unknown' })).toBeUndefined()
    expect(sitemapPostDate({})).toBeUndefined()
  })
})
