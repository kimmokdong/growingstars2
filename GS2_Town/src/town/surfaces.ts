import {detailPilot,segments,squaredToSegment,type MapData,type Pair,type Feature,type Polyline} from './map.ts'
import type {Paint} from './paint.ts'

type Band={line:Polyline; a:Pair;b:Pair; radius:number; road?:Feature}
const length=(a:Pair,b:Pair)=>Math.hypot(b[0]-a[0],b[1]-a[1])
const lerp=(a:Pair,b:Pair,t:number):Pair=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
const adjacent=(a:Pair,b:Pair)=>length(a,b)<.15
const divided=(f:Feature)=>f.name==='경의로'&&f.width===12.4&&f.bounds[3]<=123
const ramp=(f:Feature)=>f.name==='한빛지하도로'

// 중심선 교차만으로는 완만한 합류·분기와 겹친 평행 차도를 찾지 못한다.
// 실제 도색 위치를 주변 포장 폭에 대조하고 경계만 이분 탐색한다. 지도를 만들 때 한 번 실행한다.
export function exposed(a:Pair,b:Pair,hidden:(x:number,z:number)=>boolean,emit:(p:Pair,q:Pair)=>void){
 const len=length(a,b),n=Math.ceil(len/.38)
 if(!n)return
 const hit=(t:number)=>hidden(a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]))
 let start=0,covered=hit(0)
 for(let i=1;i<=n;i++){
   const next=hit(i/n)
   if(next===covered)continue
   let lo=(i-1)/n,hi=i/n
   for(let j=0;j<6;j++){
     const t=(hi+lo)/2
     if(hit(t)===covered)lo=t
     else hi=t
   }
   if(!covered&&(lo-start)*len>.08)emit(lerp(a,b,start),lerp(a,b,lo))
   start=hi;covered=next
 }
 if(!covered&&(1-start)*len>.08)emit(lerp(a,b,start),b)
}

