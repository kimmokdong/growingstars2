import * as T from 'three'
import {plots,plotNumber,plotOwner} from '../field/shared/plotSites.ts'
import {plotCrops,type PlotLook} from '../field/shared/plotPlan.ts'
import {count} from '../field/shared/crops.ts'

// 멀리서는 24칸을 한 번에 그린다. 내 밭 가까이에서만 도감과 같은 단계의 실물 모형으로 바꾼다.
type Display={
 mesh:T.InstancedMesh;key:string;me:string;garden:Record<string,PlotLook>
 request?:AbortController;pot?:Awaited<ReturnType<typeof import('../plantViewer').outdoorPot>>
}
const cache=new WeakMap<T.Group,Display>()
function clearPot(entry:Display){
 entry.request?.abort();entry.request=undefined
 entry.pot?.dispose();entry.pot=undefined
}
export function approachPlot(root:T.Group,hero?:{x:number;z:number}){
 const entry=cache.get(root)
 if(!entry)return
 const p=entry.garden[entry.me],bed=plots[plotNumber(entry.me)-1]
 const distance=hero&&bed&&p?(hero.x-bed.x)**2+(hero.z-bed.z)**2:Infinity
 if(entry.request){
  if(distance>100){clearPot(entry);paint(entry)}
  return
 }
 if(distance>49)return
 const request=entry.request=new AbortController()
 import('../plantViewer').then(async({outdoorPot})=>{
  if(request.signal.aborted)return
  const pot=await outdoorPot(p,request.signal)
  if(request.signal.aborted){pot.dispose();return}
  entry.pot=pot
  const offset=pot.plant.position.x
  pot.plant.rotation.y=bed.yaw
  pot.plant.position.x=bed.x+offset*Math.cos(bed.yaw)
  pot.plant.position.z=bed.z-offset*Math.sin(bed.yaw)
  root.add(pot.plant)
  paint(entry)
 }).catch(()=>{/* 오프라인이면 작은 작물을 유지하고 다음 방문에 다시 시도한다. */})
}
const transform=new T.Object3D(),color=new T.Color()
export function updatePlots(root:T.Group,garden:Record<string,PlotLook>|undefined,me:string){
 if(!garden)return
 let entry=cache.get(root)
 if(!entry){
  const mesh=new T.InstancedMesh(new T.IcosahedronGeometry(1,0),new T.MeshLambertMaterial(),24*42)
  mesh.name='학교 텃밭 · 새싹과 열매'
  root.add(mesh)
  entry={mesh,key:'',garden,me}
  cache.set(root,entry)
 }
 const key=me+JSON.stringify(garden)
 if(key===entry.key)return
 if(entry.me!==me||JSON.stringify(entry.garden[me])!==JSON.stringify(garden[me]))clearPot(entry)
 entry.key=key;entry.me=me;entry.garden=garden
 paint(entry)
}
function paint({mesh,me,garden,pot}:Display){
 let n=0
 const piece=(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,yaw=0,tilt=0)=>{
  transform.position.set(x,y,z);transform.scale.set(w,h,d)
  transform.rotation.set(0,yaw,tilt,'YXZ');transform.updateMatrix()
  mesh.setMatrixAt(n,transform.matrix);mesh.setColorAt(n++,color.setHex(tint))
 }
 plots.forEach(({x,z,yaw},i)=>{
  const id=plotOwner(i),p=garden[id]
  if(me===id)piece(x,1.66,z,.128,.18,.128,0xffbd38)
  if(!p||me===id&&pot)return
  const c=plotCrops.get(p.crop)!,ratio=p.stage/count(c)
  const succulent=c.group==='다육식물과 선인장',leaf=succulent||c.group==='잎을 보는 식물'||['lettuce','cabbage','basil','broccoli','carrot'].includes(c.id)
  const height=(leaf?.43:c.id==='sunflower'?.97:.7)*ratio
  for(const j of [-1,1]){
   const X=x+j*.215*Math.cos(yaw),Z=z-j*.215*Math.sin(yaw)
   piece(X,.61+height/2,Z,.022,height*.61,.022,0x508544)
   const tilt=leaf?.78:.38
   for(let k=0;k<3+p.stage;k++){
    const a=k*2.4+j,w=.076+.08*ratio
    piece(X+w*.68*Math.cos(a),.66+height*(leaf?.29:.14+k*.095),Z-w*.68*Math.sin(a),
      w,succulent?.064:.036,w*.62,k%2?0x74ac48:succulent?0x419d84:0x4b924a,a,tilt)
   }
   if(leaf||ratio<.58)continue
   const flower=c.group==='꽃밭'||c.group==='들꽃'||['sunflower','glory'].includes(c.id)
   if(flower){
    for(let k=0;k<7;k++){
     const a=k*Math.PI*2/7
     piece(X+.093*Math.cos(a),.63+height,Z-.093*Math.sin(a),.087,.047,.057,c.id==='sunflower'?0xffc234:c.id==='glory'?0x918ae4:0xf391a0,a,.32)
    }
   }
   piece(X,.645+height,Z,.084,.083,.084,flower?0x925b22:ratio===1?0xec5838:0xbaca49)
  }
 })
 mesh.count=n
 mesh.instanceMatrix.needsUpdate=true
 if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true
 mesh.computeBoundingSphere()
}
