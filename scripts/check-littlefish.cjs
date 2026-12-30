// Node 20+. No external dependencies.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),vm=require('node:vm'),zlib=require('node:zlib')
const root=process.argv[2]||'public/tools',prod=root.endsWith('/tools'),site=prod?path.dirname(root):root
const pages=fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.html'))
assert.equal(pages.length,25)
const blogRoutes = new Set(['/', '/blog', '/archive', '/pianpan', '/about'])
for(const page of pages){
 const html=fs.readFileSync(path.join(root,page),'utf8')
 assert.equal((html.match(/<h1>/g)||[]).length,1)
 for(const [,loc] of html.matchAll(/(?:href|src)="(\/[^#"]*)/g)){
  if(blogRoutes.has(loc))continue
  const [pathname,version]=loc.split('?v=')
  const file=path.join(site,pathname)+(pathname.endsWith('/')?'index.html':'')
  if(version!==undefined)assert.equal(version,require('node:crypto').createHash('sha256').update(fs.readFileSync(file)).digest('hex').slice(0,12),loc)
  assert(fs.existsSync(file),file)
 }
 assert.equal(html.includes('name="robots" content="noindex"'),!prod)
 if(prod)assert(html.includes('rel="canonical" href="https://www.xiaoiluo.com/tools/'+page+'"'))
}
globalThis.window=globalThis
for(const lib of ['marked','zip','word','excel','slides','fit-size'])vm.runInThisContext(fs.readFileSync(path.join(root,'assets',lib+'.js'),'utf8'))
function unzip(b){
 let p=0,parts={}
 while(b.readUInt32LE(p)===0x04034b50){
  const n=b.readUInt16LE(p+26),name=b.toString('utf8',p+30,p+30+n)
  const data=b.subarray(p+30+n,p+30+n+b.readUInt32LE(p+18))
  const bytes=b.readUInt16LE(p+8)===8?zlib.inflateRawSync(data):data
  assert.equal(b.readUInt32LE(p+22),bytes.length)
  parts[name]=bytes.toString('utf8')
  p+=30+n+data.length
 }
 assert.equal(b.readUInt32LE(p),0x02014b50)
 assert.equal(b.readUInt32LE(b.length-22),0x06054b50)
 return parts
}
async function read(blob,out){
 const bytes=Buffer.from(await blob.arrayBuffer())
 if(process.env.TEST_OUTPUT)fs.writeFileSync(path.join(process.env.TEST_OUTPUT,out),bytes)
 return unzip(bytes)
}
;(async()=>{
 const deck=makeSlides('# 产品计划 & Launch\n\n## Update\n\n- **First** point\n- [link](https://invalid.example/)\n- ![alt](https://invalid.example/img)\n\n## Next steps\n\n- Ready')
 assert.equal(deck.length,3)
 assert.deepEqual(deck[1].rows,['• First point','• link','• alt'])
 const long=makeSlides('# Report\n'+Array.from({length:15},(_,i)=>'- Item '+i).join('\n'))
 assert.equal(long.length,3)
 assert.equal(long[2].rows[0],'• Item 14')
 assert.throws(()=>makeSlides('# Page\n'.repeat(61)),/60 slides/)
 for(const theme of ['ocean','pine','midnight']){
  const ppt=await read(await exportPptx(deck,theme),theme+'.pptx')
  assert(ppt['ppt/slides/slide1.xml'].includes('产品计划 &amp; Launch'))
  assert(ppt['ppt/slides/slide2.xml'].includes('<a:t>• First point</a:t>'))
  assert(ppt['ppt/slides/_rels/slide3.xml.rels'].includes('slideLayout1.xml'))
  assert(!Object.values(ppt).join('').includes('invalid.example'))
 }
 const encode=async(w,h,q)=>({size:Math.round(w*h*q/100)})
 for(const limit of [50000,73000,100000,200000,500000]){
  const fit=await fitImage(1600,900,limit,true,encode)
  assert(fit.blob.size<limit && fit.w<=1600 && fit.h<=900)
  assert(Math.abs(fit.w*9/16-fit.h)<1)
 }
 const lowestFits=async(w,h,q)=>({size:Math.round(w*h*(0.06+q/200))})
 // A lower quality can fit at original dimensions even when 42 cannot.
 for (const allowResize of [false,true]) {
  const fit=await fitImage(1000,1000,100000,allowResize,lowestFits)
  assert.equal(fit.w,1000)
  assert.equal(fit.h,1000)
  assert.equal(fit.quality,7)
  assert.equal(fit.blob.size,95000)
 }
 // A strict cap still rejects when no quality fits, and resizing remains available.
 await assert.rejects(fitImage(1000,1000,60000,false,lowestFits),/Cannot fit/)
 const shrunk=await fitImage(1000,1000,60000,true,lowestFits)
 assert(shrunk.blob.size<60000 && shrunk.w<1000 && shrunk.h===shrunk.w)
 const at42=await fitImage(1000,1000,270000,false,lowestFits)
 assert.equal(at42.quality,41)
 assert.equal(at42.blob.size,265000)
 await assert.rejects(fitImage(1,1,1000,true,async()=>({size:1000})),/Cannot fit/)
 const minOnly=await fitImage(1000,1000,61000,false,lowestFits)
 assert.equal(minOnly.quality,0)
 assert.equal(minOnly.blob.size,60000)
 // Don't add low-quality encoding work when the old search range already fits.
 const samples=[]
 const tracked=async(w,h,q)=>{samples.push(q);return encode(w,h,q)}
 const high=await fitImage(400,250,75000,false,tracked)
 assert.equal(high.quality,74)
 assert(samples.every(q=>q>=42))
 await assert.rejects(fitImage(1600,900,0,true,encode),/whole number/)
 // Original bytes are inclusive. The user-entered KB cap is always strict.
 for (const auto of [false,true]) {
  const bounded=await fitImage(400,250,100000,auto,encode,60000)
  assert.deepEqual([bounded.w,bounded.h,bounded.quality,bounded.blob.size],[400,250,60,60000])
  assert.equal((await fitImage(400,250,60000,auto,encode,60000)).quality,59)
  const tiny=await fitImage(10,10,1000,auto,async(w,h,q)=>({size:200+q}),209)
  assert.equal(tiny.quality,9)
  await assert.rejects(fitImage(4,4,1000,auto,async()=>({size:201}),200),/larger than the original/)
 }
 const calls=[]
 const cheap=async(w,h,q)=>{calls.push(q);return {size:100+q}}
 assert.equal((await fitQuality(10,10,37,137,cheap)).quality,37)
 assert.deepEqual(calls,[37])
 assert.equal((await fitQuality(10,10,37,115,cheap)).quality,15)
 assert(calls.every(q=>q<=37))
 await assert.rejects(fitQuality(10,10,80,50,cheap),/larger than the original/)
 const exact=await fitImage(400,250,75000,false,encode)
 assert.equal(exact.quality,74)
 console.log('PPTX outline, continuation, safe text, three themes and strict photo size limits passed.')
 const md='# 测试报告\n\n**Test** $x^2$ & <b>\n\n- first\n- second\n\n|编号|Rate|\n|---|---|\n|001|20%|\n|=1+1|3|\n\n|A|B|\n|-|-|\n|1|2|'
 const tables=extractTables(md)
 assert.equal(tables.length,2)
 assert.equal(extractTables('姓名\t编号\n小鱼\t0042')[0][1][1],'0042')
 for(const style of ['modern','classic','compact']){
  const w=(await read(await exportDocx(md,{style}),style+'.docx'))['word/document.xml']
  for(const value of ['测试报告','<w:tbl>','<m:oMath>','<w:b/>'])assert(w.includes(value),value)
 }
 for(const textOnly of [true,false]){
  const parts=await read(await exportXlsx(tables,{textOnly}),String(textOnly)+'.xlsx')
  const sheet=parts['xl/worksheets/sheet1.xml']
  assert(sheet.includes('001')&&sheet.includes('=1+1')&&!sheet.includes('<f>')&&parts['xl/worksheets/sheet2.xml'])
 }
 console.log('25 pages and their local resources, 3 Word styles, math, TSV, multi-sheet XLSX and safe strings passed.')
})().catch(e=>{console.error(e);process.exitCode=1})

