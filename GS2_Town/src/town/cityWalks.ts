import {inside,squaredToSegment,lakeStops,landmarks,type Feature,type MapData,type Point} from './map.ts'
import {neighbors,type Shift} from './neighbors.ts'
import {riseAt} from './terrain.ts'
import type {Walking} from './walk.ts'

export type District='school'|'park'|'shop'|'home'|'street'
export type Walk={
 a:Point;b:Point;length:number;district:District;seed:number;pair:boolean;side:number;fixed:boolean
 station?:'a'|'b'
}
// 학교 앞과 정류장 주변은 문, 관찰 지점, 승하차 위치를 비워 두고 보도 한쪽을 쓴다.
const local:[District,number,number,number,number,boolean][]=[
 ['school',-12.68,3.91,-3.74,3.91,false],
 ['school',40.5,4.2,48.5,4.2,true],
 ['school',56.75,-6.6,56.75,2.1,false],
 ['school',65.25,13,65.25,23.5,false],
 ['home',64.72,32.75,64.72,38.62,false],
 ['school',66.55,39,70.3,39,false],
 ['home',-37,-53,-37,-64,true],
 ['home',-174,-865,-174,-855,true],
 ['home',-282,-486,-282,-478,false],
 ['shop',-792.6,-231.24,-781.7,-230.77,true],
 ['shop',-698,-403,-698,-386,true],
 ['shop',34.6,-104.52,44.8,-104.7,true],
 ['shop',77.9,-73.2,77.9,-61.2,false],
 ['street',73.6,-60,73.6,-75,false],
 ['street',574,-518,574,-510,false],
 // 정류장의 동쪽 빈터에서 만난다. 남쪽 나무 아래서 사진을 찍으면 승강장에서 두 사람이 보이지 않는다.
 ['park',387.6,-1115.8,396.6,-1115.8,true],
 ['park',801.6,-1303.2,802.8,-1308.5,false],
 ['park',798.8,-1297.4,797,-1290.8,false],
 ['park',-411,-1165,-401,-1163.6,false],
 ['park',-200,-1120,-191,-1120,true],
 ['park',386,-1145,386,-1137.6,false],
 ['park',733,-1205,743,-1204,true],
 ['park',840,-1399,850,-1399,false],
 ['shop',134,-1688.2,134,-1678.2,true],
 ['park',-512,-512,-502,-512,true],
 ['park',573,-97,583,-97,false],
 ['park',298,-1150,309,-1150,false]
]
const cell=24
const tile=(x:number,z:number)=>Math.floor(x/cell)+256*Math.floor(z/cell)
const center=(v:Walk)=>({x:(v.a.x+v.b.x)*.5,z:(v.a.z+v.b.z)*.5})
const d2=(p:Point,a:Point,b:Point)=>squaredToSegment(p.x,p.z,a.x,a.z,b.x,b.z)
const hash=(x:number,z:number)=>{
 let i=Math.imul(Math.round(x*100),73856093)^Math.imul(Math.round(z*100),19349663)
 i=Math.imul(i^(i>>>16),0x45d9f3b)
 return (i^(i>>>16))>>>0
}

// 보도 폭이 충분해도 신호 대기선, 수면, 철도나 학생 활동 동선은 사용하지 않는다.
export function safeWalk(w:Walking,a:Point,b:Point){
 const count=Math.ceil(Math.hypot(a.x-b.x,a.z-b.z)/.28)
 if(count<1)return false
 const nearby=neighbors.filter(n=>Math.hypot(a.x-n.from.x,a.z-n.from.z)<28)
 let prev=riseAt(a.x,a.z)
 for(let i=0;i<=count;i++){
  const x=a.x+(b.x-a.x)*i/count,z=a.z+(b.z-a.z)*i/count
  if(!w.walkable(x,z,.61)||w.solid.road.contains(x,z,.86)||w.solid.water.contains(x,z,.8)
   ||w.solid.rails.contains(x,z,.8)||w.solid.crossing.contains(x,z,.4))return false
  if(nearby.some(n=>d2({x,z},n.from,n.to)<1.5**2))return false
  const y=riseAt(x,z)
  if(Math.abs(y-prev)>.105)return false
  prev=y
 }
 return true
}

// 두 구간이 교차하거나 끝이 너무 가까우면 한쪽만 쓴다. 시민은 학생 충돌망에 추가하지 않는다.
export function overlaps(p:Walk,q:Walk){
 const cross=(a:Point,b:Point,c:Point)=>(b.x-a.x)*(c.z-a.z)-(b.z-a.z)*(c.x-a.x)
 const {a,b}=p,{a:c,b:d}=q
 return cross(a,b,c)*cross(a,b,d)<0&&cross(c,d,a)*cross(c,d,b)<0||
  Math.min(d2(a,c,d),d2(b,c,d),d2(c,a,b),d2(d,a,b))<1.58**2
}

