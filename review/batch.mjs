// Measure which parts of a real four-search audit a reviewer needs.
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {existsSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {search} from '../tools.mjs'
import {verifyFiles,choose} from './logic.mjs'

const cli=resolve(process.argv[2]??'../knolo-select','packages/cli/bin/knolo.mjs')
const proof=name=>fileURLToPath(new URL('../proof/'+name,import.meta.url))
const pack=proof('house.v5')
const json=file=>JSON.parse(readFileSync(file,'utf8'))
const dir=mkdtempSync(join(tmpdir(),'cue-batch-'))
const config=join(dir,'mount.json'),batch=join(dir,'export')
const receipt=(...args)=>JSON.parse(execFileSync(process.execPath,[cli,'receipt',...args],
  {cwd:dir,encoding:'utf8',timeout:30000,env:{...process.env,HOME:dir,USERPROFILE:dir}}))

try{
  writeFileSync(config,JSON.stringify({agentId:'box',auditDir:join(dir,'audit'),mounts:[{
    ...json(proof('pin.json')),id:'skills',path:pack,policyPath:proof('policy.json'),
    principal:'box:reader',agents:['box']
  }]}))
  const queries=['relaymatinee','relayevening','prompt desk','relaycover']
  for(const query of queries)await search(config,query)
  receipt('export','--all','--config',config,'--redact','--out',batch)
  const manifest=json(join(batch,'manifest.json'))
  assert.equal(manifest.exportedCount,queries.length)
  const paths=manifest.entries.map(entry=>{
    assert.match(entry.file,/^qr_[a-f0-9]{24}\.receipt\.json$/)
    return join(batch,entry.file)
  })
  const raw=paths.map(file=>readFileSync(file))
  const verified=verifyFiles(readFileSync(pack),raw)
  assert.deepEqual(verified.candidates.map(f=>f.bundleSha256),manifest.entries.map(e=>e.bundleSha256))
  assert.deepEqual(verified.queries.slice().sort(),queries.slice().sort())
  const spans=['matinee','evening'].map(call=>{
    const r=json(proof(call+'.receipt.json')).receipt.returned[0]
    return r.objectId+':'+r.start+':'+r.end
  })
  const args=spans.flatMap(span=>['--span',span])
  const total=raw.reduce((n,buf)=>n+buf.length,0)
  const all=choose(verified,spans)
  assert.deepEqual(all,receipt('select',...paths,'--pack',pack,...args))
  assert.equal(all.selected.length,1)
  assert.equal(verified.queries[all.selected[0].input-1],'prompt desk')

  // Caller redaction does not hide a question. Withhold the joint query.
  const allowed=new Set(verified.queries.flatMap((q,i)=>q==='prompt desk'?[]:[i]))
  const separate=choose(verified,spans,allowed)
  const result=receipt('select',...[...allowed].map(i=>paths[i]),'--pack',pack,...args)
  const hashes=selection=>selection.selected.map(f=>f.bundleSha256)
  assert.deepEqual(hashes(separate),hashes(result))
  assert.deepEqual(separate.selected.map(s=>verified.queries[s.input-1]).sort(),queries.slice(0,2).sort())
  assert.throws(()=>choose(verified,spans,new Set([verified.queries.indexOf('relaymatinee')])),/No single/)
  assert.ok(existsSync(batch))
  assert.deepEqual(paths.map(file=>readFileSync(file)),raw)
  console.log('Full local batch:',paths.length,'files,',total,'receipt bytes.')
  console.log('Two requested passages:',all.selected.length,'file,',all.totalBytes,'bytes.')
  console.log('Joint query withheld:',separate.selected.length,'files,',separate.totalBytes,'bytes.')
  console.log('Withhold either remaining required receipt too: no cover. All original files unchanged.')
}finally{rmSync(dir,{recursive:true,force:true})}
