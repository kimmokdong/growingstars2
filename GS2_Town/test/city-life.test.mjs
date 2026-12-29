import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Line3,Vector3} from 'three'
import {northView,quarterView} from '../src/town/compass.ts'

const read=name=>JSON.parse(readFileSync(new URL('../public/map/'+name+'.json',import.meta.url),'utf8'))
async function load(){
 const fetch=globalThis.fetch
 globalThis.location={search:'?room=stars'}
 globalThis.fetch=async path=>({ok:true,json:async()=>read(path.slice(5,-5))})
 try{
  const {getData}=await import('../src/town/map.ts')
  const {Walking}=await import('../src/town/walk.ts')
  const data=await getData(),walk=new Walking(data)
  for(const b of read('unjeong-solids')){
   if(b.polygon)walk.solid.polygon(b.polygon,b.r,b.holes)
   else walk.solid.add(b)
  }
  return {data,walk}
 }finally{
  globalThis.fetch=fetch
  delete globalThis.location
 }
}
const {data,walk}=await load()
const {cityWalks,safeWalk,awake,overlaps}=await import('../src/town/cityWalks.ts')
const {cityLife,cityShift,stroll}=await import('../src/town/cityLife.ts')
const {errands,momentAt}=await import('../src/town/cityErrands.ts')
const {createAvatar}=await import('../src/avatar/model.ts')
const {defaultLook,idle}=await import('../src/avatar/options.ts')
const {skyAt}=await import('../src/town/daylight.ts')
const {landmarks,lakeStops,lakeWalks}=await import('../src/town/map.ts')
const {enableTerrain}=await import('../src/town/terrain.ts')
enableTerrain(JSON.parse(readFileSync(new URL('../src/town/relief.json',import.meta.url),'utf8')))
const grid=cityWalks(data,walk)
const anchors=grid.all().filter(r=>r.fixed)

test('학교와 상가, 주택가, 공원과 일반 보도에서 차도나 물에 들어가지 않는 길을 고른다',()=>{
 const counts={}
 for(const r of grid.all()){
  const valid=safeWalk(walk,r.a,r.b)
  if(r.fixed)assert.ok(valid,JSON.stringify(r))
  if(!valid)continue
  counts[r.district]=(counts[r.district]||0)+1
  assert.ok(walk.clear(r.a,r.b,.4))
 }
 for(const area of ['school','park','home','shop','street'])assert.ok(counts[area]>30,area)
 for(const stop of [...lakeStops,...lakeWalks,...landmarks.filter(p=>p.id==='gate'||p.id==='entrance')]){
  assert.ok(grid.around(stop,12,'day').some(r=>r.fixed),stop.name)
 }
 const a=anchors[0]
 assert.equal(overlaps(a,a),true)
 assert.equal(overlaps(a,anchors.at(-1)),false)
 assert.equal(safeWalk(walk,{x:56.1,z:4.6},{x:59,z:10.8}),false)
})

test('아침 등굣길과 저녁 산책길의 인원과 걸음이 달라지고 대화하는 두 사람은 적당히 떨어져 선다',()=>{
 const open=(district,t)=>grid.all().filter(r=>r.district===district&&awake(r,t)).length
 assert.ok(open('school','morning')>open('school','evening'))
 assert.ok(open('shop','day')>open('shop','morning'))
 const runner=anchors.find(r=>r.district==='park'&&!r.pair)
 assert.ok(stroll(runner,2,'morning',false).run)
 assert.ok(!stroll(runner,2,'day',false).run)
 for(const r of anchors.filter(r=>r.pair)){
  let talk=0,walked=0
  for(let k=0;k<600;k++){
   const a=stroll(r,k*.06,'day',false),b=stroll(r,k*.06,'day',true)
   const gap=Math.hypot(b.x-a.x,b.z-a.z)
   assert.ok(gap>1.57)
   if(a.talk){
    assert.equal(a.move,0)
    assert.equal(b.move,0)
    assert.ok(Math.abs(gap-1.58)<.001)
    assert.ok(Math.cos(a.look-b.look)<-.99)
    talk++
   }
   if(a.move>0)walked++
  }
  assert.ok(talk>20&&walked>20,r.district)
 }
})

