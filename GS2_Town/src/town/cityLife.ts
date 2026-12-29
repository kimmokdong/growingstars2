import {Group,Sphere,type Mesh,type BufferGeometry,type MeshLambertMaterial} from 'three'
import {createAvatar} from '../avatar/model.ts'
import {defaultLook,type Pose} from '../avatar/options.ts'
import {disk} from '../activities/art.ts'
import {difference,distance,heading} from '../activities/life.ts'
import {cityWalks,overlaps,safeWalk,type Walk} from './cityWalks.ts'
import {cityUmbrella} from './cityUmbrella.ts'
import {errands,momentAt,type Moment} from './cityErrands.ts'
import {shiftAt,type Shift} from './neighbors.ts'
import {riseAt} from './terrain.ts'
import type {TownArt} from './art.ts'
import type {MapData,Point} from './map.ts'

const clamp=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(v:number)=>clamp(v)**2*(3-2*clamp(v))
export function cityShift(hour?:number):Shift{
 return hour===undefined?shiftAt(Date.now()):hour>=6&&hour<11?'morning':hour>=11&&hour<17?'day':'evening'
}
const clothes=[
 // 키, 머리, 상의, 옷색, 하의, 가방. 같은 교복이어도 가방과 신발은 다르다.
 [.93,1,2,4,1,0],[.98,4,1,3,2,1],[.89,7,0,6,0,4],
 [1.13,12,5,7,3,3],[1.09,3,4,2,1,2],[1.11,5,2,1,3,2],
 [1.14,2,1,5,1,3],[1.1,9,3,6,3,3],[1.08,6,3,2,0,3],[1.06,10,1,4,1,3]
]
function styles(r:Walk,shift:Shift){
 if(r.district==='school')return shift==='evening'?[3,4,1]:[0,1,2]
 if(r.district==='shop')return shift==='morning'?[4,6,5]:[6,7,3]
 if(r.district==='park')return shift==='day'?[4,5,2,8]:[8,9,4]
 if(r.district==='home')return shift==='evening'?[7,6,5]:[3,0,4,1]
 return [3,5,4,9]
}

// 직선 보도 양끝에서는 속도를 줄여 발을 붙인다. 두 명은 중앙에 마주 서고 번갈아 인사한다.
export function stroll(r:Walk,t:number,shift:Shift,partner:boolean){
 const speed=r.district==='park'&&shift!=='day'&&!r.pair?1.88:
  r.district==='school'&&shift==='morning'?1.42:r.district==='shop'?.89:1.12
 const length=r.pair?r.length/2-.79:r.length
 const ease=.28,travel=length/speed+ease
 const pause=r.pair?6.9:r.district==='shop'||r.district==='park'||r.station==='b'?4.65:2.6
 const rest=r.station==='a'||r.district==='shop'?4.65:1.75+(r.seed%8)*.21
 const now=(t+(r.seed%1709)*.043)%(2*travel+pause+rest)
 const returning=now>=travel+pause,leg=now-(returning?travel+pause:0)
 const walking=leg<travel
 const elapsed=Math.min(leg,travel),remaining=travel-elapsed
 const along=speed*(elapsed<ease?elapsed*elapsed/(2*ease):
   remaining<ease?travel-ease-remaining*remaining/(2*ease):elapsed-ease*.5)
 const moved=returning?length-along:along
 const u=partner?1-moved/r.length:moved/r.length
 const facing=heading(r.a,r.b)+(partner?Math.PI:0)
 const talk=r.pair&&!walking&&!returning
 const time=walking?0:leg-travel
 const look=talk?facing:walking?facing+(returning?Math.PI:0):
  r.district==='shop'?heading(r.a,r.b)+r.side*Math.PI/2:facing+(returning?0:Math.PI)-.73
 return {x:r.a.x+(r.b.x-r.a.x)*u,z:r.a.z+(r.b.z-r.a.z)*u,
  move:speed*clamp(Math.min(elapsed,remaining)/ease),look,time,talk,run:speed>1.65,returning,wait:returning?rest:pause}
}

