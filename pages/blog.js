import BLOG from '@/blog.config'
import { siteConfig } from '@/lib/config'
import { getBlogIndexProps } from '@/lib/blog-index'
import { DynamicLayout } from '@/themes/theme'

export default function Blog(props) {
  const theme = siteConfig('THEME', BLOG.THEME, props.NOTION_CONFIG)
  return <DynamicLayout theme={theme} layoutName='LayoutIndex' {...props} />
}

export async function getStaticProps(req) {
  return getBlogIndexProps(req, { generateFeeds: false })
}
