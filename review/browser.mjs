// Run the generated files in a fresh, offline Chrome context, with no server.
import {chromium} from 'playwright-core'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

const file=name=>fileURLToPath(new URL('../proof/'+name,import.meta.url))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({offline:true,viewport:{width:375,height:810}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push('Network request')})
  page.setDefaultTimeout(8000)
  const el=id=>page.locator('#'+id)
  async function fits(){
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
  }
  async function download(button){
    const [file]=await Promise.all([page.waitForEvent('download'),el(button).click()])
    return file.path()
  }
  await page.goto(new URL('../index.html',import.meta.url).href)
  await fits()
  assert.match(await el('headline').innerText(),/1 min/)
  for(const [mode,n] of [['swap',1],['trim',0],['editPlan',2],['original',3]]){
    await el(mode).click()
    assert.equal(await page.locator('#stages .pass').count(),n)
    assert.equal(await el('verdict').innerText(),n===3?'Match':'Rejected')
  }
  await el('sample').selectOption('cascade')
  await page.locator('#drills button').nth(3).click()
  assert.match(await el('headline').innerText(),/2 cues by 3 min/)
  const report=await download('download')
  await el('returned').setInputFiles(report)
  await page.getByText(/^Match\. Verified/).waitFor()
  await el('matinee').click()
  await el('returned').setInputFiles(report)
  await page.getByText(/Decision rejected\. Different performance/).waitFor()
  await fits()
  console.log('Offline planner passed. Verified all replay stages, outage, export, import and wrong performance.')
  await page.locator('a[href="receipts.html"]').click()
  await page.getByText('1 of 3 files',{exact:true}).waitFor()
  await fits()
  assert.equal(await el('joint').getAttribute('aria-pressed'),'true')
  assert.equal(await el('save').evaluate(button=>getComputedStyle(button).color),'rgb(16, 43, 49)')
  const original=JSON.parse(readFileSync(await download('save')))
  assert.equal(original.totalBytes,readFileSync(file('both.receipt.json')).length)
  await el('pair').click()
  await page.getByText('2 of 2 files',{exact:true}).waitFor()
  assert.equal(await el('pair').getAttribute('aria-pressed'),'true')
  const separate=JSON.parse(readFileSync(await download('save')))
  assert.equal(separate.totalBytes,readFileSync(file('matinee.receipt.json')).length+readFileSync(file('evening.receipt.json')).length)
  await el('joint').click()
  await page.getByText('1 of 3 files',{exact:true}).waitFor()
  await el('spans').fill('bad')
  assert.ok(await el('save').isDisabled())
  await page.setViewportSize({width:1280,height:850})
  await page.getByText('Use your own local files').click()
  await el('image').setInputFiles(file('house.v5'))
  await el('files').setInputFiles(['matinee','evening','both'].map(c=>file(c+'.receipt.json')))
  await page.getByText('1 of 3 files',{exact:true}).waitFor()
  assert.deepEqual(JSON.parse(readFileSync(await download('save'))),original)
  await el('files').setInputFiles([file('both.receipt.json'),file('pin.json')])
  await page.getByText(/^Receipt 2 · Cannot replay/).waitFor()
  assert.ok(await el('work').isHidden())
  assert.ok(await el('save').isDisabled())
  await page.getByText('Open the planner',{exact:false}).click()
  await el('headline').waitFor()
  assert.match(await el('headline').innerText(),/1 min/)
  assert.deepEqual(errors,[])
  console.log('Offline selector passed. Verified sample, range errors, local files, export and invalid trailing input.')
}finally{
  await browser.close()
}
