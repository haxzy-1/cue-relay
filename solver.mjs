// Small exact planner. No time zones, radios or clock arithmetic are assumed.
const valid=(ok,label)=>{if(!ok)throw Error('Invalid '+label)}
const minute=x=>Number.isSafeInteger(x)&&x>=0&&x<=1440
const id=x=>typeof x==='string'&&/^[A-Za-z][a-zA-Z0-9_-]{0,23}$/.test(x)
const unique=xs=>Array.isArray(xs)&&xs.length>0&&xs.every(id)&&new Set(xs).size===xs.length

export function ruleFrom(hits,call){
  valid(['matinee','evening'].includes(call),'call')
  valid(hits.length===1 && hits[0].kind==='chunk','ambiguous or missing cue card')
  const lines=hits[0].excerpt.split('\n').filter(line=>line.startsWith('{'))
  valid(lines.length===1,'incomplete cue card')
  const rule=JSON.parse(lines[0])
  valid(rule.call===call,'wrong performance')
  valid(Object.keys(rule.minutes).sort().join(',')==='LL,LR,RL,RR' &&
    Object.values(rule.minutes).every(minute),'handoff table')
  return rule
}

export function validateSheet(input) {
  const {packs,cues,slip}=input
  valid(unique(packs)&&packs.length<=4,'packs')
  valid(Array.isArray(cues)&&cues.length<=12&&unique(cues.map(c=>c.id)),'cue IDs')
  valid(cues.some(c=>c.id===slip.id)&&minute(slip.max)&&slip.max<=30,'slip')
  for(const c of cues){
    valid(minute(c.start)&&minute(c.end)&&c.end>c.start&&
      c.end+(c.id===slip.id?slip.max:0)<=1440,'interval')
    valid([c.enter,c.exit].every(x=>x==='L'||x==='R'),'wing')
    valid(unique(c.allowed)&&c.allowed.every(p=>packs.includes(p)),'compatible packs')
  }
}

export function validateMinutes(m) {
  for(const k of ['LL','LR','RL','RR'])valid(minute(m[k]),'minutes')
  // For the conflict explanation a subset must remain feasible when cues are
  // dropped. A detour via a removed cue must never beat the direct route.
  for(const a of 'LR')for(const b of 'LR')for(const x of 'LR')for(const y of 'LR')
    valid(m[a+b]<=m[a+x]+1+m[y+b],'shortcut via a one-minute cue')
}

export function check(input,rule) {
  validateSheet(input)
  const {packs,cues,slip}=input
  const m=rule.minutes
  validateMinutes(m)
  const ordered=[...cues].sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id,'en'))
  function fit(list){
    const last=new Map(), dead=new Set(), plan=[]
    function visit(i){
      if(i===list.length)return true
      const key=[i,...packs.map(p=>last.get(p)?.id??'')].join('|')
      if(dead.has(key))return false
      const c=list[i]
      for(const pack of c.allowed){
        const prev=last.get(pack)
        const ready=prev?prev.end+m[prev.exit+c.enter]:0
        if(ready>c.start)continue
        last.set(pack,c)
        plan.push({cue:c.id,pack,start:c.start,end:c.end,from:prev?.id??null,ready,slack:prev?c.start-ready:null})
        if(visit(i+1))return true
        plan.pop()
        if(prev)last.set(pack,prev);else last.delete(pack)
      }
      dead.add(key)
      return false
    }
    return visit(0)?plan:null
  }
  const initial=fit(ordered)
  if(initial)return {delay:0,conflict:[],plan:initial}
  let core=ordered
  for(const c of ordered){
    const reduced=core.filter(x=>x!==c)
    if(!fit(reduced))core=reduced
  }
  const conflict=core.map(c=>c.id)
  for(let d=1;d<=slip.max;d++){
    const shifted=ordered.map(c=>c.id===slip.id?{...c,start:c.start+d,end:c.end+d}:c)
    shifted.sort((a,b)=>a.start-b.start||a.id.localeCompare(b.id,'en'))
    const plan=fit(shifted)
    if(plan)return {delay:d,conflict,plan}
  }
  return {delay:null,conflict,plan:null}
}
