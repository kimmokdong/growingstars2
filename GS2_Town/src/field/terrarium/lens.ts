import {Euler,MathUtils,PerspectiveCamera,Raycaster,Sphere,Vector2,Vector3,type Group} from 'three'
import type {Habitat} from './subjects.ts'
import {limitForestCamera} from './forestHabitat.ts'

export type Actor={root:Group;radius:number}
export type LensMode='home'|'free'|'follow'|'tour'
const {clamp}=MathUtils
const pi=Math.PI
const keys=['KeyW','KeyS','KeyA','KeyD','KeyQ','KeyE','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','ShiftLeft','ShiftRight']

// 같은 원근 카메라로 전체 구도, 생물 중심 궤도, 시선 방향 비행을 연결한다.
export function observationLens(canvas:HTMLCanvasElement,kind:Habitat,actors:Actor[],pick:(index:number)=>void,onMode:(mode:LensMode)=>void){
 const camera=new PerspectiveCamera(40,1,.023,70)
 const water=kind==='aquarium'
 const habitat=canvas.closest<HTMLElement>('.bio')
 const together=()=>habitat?.dataset.community==='true'
 const clearing=()=>['meadow','marsh'].includes(habitat?.dataset.place??'')
 const normal=new Vector3(0,water?2.38:2.03,0)
 const pivot=normal.clone(),goal=normal.clone(),dest=new Vector3(),offset=new Vector3()
 const ray=new Raycaster(),mouse=new Vector2(),ball=new Sphere()
 const down=new Set<string>(),touch=new Map<number,{x:number;y:number}>()
 const euler=new Euler(0,0,0,'YXZ')
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 const stop=new AbortController(),signal=stop.signal
 let mode:LensMode='home',target=0,yaw=0,pitch=.035,distance=8.8,zoom=1,clock=0,transition=1,first=true
 let tourStart=0,side:number|undefined
 let pressX=0,pressY=0,dragged=false
 const clear=()=>down.clear()
 function change(next:LensMode){
  if(next!==mode){
   mode=next
   onMode(next)
  }
 }
 function free(){
  if(mode==='free')return
  euler.setFromQuaternion(camera.quaternion,'YXZ')
  yaw=euler.y;pitch=-euler.x
  change('free')
 }
 function setMode(next:LensMode,index=target){
  if(next==='free'){free();return}
  clear()
  target=index;clock=0;zoom=1;transition=0
  if(next==='tour')tourStart=performance.now()
  // 안쪽에서 전경으로 돌아갈 때 카메라가 피사체를 뚫고 뒤집히지 않게 한다.
  if(next==='home'||next==='follow'&&Math.abs(actors[index].root.position.z-pivot.z)>5)first=true
  yaw=0;side=undefined
  if(next==='follow'&&water&&actors[index].radius>2){
   const facing=actors[index].root.rotation.y
   side=Math.cos(facing)>0?.25:pi-.25
   yaw=facing+side
   if(reduced)side=undefined
  }
  const marsh=habitat?.dataset.place==='marsh',garden=!water&&together()
  normal.set(0,water?2.38:marsh?1.75:garden?1.81:2.03,marsh?2.38:garden?.85:0)
  const raised=habitat?.dataset.place==='oak'&&habitat.dataset.habitat!=='grove'
  pitch=next==='follow'?(actors[index].root.userData.pitch??(water?.093:.22)):garden?.377:marsh?.41:raised?.16:.035
  change(next)
 }
 function bounds(){
  const p=camera.position
  p.x=clamp(p.x,-4.86,4.86)
  p.z=clamp(p.z,-8.6,10.5)
  const shore=p.z< -3?.48+Math.max(0,Math.abs(p.x)-1.6)*.2:.43
  p.y=clamp(p.y,water?shore:.68,5.32)
  if(!water)limitForestCamera(p,clearing())
 }
 function turn(dx:number,dy:number){
  if(mode==='tour'||mode==='home')free()
  side=undefined
  yaw-=dx*.005
  pitch=clamp(pitch+dy*.0045,mode==='free'?-1.46:-1.22,1.43)
 }
 function dolly(amount:number){
  if(mode==='tour')free()
  if(mode==='free'){
   camera.translateZ(-amount*1.4)
   bounds()
  }else{
   zoom=clamp(zoom*Math.exp(amount),.74,mode==='follow'?2.25:3.3)
  }
 }
 function identify(x:number,y:number){
  const box=canvas.getBoundingClientRect()
  mouse.set(2*(x-box.left)/box.width-1,1-2*(y-box.top)/box.height)
  ray.setFromCamera(mouse,camera)
  let hit=-1,near=Infinity
  actors.forEach(({root,radius},index)=>{
   if(!root.visible)return
   ball.center.copy(root.position)
   ball.radius=radius*1.18
   if(!ray.ray.intersectsSphere(ball))return
   const item=ray.intersectObject(root,true).find(hit=>{
    for(let node:typeof hit.object|null=hit.object;node;node=node.parent)if(!node.visible)return false
    return true
   })
   if(item&&item.distance<near){hit=index;near=item.distance}
  })
  if(hit>=0)pick(hit)
 }
 const gap=()=>{const [a,b]=touch.values();return Math.hypot(a.x-b.x,a.y-b.y)}
 canvas.onpointerdown=e=>{
  if(touch.size>=2)return
  canvas.setPointerCapture(e.pointerId)
  canvas.focus({preventScroll:true})
  pressX=e.clientX;pressY=e.clientY
  dragged=touch.size>0
  touch.set(e.pointerId,{x:pressX,y:pressY})
 }
 canvas.onpointermove=e=>{
  const a=touch.get(e.pointerId)
  if(!a)return
  const before=touch.size===2?gap():0
  const dx=e.clientX-a.x,dy=e.clientY-a.y
  a.x=e.clientX;a.y=e.clientY
  if(Math.hypot(a.x-pressX,a.y-pressY)>4)dragged=true
  if(before)dolly(Math.log(Math.max(.1,gap()/before)))
  else if(dragged)turn(dx,dy)
 }
 canvas.onpointerup=e=>{
  if(touch.delete(e.pointerId)&&!dragged)identify(e.clientX,e.clientY)
 }
 canvas.onlostpointercapture=e=>touch.delete(e.pointerId)
 canvas.onwheel=e=>{e.preventDefault();dolly(clamp(-e.deltaY*(e.deltaMode?.036:.00165),-.4,.4))}
 window.addEventListener('blur',clear,{signal})
 window.addEventListener('keyup',e=>down.delete(e.code),{signal,capture:true})
 function key(code:string,held:boolean){
  if(!keys.includes(code))return false
  if(!held)down.delete(code)
  else{
   if(code.startsWith('Key'))free()
   down.add(code)
  }
  return true
 }
 function update(dt:number,aspect:number){
  clock+=dt
  transition=Math.min(1,transition+dt*2.1)
  const frame=mode==='home'||mode==='tour'&&together()?Math.max(40,2*Math.atan(4.25/(8.15*aspect))*180/pi):40
  const fov=Math.min(105,Math.max(frame,40+Math.min(34,Math.max(0,(1.34-aspect)*43))))
  if(camera.aspect!==aspect||camera.fov!==fov){camera.aspect=aspect;camera.fov=fov;camera.updateProjectionMatrix()}
  const axis=(a:string,b:string)=>Number(down.has(a))-Number(down.has(b))
  if(down.size){
   const l=axis('ArrowLeft','ArrowRight'),v=axis('ArrowUp','ArrowDown')
   if(l||v)turn(-l*dt*240,-v*dt*210)
  }
  if(mode==='tour'&&together()){
   // 기증 개체가 있는 앞쪽을 중심으로 왼쪽과 오른쪽을 천천히 둘러본다.
   const u=reduced?1:Math.min(clock/16,1),pan=Math.sin(u*pi*2)*Math.sin(pi*u)
   const close=Math.sin(pi*u)
   goal.copy(normal);goal.x=-.97*pan
   dest.set(3.85*pan,water?2.77+close*.96:5.05-.81*close,8.84-2.38*close)
   const f=reduced?1:1-Math.exp(-dt*4.5)
   camera.position.lerp(dest,f)
   pivot.lerp(goal,f)
   camera.lookAt(pivot)
   if(u===1)change('home')
  }else if(mode==='tour'){
   // 저사양 기기에서도 아치까지 걸리는 시간을 일정하게 유지한다.
   const u=reduced?1:clamp((performance.now()-tourStart)/7500,0,1)
   const travel=u*u*(3-2*u)
   const sway=reduced?0:.12*Math.sin(clock*.82)
   dest.set(sway,2.48-.23*travel,8.8-15.07*travel)
   camera.position.lerp(dest,u<.12?1-Math.exp(-dt*9):1)
   goal.set(-sway,water?2.31:2.04,camera.position.z-4.1)
   camera.lookAt(goal)
  }else if(mode==='free'){
   camera.rotation.set(-pitch,yaw,0,'YXZ')
   const speed=dt*((down.has('ShiftLeft')||down.has('ShiftRight')) ? .64 : 2.43)
   camera.translateZ(speed*axis('KeyS','KeyW'))
   camera.translateX(speed*axis('KeyD','KeyA'))
   camera.position.y+=speed*axis('KeyE','KeyQ')
   bounds()
  }else{
   const actor=actors[target],tight=mode==='follow'
   if(tight)goal.copy(actor.root.position)
   else goal.copy(normal)
   // 긴 몸통은 머리 쪽으로 약간 기운 옆모습을 따른다. 드래그 즉시 자유 회전으로 전환한다.
   if(tight&&side!==undefined){
    const delta=actor.root.rotation.y+side-yaw
    yaw+=Math.atan2(Math.sin(delta),Math.cos(delta))*(1-Math.exp(-dt*3.2))
   }
   const fit=tight?actor.radius*Math.min(5,Math.max(water&&actor.radius>1.45?2.45:3.2,3.13/aspect))*(water?1:1.06):8.8
   const d=Math.min(10.4,fit/zoom)
   const f=first||reduced?1:1-Math.exp(-dt*(transition<1?8:17))
   distance+=(d-distance)*f
   pivot.lerp(goal,f)
   offset.setFromSphericalCoords(distance,pi/2-pitch,yaw)
   dest.copy(pivot).add(offset)
   dest.y=Math.max(water?.44:.68,Math.min(dest.y,5.44))
   if(tight){
    dest.z=Math.max(dest.z,goal.z< -4?-11.05:water&&actor.radius>2?-8.6:-2.66)
    if(!water&&actor.root.userData.trunk)dest.z=Math.max(1.05,dest.z)
    if(!water)limitForestCamera(dest,clearing())
   }
   camera.position.lerp(dest,transition<1&&!first&&!reduced?f:1)
   camera.lookAt(pivot)
  }
  camera.updateMatrixWorld()
  first=false
 }
 return {camera,key,update,setMode,retarget(index:number){target=index},dolly,clear,get mode(){return mode},dispose:()=>{stop.abort();clear();touch.clear()}}
}
