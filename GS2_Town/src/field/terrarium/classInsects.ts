import {BufferAttribute,BufferGeometry,Group,LineBasicMaterial,LineSegments,Quaternion,Vector3,type Scene} from 'three'
import {acceptsFood,pose,zones,type Feed,type Zone} from '../shared/terrarium.ts'
import {food} from './insectLife.ts'
import {joints} from './meadowRig.ts'
import type {MeadowCard} from './meadowTypes.ts'
import {basin,landings} from './forestProps.ts'
import {ground,slope} from './forestParts.ts'
import {avoid,body,clamp,ease,face,lerp,roll,smoothstep,spaceApart} from './livingMotion.ts'
import type {Resident} from './residents.ts'

const {sin,cos,PI,min,max,abs,atan2,hypot}=Math
const up=new Vector3(0,1,0),normal=new Vector3(),tilt=new Quaternion()
const from=new Vector3(),to=new Vector3(),bite=new Vector3()
const circle=PI*2
const {x:pondX,y:pondY,z:pondZ}=basin
const water=new Set(['skate','swim','submerge'])
const trunk=new Set(['climb','signal','sip'])
const foodZones:Zone[]=['flowers','grass','oak']
const axis=new Vector3(1,0,0)
export function crawler(row:Resident){
 const card=row.card as MeadowCard,bug=row.bug!,{seed}=row
 const {move,kind,beat}=card
 const wet=water.has(move),skater=move==='skate'
 const twig=trunk.has(move)&&kind!=='cricket'
 const air=beat>0&&!wet&&!twig&&move!=='jump'&&kind!=='cricket'
 const dragon=air&&kind==='dragon'
 const jump=move==='jump'
 const size=(.44+.55*clamp(Math.sqrt(bug.mm/56),.38,1.23))*(air?1.03:wet?.68:.9)
 const a=body(row,size,size*(air?.69:.6))
 const rig=joints(card),root=a.root
 Object.assign(root.userData,{asset:card.id,joints:rig,trunk:twig,pitch:wet?1.1:air?.7:twig?.24:.86,pattern:bug.pattern})
 const bias=roll(seed,0,24)*circle
 return {...a,card,bug,rig,air,twig,wet,jump,skater,dragon,bias,flap:bias,stride:bias,
  plan:NaN,depart:-1,land:-1,
  previous:new Vector3(),onGround:!air&&!twig&&!wet||skater,attention:0,
  splash:new Vector3(),stroke:-Infinity,
  lift:0,taste:0,wait:0,activity:0,slot:0,above:0,prepare:0,direction:0,
  mode:'rest',density:1,displaced:new Vector3()}
}
type Insect=ReturnType<typeof crawler>

// 착지할 때 이웃들이 노리는 꽃을 학급 시각으로 계산한다. 나중에 연 학생도 같은 경로를 본다.
const bookings=new Float32Array(landings.length)
function flower(a:Insect,step:number){
 const home=Math.floor(roll(a.seed,0,23)*landings.length)
 const explore=roll(a.seed,step,2)<(a.bug.habit===0?.19:.51)
 const range=explore?landings.length:3
 return (home+Math.floor(roll(a.seed,step,3)*range))%landings.length
}
function reserve(a:Insect,k:number,boundary:number,all:Insect[]){
 const before=flower(a,k-1),desired=flower(a,k)
 const at=Math.round(boundary)-1
 bookings.fill(0)
 for(const b of all){
  if(a===b||!b.air||b.dragon||b.at>at)continue
  const other=pose(b.bug,at)
  const index=flower(b,other.step+Number(other.phase>.36))
  bookings[index]+=a.seed>b.seed?1:.41
 }
 let best=Infinity,choice=desired
 const [x,y,z]=landings[before]
 for(let j=0;j<landings.length;j++){
  const [px,py,pz]=landings[j]
  const travel=hypot(x-px,y-py,z-pz)
  const cost=bookings[j]*1.12+(j===before?1.37:0)+(j===desired?0:.85)+
    travel*(a.bug.habit===1?.09:.24)+roll(a.seed,k,80+j)*1.26
  if(cost<best){best=cost;choice=j}
 }
 return choice
}

