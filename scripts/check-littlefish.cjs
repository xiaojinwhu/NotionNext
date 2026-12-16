// Node 20+. No external dependencies.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict'),vm=require('node:vm'),zlib=require('node:zlib')
const root=process.argv[2]||'public/tools',prod=root.endsWith('/tools'),site=prod?path.dirname(root):root
const pages=fs.readdirSync(root,{recursive:true}).filter(f=>f.endsWith('.html'))
assert.equal(pages.length,14)
for(const page of pages){
 const html=fs.readFileSync(path.join(root,page),'utf8')
 assert.equal((html.match(/<h1>/g)||[]).length,1)
 for(const [,loc] of html.matchAll(/(?:href|src)="(\/[^#"]*)/g)){
  const file=path.join(site,loc)+(loc.endsWith('/')?'index.html':'')
  assert(fs.existsSync(file),file)
 }
 assert.equal(html.includes('name="robots" content="noindex"'),!prod)
 if(prod)assert(html.includes('rel="canonical" href="https://www.xiaoiluo.com/tools/'+page+'"'))
}
globalThis.window=globalThis
for(const lib of ['marked','zip','word','excel'])vm.runInThisContext(fs.readFileSync(path.join(root,'assets',lib+'.js'),'utf8'))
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
 console.log('14 pages and their local resources, 3 Word styles, math, TSV, multi-sheet XLSX and safe strings passed.')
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
