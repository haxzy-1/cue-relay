import {normalize,plan,report} from './planner.mjs'
import {inspect,readCard} from './replay.mjs'

const proof={...model,bytes:Uint8Array.from(atob(model.image),c=>c.charCodeAt(0))}
model.rules={}
for(const call of ['evening','matinee']){
  model.rules[call]=readCard(proof.bytes,proof.pin,proof.raw[call],proof.cites[call],call)
}
const $=id=>document.getElementById(id)
let sheet=normalize(model.input),call='evening',missing=null,decision
const names=ids=>ids.join(' · ')
const label={ready:'On time',proposal:'Proposed',blocked:'Blocked',inconclusive:'Search limit'}
const cap=s=>s[0].toUpperCase()+s.slice(1)
function draw(rows) {
  $('plot').hidden=$('legend').hidden=!rows
  if(!rows)return
  const start=Math.min(...rows.map(c=>c.start)),end=Math.max(...rows.map(c=>c.end))
  const step=[1,2,3,4,5,10,15,20,30,60,120,240,360].find(s=>s*6>=end-start)
  const span=step*Math.ceil((end-start)/step)
  const pct=n=>(100*n/span)+'%'
  const width=(s,e)=>'left:'+pct(s-start)+';width:'+pct(e-s)
  let axis=''
  for(let n=0;n<=span;n+=step)axis+='<span style="left:'+pct(n)+'">'+(start+n)+'</span>'
  $('plot').innerHTML='<div class="axis">'+axis+'</div>'+sheet.packs.filter(p=>p!==missing).map(pack=>{
    let html='<div class="track"><div class="lane">Mic '+pack+'</div>'
    for(const c of rows.filter(c=>c.pack===pack)){
      if(c.from){
        const prev=rows.find(r=>r.cue===c.from)
        html+='<div class="transfer" style="'+width(prev.end,c.ready)+'"></div>'
      }
      const title=c.cue+' '+c.start+'–'+c.end
      html+='<div title="'+title+'" class="block '+(c.delay?'changed':'')+'" style="'+width(c.start,c.end)+'"><b>'+c.cue+'</b>'+
        ((c.end-c.start)/span>.155&&c.cue.length<9?'<span>'+c.start+'–'+c.end+'</span>':'')+'</div>'
    }
    return html+'</div>'
  }).join('')
}
function render(){
  $('comparison').hidden=true
  const card=model.rules[call],m=card.rule.minutes
  decision=report(sheet,card,missing)
  trial('original')
  const r=decision.result,rows=r.schedule
  for(const c of ['evening','matinee'])$(c).setAttribute('aria-pressed',String(call===c))
  $('eyebrow').textContent=cap(call)+' · '+(missing?'Mic '+missing+' offline':'Full kit')+' · '+sheet.cues.length+' cues'
  $('headline').textContent=({ready:'Every cue fits as written',proposal:'Delay '+r.moved+' cue'+(r.moved===1?'':'s')+' by '+r.minutes+' min total',blocked:'No plan fits the allowed delays',inconclusive:'Search limit reached'})[r.status]
  draw(rows)
  const changes=rows?.filter(c=>c.delay)??[]
  let note=''
  if(r.status==='blocked')note='Even with all permitted delays, these cues cannot fit together: <b>'+names(r.blockers)+'</b>. Removing any one from this group makes the rest of the group feasible.'
  if(r.status==='inconclusive')note='The search stopped at '+r.limit+' nodes. Feasibility is unknown. Try fewer cues or tighter limits.'
  if(r.status==='proposal')note='At the original times, this group cannot fit: <b>'+names(r.conflict)+'</b>. '+
    changes.map(c=>'Move <b>'+c.cue+'</b> from '+(c.start-c.delay)+'–'+(c.end-c.delay)+' to <b>'+c.start+'–'+c.end+'</b>.').join(' ')
  if(rows){
    const focus=changes.find(c=>c.from)??rows.find(c=>c.route==='RL')??rows.find(c=>c.from)
    if(focus){
      const prev=rows.find(c=>c.cue===focus.from)
      note+=' '+prev.cue+' returns mic '+focus.pack+' at '+prev.end+'. The '+focus.route.split('').join(' → ')+' handoff takes '+m[focus.route]+' min, so it reaches '+focus.cue+' at '+focus.ready+'.'
    }else note+=' Each cue has its own mic.'
  }
  $('note').innerHTML=note
  $('sheetTitle').textContent=rows?'Run sheet':'Original cues'
  $('summary').textContent=rows?(r.minutes?'Minimum total delay, then fewest cues moved. Crew approval required.':'No timing changes needed.')+' Slack is spare time after transfer.':'Check eligible mics and delay limits in Edit cues.'
  const columns=rows?['Cue','Mic','On stage','Delay','From','Ready','Slack']:['Cue','Eligible','On stage','Wings','Max delay']
  const cells=rows?rows.map(c=>[c.cue,c.pack,c.start+'–'+c.end,c.delay?'<span class="tag proposal">+'+c.delay+'</span>':'—',c.from??'—',c.ready??'—',c.slack??'—']):
    sheet.cues.map(c=>[c.id,c.allowed.join(', '),c.start+'–'+c.end,c.enter+' → '+c.exit,c.max])
  $('schedule').innerHTML='<table><thead><tr>'+columns.map(s=>'<th>'+s+'</th>').join('')+'</tr></thead><tbody>'+
    cells.map(v=>'<tr>'+v.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
  const drills=$('drills')
  drills.replaceChildren()
  for(const p of [null,...sheet.packs]){
    const d=p===missing?r:plan(sheet,card.rule,p)
    const btn=document.createElement('button')
    btn.className='row scenario'
    btn.setAttribute('aria-pressed',String(p===missing))
    btn.innerHTML='<span>'+(p?'Without '+p:'Full kit')+'</span><span class="tag '+d.status+'">'+
      (d.minutes?'+'+d.minutes+' min':label[d.status])+'</span>'
    btn.onclick=()=>{missing=p;render();drills.children[p?sheet.packs.indexOf(p)+1:0].focus({preventScroll:true})}
    drills.append(btn)
  }
  $('source').innerHTML='<p><strong>'+cap(call)+'</strong> · exit → entrance, in minutes</p><p>'+
    Object.entries(m).map(([k,n])=>k[0]+' → '+k[1]+' &nbsp; <b>'+n+'</b>').join(' &nbsp; · &nbsp; ')+
    '</p><p>Query <code>relay'+call+'</code> · Bundle <code>'+card.cite.bundleSha256+'</code></p>'+
    '<p>Image SHA-256 <code>'+card.cite.pack.byteSha256+'</code></p>'
}
function update(input,example='custom'){
  sheet=normalize(input)
  missing=null
  $('alert').hidden=true
  $('sample').value=example
  render()
}
for(const c of ['evening','matinee'])$(c).onclick=()=>{call=c;render()}
$('sample').onchange=e=>update(model[e.target.value],e.target.value)
$('import').onclick=()=>$('file').click()
$('file').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  try{
    if(file.size>65536)throw Error('File exceeds 64 KiB')
    update(JSON.parse(await file.text()))
  }catch(error){
    $('alert').textContent='Could not load sheet. '+error.message
    $('alert').hidden=false
  }finally{e.target.value=''}
}
function save(name,data){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data,null,2)+'\n'],{type:'application/json'}))
  a.download=name+'.json'
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),2000)
}
function trial(mode,submitted=decision){
  let raw=proof.raw[call]
  if(mode==='swap')raw=proof.raw[call==='evening'?'matinee':'evening']
  if(mode==='trim'){
    const copy=JSON.parse(raw)
    copy.receipt.queryResult.hits=[]
    raw=JSON.stringify(copy)
  }
  if(mode==='editPlan'){
    const result={...decision.result}
    if(result.schedule){
      result.schedule=result.schedule.map((row,i)=>i?row:{...row,start:row.start+1})
    }else result.status='ready'
    submitted={...decision,result}
  }
  const outcome=inspect(proof,call,sheet,missing,submitted,raw)
  const buttons=$('trials').querySelectorAll('button')
  for(const button of buttons)button.setAttribute('aria-pressed',String(button.id===mode))
  $('editPlan').textContent=decision.result.schedule?'Change a start time':'Claim ready'
  const verdict=$('verdict')
  verdict.className='tag'+(outcome.ok?'':' blocked')
  verdict.textContent=(mode==='file'?'Your file · ':'')+(outcome.ok?'Match':'Rejected')
  $('stages').replaceChildren()
  for(const [i,title] of ['Receipt','Performance','Decision'].entries()){
    const item=document.createElement('li'),heading=document.createElement('strong')
    const failed=i===outcome.steps.length
    item.className=outcome.steps[i]?'pass':failed?'stop':''
    heading.textContent=(outcome.steps[i]?'✓ ':failed?'× ':'– ')+title
    item.append(heading,outcome.steps[i]??(failed?outcome.reason:'Skipped'))
    $('stages').append(item)
  }
  return outcome
}
for(const btn of $('trials').querySelectorAll('button')){
  btn.onclick=()=>trial(btn.id)
}
$('compare').onclick=()=>$('returned').click()
$('returned').onchange=async e=>{
  const file=e.target.files[0]
  if(!file)return
  const line=$('comparison')
  try{
    trial('original')
    if(file.size>65536)throw Error('File exceeds 64 KiB')
    const returned=JSON.parse(await file.text())
    const result=trial('file',returned)
    if(!result.ok)throw Error(result.reason)
    line.className='muted'
    line.textContent='Match. Verified the receipt and recomputed the decision using the current sheet, performance and outage.'
  }catch(error){
    line.className='error'
    line.textContent='Decision rejected. '+error.message
  }finally{line.hidden=false;e.target.value=''}
}
$('download').onclick=()=>save('decision-'+call+(missing?'-without-'+missing:''),decision)
$('save').onclick=()=>save('sheet',sheet)
$('print').onclick=()=>window.print()
const list=s=>s.split(',').map(p=>p.trim())
function addRow(c){
  const tr=document.createElement('tr')
  for(const [key,title] of Object.entries({id:'Cue ID',start:'Start',end:'End',enter:'Entrance',exit:'Exit',allowed:'Eligible mics',max:'Max delay'})){
    const wing=['enter','exit'].includes(key)
    const el=document.createElement(wing?'select':'input')
    if(wing)el.innerHTML='<option>L</option><option>R</option>'
    if(['start','end','max'].includes(key)){
      el.type='number';el.min=0;el.max=key==='max'?30:1440
    }
    el.required=true
    el.setAttribute('aria-label',title)
    el.value=c[key]
    tr.insertCell().append(el)
  }
  const remove=document.createElement('button')
  remove.type='button';remove.textContent='×';remove.setAttribute('aria-label','Remove cue')
  remove.onclick=()=>{tr.remove();$('add').disabled=false}
  tr.insertCell().append(remove)
  $('fields').append(tr)
  $('add').disabled=$('fields').rows.length>=12
}
$('edit').onclick=()=>{
  $('packs').value=sheet.packs.join(',')
  $('fields').replaceChildren()
  sheet.cues.forEach(addRow)
  $('problem').textContent=''
  $('editor').showModal()
}
$('add').onclick=()=>addRow({id:'',start:0,end:1,enter:'L',exit:'L',allowed:$('packs').value,max:0})
$('cancel').onclick=()=>$('editor').close()
$('form').onsubmit=e=>{
  e.preventDefault()
  try{
    const cues=Array.from($('fields').rows,tr=>{
      const [id,start,end,enter,exit,allowed,max]=Array.from(tr.querySelectorAll('input,select'),el=>el.value.trim())
      return {id,start:+start,end:+end,enter,exit,allowed:list(allowed),max:+max}
    })
    update({packs:list($('packs').value),cues})
    $('editor').close()
  }catch(error){$('problem').textContent=error.message}
}
render()
