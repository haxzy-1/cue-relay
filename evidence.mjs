import {readFileSync as read, writeFileSync as write, mkdirSync, mkdtempSync, copyFileSync, existsSync, rmSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {run,search} from './tools.mjs'
import {check,ruleFrom} from './solver.mjs'

const base=fileURLToPath(new URL('.',import.meta.url))
const save=(p,obj)=>write(p,JSON.stringify(obj,null,2)+'\n')
const json=p=>JSON.parse(read(p,'utf8'))
const folder=mkdtempSync(join(tmpdir(),'cue-relay-'))
const dir=join(base,'proof')
const make=process.argv.includes('--build')
const image=join(dir,'house.v5')
const policy=join(dir,'policy.json')
const pinFile=join(dir,'pin.json')
try{
  await verify()
}finally{
  rmSync(folder,{recursive:true,force:true})
}
async function verify(){
  if(make){
    assert(!existsSync(dir),'Choose a clean checkout without proof/ when issuing a new pin')
    const config=join(folder,'box.json')
    for(const name of ['matinee','evening','practice','cover']){
      const card=join('src',name,'SKILL.md')
      mkdirSync(join(folder,'src',name),{recursive:true})
      copyFileSync(join(base,card),join(folder,card))
    }
    mkdirSync(join(folder,'managed'))
    run('box',folder,'init','--config',config,'--skills',join(folder,'src'),'--managed-skills',join(folder,'managed'),'--agent','publisher')
    const settings=json(config)
    for(const k of ['memory','transcripts','files'])assert.deepEqual(settings.scopes[k].roots,[])
    run('box',folder,'build','--config',config)
    const box=join(settings.output)
    const mount=json(join(box,'knolo-mcp-shared.json')).mounts[0]
    mkdirSync(dir)
    copyFileSync(mount.path,image)
    copyFileSync(mount.policyPath,policy)
    save(pinFile,{sha256:mount.sha256,stateRoot:mount.stateRoot})
  }
  const pin=json(pinFile)
  const config=join(folder,'mcp.json')
  save(config,{agentId:'box',auditDir:join(folder,'audit'),mounts:[{
    ...pin,id:'skills',path:image,policyPath:policy,principal:'box:reader',agents:['box']
  }]})
  const input=json(join(base,'call.json'))
  for(const call of ['matinee','evening']){
    const query='relay'+call
    const result=await search(config,query)
    const rule=ruleFrom(result.hits,call)
    const source=read(join(base,'src',call,'SKILL.md'),'utf8').split(/\r?\n/)[1]
    assert.deepEqual(rule,JSON.parse(source))
    const prefix=join(dir,call)
    const bundle=prefix+'.receipt.json'
    const fresh=join(folder,call+'.json')
    run('cli',folder,'receipt','export',result.receipts[0].receiptId,'--config',config,'--redact','--out',fresh)
    if(make)copyFileSync(fresh,bundle)
    for(const file of [fresh,bundle]){
      const info=JSON.parse(run('cli',folder,'receipt','verify',file,'--pack',image))
      assert.equal(info.ok,true)
      assert.equal(info.decision,'allow')
      assert.equal(info.stateRoot,pin.stateRoot)
      assert.equal(info.byteSha256,pin.sha256)
      const rec=json(file).receipt
      assert.equal(rec.query,query)
      assert.equal(rec.queryResult.hits.length,1)
      for(const key of ['resultRoot','planRoot'])assert.equal(rec.queryResult[key],result.hits[0][key])
      assert.equal(rec.queryResult.hits[0].objectId,result.hits[0].objectId)
      if(file===bundle){
        const cite=JSON.parse(run('cli',folder,'receipt','cite',file,'--pack',image))
        const replay={rule,object:result.hits[0].objectId,decision:check(input,rule)}
        for(const [ext,data] of Object.entries({verify:info,cite,replay})){
          const path=prefix+'.'+ext+'.json'
          if(make)save(path,data)
          else assert.deepEqual(data,json(path))
        }
        console.log(call,info.integrity,info.decision,'delay',replay.decision.delay,'min',cite.bundleSha256)
      }
    }
  }
  // A genuine receipt from the wrong call is still unacceptable for this cue.
  const wrong=await search(config,'relaymatinee')
  assert.throws(()=>ruleFrom(wrong.hits,'evening'),/wrong performance/)
  console.log('Cross-call substitution refused. Both portable receipts replayed.')
  // Rebuilding the offline selector also needs the two-card comparison.
  const comparison=await search(config,'prompt desk')
  const joint=join(dir,'both.receipt.json')
  const fresh=join(folder,'both.json')
  run('cli',folder,'receipt','export',comparison.receipts[0].receiptId,'--config',config,'--redact','--out',fresh)
  if(make)copyFileSync(fresh,joint)
  const originals=['matinee','evening'].map(c=>json(join(dir,c+'.receipt.json')).receipt.returned[0])
  for(const path of [fresh,joint]){
    const info=JSON.parse(run('cli',folder,'receipt','verify',path,'--pack',image))
    assert.deepEqual([info.ok,info.integrity,info.decision,info.stateRoot,info.byteSha256],
      [true,'record-and-replay','allow',pin.stateRoot,pin.sha256])
    const bundle=json(path)
    assert.equal(bundle.redacted.caller,true)
    assert.equal(bundle.receipt.query,'prompt desk')
    assert.deepEqual(new Set(bundle.receipt.returned),new Set(originals))
  }
  console.log('Fresh and saved joint receipts cover both original passages.')
}
