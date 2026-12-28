import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom} from '../server/session.mjs'
import {world,sidewalks,nearTraffic} from '../server/world.mjs'
import {candidates} from '../server/field/litter.mjs'
import {at,dist,segments,squaredToSegment} from '../src/town/map.ts'
import {bins,litter,capacity,binRange,pickRange} from '../src/field/shared/litter.ts'
import {Group} from 'three'
import {model} from '../src/field/litter-art.ts'
import {disposeAll} from '../src/activities/art.ts'
import {makeGround} from '../src/field/shared/ground.ts'

function setup(terrain=world){
 const room=new Classroom(1000,false,terrain,{random:()=>0})
 const {field}=room
 const a=room.pupil('s01'),b=room.pupil('s06')
 const open=()=>room.snapshot('tv').field.litter
 const desk=()=>room.snapshot('teacher').desk.litter
 const bag=p=>room.snapshot('student',p.id).me.field.litter.bag
 let serial=0
 function act(p,type,data,id='test-'+ ++serial){
  return room.fieldAct(p.id,{id,type,data,epoch:room.s.epoch},room.now)
 }
 const move=(p,point)=>field.move(p,'town',point)
 const pick=(p,v,id)=>act(p,'litter-pick',{id:v.id},id)
 const sort=(p,v,slot,id)=>act(p,'litter-sort',{id:v.id,bin:'gate',slot},id)
 const station=p=>move(p,{x:59.3,z:13.1})
 for(const p of [a,b]){
  p.online=true
  move(p,open().visible[0])
 }
 return {room,field,a,b,open,desk,bag,move,pick,sort,act,station}
}

test('보도 가장자리 후보 60곳은 차도와 횡단보도, 출입구를 피하고 교문에서 걸어갈 수 있다',()=>{
 const sites=candidates(world)
 assert.equal(sites.length,60)
 assert.equal(new Set(sites.map(p=>p.id)).size,60)
 for(const p of sites){
  assert.ok(world.walkable(p.x,p.z,.4)&&world.ground.areaAt(p)?.open&&!world.inYard(p))
  assert.ok(!nearTraffic(p.x,p.z))
  assert.ok(world.layout.bins.every(b=>Math.hypot(p.x-b.center[0],p.z-b.center[1])>=binRange+pickRange))
  assert.ok(['gate','entrance','bus0'].every(k=>dist(p,at(k))>=3))
  assert.ok(world.route({x:52,z:4},p).length)
  let edge=false
  for(const path of sidewalks)segments(path.xy,false,(a,b)=>{
   const ratio=2*Math.sqrt(squaredToSegment(p.x,p.z,...a,...b))/path.width
   if(ratio>=.6&&ratio<=1.2)edge=true
  })
  assert.ok(edge,p.id)
 }
 const {open,desk}=setup()
 assert.equal(open().visible.length,24)
 assert.deepEqual(desk().areas.map(a=>a.count),[4,4,4,4,4,4])
 assert.equal(open().total,0)
})

test('다섯 물건은 각각 한 메시로 합쳐지고 정점마다 색이 있으며 분리할 칸이 있다',()=>{
 const root=new Group()
 for(const kind of litter){
  const mesh=model(kind.id,root)
  const {position,color}=mesh.geometry.attributes
  assert.equal(position.count,color.count)
  assert.ok(position.count>0)
  assert.ok(bins.some(b=>b.id===kind.bin))
 }
 assert.equal(root.children.length,5)
 disposeAll(root)
})

test('동시에 주워도 한 명만 얻고 재전송은 원래 결과를 돌려준다',()=>{
 const {room,a,b,open,bag,pick}=setup()
 const v=open().visible[0]
 a.field.tool='net'
 const first=pick(a,v,'one')
 assert.ok(first.ok)
 assert.equal(pick(b,v,'one').reason,'친구가 먼저 주웠어요!')
 const rev=room.s.rev
 assert.deepEqual(pick(a,v,'one'),first)
 assert.equal(room.s.rev,rev)
 assert.equal(a.field.tool,'net')
 assert.equal(bag(a).length,1)
 assert.deepEqual(bag(b),[])
 assert.equal(open().visible.length,23)
 assert.equal(open().total,0)
 assert.ok(!JSON.stringify(open()).includes(a.id))
 assert.ok(!JSON.stringify(room.snapshot('teacher').desk.litter).includes(a.id))
 room.disconnect(a.id,2000)
 a.online=true
 assert.equal(bag(a)[0].id,v.id)
})

