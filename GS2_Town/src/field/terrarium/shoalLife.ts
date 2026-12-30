import * as T from 'three'
import {seed as random} from '../../school/surfaces.ts'
import {yAt} from './aquaticHabitat.ts'
import type {Life} from './ecology.ts'
import type {FishGroup,FishTrait,Gait} from './fishTraits.ts'
import {rig,pose} from './fishRig.ts'

const {sin,cos,atan2,abs,min,max,PI,exp}=Math
const {clamp}=T.MathUtils
const ease=(k:number,dt:number)=>1-exp(-k*dt)
const delta=(a:number,b:number)=>atan2(sin(b-a),cos(b-a))
const travel:Record<Gait,string>={
 school:'이웃과 간격을 맞추며 헤엄치는 중',cruise:'꼬리로 물살을 밀며 순항하는 중',hover:'지느러미로 균형을 잡는 중',
 bottom:'바닥을 따라 먹이를 찾는 중',ambush:'숨을 곳으로 이동하는 중',eel:'온몸을 굽이쳐 헤엄치는 중',
 flat:'모래 위를 낮게 미끄러지는 중',roam:'주변을 살피며 헤엄치는 중'
}
const still:Record<Gait,string>={
 school:'무리의 방향을 살피는 중',cruise:'물살을 타며 활공하는 중',hover:'수중에 가만히 떠 있는 중',
 bottom:'바닥에 기대어 쉬는 중',ambush:'몸을 멈추고 먹잇감을 기다리는 중',eel:'몸을 낮추고 쉬는 중',
 flat:'바닥에 몸을 붙이고 쉬는 중',roam:'제자리에서 숨을 고르는 중'
}
const restChance:Record<Gait,number>={school:.09,cruise:.07,hover:.38,bottom:.34,ambush:.56,eel:.27,flat:.55,roam:.22}

// 바닥 표본이 바닥재를 뒤집을 때만 고운 입자가 입이나 몸 양옆에서 흩어진다.
export function silt(root:T.Group,r:()=>number,flat:boolean){
 const coords=new Float32Array(24*3)
 const attr=new T.BufferAttribute(coords,3)
 const g=new T.BufferGeometry()
 g.setAttribute('position',attr)
 const m=new T.PointsMaterial({size:.014,color:0xffdfa9,transparent:true,opacity:.52,depthWrite:false})
 const dust=new T.Points(g,m)
 dust.name='흩어지는 모래알'
 dust.frustumCulled=false
 root.add(dust)
 const start=Array.from({length:24},()=>[r(),r()-.5,r()-.5])
 return (t:number,power:number)=>{
  dust.visible=power>.03
  if(!dust.visible)return
  m.opacity=power*.68
  start.forEach(([offset,x,z],i)=>{
   const u=(t*1.15+offset)%1
   attr.setXYZ(i,(flat?x:.42+x*.14)-u*.13,(flat?-.02:-.077)+u*(.13+abs(x)*.34),z*((flat?.39:.07)+u*.31))
  })
  attr.needsUpdate=true
 }
}

