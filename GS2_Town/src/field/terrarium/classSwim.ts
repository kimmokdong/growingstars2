import {Vector3} from 'three'
import {behavior} from './oceanMotion.ts'
import {silt} from './shoalLife.ts'
import {seed as random} from '../../school/surfaces.ts'
import {yAt} from './aquaticGround.ts'
import {rig,pose} from './fishRig.ts'
import {originals,type FishTrait,type Maneuver} from './fishTraits.ts'
import {identity,type Resident} from './residents.ts'
import {avoid,body,clamp,ease,face,lerp,roll,smoothstep,spaceApart} from './livingMotion.ts'

const {sin,cos,abs,atan2,max,sqrt}=Math
const specials:Record<string,Maneuver>={
 koi:'graze',loach:'sift',silver:'shoal',sunny:'cover',betta:'rise',catfish:'cover',
 guppy:'display',goldfish:'display',neon:'shoal',piranha:'dash',clown:'cover',tang:'pick',
 horse:'drift',puffer:'display',ray:'glide',shark:'drift'
}
const turns=['왼쪽 물길을 살피는 중','오른쪽 물길을 살피는 중','물살을 따라 천천히 이동']
const period=Math.PI*2
const temp=new Vector3(),center=new Vector3(),velocity=new Vector3()
const knots=Array.from({length:4},()=>new Vector3())

export function swimmer(row:Resident){
 const {card,seed}=row,{id}=card
 const trait='asset' in card?card as FishTrait:undefined
 const base=behavior[id],mode=trait?.mode
 const move=trait?.move??specials[id]
 const school=mode==='school'||move==='shoal'||id==='guppy'
 const flat=mode==='flat'||id==='ray'
 const low=flat||mode==='bottom'||mode==='eel'||id==='loach'||id==='catfish'
 const fast=mode==='cruise'||id==='shark'
 const upright=id==='horse',tall=upright||[3388,3364,3365,3366,3387].includes(trait?.asset??0)
 const speed=(trait?.speed??base[4])*(.87+.25*roll(seed,0,1))
 const size=clamp(trait?(.43+sqrt(card.sizeMm)*.057):base[0]*.86,.62,2.58)*(.92+.14*roll(seed,0,2))
 const a=body(row,size,size*(tall?.69:.55))
 rig(a.root,trait?.asset??originals[id],trait)
 if(low)a.root.userData.pitch=flat?.79:.31
 const clearance=size*(flat?.085:tall?.47:low?.137:.232)
 const height=clamp(trait?.depth!==undefined?.35+trait.depth*4.6:base[2],.38+clearance,5.12-clearance)
 const bias=roll(seed,0,3)*period
 const dust=move==='settle'||move==='sift'||move==='graze'?silt(a.root,random(seed),flat):undefined
 return {...a,height,speed,clearance,trait,move,school,flat,low,fast,upright,bias,dust,group:identity(id),
  burst:0,action:0,tail:bias,beat:trait?.beat??base[5],level:0,near:0,
  rest:0,join:0,slot:roll(seed,0,7),drive:0,vertical:0,crowd:1}
}
type Swimmer=ReturnType<typeof swimmer>

// 서로 다른 네 목표를 곡선으로 잇는다. 구간을 넘을 때 위치·속도·가속도가 이어진다.
function route(a:Swimmer,t:number,group:boolean,out:Vector3){
 const seed=group?a.group:a.seed
 const rate=group?2.86:clamp(2.25/a.speed,1.43,4.75)
 const clock=t/rate+roll(seed,0,8)*10,n=Math.floor(clock),u=clock-n
 const width=a.upright?.72:a.fast?3.17:a.low?2.72:3.08
 const home=a.upright?1.78:0
 for(let j=0;j<4;j++){
  const k=n+j-1
  // 불규칙한 폭과 깊이의 여울을 선택한다. 연속해서 같은 모서리로 몰리지 않는다.
  const angle=k*1.71+3.8*roll(seed,0,9)+(roll(seed,k,12)-.5)*2.23+1.29*sin(k*.583+period*roll(seed,0,43))
  const across=cos(angle)*(.66+.43*roll(seed,k,13))
  const depth=sin(angle)*1.47+(roll(seed,k,14)-.5)*1.01
  knots[j].set(home+width*across,a.height+(roll(seed,k,15)-.5)*(a.low?.48:group?.91:1.56),depth)
 }
 const v=1-u
 return out.copy(knots[0]).multiplyScalar(v*v*v/6)
  .addScaledVector(knots[1],(4-6*u*u+3*u*u*u)/6)
  .addScaledVector(knots[2],(1+3*u+3*u*u-3*u*u*u)/6)
  .addScaledVector(knots[3],u*u*u/6)
}

