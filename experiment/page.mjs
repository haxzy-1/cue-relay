import {mountKnowledgeImageV5,verifyKnoloReceiptBundleV1} from 'staging-core'
import {sha256Hex} from 'staging-sha'

const $=id=>document.getElementById(id)
const hash=text=>'sha256-'+sha256Hex(new TextEncoder().encode(text))
const answerHash=text=>hash(text.replace(/\r\n?/g,'\n'))
const rule=text=>JSON.parse(text.split('\n').find(line=>line.startsWith('{'))).minutes.RL
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
function requireMatch(ok){if(!ok)throw Error('Unexpected result or receipt')}

// Only for this fixed, single-pack, caller-redacted fixture. The general
// CLI takes independently supplied questions and images for each side.
function inspect(data,edit){
  const image=Uint8Array.from(atob(data.image),ch=>ch.charCodeAt(0))
  const mounted=mountKnowledgeImageV5(image)
  return sample.questions.map((q,index)=>{
    const row=structuredClone(data.results[index])
    const {bundle,binding}=row.evidence
    const info=verifyKnoloReceiptBundleV1(bundle,image,{strict:true})
    const receipt=bundle.receipt
    requireMatch(info.ok && info.integrity==='record-and-replay' &&
      info.verificationLevel==='record-digest' && info.decision==='allow' &&
      info.redactedCaller && info.principal==='box:reader' && receipt.imageId==='eval' &&
      info.stateRoot===data.system.pack.stateRoot && info.byteSha256===data.system.pack.byteSha256 &&
      q.question===receipt.query && row.question===q.question && row.id===q.id &&
      same(row.receiptIds,[info.receiptId]))
    const sources=new Set()
    const returned=receipt.returned.map(({objectId,start,end})=>{
      const object=mounted.objects.find(o=>o.id===objectId)
      requireMatch(object && start===0 && end>0 && end<=object.bytes.length)
      sources.add(object.meta.path)
      return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(object.bytes.subarray(start,end))
    }).join('\n')
    const digest=hash(JSON.stringify(bundle,null,2)+'\n')
    requireMatch(binding.version==='knolo-verified-answer-v2' &&
      binding.bundleSha256===digest && same(binding.pack,bundle.pack) &&
      same(binding.bundles,[{bundleSha256:digest,pack:bundle.pack}]) &&
      same(binding.receipts,[{receiptId:info.receiptId,receiptSha256:receipt.recordDigest.slice(7)}]) &&
      binding.answerSha256===answerHash(row.answer))
    if(q.id==='evening' && edit){
      row.answer=row.answer.replace('"RL":3','"RL":4')
      // Model a newly issued binding for the edited text. The CLI replay
      // exercises receipt cite and cite --verify-answer in separate processes.
      binding.answerSha256=answerHash(row.answer)
    }
    const bound=binding.answerSha256===answerHash(row.answer)
    const exact=row.answer===returned && row.abstained===(receipt.returned.length===0) &&
      same(row.citations,[...sources])
    const correct=q.abstain?row.abstained:!row.abstained && row.answer.includes(q.expectedAnswer)
    return {correct,exact,bound,returned,answer:row.answer,binding,receiptId:info.receiptId}
  })
}
function render(mode){
  const data=mode==='updated'?sample.performance:sample.rehearsal
  const rows=inspect(data,mode==='edited')
  const evening=rows[1]
  const source=rule(evening.returned),answer=rule(evening.answer)
  const score=rows.filter(r=>r.correct).length,verified=rows.every(r=>r.exact && r.bound)
  for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(b.dataset.mode===mode))
  $('score').textContent=score+' / '+rows.length
  $('verdict').textContent=verified?'Verified':'Rejected'
  $('verdict').className=verified?'pass':'fail'
  $('binding').textContent=rows.every(r=>r.bound)?'Matches':'Mismatch'
  $('result').textContent=!verified?
    'The answer earns full credit, but its receipt returns a '+source+'-minute crossing. The answer says '+answer+'.':
    score===rows.length?'The scenery change is in the source. All three answers match the performance key and the retrieved evidence.':
    'The rehearsal card still allows a three-minute crossing. The answer matches its source and misses the new performance rule.'
  $('edition').textContent=data.system.label+' image'
  for(const [id,n] of [['source',source],['answer',answer]]){
    $(id).style.width=(100*n/5)+'%'
    $(id).textContent=n+' min · ready at '+(8+n)
  }
  $('answer').className=evening.exact?'':'mismatch'
  for(const [i,r] of rows.entries()){
    for(const [key,ok,yes,no] of [['grade',r.correct,'Correct','Wrong'],['match',r.exact,'Match','Mismatch']]){
      const node=$(key+i)
      node.textContent=ok?yes:no
      node.className=ok?'pass':'fail'
    }
  }
  $('raw').textContent=JSON.stringify({receiptId:evening.receiptId,source:evening.returned,
    answer:evening.answer,binding:evening.binding},null,2)
}
try{
  for(const b of document.querySelectorAll('[data-mode]'))b.onclick=()=>render(b.dataset.mode)
  render('edited')
}catch(e){
  document.querySelector('main').textContent='Could not verify the bundled evidence. '+e.message
}
