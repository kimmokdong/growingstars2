import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {pose,zones,type Friend,type Tank} from '../shared/terrarium.ts'
import {samples} from './subjects.ts'
import {seed} from '../../school/surfaces.ts'
import {groveCards} from './meadowZones.ts'
import {joints} from './meadowRig.ts'
import {ground} from './forestParts.ts'
import {ease,roll,turn} from './livingMotion.ts'

type P=[number,number,number]
const {PI,sin,cos}=Math

// 먹이로 놓을 꽃꿀과 풀잎
export function food(parent:T.Group,shine=.42){
 const chunks:T.BufferGeometry[]=[]
 const rng=seed(7729)
 function add(g:T.BufferGeometry,tint:number){
  const c=new T.Color(tint),values=new Float32Array(g.attributes.position.count*3)
  const n=g.attributes.normal
  for(let i=0;i<n.count;i++){
   const gain=(.895+.1*n.getY(i)+.056*n.getZ(i))*(.92+.15*rng())
   values[i*3]=c.r*gain;values[i*3+1]=c.g*gain;values[i*3+2]=c.b*gain
  }
  g.setAttribute('color',new T.BufferAttribute(values,3))
  chunks.push(g)
 }
 function oval(tint:number,p:P,size:P,angle=0){
  const fine=Math.max(...size)>.088
  const g=new T.SphereGeometry(1,fine?32:12,fine?20:9)
  g.scale(...size).rotateZ(angle).translate(...p)
  add(g,tint)
 }
 function build(){
  const geometry=mergeGeometries(chunks)
  for(const g of chunks)g.dispose()
  const coat=new T.MeshStandardMaterial({vertexColors:true,roughness:shine,metalness:.08})
  const mesh=new T.Mesh(geometry,coat)
  mesh.castShadow=mesh.receiveShadow=true
  parent.add(mesh)
  return mesh
 }
 return {oval,build}
}

