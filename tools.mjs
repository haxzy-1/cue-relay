import {spawn,execFileSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {once} from 'node:events'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {existsSync} from 'node:fs'
const base=dirname(fileURLToPath(import.meta.url))
function binary(tool) {
  const name=tool==='cli'?'knolo':'knolo-'+tool
  for(const dir of [base,dirname(base)]){
    const path=join(dir,'node_modules','@knolo',tool,'bin',name+'.mjs')
    if(existsSync(path))return path
  }
  throw Error('Run npm ci --ignore-scripts first')
}
export function run(tool,dir,...args) {
  return execFileSync(process.execPath,[binary(tool),...args],
    {cwd:dir,env:{...process.env,HOME:dir,USERPROFILE:dir},timeout:30000,encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim()
}
export async function search(config,query) {
  const dir=dirname(resolve(config))
  const child=spawn(process.execPath,[binary('mcp'),'--config',resolve(config)],{
    cwd:dir,env:{...process.env,HOME:dir,USERPROFILE:dir},stdio:['pipe','pipe','inherit']})
  const timer=setTimeout(()=>child.kill(),25000)
  const lines=createInterface({input:child.stdout})[Symbol.asyncIterator]()
  async function rpc(id,method,params) {
    child.stdin.write(JSON.stringify({jsonrpc:'2.0',id,method,params})+'\n')
    if(id===undefined)return
    for(;;){
      const next=await lines.next()
      if(next.done) throw Error('MCP server ended before reply')
      const msg=JSON.parse(next.value)
      if(msg.id!==id)continue
      if(msg.error || msg.result?.isError)throw Error(JSON.stringify(msg))
      return msg.result
    }
  }
  try{
    await rpc(1,'initialize',{protocolVersion:'2025-06-18',capabilities:{},clientInfo:{name:'cue-relay',version:'1.0'}})
    await rpc(undefined,'notifications/initialized',{})
    const result=await rpc(2,'tools/call',{name:'knolo_search',arguments:{query,limit:6}})
    return result.structuredContent??JSON.parse(result.content[0].text)
  } finally {
    child.stdin.end()
    if(child.exitCode===null)await once(child,'exit')
    clearTimeout(timer)
  }
}
