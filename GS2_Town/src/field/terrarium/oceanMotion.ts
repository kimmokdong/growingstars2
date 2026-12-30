import * as T from 'three'
import type {Life} from './ecology.ts'
import {seed as random} from '../../school/surfaces.ts'
import {originals} from './fishTraits.ts'
import {pose,rig} from './fishRig.ts'

type Profile=[length:number,x:number,y:number,z:number,speed:number,beat:number,travel:string,special:string,rest:string]
// 관찰 배율의 길이와 평소 유영층이다. 이동·탐색·정지 시간은 개체별로 뽑는다.
export const behavior:Record<string,Profile>={
 koi:[2.21,-1.5,2.63,.81,.91,4.7,'천천히 순회하는 중','입을 바닥으로 기울여 먹이를 찾는 중','지느러미로 자세를 잡는 중'],
 silver:[.93,-1,3.96,.28,1.24,9,'무리의 물살을 따라가는 중','이웃과 함께 방향을 바꾸는 중','흐르는 물을 마주보는 중'],
 sunny:[1.42,2.1,1.74,-.55,.72,6,'물풀 옆을 지나는 중','수초 틈을 살피는 중','풀 그늘에서 쉬는 중'],
 loach:[1.28,.76,.84,.8,.65,9,'모래 위를 굽이치는 중','수염으로 바닥을 더듬는 중','바닥에 머무르는 중'],
 catfish:[2.82,-1,1.18,.12,.68,4.5,'낮은 곳을 가로지르는 중','유목 그늘에서 수염을 펼치는 중','바닥에서 숨을 고르는 중'],
 goldfish:[1.97,-1.7,2.08,.76,.69,5.4,'느긋하게 방향을 바꾸는 중','꼬리를 펼치는 중','물풀 곁에 머무르는 중'],
 guppy:[1.07,.06,3.76,.39,1.13,8.2,'수면을 따라 헤엄치는 중','몸을 굽혀 꼬리를 보여 주는 중','천천히 떠 있는 중'],
 betta:[1.88,1.84,2.98,.15,.72,5.7,'긴 지느러미로 물살을 가르는 중','수면에서 공기를 마시러 가는 중','지느러미를 접고 쉬는 중'],
 neon:[.96,-.8,3.68,.03,1.11,9.2,'그늘에서 함께 헤엄치는 중','대열을 바꾸는 중','무리와 거리를 맞추는 중'],
 piranha:[1.76,1,2.36,.54,.92,6.5,'앞쪽을 살피는 중','빠르게 돌진하는 중','물살 속에 멈춰 선 중'],
 clown:[1.04,-2.05,1.53,.62,.69,8.2,'말미잘 주변을 맴도는 중','촉수 사이로 돌아가는 중','촉수 곁에 머무는 중'],
 tang:[1.82,-.97,3.56,.27,1.08,6.5,'산호 위를 순회하는 중','산호 가지 사이로 들어가는 중','산호 곁에 머무르는 중'],
 horse:[1.37,2.36,1.91,.74,.26,15,'몸을 세워 천천히 이동하는 중','해초 곁에서 자세를 잡는 중','등지느러미로 균형을 잡는 중'],
 puffer:[1.54,1.28,2.59,.02,.68,7.7,'작은 지느러미를 젓는 중','물을 머금어 배를 부풀리는 중','제자리에 떠 있는 중'],
 ray:[3.18,-.85,1.14,.12,.83,3.94,'모래 바닥을 스치는 중','가슴지느러미를 펴고 떠오르는 중','모래 위에 쉬는 중'],
 shark:[4.82,.39,3.19,.15,.69,2.15,'큰 꼬리를 저으며 순항하는 중','입을 벌리고 물을 거르는 중','천천히 활공하는 중']
}
const {sin,cos,atan2,PI,min,max,abs}=Math
const limit=(x:number,a:number,b:number)=>Math.max(a,Math.min(b,x))
const delta=(a:number,b:number)=>atan2(sin(b-a),cos(b-a))
const school=['silver','guppy','neon']

