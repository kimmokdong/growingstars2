import assert from 'node:assert/strict'
import {harness,quick,choose,follow,depart,btn,press,waitState} from './driver.mjs'

// test/one.mjs의 별도 시험 서버에서만 실행한다. 실시간 학급에 접속하지 않는다.
assert.ok(process.env.GS2_URL&&/^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.GS2_URL))
const h=await harness('face-refine/world')
try{
  const p=await h.open('student')
  await quick(p)
  const poses=[]
  const shot=async(name)=>{
    await h.shot(p,name,350)
    const state=await h.read(p)
    assert.equal(state.look.skin,1)
    poses.push({name,zone:state.zone,look:state.look,hero:state.hero,stats:state.stats})
  }
  await shot('class')
  await p.keyboard.press('p')
  await p.locator('.s-card-id .s-photo img').waitFor()
  await shot('id')
  await btn(p,'close')
  await waitState(p,s=>s.unlocked)
  await choose(p,'quest');await depart(p)
  await follow(p,55000)
  await press(p,'s',178)
  await shot('field')
  assert.deepEqual(h.errors,[])
  await h.save('world',poses)
  console.log(poses.map(s=>[s.name,s.stats.calls,s.stats.triangles]))
}finally{await h.close()}