// 활동 사이에 미끄러지는 시간과 쉴 곳을 따로 고른다. 무리는 각자 빠져나왔다가 다시 합류한다.
function destination(a:Swimmer,t:number,out:Vector3,write:boolean){
 const {seed,move,bias,school,low,fast,flat}=a
 const clock=t/(6.7+a.slot*2.45)+a.slot,n=Math.floor(clock),u=clock-n
 const choice=roll(seed,n,19)
 const length=.38+.43*roll(seed,n,20)
 const event=smoothstep(u,.025,.24)*(1-smoothstep(u,length,.99))
 const action=choice<.44?event:0
 const rest=choice>(low?.65:fast?.94:.76)?event:0
 const time=t+.22*sin(t*1.19+bias)+.12*sin(t*.58+bias)
 route(a,time,false,out)
 if(school&&a.crowd>1){
  const gather=(.46+.42*smoothstep(sin(t*.46+bias),-.8,.61))*clamp(1.1-a.crowd*.024,.48,1)
  route(a,t,true,center)
  center.x+=(.61+a.crowd*.036)*sin(bias+t*.35)
  center.z+=(.72+a.crowd*.041)*cos(bias+t*.21)
  center.y+=(.39+a.crowd*.043)*sin(bias*3+t*.24)
  out.lerp(center,clamp(gather+.17*action,0,.92))
 }
 if(rest>.001&&!fast){
  const begin=(n-a.slot+.15)*(6.7+a.slot*2.45)
  route(a,begin,false,center)
  out.lerp(center,rest*(school?.42:.97))
 }
 const side=roll(seed,n,21)>.5?1:-1
 const x=roll(seed,n,22)*3.1-1.55,z=roll(seed,n,23)*1.72-.83
 const bottom=yAt(out.x,out.z)+a.clearance+.04
 const surface=5.33-a.clearance
 if(low)out.y=bottom+(flat?.071:.24)+.12*sin(t*.84+bias)
 if(action>.001){
  switch(move){
   case 'graze':case 'sift':case 'settle':
    out.lerp(temp.set(x,bottom+(flat?0:.07),z),action*.97);break
   case 'cover':case 'pick':
    out.lerp(temp.set(side*2.69,low?bottom+.17:1.04+.5*abs(x),-1.05+z*.27),action*.87);break
   case 'rise':case 'glide':
    out.y=lerp(out.y,a.flat?2.1:surface,action);break
   case 'dive':out.y=lerp(out.y,bottom+.38,action);break
   case 'display':out.z+=action*.34;break
   case 'dash':case 'stalk':{
    out.x+=action*side*(1.74*smoothstep(u,.25,.48)-.56)
    break
   }
   case 'drift':out.y-=action*.23;break
  }
 }
 const age=t-a.at/1000
 if(age<5.2){
  const enter=smoothstep(age,0,5.2)
  out.lerp(temp.set((a.slot>.5?-1:1)*(2.08+.96*roll(seed,0,44)),a.height+.86*(a.slot-.5),-1.89+.64*roll(seed,0,45)),1-enter)
 }
 out.x=clamp(out.x,-3.32,3.32)
 out.z=clamp(out.z,-1.95,1.94)
 out.y=clamp(out.y,bottom,surface)
 if(write){
  a.join=age<4?1:0;a.action=action;a.rest=rest
  a.burst=action>.36&&(move==='dash'||move==='stalk')?1:0
 }
}

function interact(a:Swimmer,b:Swimmer){
 const d=a.spot.distanceTo(b.spot)
 if(d>3.55)return
 const gap=(a.root.scale.x+b.root.scale.x)*(a.flat||b.flat?.418:.395)
 avoid(a,b,gap,.47,a.low&&b.low?.09:.9)
 if(a.group===b.group&&a.school&&d<2.45){
  const pull=smoothstep(d,gap,2.45)
  velocity.subVectors(b.velocity,a.velocity).multiplyScalar(.09/Math.sqrt(a.crowd))
  velocity.addScaledVector(temp.subVectors(b.spot,a.spot),pull*.05/Math.sqrt(a.crowd))
  a.steer.add(velocity);b.steer.sub(velocity)
  a.near++;b.near++
 }
 for(let i=0;i<2;i++){
  const small=i?a:b,big=i?b:a
  if((big.size>small.size*1.32||big.join)&&big.velocity.lengthSq()>.29&&d<1.94){
   temp.subVectors(small.spot,big.spot)
   if(temp.dot(big.velocity)<=0)continue
   const startle=(1-smoothstep(d,gap*.71,1.94))*(big.burst?.56:.24)
   small.steer.addScaledVector(temp.normalize(),startle)
   small.level=max(small.level,startle)
  }
 }
}

