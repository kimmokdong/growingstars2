import test from 'node:test'
import assert from 'node:assert/strict'
import {Scene,Vector3} from 'three'
import {species} from '../src/field/shared/bugs.ts'
import {fishCards} from '../src/field/shared/wildCards.ts'
import {hiddenName,pose} from '../src/field/shared/terrarium.ts'
import {classLife} from '../src/field/terrarium/classLife.ts'
import {residents} from '../src/field/terrarium/residents.ts'
import {originals} from '../src/field/terrarium/fishTraits.ts'
import {basin,landings} from '../src/field/terrarium/forestProps.ts'
import {ground} from '../src/field/terrarium/forestParts.ts'
import {yAt} from '../src/field/terrarium/aquaticGround.ts'

const now=1819238877345
function demo(ids,water=false){
 const layer=new Scene(),scene=new Scene()
 scene.add(layer)
 const tank={list:ids.map((id,i)=>({id:'garden-'+i,species:id,mm:species[id]?.mm,at:now-120000,
  name:'친구'+i,giver:'관찰자',pattern:i%4,habit:i%4})),recent:null,feed:null}
 const shares=ids.map((fish,i)=>({item:'fish',fish,ts:now-234560+i*7200}))
 const rows=residents(water,tank,shares)
 const life=classLife(layer,water)
 life.sync(rows)
 return {life,rows,tank,shares,layer,scene}
}

test('같은 종, 같은 별명, 같은 시각에도 기증 기록마다 한 마리씩 남는다',()=>{
 const {tank}=demo(['butterfly','butterfly','stag'])
 tank.list[0].name=tank.list[1].name=hiddenName
 const bugs=residents(false,tank,[])
 assert.equal(new Set(bugs.map(b=>b.title)).size,3)
 assert.deepEqual(bugs.map(b=>b.bug.id),tank.list.map(b=>b.id))
 const shares=[{item:'books'},{item:'fish',ts:now,fish:'silver',owner:'비공개'}]
 const fish=residents(true,tank,[...shares,...shares])
 assert.deepEqual(fish.map(b=>b.title),['피라미 · 1','피라미 · 2'])
 assert.notEqual(fish[0].id,fish[1].id)
 assert.notEqual(fish[0].seed,fish[1].seed)
 assert.ok(!JSON.stringify(fish).includes('비공개'))
 assert.deepEqual(residents(true,tank,[{item:'plant'}]),[])
 assert.deepEqual(residents(false,{...tank,list:[]},shares),[])
})