test('화면 가까운 3D 주민만 갱신하고 학생과 겹치면 양보한다. 이동과 정리 뒤에도 원래 충돌망은 유지된다',()=>{
 const original=walk.solid,art={root:new Group(),walk,animators:[],disposeCallbacks:[],range:1}
 cityLife(art,data)
 const group=art.root.children[0],tick=art.animators[0]
 let t=0
 const step=(p,view=northView,dt=.016)=>{
  tick(t+=dt,p,view)
  art.root.updateMatrixWorld(true)
  const people=group.children.filter(o=>o.visible)
  for(const o of people){
   const {x,z}=o.position
   assert.ok(walk.walkable(x,z,.36))
   assert.ok(Math.hypot(x-p.x,z-p.z)>.35)
   assert.ok(o.getObjectByName('머리')?.isBone)
  }
  assert.ok(people.length<=7)
  return people
 }
 for(const p of [{x:45,z:6},{x:-701,z:-395},{x:-41,z:-60},{x:41,z:-107},{x:63,z:39},{x:79,z:-66},...lakeStops,...lakeWalks]){
  let max=0
  for(let i=0;i<60;i++)max=Math.max(max,step(p,i<30?northView:quarterView).length)
  assert.ok(max>=1,p.name)
 }
 for(let i=0;i<220;i++)step({x:39+i*.05,z:4.2},northView,.055)
 assert.ok(group.children.length<=3)
 assert.equal(walk.solid,original)
 assert.ok(walk.clear({x:40.5,z:4.2},{x:48.5,z:4.2},.45))
 art.disposeCallbacks[0]()
 assert.equal(art.root.children.length,0)
 assert.equal(group.children.length,0)
})

test('도시의 시각과 날씨를 따른다. 시민은 비에만 왼손으로 우산을 들고 오른손은 장보기에 쓴다',()=>{
 const weather=(hour,word)=>skyAt(Date.UTC(2026,6,17,hour-9),word,'summer')
 assert.deepEqual([5,6,10,11,16,17].map(h=>cityShift(weather(h,'비').hour)),
  ['evening','morning','morning','day','day','evening'])
 const sun={sky:weather(13,'맑음')}
 const art={root:new Group(),walk,animators:[],disposeCallbacks:[],range:1,sun}
 cityLife(art,data)
 const root=art.root.children[0],tick=art.animators[0],shop={x:-701,z:-395}
 let t=0
 const get=()=>root.getObjectsByProperty('name','동네 우산')
 const run=(p,frames)=>{
  for(let i=0;i<frames;i++)tick(t+=.016,p,quarterView)
  root.updateMatrixWorld(true)
 }
 run(shop,60)
 assert.equal(get().length,0)
 sun.sky=weather(13,'소나기')
 run(shop,60)
 const all=get()
 assert.equal(all.length,2)
 let disposed=0
 for(const o of all){
  assert.ok(o.geometry.attributes.position.count/3<1250)
  o.geometry.addEventListener('dispose',()=>disposed++)
 }
 const names=new Set()
 for(const hour of [7,13,19]){
  sun.sky=weather(hour,'비')
  for(const p of [shop,{x:45,z:6},{x:63,z:39},{x:79,z:-66},{x:-41,z:-60},...lakeStops,...lakeWalks]){
   run(p,50)
   for(const r of root.children.filter(o=>o.visible)){
    const o=r.getObjectByName('동네 우산')
    assert.ok(o,r.name)
    names.add(r.name)
    const hands=r.getObjectsByProperty('name','손')
    assert.equal(o.parent,hands[1])
    const palm=o.parent.getWorldPosition(new Vector3())
    const grip=o.getWorldPosition(new Vector3())
    assert.ok(grip.distanceTo(palm)<1e-5)
    assert.ok(grip.distanceTo(hands[0].getWorldPosition(new Vector3()))>.32*r.scale.x)
    const crown=o.localToWorld(new Vector3(0,1.061,0))
    const height=(crown.y-r.position.y)/r.scale.x
    assert.ok(height>1.88&&height<2.13,r.name+' '+height)
    const head=r.getObjectByName('머리').localToWorld(new Vector3(0,.55,0))
    const nearest=new Line3(grip,crown).closestPointToPoint(head,true,new Vector3())
    assert.ok(head.distanceTo(nearest)>.22*r.scale.x)
    const up=crown.sub(grip).normalize().y
    assert.ok(up>.918&&up<.996)
   }
  }
 }
 assert.ok(names.size>=7)
 sun.sky=weather(19,'비 그침')
 run(shop,1)
 assert.equal(get().length,0)
 assert.equal(disposed,2)
 sun.sky=weather(19,'눈')
 run(shop,20)
 assert.equal(get().length,0)
 art.disposeCallbacks[0]()
})

