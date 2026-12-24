import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {check,ruleFrom} from './solver.mjs'
const read=name=>JSON.parse(readFileSync(new URL(name,import.meta.url)))
const sample=read('call.json')
const pm=read('proof/evening.replay.json').rule
const am=read('proof/matinee.replay.json').rule

// Independent oracle: enumerate whole pack assignments, then inspect adjacent
// uses on each physical track. The search does not share the planner's pruning.
function feasible({packs,cues,slip},rule,d){
  const sheet=cues.map(c=>({...c,s:c.start+(c.id===slip.id?d:0),e:c.end+(c.id===slip.id?d:0)}))
  for(let n=0;n<packs.length**sheet.length;n++){
    const assignment=sheet.map((_,i)=>packs[Math.floor(n/packs.length**i)%packs.length])
    if(!sheet.every((c,i)=>c.allowed.includes(assignment[i])))continue
    if(packs.every(p=>{
      const line=sheet.filter((_,i)=>assignment[i]===p).sort((a,b)=>a.s-b.s)
      return line.every((c,i)=>!i||c.s-line[i-1].e>=rule.minutes[line[i-1].exit+c.enter])
    }))return true
  }
  return false
}
test('same script, different calls, exact boundaries accepted',()=>{
  assert.equal(check(sample,am).delay,0)
  const out=check(sample,pm)
  assert.deepEqual(out.conflict,['Mira','June','Sami'])
  assert.equal(out.delay,1)
  assert.equal(out.plan.find(x=>x.cue==='Sami').slack,0)
  assert.equal(check({...sample,slip:{id:'Sami',max:0}},pm).plan,null)
  assert.deepEqual(check({...sample,cues:sample.cues.slice().reverse()},pm),out)
})
test('backtrack instead of reserving the first compatible pack',()=>{
  const cues=structuredClone(sample.cues.slice(0,2))
  cues[0].allowed=['A','B']; cues[1].allowed=['A']
  const plan=check({...sample,cues,slip:{id:'June',max:0}},pm).plan
  assert.deepEqual(plan.map(c=>c.pack),['B','A'])
})
test('reject missing, stale and ambiguous performance evidence',()=>{
  const hit={kind:'chunk',excerpt:JSON.stringify(am)}
  for(const hits of [[],[hit,hit],[hit],[{...hit,excerpt:'oops'}]]){
    assert.throws(()=>ruleFrom(hits,'evening'))
  }
  assert.deepEqual(ruleFrom([hit],'matinee'),am)
})
test('reject malformed cues and unsafe transition assumptions',()=>{
  for(const patch of [{id:'June'},{start:-1},{end:0},{exit:'?'},{allowed:['C']},{allowed:[]}]){
    const bad=structuredClone(sample)
    Object.assign(bad.cues[0],patch)
    assert.throws(()=>check(bad,am))
  }
  assert.throws(()=>check(sample,{minutes:{...pm.minutes,RL:12}}),/shortcut/)
})
test('400 seeded cue sheets agree with exhaustive search, including each conflict witness',()=>{
  let seed=86012
  const pick=n=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return Math.floor(n*seed/2**32)}
  for(let i=0;i<400;i++){
    const rule=pick(2)?am:pm
    const cues=sample.cues.map(c=>{
      const start=pick(18)
      return {...c,start,end:start+1+pick(5),allowed:[['A'],['B'],['A','B']][pick(3)],enter:'LR'[pick(2)],exit:'LR'[pick(2)]}
    })
    const input={...sample,cues}
    const out=check(input,rule)
    const expected=[0,1,2,3].find(d=>feasible(input,rule,d))??null
    assert.equal(out.delay,expected,'sheet '+i)
    if(out.conflict.length){
      const core=cues.filter(c=>out.conflict.includes(c.id))
      assert(!feasible({...input,cues:core},rule,0))
      for(const c of core)assert(feasible({...input,cues:core.filter(x=>x!==c)},rule,0))
    }
    if(out.plan){
      assert.equal(out.plan.length,cues.length)
      const exact=cues.map(c=>({...c,allowed:[out.plan.find(p=>p.cue===c.id).pack]}))
      assert(feasible({...input,cues:exact},rule,out.delay))
      assert(exact.every((c,j)=>cues[j].allowed.includes(c.allowed[0])))
    }
  }
})