// Check the theme's raw paths, including both Notion slug styles.
const { withToolsMenu, relatedTool, toolSitemapFields } = require('../lib/littlefish.js')
const existing = Object.freeze([{ href: '/archive', show: true }])
const menu = withToolsMenu(existing, 'zh-CN')
assert.equal(existing.length, 1)
assert.equal(menu[1].href, '/tools/zh/index.html')
assert.equal(withToolsMenu(menu, 'en').length, 2)
assert.equal(withToolsMenu(undefined, 'en')[0].href, '/tools/index.html')
assert.equal(withToolsMenu([{show:true, subMenus:menu}], 'zh').length, 1)
const post = slug => ({ type: 'Post', slug })
for (const slug of ['understanding-rope', '/article/understanding-rope.html?src=blog']) {
  assert.equal(relatedTool(post(slug), 'zh-CN').href, '/tools/zh/llm-vram-calculator.html')
}
assert.equal(relatedTool(post('summary-evaluate'), 'en').href, '/tools/jsonl-viewer.html')
assert.equal(relatedTool(post('article/prompt-1'), 'en').href, '/tools/llm-api-cost-calculator.html')
assert.equal(relatedTool(post('other'), 'zh'), null)
assert.equal(relatedTool({ type: 'Page', slug: 'prompt-1' }, 'zh'), null)
const origin = 'https://www.xiaoiluo.com'
const fields = toolSitemapFields(origin + '/')
const xml = fs.readFileSync(path.join(root, 'sitemap.xml'), 'utf8')
assert.equal(new Set(fields.map(f => f.loc)).size, pages.length)
for (const { loc } of fields) {
  assert(xml.includes('<loc>' + loc + '</loc>'))
  assert(fs.existsSync(path.join(site, new URL(loc).pathname)))
}
console.log('Theme menu, article links and sitemap entries passed.')

