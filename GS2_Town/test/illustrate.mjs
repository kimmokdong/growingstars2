import {harness} from './driver.mjs'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
// 중간 산출물 미리보기 전용. 최종 목록과 해시는 catalog.mjs --emit으로 한꺼번에 확정한다.
const h=await harness('illustrate'),images=new Map()
try{
 const p=await h.open('assets-lab','&audit=1')
 await p.waitForFunction(()=>window.__catalog?.ids)
 for(const id of await p.evaluate(()=>window.__catalog.ids.filter(id=>/^(creature-|fish-|school-gift-fish)/.test(id)))){
  const q=await p.evaluate(id=>window.__catalog.inspect(id),id)
  assert(q.info.footprint.every(px=>px>18))
  images.set(id,Buffer.from(q.thumb.split(',')[1],'base64'))
  console.log(id,q.info.name,q.info.triangles,q.info.calls,q.info.footprint)
 }
 assert.deepEqual(h.errors,[])
}finally{await h.close()}
for(const [id,img] of images)await writeFile('public/catalog/'+id+'.webp',img)