function constrain(a:Swimmer){
 const p=a.root.position,w=3.79-a.root.scale.x*.42
 p.x=clamp(p.x,-w,w);p.z=clamp(p.z,-2.06,2.11)
 p.y=clamp(p.y,yAt(p.x,p.z)+a.clearance,5.43-a.clearance)
}
function finish(a:Swimmer,t:number,dt:number){
 const {root,seed,low,flat,fast,action,rest,move,bias}=a
 const first=!a.started
 const steer=a.steer.clampLength(0,1.12)
 if(low)steer.y*=.14
 a.offset.lerp(steer,first?1:ease(dt,5.6))
 const p=root.position
 if(first)p.copy(a.spot).add(a.offset)
 // 실제로는 머리를 먼저 돌리며 전진한다. 이동 목표가 몸 뒤로 바뀌어도 뒤로 헤엄치지 않는다.
 const v=velocity.copy(a.velocity).addScaledVector(temp.subVectors(a.spot,p).add(a.offset),3.12)
 const limit=a.speed*(a.burst?2.52:fast?1.54:1.41)
 v.clampLength(0,limit)
 const horizontal=Math.hypot(v.x,v.z)
 const yaw=horizontal>.047||first?atan2(-v.z,v.x):a.heading
 const rate=face(a,yaw,dt,a.upright?1.26:fast?1.91:a.school?3.79:2.81)
 const forward=clamp(cos(yaw-a.heading),.04,1)
 a.drive+=(horizontal*forward-a.drive)*ease(dt,5.3)
 a.vertical+=(v.y-a.vertical)*ease(dt,4.7)
 p.x+=cos(a.heading)*a.drive*dt
 p.z-=sin(a.heading)*a.drive*dt
 p.y+=a.vertical*dt
 constrain(a)
 const speed=Math.hypot(a.drive,a.vertical)
 const effort=clamp(speed/a.speed,.04,1.62)
 const probe=action*(move==='graze'||move==='sift'||move==='pick'?1:0)
 const glide=smoothstep(sin(t*1.91+bias)+.44*sin(t*3.3+bias),.32,1.13)*(1-rest)
 const gain=clamp((.16+.58*effort+.116*abs(rate)+.16*a.burst)*(1-.58*glide),.093,1.31)
 const tilt=a.upright?0:flat?.088:.46
 const pitch=clamp(atan2(a.vertical,max(.51,a.drive))*.57-probe*(.28+.072*cos(t*8.2+bias)),-tilt,tilt)
 a.pitch+= (pitch-a.pitch)*ease(dt,4.5)
 a.bank+=(rate*(flat?.027:.113)-a.bank)*ease(dt,4.1)
 a.effort+=(gain-a.effort)*(first?1:ease(dt,6.2))
 a.tail+=a.beat*dt*(.28+.89*a.effort+.19*abs(rate))*(.97+.067*sin(bias+t*.63))
 const show=move==='display'&&a.card.id!=='puffer'?action*.29*sin(t*4.6+bias):0
 root.rotation.set(a.bank+.019*sin(a.tail*.67),a.heading+show+.034*sin(a.tail)*gain,a.pitch,'YZX')
 pose(root,a.tail,a.effort,action,t+bias,rate)
 if(a.dust){
  const near=1-smoothstep(p.y-yAt(p.x,p.z)-a.clearance,.055,.28)
  a.dust(t+bias,near*action*(.61+.31*cos(t*7.1+bias)))
 }
 a.started=true
 const id=a.card.id,base=behavior[id]
 const special=id==='tang'?'바위 옆을 살피는 중':id==='clown'?'물풀 사이로 돌아가는 중':a.trait?.active??base?.[7]
 const cruising=id==='tang'?'물풀 위를 순회하는 중':id==='clown'?'숨을 곳을 맴도는 중':base?.[6]
 a.status=a.join?'새 물길에 적응하는 중':a.level>.12?'다가온 이웃을 피해 방향을 트는 중':
  a.neighbor>.18?'옆 친구에게 길을 내주는 중':action>.51?special:
  rest>.5?(low?'모래 가까이에서 쉬는 중':'지느러미로 균형을 잡는 중'):
  a.near?'무리와 속도를 맞추는 중':low?'모래를 따라 천천히 이동':glide>.62?'꼬리 힘을 빼고 물살을 타는 중':
  cruising??turns[roll(seed,Math.floor(t/5),42)>.72?2:p.x<0?0:1]
}

export function swimTogether(all:Swimmer[],t:number,dt:number){
 for(const a of all){
  const density=clamp(1.13-.018*all.length,.71,1)
  const size=lerp(a.root.scale.x,a.size*density,a.started?ease(dt,1.2):1)
  a.radius*=size/a.root.scale.x
  a.root.scale.setScalar(size)
  a.padding=size*(a.flat?.415:.344)
  a.crowd=all.reduce((count,b)=>count+Number(a.group===b.group),0)
  destination(a,t,a.spot,true)
  a.mobility=1-.52*a.rest
  destination(a,t+.125,a.ahead,false)
  a.velocity.subVectors(a.ahead,a.spot).multiplyScalar(8)
  a.steer.setScalar(0);a.neighbor=a.near=a.level=0
 }
 for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++)interact(all[i],all[j])
 for(const a of all)finish(a,t,dt)
 spaceApart(all,constrain)
}
