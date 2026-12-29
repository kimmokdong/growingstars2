import test from 'node:test'
import assert from 'node:assert/strict'
import {Group,Box3} from 'three'
import {world} from '../server/world.mjs'
import {create} from '../src/field/neighborhood.ts'
import {neighbors,resident,routine,shiftAt} from '../src/town/neighbors.ts'
import {classGarden,bed} from '../src/town/classGarden.ts'
import {garden} from '../src/field/shared/garden.ts'
import {sites} from '../src/field/shared/bugs.ts'
import {northView,quarterView,elevation} from '../src/town/compass.ts'
import layout from '../server/field/layout.json' with {type:'json'}

test('주민의 일과는 한국 시각을 쓰고, 학교 앞 통행로와 캐릭터 관절을 지킨다',()=>{
 assert.deepEqual([5,6,10,11,16,17].map(h=>shiftAt(Date.UTC(2026,11,29,h-9))),
  ['evening','morning','morning','day','day','evening'])
 const scene=new Group()
 assert.ok(world.walkable(bed.x,bed.z,.8))
 for(const n of neighbors){
  assert.ok(world.clear(n.from,n.to,.38),n.name)
  const model=resident(scene,n)
  const phases=new Set()
  for(let t=0;t<25000;t+=250){
   const p=routine(n,t,'day')
   phases.add(p.move!==0)
   assert.ok(world.walkable(p.x,p.z,.35),n.name)
   model.update(.016,t,'day',{x:50,z:20},false,false,true)
   assert.equal(model.pos.x,p.x)
   assert.equal(model.pos.z,p.z)
  }
  assert.equal(phases.size,2)
  scene.updateMatrixWorld(true)
  const bounds=new Box3().setFromObject(model.root,true)
  assert.ok(bounds.min.y>=-.025&&bounds.max.y<2.1)
  assert.ok(bounds.max.x-bounds.min.x<1.8)
  model.dispose()
 }
 assert.equal(scene.children.length,0)
})

test('정원과 곤충 길 도착 시 두 시점 모두 정원사가 학생 얼굴을 가리지 않고 대화 중 멈춘다',()=>{
 const n=neighbors[0],hero={x:63.1,z:27}
 const flowers=sites(layout.habitats.find(h=>h.id==='flowers'))
 const corners=[{x:63.3,z:26.2},{x:63.3,z:27.8}]
 for(let i=0;i<24;i++)corners.push({x:hero.x+.45*Math.cos(i*Math.PI/12),z:hero.z+.45*Math.sin(i*Math.PI/12)})
 for(let t=0;t<12000;t+=50){
  const p=routine(n,t,'day')
  assert.ok(flowers.every(f=>Math.hypot(f.x-p.x,f.z-p.z)>.58))
  for(const v of [northView,quarterView])for(const h of corners){
   const x=h.x-p.x,z=h.z-p.z
   const across=Math.abs(v.z*x-v.x*z),behind=(v.x*x+v.z*z)*Math.sin(elevation)
   assert.ok(across>1||behind>1.4)
  }
 }
 const scene=new Group(),actor=resident(scene,n)
 actor.update(.02,6400,'day',{x:66,z:27},false,false,true)
 assert.equal(actor.walking,true)
 const start=actor.pos.clone()
 for(let i=1;i<=40;i++)actor.update(.02,6400+i*20,'day',hero,false,false,true)
 const stopped=actor.pos.clone()
 assert.equal(actor.walking,false)
 assert.ok(stopped.distanceTo(start)<.1&&stopped.distanceTo(start)>0)
 actor.update(.02,13400,'day',hero,true,false,true)
 assert.ok(actor.pos.distanceTo(stopped)<.001)
 actor.update(.02,13420,'day',{x:66,z:27},false,false,true)
 assert.ok(actor.pos.distanceTo(stopped)<.02)
 actor.dispose()
})