function agent(f:FishTrait,index:number,total:number,n:number,deep:boolean,seed:number){
 const r=random((seed+1)*139+index*8719+n*59+(deep?1713:0))
 const root=new T.Group()
 root.name=f.name
 root.userData.member=index
 rig(root,f.asset,f)
 const flat=f.mode==='flat',fast=f.mode==='cruise',bottom=flat||f.mode==='bottom'
 const tall=[3388,3364,3365,3366,3387].includes(f.asset)
 const finSpan=tall||f.asset===3253||f.asset===3381
 // 같은 장면에서도 상대 길이는 압축해 작은 물고기가 가려지지 않게 한다.
 const length=clamp(.56+Math.sqrt(f.sizeMm)*.052,.76,2.54)*(deep?.81:1)*(n?.83+.16*r():1)*(tall?.86:1)
 const floor=length*(flat?.064:tall?.46:bottom?.159:.203)
 const home=deep?-9.18:0
 const lane=home+(index%2?.55:-.46)
 const x0=((index+.5)/total-.5)*(deep?3.72:5.45)
 const x=clamp(x0+(n%2?1:-1)*Math.ceil(n/2)*length*.53,-2.37,2.37)
 const z=lane+(n?((n%2?.43:-.42)+.18*(r()-.5)):0)
 const h=clamp(.35+f.depth*4.6, .33+floor,5.27-floor)
 root.position.set(x,h+(n?.44*(r()-.5):0),z)
 root.scale.setScalar(length)
 if(flat)root.userData.pitch=.76
 if(bottom&&!flat)root.userData.pitch=.24
 const radius=length*(finSpan?.68:.54)
 const angle=x0>0?PI:0
 const goal=new T.Vector3(),velocity=new T.Vector3(cos(angle)*f.speed*(bottom?.21:.67),0,0)
 const dust=flat||f.move==='sift'?silt(root,r,flat):undefined
 return {root,radius,angle,r,f,n,deep,h,home,length,lane,floor,flat,bottom,fast,goal,velocity,dust,
  pitch:0,phase:6.28*r(),energy:.77+.23*r(),activity:0,pace:1,mode:0,duration:0,left:0,wait:0,
  bank:0,bias:r()*PI*2,stamina:.91+.18*r(),cue:0,sharedGoal:new T.Vector3(),buried:0}
}
type Agent=ReturnType<typeof agent>
const edge=(a:Agent)=>a.deep?1.98:a.bottom?2.15:3.58-a.length*.41
function choose(a:Agent,forced=false,start=false){
 const {r,goal,root:{position:p},f,h,home}=a
 const roll=r(),w=edge(a)
 // 0 탐색, 1 종별 행동, 2 휴식. 직전 상태와 회복 시간에 따라 다음 선택이 달라진다.
 a.mode=start?0:forced?1:a.mode!==1&&a.wait<=0&&roll<.48?1:a.mode===0&&r()<restChance[f.mode]?2:0
 a.pace=(.69+.48*r())*a.stamina
 const direction=p.x>w*.45?-1:p.x< -w*.45?1:r()<.64?(cos(a.angle)>0?1:-1):(r()<.5?1:-1)
 const extent=f.mode==='hover'||f.mode==='ambush'?1.3:a.bottom?1.94:4.05
 goal.set(clamp(p.x+direction*(.63+r()*extent),-w,w),
  h+(r()-.5)*(a.flat?.21:f.mode==='school'?.47:.82),
  home+(r()-.5)*2.04)
 a.duration=1.8+r()*4.3
 if(a.mode===2){
  a.duration=(a.flat||f.mode==='ambush'?2.2:.61)+r()*(a.bottom?4.2:1.43)
  if(!a.fast){
   goal.copy(p)
   if(a.bottom)goal.y=.17+a.floor
  }
 }else if(a.mode===1){
  a.wait=5.6+r()*6.4
  a.duration=2.7+r()*2.5
  const side=p.x>0?1:-1
  switch(f.move){
   case 'dash':goal.x=-side*w;goal.y=p.y+(r()-.44)*.83;a.duration=.92+r()*.52;break
   case 'stalk':goal.set(-side*w*.72,p.y+.22+r()*.48,home+.24);a.duration=2.2+r()*1.3;break
   case 'rise':case 'glide':goal.set(f.move==='glide'?-side*w:p.x*.47,5.45-a.floor,home-.28);break
   case 'dive':goal.y=max(.63+a.floor,p.y-1.84-r());break
   case 'cover':goal.set(side*w*.91,max(1.13,h-.95),home-1.04);break
   case 'display':goal.copy(p);a.duration=2.7+r();break
   case 'sift':case 'graze':case 'settle':
    goal.set(clamp(p.x+r()*1.1-.55,-1.73,1.73),.18+a.floor,home+.49*r())
    a.duration=4.2+r()*2.3;break
   case 'pick':goal.set(side*w*.92,f.id==='picassoTrigger'?.18+a.floor:1.02+r()*.73,home-.87);a.duration=4.7+r();break
   case 'shoal':goal.set(-side*w,h+(r()-.5)*.58,home+(r()-.5)*1.87);break
   case 'drift':goal.y=p.y-.26;break
  }
  if(['rise','graze','pick','sift','cover','dive'].includes(f.move)){
   a.duration=max(a.duration,min(8.1,p.distanceTo(goal)/(f.speed*a.pace)+1.31))
   a.wait=max(a.wait,a.duration+2.1)
  }
 }
 a.left=a.duration

}

