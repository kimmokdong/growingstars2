import {InstancedMesh,Matrix4,DynamicDrawUsage} from 'three'
import {Paint,offset,shade} from './paint'
import {drawVehicle} from './pilotParking'
import {parkingPlanParts,estateBays,estateLots,type Bay} from './parkingPlan.ts'
import {synchronous} from './plantingSteps'
import {riseAt} from './terrain.ts'
import type {TownArt} from './art'
import type {MapData} from './map'
import {extraBays} from './estateDrive'

const models=[
 ['sedan',0xe9ece8],['compact',0x619e99],['suv',0x375775],['sedan',0x344651],
 ['suv',0xeff0e7],['compact',0xeabe60],['van',0xbcc6cb],['sedan',0xacc1c7],
 ['suv',0x697872],['sedan',0xbd6158],['truck',0x6f91ae],['compact',0xf6efe2]
] as const
const ivory=0xfff7dd

// 자유 카메라와 고정 그림자는 같은 정밀 차체를 쓴다. 걷기 모드에서만 원경을 단순화한다.
function* vehicles(art:TownArt,bays:Bay[]){
 const byModel=models.map(()=>[] as {x:number;z:number;matrix:Matrix4}[])
 for(const [i,{x,z,yaw,model,lot}] of bays.entries()){
  if((i&63)===0)yield
  if(model<0)continue
  const turn=yaw+(i%5===1?Math.PI:0)+Math.sin(i*3.16)*.022
  const [a,b]=offset(x,z,Math.sin(i*4.67)*.056,.116+.046*Math.cos(i*2.28),yaw)
  const matrix=new Matrix4().makeRotationY(turn).setPosition(a,riseAt(a,b)-.021,b)
  byModel[model].push({x:a,z:b,matrix})
  const compact=models[model][0]==='compact'
  art.shadow(a,b,1.26,compact?2.21:2.59,turn)
  // 원본 주차장은 경계 자체가 장애물이다. 단지 안에 새로 그린 차량만 별도 등록한다.
  if(lot<0){
   const r=compact?.825:.932,len=compact?.97:1.28
   const dx=len*Math.sin(turn),dz=len*Math.cos(turn)
   art.walk.solid.segment([a-dx,b-dz],[a+dx,b+dz],r)
   art.shelters.push({x:a,z:b,rx:Math.abs(dx)+r+.21,rz:Math.abs(dz)+r+.11,top:1.9})
  }
 }
 const pairs:{near:InstancedMesh;far:InstancedMesh;cars:typeof byModel[number]}[]=[]
 for(const [i,[body,tint]] of models.entries()){
  yield
  const full=new Paint(),simple=new Paint()
  drawVehicle(full,0,0,[body,tint,0])
  const small=body==='compact',tall=body==='van'||body==='suv'||body==='truck'
  const height=tall?1.71:1.44
  simple.box(0,.58,0,small?1.55:1.8,.83,small?3.48:4.22,tint,0,shade(tint,.48))
  const depth=body==='truck'?1.41:tall?3.44:2.35,z=body==='truck'?1.18:-.17
  simple.box(0,(height+.88)/2,z,1.5,height-.88,depth,0x3e6275)
  simple.box(0,height,z,1.36,.115,depth-.47,small?ivory:tint)
  const mesh=(p:Paint)=>{
   const m=new InstancedMesh(p.build(),art.material('solid'),byModel[i].length)
   m.name='주차 차량 · '+body
   m.userData.far=p===simple
   if(p===full)for(const {matrix} of byModel[i])art.cast(m.geometry,matrix)
   m.instanceMatrix.setUsage(DynamicDrawUsage)
   m.visible=false;m.frustumCulled=false;art.root.add(m)
   return m
  }
  pairs.push({near:mesh(full),far:mesh(simple),cars:byModel[i]})
 }
 let x=Infinity,z=Infinity,range=0,frame:typeof art.inspection
 art.animators.push((_,p)=>{
  if(art.inspection?frame===art.inspection:!frame&&range===art.range&&Math.abs(x-p.x)+Math.abs(z-p.z)<2)return
  frame=art.inspection
  x=p.x;z=p.z;range=art.range
  const r2=(range*21+6)**2
  for(const {near,far,cars} of pairs){
   near.count=far.count=0
   for(const car of cars){
    const d=(car.x-x)**2+(car.z-z)**2
    if(frame?!art.inFrame(near.geometry,car.matrix):d>r2)continue
    const mesh=frame||range<3.4&&d<38**2?near:far
    mesh.setMatrixAt(mesh.count++,car.matrix)
   }
   for(const m of [near,far]){
    m.visible=m.count>0
    if(!m.visible)continue
    m.instanceMatrix.clearUpdateRanges()
    m.instanceMatrix.addUpdateRange(0,m.count*16)
    m.instanceMatrix.needsUpdate=true
   }
  }
 })
}

export const parkingLots=synchronous(parkingLotParts)
export function* parkingLotParts(art:TownArt,data:MapData){
 const publicBays=yield* parkingPlanParts(data,art.walk.preferred)
 const estate=estateBays().concat(extraBays)
 for(const {x,z,w,d,play} of estateLots){
  if(play)continue
  const p=art.brush(x,z,'bare',44)
  p.floor(x,-.026,z,w,d,0xd4c9ac)
  art.brush(x,z,'road',48).floor(x,-.021,z,w-.27,d-.27,0x839192)
  // 불연속 중앙선과 서로 반대 방향의 유도 화살표
  for(let i=-2;i<=2;i++)p.floor(x+i*3,-.011,z,1.55,.093,ivory)
  for(const s of [-1,1]){
   const a=x+s*3,b=z+s*1.5
   p.floor(a,-.009,b,1.65,.17,ivory)
   p.tri([a+s*.77,-.009,b-.47],[a+s*.77,-.009,b+.47],[a+s*1.51,-.009,b],ivory)
  }
 }
 const bays=publicBays.concat(estate)
 let index=0
 for(const {x,z,yaw,lot} of bays){
  if((index++&31)===0)yield
  const p=art.brush(x,z,'bare',44)
  const stripe=(u:number,v:number,w:number,d:number)=>{
   const [a,b]=offset(x,z,u,v,yaw)
   p.floor(a,-.009,b,w,d,ivory,yaw)
  }
  stripe(0,-2.49,2.66,.09)
  for(const s of [-1,1]){
   stripe(s*1.321,0,.084,5.068)
   if(lot<0){
    const [a,b]=offset(x,z,.65*s,-2.14,yaw)
    p.box(a,.051,b,.55,.15,.16,0x303e43,yaw)
    p.floor(a,.131,b,.255,.16,0xffb644,yaw)
   }
  }
 }
 yield* vehicles(art,bays)
 const count=(a:Bay[])=>({spaces:a.length,cars:a.filter(b=>b.model>=0).length})
 art.root.userData.parking={public:count(publicBays),estates:count(estate)}
 return estateLots
}