const { legacyBlogRedirects } = require('../lib/blog-redirects.js')
const redirects = legacyBlogRedirects(['zh-CN'])
assert.equal(redirects.filter(r => r.source.startsWith('/en/')).length, 9)
assert.equal(redirects.find(r => r.source === '/zh').destination, '/blog')
assert.equal(legacyBlogRedirects(['en','zh']).length, 1)
for (const redirect of redirects) {
  assert(redirect.permanent)
  assert.notEqual(redirect.locale, false)
  assert(!redirect.source.startsWith('/article/'))
  assert(!redirect.source.startsWith('/tools/'))
  assert(!redirect.destination.startsWith('//'))
}
const catalog = require('../lib/fish-catalog.js')
const home = catalog.renderDirectory(true)
assert.equal(catalog.tools.length, 14)
assert.equal(catalog.guides.length, 3)
assert.equal((home.match(/<h1>/g) || []).length, 1)
for (const route of [...catalog.tools, ...catalog.guides]) {
  assert(home.includes('href="' + route.href + '"'),route.href)
  const html = fs.readFileSync(path.join(site, route.href), 'utf8')
  assert(html.includes('<html lang="en">'))
  assert(html.includes('name="description"'))
  const schema = JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)[1])
  assert.equal(schema.url,origin+route.href)
  if(route.id && route.group)assert(html.includes('data-tool="'+ route.id +'"'))
}
for (const slug of ['index','chatgpt-to-word','chatgpt-to-image','markdown-to-excel','jsonl-viewer','llm-vram-calculator','llm-api-cost-calculator']) {
  for (const lang of ['', 'zh/']) {
    const html = fs.readFileSync(path.join(root,lang,slug+'.html'),'utf8')
    for (const other of ['', 'zh/']) {
      assert(html.includes('rel="alternate" hreflang="'+(other?'zh-CN':'en')+'" href="'+origin+'/tools/'+other+slug+'.html"'))
    }
  }
}
console.log('Blog redirects, home links, metadata, structured data and reciprocal language links passed.')

const { listPagePath } = require('../lib/littlefish.js')
const at = (asPath, locale = 'zh-CN') => ({ asPath, locale, defaultLocale: 'zh-CN' })
assert.equal(listPagePath(at('/blog'), 2), '/page/2')
assert.equal(listPagePath(at('/page/2'), 1), '/blog')
assert.equal(listPagePath(at('/page/2?s=test'), 3), '/page/3')
assert.equal(listPagePath(at('/tag/LLM/page/2'), 1), '/tag/LLM')
assert.equal(listPagePath(at('/category/articles'), 3), '/category/articles/page/3')
assert.equal(listPagePath(at('/page/2', 'en'), 1), '/')
console.log('Blog pagination, categories, tags and secondary locales passed.')