const aim=new T.Vector3(),diff=new T.Vector3(),neighbors=new T.Vector3(),alignment=new T.Vector3()
function advance(a:Agent,all:Agent[],dt:number,t:number){
 const {f,root,velocity:v,home,goal,length,flat,fast}=a,p=root.position
 a.left-=dt;a.wait-=dt
 if(a.cue>0){
  a.cue-=dt
  if(a.cue<=0){choose(a,true);goal.copy(a.sharedGoal)}
 }else if(a.left<=0||(!a.mode&&p.distanceToSquared(goal)<.12))choose(a)
 const active=a.mode===1,rest=a.mode===2
 const progress=1-a.left/a.duration
 const move=active?f.move:''
 const ambush=move==='stalk',strike=ambush&&progress>.62&&progress<.87
 const graze=move==='pick'||move==='graze'||move==='sift'
 const dig=move==='settle'||move==='sift'
 const rush=strike||move==='dash'
 const floor=yAt(p.x,p.z)+a.floor+.023
 const under=flat||dig||a.bottom&&rest
 const settled=under&&p.y-floor<.13
 // 몸을 모래에 붙여 흔들고 나서 눈 쪽은 남겨 둔 채 가라앉는다.
 const hide=f.mode==='flat'&&move==='settle'&&settled
 a.buried+=((hide?clamp((progress-.29)*2.6,0,1):0)-a.buried)*ease(4.6,dt)
 const bottom=floor-a.buried*a.floor*.64
 const edgeX=edge(a)
 const take=graze&&p.distanceToSquared(goal)<.43
 const power=active?1:0
 a.activity+=(power-a.activity)*ease(5.3,dt)
 const speed=f.speed*a.pace*(rush?2.95:ambush?.23:move==='shoal'?1.64:move==='glide'?1.65:
   move==='dive'?1.42:move==='drift'||rest&&fast?.64:dig&&!settled?1.4:1)
 aim.copy(goal)
 if(move==='display'){
  aim.x+=sin(t*4.9+a.bias)*.142
  if(f.id==='cleanerWrasse')aim.y+=.25*sin(t*6.7+a.bias)
 }
 if(take)aim.y+=.082*sin(t*8.4+a.bias)
 if(under)aim.y=dig||rest?bottom:floor+.12+.097*sin(a.phase*.5)
 aim.sub(p)
 // 거리가 멀면 순항, 도착 직전엔 감속한다. 매복은 이동의 마지막 구간만 급가속한다.
 aim.multiplyScalar(min(rush?5.7:1.52,speed/max(aim.length(),.001)))
 let count=0
 neighbors.setScalar(0);alignment.setScalar(0)
 for(const b of all){
  if(b===a||b.deep!==a.deep)continue
  diff.subVectors(p,b.root.position)
  const distance=max(.0001,diff.length()),same=f===b.f
  const gap=(length+b.length)*(same?.328:.41)
  if(distance<gap){
   // 긴 몸통은 머리·꼬리 방향으로 더 넓게 비킨다.
   const along=abs(diff.x*cos(a.angle)-diff.z*sin(a.angle))/distance
   diff.y*=flat?.05:1
   aim.addScaledVector(diff,(gap-distance)*(2.39+along*3.15)/distance)
  }
  // 사냥꾼이 근처에서 치고 나올 때만 작은 물고기가 옆으로 비킨다.
  if(!same&&b.length>length*1.32&&b.mode===1&&distance<b.length*1.14&&
   (b.f.move==='dash'||b.f.move==='stalk'&&b.left<b.duration*.38)){
   const toward=diff.x*cos(b.angle)-diff.z*sin(b.angle)
   if(toward>0)aim.addScaledVector(diff,2.36*(1-distance/(b.length*1.14))/distance)
  }
  if(same&&distance<max(2.86,length*2.63)){
   neighbors.add(b.root.position)
   alignment.add(b.velocity)
   count++
  }
 }
 // 무리의 중심과 평균 방향을 매 순간 주변 개체로부터 구한다. 리더 고정이나 녹화된 경로가 없다.
 if(count&&f.count>1&&!flat){
  const social=(f.mode==='school'||fast?1:.52)*(active&&move!=='shoal'?.26:1)
  const distance=neighbors.multiplyScalar(1/count).sub(p).length()
  aim.addScaledVector(neighbors,social*min(.84,distance*.54))
  aim.addScaledVector(alignment,social*.86/count)
 }
 if(!rest&&!dig){
  aim.z+=.14*sin(t*.9+a.bias+p.x*.37)
  aim.y+=.063*cos(t*.71+a.bias+p.z)
 }
 if(fast&&aim.lengthSq()<.14)aim.addScaledVector(v,.83)
 aim.clampLength(0,speed)
 v.lerp(aim,ease(rush?7.2:fast?1.82:3.6,dt))
 let turn=0
 if(Math.hypot(v.x,v.z)>.048){
  const rate=(fast?2.06:flat?1.52:2.97)*(rush?1.61:1)
  turn=clamp(delta(a.angle,atan2(-v.z,v.x))*4.2,-rate,rate)
  a.angle+=turn*dt
 }
 // 방향 급변 시 옆으로 미끄러지지 않도록 머리가 향하는 쪽으로 전진한다.
 const drive=Math.hypot(v.x,v.z)*clamp(1-abs(turn)*.19,.23,1)
 p.x=clamp(p.x+cos(a.angle)*drive*dt,-edgeX-.18,edgeX+.18)
 p.z=clamp(p.z-sin(a.angle)*drive*dt,home-1.25,home+1.28)
 p.y=clamp(p.y+v.y*dt,bottom,5.46-a.floor)
 if((abs(p.x)>edgeX+.14||abs(p.z-home)>1.26)&&!active)a.left=min(a.left,.25)
 const sip=f.id==='snakehead'&&move==='rise'&&p.y>4.88
 const pitch=sip?.32+.081*sin(t*5):take&&!flat?-.31+.094*sin(t*8.4+a.bias):clamp(v.y*.56,flat?-.075:-.44,flat?.074:.48)
 a.pitch+=(pitch-a.pitch)*ease(5.1,dt)
 a.bank+=(turn*(flat?.009:.087)-a.bank)*ease(3.45,dt)
 const effort=clamp(v.length()/f.speed,.01,1.74)
 const flick=dig&&settled?.72*max(0,sin(t*4.7+a.bias))*(1-a.buried):0
 a.energy+=((flat?.055:.19)+.58*effort+flick+(move==='display'?.49:0)-a.energy)*ease(4.7,dt)
 a.phase+=dt*f.beat*(.34+.77*effort+flick*1.33)*a.stamina
 const show=move==='display'?(f.id==='cleanerWrasse'?.49:.21)*sin(t*(f.id==='sailfish'?2.1:5.1)+a.bias):0
 root.rotation.set(a.bank+.016*sin(a.phase*.48),a.angle+show+.039*sin(a.phase)*a.energy,a.pitch,'YZX')
 pose(root,a.phase,a.energy,a.activity,t,turn)
 a.dust?.(t,settled?flick*1.17:0)
}

