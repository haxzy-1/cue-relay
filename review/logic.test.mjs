import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import test from 'node:test'
import {checkSizes,choose,verifyFiles} from './logic.mjs'

const file=name=>readFileSync(new URL('../proof/'+name,import.meta.url))
const image=file('house.v5')
const files=['matinee','evening','both'].map(c=>file(c+'.receipt.json'))

test('two independent ranges, one joint search and no extra disclosure',()=>{
  const {ranges}=verifyFiles(image,files.slice(0,2))
  const result=choose(verifyFiles(image,files),ranges)
  assert.equal(result.totalBytes,files[2].byteLength)
  assert.deepEqual(result.selected.map(s=>s.input),[3])
  assert.deepEqual(result.selected[0].covers,[1,2])
  assert.doesNotMatch(JSON.stringify(result),/prompt desk|box:reader|qr_|matinee|evening/)
  assert.equal(choose(verifyFiles(image,files.slice(0,2)),ranges).totalBytes,files[0].byteLength+files[1].byteLength)
})
test('a valid cover cannot hide a broken trailing receipt',()=>{
  const bad=JSON.parse(files[1])
  bad.receipt.queryResult.hits=[]
  assert.throws(()=>verifyFiles(image,[files[2],Buffer.from(JSON.stringify(bad))]),/Receipt 2/)
  assert.throws(()=>verifyFiles(image,[files[2],Buffer.from([0xff])]),/Receipt 2/)
  assert.throws(()=>verifyFiles(image,[Buffer.from('{}')]),/Receipt 1/)
})
test('choose a single narrower range, reject missing, reversed or oversized requests',()=>{
  const data=verifyFiles(image,files)
  const id=data.ranges[0].split(':')[0]
  assert.deepEqual(choose(data,[id+':1:11']).selected.map(s=>s.input),[1])
  assert.throws(()=>choose(data,[id+':0:9999']),/No single/)
  assert.throws(()=>choose(data,[id+':9:8']),/Expected/)
  assert.throws(()=>choose(data,Array(13).fill(data.ranges[0])),/1–12/)
  assert.throws(()=>choose(data,[]),/1–12/)
})
test('limits apply before replay, including empty inputs',()=>{
  for(const [n,sizes] of [[1,[]],[0,[1]],[1,[0]],[1,[524289]],[16777217,[1]],[1,Array(17).fill(1)]]){
    assert.throws(()=>checkSizes(n,sizes))
  }
})

test('withholding a valid joint search preserves the original file positions and excludes query text',()=>{
  const data=verifyFiles(image,[files[0],files[2],files[1]])
  assert.equal(data.queries[1],'prompt desk')
  const separate=choose(data,data.ranges,new Set([0,2]))
  assert.deepEqual(separate.selected.map(s=>s.input),[1,3])
  assert.doesNotMatch(JSON.stringify(separate),/prompt desk|relaymatinee|relayevening/)
  assert.throws(()=>choose(data,data.ranges,new Set([0])),/No single/)
  assert.throws(()=>choose(data,data.ranges,new Set()),/No single/)
})