test('씨앗부터 나비 정원까지 3D 구성이 자라며 잠자리채를 들면 장식 나비는 쉰다',()=>{
 const scene=new Group()
 for(const season of ['spring','summer','autumn','winter']){
  const model=classGarden(scene,season)
  const visible=(stage,net=false)=>{
   model.update(1,2400,'day',stage,true,net,false)
   let count=0
   model.root.traverseVisible(m=>{if(m.isMesh)count++})
   return count
  }
  const n=[0,1,2,3].map(k=>visible(k))
  assert.ok(n[0]<n[1]&&n[1]<n[2]&&n[2]<n[3])
  assert.equal(visible(3,true),n[2])
  model.dispose()
 }
 assert.equal(scene.children.length,0)
})

function setup(send){
 const scene=new Group(),s={campus:{stage:0,points:0,day:'2026-12-29'},enabled:{life:true},season:'spring'}
 const hero={...garden,live:false,pointAt(){},play(action){this.action=action},stop(){this.action='idle'}}
 const stage={scene,active:'town',town:world,screen(){return {inside:false}},sparks:{burst(){}}}
 const journal={level:1,tended:false},messages=[]
 const nav={target:null}
 const game={stage,s,hero,nav,unlocked:true,me:{journal},fx:{play(){}},float(){},link:{now:()=>2100,send}}
 const field={town:true,tool:'weapon',card(card){messages.push(card)}}
 const m=create(game,field)
 m.frame(.016)
 return {m,hero,s,nav,field,scene,journal,messages}
}

test('꽃밭에서 곤충을 안내할 때만 정원사 대화를 뒤로 보내고 진행 중인 물 주기는 유지한다',()=>{
 const {s,nav,m}=setup(()=>true)
 s.persistent=true
 nav.target={key:'garden'}
 assert.ok(m.prompt().range<8)
 nav.target={key:'life'}
 assert.ok(m.prompt().range>8)
 m.use();m.frame(.016)
 assert.equal(m.prompt().text,'정원에 물 주기')
 assert.ok(m.prompt().range<0)
 m.dispose()
})

test('정원사에게 먼저 말을 걸고 물을 다 준 뒤에 한 번만 돌봄을 요청한다',async()=>{
 const calls=[]
 const {m,hero,s,scene,journal,messages}=setup(async key=>{calls.push(key);journal.tended=true;s.campus.points++;return true})
 assert.match(m.prompt().text,/정원사/)
 m.use();m.frame(.016)
 assert.equal(m.prompt().text,'정원에 물 주기')
 m.use();m.use();m.frame(.016)
 assert.equal(m.lock(),true)
 for(let i=0;i<55;i++)m.tick(.02)
 assert.deepEqual(calls,[])
 for(let i=0;i<12;i++)m.tick(.02)
 await Promise.resolve()
 assert.deepEqual(calls,['tend'])
 assert.equal(messages.length,1)
 assert.equal(m.lock(),false)
 m.use();m.use()
 assert.equal(m.inspect().watering,false)
 hero.x=800;m.frame(.016)
 assert.equal(m.inspect().residents.length,0)
 assert.equal(m.prompt(),null)
 m.dispose()
 assert.equal(scene.children.length,0)
})

test('활동 중지와 긴급 소집은 미완료 물 주기를 정리하고, 늦게 온 성공 알림도 띄우지 않는다',async()=>{
 let approve
 const pending=new Promise(resolve=>{approve=resolve})
 const {m,s,field,hero,messages}=setup(()=>pending)
 m.use();m.use();m.tick(.02)
 s.enabled.life=false
 m.tick(.02)
 assert.equal(m.prompt(),null)
 assert.equal(m.lock(),false)
 assert.equal(hero.action,'idle')
 s.enabled.life=true;m.frame(.016)
 m.use();m.use()
 for(let i=0;i<65;i++)m.tick(.02)
 assert.ok(m.inspect().pending)
 field.town=false;m.clear()
 approve(true);await Promise.resolve()
 assert.equal(messages.length,0)
 assert.equal(m.inspect().residents.length,0)
 m.dispose()
})

test('물 주기 응답 전에 선생님이 생활 활동을 닫으면 결과 카드를 띄우지 않는다',async()=>{
 const {m,s,messages}=setup(async()=>true)
 m.use();m.use()
 for(let i=0;i<65;i++)m.tick(.02)
 assert.equal(m.inspect().pending,true)
 s.enabled.life=false
 await Promise.resolve()
 assert.equal(m.inspect().pending,false)
 assert.equal(messages.length,0)
 m.dispose()
})