const chance={school:[95,68,32],park:[73,85,67],shop:[54,95,89],home:[86,54,88],street:[77,69,56]}
export function awake(r:Walk,shift:Shift){
 if(r.fixed)return true
 return r.seed%100<chance[r.district][shift==='morning'?0:shift==='day'?1:2]
}

/** 실제 도로의 타일 띠와 산책로 중심선을 짧은 구간으로 나눈다.
 * 객체와의 정밀 충돌 검사는 해당 동네를 처음 지날 때만 하고 A* 캐시나 장애물은 바꾸지 않는다. */
export function cityWalks(data:MapData,w:Walking){
 const bins=new Map<number,Walk[]>(),checked=new Map<Walk,boolean>()
 const stops=[...landmarks.filter(p=>p.id.startsWith('bus')),...lakeStops]
 const parks:Feature[]=[],sites=new Map<number,{kind:District;x:number;z:number}[]>()
 for(const f of data.features){
  if(f.layer==='park'){parks.push(f);continue}
  const kind=f.layer==='campus'?'school':f.layer==='building'?
   f.frontage||['commercial','retail','office','train_station'].includes(f.kind)?'shop':
    ['apartments','house','residential'].includes(f.kind)?'home':undefined:undefined
  if(!kind)continue
  const [x,z,u,v]=f.bounds
  for(let i=Math.floor((x-14)/cell);i<=Math.floor((u+14)/cell);i++)
   for(let j=Math.floor((z-14)/cell);j<=Math.floor((v+14)/cell);j++){
    const k=i+j*256,list=sites.get(k)??[]
    list.push({kind,x:(x+u)/2,z:(z+v)/2})
    sites.set(k,list)
   }
 }
 function add(a:Point,b:Point,manual?:District,pair?:boolean){
  const x=(a.x+b.x)/2,z=(a.z+b.z)/2,k=tile(x,z),seed=hash(x,z)
  const length=Math.hypot(a.x-b.x,a.z-b.z)
  const nearby=sites.get(k)
  const score=(p:Point)=>Math.hypot(p.x-x,p.z-z)
  const site=nearby?.reduce((p,q)=>score(p)<score(q)?p:q)
  const park=parks.some(f=>x>=f.bounds[0]&&x<=f.bounds[2]&&z>=f.bounds[1]&&z<=f.bounds[3]&&inside(f.xy,x,z))
  const district=manual??(park?'park':site?.kind??'street')
  const side=site?Math.sign((b.z-a.z)*(site.x-x)-(b.x-a.x)*(site.z-z))||1:seed%2?1:-1
  const list=bins.get(k)??[]
  const station=stops.some(s=>(s.x-a.x)**2+(s.z-a.z)**2<20)?'a':
   stops.some(s=>(s.x-b.x)**2+(s.z-b.z)**2<20)?'b':undefined
  list.push({a,b,district,side,seed,length,pair:pair??(length>=8&&seed%5===1),fixed:!!manual,station})
  bins.set(k,list)
 }
 for(const [kind,x,z,u,v,pair] of local)add({x,z},{x:u,z:v},kind,pair)
 for(const f of data.features){
  const road=f.layer==='road'&&f.sidewalk
  if(f.restricted||f.bridge||f.tunnel||f.crossing||!road&&
   (f.layer!=='path'||!['footway','pedestrian','path','alley'].includes(f.kind)))continue
  for(let i=1;i<f.xy.length;i++){
   const [x,z]=f.xy[i-1],[u,v]=f.xy[i],dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
   if(len<7.5)continue
   const n=Math.ceil(len/23),stride=len/n,half=Math.min(7.4,(stride-1.8)/2)
   for(let j=0;j<n;j++)for(const side of road?[-1,1]:[0]){
    const off=side*(f.width*.5+1.43),mid=(j+.5)*stride
    const at=(d:number)=>({x:x+(dx*d-dz*off)/len,z:z+(dz*d+dx*off)/len})
    add(at(mid-half),at(mid+half))
   }
  }
 }
 function around(p:Point,r:number,shift:Shift){
  const rows:Walk[]=[]
  const reach=r+8
  for(let x=Math.floor((p.x-reach)/cell);x<=Math.floor((p.x+reach)/cell);x++)
   for(let z=Math.floor((p.z-reach)/cell);z<=Math.floor((p.z+reach)/cell);z++)
    for(const route of bins.get(x+z*256)??[]){
     if(!awake(route,shift)||d2(p,route.a,route.b)>r*r)continue
     if(!checked.has(route))checked.set(route,safeWalk(w,route.a,route.b))
     if(checked.get(route))rows.push(route)
    }
  return rows.sort((a,b)=>Number(b.fixed)-Number(a.fixed)||d2(p,a.a,a.b)-d2(p,b.a,b.b))
 }
 return {around,all:()=>Array.from(bins.values()).flat(),center}
}
