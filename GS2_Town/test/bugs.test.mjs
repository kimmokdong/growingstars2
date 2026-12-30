import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom,ActionError} from '../server/session.mjs'
import {give,take} from '../server/field/bugs.mjs'
import {advance,hit,miss,position,sites,spawn} from '../src/field/shared/bugs.ts'
import {createBug} from '../src/field/bugs/model.ts'

const flower=sites({kind:'flowers',center:[0,0],r:4})
const point=flower[0]
const aim={x:0,z:-1.1,yaw:0}
const near=(p,speed=0,wait=0)=>({...p,speed,wait})
const next=(b,t,q=[])=>advance(b,t,q,flower,()=>true)
const start=(species,to=point)=>spawn({id:'a',species,seed:135,habit:0,mm:42,to},1000,false)

test('나비는 기다리면 잡히고 뛰어오거나 너무 가까이 머물면 예고 뒤 먼 꽃으로 간다',()=>{
 const b=start('butterfly')
 assert.ok(b.dur>=2600&&b.dur<=4600)
 assert.equal(next(b,1200,[near(aim,1.38)]),b)
 assert.ok(hit(b,aim,1200))
 assert.equal(next(b,1600,[near(point,0,699)]),b)
 assert.equal(next(b,1700,[near(point,0,700)]).mode,'alert')
 const scared=next(b,1100,[near(aim,5.32)])
 assert.equal(scared.mode,'alert')
 assert.equal(hit(scared,aim,1300),false)
 assert.equal(miss([scared],aim,1300),'걸어서 다가가 봐요')
 const gone=next(scared,1500)
 assert.equal(gone.mode,'fly')
 assert.ok(position(gone,1900).h>1.5)
 assert.equal(gone.to.index,8)
 const flight=next(b,1000+b.dur)
 assert.ok(flight.dur>=2000&&flight.dur<=3000)
 assert.equal(position(flight,flight.t0+flight.dur*.65).h,1.5)
 assert.ok(position(flight,flight.t0+flight.dur*.9).h<1.5)
 assert.equal(next(flight,flight.t0+flight.dur).mode,'rest')
 assert.equal(hit(b,{...aim,yaw:Math.PI},1200),false)
 assert.equal(miss([b],{...aim,yaw:Math.PI},1200),'다른 쪽을 보고 있어요')
 assert.equal(hit(b,{...aim,z:-1.69},1200),false)
})

test('메뚜기는 바라보는 쪽으로 세 번까지 뛰고 착지 직후에 잡힌다',()=>{
 let b=start('hopper',{...point,yaw:0,h:.13})
 const close=[near(aim)]
 b=next(b,1100,close)
 for(const d of [2.2,2.6,3]){
  assert.equal(b.mode,'crouch')
  assert.equal(b.dur,450)
  b=next(b,b.t0+b.dur)
  assert.equal(b.mode,'jump')
  assert.equal(b.dur,500)
  assert.ok(Math.abs(b.to.z-b.from.z-d)<1e-6)
  assert.ok(position(b,b.t0+250).h>.9)
  b=next(b,b.t0+b.dur)
  assert.equal(b.mode,'rest')
  assert.equal(b.dur,d===3?3000:1000)
  const target={x:0,z:b.to.z-1.1,yaw:0}
  assert.ok(hit(b,target,b.t0+200))
  if(d!==3)b=next(b,b.t0+b.dur,[near(target)])
 }
 assert.equal(next(b,b.t0+1400,[near(b.to)]),b)
})

test('사슴벌레는 같은 면에 걸어서 접근해야 하고 달리면 반대편에 숨는다',()=>{
 const b={...start('stag',{...point,z:.48,h:.5,yaw:0}),tree:{x:0,z:0}}
 const front={x:0,z:1.58,yaw:Math.PI}
 assert.ok(hit(b,front,1200))
 assert.ok(!hit(b,{x:0,z:-.62,yaw:0},1200))
 assert.equal(next(b,1200,[near(front,1.7)]),b)
 const hide=next(b,1200,[near(front,1.71)])
 assert.equal(hide.mode,'hide')
 assert.equal(hide.dur,600)
 assert.ok(!hit(hide,front,1400))
 const hidden=next(hide,1800)
 assert.equal(hidden.mode,'hidden')
 assert.equal(hidden.dur,3500)
 assert.ok(!hit(hidden,{x:0,z:-1.58,yaw:0},2100))
 assert.equal(next(hidden,5300).mode,'return')
})