export function swimmers(scene:T.Scene,ids:string[],seed:number,count=ids.length,rearFrom=Infinity):Life{
 const seen:Record<string,number>={}
 const actors=ids.map((id,i)=>{
   const cfg=behavior[id],deep=i>=rearFrom,key=(deep?'deep':'')+id
   const n=seen[key]??0
   seen[key]=n+1
   const rng=random((seed+1)*37191+7919*i)
   const [size,x,y,z,speed]=cfg,swarm=school.includes(id)
   const length=size*(deep?.8:1)*(n?(.83+.16*rng()):1)
   const station=deep?-9.38:0
   const h=deep?(swarm?3.07:id==='loach'?1:id==='tang'?2.64+n*.53:id==='ray'?1.23:1.89):id==='koi'&&n?3.18:y
   const root=new T.Group()
   root.name=id
   if(id==='ray')root.userData.pitch=.92
   rig(root,originals[id])
   root.scale.setScalar(length)
   scene.add(root)
   const angle=swarm?0:(n?-x:x)>0?PI:0
   root.position.set(swarm?(deep?-1.2:x-.81)+(n%3)*1.21+(n>2?.56:0):n?-x:x,
     h+(swarm&&n?(n>2?-.31:.187):0),
     station+(swarm&&n?(n%2?.74:-.71):n?-z:z))
   const goal=new T.Vector3(),velocity=new T.Vector3(cos(angle)*speed*.77,0,0)
   return {root,length,rng,cfg,id,h,station,swarm,deep,angle,velocity,goal,
     state:0,duration:0,timer:0,cooldown:0,stroke:4.37*i,action:0,pitch:0,bank:0,pace:1,bias:rng()*PI*2}
 })
 type Agent=typeof actors[number]
 const margin=(a:Agent)=>a.deep?2.12:a.id==='shark'?1.74:a.length>2.43?2.29:a.id==='clown'?2.86:3.12
 function decide(a:Agent,force=false,initial=false){
   const {rng:r,id,h,station:z,goal,root:{position:p},swarm}=a
   const roll=r()
   const go=initial?0:force?1:a.state===0&&roll<.23&&id!=='shark'?2:a.state!==1&&roll<.6&&a.cooldown<=0?1:0
   const edge=margin(a)
   a.state=go
   a.pace=.72+.42*r()
   a.duration=go===2?.62+2.07*r():go===1?2.8+r()*2.8:2.5+r()*4
   if(go===1)a.cooldown=6+r()*5
   goal.set(p.x>0?-edge*(.35+.64*r()):edge*(.35+.64*r()),
     h+(r()-.5)*(id==='loach'?.37:swarm?.29:.62),z+(r()-.5)*1.76)
   if(!initial&&go===0&&r()<.42){
     goal.x=edge*(r()*1.81-.91)
     goal.z=z+(p.z>z?-.94:.94)*(.5+r()*.53)
   }
   if(id==='horse')goal.set(2.23+r()*.5,1.76+.49*r(),.49+r()*.37)
   if(id==='puffer')goal.x=limit(goal.x,-1.87,1.34)
   if(id==='clown')goal.set(-2.89+r()*1.82,1.26+r()*.88,.42+r()*.61)
   if(go===2){
     goal.copy(p)
     if(id==='ray'||id==='loach')goal.y=.56
   }else if(go===1){
     if(id==='koi'||id==='loach'){
       goal.set(limit(p.x+r()*1.2-.6,-1.48,1.48),id==='loach'?.52:.89,z+.9)
       a.duration+=1.2
     }
     if(id==='sunny'||id==='catfish')goal.set(p.x<0?-2.48:2.48,1.19,z-.63)
     if(id==='clown')goal.set(-2.04,1.08,.62)
     if(id==='tang')goal.set(a.deep?1.68:-2.67,2.18,z-.4)
     if(id==='betta')goal.set(p.x*.58,5.18,z-.27)
     if(id==='ray')goal.y=1.91
     if(id==='piranha')a.duration=1.18
     if(id==='horse')goal.set(2.39,1.91,.74)
     if(id==='shark')goal.y=3.61
     if(id==='puffer'||id==='goldfish'||id==='guppy')goal.copy(p)
   }
   a.timer=a.duration
 }
 const aim=new T.Vector3(),diff=new T.Vector3(),course=new T.Vector3(),center=new T.Vector3(),next=new T.Vector3()
 function advance(a:Agent,dt:number,t:number){
   const {goal,id,length,station,root,swarm,cfg,velocity,bias}=a,p=root.position
   a.cooldown-=dt;a.timer-=dt
   if(a.timer<=0||(a.state===0&&p.distanceToSquared(goal)<.063))decide(a)
   const mid=a.state===1
   const active=mid&&(id!=='horse'||p.distanceToSquared(goal)<.023)
   a.action+=(Number(active)-a.action)*(1-Math.exp(-dt*3.7))
   const act=a.action,edge=margin(a)
   aim.copy(goal)
   aim.x=limit(aim.x,-edge,edge)
   aim.z=limit(aim.z,station-1.04,station+1.16)
   aim.sub(p)
   const range=aim.length()
   const burst=id==='piranha'?2.63:swarm?1.47:id==='puffer'?.22:1
   const speed=cfg[4]*a.pace*(mid?burst:1)
   aim.multiplyScalar(min(1.31,speed/max(.01,range)))
   let peers=0
   center.setScalar(0);course.setScalar(0)
   for(const other of actors){
     if(other===a||other.deep!==a.deep)continue
     diff.subVectors(p,other.root.position)
     const distance=diff.length(),clearance=(length+other.length)*(id==='shark'||other.id==='shark'?.25:.388)
     if(swarm&&other.id===id&&distance<3.25){
       center.add(other.root.position);course.add(other.velocity);peers++
     }
     if(distance<clearance+1.17){
       next.subVectors(velocity,other.velocity)
       const horizon=limit(-diff.dot(next)/max(.001,next.lengthSq()),0,.47)
       next.multiplyScalar(horizon).add(diff)
       const near=next.length()
       if(horizon>.02&&near<clearance+.06){
         const side=next.x
         next.x+=next.z*.81;next.z-=side*.81
         aim.addScaledVector(next.normalize(),(clearance+.06-near)*1.72)
       }
     }
     if(distance<clearance&&distance>.0001){
       diff.y*=.83
       const separation=(swarm?6.12:3.64)*(clearance-distance)/distance
       aim.addScaledVector(diff,separation)
       if(swarm&&distance<clearance*.68)velocity.addScaledVector(diff,separation*dt*2.23)
     }
   }
   // 어느 한 마리도 계속 앞장서지 않는다. 가까운 무리에서 방향과 속도를 배운다.
   if(peers&&a.state!==2&&!(mid&&id==='guppy')){
     const cohesion=.58+.21*cos(t*.69+bias)
     aim.addScaledVector(center.multiplyScalar(1/peers).sub(p),cohesion)
     aim.addScaledVector(course,.86/peers)
   }
   if(!a.state){
     aim.z+=.13*sin(t*.83+bias+p.x*.37)
     aim.y+=.057*cos(t*.72+bias+p.z)
   }
   aim.clampLength(0,speed*(swarm?1.58:1))
   velocity.lerp(aim,1-Math.exp(-dt*(id==='shark'?1.04:id==='piranha'?4.11:2.49)))
   let turn=0
   if(Math.hypot(velocity.x,velocity.z)>.046&&id!=='horse'){
      const yaw=atan2(-velocity.z,velocity.x)
      const rate=id==='shark'?.97:swarm?3.63:1.87
      turn=limit(delta(a.angle,yaw)*4,-rate,rate)
      a.angle+=turn*dt
   }
   if(id==='horse')p.addScaledVector(velocity,dt)
   else{
     const drive=max(.015*Math.hypot(velocity.x,velocity.z),velocity.x*cos(a.angle)-velocity.z*sin(a.angle))
     p.x+=cos(a.angle)*drive*dt
     p.z-=sin(a.angle)*drive*dt
     p.y+=velocity.y*dt
   }
   p.x=limit(p.x,-edge-.12,edge+.12)
   p.y=limit(p.y,.52,5.21)
   p.z=limit(p.z,station-1.19,station+1.27)
   const tilt=id==='horse'?0:id==='shark'?.15:.49
   const browse=mid&&(id==='koi'||id==='loach')?-.316+.067*sin(t*7):0
   const pitch=limit(velocity.y*.57+browse,-tilt,tilt)
   a.pitch+=(pitch-a.pitch)*(1-Math.exp(-dt*4))
   a.bank+=(turn*.112-a.bank)*(1-Math.exp(-dt*3.2))
   const effort=limit(velocity.length()/cfg[4],.04,1.35)
   const glide=T.MathUtils.smoothstep(sin(t*1.76+bias)+.43*sin(t*3.12+bias),.38,1.16)*(1-act)
   const gain=(.2+.59*effort+act*.2+.064*abs(turn))*(1-.55*glide)
   a.stroke+=dt*cfg[5]*(.39+.71*effort+.14*act+.08*abs(turn))*(1-.32*glide)
   root.rotation.set(a.bank+.031*sin(a.stroke*.73),a.angle+.045*sin(a.stroke)*gain
     +(id==='guppy'?act*.53*sin(t*8):0),a.pitch,'YZX')
   pose(root,a.stroke,gain,act,t,turn)
 }
 let previous=0,simulated=0
 for(const a of actors){
   decide(a,false,true)
   a.root.rotation.y=a.angle
 }
 function tick(t:number){
   const dt=limit(t-previous,0,.33)
   previous=t
   const steps=Math.ceil(dt*48)
   for(let s=0;s<steps;s++){
     simulated+=dt/steps
     for(const a of actors)advance(a,dt/steps,simulated)
   }
 }
 return {actors:actors.slice(0,count).map(a=>({root:a.root,radius:a.length*.54})),tick,
   state(i){const a=actors[i];return a?.cfg[6+a.state]?.toString()??''},
   react(i){const a=actors[i];if(a)decide(a,true)}
 }
}
