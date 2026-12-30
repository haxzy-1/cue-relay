import {readFileSync,writeFileSync} from 'node:fs'
import {check} from './solver.mjs'
import {plan} from './planner.mjs'
import assert from 'node:assert/strict'
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8').replaceAll('\r\n','\n')
const data=file=>JSON.parse(read(file))
const model={input:data('call.json'),cascade:data('cascade.json'),rules:{}}
for(const call of ['matinee','evening']){
  const {rule,decision}=data('proof/'+call+'.replay.json')
  const cite=data('proof/'+call+'.cite.json')
  model.rules[call]={rule,cite}
  assert.deepEqual(check(model.input,rule),decision)
  assert.equal(plan(model.input,rule).minutes,decision.delay)
}
const solver=['solver.mjs','planner.mjs'].map(read).join('\n')
  .replace(/^import .*$/gm,'').replaceAll('export function','function')
const html=read('desk.template')
  .replace('/*DATA*/',()=>JSON.stringify(model).replaceAll('<','\\u003c'))
  .replace('/*SOLVER*/',()=>solver)
  .replace('/*APP*/',()=>read('desk.js'))
const dest=new URL('index.html',import.meta.url)
if(process.argv.includes('--check')){
  assert.ok(read('index.html')===html,'Run node show.mjs to refresh the desk')
}else writeFileSync(dest,html)