function perch(a:Insect,step:number,out:Vector3){
 const {seed,bug}=a
 const r=(ch:number)=>roll(seed,step,ch)
 const patch=roll(seed,0,23)
 if(a.dragon){
  const angle=circle*r(2),d=.51+1.14*r(3)
  return out.set(pondX+d*cos(angle),pondY+.67+.78*r(4),pondZ-.61+.63*d*sin(angle))
 }
 if(a.air){
  const p=landings[step===a.plan?a.depart:a.land]
  return out.set(p[0]+(r(5)-.5)*.19,p[1]+.036,p[2]+(r(6)-.5)*.18)
 }
 if(a.twig){
  const angle=(patch-.5)*1.48+(r(7)-.5)*.64
  const y=.99+1.87*r(8)+.92*roll(seed,0,12)
  return out.set(2.7+sin(angle),y,-.535+cos(angle))
 }
 if(a.wet){
  const angle=circle*r(9),d=.28+.81*Math.sqrt(r(10))
  const y=a.skater?-.014:a.card.move==='swim'?-.19-.18*r(11):-.39-.076*r(12)
  return out.set(pondX+d*cos(angle),pondY+y,pondZ+d*sin(angle)*.77)
 }
 const extent=bug.habit===1||a.jump?1.89:1.18
 const x=clamp((patch-.5)*1.68+(r(13)-.5)*extent,-1.59,1.45)
 const z=.12+r(14)*1.55
 return out.set(x,ground(x,z),z)
}

// 학급 시계에서 휴식과 식사 판정은 작은 유리장, 교실 TV, 서버가 쓰는 것과 같다.
function sample(a:Insect,time:number,feed:Feed|null,out:Vector3,write:boolean,all:Insect[]){
 const {seed,air,twig,wet,skater,bug,jump,bias,dragon}=a
 const q=pose(bug,time,feed),k=q.step,t=time*.001
 const r=(ch:number)=>roll(seed,k,ch)
 const u=q.phase
 if(write&&air&&!dragon&&a.plan!==k){
  const start=time-q.elapsed
  a.depart=a.plan===k-1?a.land:reserve(a,k,start,all)
  a.land=reserve(a,k+1,start+q.interval,all)
  a.plan=k
 }
 const patrol=dragon||a.card.kind==='bee'||a.card.kind==='fly'
 const inspect=patrol&&r(41)<.48
 const p=jump?smoothstep(u,.14,.91):skater?smoothstep(u,.03,.81):
  inspect?.48*smoothstep(u,.02,.4)+.52*smoothstep(u,.56,.99):smoothstep(u,.01,.99)
 const arc=sin(PI*p),rest=q.mode==='rest'
 perch(a,k,from);perch(a,k+1,to)
 const long=from.distanceTo(to)
 const height=jump?(.29+.6*r(15)):dragon?.14+.24*r(16):air?(.56+.66*r(16)+.16*long):0
 const bend=(r(17)-.5)*(air?1.49:wet?.32:.23)
 out.lerpVectors(from,to,p)
 if(air){
  out.z+=arc*(bend+.19*sin(p*circle+bias))
  const breeze=.11*sin(t*1.32+out.z)+.048*sin(t*3.17+out.x*.72)
  out.x+=arc*(.29*sin(p*circle+bias)+.22*(r(18)-.5)+breeze)
  out.y+=arc*(height+.12*sin(p*PI*3+bias))
  if(dragon){out.y+=.058*sin(t*3.71+bias);out.x+=.052*cos(t*2.3+bias)}
 }else if(wet){
  out.z+=bend*arc
  if(!skater)out.y+=.046*sin(t*1.9+bias)+arc*.055
 }else if(!twig){
  out.z+=bend*arc
  out.y=ground(out.x,out.z)+height*4*p*(1-p)
 }
 // 먹이로 향할 때에는 이동하던 곳에서 출발한다. 각자의 한 입 자리를 벌려 둔다.
 if(q.amount>0){
  const zone=zones[bug.species]
  const angle=a.slot*2.39996+bias*.09
  const d=a.slot?.215+.104*Math.sqrt(a.slot):.065
  if(zone==='flowers'){
   const flower=landings[a.slot%landings.length]
   bite.set(flower[0]+cos(angle)*min(.21,d),flower[1]+.046,flower[2]+sin(angle)*min(.21,d))
  }else if(zone==='oak')bite.set(2.7+sin(angle)*d,2.41+cos(angle)*d,.46)
  else{
   const x=cos(angle)*d,z=.87+sin(angle)*d
   bite.set(x,ground(x,z)+.035,z)
  }
  out.lerp(bite,q.amount)
  if(air||jump)out.y+=sin(q.amount*PI)*(air?.69:.21)
 }
 const age=(time-a.at)*.001,arrive=1-smoothstep(age,.06,2.9)
 const arrival=arrive>0&&q.amount===0
 if(arrival){
  if(air)out.lerp(bite.set(-1.3+2.46*roll(seed,0,25),3.13+.61*roll(seed,0,26),-2.15),arrive)
  else if(twig)out.y=lerp(out.y,1.04,arrive)
  else if(!wet)out.z=lerp(out.z,1.59,arrive)
 }
 if(!write)return
 a.mode=q.mode;a.taste=q.amount
 // 메뚜기는 착지 후 다음 방향으로 몸을 돌리고 도약 직전에 몸을 낮춘다.
 a.prepare=jump&&!q.amount?(rest?smoothstep(q.elapsed-q.interval,-565,0):1-smoothstep(u,.08,.25)):0
 if(a.prepare){
  if(rest){from.copy(to);perch(a,k+2,to)}
  a.direction=atan2(from.z-to.z,to.x-from.x)
 }
 a.lift=dragon?1:clamp(arc*(1-q.amount)+(air||jump?sin(q.amount*PI):0)+(arrival&&air?arrive:0),0,1)
 a.wait=rest?smoothstep(q.elapsed-q.duration,0,430)*(1-smoothstep(q.elapsed-q.interval,-440,0)):0
 a.activity=rest&&r(30)>.46?a.wait:0
 a.status=q.mode==='eat'?'먹이를 먹는 중':q.mode==='feed'?'먹이에 다가가는 중':
  arrival?'새 자리를 살피는 중':a.prepare>.4?'뒷다리를 접고 뛸 준비를 하는 중':rest?
  a.activity>.25&&['dig','lunge','signal'].includes(a.card.move)?a.card.active:
  dragon?'연못 위 한 곳에 머무는 중':air?'꽃 위에 내려앉아 쉬는 중':twig?'나무껍질에 기대어 쉬는 중':skater?'물결을 살피는 중':wet?'물속에서 쉬는 중':'더듬이로 주변을 살피는 중':
  inspect&&u>.39&&u<.56?'공중에서 잠시 멈춰 살피는 중':
  air?dragon?'연못 위를 선회하는 중':'다음 꽃으로 날아가는 중':twig?'나무껍질을 짚고 이동하는 중':
  jump?'뒷다리로 뛰어오르는 중':skater?'수면을 미끄러지는 중':wet?'물속을 헤엄치는 중':'풀 사이를 걷는 중'
}