test('카메라와 산책 지도는 두 손에 맞고, 사과는 장바구니에서 꺼냈다가 손을 놓기 전에 돌려놓는다',()=>{
 for(const kind of ['map','photo','apple']){
  const avatar=createAvatar({...defaultLook(3),top:kind==='apple'?1:4},{lite:true})
  avatar.root.rotation.y=.73
  avatar.root.position.set(44,1,-29)
  const props=errands(avatar.root,kind==='apple')
  const hands=avatar.root.getObjectsByProperty('name','손')
  const at=o=>o.getWorldPosition(new Vector3())
  let start,high
  for(let i=0;i<=100;i++){
   avatar.pose({...idle,time:i*.04})
   props.draw({kind,phase:i/100},1,0)
   avatar.root.updateMatrixWorld(true)
   if(kind==='apple'){
    const bag=avatar.root.getObjectByName('장바구니')
    const apple=bag.getObjectByName('사과')
    if(i===0)start=apple.position.clone()
    if(i===58)high=apple.position.y
    if(i===100){
     assert.ok(high-start.y>.22)
     assert.ok(start.distanceTo(apple.position)<1e-6)
    }
    assert.ok(at(hands[0]).distanceTo(at(bag))<.001)
    if(i>=33&&i<=79)assert.ok(Math.abs(at(hands[1]).distanceTo(at(apple))-.068)<.002)
   }else if(i>=14&&i<=85){
    if(kind==='map'){
     const map=avatar.root.getObjectByName('호수 산책 지도')
     map.children.forEach((p,j)=>{
      const grip=p.localToWorld(new Vector3(j?.244:-.244,0,-.118))
      // 손바닥 중심보다 손가락 쪽이 종이 모서리에 닿는다.
      assert.ok(Math.abs(grip.distanceTo(at(hands[j]))-Math.hypot(.032,.03))<.002)
     })
     if(i===55)assert.ok(at(hands[0]).distanceTo(at(hands[1]))>.47)
    }else{
     const camera=avatar.root.getObjectByName('즉석카메라')
     hands.forEach((hand,j)=>{
      const grip=camera.localToWorld(new Vector3(j?.189:-.189,0,-.023))
      assert.ok(grip.distanceTo(at(hand))<.002)
     })
     const photo=camera.getObjectByName('즉석 사진')
     if(i===40)assert.equal(photo.visible,false)
     if(i===76)assert.equal(photo.scale.y,1)
    }
   }
  }
  props.dispose()
  for(const name of ['호수 산책 지도','즉석카메라','장바구니'])assert.equal(avatar.root.getObjectByName(name),undefined)
  avatar.dispose()
 }
})

test('정류장에서는 지도를, 상가에선 사과를, 호수에선 함께 찍는 사진을 본다. 비가 오면 소품을 접는다',()=>{
 const sun={sky:skyAt(Date.UTC(2026,6,1,4),'맑음','summer')}
 const art={root:new Group(),walk,animators:[],disposeCallbacks:[],range:1,sun}
 cityLife(art,data)
 const root=art.root.children[0],tick=art.animators[0]
 let t=0
 for(const [p,name] of [[{x:63,z:39},'map'],[{x:41.65,z:-106.48},'apple'],[lakeStops[0],'photo']]){
  let found=false
  for(let i=0;i<650;i++){
   tick(t+=.04,p,northView)
   const active=root.children.filter(o=>o.visible)
   if(!active.some(o=>o.userData.moment===name&&o.userData.phase>.46&&o.userData.phase<.54))continue
   if(name==='photo')assert.ok(active.some(o=>o.userData.moment==='pose'))
   found=true;break
  }
  assert.equal(found,true,name)
 }
 sun.sky=skyAt(Date.UTC(2026,6,1,4),'비','summer')
 tick(t+=.02,lakeStops[0],northView)
 for(const o of root.children.filter(o=>o.visible)){
  assert.equal(o.userData.moment,undefined)
  assert.ok(o.getObjectByName('동네 우산'))
  assert.ok(!o.getObjectByName('즉석카메라')?.visible)
 }
 const park=anchors.find(r=>r.district==='park'&&r.pair)
 const stop={time:4,wait:6.9,talk:true,returning:false}
 assert.equal(momentAt(park,stop,'evening',false,false,false).kind,'map')
 assert.equal(momentAt(park,stop,'evening',false,false,true).kind,'photo')
 art.disposeCallbacks[0]()
})

test('동작 줄이기에서는 손동작 연출을 생략하고 걸음과 날씨 대응을 유지한다',t=>{
 const previous=globalThis.matchMedia
 globalThis.matchMedia=()=>({matches:true})
 t.after(()=>{
  if(previous)globalThis.matchMedia=previous
  else delete globalThis.matchMedia
 })
 const sun={sky:skyAt(Date.UTC(2026,6,1,4),'맑음','summer')}
 const art={root:new Group(),walk,animators:[],disposeCallbacks:[],range:1,sun}
 cityLife(art,data)
 const group=art.root.children[0],tick=art.animators[0]
 let time=0
 for(const p of [lakeStops[0],{x:63,z:39},{x:41.65,z:-106.48}]){
  const positions=new Set()
  for(let i=0;i<390;i++){
   tick(time+=.06,p,northView)
   for(const o of group.children.filter(o=>o.visible)){
    assert.equal(o.userData.moment,undefined)
    positions.add(o.position.x.toFixed(1)+','+o.position.z.toFixed(1))
   }
  }
  assert.ok(positions.size>10)
  assert.equal(group.getObjectByName('호수 산책 지도'),undefined)
  assert.equal(group.getObjectByName('즉석카메라'),undefined)
 }
 sun.sky=skyAt(Date.UTC(2026,6,1,4),'비','summer')
 tick(time+=.06,{x:41.65,z:-106.48},northView)
 assert.ok(group.getObjectByName('동네 우산'))
 art.disposeCallbacks[0]()
})
