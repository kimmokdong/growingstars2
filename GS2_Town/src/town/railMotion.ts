import type {Feature,Pair} from './map.ts'

// 게임 속 짧은 편성. 실제 철도 시간표와 무관하다. 야당역의 정차 위치를 거리 0으로 삼는다.
export const trainLength=4, coachStep=11.25, railPeriod=60
const dwell=9, ramp=8.8, speed=14.4, platformZ=-542
const lines=[[402146061,402146070,402146071],[402156758,402146072,402146073]]
export const crossings=[[406.3,11],[-1010,5]] as const

export function trainTravel(t:number){
 const moving=Math.max(0,Math.abs(t)-dwell/2)
 return Math.sign(t)*speed*(moving<ramp?moving*moving/(2*ramp):moving-ramp/2)
}

// 야당과선교는 실제 상판 아래를 지난다. 지면상의 두 다른 교차부는 덮개 아래에서 내려간다.
export function railBed(z:number){
 let edge=Infinity
 for(const [center,half] of crossings)edge=Math.min(edge,Math.abs(z-center)-half)
 const k=Math.min(1,Math.max(0,(edge-6)/21))
 return -3.4*(1-k*k*(3-2*k))
}

interface StationPoint {x:number;z:number;s:number}
function interpolate(p:StationPoint[],k:'z'|'s',target:number){
 let a=0,b=p.length-1
 while(b-a>1){
  const m=(a+b)>>1
  if(p[m][k]<target)a=m
  else b=m
 }
 const u=p[a],v=p[b],m=Math.max(0,Math.min(1,(target-u[k])/(v[k]-u[k])))
 return {x:u.x+(v.x-u.x)*m,z:u.z+(v.z-u.z)*m,s:u.s+(v.s-u.s)*m}
}

export function railLines(features:Feature[]){
 const rails=new Map(features.filter(f=>f.layer==='rail').map(f=>[f.id,f.xy]))
 return lines.flatMap((parts,index)=>{
  if(!parts.every(id=>rails.has(id)))return []
  const coords:Pair[]=parts.flatMap((id,i)=>rails.get(id)!.slice(i?1:0))
  if(index)coords.reverse()
  const points:StationPoint[]=[]
  let meters=0
  for(const [x,z] of coords){
   const last=points.at(-1)
   if(last)meters+=Math.hypot(x-last.x,z-last.z)
   points.push({x,z,s:meters})
  }
  const zero=interpolate(points,'z',platformZ).s
  for(const p of points)p.s-=zero
  const at=(s:number)=>interpolate(points,'s',s)
  const byZ=(z:number)=>interpolate(points,'z',z)
  const dir=index?-1:1
  // 정차 중에도 앞뒤 대차의 접점을 따로 잡아 곡선에서 객차들이 꺾여 따라오도록 한다.
  function frame(s:number,half=3.76){
   const a=at(s-half),b=at(s+half)
   const x=(a.x+b.x)/2,z=(a.z+b.z)/2,lo=railBed(a.z),hi=railBed(b.z)
   return {x,z,y:(hi+lo)/2,yaw:Math.atan2(b.x-a.x,b.z-a.z),pitch:Math.atan2(lo-hi,2*half)}
  }
  function services(now:number,near:number,radius:number,draw:(center:number,rate:number)=>void){
   // 위치를 전 프레임에 누적하지 않아 같은 반의 탭들이 절전에서 돌아와도 바로 맞는다.
   const phase=(now%(railPeriod*1000))/1000+(index?33:30)
   const mid=near*dir/speed
   const padding=(radius+trainLength*coachStep/2)/speed+(dwell+ramp)/2
   const end=Math.floor((mid+padding-phase)/railPeriod)
   for(let n=Math.ceil((mid-padding-phase)/railPeriod);n<=end;n++){
    const second=phase+n*railPeriod,center=trainTravel(second)*dir
    const rate=Math.max(0,Math.min(1,(Math.abs(second)-dwell/2)/ramp))
    if(Math.abs(center-near)<=radius+trainLength*coachStep/2)draw(center,rate)
   }
  }
  return [{dir,byZ,at,frame,services}]
 })
}
export type RailLine=ReturnType<typeof railLines>[number]