for(const water of [false,true]){
 const family=water?'수족관':'유리장'
 test(family+' · 합류와 자리 교체 중에 기존 개체의 위치와 자세를 유지한다',()=>{
  const {life,rows,layer,scene}=demo(water?['silver','silver','loach']:['butterfly','butterfly','ff-64e742a4'],water)
  life.sync(rows.slice(0,2))
  for(let i=0;i<=90;i++)life.tick(now+i*1000/30,null)
  const first=life.actors[0],other=life.actors[1],before=other.root.position.clone()
  const q=other.root.quaternion.clone()
  const next={...rows[2],at:now+3000}
  const removed=life.sync([rows[1],next])
  assert.deepEqual(removed,[first.root])
  assert.equal(first.root.parent,null)
  assert.equal(life.actors[0],other)
  assert.ok(before.equals(other.root.position)&&q.equals(other.root.quaternion))
  life.tick(now+3020,null)
  assert.ok(other.root.position.distanceTo(before)<.22)
  assert.match(life.state(1),/새 /)
  assert.equal(life.sync([rows[1],next]).length,0)
  life.sync([])
  assert.equal(life.actors.length,0)
  assert.equal(scene.children.length,1)
  layer.removeFromParent()
  assert.equal(scene.children.length,0)
 })

 test(family+' · 모든 종의 2분간 움직임, 자세, 간격, 서식 범위와 짧은 반복 여부',()=>{
  const all=water?fishCards.map(c=>c[0]):Object.keys(species)
  for(let start=0;start<all.length;start+=24){
   const ids=all.slice(start,start+24)
   const {life,rows}=demo(ids,water)
   assert.equal(rows.length,ids.length)
   const actors=life.actors
   const history=actors.map(({root,card})=>{
    assert.equal(root.userData.asset,water?card.asset??originals[card.id]:card.id,card.id)
    return {states:new Set(),points:new Set(),p:root.position.clone(),q:root.quaternion.clone(),samples:[]}
   })
   for(let frame=0;frame<3600;frame++){
    life.tick(now+1000*frame/30,null)
    for(const [i,a] of actors.entries()){
     const {position:p,quaternion:q,scale}=a.root,h=history[i],name=a.card.name
     assert.ok(Number.isFinite(p.lengthSq()+q.lengthSq()+scale.x),name)
     assert.ok(q.lengthSq()>.999&&scale.x>0,name)
     if(frame){
      assert.ok(p.distanceTo(h.p)<(water?.24:.51),name+' 순간 이동')
      assert.ok(q.angleTo(h.q)<(water?.28:.69),name+' 급회전')
     }
     if(water){
      assert.ok(p.y>=yAt(p.x,p.z)+a.clearance-.00001&&p.y<=5.43&&Math.abs(p.x)<3.8,name)
     }else if(a.wet){
      assert.ok(Math.hypot(p.x-basin.x,p.z-basin.z)<1.27&&p.y<=basin.y+.12,name)
     }else if(a.twig){
      assert.ok(Math.abs(Math.hypot(p.x-2.7,p.z+.535)-1.025-a.rig.height*scale.x)<.001,name)
     }else if(!a.air)assert.ok(p.y>ground(p.x,p.z)-.03,name)
     for(let j=0;j<i;j++){
      const b=actors[j].root
      assert.ok(p.distanceTo(b.position)>.185*(scale.x+b.scale.x),name+' 몸통 겹침')
     }
     h.p.copy(p);h.q.copy(q)
     h.states.add(life.state(i))
     if(frame%6===0)h.points.add(p.toArray().map(v=>v.toFixed(1)).join('/'))
     if(frame%30===0)h.samples.push(p.clone())
    }
   }
   for(const [i,h] of history.entries()){
    const name=rows[i].card.name
    assert.ok(h.states.size>=2&&!h.states.has(''),name+' 행동 전환')
    assert.ok(h.points.size>=24,name+' 이동 범위')
    for(const gap of [3,5,10,15,20,30,40,60]){
     const repeat=h.samples.slice(gap).filter((p,k)=>p.distanceTo(h.samples[k])<.012)
     assert.ok(repeat.length<(120-gap)*.64,name+' '+gap+'초 반복')
    }
   }
  }
 })
}

test('학급 시각이 같으면 출발점과 목적지가 같고 이웃에 따라 회피·군영이 달라진다',()=>{
 const ids=['silver','silver','silver','koi','piranha']
 const a=demo(ids,true).life,b=demo(ids,true).life,single=demo(ids.slice(0,1),true).life
 let together=false,away=false,different=false
 for(let i=0;i<1200;i++){
  const t=now+1000*i/30
  for(const l of [a,b,single])l.tick(t,null)
  const x=a.actors[0],y=b.actors[0]
  assert.ok(x.root.position.equals(y.root.position))
  assert.ok(x.root.quaternion.equals(y.root.quaternion))
  together||=x.near>0
  away||=a.actors.some(v=>v.neighbor>.08||v.level>.1)
  different||=x.root.position.distanceTo(single.actors[0].root.position)>.45
 }
 assert.ok(together&&away&&different)
})

test('기증 24마리가 함께 있어도 서로 다른 위치를 쓰고 각자의 관절을 움직인다',()=>{
 for(const id of ['butterfly','hopper','stag','ff-64e742a4','silver']){
  const {life}=demo(Array(24).fill(id),id==='silver')
  const {actors}=life
  assert.equal(new Set(actors.map(a=>a.root)).size,24)
  if(id!=='silver')assert.equal(new Set(actors.map(a=>a.rig)).size,24)
  for(let frame=0;frame<900;frame++){
   life.tick(now+1000*frame/30,null)
   for(let i=0;i<actors.length;i++)for(let j=i+1;j<actors.length;j++){
    const a=actors[i].root,b=actors[j].root
    assert.ok(a.position.distanceTo(b.position)>.18*(a.scale.x+b.scale.x),id)
   }
  }
 }
})

