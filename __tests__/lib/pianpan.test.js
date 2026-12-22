import { readFileSync, existsSync } from 'node:fs'
import { pianPanSitemapFields } from '@/lib/sitemap-utils'
import handler from '@/pages/api/pianpan'

const site = 'https://www.xiaoiluo.com'
const app = { trackId: 6848228675, bundleId: 'app.pianpan.PianPan' }

describe('PianPan landing pages', () => {
  it('exposes both languages on the canonical domain only', () => {
    expect(
      pianPanSitemapFields('https://xiaoiluo.com/').map(x => x.loc)
    ).toEqual([site + '/pianpan', site + '/pianpan/zh'])
    expect(pianPanSitemapFields('https://example.com')).toEqual([])
  })

  it.each(['en', 'zh'])('has a complete %s page and device gallery', lang => {
    const html = readFileSync('public/pianpan/' + lang + '.html', 'utf8')
    const doc = new DOMParser().parseFromString(html, 'text/html')
    const canonical = site + '/pianpan' + (lang === 'zh' ? '/zh' : '')
    expect(doc.querySelector('[rel=canonical]').href).toBe(canonical)
    expect(doc.querySelectorAll('[rel=alternate]')).toHaveLength(3)
    expect(doc.querySelectorAll('h1')).toHaveLength(1)
    expect(doc.querySelectorAll('.card .body')).toHaveLength(4)
    const downloadUrl = `https://apps.apple.com/app/id${app.trackId}`
    const primary = doc.querySelector('#primary')
    expect(primary.href).toBe(downloadUrl)
    expect(primary.getAttribute('referrerpolicy')).toBe('no-referrer')
    expect(doc.querySelector('#status.live').textContent).toContain(
      lang === 'zh' ? '上架' : 'Available on the App Store'
    )
    const metadata = JSON.parse(
      doc.querySelector('script[type="application/ld+json"]').textContent
    )
    expect(metadata).toMatchObject({ url: canonical, downloadUrl })
    for (const link of doc.querySelectorAll('a[href^="#"]')) {
      expect(doc.querySelector(link.hash)).toBeTruthy()
    }
    for (const {
      dataset: { device }
    } of doc.querySelectorAll('[data-device]')) {
      for (const {
        dataset: { view }
      } of doc.querySelectorAll('[data-view]')) {
        expect(
          existsSync(
            'public/pianpan/' + [lang, device, view].join('-') + '.webp'
          )
        ).toBe(true)
      }
    }
  })
})

describe('App Store availability', () => {
  const originalFetch = global.fetch
  const originalSignal = global.AbortSignal
  beforeEach(() => {
    global.fetch = jest.fn()
    global.AbortSignal = class extends originalSignal {
      static timeout() {
        return new AbortController().signal
      }
    }
  })
  afterEach(() => {
    global.fetch = originalFetch
    global.AbortSignal = originalSignal
  })

  it.each([
    [[], false],
    [[{ ...app, trackId: 1 }], false],
    [[{ ...app, bundleId: 'different' }], false],
    [[app], true],
    [null, null]
  ])(
    'checks both identifiers and handles lookup failures (%j)',
    async (results, available) => {
      if (results)
        global.fetch.mockResolvedValue({ ok: true, json: () => ({ results }) })
      else global.fetch.mockRejectedValue(new Error('offline'))
      const res = {
        setHeader: jest.fn(),
        status: jest.fn().mockReturnThis(),
        json: jest.fn()
      }
      await handler({ method: 'GET', query: { id: 'other' } }, res)
      expect(global.fetch.mock.calls[0][0]).toBe(
        'https://itunes.apple.com/lookup?id=6848228675&country=us'
      )
      expect(res.json).toHaveBeenCalledWith({ available })
      expect(res.setHeader).toHaveBeenCalledWith(
        'Cache-Control',
        expect.stringContaining('s-maxage=')
      )
    }
  )
})
