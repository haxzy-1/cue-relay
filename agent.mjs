// Recompute from the requested performance, never from the submitted report.
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import {isDeepStrictEqual as same} from 'node:util'
import {run,search} from './tools.mjs'
import {ruleFrom} from './solver.mjs'
import {report} from './planner.mjs'

const root=dirname(fileURLToPath(import.meta.url))
const path=name=>join(root,'proof',name)
const read=file=>JSON.parse(readFileSync(file,'utf8'))
function requireMatch(actual,expected,label){
  if(!same(actual,expected))throw Error('Mismatch in '+label)
}

export async function loadCard(call){
  if(!['evening','matinee'].includes(call))throw Error('Specify evening or matinee')
  const pin=read(path('pin.json')), pack=path('house.v5'), bundle=path(call+'.receipt.json')
  const work=mkdtempSync(join(tmpdir(),'cue-agent-'))
  try {
    const cli=verb=>JSON.parse(run('cli',work,'receipt',verb,bundle,'--pack',pack))
    const info=cli('verify')
    requireMatch([info.ok,info.integrity,info.decision,info.byteSha256,info.stateRoot],
      [true,'record-and-replay','allow',pin.sha256,pin.stateRoot],'verification')
    const cite=cli('cite')
    requireMatch(cite,read(path(call+'.cite.json')),'citation')
    const config=join(work,'mount.json')
    writeFileSync(config,JSON.stringify({agentId:'box',auditDir:join(work,'audit'),mounts:[{
      ...pin,id:'skills',path:pack,policyPath:path('policy.json'),principal:'box:reader',agents:['box']
    }]}))
    const query='relay'+call
    const {hits}=await search(config,query)
    const rule=ruleFrom(hits,call)
    const {queryResult:q,query:saved}=read(bundle).receipt
    requireMatch([saved,q.hits.length,q.hits[0].objectId,q.planRoot,q.resultRoot],
      [query,1,hits[0].objectId,hits[0].planRoot,hits[0].resultRoot],'retrieval')
    return {rule,cite}
  } finally {rmSync(work,{recursive:true,force:true})}
}

export function replay(sheet,card,missing,submitted){
  const expected=report(sheet,card,missing)
  requireMatch(submitted,expected,'decision file')
  return {ok:true,call:expected.call,status:expected.result.status,bundle:card.cite.bundleSha256}
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
  try {
    const [mode,call,sheet,file,...rest]=process.argv.slice(2)
    if(!['plan','check'].includes(mode)||!sheet||(mode==='check'&&!file)||rest.length>(mode==='check'?1:0))
      throw Error('Use plan CALL SHEET [MISSING] or check CALL SHEET REPORT [MISSING]')
    const input=read(sheet),card=await loadCard(call)
    const answer=mode==='plan'?report(input,card,file):replay(input,card,rest[0],read(file))
    console.log(JSON.stringify(answer,null,2))
  } catch(error){
    console.error(JSON.stringify({ok:false,error:error.message}))
    process.exitCode=1
  }
}
