import {harness,reset,quick,follow,depart,choose,walk,btn,read,waitState,delay} from './driver.mjs'
import assert from 'node:assert/strict'
const h=await harness('explore')
const {shot,open,state}=h
const count=Number(process.env.GS2_POINTS||2)
const approaches=[]
let p
try{
 const t=await open('teacher')
 await reset(t)
 p=await open('student')
 await quick(p)
 await p.keyboard.press('m');await shot(p,'map-before',470);await btn(p,'go:explore')
 await depart(p)
 for(let i=0;i<count;i++){
   let q=await follow(p,82000)
   q=await waitState(p,s=>s.trail&&!s.path.length&&!s.point)
   const start={x:q.hero.x,z:q.hero.z},mark=q.trail
   const meters=Math.hypot(start.x-mark.x,start.z-mark.z)
   assert.ok(meters>15&&meters<21,'자동 안내 종료 시 직접 탐색할 거리 확보')
   assert.ok(!q.photos.includes(mark.id),'이미 촬영한 지점으로 재안내 금지')
   const hint=await p.locator('#s-hint:visible').innerText()
   assert.ok(hint.includes('찾아요'),'마지막 방향 단서 표시')
   await shot(p,'look-'+i)
   console.log('탐색',mark.id,start,meters.toFixed(2)+'m',hint)
   await walk(p,mark,1.36,7200)
   q=await waitState(p,s=>!!s.point)
   assert.equal(q.point,mark.id)
   approaches.push({id:mark.id,start,meters,hint,finish:{x:q.hero.x,z:q.hero.z}})
   await h.save('approaches',approaches)
   await shot(p,'location-'+q.point)
   await p.keyboard.press('e')
   await p.locator('#s-receipt').waitFor({timeout:10000})
   assert.equal((await p.evaluate(()=>window.__gs2.read())).paused,false)
   await p.keyboard.press('r')
   await waitState(p,s=>s.photos.length===i+1&&s.paused)
   await shot(p,'record-'+q.point,510)
   await btn(p,'close')
   await delay(270)
 }
 await p.keyboard.press('m')
 await shot(p,'map-after',520);await btn(p,'close')
 await p.keyboard.press('i')
 await btn(p,'album');await shot(p,'album',410)
 const own=await state('student')
 const photos=Object.values(own.me.photos)
 assert.equal(photos.length,count)
 assert.equal(new Set(photos).size,count)
 assert.equal(new Set(approaches.map(q=>q.id)).size,count)
 console.log('관찰 기록',Object.keys(own.me.photos),photos.map(x=>x.length))
 console.log('완료',JSON.stringify((await read(p)).stats))
} catch(e){
 if(p){await shot(p,'failure');console.log('마지막 상태',JSON.stringify(await read(p)).slice(0,2100))}
 throw e
} finally{await h.close()}
