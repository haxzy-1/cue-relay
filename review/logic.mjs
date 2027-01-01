import {verifyKnoloReceiptBundleV1} from '@knolo/core'
import {sha256Hex} from '../node_modules/@knolo/core/dist/utils/sha256.js'
import {parseSelection,coverage,minimumCover} from './receipt-select.mjs'

export function checkSizes(image,files){
  if(!image || image>16*1024*1024)throw Error('Choose one image up to 16 MiB.')
  if(!files.length || files.length>16 || files.some(n=>!n || n>512*1024))
    throw Error('Choose 1–16 query receipts, each up to 512 KiB.')
}

export function verifyFiles(image,files){
  checkSizes(image.byteLength,files.map(f=>f.byteLength))
  const ranges=new Set(),queries=[]
  let first
  const candidates=files.map((raw,i)=>{
    const invalid=why=>Error('Receipt '+(i+1)+' · '+why)
    let bundle,info
    try{
      bundle=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(raw))
      info=verifyKnoloReceiptBundleV1(bundle,image)
    }catch{
      throw invalid('Cannot replay this file against the image. Check the image, JSON and recorded hits.')
    }
    if(!info.ok || info.type!=='openclaw-knolo-query-v1' || info.integrity!=='record-and-replay' ||
      info.decision!=='allow')throw invalid('An allowed query with record-and-replay integrity is required.')
    if(info.redactedCaller!==true)throw invalid('Use a caller-redacted export.')
    first??=info
    if(info.principal!==first.principal)throw invalid('Different principal. Keep readers separate.')
    queries.push(bundle.receipt.query)
    const returned=bundle.receipt.returned
    for(const {objectId,start,end} of returned){
      if(end>start)ranges.add(objectId+':'+start+':'+end)
    }
    return {returned,bytes:raw.byteLength,bundleSha256:'sha256-'+sha256Hex(raw),redactedCaller:true}
  })
  return {queries,pack:{byteSha256:first.byteSha256,stateRoot:first.stateRoot},candidates,ranges:[...ranges]}
}

// Use the same parser, complete-range test, solver and result shape as PR 5018.
// Keep queries, local names, principals and excerpts out of the saved manifest.
export function choose({pack,candidates},lines,approved){
  if(!lines.length || lines.length>12)throw Error('Request 1–12 byte ranges.')
  const args=['input','--pack','local',...lines.flatMap(line=>['--span',line])]
  const {spans}=parseSelection(args)
  // Zero the masks so the original input numbers survive withholding.
  const options=candidates.map(({returned,bytes,bundleSha256,redactedCaller},i)=>({
    bytes,bundleSha256,redactedCaller,
    mask:approved && !approved.has(i)?0:coverage(spans,returned)
  }))
  const best=minimumCover(options,spans.length)
  if(!best){
    const missing=spans.flatMap((s,i)=>options.some(o=>o.mask&(1<<i))?[]:[i+1])
    throw Error('No single returned passage covers range '+missing.join(', ')+'.')
  }
  return {version:'knolo-receipt-selection-v1',pack,totalBytes:best.bytes,
    selected:best.indices.map(i=>{
      const {mask,...meta}=options[i]
      return {input:i+1,...meta,covers:spans.flatMap((s,b)=>mask&(1<<b)?[b+1]:[])}
    })}
}
