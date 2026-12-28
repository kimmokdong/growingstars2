import {segments,type Feature,type Pair} from './map.ts'

// 교차하는 다른 차도의 폭만큼 노면 표시를 잘라낸다. 단순히 선 위에 아스팔트를 덧칠하면
// 횡단보도와 정지선까지 지워지므로, 선 자체를 그릴 수 있는 구간만 반환한다.
export function markedPaths(road:Feature,roads:Feature[]){
 const parts:Pair[][]=[]
 const near=roads.filter(f=>f.id!==road.id&&f.layer==='road'&&!f.tunnel&&!!f.bridge===!!road.bridge&&
   f.bounds[2]+18>=road.bounds[0]&&f.bounds[0]-18<=road.bounds[2]&&
   f.bounds[3]+18>=road.bounds[1]&&f.bounds[1]-18<=road.bounds[3])
 segments(road.xy,road.closed,(a,b)=>{
   const u=b[0]-a[0],v=b[1]-a[1],len=Math.hypot(u,v)
   if(len<.001)return
   const cuts:[number,number][]=[]
   for(const f of near)segments(f.xy,f.closed,(c,d)=>{
     const x=d[0]-c[0],z=d[1]-c[1],distance=Math.hypot(x,z),det=u*z-v*x
     if(distance<.001||Math.abs(det)<.32*distance*len)return
     const dx=c[0]-a[0],dz=c[1]-a[1],t=(dx*z-dz*x)/det,r=(dx*v-dz*u)/det
     if(r*distance<-.35||r*distance>distance+.35)return
     const half=((f.width*.5+.5)*distance+road.width*.5*Math.abs(u*x+v*z)/len)/Math.abs(det)
     if(t+half>0&&t-half<1)cuts.push([t-half,t+half])
   })
   const at=(t:number):Pair=>t===0?a:t===1?b:[a[0]+t*u,a[1]+t*v]
   let prev=0
   function emit(end:number){
     if((end-prev)*len<.12)return
     const last=parts.at(-1),start=at(prev)
     if(last?.at(-1)===start)last.push(at(end))
     else parts.push([start,at(end)])
   }
   for(const [lo,hi] of cuts.sort((a,b)=>a[0]-b[0])){emit(lo);prev=Math.max(prev,hi)}
   emit(1)
 })
 return parts
}
