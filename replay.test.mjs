import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {readCard,inspect} from './replay.mjs'
import {report} from './planner.mjs'

const file=name=>readFileSync(new URL(name,import.meta.url))
const data=name=>JSON.parse(file(name))
const calls=['matinee','evening']
const proof={
  bytes:file('proof/house.v5'),pin:data('proof/pin.json'),
  raw:Object.fromEntries(calls.map(c=>[c,file('proof/'+c+'.receipt.json').toString()])),
  cites:Object.fromEntries(calls.map(c=>[c,data('proof/'+c+'.cite.json')]))
}
const sheet=data('cascade.json')
for(const call of calls){
  const card=readCard(proof.bytes,proof.pin,proof.raw[call],proof.cites[call],call)
  const decision=report(sheet,card,'C')
  test(call+' · mounted bytes match CLI evidence and a reordered decision replays',()=>{
    assert.deepEqual(card.rule,data('proof/'+call+'.replay.json').rule)
    const copy=Object.fromEntries(Object.entries(decision).reverse())
    const result=inspect(proof,call,sheet,'C',copy)
    assert.equal(result.ok,true)
    assert.equal(result.steps.length,3)
  })
  test(call+' · a genuine other call passes replay but fails intent',()=>{
    const other=calls.find(c=>c!==call)
    const result=inspect(proof,call,sheet,'C',decision,proof.raw[other])
    assert.equal(result.ok,false)
    assert.equal(result.steps.length,1)
    assert.match(result.reason,/requires relay/)
  })
  test(call+' · pins, raw citation bytes, image and hit list each matter',()=>{
    const altered=JSON.parse(proof.raw[call])
    altered.receipt.queryResult.hits=[]
    const bytes=Uint8Array.from(proof.bytes)
    bytes[0]^=1
    for(const [input,raw,stage] of [
      [{...proof,bytes},undefined,0],
      [{...proof,pin:{...proof.pin,stateRoot:'wrong'}},undefined,0],
      [proof,JSON.stringify(altered),0],
      [proof,proof.raw[call]+' ',1],
      [proof,'{',0]
    ]){
      const result=inspect(input,call,sheet,'C',decision,raw)
      assert.equal(result.ok,false)
      assert.equal(result.steps.length,stage)
    }
  })
  test(call+' · trusted controls override submitted metadata and schedule',()=>{
    const copy=structuredClone(decision)
    copy.result.schedule[0].start++
    for(const [outage,submitted] of [['C',copy],['C',{...decision,extra:true}],
      ['C',{...decision,source:{}}],[null,decision],['C',null]]){
      const result=inspect(proof,call,sheet,outage,submitted)
      assert.equal(result.ok,false)
      assert.equal(result.steps.length,2)
    }
  })
}
