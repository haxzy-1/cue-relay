// Optional integration test. See REVIEW.md for the two pinned PR checkouts.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {loadCard,replay} from './agent.mjs'
import {report} from './planner.mjs'
import {ruleFrom} from './solver.mjs'

const [selectDir='../knolo-select',axDir='../knolo-ax']=process.argv.slice(2)
const cli=resolve(selectDir,'packages/cli/bin/knolo.mjs')
const ax=file=>import(pathToFileURL(resolve(axDir,file)))
const {makeLookup}=await ax('examples/ax/lookup.mjs')
const {scripted}=await ax('examples/ax/demo.mjs')
const {KnoloOpenClawService}=await ax('packages/knolo-tools/dist/index.js')
const here=name=>fileURLToPath(new URL(name,import.meta.url))
const read=name=>JSON.parse(readFileSync(name,'utf8'))
const pack=here('proof/house.v5'),policyPath=here('proof/policy.json')
const dir=mkdtempSync(join(tmpdir(),'cue-bridge-'))
const caller={agentId:'box'},imageId='skills'
const receipt=(...args)=>execFileSync(process.execPath,[cli,'receipt',...args],
  {cwd:dir,env:{...process.env,HOME:dir,USERPROFILE:dir},timeout:30000,encoding:'utf8'})
try{
  const service=await KnoloOpenClawService.create({auditDir:dir,mounts:[{
    ...read(here('proof/pin.json')),id:imageId,agents:[caller.agentId],
    path:pack,policyPath,principal:'box:reader'
  }]})
  let searches=0,attempts=0
  const lookup=makeLookup({caller,imageId,service:{
    search(...args){ searches++;return service.search(...args) },
    get:service.get.bind(service),verifyReceipt:service.verifyReceipt.bind(service)
  }})
  const ai=scripted(request=>{
    const user=request.chatPrompt.find(m=>m.role==='user')
    const sources=JSON.parse(user.content.split('Sources: ')[1].trim())
    const call=++attempts===1?'matinee':'evening'
    const choice=sources.find(s=>s.text.startsWith('{"call":"'+call+'"'))
    return 'Label: '+choice.label+'\nQuote: '+choice.text
  })
  const answer=await lookup(ai,{question:'Which transfer table applies to the evening show?',
    query:'prompt desk',required:['"call":"evening"']})
  assert.equal(answer.status,'quoted')
  assert.deepEqual([attempts,searches],[2,1])
  console.log('Ax rejected the matinee line and corrected it. Two attempts, one Knolo search.')
  const {receiptId,objectId,start,end}=answer.evidence
  const combined=join(dir,'comparison.json')
  receipt('export',receiptId,'--audit-dir',dir,'--policy',policyPath,'--redact','--out',combined)
  const fresh=read(combined)
  assert.equal(fresh.receipt.receiptId,receiptId)
  assert.equal(fresh.redacted.caller,true)
  const originals=['matinee','evening'].map(c=>here('proof/'+c+'.receipt.json'))
  const ranges=originals.map(path=>read(path).receipt.returned[0])
  assert.equal(ranges[1].objectId,objectId)
  const authorized=await service.get({imageId,objectId,start,end,stateRoot:answer.evidence.stateRoot},caller)
  assert.equal(authorized.content,answer.quote)
  assert.ok(start>=ranges[1].start && end<=ranges[1].end && start<end)
  const spans=ranges.flatMap(r=>['--span',r.objectId+':'+r.start+':'+r.end])
  const select=(...files)=>JSON.parse(receipt('select',...files,'--pack',pack,...spans))
  const old=select(...originals),chosen=select(...originals,combined)
  assert.deepEqual(old.selected.map(c=>c.input),[1,2])
  assert.deepEqual(chosen.selected.map(c=>c.input),[3])
  assert.deepEqual(chosen.selected[0].covers,[1,2])
  assert.equal(chosen.selected[0].bundleSha256,JSON.parse(receipt('cite',combined,'--pack',pack)).bundleSha256)
  console.log('Review both cards in one fresh receipt. '+old.totalBytes+' → '+chosen.totalBytes+' bytes.')

  // Coverage of two ranges cannot replace the performance-specific query.
  const card=await loadCard('evening')
  assert.deepEqual(ruleFrom([{kind:'chunk',excerpt:answer.quote}],'evening'),card.rule)
  const sheet=read(here('call.json'))
  const proposal=report(sheet,card)
  assert.equal(proposal.result.minutes,1)
  assert.equal(replay(sheet,card,null,proposal).ok,true)
  const wrong=report(sheet,await loadCard('matinee'))
  assert.equal(wrong.result.minutes,0)
  assert.throws(()=>replay(sheet,card,null,wrong),/decision file/)
  console.log('MCP agreed with the Ax quote. Evening requires +1 min. The on-time matinee proposal was rejected.')
}finally{
  rmSync(dir,{recursive:true,force:true})
}