function surface(a:Insect){
 const p=a.root.position,contact=a.rig.height*a.root.scale.x
 if(a.twig){
  const angle=clamp(atan2(p.x-2.7,p.z+.535),-1.07,1.07),r=1.025+contact
  p.x=2.7+r*sin(angle);p.z=-.535+r*cos(angle)
  p.y=clamp(p.y,.88,3.91)
 }else if(a.wet){
  const rim=hypot(p.x-pondX,(p.z-pondZ)*1.09)
  if(rim>1.26){p.x=pondX+(p.x-pondX)*1.26/rim;p.z=pondZ+(p.z-pondZ)*1.26/rim}
  p.y=a.skater?pondY-.032+contact:clamp(p.y,pondY-.56+contact,pondY-.07-contact*.4)
 }else if(a.air){
  p.y=max(p.y,a.spot.y+contact-.04)
 }else{
  p.x=clamp(p.x,-1.68,1.57);p.z=clamp(p.z,-.18,1.79)
  p.y=ground(p.x,p.z)+a.above
 }
}

function move(a:Insect,t:number,dt:number){
 const {card,rig,twig,wet,air,jump,lift,taste,bias,root}=a
 const {kind,move,beat}=card
 const first=!a.started
 const wide=kind==='butterfly'||kind==='moth'
 const touch=a.wait>.5||taste>.94
 const k=first?1:ease(dt,8)
 const interrupted=a.neighbor>(a.bug.habit===2?.067:.12)
 const size=lerp(root.scale.x,a.size*a.density,first?1:ease(dt,1.3))
 root.scale.setScalar(size)
 a.radius=size*(air?.69:.6)
 a.padding=size*(air?.319:twig?.326:wet?.293:.31)
 a.mobility=touch?.24:1
 const active=a.activity,contact=rig.height*size
 a.offset.lerp(a.steer.clampLength(0,air?.58:.44),k)
 const p=root.position.copy(a.spot).add(a.offset)
 p.addScaledVector(a.displaced,Math.exp(-dt*5))
 const yawMotion=twig?atan2(a.velocity.y,a.velocity.x):atan2(-a.velocity.z,a.velocity.x)
 const speed=twig?hypot(a.velocity.y,a.velocity.x):hypot(a.velocity.x,a.velocity.z)
 const still=touch||speed<.038
 const look=a.prepare>.13?a.direction:still&&a.started?a.heading:yawMotion
 const rate=face(a,look,dt,jump?12:air?5.6:4.1)
 const busy=clamp(speed/(air?1.9:.59),0,1)
 const motor=touch?.02:busy
 a.effort+=(motor-a.effort)*k
 const rhythm=1+.091*sin(t*1.44+bias)+.047*cos(t*2.16-bias)
 const beatRate=beat*rhythm*(.22+.78*smoothstep(lift,0,.38))
 a.flap+=dt*circle*beatRate
 a.stride+=dt*(min(2,speed)/size*22+(wet?4.5:0))*rhythm
 const scan=t*(.87+.29*card.pace)+bias
 const tiltHead=.061*sin(scan*2.7)+.043*sin(scan*1.45)
 const feel=.018*(1+a.wait+.45*a.neighbor)*(kind==='ant'||kind==='cricket'?1.52:1)
 const bite=taste>.89||active>.35&&['graze','sip','nectar'].includes(move)
 const nibble=bite?.5+.5*cos(scan*8.9):0
 const strike=move==='lunge'?active*Math.pow(max(0,sin(4.1*scan)),13):0
 const signal=move==='signal'?active*sin(scan*26)*smoothstep(sin(scan*3),-.24,.54):0
 const digging=move==='dig'?active*abs(sin(scan*8)):0
 const leg=air||jump&&lift>.01?0:.042*a.effort
 const swim=wet?.046*(.42+.58*busy)*sin(a.stride):0
 const tuck=jump?-.09*lift+.048*a.prepare:air?-.021*lift:0
 rig.legs.set(leg*sin(a.stride)+swim,leg*.76*cos(a.stride),.095*strike+.009*nibble+.054*digging,tuck+swim)
 rig.feelers.set(feel*sin(scan*3.07+.46*cos(scan)),feel*cos(scan*3.93+.31*sin(scan)),.012*sin(2.4*scan),
  .004*cos(scan*2.2)+.026*signal)
 const flying=smoothstep(lift,0,.48)
 const glide=wide?1-.74*smoothstep(cos(3.13*scan),.52,.92):1
 const flutter=flying*(wide?.86:kind==='dragon'?.34:.49)*glide
 const folded=wide?lerp(.72+.16*sin(scan*1.29)-.42*active+.13*a.attention,.35,flying):0
 rig.wings.set(folded+flutter*sin(a.flap)+.082*signal,.041*flutter*cos(1.7*scan),
  .14*flutter*cos(a.flap),kind==='bee'||kind==='fly'?rig.height*.42:0)
 // 착지점의 곡면 법선에 등 방향을 맞추고, 실제 이동 거리로 걸음의 보폭을 정한다.
 const bank=clamp(rate*.085,-.44,.44)*flying
 const pitch=clamp(a.velocity.y*.096,-.36,.33)*flying-.079*nibble-.116*strike
 a.bank+=(bank-a.bank)*k;a.pitch+=(pitch-a.pitch)*k
 a.attention+=(Number(interrupted)-a.attention)*k
 const angle=a.heading+tiltHead*(.25+a.wait)+a.attention*.12*sin(scan)
 root.rotation.set(a.bank+.013*sin(scan*2),angle,a.pitch,'YZX')
 if(air)p.y+=contact+.016*lift*sin(7.1*scan)
 else if(!wet&&!twig)a.above=contact*(1-.21*a.prepare)+max(0,a.spot.y-ground(a.spot.x,a.spot.z))-.024*digging
 surface(a)
 a.previous.copy(p)
 if(twig){
  const theta=atan2(p.x-2.7,p.z+.535)
  root.rotation.set(0,0,angle,'XYZ')
  root.quaternion.multiply(tilt.setFromAxisAngle(axis,PI/2))
  root.quaternion.premultiply(tilt.setFromAxisAngle(up,theta))
 }else if(!wet&&!air){
  normal.copy(slope(p.x,p.z)).lerp(up,lift).normalize()
  root.quaternion.premultiply(tilt.setFromUnitVectors(up,normal))
 }
 if(interrupted&&a.mode!=='eat'&&!touch)a.status=air?'옆 친구를 돌아 날아가는 중':'이웃에게 자리를 내주는 중'
 a.started=true
}

