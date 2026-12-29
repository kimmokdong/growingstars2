import {inside,random,segments,type Feature,type MapData,type Pair} from './map.ts'
import {Space} from './walk.ts'
import {synchronous} from './plantingSteps.ts'

export type Bay={x:number;z:number;yaw:number;model:number;lot:number}
const pitch=2.72,depth=5.16,aisle=5.92

// 건물·놀이터·운동장·주민시설과 출입로를 피한 게임용 노외 주차장. 남북 두 열 중앙에 동서 통로를 둔다.
const yards:[number,number,number,number,string?][]=[
 [1,-541,-862,7],[2,-105,-835,9],[3,-235,-446,7],[4,133,-534,9],
 [5,216,-944,6],[6,-446,-109,9],[7,-110,-119,6],[8,337,-79,9],[9,294,-360,9],
 [7,-747,-77,9,'한울마을'],[7,-226,-1573,7,'해솔마을'],[1,149,479,6,'하이파크시티']
]
export const estateLots=yards.map(([n,x,z,cols,town='한빛마을'])=>({town,n,x,z,cols,play:town==='한빛마을'&&n===8,w:cols*pitch+.84,d:17.1}))
// 한울마을의 기존 충전기는 맞은편 아파트와 간격이 1.8m여서 출차할 수 없다.
// 교사가 옮긴 시설과 다른 단지는 그대로 두고 시범판 기본 위치만 북쪽으로 옮긴다.
export function drivewayEstates<T extends {town:string;n:number;lots:[string,number,number,number,number][]}>(estates:T[]):T[]{
 return estates.map(e=>{
  if(e.town!=='한울마을'||e.n!==7)return e
  return {...e,lots:e.lots.map(([k,x,z,w,d])=>[k,x,k==='charging'&&x===-898&&z===20?10:z,w,d])}
 })
}
export const inParking=(x:number,z:number,margin=0)=>{
 for(const p of estateLots)if(!p.play&&Math.abs(x-p.x)<p.w/2+margin&&Math.abs(z-p.z)<p.d/2+margin)return true
 return false
}

export function estateBays(){
 const out:Bay[]=[]
 for(const [i,{x,z,cols}] of estateLots.entries()){
  if(estateLots[i].play)continue
  const rand=random(631+199*i)
  const empty=new Set<number>()
  while(empty.size<Math.min(2+(i%4),2*cols-8))empty.add(Math.floor(rand()*cols*2))
  for(let j=0;j<cols*2;j++){
   const south=j>=cols
   out.push({x:x+(j%cols+.5-cols/2)*pitch,z:z+(south?5.58:-5.58),yaw:south?Math.PI:0,
     model:empty.has(j)?-1:Math.floor(rand()*12),lot:-i-1})
  }
 }
 return out
}

// 주차장 폴리곤은 지도에서 이미 보행 금지다. 그 안에 겹쳐 있는 건물과 길만 따로 대조한다.
export const parkingPlan=synchronous(parkingPlanParts)
export function* parkingPlanParts(data:MapData,preferred?:Space){
 const avoid=new Space(),lots=data.features.filter(f=>f.layer==='parking'),lanes:Feature[]=[]
 const overlaps=({bounds:[l,t,r,b]}:Feature)=>lots.some(({bounds:[x,z,u,v]})=>l<u+24&&r>x-24&&t<v+24&&b>z-24)
 let index=0
 for(const f of data.features){
  if((index++&127)===0)yield
  if(!overlaps(f))continue
  if(['building','playground','lake','pitch','campus'].includes(f.layer))avoid.polygon(f.xy,.3,f.holes)
  if(['road','path','rail','water','wall'].includes(f.layer)&&!f.tunnel){
   const margin=f.width/2+(f.sidewalk?2.31:.32)
   segments(f.xy,f.closed,(a,b)=>avoid.segment(a,b,margin))
   if((f.kind==='alley'||f.kind==='service')&&!f.sidewalk)lanes.push(f)
  }
 }
 for(const t of data.trails)segments(t.xy,false,(a,b)=>avoid.segment(a,b,t.width/2+.2))
 const out:Bay[]=[]
 for(const lot of lots){
  yield
  const regular=yield* layout(lot,avoid,preferred)
  const along=laneBays(lot,lanes,avoid,preferred)
  const best=along.length>regular.length?along:regular
  const rand=random(lot.id),ratio=.63+.26*rand()
  for(const bay of best){
   const {x,z,yaw}=bay
   // 다른 주차장과 경계가 포개진 경우에도 빈 주차면까지 보호한다.
   const dx=Math.sin(yaw),dz=Math.cos(yaw)
   avoid.segment([x-1.5*dx,z-1.5*dz],[x+1.5*dx,z+1.5*dz],1.34)
   if(rand()<ratio){
    bay.model=Math.floor(rand()*12)
   }
   out.push(bay)
  }
  if(best.length&&!best.some(s=>s.model>=0))best[0].model=Math.floor(rand()*12)
 }
 return out
}