function setup(){
 const room=new Classroom(1000,false,undefined,{random:()=>.5})
 const [a,b]=['s01','s06'].map(id=>room.pupil(id))
 for(const p of [a,b]){
  p.online=true;p.zone='town';p.field.tool='net'
 }
 const live=()=>room.field.modules.bugs.live(a)
 const act=(p,id,data,time=1000,type='swing')=>room.fieldAct(p.id,{id,type,data,epoch:room.s.epoch},time)
 const move=(p,aim,now=1000,move=false)=>room.position(p.id,{...aim,move,warp:p.warp,zone:p.zone},now)
 room.tick(1000)
 const target=live().find(b=>b.species==='butterfly')
 const aim={x:target.to.x,z:target.to.z-1.1,yaw:0,at:1000}
 move(a,aim)
 return {room,a,b,live,act,move,aim,target}
}

test('돋보기는 실제 식물 앞에 멈춰 관찰해야 하고 이동이나 도구 교체로 초점이 풀린다',()=>{
 const {room,a,b,act,move}=setup()
 const s=()=>room.snapshot('student',a.id)
 const plants=s().field.bugs.plants
 assert.equal(new Set(plants.map(p=>p.kind)).size,6)
 let n=0
 const tool=t=>act(a,'tool'+ ++n,{tool:t},1000,'tool')
 const observe=(begin,at=1000,spot=plants[0])=>act(a,'shot'+ ++n,{home:spot.home,index:spot.index,begin},at,'focus-plant')
 move(a,{...plants[0],yaw:0})
 assert.ok(!observe(true).ok)
 assert.ok(tool('lens').ok)
 assert.ok(!observe(true,1000,plants.at(-1)).ok)
 assert.ok(!observe(true,1000,{home:'flowers',index:99}).ok)
 assert.ok(observe(true).ok)
 assert.ok(!observe(false,2100).ok)
 tool('weapon');tool('lens')
 assert.ok(!observe(false,2500).ok)
 assert.ok(observe(true,3000).ok)
 move(a,{...plants[0],yaw:0},3200,true)
 move(a,{...plants[0],yaw:0},3600)
 assert.ok(!observe(false,4500).ok)
 assert.ok(observe(true,5000).ok)
 const result=observe(false,6200)
 assert.ok(result.ok&&!result.already)
 assert.equal(observe(false,6600).already,true)
 assert.deepEqual(s().me.field.terrarium.found,[result.name])
 assert.deepEqual(room.snapshot('student',b.id).me.field.terrarium.shared,[result.name])
 assert.equal(s().field.terrarium.list.length,0)
})

test('서버와 학생은 같은 구간을 계산하고 구간이 그대로면 다시 보내지 않는다',()=>{
 const {room,a,live}=setup()
 const previous=new Map()
 const data=room.field.live('student',a.id,1000,previous)
 assert.equal(data.bugs.filter(b=>b.species==='hopper').length,3)
 assert.equal(data.bugs.filter(b=>b.species==='stag').length,4)
 assert.equal(room.field.live('student',a.id,1050,previous),undefined)
 room.tick(1050)
 assert.equal(room.field.live('student',a.id,1050,previous),undefined)
 for(const b of live())assert.deepEqual(position(b,1210),position(JSON.parse(JSON.stringify(b)),1210))
})

test('두 명이 같은 나비를 노리면 첫 요청만 성공하고 재전송은 포획을 늘리지 않는다',()=>{
 const {room,a,b,live,act,move,aim,target}=setup()
 move(b,aim)
 const first=act(a,'one',aim)
 assert.ok(first.ok)
 assert.equal(act(b,'two',aim).ok,true)
 room.tick(1199)
 assert.equal(a.field.bugs.box.length,0)
 room.tick(1200)
 assert.equal(a.field.bugs.box.length,1)
 assert.equal(b.field.bugs.box.length,0)
 assert.equal(room.snapshot('student',b.id).me.field.bugs.last.reason,'친구가 한발 빨랐어요! 옆 꽃에도 있어요')
 assert.deepEqual(act(a,'one',aim,1800),first)
 assert.equal(a.field.bugs.book.butterfly.count,1)
 const bug=a.field.bugs.box[0]
 assert.equal(bug.id,target.id)
 assert.equal(bug.at,1200)
 assert.equal(live().some(b=>b.id===bug.id),false)
 assert.equal(room.snapshot('student',b.id).me.field.bugs.box.length,0)
 assert.ok(!JSON.stringify(room.snapshot('tv')).includes(bug.id))
 assert.ok(!JSON.stringify(room.snapshot('teacher')).includes(bug.id))
 room.disconnect(a.id,1300)
 assert.equal(room.snapshot('student',a.id).me.field.bugs.box[0].id,bug.id)
 a.online=true;a.zone='town'
 b.field.tool='weapon'
 room.tick(31199)
 assert.equal(live().filter(b=>b.species==='butterfly').length,2)
 room.tick(31200)
 assert.equal(live().filter(b=>b.species==='butterfly').length,3)
})

