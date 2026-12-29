import * as T from 'three'
import type {TownArt} from './art'
import {Paint} from './paint'
import {drawVehicle,vehicleSize} from './pilotParking'
import {motorLights} from './motorLights'
import {riseAt} from './terrain'
import {lanes,fleet,light,roadTime,stripeAt,stripes,touches,trafficRoad,heads as signals,onLane,deck,
 crossingSignal,signalAt,signals as plan,type Car,type Clock} from '../field/shared/traffic'

const dark=0x213740,metal=0x617880,amber=0xffbe35
const models=[
 ['compact',0x6bc5ba],['sedan',0xfff3df],['shuttle',0xffbd25],
 ['suv',0x497da9],['truck',0x9acaca],['van',0xd96151]
] as const

export function streetTraffic(art:TownArt){
 const group=new T.Group()
 group.name='운정 전체 지도 교통';art.root.add(group)
 const paint=art.material('solid')
 // 차량 모델과 광원은 종류별로 한 번만 만든다.
 function batch(model:Paint,n:number,material=paint){
  const mesh=new T.InstancedMesh(model.build(),material,n)
  mesh.count=0;mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh)
  return mesh
 }
 const capacity=lanes.reduce((sum,lane)=>sum+lane.slots.length-1,0)
 const bodies=models.map(([type,c])=>{
  const p=new Paint();drawVehicle(p,0,0,[type,c,0]);return batch(p,Math.max(128,Math.ceil(capacity/6)+lanes.length))
 })
 const optics=motorLights(capacity,models.map(([type])=>vehicleSize(type)))
 group.add(optics.mesh)
 const luminous=new T.MeshBasicMaterial({vertexColors:true})
 const lamp=(c:number)=>{
  const p=new Paint()
  p.ellipsoid(0,0,0,.137,.137,.125,c,10,5)
  return batch(p,Math.max(stripes.length,signals.length)*2,luminous)
 }
 const lights=[lamp(0xff4935),lamp(0xffc127),lamp(0x61ff90)]
 const people=[false,true].map(go=>{
  const p=new Paint(),ink=go?0x66ff91:0xff604a
  p.ellipsoid(0,.17,0,.061,.061,.032,ink,9,5)
  p.rod([0,.093,0],[0,-.061,0],.043,ink)
  for(const s of [-1,1]){
   p.rod([0,.062,0],[s*.115,go?s*.062:-.045,0],.023,ink)
   p.rod([0,-.043,0],[s*(go?.106:.04),-.199,0],.028,ink)
  }
  return batch(p,Math.max(stripes.length,signals.length)*2,luminous)
 })
 const posts=new Paint(),heads=new Paint()
 // 한쪽은 보행자 신호, 반대 차로에는 차량용 신호를 설치한다. 위에서 읽히도록 살짝 기울인다.
 posts.post(0,0,0,2.65,.069,metal,9)
 posts.post(0,0,.005,.36,.136,dark,9)
 for(let i=0;i<3;i++)posts.post(0,0,.45+i*.2,.098,.075,amber,8)
 posts.box(0,2,0,.59,1.27,.29,dark)
 for(const s of [-1,1]){
  posts.box(0,2+s*.297,.15,.487,.533,.038,0x12252c)
  posts.box(0,2.302+s*.298,.164,.578,.043,.17,metal)
 }
 posts.box(0,1.209,.061,.248,.265,.124,amber)
 posts.box(0,1.212,.132,.119,.121,.04,dark)
 heads.post(0,0,0,4.25,.094,metal,10)
 heads.post(0,0,0,.66,.17,dark,10)
 heads.rod([0,4.17,0],[2.89,4.17,0],.085,metal)
 heads.rod([0,3.4,0],[1.1,4.17,0],.042,metal)
 heads.box(2.15,3.92,0,1.39,.55,.33,dark)
 heads.box(2.15,4.193,0,1.46,.066,.49,amber)
 for(const u of [-.44,0,.44])heads.ellipsoid(2.15+u,3.92,.169,.151,.151,.021,0x0f2328,9,4)
 const poles=batch(posts,stripes.length*2),arms=batch(heads,signals.length)
 const signs=stripes.flatMap(q=>{
  const dx=(q.b[0]-q.a[0]),dz=(q.b[1]-q.a[1]),l=Math.hypot(dx,dz)
  return [-1,1].map(s=>{
   const x=(q.a[0]+q.b[0])/2+s*((q.span/2+.71)*dx-(q.width/2+.56)*dz)/l
   const z=(q.a[1]+q.b[1])/2+s*((q.span/2+.71)*dz+(q.width/2+.56)*dx)/l
   return {x,z,y:riseAt(x,z),a:.18*s,signal:crossingSignal(q)}
  })
 })
 const approaches=signals.map(([x,z,a,main],i)=>({x,y:riseAt(x,z),z,a,main,signal:plan.heads[i]}))
 const matrix=new T.Matrix4(),offset=new T.Matrix4()
 const put=(mesh:T.InstancedMesh,u=0,y=0,v=0)=>{
   if(u||y||v)offset.makeTranslation(u,y,v).premultiply(matrix)
   mesh.setMatrixAt(mesh.count++,u||y||v?offset:matrix)
 }
 const all=[...bodies,optics.mesh,poles,arms,...people,...lights]
 let cars:Car[]=[],time=0,clock:Clock|undefined,focus={x:0,z:0}
 const api={
  crossings:stripes,
  sample:():{now:number;clock?:Clock}=>({now:Date.now()}),
  get cars(){return cars},get state(){return {...light(time,signalAt(focus.x,focus.z)),time,lanes:clock?.lanes,hold:Object.values(clock?.lanes??{}).find(b=>b.hold)?.hold||''}},
  manual(x:number,z:number,r:number){
   return !!clock&&trafficRoad(x,z)&&art.walk.walkable(x,z,r,true)
  },
  blocked(x:number,z:number){
   return trafficRoad(x,z)&&cars.some(c=>c.y<.01&&c.speed<.01&&touches(c,{x,z}))
  },
  wait(x:number,z:number,u:number,v:number){
   if(!trafficRoad(u,v)||!art.walk.solid.road.contains(u,v,.32)||art.walk.solid.road.contains(x,z,.31))return false
   const state=light(time,signalAt(u,v))
   return !clock||!state.walk||state.flash
  },
  tip(x:number,z:number){
   const q=stripeAt(x,z,1.65)
   if(!q&&(!trafficRoad(x,z)||!art.walk.solid.road.contains(x,z,.38)))return ''
   if(!clock)return '교통 신호 연결 중'
   const guide=q&&!art.walk.solid.road.contains(x,z,.05)?'　Space 꾹':''
   const stopped=cars.find(c=>clock?.lanes?.[c.line]?.hold&&onLane(c.line,{x,z}))
   if(stopped)return clock.lanes[stopped.line].hold==='brake'?'차량 긴급 정지 · 인도로 이동하세요':'횡단 중인 친구를 기다려요'
   if(!q||!stripeAt(x,z)&&art.walk.solid.road.contains(x,z,.05))return '차도예요! 인도로 돌아가 횡단보도를 이용해요.'
   const state=light(time,crossingSignal(q))
   if(!state.walk)return '보행 신호 · 빨간불　'+state.seconds+'초 후 초록불'+guide
   return state.flash?'초록불 점멸 · 건너던 친구만 마저 건너요':'초록불　'+state.seconds+'초 · 차가 멈췄는지 살펴요'+guide
  }
 }
 art.animators.push((_,p)=>{
  const sample=api.sample()
  clock=sample.clock
  const range=art.inspection?art.range*20+175:Math.min(165,Math.max(35,art.range*16))
  group.visible=!!clock
  if(!group.visible||!clock){cars=[];return}
  time=roadTime(clock,sample.now)
  const close=(q:{x:number,z:number})=>Math.abs(q.x-p.x)<range&&Math.abs(q.z-p.z)<range
  focus=p
  for(const m of all)m.count=0
  cars=fleet(time,clock.lanes,p,range)
  for(const car of cars){
   if(!close(car))continue
   const {x,z,dx,dz}=car
   matrix.makeRotationY(Math.atan2(dx,dz))
   if(car.y)matrix.multiply(offset.makeRotationX(-Math.atan((deck(x+dx)-deck(x-dx))*.5)))
   matrix.setPosition(x,riseAt(x,z)+car.y,z)
   put(bodies[car.model]);optics.put(car,matrix)
  }
  if(art.sun)optics.light(art.sun.sky,time/1000)
  for(const post of signs){
   if(!close(post))continue
   const sig=light(time,post.signal),go=sig.walk
   matrix.makeRotationY(post.a).setPosition(post.x,post.y,post.z);put(poles)
   if(!go||!sig.flash||sig.t%500<340)put(people[+go],0,go?1.699:2.297,.188)
  }
  for(const post of approaches){
   if(!close(post))continue
   const sig=light(time,post.signal)
   matrix.makeRotationY(post.a).setPosition(post.x,post.y,post.z);put(arms)
   const color=sig.phase===(post.main?'main':'side')?sig.amber?1:2:0
   put(lights[color],2.15+(color-1)*.44,3.97,.274)
   put(lights[color],2.15+(color-1)*.44,4.218,0)
  }
  for(const m of all){
   m.visible=m.count!==0
   if(m.visible){m.instanceMatrix.clearUpdateRanges();m.instanceMatrix.addUpdateRange(0,m.count*16);m.instanceMatrix.needsUpdate=true}
  }
 })
 return api
}
