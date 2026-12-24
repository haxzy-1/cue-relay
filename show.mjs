import {readFileSync,writeFileSync} from 'node:fs'
import {check} from './solver.mjs'
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8')
const data=file=>JSON.parse(read(file))
const model={input:data('call.json'),rules:{}}
for(const call of ['matinee','evening']){
  const {rule,decision}=data('proof/'+call+'.replay.json')
  const cite=data('proof/'+call+'.cite.json')
  model.rules[call]={rule,cite,decision}
  const result=check(model.input,rule)
  console.log(call,result.delay===0?'as written':'propose +'+result.delay+' min',result.conflict)
  console.table(result.plan)
}
const html=read('desk.template').replace('/*DATA*/',()=>JSON.stringify(model).replaceAll('<','\\u003c'))
  .replace('/*SOLVER*/',()=>read('solver.mjs').replaceAll('export function','function'))
const dest=new URL('index.html',import.meta.url)
if(process.argv.includes('--check')){
  if(read('index.html')!==html)throw Error('Run node show.mjs to refresh the desk')
}else writeFileSync(dest,html)