export function forageTogether(all:Insect[],time:number,dt:number,feed:Feed|null){
 const counts={flowers:0,oak:0,grass:0}
 const slots={flowers:0,oak:0,grass:0}
 for(const a of all){
  const zone=zones[a.bug.species]
  counts[zone]++
  if(acceptsFood(a.bug))a.slot=slots[zone]++
  sample(a,time,feed,a.spot,true,all)
  sample(a,time+64,feed,a.ahead,false,all)
  a.velocity.subVectors(a.ahead,a.spot).multiplyScalar(1000/64)
  a.steer.setScalar(0);a.neighbor=0
 }
 for(let i=0;i<all.length;i++){
  const a=all[i]
  a.density=clamp(1.19-.042*counts[zones[a.bug.species]],.51,1)
  for(let j=i+1;j<all.length;j++){
   const b=all[j]
   if(a.wet!==b.wet)continue
   const flying=a.air&&b.air
   avoid(a,b,(a.size+b.size)*(flying?.44:.384)*a.density,flying?.24:.13,flying?1:a.twig?.95:0)
  }
 }
 for(const a of all)move(a,time*.001,dt)
 spaceApart(all,surface)
 for(const a of all){
  a.displaced.multiplyScalar(Math.exp(-dt*5)).add(a.root.position).sub(a.previous).clampLength(0,.63)
 }
 return slots
}

