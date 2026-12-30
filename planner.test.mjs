import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {plan,report,normalize} from './planner.mjs'
import {replay} from './agent.mjs'
const json=f=>JSON.parse(readFileSync(new URL(f,import.meta.url)))
const input=json('call.json')
const cards=['matinee','evening'].map(call=>({
  rule:json('proof/'+call+'.replay.json').rule,cite:json('proof/'+call+'.cite.json')
}))

// Independent oracle: enumerate the entire Cartesian product in input order.
// Sort at each leaf and inspect adjacent handoffs only. No pruning, weights,
// search heuristics or shared validation code.
function oracle(cues,m,missing,fixed=false) {
  let best=null
  const rows=[]
  function enumerate(i,total,moved){
    if(i===cues.length){
      const last=new Map()
      for(const c of [...rows].sort((a,b)=>a.start-b.start)){
        const prev=last.get(c.pack)
        if(prev&&c.start-prev.end<m[prev.exit+c.enter])return
        last.set(c.pack,c)
      }
      if(!best||total<best[0]||total===best[0]&&moved<best[1])best=[total,moved]
      return
    }
    const c=cues[i]
    for(const pack of c.allowed)if(pack!==missing){
      for(let d=0;d<=(fixed?0:c.max);d++){
        rows.push({start:c.start+d,end:c.end+d,exit:c.exit,enter:c.enter,pack})
        enumerate(i+1,total+d,moved+(d?1:0))
        rows.pop()
      }
    }
  }
  enumerate(0,0,0)
  return best
}

function audit(sheet,rule,missing) {
  const {cues}=sheet,m=rule.minutes
  const result=plan(sheet,rule,missing)
  const optimum=oracle(cues,m,missing)
  assert.equal(result.status,!optimum?'blocked':optimum[0]?'proposal':'ready')
  function minimal(ids,fixed){
    const core=cues.filter(c=>ids.includes(c.id))
    assert.equal(core.length,ids.length)
    assert.equal(oracle(core,m,missing,fixed),null)
    for(const c of core)assert.ok(oracle(core.filter(x=>x!==c),m,missing,fixed))
  }
  if(result.status!=='ready')minimal(result.conflict,true)
  if(!optimum){minimal(result.blockers,false);return result.status}
  assert.deepEqual([result.minutes,result.moved],optimum)
  const remaining=new Set(cues),prev=new Map()
  let total=0,moved=0,time=0
  for(const row of result.schedule){
    const c=cues.find(c=>row.cue===c.id)
    assert.ok(remaining.delete(c))
    assert.ok(c.allowed.includes(row.pack)&&row.pack!==missing)
    assert.ok(row.start>=time&&row.delay>=0&&row.delay<=c.max)
    time=row.start
    total+=row.delay
    if(row.delay)moved++
    assert.deepEqual([row.start,row.end],[c.start+row.delay,c.end+row.delay])
    const p=prev.get(row.pack),route=p?p.exit+c.enter:null
    const ready=p?p.end+m[route]:null
    assert.deepEqual([row.from,row.route,row.ready,row.slack],[p?.id??null,route,ready,p?row.start-ready:null])
    if(p)assert.ok(row.start>=ready)
    prev.set(row.pack,{id:c.id,end:row.end,exit:c.exit})
  }
  assert.equal(remaining.size,0)
  assert.deepEqual([total,moved],optimum)
  return result.status
}

test('24,000 distinct schedules vs exhaustive enumeration, including outages and minimal witnesses',()=>{
  let seed=294
  function pick(n){
    seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5
    return (seed>>>0)%n
  }
  const wing=()=>pick(2)?'L':'R', seen=new Set(), counts={ready:0,proposal:0,blocked:0}
  while(seen.size<24000){
    const packs=['A','B','C'].slice(0,1+pick(3))
    const cues=Array.from({length:2+pick(4)},(_,i)=>{
      const start=pick(16),allowed=packs.filter(()=>pick(2))
      if(!allowed.length)allowed.push(packs[pick(packs.length)])
      return {id:'Q'+i,start,end:start+1+pick(4),enter:wing(),exit:wing(),allowed,max:pick(3)}
    })
    const sheet={packs,cues},key=JSON.stringify(sheet)
    if(seen.has(key))continue
    seen.add(key)
    const missing=pick(5)?null:packs[pick(packs.length)]
    counts[audit(sheet,cards[pick(2)].rule,missing)]++
  }
  console.log(counts)
  for(const n of Object.values(counts))assert.ok(n>500)
})

test('reject changed source, sheet, limits, handoff, plan, call or outage',()=>{
  const good=report(input,cards[1])
  assert.ok(replay(input,cards[1],null,good).ok)
  for(const mutate of [
    x=>x.source.bundleSha256='wrong',x=>x.sheet.packs.reverse(),x=>x.sheet.cues[2].max++,
    x=>x.result.schedule[2].ready--,x=>x.result.minutes--,x=>x.result.schedule.pop(),
    x=>x.call='matinee',x=>x.result.missing='A'
  ]){
    const bad=structuredClone(good)
    mutate(bad)
    assert.throws(()=>replay(input,cards[1],null,bad),/Mismatch/)
  }
  assert.throws(()=>replay(input,cards[1],null,report(input,cards[0])),/Mismatch/)
})

test('strict bounds, untrusted inputs and honest exhaustion',()=>{
  const s=normalize(input),r=cards[1].rule
  for(const mutate of [x=>x.cues[0].max=31,x=>x.cues[0].max=null,x=>x.cues[1].id='<img>',
    x=>x.cues[2].allowed=[],x=>x.cues[2].max=1.5,x=>x.cues[2].end=1440,x=>x.slip=input.slip]){
    const copy=structuredClone(s)
    mutate(copy)
    assert.throws(()=>plan(copy,r))
  }
  assert.throws(()=>plan(s,r,'C'))
  assert.equal(plan(s,r,null,1).status,'inconclusive')
  assert.equal(plan(s,r).minutes,1)
  assert.equal(plan(s,cards[0].rule).minutes,0)
  assert.deepEqual(plan(s,r,'B').blockers,['Sami'])
})
