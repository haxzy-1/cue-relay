import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {buildSync} from 'esbuild'
import assert from 'node:assert/strict'

const file=name=>fileURLToPath(new URL(name,import.meta.url))
const raw=name=>readFileSync(file(name))
const text=name=>raw(name).toString('utf8').replaceAll('\r\n','\n')
const read=name=>JSON.parse(text(name))
const dist=resolve(process.argv[2],'packages/core/dist')
const app=buildSync({absWorkingDir:file('.'),entryPoints:['page.mjs'],bundle:true,
  minify:true,platform:'browser',target:'es2022',write:false,format:'iife',
  alias:{'staging-core':resolve(dist,'index.js'),'staging-sha':resolve(dist,'utils/sha256.js')}
}).outputFiles[0].text
const data={
  questions:read('questions.json').questions,
  rehearsal:{...read('Rehearsal.json'),image:raw('prior.v5').toString('base64')},
  performance:{...read('Performance.json'),image:raw('../proof/house.v5').toString('base64')}
}
const html=text('page.template')
  .replace('/*LICENSE*/',()=>text('../NOTICE').replace('6.2.7','6.2.8 (staging e8eefcfa)')+'\n'+text('../LICENSE'))
  .replace('/*DATA*/',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
  .replace('/*APP*/',()=>app)
if(process.argv.includes('--check'))assert.ok(html===text('../audit.html'),'Rebuild audit.html')
else writeFileSync(file('../audit.html'),html)
