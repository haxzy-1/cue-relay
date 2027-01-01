import {checkSizes,choose} from './logic.mjs'
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('en-US')
const list=(node,items)=>node.replaceChildren(...items.map(text=>{
  const li=document.createElement('li')
  li.textContent=text
  return li
}))
const decode=b64=>Uint8Array.from(atob(b64),c=>c.charCodeAt(0))
let active,verified,names,manifest,generation=0
function reset(){
  for(const id of ['pair','joint'])$(id).setAttribute('aria-pressed','false')
  generation++
  active?.terminate()
  verified=manifest=null
  $('inventory').replaceChildren()
  $('winner').replaceChildren()
  $('available').textContent=$('spans').value=''
  $('save').disabled=true
  $('work').hidden=true
  $('progress').className='muted'
  $('progress').textContent='Replaying each receipt locally…'
}
function stop(message){
  reset()
  $('progress').className='error'
  $('progress').textContent=message
}
function solve(){
  manifest=null
  $('save').disabled=true
  $('winner').replaceChildren()
  $('weight').textContent=''
  try{
    const lines=$('spans').value.split(/\r?\n/).map(s=>s.trim()).filter(Boolean)
    const approved=new Set()
    $('inventory').querySelectorAll('input').forEach((box,i)=>{if(box.checked)approved.add(i)})
    if(!approved.size)throw Error('Choose the receipts you are willing to share below.')
    const result=choose(verified,lines,approved)
    const n=result.selected.length,b=result.totalBytes
    $('count').textContent=n+' of '+names.length+' files'
    $('weight').textContent=fmt(b)+' receipt bytes · '+lines.length+(lines.length===1?' range':' ranges')+' covered'
    list($('winner'),result.selected.map(s=>'#'+s.input+' '+names[s.input-1]+' · covers '+s.covers.join(', ')))
    manifest=result
    $('save').disabled=false
  }catch(error){
    $('count').textContent='No selection'
    $('weight').textContent=error.message
  }
}
function inventory(sampleMode){
  const entries=verified.candidates.map((item,i)=>{
    const li=document.createElement('li'),label=document.createElement('label')
    const box=document.createElement('input'),details=document.createElement('details')
    const summary=document.createElement('summary'),query=document.createElement('pre')
    box.type='checkbox'
    box.checked=sampleMode
    box.onchange=solve
    label.append(box,names[i])
    summary.textContent='Inspect query · '+fmt(item.bytes)+' bytes'
    query.textContent=verified.queries[i]
    details.append(summary,query)
    li.append(label,details)
    return li
  })
  $('inventory').replaceChildren(...entries)
}
function start(image,files,labels,sampleMode=false){
  const ticket=generation
  names=labels
  const url=URL.createObjectURL(new Blob([document.getElementById('engine').textContent],{type:'text/javascript'}))
  try{
    const worker=active=new Worker(url)
    const timer=setTimeout(()=>{
      if(generation===ticket && !verified)stop('Replay timed out. Try fewer or smaller files.')
    },15000)
    worker.onerror=()=>{if(generation===ticket)stop('Local replay failed. Check that your browser allows workers.')}
    worker.onmessage=({data})=>{
      clearTimeout(timer)
      worker.terminate()
      if(generation!==ticket)return
      if(data.error)return stop(data.error)
      verified=data.result
      $('progress').textContent=names.length+' verified · Allowed queries · Caller redacted'
      $('work').hidden=false
      $('hash').textContent=verified.pack.byteSha256
      $('root').textContent=verified.pack.stateRoot
      inventory(sampleMode)
      $('available').textContent=verified.ranges.join('\n')||'No nonempty returned ranges.'
      $('spans').value=verified.ranges.length>12?'':verified.ranges.join('\n')
      solve()
    }
    worker.postMessage({image,files})
  }finally{URL.revokeObjectURL(url)}
}
function demo(includeBoth){
  reset()
  $(includeBoth?'joint':'pair').setAttribute('aria-pressed','true')
  $('image').value=$('files').value=''
  const labels=['matinee','evening']
  if(includeBoth)labels.push('both')
  try{
    start(decode(sample.image),labels.map(k=>decode(sample[k])),labels.map(k=>k+'.receipt.json'),true)
  }catch(error){stop(error.message)}
}
$('pair').onclick=()=>demo(false)
$('joint').onclick=()=>demo(true)
$('spans').oninput=solve
$('save').onclick=()=>{
  if(!manifest)return
  const link=document.createElement('a')
  link.href=URL.createObjectURL(new Blob([JSON.stringify(manifest,null,2)+'\n'],{type:'application/json'}))
  link.download='selection.json'
  link.click()
  setTimeout(()=>URL.revokeObjectURL(link.href),1500)
}
async function load(){
  reset()
  const ticket=generation
  const image=$('image').files[0],files=[...$('files').files]
  if(!image || !files.length){
    $('progress').textContent='Choose both an image and its receipt files.'
    return
  }
  try{
    checkSizes(image.size,files.map(f=>f.size))
    const [pack,...raw]=await Promise.all([image,...files].map(async f=>new Uint8Array(await f.arrayBuffer())))
    if(ticket===generation)start(pack,raw,files.map(f=>f.name))
  }catch(error){if(ticket===generation)stop(error.message)}
}
$('image').onchange=$('files').onchange=load
demo(true)
