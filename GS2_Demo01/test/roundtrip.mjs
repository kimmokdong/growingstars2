import {harness,reset,quick,choose,depart,follow,read,press,delay,waitState,btn} from './driver.mjs'
import assert from 'node:assert/strict'

const h=await harness('roundtrip')
const t=await h.open('teacher')
await reset(t)
const points=[],routes=[]
const state=async (p,key)=>{
 const s=await waitState(p,v=>v.unlocked)
 points.push({key,zone:s.zone,x:s.hero.x,z:s.hero.z,seat:s.at,prompt:s.prompt,door:s.spot?.index})
 await h.shot(p,key,220)
 return s
}
let p
try{
 for(const [k,id] of ['s01','s06'].entries()){
  if(k){
    // 1번과 6번은 모두 앞줄이다. 두 번째 학생을 뒷문 옆 24번 좌석으로 옮긴 뒤 입장한다.
    await t.locator('[data-do=swap]').click()
    for(const person of ['s06','s24'])await t.locator('[data-do=seat][data-val='+person+']').click()
    await t.locator('#t-submit').click()
    await t.locator('#t-dialog').waitFor({state:'hidden'})
    assert.equal((await h.state()).seats[23],'s06')
  }
  p=await h.open('student','&who='+id)
  const a=await quick(p)
  const before=h.calls.length
  const start=await state(p,id+'-home')
  assert.equal(start.prompt,'내 책상')
  const door=await follow(p,13200)
  assert.equal(door.spot.kind,'door')
  await state(p,id+'-door')
  await press(p,'e',530)
  await waitState(p,s=>s.zone==='hall'&&s.unlocked)
  await state(p,id+'-hall')
  assert.equal((await follow(p,14200)).spot.kind,'yard')
  await press(p,'e',650);await waitState(p,s=>s.zone==='yard'&&s.unlocked,10000)
  await state(p,id+'-yard')
  await follow(p,26000)
  const middle=await state(p,id+'-out')
  assert.equal(middle.zone,'town')
  await choose(p,'desk')
  const dock=await follow(p,30200)
  await state(p,id+'-entrance')
  assert.equal(dock.zone,'yard')
  assert.equal(dock.prompt,'현관으로')
  await press(p,'e',530);await waitState(p,s=>s.zone==='hall'&&s.unlocked)
  await state(p,id+'-return')
  assert.equal((await follow(p,12800)).spot.kind,'door')
  await press(p,'e',520);await waitState(p,s=>s.zone==='class'&&s.unlocked)
  await state(p,id+'-inside')
  await follow(p,13800)
  const seat=await state(p,id+'-desk')
  assert.equal(seat.prompt,'내 책상')
  assert.equal(seat.at,a.at)
  await press(p,'e',300)
  await p.locator('.s-desk-panel:visible').waitFor()
  await h.shot(p,id+'-desk-panel')
  await press(p,'Escape',250)
  const events=h.calls.slice(before)
  assert.equal(events.some(e=>['home','finish','share','start'].includes(e.type)),false)
  const zones=events.filter(e=>e.type==='zone').map(e=>e.data.zone)
  assert.deepEqual(zones,['hall','yard','town','yard','hall','class'])
  routes.push({id,door:door.spot.index,seat:a.at,zones})
  await p.close();p=null
 }
 assert.equal(new Set(routes.map(r=>r.door)).size,2)
 const data=await h.state()
 assert.equal(data.logs.filter(v=>v.text.includes('완료')).length,0)
 assert.equal(data.shares.length,0)
 assert.deepEqual(h.errors,[])
 console.log('교문 왕복 검증',routes)
}catch(e){
 if(p){await h.shot(p,'failure');console.error(JSON.stringify(await read(p)).slice(0,1060))}
 throw e
}finally{await h.save('roundtrip',{routes,points,errors:h.errors});await h.close()}