// 학생용 공용 재질은 건드리지 않는다. 한 사람의 화면 가장자리 전환은 그 사람에게만 적용한다.
function makeCitizen(id:number){
 const [size,hair,top,topColor,bottom,bag]=clothes[id]
 const avatar=createAvatar({...defaultLook(id+6),hair,top,topColor,bottom,bag,
  shoes:id<3?1:0,bottomColor:[0,4,2,7,0,1,5,0,7,0][id],weapon:2},{lite:true})
 const skin=avatar.root.children[0] as Mesh<BufferGeometry,MeshLambertMaterial>
 skin.castShadow=false
 const source=skin.material,mat=source.clone()
 mat.onBeforeCompile=source.onBeforeCompile
 mat.customProgramCacheKey=source.customProgramCacheKey
 mat.transparent=true
 skin.material=mat
 const root=new Group(),head=avatar.root.getObjectByName('머리')!
 root.name=['등굣길 학생','학교 친구','꼬마 독서가','산책하는 주민','숲길 탐방객','동네 이웃','시장 손님','장보는 주민','아침 운동','저녁 달리기'][id]
 root.scale.setScalar(size)
 root.add(avatar.root)
 const shade=disk(root,.33,'#27443f',0,.024,0,.22)
 shade.scale.y=.73
 const basket=id===6||id===7
 const props=errands(avatar.root,basket)
 let umbrella:ReturnType<typeof cityUmbrella>|undefined
 function putAway(){
  umbrella?.dispose()
  umbrella=undefined
 }
 let yaw=0,gaze=0,step=0
 function draw(p:Point,pose:Pose,a:number,headYaw:number,nod:number,alpha:number,dt:number,rain:boolean,view:Point,moment?:Moment){
  if(!root.parent||dt===0){yaw=a;gaze=headYaw}
  yaw+=difference(a,yaw)*(1-Math.exp(-dt*9))
  gaze+=(headYaw-gaze)*(1-Math.exp(-dt*7))
  root.position.set(p.x,riseAt(p.x,p.z),p.z)
  avatar.root.rotation.y=yaw
  if(pose.move){
   step=(step+dt*pose.move/size/(pose.action==='run'?1.65:1.05))%1
   pose.phase=step
  }
  // 양손이 바쁘면 고개로 인사한다. 우산을 든 쪽 팔은 걷는 도중에 흔들지 않는다.
  if(pose.greeting&&(basket||rain)){
   nod+=.17*Math.sin(Math.PI*pose.phase)**2
   pose.greeting=undefined
  }
  avatar.pose(pose)
  head.rotation.y+=gaze
  head.rotation.x+=nod
  if(rain){
   umbrella??=cityUmbrella(avatar.root,id)
   umbrella.carry(alpha,pose.time,view)
  }else umbrella?.fold()
  mat.opacity=alpha
  root.userData.opacity=alpha
  shade.material.opacity=.149*alpha
  props.draw(moment,alpha,pose.time?.085*Math.sin(step*2*Math.PI)*pose.move:0)
  root.userData.moment=moment?.kind
  root.userData.phase=moment?.phase
 }
 function dispose(){
  root.removeFromParent()
  putAway()
  props.dispose()
  avatar.dispose()
  mat.dispose();shade.geometry.dispose();shade.material.dispose()
 }
 return {id,root,draw,dispose,putAway,basket}
}
type Actor=ReturnType<typeof makeCitizen>
type Member={actor:Actor;alpha:number;offset:number;near:boolean;hello:number}
type GroupWalk={route:Walk;clock:number;pace:number;members:Member[];active:boolean;shift:Shift}