test('먹이는 해당 개체만 부르고 서버의 휴식·식사 판정과 일치한다',()=>{
 const {life}=demo(['butterfly','butterfly','hopper','stag','ff-64e742a4'])
 const [a,b,,,skater]=life.actors
 const feed={at:now,zone:'flowers'}
 for(let frame=0;frame<420;frame++){
  const t=now+1000*frame/30
  life.tick(t,feed)
  for(const insect of life.actors)assert.equal(insect.mode,pose(insect.bug,t,feed).mode)
  if(frame===100){
   assert.equal(a.mode,'eat')
   assert.equal(b.mode,'eat')
   assert.ok(a.root.position.distanceTo(new Vector3(...landings[0]))<.46)
   assert.ok(a.root.position.distanceTo(b.root.position)>.5)
  }
  assert.ok(skater.root.position.z>2.1)
 }
 assert.ok(!a.taste&&!b.taste)
})

test('나중에 들어와도 같은 시각의 꽃과 물길을 보고, 꽃이 차도 나비가 계속 새 자리를 찾는다',()=>{
 for(const water of [false,true]){
  const ids=Array(24).fill(water?'silver':'butterfly')
  const first=demo(ids,water).life,late=demo(ids,water).life
  const perches=ids.map(()=>new Set())
  for(let frame=0;frame<2400;frame++){
   const t=now+frame*1000/30
   first.tick(t,null)
   if(frame>=1050)late.tick(t,null)
   for(const [i,a] of first.actors.entries()){
    if(!water)perches[i].add(a.land)
    if(frame<1200)continue
    const b=late.actors[i]
    assert.ok(a.spot.distanceTo(b.spot)<.001)
    assert.ok(a.root.position.distanceTo(b.root.position)<.15)
   }
  }
  if(!water)assert.ok(perches.every(p=>p.size>=4))
 }
})

test('연못 위를 나는 잠자리와 소금쟁이의 파문, 바닥에서 먹이를 찾을 때만 생기는 모래',()=>{
 const {layer,life}=demo(['ff-64e742a4','ff-b8b1543c'])
 const water=demo(['loach'],true).life
 const ring=layer.getObjectByName('소금쟁이 발밑의 잔물결')
 const dust=water.actors[0].root.getObjectByName('흩어지는 모래알')
 const waves=new Set(),grains=new Set()
 for(let i=0;i<2100;i++){
  const t=now+1000*i/30
  life.tick(t,null);water.tick(t,null)
  const dragon=life.actors[1]
  assert.ok(dragon.dragon&&dragon.root.position.y>basin.y)
  waves.add(ring.visible);grains.add(dust.visible)
  if(dust.visible){
   const a=water.actors[0],p=a.root.position
   assert.ok(p.y<yAt(p.x,p.z)+a.clearance+.3)
  }
 }
 assert.ok(waves.size===2&&grains.size===2)
})

test('초당 15장과 60장으로 같은 학급을 보아도 유영과 먹이 주변의 자리가 어긋나지 않는다',()=>{
 for(const water of [true,false]){
  const ids=water?fishCards.slice(0,24).map(c=>c[0]):Array(24).fill('stag')
  const slow=demo(ids,water).life,fast=demo(ids,water).life
  const feed=water?null:{at:now+1000,zone:'oak'}
  for(let frame=0;frame<900;frame++){
   const t=now+1000*frame/60
   fast.tick(t,feed)
   if(frame%4)continue
   slow.tick(t,feed)
   for(const [i,a] of fast.actors.entries()){
    const b=slow.actors[i]
    assert.ok(a.root.position.distanceTo(b.root.position)<.003,a.card.name)
    assert.ok(a.root.quaternion.angleTo(b.root.quaternion)<.006,a.card.name)
    if(!water)assert.equal(a.mode,b.mode)
   }
  }
 }
})
