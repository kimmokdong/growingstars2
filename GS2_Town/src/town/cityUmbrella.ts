import {BufferGeometry,CylinderGeometry,Float32BufferAttribute,Quaternion,TorusGeometry,Vector3,type Group} from 'three'
import {Painted,tau} from '../activities/art.ts'
import type {Point} from './map.ts'
import type {Pose} from '../avatar/options.ts'
import type {TownArt} from './art'

const fabric=[
 [0x448dd2,0x8cdbec],[0xf58090,0xffc7a8],[0xffb327,0xffdc65],
 [0x3d5784,0x6482a6],[0x268d7c,0x7dc9a6],[0xba6993,0xda91ae],
 [0xe96e4b,0xffae5e],[0x358ba2,0x69bfce],[0x7173bb,0xb1abe5],[0x218eaa,0xf5ca45]
]
const down=new Vector3(0,-1,0)
const elbow=new Quaternion().setFromUnitVectors(down,new Vector3(.101,-.134,.154).normalize())
const forearm=new Quaternion().setFromUnitVectors(down,new Vector3(.021,.182,.125).normalize())
const bend=elbow.clone().invert().multiply(forearm)
const wrist=forearm.clone().invert()

// 재단선에서 살대 끝이 가장 길고 패널 사이는 안으로 살짝 당겨진다.
function canopy(id:number){
 const p=new Painted(),colors=fabric[id],radius=id<3?.554:.594
 const peak=1.061+(id%3)*.015,rim=0xfff3cb,steel=0x435470
 const faces:number[][]=[[],[],[],[]]
 const cloth=(panel:number,t:number,s:number)=>{
  const a=(panel+s)*tau/8,wave=Math.sin(Math.PI*s)
  const d=radius*t*(1-.069*wave*t)
  return new Vector3(Math.cos(a)*d,peak-.239*t*t+.026*t*wave,Math.sin(a)*d)
 }
 const up=new Vector3(0,1,0)
 function rib(a:Vector3,b:Vector3,r:number){
  const axis=b.clone().sub(a),mid=a.clone().lerp(b,.5)
  const g=new CylinderGeometry(r,r,axis.length(),4,1,true)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(up,axis.normalize()))
  p.add(g,steel,mid.x,mid.y,mid.z)
 }
 const levels=[0,.31,.6,.84,.933,.978,1]
 for(let i=0;i<8;i++){
  for(let j=1;j<levels.length;j++){
   const lo=levels[j-1],hi=levels[j]
   for(let k=0;k<4;k++){
    const a=cloth(i,lo,k/4),b=cloth(i,hi,k/4)
    const c=cloth(i,hi,(k+1)/4),d=cloth(i,lo,(k+1)/4)
    const points=faces[j===5?2:j===6?3:i%2]
    points.push(...a.toArray(),...c.toArray(),...b.toArray())
    if(lo)points.push(...a.toArray(),...d.toArray(),...c.toArray())
   }
  }
  const hub=new Vector3(0,peak-.24,0),middle=cloth(i,.57,0),tip=cloth(i,1,0)
  middle.y-=.012
  rib(hub,middle,.006)
  rib(middle,tip,.007)
  p.oval(rim,tip.x,tip.y,tip.z,.014,.017,.014,0,0,5)
 }
 const tones=[...colors,rim,colors[0]]
 faces.forEach((v,i)=>{
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(v,3))
  g.computeVertexNormals()
  p.add(g,tones[i],0,0,0)
 })
 // 원점이 손바닥 중심이다. 금속대 아래로 고무 손잡이가 굽는다.
 p.rod(steel,0,peak*.5,0,.014,peak)
  .rod(rim,0,peak-.239,0,.026,.065)
  .rod(steel,0,peak+.022,0,.021,.083)
  .oval(rim,0,peak+.059,0,.028,.024,.028)
  .rod(steel,0,-.02,0,.022,.214)
  .add(new TorusGeometry(.047,.015,5,10,Math.PI),steel,0,-.126,.047,0,Math.PI/2,Math.PI)
  .oval(rim,0,-.121,.094,.018,.021,.018)
 return p
}

/** 오른손은 장바구니를 든다. 반대쪽 팔과 손목을 고정한 뒤 손의 회전을 상쇄해 우산을 세운다. */
export function cityUmbrella(avatar:Group,id:number){
 const torso=avatar.getObjectByName('상체')!
 const arm=torso.children.find(o=>o.name==='소매'&&o.position.x>0)!
 const lower=arm.getObjectByName('팔꿈치')!,hand=lower.getObjectByName('손')!
 const mesh=canopy(id).build(hand)
 mesh.name='동네 우산'
 mesh.userData.cloth=fabric[id][0]
 mesh.material.transparent=true
 mesh.material.forceSinglePass=true
 const facing=new Quaternion(),camera=new Vector3()
 function carry(alpha:number,time:number,view:Point){
  mesh.visible=true
  arm.quaternion.copy(elbow)
  lower.quaternion.copy(bend)
  hand.quaternion.copy(wrist)
  avatar.getWorldQuaternion(facing)
  hand.getWorldQuaternion(mesh.quaternion).invert().multiply(facing)
  // 북쪽·쿼터 시점 모두 카메라 쪽 가장자리를 6도 정도 들어 얼굴을 드러낸다.
  camera.set(view.x,0,view.z).applyQuaternion(facing.invert())
  mesh.rotateX(-.244-.108*camera.z+.012*Math.sin(time*2.65+id))
  mesh.rotateZ(.096+.108*camera.x+.013*Math.sin(time*1.36+id))
  mesh.material.opacity=alpha
 }
 return {carry,fold(){mesh.visible=false},dispose(){mesh.removeFromParent();mesh.geometry.dispose();mesh.material.dispose()}}
}

// 한 손에 드는 기본 연필은 유지한다. 수업·인사·양손 동작은 원래의 자세를 그대로 쓴다.
export function handFree(pose:Pose){
 return !pose.armed&&!pose.fishing&&!pose.greeting&&!pose.photo&&(!pose.tool||pose.tool==='weapon')
   &&(pose.action==='idle'||pose.action==='walk'||pose.action==='run')
}
export function studentUmbrellas(art:TownArt){
 const active=new Map<Group,{prop:ReturnType<typeof cityUmbrella>;frame:number}>()
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 let turn=0,raining=false
 function clear(){
  raining=false
  for(const item of active.values())item.prop.dispose()
  active.clear()
 }
 art.disposeCallbacks.push(clear)
 return {
  clear,
  begin(free:boolean){
   turn++
   raining=free&&!!art.sun?.sky.rain
   if(!raining&&active.size)clear()
  },
  wear(root:Group,pose:Pose,seat:number,hero:Point,view:Point,own=false){
   if(!raining||!root.visible)return
   const {x,z}=root.position
   const distance=Math.hypot(x-hero.x,z-hero.z)
   if(!own&&distance>22*art.range)return
   let item=active.get(root)
   if(item)item.frame=turn
   if(!handFree(pose)||art.sun?.roofs.contains(x,z)){
    item?.prop.fold()
    return
   }
   if(!item){
    item={prop:cityUmbrella(root,Math.max(0,seat)%fabric.length),frame:turn}
    active.set(root,item)
   }
   const alpha=own?.81:Math.min(.93,.32+.54*distance)
   item.prop.carry(alpha,reduced?.matches?0:pose.time,view)
  },
  end(){
   for(const [root,item] of active)if(item.frame!==turn){
    item.prop.dispose();active.delete(root)
   }
  }
 }
}
