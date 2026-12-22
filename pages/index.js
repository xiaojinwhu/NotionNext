import BLOG from '@/blog.config'
import { getBlogIndexProps } from '@/lib/blog-index'
import { siteConfig } from '@/lib/config'
import { DynamicLayout } from '@/themes/theme'
import catalog from '@/lib/fish-catalog.js'
import { mountDirectory } from '@/public/tools/assets/directory'
import Head from 'next/head'
import { useEffect, useRef } from 'react'

// Only source-controlled markup is rendered here. No Notion or user input.
function ToolsHome({ placement }) {
  const directory = { __html: catalog.renderDirectory(true, placement) }
  const root = useRef(null)
  useEffect(() => {
    const lang = document.documentElement.lang
    document.documentElement.lang = 'en'
    const unmount = mountDirectory(root.current)
    let loader
    if (placement) {
      loader = document.createElement('script')
      loader.src = '/tools/assets/guide-ad.js'
      document.head.appendChild(loader)
    }
    return () => {
      loader?.remove()
      unmount()
      document.documentElement.lang = lang
    }
  }, [placement])

  return (
    <>
      <Head>
        <link rel='preload' as='image' href='/tools/assets/fish.webp' />
        {placement && <link rel='stylesheet' href='/tools/assets/guide-ad.css' />}
        {placement && <meta name='referrer' content='no-referrer' />}
      </Head>
      <div ref={root} className='lf-site' lang='en' dangerouslySetInnerHTML={directory} />
    </>
  )
}

export default function Index(props) {
  if (props.toolsHome) return <ToolsHome placement={props.toolsHome.placement} />
  const theme = siteConfig('THEME', BLOG.THEME, props.NOTION_CONFIG)
  return <DynamicLayout theme={theme} layoutName='LayoutIndex' {...props} />
}

export async function getStaticProps(req) {
  // Keep any explicitly configured secondary Notion locale at its existing URL.
  const toolsHome = !req.locale || req.locale === (req.defaultLocale || BLOG.LANG)
  const result = await getBlogIndexProps(req, {
    generateFeeds: true,
    directory: toolsHome
  })
  if (toolsHome) {
    const { homeConfig } = require('../scripts/littlefish-privacy.cjs')
    result.props.toolsHome = {
      ...homeConfig(),
      title: catalog.homeTitle,
      description: catalog.homeDescription,
      image: '/tools/assets/fish.webp'
    }
  }
  return result
}
