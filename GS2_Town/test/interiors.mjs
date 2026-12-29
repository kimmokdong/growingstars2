import assert from 'node:assert/strict'
import { specialDoors } from '../src/school/layout.ts'
import { harness, quick, choose, follow, waitState, walk, press } from './driver.mjs'

// test/one.mjs의 격리된 시연 학급에서 키보드 이동과 길 안내를 함께 검증한다.
const h=await harness('interiors')
try{
 const p=await h.open('student','who=s01')
 await quick(p)
 const enter=async(zone)=>{
  const before=await follow(p)
  assert.equal(before.spot?.to,zone)
  await press(p,'e')
  const after=await waitState(p,s=>s.unlocked&&s.zone===zone,12000)
  assert.equal(after.zone,zone)
  return after
 }
 await choose(p,'lab')
 await enter('hall')
 await h.shot(p,'hall')
 await enter('lab')
 await h.shot(p,'lab')
 await walk(p,{x:0,z:-4.35},.44,14000)
 await h.shot(p,'front')
 await choose(p,'gym')
 const labDoor=await enter('hall')
 assert.ok(Math.abs(labDoor.hero.z-specialDoors.find(d=>d.to==='lab').z)<.55)
 await h.shot(p,'lab-door')
 await enter('gym')
 await h.shot(p,'gym')
 await walk(p,{x:4,z:1},.48,20000)
 await h.shot(p,'court')
 await walk(p,{x:4,z:-15},.48,20000)
 await h.shot(p,'stage')
 await walk(p,{x:11,z:-15},.37,14000)
 await walk(p,{x:11,z:-19.29},.32,14000)
 await walk(p,{x:1,z:-19.29},.4,15000)
 await h.shot(p,'onstage')
 await choose(p,'desk')
 const gymDoor=await enter('hall')
 assert.ok(Math.abs(gymDoor.hero.z-specialDoors.find(d=>d.to==='gym').z)<.55)
 await h.shot(p,'gym-door')
 await enter('class')
 assert.equal((await follow(p)).prompt,'내 책상')
 await h.shot(p,'class')
 assert.deepEqual(h.errors,[])
 console.log('교실 → 복도 → 컴퓨터실 → 복도 → 실내체육관 → 복도 → 내 책상 왕복 통과')
}finally{await h.close()}
