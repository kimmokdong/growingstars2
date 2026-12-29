import {type MapData,type Pair,preset} from './map.ts'

type Frame={a:Pair;b:Pair;n:Pair;stores:string[][]}
type Patch={id:number;omit?:boolean;xy:Pair[];number:string;levels:number;height:number;front?:Frame}
const ids=[642080908,642080891,642080899,642080898]
const near=(a:Pair,b:Pair)=>Math.hypot(a[0]-b[0],a[1]-b[1])<.02

/** 벽 인덱스는 저장하지 않는다. 꼭짓점 순서가 반대여도 양 끝점과 바깥 방향을 동시에 확인한다. */
export function resolveEdge(xy:Pair[],f:Frame){
 const sign=Math.sign(xy.reduce((s,[x,z],i)=>{
  const [u,v]=xy[(i+1)%xy.length]
  return s+x*v-u*z
 },0))
 return xy.findIndex((a,i)=>{
  const b=xy[(i+1)%xy.length]
  if(!(near(a,f.a)&&near(b,f.b)||near(a,f.b)&&near(b,f.a)))return false
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
  return len>=3.5*Math.max(1,f.stores.length)&&sign*(dz*f.n[0]-dx*f.n[1])/len>.98
 })
}

/** Walking, 지면, 건물, 미니맵을 생성하기 전 한 번에 교체한다. */
export function applyPilot(core:MapData,packet:{version:number;items:Patch[]}){
 if(packet?.version!==1||packet.items.length!==ids.length||!ids.every(id=>packet.items.some(b=>b.id===id)))
  throw Error('검수 지도에서 8단지 3D 플레이를 먼저 눌러 주세요.')
 const pending=new Map(packet.items.map(b=>[b.id,b]))
 const features=core.features.flatMap(b=>{
  const p=pending.get(b.id)
  if(!p||b.layer!=='building')return [b]
  pending.delete(b.id)
  if(p.omit)return []
  const {xy,levels,height,front}=p
  if(xy.length<3||xy.length>64||!xy.every(([x,z])=>x>b.bounds[0]-9&&x<b.bounds[2]+9&&z>b.bounds[1]-9&&z<b.bounds[3]+9)||
      !(levels>=1&&levels<=130&&height>=1&&height<=450))throw Error('시범 건물 범위를 확인하세요.')
  const next={...b,xy,number:p.number.slice(0,12),surveyed:{levels,height}}
  const xs=xy.map(a=>a[0]),zs=xy.map(a=>a[1])
  next.bounds=[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
  if(b.kind==='commercial'){
   if(!front||front.stores.length>4)throw Error('대표 점포를 확인하세요.')
   const edge=resolveEdge(xy,front)
   if(edge===-1)throw Error('출입구가 새 윤곽과 일치하지 않습니다.')
   next.frontage={faces:[{edge,stores:front.stores}]}
   next.height=3.96;next.levels=1
  }else{
   const scaled=levels<=11?5:levels<=15?6:levels<=19?7:8
   next.levels=Math.min(levels,preset==='A'?10:preset==='C'?4:scaled)
   next.height=Math.max(3.2,Math.min(height,next.levels*3.12))
  }
  return [next]
 })
 if(pending.size)throw Error('시범 구역의 원본 ID가 달라졌습니다.')
 core.features=features
}
