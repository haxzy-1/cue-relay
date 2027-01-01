// Exercise the published web logic against the pinned PR in a separate process.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {verifyFiles,choose} from './logic.mjs'

const checkout=resolve(process.argv[2]??'../knolo-select')
const cli=resolve(checkout,'packages/cli/bin/knolo.mjs')
const file=name=>fileURLToPath(new URL(name,import.meta.url))
const fixture=name=>resolve(checkout,'examples/windows-node-ci-pack/verification',name)
assert.deepEqual(readFileSync(file('receipt-select.mjs')),readFileSync(resolve(checkout,'packages/cli/bin/receipt-select.mjs')))
function compare(pack,inputs){
  const verified=verifyFiles(readFileSync(pack),inputs.map(f=>readFileSync(f)))
  const {ranges}=verified
  for(const request of [ranges,...ranges.map(r=>[r])]){
    const args=[cli,'receipt','select',...inputs,'--pack',pack,...request.flatMap(r=>['--span',r])]
    const expected=JSON.parse(execFileSync(process.execPath,args,{encoding:'utf8'}))
    assert.deepEqual(choose(verified,request),expected)
  }
  console.log(ranges.length+1,'manifest comparisons passed for',verified.pack.stateRoot)
}
const inputs=['matinee','evening','both'].map(c=>file('../proof/'+c+'.receipt.json'))
compare(file('../proof/house.v5'),inputs.slice(0,2))
compare(file('../proof/house.v5'),inputs)
compare(fixture('skills.v5'),[fixture('search.receipt.json')])
