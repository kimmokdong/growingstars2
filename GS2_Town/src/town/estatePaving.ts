import {streetPlans,inDrive,stallSpace,extraBays,estateSidewalk} from './estateDrive'
import {estateLots,inParking} from './parkingPlan'
import {inside,segments,type Pair,type MapData} from './map'
import {offset} from './paint'
import type {Garden} from './foliage'
import {Space} from './walk'
import {synchronous} from './plantingSteps'

const ivory=0xfff9dc,gold=0xf3c552
const schemes=[0x347985,0xb45d42,0x387b69,0x435d92]
const dist=(a:Pair,b:Pair)=>Math.hypot(a[0]-b[0],a[1]-b[1])

// 차로는 주민과 차량이 함께 쓰는 단지 안길이다. 바깥 차도의 보행 제한과 신호는 바꾸지 않는다.
export const estatePaving=synchronous(estatePavingParts)
export function* estatePavingParts(g:Garden,data:MapData,walks:[Pair,Pair,number][],paving:Space,keep:Space){
 const a=g.art,marked=new Space(),islands=new Space()
 for(let j=0;j<data.features.length;j++){
  if((j&511)===0)yield
  const f=data.features[j]
  if(f.layer==='path'&&!f.restricted)segments(f.xy,f.closed,(p,q)=>walks.push([p,q,f.width]))
 }
 const stats=[]
 for(const [i,{entries,links,rows,id,loop}] of streetPlans.entries()){
  yield
  const lot=estateLots[i],theme=schemes[i%4]
  const parcel=data.features.find(f=>f.layer==='parcel'&&f.id===id)!
  const added=extraBays.filter(b=>b.lot===-1-i)
  const stat={id,entries:entries.length,roads:entries.map(e=>e.name),loop,meters:0,rows:rows.length,spaces:added.length,cars:added.filter(b=>b.model>=0).length,crossings:0}
  stats.push(stat)
  const clear=(x:number,z:number,h:number)=>inside(parcel.xy,x,z)&&!keep.contains(x,z,h)&&!paving.contains(x,z,h)&&!inDrive(x,z,h)&&!inParking(x,z,h)&&!a.walk.preferred.contains(x,z,h)&&a.walk.walkable(x,z,h)
  // 주차열은 1칸씩 회전시키지 않고 한 판으로 깔아 중앙 통로와 맞닿게 한다.
  for(const {points,yaw} of rows){
   yield
   const first=points[0],last=points.at(-1)!,cx=(first[0]+last[0])/2,cz=(first[1]+last[1])/2
   const width=points.length*2.72,road=a.brush(cx,cz,'road',64),p=a.brush(cx,cz,'bare',64)
   road.floor(cx,-.0207,cz,width+.18,5.86,0x79888a,yaw)
   const stripe=(u:number,v:number,w:number,d:number,y:number,color:number)=>{
    const [x,z]=offset(cx,cz,u,v,yaw)
    p.floor(x,y,z,w,d,color,yaw)
   }
   stripe(0,-2.77,width+.17,.24,-.014,0xe6d9bf)
   // 긴 열의 첫 구획은 색으로 구분한다.
   if(points.length>=6){
    const [x,z]=first
    road.floor(x,-.017,z,2.55,4.89,i%2?0x4a8f82:0x497f96,yaw)
    const [u,v]=offset(x,z,0,1.89,yaw)
    p.disk(u,-.014,v,.4,.4,ivory,12)
    p.disk(u,-.012,v,.26,.26,theme,12)
   }
   for(let k=0;k<points.length;k++){
    const [x,z]=points[k]
    const [u,v]=offset(x,z,0,-3.65,yaw)
    if(!clear(u,v,.68))continue
    a.brush(u,v,'grass',64).floor(u,-.037,v,2.76,1.52,0x639555,yaw)
    for(const s of [-.78,0,.78]){
     const [b,d]=offset(u,v,s,0,yaw)
     if(clear(b,d,.56))g.place('low',b,d,1.25,-.039,yaw,1.24)
    }
    if(k%3===1)g.place(i%3?'white':'lemon',u,v,1.26,.081,yaw)
   }
  }
  // 단지 전체 안길에서 4m 이상 떨어진 경로를 먼저 제외한다. 남은 경로의 교차 순서는 그대로다.
  let x0=Infinity,z0=Infinity,x1=-Infinity,z1=-Infinity
  for(const [p,q] of links){
   x0=Math.min(x0,p[0],q[0]);x1=Math.max(x1,p[0],q[0])
   z0=Math.min(z0,p[1],q[1]);z1=Math.max(z1,p[1],q[1])
  }
  const local=walks.filter(([u,v])=>Math.max(u[0],v[0])>=x0-4&&Math.min(u[0],v[0])<=x1+4&&
   Math.max(u[1],v[1])>=z0-4&&Math.min(u[1],v[1])<=z1+4)
  for(const [p,q,w] of links){
   yield
   const len=dist(p,q),yaw=Math.atan2(p[1]-q[1],q[0]-p[0]),at=(s:number,d=0)=>offset(...p,s,d,yaw)
   const entrance=entries.find(e=>dist(e.from,p)<.1)
   const color=w<5?0x859194:0x75868b
   stat.meters+=Math.round(len)
   // 긴 직선도 카메라에서 멀어진 쪽만 사라지도록 나누어 그린다.
   const parts=Math.ceil(len/31)
   for(let k=0;k<parts;k++){
    const start=at(k*len/parts),end=at((k+1)*len/parts)
    const [x,z]=at((k+.5)*len/parts)
    const road=a.brush(x,z,'road',68),trim=a.brush(x,z,'concrete',68),tile=a.brush(x,z,'brick',68)
    const edge=w/2
    tile.stripe(start,end,-.0318,w+2*estateSidewalk,i%3===1?0xe3caa8:0xdcd4bd,.14)
    trim.stripe(start,end,-.0274,w+.51,0xd8d1ba,.07)
    road.stripe(start,end,-.022,w,color,.12)
    for(const [u,v] of [start,end]){
     if(entrance&&dist([u,v],p)<.12)continue
     trim.disk(u,-.0274,v,edge+.25,edge+.25,0xd8d1ba,16)
     road.disk(u,-.022,v,edge,edge,color,16)
    }
   }
   if(len<5)continue
   const ink=a.brush(...at(len*.5),'bare',92)
   const mark=(s:number,d:number,width:number,depth:number,col:number,y=-.011)=>{
    const [u,v]=at(s,d)
    ink.floor(u,y,v,width,depth,col,yaw)
   }
   const zebra=(s:number,main=false)=>{
    const [x,z]=at(s)
    if(marked.contains(x,z,main?1:5.2)||inParking(x,z,1.5))return
    if(!main&&(stallSpace.contains(x,z,w/2+.42)||s<2.1||s>len-2.1))return
    marked.dot(x,z,4.4);stat.crossings++
    mark(s,0,main?3.84:2.86,w+.12,main?0xb56950:0x9f7964,-.0081)
    const n=Math.round(w/.74)
    for(let j=0;j<n;j++)mark(s,((j+.5)/n-.5)*w,main?2.86:2.04,.365,ivory,-.006)
    for(const sign of [-1,1])mark(s+sign*(main?2.49:1.83),-sign*w*.245,.19,w*.45,ivory,-.0065)
   }
   if(entrance&&len>9){
    zebra(3.1,true)
    // 진입부 횡단보도와 유도 화살표, 단지명 표석.
    for(const side of [-1,1]){
     const s=Math.min(8.6,len-1.8),t=side*w*.25
     mark(s,t,2.02,.15,ivory)
     const tri=(l:number,d:number):[number,number,number]=>{const [x,z]=at(l,d);return [x,-.01,z]}
     ink.tri(tri(s+side*1.46,t),tri(s+side*.41,t-.46),tri(s+side*.41,t+.46),ivory)
    }
    for(const side of [-1,1]){
     const [u,v]=at(Math.min(len-2.1,10.3),side*(w/2+1.98))
     if(!clear(u,v,.69))continue
     const sign=a.brush(u,v,'solid',52),dir=side>0?yaw-Math.PI/2:yaw+Math.PI/2
     sign.box(u,.78,v,2.15,1.61,.39,theme,dir)
     sign.box(u,1.59,v,2.22,.135,.43,ivory,dir)
     for(const face of [dir,dir+Math.PI]){
      const [x,z]=offset(u,v,0,.21,face)
      a.sign(lot.n+'단지',x,1.01,z,1.58,.48,face)
      a.sign('주민 전용',x,.49,z,1.64,.275,face,ivory)
     }
     a.walk.solid.segment(offset(u,v,-.9,0,dir),offset(u,v,.9,0,dir),.19)
     break
    }
   }
   // 보행로가 가로지르는 위치를 교차점으로 계산한다.
   const dx=(q[0]-p[0])/len,dz=(q[1]-p[1])/len
   const left=Math.min(p[0],q[0])-4,right=Math.max(p[0],q[0])+4,top=Math.min(p[1],q[1])-4,bottom=Math.max(p[1],q[1])+4
   for(const [u,v] of local){
    if(Math.max(u[0],v[0])<left||Math.min(u[0],v[0])>right||Math.max(u[1],v[1])<top||Math.min(u[1],v[1])>bottom)continue
    const b=(u[1]-p[1])*dx-(u[0]-p[0])*dz,c=(v[1]-p[1])*dx-(v[0]-p[0])*dz
    if(Math.abs(c-b)<dist(u,v)*.68||b*c>0||c===b)continue
    const s=((u[0]-p[0])*dx+(u[1]-p[1])*dz)*c/(c-b)-((v[0]-p[0])*dx+(v[1]-p[1])*dz)*b/(c-b)
    if(s>=3&&s<len-3)zebra(s)
   }
   if(w>=5.2)for(let s=3;s<len-2;s+=6.5){
    const [x,z]=at(s)
    if(!inParking(x,z,.7)&&!marked.contains(x,z,1.1))mark(s,0,2.61,.118,gold,-.016)
   }
   if(len>37){
    const mid=len*.57
    if(!marked.contains(...at(mid),4)&&!inParking(...at(mid),2)){
     for(let j=-3;j<=3;j++)mark(mid+j*.3,0,.291,w-.41,j%2?0xffc54d:ivory,-.009)
     marked.dot(...at(mid),2)
    }
   }
   // 주차열이 없는 보도 바깥에는 띄엄띄엄 가로수와 수관 아래 꽃을 둔다.
   for(const side of [-1,1])for(let s=6;s<len-3;s+=8.75){
    const [u,v]=at(s,side*(w/2+2.95))
    if(!clear(u,v,1.56)||islands.contains(u,v,3.6))continue
    islands.dot(u,v,2.12)
    a.brush(u,v,'grass',64).disk(u,-.038,v,2.62,1.36,i%2?0x7da45c:0x739952,14,yaw)
    if(g.place(i%3===1?'birch':i%4===0?'cherry':'oak',u,v,2.26+.38*Math.sin(s),-.045,s,1.16)){
     a.walk.solid.dot(u,v,.19)
    }
    for(const d of [-1.31,-.79,.74,1.19]){
     const [x,z]=offset(u,v,d,.26*side,yaw)
     g.place('low',x,z,1.03,-.039,s,.91)
     if(Math.abs(d)>1)g.place(i%2?'lemon':'pink',x,z,.93,.08,s)
    }
   }
  }
 }
 a.root.userData.streets=stats
}