test('채가 없는 학생의 달리기는 무시하고 채를 든 학생의 접근은 반영한다',()=>{
 const {room,a,act,aim,move,live,target}=setup()
 const walk=x=>move(a,{...aim,x},1100,true)
 a.field.tool='weapon'
 walk(aim.x+.4)
 room.tick(1100)
 assert.equal(live().find(b=>b.id===target.id).mode,'rest')
 assert.equal(act(a,'no',aim,1100).ok,false)
 a.field.tool='net'
 move(a,aim,1200,true)
 move(a,aim,1210,false)
 room.tick(1210)
 assert.equal(live().find(b=>b.id===target.id).mode,'alert')
 assert.equal(act(a,'fast',{...aim,at:1210},1210).ok,true)
 room.tick(1410)
 assert.equal(a.field.bugs.box.length,0)
 assert.equal(room.snapshot('student',a.id).me.field.bugs.last.reason,'걸어서 다가가 봐요')
})

test('잘못된 위치와 시간, 가득 찬 곤충통, 소집은 포획을 막는다',()=>{
 const {room,a,act,aim}=setup()
 for(const [i,data] of [{...aim,z:aim.z+1.21},{...aim,at:6000},{...aim,yaw:NaN}].entries())assert.ok(!act(a,'bad'+i,data).ok)
 for(let i=0;i<16;i++)give(a,{id:String(i)})
 assert.equal(act(a,'full',aim).ok,false)
 assert.equal(take(a,'0').id,'0')
 assert.ok(act(a,'last',aim).ok)
 room.recall()
 room.tick(1200)
 assert.equal(a.field.bugs.box.length,15)
})

test('같은 종을 다시 잡아도 기념품은 한 칸만 쓰고 횟수와 최고 크기, 살아 있는 개체는 모두 남긴다',()=>{
 for(const best of [20,60]){
  const {room,a,act,aim,target}=setup()
  a.samples.life=['butterfly']
  a.field.bugs.book.butterfly={count:3,best,seen:['rest'],first:800}
  give(a,{id:'earlier',species:'butterfly',mm:best,habit:0,at:800,place:'꽃밭'})
  assert.ok(act(a,'again',aim).ok)
  room.tick(1200)
  const me=room.snapshot('student',a.id).me
  assert.deepEqual(me.samples.life,['butterfly'])
  assert.deepEqual(me.field.bugs.book.butterfly,{count:4,best:Math.max(best,target.mm),seen:['rest'],first:800})
  assert.deepEqual(me.field.bugs.box.map(x=>x.id),['earlier',target.id])
  assert.ok(!('pattern' in target)&&!('pattern' in me.field.bugs.box[1]))
 }
})

test('책상과 공유에는 종만 남기고 놓아주어도 도감 기록은 유지한다',()=>{
 const {room,a,b,act,aim}=setup()
 act(a,'catch',aim)
 room.tick(1200)
 const bug=a.field.bugs.box[0],key=bug.species
 const cmd=(type,data)=>room.command('student',a.id,{type,data,id:'command-'+type,epoch:room.s.epoch},1300)
 cmd('home',{})
 assert.throws(()=>cmd('display',{item:'life',variant:'stag'}),ActionError)
 assert.throws(()=>cmd('display',{item:'life',variant:'butterfly-0'}),ActionError)
 cmd('display',{item:'life',variant:key})
 assert.equal(room.snapshot('tv').seats[0].detail,undefined)
 cmd('share',{item:'life'})
 const tv=room.snapshot('tv')
 assert.equal(tv.seats[0].detail,key)
 assert.equal(tv.shares[0].variant,key)
 assert.equal(act(b,'wrong',{id:bug.id},1400,'release').ok,false)
 const result=act(a,'release',{id:bug.id},1400,'release')
 assert.equal(result.ok,true)
 assert.deepEqual(act(a,'release',{id:bug.id},1500,'release'),result)
 assert.equal(a.field.bugs.box.length,0)
 assert.equal(a.field.bugs.book.butterfly.best,bug.mm)
 assert.equal(a.field.bugs.book.butterfly.count,1)
})

test('기본 곤충 세 종은 각자 고유한 색을 사용하고 세 메시 안에서 움직인다',()=>{
 const colors=new Set()
 for(const kind of ['butterfly','hopper','stag']){
  const model=createBug(kind,42)
  model.pose({t:1,mode:'rest'})
  assert.equal(model.root.children.length,3)
  colors.add(model.root.children.map(m=>m.geometry.attributes.color.array.join(',')).join('|'))
  model.dispose()
 }
 assert.equal(colors.size,3)
})
