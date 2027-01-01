import assert from 'node:assert/strict'
import {chromium} from 'playwright-core'

const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({offline:true})
  const faults=[]
  page.on('pageerror',err=>faults.push(err.message))
  page.on('request',r=>{if(/^https?:/.test(r.url()))faults.push('Network request')})
  page.setDefaultTimeout(4000)
  await page.goto(new URL('../audit.html',import.meta.url).href)
  if(process.argv.includes('--preview'))await page.screenshot({path:'../audit-review.png',fullPage:true})
  assert.deepEqual(faults,[])
  const el=id=>page.locator('#'+id)
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:850})
    for(const [mode,score,verdict,source,answer] of [
      ['original','2 / 3','Verified',3,3],
      ['edited','3 / 3','Rejected',3,4],
      ['updated','3 / 3','Verified',4,4]
    ]){
      await page.locator('[data-mode="'+mode+'"]').click()
      assert.equal(await el('score').innerText(),score)
      assert.equal(await el('verdict').innerText(),verdict)
      assert.equal(await el('binding').innerText(),'Matches')
      assert.equal(await el('source').innerText(),source+' min · ready at '+(source+8))
      assert.equal(await el('answer').innerText(),answer+' min · ready at '+(answer+8))
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth))
    }
  }
  assert.deepEqual(faults,[])
  console.log('Both perfect scores and the original 2/3 replayed offline at phone and desktop widths.')
}finally{await browser.close()}
