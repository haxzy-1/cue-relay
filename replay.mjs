import {mountKnowledgeImageV5,verifyKnoloReceiptBundleV1} from '@knolo/core'
import {sha256Hex} from './node_modules/@knolo/core/dist/utils/sha256.js'
import {ruleFrom} from './solver.mjs'
import {report} from './planner.mjs'

// Only compare JSON data. Keep array order, ignore object key order.
function same(a,b){
  if(a===b)return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
  const keys=Object.keys(a)
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]))
}
function requireThat(ok,reason){ if(!ok)throw Error(reason) }

// The trusted desk supplies the image pins, citations and current call.
// A returned decision is never allowed to supply any of them.
export function readCard(bytes,pin,raw,cite,call,steps=[]){
  const bundle=JSON.parse(raw)
  const info=verifyKnoloReceiptBundleV1(bundle,bytes)
  requireThat(info.ok && info.integrity==='record-and-replay' && info.decision==='allow' &&
    info.byteSha256===pin.sha256 && info.stateRoot===pin.stateRoot &&
    info.principal==='box:reader','Expected an allowed replay for the pinned image and reader')
  const r=bundle.receipt
  steps.push('Knolo replayed '+r.query+' and allowed the read-only query.')
  requireThat(['evening','matinee'].includes(call) && r.query==='relay'+call,
    'The receipt is valid for '+r.query+'. This desk requires relay'+call+'.')
  const digest='sha256-'+sha256Hex(new TextEncoder().encode(raw))
  requireThat(same(cite,{version:'knolo-verified-answer-v1',bundleSha256:digest,
    pack:{byteSha256:pin.sha256,stateRoot:pin.stateRoot}}),'Receipt differs from the pinned citation')
  const [hit]=r.queryResult.hits,[span]=r.returned
  requireThat(r.queryResult.hits.length===1 && r.returned.length===1 &&
    hit.kind==='chunk' && hit.objectId===span.objectId,'Expected one returned rule card')
  const object=mountKnowledgeImageV5(bytes).objects.find(o=>o.id===span.objectId)
  requireThat(object && span.start>=0 && span.end<=object.bytes.length,'Invalid card range')
  const excerpt=new TextDecoder('utf-8',{fatal:true}).decode(object.bytes.subarray(span.start,span.end))
  const rule=ruleFrom([{kind:hit.kind,excerpt}],call)
  steps.push('Matched '+call+' and read bytes ['+span.start+', '+span.end+'). R → L takes '+rule.minutes.RL+' min.')
  return {rule,cite}
}

export function inspect(proof,call,sheet,missing,submitted,raw=proof.raw[call]){
  const steps=[]
  try{
    const card=readCard(proof.bytes,proof.pin,raw,proof.cites[call],call,steps)
    const expected=report(sheet,card,missing)
    const fields={format:'file format',call:'performance',source:'Knolo citation',sheet:'cue sheet',result:'schedule or outage'}
    for(const [key,title] of Object.entries(fields)){
      requireThat(same(expected[key],submitted?.[key]),'Different '+title)
    }
    requireThat(same(expected,submitted),'Unexpected fields')
    steps.push('Recomputed the plan. All decision fields match.')
    return {ok:true,steps}
  }catch(error){
    return {ok:false,steps,reason:error.message}
  }
}