export class Surfaces{
 private grid=new Map<number,Band[]>()
 private cells(a:Pair,b:Pair,pad:number,visit:(key:number)=>void){
   for(let x=Math.floor((Math.min(a[0],b[0])-pad)/24);x<=Math.floor((Math.max(a[0],b[0])+pad)/24);x++)
   for(let z=Math.floor((Math.min(a[1],b[1])-pad)/24);z<=Math.floor((Math.max(a[1],b[1])+pad)/24);z++)visit(x+4096*z)
 }
 private roads:Feature[]
 constructor(data:MapData){
   this.roads=data.features.filter(f=>f.layer==='road'&&!f.tunnel)
   const add=(line:Polyline,road?:Feature)=>segments(line.xy,!!road?.closed,(a,b)=>{
     if(length(a,b)<.02)return
     const band={a,b,line,radius:line.width/2,road}
     this.cells(a,b,band.radius,key=>{
       if(!this.grid.has(key))this.grid.set(key,[])
       this.grid.get(key)!.push(band)
     })
   })
   this.roads.forEach(f=>add(f,f))
   for(const f of data.features)if(f.layer==='path'&&!f.bridge)add(f)
   for(const t of data.trails)add(t)
 }
 private nearby(a:Pair,b:Pair,f:Polyline,road?:Feature){
   const l=Math.min(a[0],b[0])-1,r=Math.max(a[0],b[0])+1,t=Math.min(a[1],b[1])-1,d=Math.max(a[1],b[1])+1
   const hits=new Set<Band>()
   this.cells(a,b,1,key=>{for(const band of this.grid.get(key)??[])hits.add(band)})
   return [...hits].filter(s=>{
     if(s.line===f||road&&(s.road?.id===road.id||!s.road||!!s.road.bridge!==!!road.bridge))return false
     if(Math.min(s.a[0],s.b[0])-s.radius>r||Math.max(s.a[0],s.b[0])+s.radius<l||
        Math.min(s.a[1],s.b[1])-s.radius>d||Math.max(s.a[1],s.b[1])+s.radius<t)return false
     // 직진하는 같은 도로의 조각은 서로의 끝을 자르지 않는다.
     if(road&&s.road?.name===road.name){
       const dot=(s.a[0]-s.b[0])*(a[0]-b[0])+(s.a[1]-s.b[1])*(a[1]-b[1])
       const straight=.95*length(a,b)*length(s.a,s.b)
       const head=road.xy[0],tail=road.xy.at(-1)!
       if(dot>straight&&(adjacent(head,s.b)||adjacent(tail,s.a)))return false
       if(dot< -straight&&(adjacent(head,s.a)||adjacent(tail,s.b)))return false
     }
     return true
   })
 }
 // 경의로의 상·하행과 지하차도 진입부는 같은 방향 안에서 흰 점선으로만 분리한다.
 // 양방향 안쪽 가장자리의 중간을 따라 중앙선을 한 번 그린다.
 private section(z:number){
   let left=-Infinity,right=Infinity,branched=false
   for(const f of this.roads){
     if(!(divided(f)||ramp(f))||z<f.bounds[1]||z>f.bounds[3])continue
     segments(f.xy,false,(a,b)=>{
       if((z-a[1])*(z-b[1])>0||a[1]===b[1])return
       const x=a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1])
       if(b[1]>a[1])left=Math.max(left,x)
       else right=Math.min(right,x)
       if(ramp(f))branched=true
     })
   }
   return {left,right,branched}
 }
 // 폭이 달라지는 직진 연결부는 넓은 쪽의 흰 선을 안쪽으로 모아 차로를 줄인다.
 // 차체가 통과하는 길과 보행 충돌은 원래 지도 그대로 둔다.
 private taper(f:Feature,p:Pair,q:Pair){
   if(f.closed||divided(f))return 0
   let result=0,match=.82
   for(const other of this.roads){
     if(other.id===f.id||!!other.bridge!==!!f.bridge||other.xy.length<2)continue
     const end=adjacent(p,other.xy[0])?other.xy[1]:adjacent(p,other.xy.at(-1)!)?other.xy.at(-2):undefined
     if(!end)continue
     const cos=((q[0]-p[0])*(p[0]-end[0])+(q[1]-p[1])*(p[1]-end[1]))/(length(p,q)*length(p,end))
     if(cos>.9&&other.width>=f.width)return 0
     if(cos>match){match=cos;result=(f.width-other.width)*.5}
   }
   return result
 }
 paint(p:Paint,f:Feature){
   const high=f.kind==='trunk'||f.kind==='trunk_link',one=divided(f),half=f.width/2
   if(f.kind==='service')return
   const ink=0xfff7de
   let run=0
   const xy=f.xy
   if(xy.length<2)return
   const startTaper=this.taper(f,xy[0],xy[1]),endTaper=this.taper(f,xy.at(-1)!,xy.at(-2)!)
   const total=xy.slice(1).reduce((sum,q,i)=>sum+length(xy[i],q),0)
   const narrowing=(s:number)=>Math.max(0,startTaper-s/6,endTaper-(total-s)/6)
   // 연결점의 접선을 공유해 굽은 길에서도 두 선의 끝점과 점선 주기가 맞는다.
   const normals=xy.map((a,i)=>{
     const unit=(p:Pair,q:Pair)=>{const d=length(p,q)||1;return [(p[1]-q[1])/d,(q[0]-p[0])/d]}
     const l=i?unit(xy[i-1],a):unit(a,xy[1]),r=i+1<xy.length?unit(a,xy[i+1]):l
     const k=Math.max(.82,1+l[0]*r[0]+l[1]*r[1])
     return [(l[0]+r[0])/k,(l[1]+r[1])/k]
   })
   segments(xy,f.closed,(a,b,i)=>{
     const j=(i+1)%xy.length,len=length(a,b)
     if(len<.02)return
     const side=(k:number,n:number):Pair=>[xy[k][0]+normals[k][0]*n,xy[k][1]+normals[k][1]*n]
     const line=(off:number,width:number,col:number,kind:'edge'|'stripe'|'dash')=>{
       const start=side(i,off),end=side(j,off)
       const near=this.nearby(start,end,f,f)
       const hidden=(x:number,z:number)=>{
         for(const s of near){
           const dot=Math.abs((s.a[0]-s.b[0])*(a[0]-b[0])+(s.a[1]-s.b[1])*(a[1]-b[1]))/(len*length(s.a,s.b))
           if(kind!=='edge'&&dot>.9){
             if(one&&ramp(s.road!))continue
             if(s.road!.width<f.width||s.road!.width===f.width&&s.road!.id>f.id)continue
           }
           if(squaredToSegment(x,z,...s.a,...s.b)<(s.radius+(kind==='edge'?.06:.52))**2)return true
         }
         return false
       }
       const part=(u:Pair,v:Pair)=>exposed(u,v,hidden,(q,r)=>{
         p.stripe(q,r,kind==='edge'?-.024:-.021,width,col,.009)
         if(kind!=='edge'||width<.15||!f.sidewalk)return
         const d=length(q,r),yaw=Math.atan2(q[1]-r[1],r[0]-q[0])
         for(let m=8;m<d-2;m+=24){
           const [x,z]=lerp(q,r,m/d)
           // 학교 앞은 횡단보도 양쪽의 별도 빗물받이와 겹치지 않는다.
           if(detailPilot&&f.id===880314068&&z> -91&&z< -4)continue
           p.floor(x,-.022,z,.9,.39,0xb8b9ae,yaw)
           p.floor(x,-.021,z,.78,.31,0x4a5a61,yaw)
           for(let k=-3;k<=3;k++)p.floor(x+k*.1*Math.cos(yaw),-.02,z-k*.1*Math.sin(yaw),.038,.315,0x89918b,yaw)
         }
       })
       if(kind==='dash'){
         for(let t=1.6-run%7.2;t<len;t+=7.2)if(t+2.9>0&&narrowing(run+t+1.45)<.64)part(lerp(start,end,Math.max(0,t/len)),lerp(start,end,Math.min(1,(t+2.9)/len)))
       }else if(kind==='edge'&&width<.15&&(narrowing(run)||narrowing(run+len))){
         const knots=[0,startTaper*6-run,total-endTaper*6-run,len].filter(t=>t>=0&&t<=len).sort((a,b)=>a-b)
         const at=(t:number)=>{
           const n=off-Math.sign(off)*narrowing(run+t)
           return lerp(side(i,n),side(j,n),t/len)
         }
         for(let k=1;k<knots.length;k++)part(at(knots[k-1]),at(knots[k]))
       }else part(start,end)
     }
     if(!ramp(f)){
       for(const sign of [-1,1]){
         if(one&&sign===-1)continue
         line(sign*(half-.092),.163,0x616e72,'edge')
         line(sign*(half-.33),.119,ink,'edge')
       }
       if(one){
         // 오른쪽 통행 기준, 진행방향 좌측이 중앙. 지하차도와 갈라지는 폭만큼 차로를 더 그린다.
         const n=Math.max(1,Math.ceil(len/5))
         const near=this.nearby(side(i,-half),side(j,half),f,f).filter(g=>!divided(g.road!)&&!ramp(g.road!))
         const s=b[1]>a[1]?1:-1
         const mid=(at:Pair)=>{
           const {left,right,branched}=this.section(at[1]),center=(left+right)*.5
           const limit=s>0?left+half-.32:right-half+.32
           const edge=s>0?Math.min(limit,center-.14):Math.max(limit,center+.14)
           return {x:edge,fork:branched}
         }
         for(let k=0;k<n;k++){
           const u=lerp(a,b,k/n),v=lerp(a,b,(k+1)/n)
           if(Math.abs(u[1]-v[1])<.001)continue
           const {x,fork}=mid(u),{x:y, fork:nextFork}=mid(v)
           const clip=(x:number,z:number)=>near.some(g=>squaredToSegment(x,z,...g.a,...g.b)<(g.radius+.7)**2)
           // 지하차도가 지면을 떠나는 지점에서는 터널 위로 선을 끌어오지 않는다.
           if(Math.abs(x-y)<Math.abs(v[0]-u[0])+2.5&&fork===nextFork)
             exposed([x,u[1]],[y,v[1]],clip,(c,d)=>p.stripe(c,d,-.02,.135,0xffcf5a,.005))
           const dx=(v[0]-u[0])/(v[1]-u[1]),scale=Math.hypot(1,dx)
           for(let m=-1;m<=(fork?3:1);m++){
             const offset=s*m*3.1*scale
             if(Math.min(Math.abs(x-u[0]),Math.abs(y-v[0]))-m*3.1*scale<2.34)continue
             for(let t=1.5-(run+len*k/n)%7.2;t<len/n;t+=7.2){
               if(t+2.85<=0)continue
               const c=lerp(u,v,Math.max(0,t*n/len)),d=lerp(u,v,Math.min(1,(t+2.85)*n/len))
               exposed([c[0]+offset,c[1]],[d[0]+offset,d[1]],clip,(e,g)=>p.stripe(e,g,-.021,.124,ink,.005))
             }
           }
         }
       }else{
         if(!high&&half>2.75&&f.kind!=='construction')line(0,.14,0xf9c759,'stripe')
         if(high)line(0,.124,ink,'dash')
         else if(half>=5)for(const sign of [-1,1])line(sign*half*.5,.12,ink,'dash')
       }
     }
     run+=len
   })
 }
 edging(p:Paint,line:Polyline,y:number,earth:boolean){
   segments(line.xy,false,(a,b,i)=>{
     const d=length(a,b)
     if(d<.03)return
     for(const s of [-1,1]){
       const nx=s*(a[1]-b[1])/d,nz=s*(b[0]-a[0])/d
       const at=(a:Pair,r:number):Pair=>[a[0]+nx*r,a[1]+nz*r]
       const end=(p:Pair,q?:Pair):Pair=>{
         const r=line.width/2-.1
         if(!q)return at(p,r)
         const l=length(p,q)||1,k=p===a?1:-1
         const ux=k*s*(q[1]-p[1])/l,uz=k*s*(p[0]-q[0])/l
         const t=r/Math.max(.71,1+nx*ux+nz*uz)
         return [p[0]+(nx+ux)*t,p[1]+(nz+uz)*t]
       }
       const u=end(a,line.xy[i-1]),v=end(b,line.xy[i+2]),near=this.nearby(u,v,line)
       exposed(u,v,(x,z)=>near.some(g=>squaredToSegment(x,z,...g.a,...g.b)<(g.radius+.14)**2),(c,e)=>{
         p.stripe(c,e,y,.15,earth?0xd3bb99:0xc79873)
         p.stripe(at(c,-.098),at(e,-.098),y,.044,0xffebc7)
       })
     }
   })
 }
}
