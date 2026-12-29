import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {skyAt} from '../src/town/daylight.ts'
import {shallows,swimming} from '../src/town/swimming.ts'

const time=hour=>Date.UTC(2026,5,1,hour-9)
test('한국 시간에 맞춰 저녁빛과 가로등이 바뀌고 자정을 부드럽게 지난다',()=>{
 const day=skyAt(time(12),'맑음','spring')
 const dusk=skyAt(time(18),'맑음','spring')
 const night=skyAt(time(21),'맑음','spring')
 assert.equal(day.hour,12)
 assert.equal(day.lamps,0)
 assert.equal(night.lamps,1)
 assert.ok(dusk.amber>.7&&dusk.lamps>0&&dusk.lamps<1)
 assert.ok(day.sun>dusk.sun&&dusk.sun>night.sun)
 for(const k of ['sun','fill','lamps','shade','amber']){
  let prev=skyAt(time(0),'맑음','spring')[k]
  for(let j=1;j<=1440;j++){
   const curr=skyAt(time(0)+j*60000,'맑음','spring')[k]
   assert.ok(Number.isFinite(curr)&&curr>=0&&Math.abs(curr-prev)<.05)
   prev=curr
  }
 }
})
test('학급 예시 날씨에 따라 강수와 구름이 달라지고 부정 표현은 건너뛴다',()=>{
 const sky=msg=>skyAt(time(12),msg,'summer')
 for(const msg of ['비 · 22℃','굵은 소나기','장맛비와 호우','가랑비','비가 와요','봄비','☔']){
  assert.equal(sky(msg).rain,true,msg)
  assert.equal(sky(msg).snow,false,msg)
 }
 for(const msg of ['함박눈','눈 내림','폭설','🌨']){
  assert.equal(sky(msg).rain,false,msg)
  assert.equal(sky(msg).snow,true,msg)
 }
 for(const msg of ['맑음 · 낮 18℃','비 없음','눈이 그침','눈부신 햇살','한파 대비','비슷한 기온','비가 그친 뒤 맑음','눈 안 옴','']){
  assert.ok(!sky(msg).rain&&!sky(msg).snow,msg)
 }
 assert.ok(sky('맑음').shade>sky('구름 많음').shade&&sky('흐림').sun>sky('장대비').sun)
})

test('호수의 어미와 새끼 경로가 섬과 육지, 다리, 차도, 산책로에 닿지 않는다',async()=>{
 const fetch=globalThis.fetch,location=globalThis.location
 globalThis.location={search:'?room=stars'}
 globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL('../public'+path,import.meta.url),'utf8'))})
 try{
  const {getData,inside}=await import('../src/town/map.ts')
  const {Walking}=await import('../src/town/walk.ts')
  const data=await getData(),walk=new Walking(data)
  const lakes=data.features.filter(f=>f.layer==='lake')
  assert.ok(shallows.length>0)
  for(let j=0;j<shallows.length;j++)for(let a=0;a<120;a++)for(let i=0;i<4;i++){
   const {x,z,yaw}=swimming(j,Math.PI*2*a/120,i)
   assert.ok(Number.isFinite(yaw))
   assert.ok(lakes.some(f=>inside(f.xy,x,z)&&!f.holes?.some(q=>inside(q,x,z))))
   assert.ok(!walk.solid.bridge.contains(x,z,.48)&&!walk.solid.road.contains(x,z,.46)&&!walk.preferred.contains(x,z,.35))
  }
 }finally{
  globalThis.fetch=fetch
  if(location===undefined)delete globalThis.location
  else globalThis.location=location
 }
})
