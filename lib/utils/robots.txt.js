import fs from 'fs'
import { normalizeSitemapBaseUrl } from '../sitemap-utils'

export function buildRobotsTxt(link) {
  const base = normalizeSitemapBaseUrl(link)
  const lines = ['User-agent: *', 'Allow: /']
  if (base && /^https?:\/\/\S+$/.test(base)) {
    lines.push('', `Sitemap: ${base}/sitemap.xml`)
    if (base === 'https://www.xiaoiluo.com') {
      lines.push(`Sitemap: ${base}/tools/sitemap.xml`)
    }
  }
  return lines.join('\n') + '\n'
}

export function generateRobotsTxt(props) {
  const content = buildRobotsTxt(props.siteInfo?.link)
  try {
    fs.mkdirSync('./public', { recursive: true })
    fs.writeFileSync('./public/robots.txt', content)
  } catch (error) {
    // Vercel 运行时文件系统只读，仅在构建阶段生成。
    console.warn('无法写入 robots.txt', error)
  }
}