test('잘못된 칸은 가방에 남고 정답과 그 재전송은 합계에 한 번만 반영된다',()=>{
 const {room,a,b,open,bag,pick,sort,act,station}=setup()
 const v=open().visible[0],kind=litter.find(k=>k.id===v.kind)
 assert.ok(pick(a,v).ok)
 assert.equal(sort(a,v,kind.bin).ok,false)
 station(a)
 station(b)
 assert.equal(sort(b,v,kind.bin).ok,false)
 assert.equal(act(a,'litter-sort',{bin:'fake',slot:kind.bin,id:v.id}).ok,false)
 assert.equal(sort(a,v,'fake').ok,false)
 const wrong=sort(a,v,bins.find(k=>k.id!==kind.bin).id,'wrong')
 assert.equal(wrong.ok,false)
 assert.equal(wrong.reason,kind.hint)
 assert.equal(open().total,0)
 assert.equal(bag(a).length,1)
 const result=sort(a,v,kind.bin,'right')
 assert.equal(result.ok,true)
 const rev=room.s.rev
 assert.deepEqual(sort(a,v,kind.bin,'right'),result)
 assert.deepEqual(sort(a,v,kind.bin,'wrong'),wrong)
 assert.equal(room.s.rev,rev)
 assert.equal(sort(a,v,kind.bin).ok,false)
 assert.equal(bag(a).length,0)
 assert.equal(open().total,1)
 assert.deepEqual(open().last,{at:room.now,kind:v.kind})
})

test('가방은 8개까지 담고 맨 앞 물건부터 비우며 20개를 채우면 다음 목표가 열린다',()=>{
 const {a,open,move,pick,sort,bag,station}=setup()
 const list=open().visible
 for(let i=0;i<20;i+=capacity){
  for(const v of list.slice(i,Math.min(20,i+capacity))){
   move(a,v)
   assert.ok(pick(a,v).ok)
  }
  if(i===0){
   move(a,list[8])
   assert.equal(pick(a,list[8]).ok,false)
   assert.equal(bag(a).length,capacity)
   assert.equal(open().visible.length,16)
  }
  station(a)
  assert.equal(sort(a,bag(a)[1],'paper').ok,false)
  for(const piece of bag(a).slice()){
   const answer=litter.find(k=>k.id===piece.kind).bin
   assert.ok(sort(a,piece,answer).ok)
  }
 }
 assert.deepEqual(bag(a),[])
 assert.deepEqual([open().total,open().goal,open().stage],[20,40,2])
})

test('구역과 거리, 활동 상태를 검사하고 보충은 2분마다 한 개씩 6개까지 한다',()=>{
 const {a,b,open,move,field,desk,pick}=setup()
 const v=open().visible[0]
 move(a,{x:v.x+1.31,z:v.z})
 assert.equal(pick(a,v).ok,false)
 move(a,v)
 a.activity={item:'battle'}
 assert.equal(pick(a,v).ok,false)
 a.activity=null
 field.move(a,'yard',v)
 assert.equal(pick(a,v).ok,false)
 move(a,v)
 assert.ok(pick(a,v).ok)
 const sites=candidates(world).filter(p=>p.place==='학교 앞 산책로')
 move(b,sites[4])
 field.tick(120999)
 assert.equal(open().visible.length,23)
 field.tick(121000)
 assert.equal(open().visible.length,29)
 assert.ok(open().visible.every(p=>dist(p,b.position)>=4))
 for(const t of [241000,361000]){
  field.tick(t)
  assert.ok(open().visible.every(p=>dist(p,v)>1))
 }
 // 8분이 지나도 학생이 가까이 있으면 그 자리는 건너뛰어요.
 move(a,{x:52,z:4})
 move(b,{x:52,z:4})
 field.tick(481000)
 assert.ok(open().visible.every(p=>dist(p,v)>1))
 assert.ok(desk().areas.every(a=>a.count===6))
 assert.equal(open().visible.length,36)
 const other=open().visible.find(p=>dist(p,sites[1])<.01)
 move(a,other)
 assert.ok(pick(a,other).ok)
 move(a,{x:59.3,z:13.1})
 move(b,{x:59.3,z:13.1})
 field.tick(601000)
 assert.ok(open().visible.some(p=>dist(p,v)<.01&&p.id!==v.id))
})

test('교사가 구역을 닫으면 그 안의 쓰레기와 분리함만 사라지고 가방은 유지된다',()=>{
 const terrain=Object.create(world)
 const {a,open,bag,pick,field}=setup(terrain)
 const v=open().visible[0]
 assert.ok(pick(a,v).ok)
 const areas=world.layout.areas.map(a=>a.id==='front'?{...a,open:false}:a)
 const layout={...world.layout,areas}
 const ground=makeGround(layout)
 Object.defineProperties(terrain,{layout:{value:layout},ground:{value:ground},revision:{value:world.revision+1}})
 terrain.walkable=(x,z,r)=>world.walkable(x,z,r)&&!ground.blocked(x,z,r)
 field.tick(1500)
 assert.equal(open().visible.length,12)
 assert.equal(open().bins.length,0)
 assert.equal(bag(a).length,1)
})
