import {readFileSync,writeFileSync} from 'node:fs'
import {check} from './solver.mjs'
import {plan} from './planner.mjs'
import {readCard} from './replay.mjs'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'

const file=name=>readFileSync(new URL(name,import.meta.url))
const read=name=>file(name).toString('utf8')
const data=name=>JSON.parse(read(name))
const bytes=file('proof/house.v5')
const model={input:data('call.json'),cascade:data('cascade.json'),
  image:bytes.toString('base64'),pin:data('proof/pin.json'),raw:{},cites:{}}
for(const call of ['matinee','evening']){
  const {rule,decision}=data('proof/'+call+'.replay.json')
  const cite=model.cites[call]=data('proof/'+call+'.cite.json')
  const raw=model.raw[call]=read('proof/'+call+'.receipt.json')
  assert.deepEqual(readCard(bytes,model.pin,raw,cite,call),{rule,cite})
  assert.deepEqual(check(model.input,rule),decision)
  assert.equal(plan(model.input,rule).minutes,decision.delay)
}
const app=buildSync({absWorkingDir:fileURLToPath(new URL('.',import.meta.url)),
  entryPoints:['desk.js'],bundle:true,platform:'browser',format:'iife',
  target:'es2022',minify:true,write:false,legalComments:'inline'}).outputFiles[0].text
const html=read('desk.template').replaceAll('\r\n','\n')
  .replace('/*LICENSE*/',()=>['NOTICE','LICENSE'].map(f=>read(f).replaceAll('\r\n','\n')).join('\n'))
  .replace('/*DATA*/',()=>JSON.stringify(model).replaceAll('<','\\u003c'))
  .replace('/*APP*/',()=>app)
const dest=new URL('index.html',import.meta.url)
if(process.argv.includes('--check')){
  assert.ok(read('index.html').replaceAll('\r\n','\n')===html,'Run node show.mjs to refresh the desk')
}else writeFileSync(dest,html)