export function insectLife(scene:T.Scene,seed=7023){
 const occupants=samples.slice()
 const states=['꽃에 앉아 쉬는 중','풀숲에서 쉬는 중','줄기에서 쉬는 중','꽃 사이 비행']
 const labels:Record<string,string>={fly:'꽃을 찾아 날아가는 중',jump:'뒷다리를 펴고 점프',climb:'나무껍질을 타는 중',walk:'풀잎으로 이동',feed:'먹이를 향해 이동',eat:'먹이를 먹는 중',rest:'잠시 쉬는 중'}
 // 채집·기증은 원래 개체의 ID와 학급 시계로 움직이고, 몸체는 도감과 같은 GLB를 쓴다.
 function specimen(i:number){
  const card=groveCards[i],root=new T.Group(),rig=joints(card)
  root.name=card.name
  root.userData={asset:card.id,joints:rig,pitch:[.84,.32,.28][i],trunk:i===2}
  scene.add(root)
  return {root,rig,radius:[.98,.8,.87][i],heading:i===2?PI/2:-.35,previous:new T.Vector3()}
 }
 const actors=samples.map((_,i)=>specimen(i))
 function select(i:number,bug:Friend){
  occupants[i]=bug
  actors[i].root.scale.setScalar([1.55,1.32,1.39][i]*T.MathUtils.clamp(bug.mm/samples[i].mm,.83,1.13))
 }
 samples.forEach((b,i)=>select(i,b))
 // 안쪽 꽃밭의 나비는 별도 도감 항목이나 먹이 기록을 만들지 않는다.
 const deep=specimen(0),wing=deep.root
 wing.scale.setScalar(1.04)
 function animate(rig:ReturnType<typeof joints>,t:number,mode:string,phase:number,clearance=1){
  const flight=mode==='fly'||mode==='feed',bite=mode==='eat'
  const step=mode==='climb'||mode==='walk'||mode==='feed'
  const hop=mode==='jump'?sin(PI*phase):0
  const wave=2*PI*rig.card.beat*t+.81*sin(4.6*t)+.33*sin(t*2.3)
  const stride=9.3*t+1.1*sin(t*1.7),walk=step?.035:.002
  const feel=rig.card.kind==='beetle'?.014:.025
  rig.legs.set(walk*sin(stride),walk*.71*cos(stride),bite?.009*sin(t*13):0,-.086*hop)
  rig.feelers.set(feel*sin(4.6*t+.85*cos(t*1.1)),feel*cos(3.7*t+.79*sin(t*1.3)),.009*sin(5.7*t),.004*cos(2.4*t))
  if(rig.card.beat){
   // 꽃 가까이에서는 날개를 위쪽으로 모은다. 먹이 반응 중에도 발이 뜨기 전까지는 꽃잎 아래로 내리지 않는다.
   const free=flight?T.MathUtils.smoothstep(clearance,0,.65):0
   const settled=.68+.22*sin(2*t+.67*cos(t))
   const angle=T.MathUtils.lerp(settled,.41+.84*sin(wave),free)
   rig.wings.set(angle,.023*sin(t*2.07),.04*free*cos(wave),0)
  }
 }
 // 관찰용 곤충은 별도의 먹이 체험을 제공한다. 기증 개체의 식사와 서버 관찰 판정은 바꾸지 않는다.
 const snackAt=[-Infinity,-Infinity,-Infinity]
 let now=0
 // 나무 그늘의 실제 꽃 중심. 꽃 사이에 떠 있는 동안에만 방향과 높이를 바꾼다.
 const flowers=[new T.Vector3(-3.05,2.02,.4),...([[-4.02,.02,1.21],[-2.22,-.16,.97],[-3.74,.89,.76]] as const)
  .map(([x,z,h])=>new T.Vector3(x,ground(x,z)+h,z))]
 const pick=(step:number)=>flowers[Math.floor(roll(seed,step,11)*flowers.length)]
 function react(i:number){
  if(i<3&&occupants[i]===samples[i]&&now-snackAt[i]>11400)snackAt[i]=now
 }
 const snacks=samples.map((b,i)=>{
  const root=new T.Group(),p=food(root,.19)
  if(i===1){
   for(let n=0;n<4;n++)p.oval(n%2?0xaccb36:0x93c434,[n*.06,.023,n*.03],[.167,.029,.067],.16*n)
  }else for(let n=0;n<4;n++)p.oval(n%2?0xe88514:0xffbc22,[.081*cos(n*2),.012,.053*sin(n*2)],[.072,.048,.06])
  p.build();scene.add(root)
  root.position.set(...([[ -3.05,2.018,.4],[0,.507,.897],[2.68,2.43,.522]][i] as P))
  return {root,zone:zones[b.species]}
 })
 function tick(t:number,time:number,tank:Tank){
  const dt=T.MathUtils.clamp((time-now)/1000,0,.12)
  now=time
  wing.visible=occupants[0]===samples[0]
  if(wing.visible){
   const a=(t+seed%97)*.73+.44*sin(t*.52)
   const sway=.29*sin(.47*t)+.18*sin(.33*t)
   const bend=.79+.29*sin(t*.25)
   wing.position.set(bend*sin(a)+sway,2.38+.28*sin(a*2.3)+.21*sin(.87*t),-8.63+.45*cos(a)+.252*sin(t*.57))
   wing.rotation.set(-.34,Math.atan2(.45*sin(a),bend*cos(a)),.21*cos(a*2.3),'YZX')
   animate(deep.rig,t+1.47,'fly',0)
  }
  for(const [i,{root}] of actors.entries()){
   const b=occupants[i],local=b===samples[i]&&time-snackAt[i]<=11400
   const q=pose(b,time,local?{zone:zones[b.species],at:snackAt[i]}:tank.feed)
   const a=actors[i],{rig,previous}=a
   previous.copy(root.position)
   const contact=rig.height*root.scale.x
   states[i]=labels[q.mode]
   const phase=q.phase
   const feed=q.mode==='eat'
   if(i===0){
    const u=T.MathUtils.smoothstep(phase,0,1),rise=sin(PI*u)
    root.position.lerpVectors(pick(q.step),pick(q.step+1),u)
    root.position.x+=rise*(.25*cos(u*PI*3)+.67*(roll(seed,q.step,9)-.5))
    root.position.y+=rise*(.76+.71*roll(seed,q.step,2)+.164*sin(t*4.13))
    root.position.z+=rise*(.19*sin(t*3.4)+roll(seed,q.step,3)-.4)
    root.position.lerp(flowers[0],q.amount)
    root.position.y+=contact+.021+.54*sin(PI*q.amount)
    const dx=root.position.x-previous.x,dz=root.position.z-previous.z
    const facing=Math.hypot(dx,dz)>.011?Math.atan2(-dz,dx):a.heading
    const yaw=turn(a.heading,facing)
    a.heading+=yaw*ease(dt,4.6)
    root.rotation.set(T.MathUtils.clamp(.26*yaw,-.38,.38)*rise,a.heading+.049*sin(t*1.5),feed?-.07:.14*sin(phase*PI*2),'YZX')
   }else if(i===1){
    root.position.set(q.x*4.2,.5+contact+7.2*(q.y-.049),.905+(q.z-.11)*.67)
    root.rotation.set(0,PI/2-q.yaw+.17,q.mode==='jump'?.3*sin(phase*PI*2):0,'YXZ')
   }else{
    root.position.set(2.7+(q.x-.51)*3.4+.015*sin(t*2.3),.37+q.y*6.75,.5+contact)
    const dx=root.position.x-previous.x,dy=root.position.y-previous.y
    if(Math.hypot(dx,dy)>.005&&q.mode!=='rest'&&!feed)a.heading+=turn(a.heading,Math.atan2(dy,dx))*ease(dt,4)
    root.rotation.set(PI/2,0,a.heading+.046*sin(t*1.7),'ZXY')
   }
   animate(rig,t+b.pattern*1.24,q.mode,phase,root.position.y-2.04-contact)
  }
  for(const [i,{root,zone}] of snacks.entries()){
   const age=time-Math.max(occupants[i]===samples[i]?snackAt[i]:-Infinity,tank.feed?.zone===zone?tank.feed.at:tank.feed?.previous?.zone===zone?tank.feed.previous.at:-Infinity)
   root.visible=age>=0&&age<10500
   if(root.visible)root.scale.setScalar(Math.min(1,.1+age/400,(10500-age)/1000))
  }
 }
 return {actors:[...actors,{root:wing,radius:.64}],select,tick,react,state:(i:number)=>states[i]}
}
