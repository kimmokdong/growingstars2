import {inside,squaredToSegment,type Pair,type Point} from '../../town/map.ts'
import {districts} from './districts.ts'

export type Region={id:string;name:string;xy:Pair[]}
export type Area=Region & {open:boolean}
export type Habitat={id:string;kind:'flowers'|'grass'|'oak';center:Pair;r:number}
export type Spot={id:string;x:number;z:number;area?:string;place?:string;off?:boolean}
export type Bin={id:string;center:Pair;yaw:number;r:number}
export type Layout={
 schema:'gs2-field-1';mapVersion:string;areas:Area[];battle:Region & {safe:Pair}
 habitats:Habitat[];bins:Bin[];arenas:Region[]
 digs?:Spot[];litter?:{off:string[];add?:Spot[]}
 closedDistricts?:string[]
}

const edgeDistance=(p:Point,a:Pair,b:Pair)=>squaredToSegment(p.x,p.z,a[0],a[1],b[0],b[1])

export function insidePoly(p:Point,xy:Pair[]):boolean
export function insidePoly(xy:Pair[],p:Point):boolean
export function insidePoly(xy:Pair[],x:number,z:number):boolean
export function insidePoly(a:Point|Pair[],b:Point|Pair[]|number,z?:number){
 const xy=Array.isArray(a)?a:b as Pair[]
 const p=typeof b==='number'?{x:b,z:z!}:Array.isArray(a)?b as Point:a
 if(inside(xy,p.x,p.z))return true
 return xy.some((v,i)=>edgeDistance(p,v,xy[(i+1)%xy.length])<1e-14)
}

// 바깥의 점은 가장 가까운 변 위로 옮겨요.
export function polyClip(p:Point,xy:Pair[]):Point
export function polyClip(xy:Pair[],p:Point):Point
export function polyClip(a:Point|Pair[],b:Point|Pair[]){
 const xy=Array.isArray(a)?a:b as Pair[]
 const p=Array.isArray(a)?b as Point:a
 if(insidePoly(p,xy))return p
 let best=Infinity,point=p
 for(let i=0;i<xy.length;i++){
  const [x,z]=xy[i],[u,v]=xy[(i+1)%xy.length]
  const dx=u-x,dz=v-z
  const t=Math.min(1,Math.max(0,((p.x-x)*dx+(p.z-z)*dz)/(dx*dx+dz*dz||1)))
  const q={x:x+dx*t,z:z+dz*t}
  const d=(p.x-q.x)**2+(p.z-q.z)**2
  if(d<best){best=d;point=q}
 }
 return point
}

export function makeGround(layout:Pick<Layout,'areas'|'habitats'|'bins'|'closedDistricts'>){
 // 활동 편집기의 작은 구역은 월드 권역과 독립적이다. 닫힌 권역을 먼저 판정한다.
 const areas:Area[]=districts.filter(d=>layout.closedDistricts?.includes(d.id)).map(d=>({...d,open:false}))
 const closed=areas.concat(layout.areas.filter(a=>!a.open)).map(a=>{
  const xs=a.xy.map(p=>p[0]),zs=a.xy.map(p=>p[1])
  return {a,x:Math.min(...xs),z:Math.min(...zs),u:Math.max(...xs),v:Math.max(...zs)}
 })
 const trees=layout.habitats.filter(h=>h.kind==='oak')
 // 다섯 칸이 나란한 분리함은 앞뒤가 얇은 직사각형으로 막는다.
 const inBin=({center:[cx,cz],yaw}:Bin,x:number,z:number,r:number)=>{
  const dx=x-cx,dz=z-cz,s=Math.sin(yaw),c=Math.cos(yaw)
  return Math.abs(dx*c-dz*s)<1.05+r&&Math.abs(dx*s+dz*c)<.24+r
 }
 function closedAt(x:number,z:number,r=0){
  for(const b of closed){
   if(x<b.x-r||x>b.u+r||z<b.z-r||z>b.v+r)continue
   const xy=b.a.xy
   if(inside(xy,x,z))return b.a
   for(let i=0;i<xy.length;i++){
    const a=xy[i],c=xy[(i+1)%xy.length]
    if(squaredToSegment(x,z,a[0],a[1],c[0],c[1])<=r*r)return b.a
   }
  }
 }
 function blocked(x:number,z:number,r=.22){
  if(closedAt(x,z,r))return true
  return trees.some(({center,r:size})=>(x-center[0])**2+(z-center[1])**2<(r+size)**2)||layout.bins.some(b=>inBin(b,x,z,r))
 }
 const areaAt=(p:Point)=>closedAt(p.x,p.z)??layout.areas.find(a=>insidePoly(p,a.xy))
 return {blocked,areaAt,closedAt,districts:areas}
}