// 소금쟁이가 실제로 밀고 나간 자리에만 파문을 남긴다. 개체가 떠난 뒤에도 물결은 그 자리에 퍼진다.
export function ripples(scene:Scene){
 const arcs=Array.from({length:18},()=>({x:0,z:0,angle:0,size:0,time:-Infinity}))
 const g=new BufferGeometry(),steps=32,capacity=arcs.length*steps*2
 const pos=new BufferAttribute(new Float32Array(capacity*3),3)
 const tint=new BufferAttribute(new Float32Array(capacity*4),4)
 g.setAttribute('position',pos);g.setAttribute('color',tint)
 const waterline=new LineSegments(g,new LineBasicMaterial({transparent:true,vertexColors:true,depthWrite:false}))
 waterline.renderOrder=4;waterline.frustumCulled=false;waterline.visible=false
 waterline.name='소금쟁이 발밑의 잔물결'
 scene.add(waterline)
 let next=0
 return (all:Insect[],time:number)=>{
  for(const a of all){
   if(!a.skater||a.velocity.lengthSq()<.061||time-a.stroke<.23)continue
   const p=a.root.position,size=a.root.scale.x
   if(p.distanceTo(a.splash)<size*.47)continue
   const w=arcs[next++%arcs.length]
   w.x=p.x;w.z=p.z;w.angle=-a.heading;w.time=time;w.size=size
   a.splash.copy(p);a.stroke=time
  }
  let k=0
  for(const w of arcs){
   const age=(time-w.time)/.91
   if(age<0||age>=1)continue
   const r=w.size*(.147+.61*Math.sqrt(age))
   for(let j=0;j<steps*2;j++){
    const phi=2*PI*Math.ceil(j/2)/steps
    const x=w.x+cos(phi+w.angle)*r,z=w.z+sin(phi+w.angle)*r
    const shore=1-smoothstep(hypot(x-pondX,z-pondZ),1.32,1.54)
    const shine=shore*(1-age)**2*abs(sin(phi))*(.51+.22*cos(phi*4))
    pos.setXYZ(k,x,pondY-.012,z)
    tint.setXYZW(k++,.79,.98,1,shine)
   }
  }
  waterline.visible=k>0
  if(k){g.setDrawRange(0,k);pos.needsUpdate=tint.needsUpdate=true}
 }
}

export function buffet(scene:Scene){
 const snacks=foodZones.map(zone=>{
  const root=new Group(),p=food(root,.24)
  for(let j=0;j<5;j++){
   const angle=j*circle/5
   if(zone==='grass')p.oval(j%2?0xafcf3d:0x94c735,[.09*cos(angle),.017,.09*sin(angle)],[.19,.027,.079],.18*j)
   else p.oval(j%2?0xffba23:0xef9723,[.064*cos(angle),.025,.07*sin(angle)],[.052,.047,.052])
  }
  p.build()
  const portions=zone==='flowers'?landings.map(([x,y,z],j)=>{
   const drop=j?root.clone():root
   drop.position.set(x,y+.038,z)
   return drop
  }):[root]
  if(zone==='grass')root.position.set(0,ground(0,.87)+.041,.87)
  if(zone==='oak')root.position.set(2.7,2.41,.51)
  scene.add(...portions)
  return {zone,portions}
 })
 return (time:number,feed:Feed|null,count:Record<Zone,number>)=>{
  for(const {zone,portions} of snacks){
   const at=feed?.zone===zone?feed.at:feed?.previous?.zone===zone?feed.previous.at:-Infinity
   const age=time-at
   for(let j=0;j<portions.length;j++){
    const root=portions[j]
    root.visible=j<max(1,count[zone])&&age>=0&&age<10500
    if(root.visible)root.scale.setScalar(min(1,.1+age/400,(10500-age)/1000))
   }
  }
 }
}
