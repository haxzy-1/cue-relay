// Exercise the public CLI boundary as a second agent, including its exit codes.
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'

const work=mkdtempSync(join(tmpdir(),'cue-check-'))
const file=join(work,'returned.json')
function invoke(...args){
  const r=spawnSync(process.execPath,['agent.mjs',...args],{
    cwd:fileURLToPath(new URL('.',import.meta.url)),encoding:'utf8',timeout:60000
  })
  if(r.error)throw r.error
  if(r.status===0)return JSON.parse(r.stdout)
  assert.equal(r.status,1)
  assert.equal(r.stdout,'')
  assert.match(r.stderr,/Mismatch in decision file/)
  return {ok:false}
}
try{
  const issued=invoke('plan','evening','cascade.json','C')
  assert.deepEqual([issued.result.minutes,issued.result.moved],[3,2])
  function check(data,call='evening',missing='C'){
    writeFileSync(file,JSON.stringify(data))
    return invoke('check',call,'cascade.json',file,missing).ok
  }
  assert.equal(check(issued),true)
  assert.equal(check(issued,'matinee'),false)
  assert.equal(check(issued,'evening','A'),false)
  issued.result.schedule[2].start--
  assert.equal(check(issued),false)
  console.log('Returned proposal accepted. Wrong call, wrong outage and altered start rejected.')
}finally{rmSync(work,{recursive:true,force:true})}