export function shoalLife(scene:T.Scene,group:FishGroup,seed:number):Life{
 const fish=group.fish
 const all=fish.map((f,i)=>agent(f,i,fish.length,0,false,seed))
 fish.forEach((f,i)=>{
  for(let j=1;j<f.count;j++)all.push(agent(f,i,fish.length,j,false,seed))
  // 안쪽 통로에도 같은 서식지의 개체를 배치하되 전경과는 독립적으로 행동한다.
  // 고등어 떼는 통로 뒤에서 넓게 선회한다. 모두 실제로 선택하고 따라갈 수 있는 같은 종의 개체다.
  const school=f.id==='chubMackerel'
  for(let j=0;j<(school?12:Math.min(2,f.count));j++){
   const a=agent(f,i,fish.length,j,true,seed)
   if(school){
    a.length*=.67;a.radius*=.67;a.floor*=.67
    a.root.scale.setScalar(a.length)
    a.h+=.58+Math.sin(j*2.4)*.56
    a.root.position.set((j%4-1.5)*.87+(a.r()-.5)*.3,a.h,a.home+(Math.floor(j/4)-1)*.84)
   }
   all.push(a)
  }
 })
 for(const a of all){
  scene.add(a.root);choose(a,false,true)
  a.root.rotation.y=a.angle
 }
 let previous=0,elapsed=0
 return {
  actors:all.map(({root,radius})=>({root,radius})),
  tick(t){
   const dt=clamp(t-previous,0,.33),steps=Math.ceil(dt*45)
   previous=t
   for(let s=0;s<steps;s++){
    elapsed+=dt/steps
    for(const a of all)advance(a,all,dt/steps,elapsed)
   }
  },
  state(i){
   const a=all[i]
   return a.mode===1?a.f.active:(a.mode===0?travel:still)[a.f.mode]
  },
  react(i){
   const a=all[i]
   if(!a)return
   a.cue=0;choose(a,true)
   // 방향과 수심 변화는 가까운 이웃부터 전달한다. 모든 개체가 동시에 겹치는 것을 피한다.
   if(a.f.count>1&&a.f.mode==='school')for(const b of all){
    if(b!==a&&b.f===a.f&&b.deep===a.deep){
     b.cue=.05+.067*b.root.position.distanceTo(a.root.position)+.11*b.r()
     b.sharedGoal.copy(a.goal)
     b.sharedGoal.x+=.52*(b.r()-.5)
     b.sharedGoal.z=clamp(b.sharedGoal.z+.93*(b.r()-.5),b.home-1.12,b.home+1.12)
     b.sharedGoal.y+=.29*(b.r()-.5)
    }
   }
  }
 }
}
