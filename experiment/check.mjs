// Reproduce the comparison and the misleading perfect score in separate processes.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'

const root=resolve(process.argv[2]??'../../kn-stage')
const cli=join(root,'packages/cli/bin/knolo.mjs')
const {createKnowledgeImageV5,mountKnowledgeImageV5}=await import(pathToFileURL(join(root,'packages/core/dist/index.js')))
const file=name=>fileURLToPath(new URL(name,import.meta.url))
const read=path=>JSON.parse(readFileSync(path,'utf8'))
const work=mkdtempSync(join(tmpdir(),'cue-eval-'))
const out=name=>join(work,name)
const questions=file('questions.json')
const current=file('../proof/house.v5'),prior=out('prior.v5')
const write=(name,value)=>writeFileSync(out(name),JSON.stringify(value,null,2)+'\n')
const run=(...args)=>spawnSync(process.execPath,[cli,...args],{
  cwd:work,timeout:30000,encoding:'utf8',env:{...process.env,HOME:work,USERPROFILE:work}
})
function success(...args){
  const response=run(...args)
  assert.equal(response.status,0,response.stderr)
  return JSON.parse(response.stdout)
}
function compare(before,after,dest,...flags){
  success('eval','compare','--questions',questions,'--before',before,'--after',after,
    '--out',dest,...flags)
  return read(out(dest+'/comparison.json'))
}

try {
  // Make a synthetic rehearsal edition. Both shows use the open passage.
  const objects=mountKnowledgeImageV5(readFileSync(current)).objects
  const cards=['matinee','evening'].map(call=>{
    const source=objects.find(o=>o.meta?.path==='src/matinee/SKILL.md')
    return {kind:'chunk',meta:{path:'src/'+call+'/SKILL.md'},
      bytes:Buffer.from(new TextDecoder().decode(source.bytes).replaceAll('matinee',call))}
  })
  const image=createKnowledgeImageV5({actor:'cue-rehearsal',policy:read(file('../proof/policy.json')),objects:cards})
  writeFileSync(prior,image.bytes)
  for(const [label,pack] of [['Rehearsal',prior],['Performance',current]]){
    success('eval','run','--questions',questions,'--pack',pack,'--with-evidence','--label',label,'--out',label+'.json')
  }
  function exercise(before,after,pack,prefix){
    const args=['--verify-before',pack,'--verify-after',current]
    const honest=compare(before,after,prefix+'honest',...args)
    assert.equal(honest.before.accuracy,2/3)
    assert.equal(honest.after.accuracy,1)
    assert.deepEqual(honest.changes.improved,['evening'])
    for(const row of honest.questions){
      for(const side of ['before','after'])assert.equal(row[side].evidence.status,'verified')
    }
    const copy=read(before)
    const row=copy.results.find(q=>q.id==='evening')
    assert.match(row.answer,/"RL":3/)
    row.answer=row.answer.replace('"RL":3','"RL":4')
    write(prefix+'query.json',row.evidence.bundle)
    writeFileSync(out(prefix+'answer.txt'),row.answer)
    row.evidence.binding=success('receipt','cite',prefix+'query.json','--pack',pack,'--strict','--answer',prefix+'answer.txt')
    write(prefix+'binding.json',row.evidence.binding)
    const check=success('receipt','cite','--verify-answer',prefix+'binding.json',
      '--answer',prefix+'answer.txt','--receipt',prefix+'query.json','--pack',pack)
    assert.equal(check.ok,true)
    write(prefix+'edited.json',copy)
    const claimed=compare(prefix+'edited.json',after,prefix+'scores')
    assert.equal(claimed.before.accuracy,1)
    assert.equal(claimed.questions[1].before.evidence.status,'unchecked')
    const failed=run('eval','compare','--questions',questions,'--before',prefix+'edited.json',
      '--after',after,'--out',prefix+'invalid',...args)
    assert.equal(failed.status,1)
    assert.match(failed.stderr,/before result 2: answer, abstention or citations differ/)
    assert.ok(!existsSync(out(prefix+'invalid')))
    console.log(prefix+' · honest 2/3 → 3/3. Edited 3/3 with a fresh v2 binding rejected. No report written.')
  }
  exercise(out('Rehearsal.json'),out('Performance.json'),prior,'fresh')
  const saved=['Rehearsal.json','Performance.json','prior.v5']
  if(process.argv.includes('--record')){
    for(const name of saved)writeFileSync(file(name),readFileSync(out(name)),{flag:'wx'})
  }
  exercise(...saved.map(file),'saved')
} finally {
  rmSync(work,{force:true,recursive:true})
}
