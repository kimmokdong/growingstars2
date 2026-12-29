import test from 'node:test'
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {createAvatar} from '../src/avatar/model.ts'
import {defaultLook} from '../src/avatar/options.ts'
import {knob} from '../src/avatar/angling.ts'
import {Cast,pools} from '../src/river/cast.ts'
import {fishBook} from '../src/river/species.ts'
import {riverFish} from '../server/session.mjs'

test('미끼는 던지기 전에만 고른다. 지렁이는 빠른 입질, 옥수수는 큰 개체와 강한 저항을 준다',()=>{
 const tryBait=i=>{
  const values=[.5,.22,.87]
  const c=new Cast(()=>{},()=>values.shift()??.5)
  c.select(2);c.chooseBait(i);c.press()
  c.chooseBait((i+1)%3)
  assert.equal(c.baitIndex,i)
  c.tick(1,false);c.tick(c.wait+.01,false)
  assert.equal(c.phase,'bite')
  c.press();c.tick(.5,true)
  return c
 }
 const [plain,worm,corn]=[0,1,2].map(tryBait)
 assert.ok(worm.wait<plain.wait&&worm.window<plain.window)
 assert.ok(corn.length>plain.length&&corn.length<=corn.species.range[1])
 assert.ok(corn.tension>plain.tension&&corn.wait>plain.wait)
})

test('시도·입질·줄 감기·관찰·놓아줄 때만 낚시 한 건을 승인한다',t=>{
 const a=createAvatar(defaultLook())
 const palms=a.root.children[0].skeleton.bones.filter(b=>b.name==='손')
 assert.equal(palms.length,2)
 const right=palms[0],left=palms[1]
 const v=new Vector3(),v2=new Vector3()
 let frames=0,maxGrip=0,maxHandle=0
 assert.deepEqual(fishBook.map(f=>f.id),riverFish)
 for(const i of [0,1,2,3]){
  for(const fps of [20,30,60,120]){
   const sounds=[]
   const c=new Cast(x=>sounds.push(x),()=>.57)
   const pose={}
   c.select(i);c.press()
   assert.equal(c.slot,i)
   for(let f=0;f<fps*28&&c.phase!=='done';f++){
    if(c.phase==='bite'&&c.age>.48)c.press()
    if(c.phase==='watch'&&c.age>1.2)c.press()
    c.tick(1/fps,c.phase==='reel'&&!c.resist)
    c.motion(pose)
    if(fps===60){
     a.pose({action:'tool',phase:0,time:c.time,move:0,combo:0,fishing:pose})
     a.root.position.set(584.6,0,-133);a.root.rotation.y=Math.PI/2
     a.root.updateMatrixWorld(true)
     const grip=right.getWorldPosition(v).distanceTo(a.tip.getWorldPosition(v2))
     const handle=left.getWorldPosition(v).distanceTo(a.tip.localToWorld(knob(v2,pose.reel)))
     maxGrip=Math.max(maxGrip,grip);maxHandle=Math.max(maxHandle,handle)
     frames++
    }
   }
   assert.equal(c.phase,'done')
   assert.ok(c.pulses>=2)
   assert.ok(c.length>=c.species.range[0]&&c.length<=c.species.range[1])
   assert.deepEqual(sounds.slice(-4),['land','release','swim','done'])
   assert.equal(sounds.filter(x=>x==='done').length,1)
  }
 }
 a.dispose()
 t.diagnostic('측정 '+frames+'프레임 · 오른손 중심 오차 '+maxGrip.toFixed(6)+'m · 왼손 릴 오차 '+maxHandle.toFixed(6)+'m')
 assert.ok(maxGrip<1e-5&&maxHandle<1e-5)
})
test('입질 전에 당기거나, 놓치거나, 무턱대고 감으면 도감에 남지 않고 같은 위치에서 재시도한다',()=>{
 for(const failure of ['early','late','all','none']){
   const heard=[],c=new Cast(x=>heard.push(x))
   c.select(3);c.press()
   for(let f=0;f<1200&&c.phase!=='again';f++){
    if(failure==='early'&&c.phase==='wait'&&c.age>.45)c.press()
    if(failure!=='late'&&c.phase==='bite')c.press()
    c.tick(.02,failure==='all')
   }
   assert.equal(c.phase,'again')
   assert.equal(c.misses,1);assert.ok(!heard.includes('land'))
   for(let i=0;i<18;i++)c.tick(.02,false)
   c.press()
   assert.equal(c.phase,'aim');assert.equal(c.slot,3)
 }
})
test('방향키는 던질 곳 네 곳을 한 칸씩 옮기며 중복 입력에 고정된다',()=>{
 const c=new Cast(()=>{})
 c.tick(.017,false,-1)
 assert.equal(c.slot,pools.length-1)
 c.tick(.017,false,-1)
 assert.equal(c.slot,pools.length-1)
 c.tick(.017,false,0)
 c.tick(.017,false,1)
 assert.equal(c.slot,0);c.press();c.tick(.02,false,-1)
 assert.equal(c.slot,0)
})
