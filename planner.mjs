// The desk and the agent share this pure, deterministic planner.
import {validateSheet,validateMinutes} from './solver.mjs'

export function normalize(input) {
  const {packs,cues,slip}=input ?? {}
  if(!Array.isArray(cues)||!cues.length||cues.some(c=>!c))throw Error('Provide 1–12 cues')
  if(slip!==undefined && (!slip||cues.some(c=>c.max!==undefined)))throw Error('Use slip or per-cue max, never both')
  const rows=cues.map(c=>{
    const max=slip===undefined?(c.max===undefined?0:c.max):(c.id===slip.id?slip.max:0)
    if(!Number.isInteger(max)||max<0||max>30||c.end+max>1440)throw Error('Invalid delay limit or end beyond 1440')
    return {id:c.id,start:c.start,end:c.end,enter:c.enter,exit:c.exit,allowed:c.allowed,max}
  })
  validateSheet({packs,cues:rows,slip:slip??{id:cues[0].id,max:0}})
  return {packs,cues:rows}
}

// At least one minute per cue and no faster detours imply that every
// non-adjacent pair must also fit. This permits forward filtering even
// when we assign the most constrained cue first, out of time order.
function compatible(a,b,m) {
  return a.pack!==b.pack || a.end+m[a.exit+b.enter]<=b.start || b.end+m[b.exit+a.enter]<=a.start
}
function solve(rows,m,missing,fixed,budget) {
  let best=null,score=Infinity
  const domains=rows.map(c=>{
    const choices=[]
    for(let delay=0;delay<=(fixed?0:c.max);delay++)for(const pack of c.allowed){
      if(pack!==missing)choices.push({...c,pack,delay,start:c.start+delay,end:c.end+delay})
    }
    return choices
  })
  const stack=[]
  function visit(left,cost) {
    if(--budget.left<0)throw budget
    if(!left.length){
      if(cost<score){ best=stack.slice(); score=cost }
      return
    }
    let least=left[0],bound=cost
    for(const choices of left){
      if(!choices.length)return
      if(choices.length<least.length)least=choices
      bound+=weight(choices[0])
    }
    if(bound>=score)return
    const rest=left.filter(d=>d!==least)
    for(const choice of least){
      if(bound-weight(least[0])+weight(choice)>=score)break
      stack.push(choice)
      visit(rest.map(d=>d.filter(b=>compatible(choice,b,m))),cost+weight(choice))
      stack.pop()
    }
  }
  // At most 12 moved cues. Saving a minute always beats saving 12 moves.
  function weight(c){return c.delay*13+Number(c.delay>0)}
  visit(domains,0)
  return best
}

export function plan(input,rule,missing=null,limit=35000) {
  const sheet=normalize(input)
  const {packs,cues}=sheet
  validateMinutes(rule.minutes)
  if(missing!==null&&!packs.includes(missing))throw Error('Unknown missing pack')
  if(!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid search limit')
  const budget={left:limit}, fit=(rows,fixed)=>solve(rows,rule.minutes,missing,fixed,budget)
  function explain(fixed) {
    let core=cues
    for(const c of cues){
      const rest=core.filter(x=>x!==c)
      if(!fit(rest,fixed))core=rest
    }
    return core.map(c=>c.id)
  }
  try {
    const exact=fit(cues,true)
    const conflict=exact?[]:explain(true)
    const best=exact||fit(cues,false)
    if(!best)return {status:'blocked',missing,conflict,blockers:explain(false)}
    const last=new Map()
    const rows=best.sort((a,b)=>a.start-b.start||cues.findIndex(c=>c.id===a.id)-cues.findIndex(c=>c.id===b.id))
    const schedule=rows.map(c=>{
      const prior=last.get(c.pack)
      const route=prior?prior.exit+c.enter:null
      const ready=prior?prior.end+rule.minutes[route]:null
      last.set(c.pack,c)
      return {cue:c.id,pack:c.pack,start:c.start,end:c.end,delay:c.delay,from:prior?.id??null,
        route,ready,slack:prior?c.start-ready:null}
    })
    return {status:exact?'ready':'proposal',missing,conflict,
      minutes:rows.reduce((n,c)=>n+c.delay,0),moved:rows.filter(c=>c.delay).length,schedule}
  } catch(e) {
    if(e!==budget)throw e
    return {status:'inconclusive',missing,limit}
  }
}

export function report(input,card,missing=null) {
  const sheet=normalize(input)
  return {format:'cue-relay/1',call:card.rule.call,source:card.cite,
    sheet,result:plan(sheet,card.rule,missing)}
}