// 야당역·유비파크처럼 기존 진입로가 대지를 여러 조각으로 가르면 그 길을 향해 주차선을 긋는다.
function laneBays(lot:Feature,lanes:Feature[],avoid:Space,preferred?:Space){
 const [x,z,u,v]=lot.bounds
 const rows:Bay[][]=[]
 for(const f of lanes){
  const [l,t,r,b]=f.bounds
  if(l>u||r<x||t>v||b<z)continue
  segments(f.xy,false,(a,d)=>{
   const dx=d[0]-a[0],dz=d[1]-a[1],len=Math.hypot(dx,dz)
   if(len<2*pitch)return
   const c=dx/len,s=dz/len,n=Math.floor(len/pitch)
   const project=([p,q]:Pair):Pair=>[(p-a[0])*c+(q-a[1])*s,(q-a[1])*c-(p-a[0])*s]
   const points=lot.xy.map(project),holes=lot.holes?.map(h=>h.map(project))??[]
   for(const side of [-1,1]){
    const row:Bay[]=[],z0=side*(f.width/2+depth/2+1.02)
    for(let j=0;j<n;j++){
     const x0=len/2+pitch*(j+.5-n/2)
     if(!fits(points,holes,x0,z0))continue
     const p=a[0]+x0*c-z0*s,q=a[1]+x0*s+z0*c
     if([-1.77,0,1.77].some(k=>avoid.contains(p-k*s,q+k*c,1.42)||preferred?.contains(p-k*s,q+k*c,1.42)))continue
     row.push({x:p,z:q,yaw:Math.atan2(-s,c)+(side>0?Math.PI:0),model:-1,lot:lot.id})
    }
    if(row.length)rows.push(row)
   }
  })
 }
 const taken=new Space(),result:Bay[]=[]
 for(const row of rows.sort((a,b)=>b.length-a.length)){
  const free=row.filter(({x,z,yaw})=>![-1.7,0,1.7].some(t=>taken.contains(x+t*Math.sin(yaw),z+t*Math.cos(yaw),1.55)))
  for(const bay of free){
   const {x,z,yaw}=bay,dx=1.68*Math.sin(yaw),dz=1.68*Math.cos(yaw)
   taken.segment([x-dx,z-dz],[x+dx,z+dz],1.53)
   result.push(bay)
  }
 }
 return result
}

function* layout(lot:Feature,avoid:Space,preferred?:Space){
 const [x,z]=lot.xy[0]
 const axes:{angle:number;len:number}[]=[]
 segments(lot.xy,true,(a,b)=>axes.push({angle:Math.atan2(a[1]-b[1],b[0]-a[0]),len:Math.hypot(a[0]-b[0],a[1]-b[1])}))
 const angles:number[]=[]
 for(const {angle,len} of axes.sort((a,b)=>b.len-a.len)){
  if(angles.length>=4||len<2.2)break
  if(!angles.some(a=>Math.abs(Math.sin(2*(a-angle)))<.165))angles.push(angle,angle+Math.PI/2)
 }
 let best:Bay[]=[],score=0
 for(const angle of angles){
  const c=Math.cos(angle),s=Math.sin(angle)
  const project=([u,v]:Pair):Pair=>[(u-x)*c-(v-z)*s,(u-x)*s+(v-z)*c]
  const points=lot.xy.map(project),holes=lot.holes?.map(h=>h.map(project))??[]
  const xs=points.map(([u])=>u),zs=points.map(([,v])=>v)
  const l=Math.min(...xs),t=Math.min(...zs),w=Math.max(...xs)-l,d=Math.max(...zs)-t
  const n=Math.floor((w-.21)/pitch)
  if(n<1||d<depth+.02)continue
  // 두 열 사이에는 통로를 두고 긴 주차열은 중간에도 가로로 끊어 진출입할 수 있게 한다.
  const pair=2*depth+aisle+.26
  const pairs=Math.floor(d/pair)
  const rows=pairs*2+(d-pairs*pair>=depth+aisle+.14||!pairs?1:0)
  const spare=d-pairs*pair-(rows%2?(pairs?aisle:0)+depth:0)
  const fitted:Bay[]=[]
  let value=0
  for(let row=0;row<rows;row++){
   if((row&3)===0)yield
   const reverse=row%2===1||pairs>0&&row===pairs*2
   const v=t+spare/2+Math.floor(row/2)*pair+depth/2+(row%2?depth+aisle:row===pairs*2&&pairs?aisle:0)
   let last=-2
   for(let j=0;j<n;j++){
    if(n>=14&&(j===0||j===n-1||Math.abs(j-(n-1)/2)<=.99))continue
    const u=l+w/2+(j+.5-n/2)*pitch
    const a=x+c*u+s*v,b=z-s*u+c*v
    if(!fits(points,holes,u,v))continue
    let occupied=false
    for(const k of [-1.99,-1,0,1,1.99]){
     if(avoid.contains(a+k*s,b+k*c,1.49)||preferred?.contains(a+k*s,b+k*c,1.49)){
      occupied=true;break
     }
    }
    if(occupied)continue
    // 출차 방향이 바로 대지 밖이나 건물 벽인 열은 피한다. 좁은 노변 주차띠는 바깥 도로를 공유한다.
    const side=reverse?-1:1
    if(d>=pair&&(!inside(points,u,v+side*(depth/2+2))||avoid.contains(a+side*s*4.5,b+side*c*4.5,.53)))continue
    fitted.push({x:a,z:b,yaw:angle+(reverse?Math.PI:0),lot:lot.id,model:-1})
    value+=j===last+1?1.18:1;last=j
   }
  }
  if(value>score){score=value;best=fitted}
 }
 return best
}

// 오목한 부지의 모서리나 빈 중정이 주차면 한가운데를 지나는 경우도 제외한다.
function fits(points:Pair[],holes:Pair[][],u:number,v:number){
 const a=pitch/2,b=depth/2
 for(const du of [-a,a])for(const dv of [-b,b]){
  if(!inside(points,u+du,v+dv)||holes.some(h=>inside(h,u+du,v+dv)))return false
 }
 const cuts=([x,z]:Pair)=>Math.abs(x-u)<a&&Math.abs(z-v)<b
 return !points.some(cuts)&&!holes.some(h=>h.some(cuts))
}