/** 도시 생활은 장식용이다. 학생, 활동, 서버 위치나 입력 대상에는 등록하지 않는다. */
export function cityLife(art:TownArt,data:MapData){
 const grid=cityWalks(data,art.walk)
 const group=new Group(),frustumBall=new Sphere()
 group.name='운정 이웃들'
 art.root.add(group)
 const pool=new Map<number,Actor>(),live=new Map<Walk,GroupWalk>()
 const low=(globalThis.navigator?.hardwareConcurrency??8)<=4
 const still=typeof matchMedia==='function'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 let previous=-1,next=0,average=.016,created=false,wet=false,cleared=-Infinity
 let last:Point={x:Infinity,z:Infinity}
 const cap=()=>low||average>.048?3:average>.031?5:7
 const used=()=>Array.from(live.values()).reduce((n,row)=>n+row.members.length,0)
 function borrow(route:Walk,index:number,shift:Shift){
  const ids=route.fixed&&route.district==='shop'&&!index?[6,7]:styles(route,shift)
  for(let k=0;k<ids.length+clothes.length;k++){
   const id=k<ids.length?ids[(route.seed+index+k)%ids.length]:k-ids.length
   let actor=pool.get(id)
   if(!actor){
    if(created)return
    created=true
    actor=makeCitizen(id);pool.set(id,actor)
   }
   if(actor.root.parent)continue
   group.add(actor.root)
   return {actor,alpha:0,offset:0,near:false,hello:-100}
  }
 }
 function release(row:GroupWalk){
  for(const m of row.members)m.actor.root.removeFromParent()
  live.delete(row.route)
 }
 function visible(x:number,z:number){
  if(!art.inspection)return true
  frustumBall.center.set(x,riseAt(x,z)+.86,z)
  frustumBall.radius=1.12
  return art.inspection.intersectsSphere(frustumBall)
 }
 function refresh(p:Point,t:number,shift:Shift,r:number){
  const wanted:Walk[]=[]
  let count=0
  for(const route of grid.around(p,r,shift)){
   const seats=route.pair?2:1
   if(count+seats>cap()||wanted.some(other=>overlaps(route,other)))continue
   if(art.inspection){
    const mid=grid.center(route)
    if(!visible(mid.x,mid.z)&&!visible(route.a.x,route.a.z)&&!visible(route.b.x,route.b.z))continue
   }
   wanted.push(route)
   count+=seats
   if(count===cap())break
  }
  for(const [route,row] of live)row.active=wanted.includes(route)&&row.shift===shift
  for(const route of wanted){
   if(live.has(route))continue
   live.set(route,{route,clock:t,pace:1,members:[],active:true,shift})
  }
 }
 const tick:TownArt['animators'][number]=(t,p,view)=>{
  const delta=t-previous,dt=Math.max(0,Math.min(.08,delta))
  if(previous>=0&&delta>0&&delta<.2)average+=(delta-average)*.035
  previous=t;created=false
  const sky=art.sun?.sky,rain=!!sky?.rain
  if(wet&&!rain){
   cleared=t
   for(const actor of pool.values())actor.putAway()
  }
  wet=rain
  const jump=distance(p,last)>32
  if(jump)for(const row of live.values())release(row)
  const radius=Math.min(low?16:25,Math.max(13,art.range*13))
  const aspect=(globalThis.innerWidth||1280)/(globalThis.innerHeight||720)
  const width=Math.max(9.4,4.3*aspect+1.2)
  if(t>=next||jump||distance(p,last)>2.4){
   refresh(p,t,cityShift(sky?.hour),radius)
   last={x:p.x,z:p.z};next=t+.36
  }
  for(const row of live.values()){
   const r=row.route
   if(row.active&&row.members.length<(r.pair?2:1)&&used()<cap()&&
     !Array.from(live.values()).some(other=>!other.active&&other.members.length&&overlaps(r,other.route))){
    const member=borrow(r,row.members.length,row.shift)
    if(member)row.members.push(member)
   }
   const nearby=row.members.some(m=>m.alpha>0&&distance(m.actor.root.position,p)<1.34)
   const pace=nearby?0:!rain?1:r.district==='park'&&row.shift!=='day'&&!r.pair?.62:.87
   row.pace+=(pace-row.pace)*(1-Math.exp(-dt*12))
   row.clock+=dt*row.pace
   let i=0
   for(const member of row.members){
    const second=i++===1,q=stroll(r,row.clock,row.shift,second)
    const dx=q.x-p.x,dz=q.z-p.z,d=Math.hypot(dx,dz)
    const across=dx*view.z-dz*view.x,depth=dx*view.x+dz*view.z
    const sideX=(r.b.z-r.a.z)/r.length,sideZ=(r.a.x-r.b.x)/r.length
    // 앞쪽 길목에서 학생을 만난 경우 옆의 안전한 보도만 사용한다. 담장 안으로 밀지 않는다.
    let aim=0
    if(d<2.45){
     const sign=Math.sign(member.offset)||Math.sign(dx*sideX+dz*sideZ)||1
     const off=sign*.78*smooth((2.45-d)/1.37)
     if(safeWalk(art.walk,q,{x:q.x+sideX*off,z:q.z+sideZ*off}))aim=off
    }
    member.offset+=(aim-member.offset)*(1-Math.exp(-dt*9))
    const at={x:q.x+sideX*member.offset,z:q.z+sideZ*member.offset}
    if(Math.abs(member.offset)>.01&&!art.walk.walkable(at.x,at.z,.52)){member.offset=0;at.x=q.x;at.z=q.z}
    const seen=d<(member.near?3.8:2.9)
    if(seen&&!member.near)member.hello=t
    member.near=seen
    const look=heading(at,p),nod=(t-member.hello)/1.21
    const speed=q.move*row.pace
    const pose:Pose={action:'idle',time:still?0:t+r.seed%19,phase:0,move:0,combo:0,expression:'smile'}
    const pause=q.talk?q.time-(second?2.69:.31):-1
    const greetTime=!second&&q.talk&&(r.district==='park'||r.district==='shop')?1.35:1.92
    if(speed>.07)Object.assign(pose,{action:q.run?'run':'walk',move:speed,expression:seen?'smile':'neutral'})
    else if(!still&&nearby&&nod<1)Object.assign(pose,{greeting:'wave',phase:nod})
    else if(!still&&pause>=0&&pause<greetTime)Object.assign(pose,{greeting:second?'thanks':'wave',phase:pause/greetTime,expression:'joy'})
    else if(!still&&!q.talk&&!nearby&&r.district==='park'&&q.time>.21&&q.time<1.84)
     Object.assign(pose,{greeting:'cheer',phase:(q.time-.21)/1.63})
    const face=nearby?look:q.look
    const gaze=seen?Math.max(-.62,Math.min(.62,difference(look,face))):q.talk?0:.17*Math.sin(t*1.32+r.seed)
    const bob=still?0:q.talk?.085*Math.sin(q.time*5+(second?2.4:0)):seen?.04*Math.sin(nod*5):0
    // 접근 시 서서히 나타나고, 학생보다 앞쪽에서 실루엣이 겹치면 양보한다.
    const inView=art.inspection?visible(at.x,at.z):art.range>1||Math.abs(across)<width+1&&Math.abs(depth)<10.8
    const wanted=row.active&&inView&&d<radius+1
    member.alpha=clamp(member.alpha+dt*(wanted?4.8:-3.4))
    const side=Math.abs(across+member.offset*(sideX*view.z-sideZ*view.x))
    const front=depth+member.offset*(sideX*view.x+sideZ*view.z)
    const cover=front<=0?1:rain?Math.max(smooth((side-.61)/.78),smooth((front-1.74)/1.21)):
     Math.max(smooth((side-.23)/.68),smooth((front-.97)/1.1))
    const alpha=member.alpha*smooth((distance(at,p)-.35)/.48)*cover
    const {actor}=member
    actor.root.visible=alpha>.03
    if(actor.root.visible){
     if(rain&&pose.action==='run')pose.action='walk'
     const moment=rain||sky?.snow||still||nearby?undefined:momentAt(r,q,row.shift,second,actor.basket,t-cleared<90)
     if(moment){
      pose.greeting=undefined
      if(moment.kind==='pose'){
       pose.greeting='wave'
       pose.phase=clamp((moment.phase-.16)/.66)
       pose.expression='joy'
      }
     }
     const open=rain&&!art.sun?.roofs?.contains(at.x,at.z)
     actor.draw(at,pose,face,moment?0:gaze,moment?0:bob,alpha,member.alpha<=dt*4.81?0:dt,open,view,moment)
    }
   }
   if(!row.active&&row.members.every(m=>m.alpha===0))release(row)
  }
 }
 art.animators.push(tick)
 art.disposeCallbacks.push(()=>{
  for(const actor of pool.values())actor.dispose()
  pool.clear();live.clear();group.removeFromParent()
 })
 return group
}
