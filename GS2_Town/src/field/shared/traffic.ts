import raw from './roads.json' with {type:'json'}
import type {Crossing} from '../../town/crossings.ts'
import {roadHeight} from './roadDeck.ts'

type Point={x:number,z:number}
export const stripes=raw.stripes as Crossing[],lanes=raw.lanes,heads=raw.heads
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const [west,east,top]=raw.bridge
export const deck=(x:number)=>roadHeight(x,west,east,top)
// 충돌은 원본 중심선, 차의 진행은 각 차선의 바깥쪽으로 이동시킨 경로를 사용한다.
const cell=(v:number)=>Math.floor(v/64)
const key=(x:number,z:number)=>x*1024+z
const edges=new Map<number,number[][]>(),routes=new Map<number,Set<number>>()
function index(x:number,z:number,u:number,v:number,w:number,put:(k:number)=>void){
 for(let a=cell(Math.min(x,u)-w);a<=cell(Math.max(x,u)+w);a++)
  for(let b=cell(Math.min(z,v)-w);b<=cell(Math.max(z,v)+w);b++)put(key(a,b))
}
for(const edge of raw.edges){
 const [x,z,u,v,w]=edge
 index(x,z,u,v,w+1,k=>{
  if(!edges.has(k))edges.set(k,[])
  edges.get(k)!.push(edge)
 })
}
for(const [id,l] of lanes.entries())for(let i=1;i<l.pts.length;i++){
 const [x,z]=l.pts[i-1],[u,v]=l.pts[i]
 index(x,z,u,v,6,k=>{
  if(!routes.has(k))routes.set(k,new Set())
  routes.get(k)!.add(id)
 })
}
function nearby(p:Point,r:number){
 const found=new Set<number>()
 index(p.x,p.z,p.x,p.z,r,k=>routes.get(k)?.forEach(id=>found.add(id)))
 return found
}
function distance(x:number,z:number,a:number,b:number,u:number,v:number){
 const dx=u-a,dz=v-b
 const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz))
 return (x-a-dx*t)**2+(z-b-dz*t)**2
}
export function trafficRoad(x:number,z:number){
 return !!edges.get(key(cell(x),cell(z)))?.some(([a,b,u,v,w,over])=>
  !(over&&deck(x)>0)&&distance(x,z,a,b,u,v)<(w+.55)**2)
}
export function onLane(id:number,p:Point,margin=1.28){
 const line=lanes[id]
 if(line.ids.includes(402146075)&&deck(p.x)>0)return false
 return line.pts.some(([u,v],i,q)=>i&&distance(p.x,p.z,q[i-1][0],q[i-1][1],u,v)<margin**2)
}
export const occupied=(p:Point)=>[...nearby(p,2)].filter(i=>onLane(i,p))
export function stripeAt(x:number,z:number,extra=0){
 for(const q of stripes){
  const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1],l=Math.hypot(dx,dz)
  const u=x-q.a[0],v=z-q.a[1],along=(u*dx+v*dz)/l
  if(along>=-extra&&along<=l+extra&&Math.abs(u*dz-v*dx)/l<=q.width*.5+extra)return q
 }
}
export type Brake={hold:'clear'|'brake'|'';step:number;from:number;end:number}
export type Clock={at:number;elapsed:number;lanes:Record<number,Brake>}
export const roadTime=(c:Clock,now:number)=>c.elapsed+Math.max(0,now-c.at)
export const period=32000
export const signals=raw.signals
const crossingNodes=new Map(stripes.map((q,i)=>[q.id,signals.stripes[i]]))
export const crossingSignal=(q:Crossing)=>crossingNodes.get(q.id)!
export function signalAt(x:number,z:number){
 const stripe=stripeAt(x,z,1.65)
 if(stripe)return crossingSignal(stripe)
 let best=0,min=Infinity
 for(const [i,[u,v]] of signals.nodes.entries()){
  const d=(u-x)**2+(v-z)**2
  if(d<min){min=d;best=i}
 }
 return best
}
export function light(time:number,signal=0){
 const t=((time-signals.nodes[signal][2])%period+period)%period
 const phase=t<10000?'main':t>=10800&&t<20800?'side':t>=21600&&t<30600?'walk':'stop'
 return {signal,t,phase,walk:phase==='walk',flash:t>=27600&&t<30600,
  seconds:Math.ceil((phase==='walk'?30600-t:t<21600?21600-t:period+21600-t)/1000),
  amber:t>=8500&&t<10000||t>=19300&&t<20800}
}
// 차선별로 정지선 한 칸씩 이동하되, 각 칸을 출발하는 시각은 그 앞 교차로에 맞춘다.
// 모든 차가 도착한 뒤에만 차종 순서를 한 칸 넘겨 시차가 큰 구간에서도 차가 중복되지 않는다.
const offsets=signals.slots.map(row=>row.map(id=>signals.nodes[id][2]))
const finish=offsets.map(row=>Math.max(...row)+10000)
const start=(id:number)=>lanes[id].main?0:10800
const skipped=(id:number,b:Brake)=>Math.floor((b.end-start(id))/period)-Math.floor(b.step/period)
export const synced=(time:number,id:number,b:Brake)=>!b.hold&&time>=b.end&&!skipped(id,b)
function motion(time:number,id:number,b?:Brake){
 let step=time-start(id)
 if(b){
  if(b.hold||time<b.from)return {step:b.step,rate:0}
  const delay=skipped(id,b)*period
  if(time<b.end){
   const rate=(b.end-start(id)-delay-b.step)/(b.end-b.from)
   return {step:b.step+(time-b.from)*rate,rate}
  }
  step-=delay
 }
 const cycle=Math.floor(step/period)
 if(step-cycle*period>=finish[id])return {step:(cycle+1)*period,rate:0}
 return {step,rate:1}
}
export function halt(time:number,id:number,hold:Brake['hold'],last?:Brake):Brake{
 return {hold,step:motion(time,id,last).step,from:time,end:0}
}
export function release(time:number,id:number,b:Brake):Brake{
 const phase=b.step-Math.floor(b.step/period)*period
 let green=Math.floor((time-start(id))/period)*period+start(id)
 // 제동한 차선에서 가장 먼저 끝나는 녹색까지 최대 1.25배속으로 복귀한다.
 // 시간이 모자라면 다음 주기의 같은 위치에서 이어 간다.
 let end=finish[id]
 for(const offset of offsets[id])if(offset+10000>phase)end=Math.min(end,offset+10000)
 if(green+end-time<(end-phase)/1.25)green+=period
 return {hold:'',step:b.step,from:Math.max(time,green+phase),end:green+end}
}
function pose(line:number,d:number){
 const {pts,ids}=lanes[line]
 let lo=0,hi=pts.length-1
 while(hi-lo>1){
  const i=(lo+hi)>>1
  if(pts[i][2]<d)lo=i
  else hi=i
 }
 const [x,z,a]=pts[lo],[u,v,b]=pts[hi],t=(d-a)/(b-a),l=Math.hypot(u-x,v-z)||1
 const px=x+t*(u-x),y=ids.includes(402146075)?deck(px):0
 return {x:px,z:z+t*(v-z),dx:(u-x)/l,dz:(v-z)/l,y}
}
export type Car=ReturnType<typeof pose>&{model:number;speed:number;braking:boolean;line:number;slot:number}
const all=lanes.map((_,i)=>i)
export function fleet(time:number,states:Clock['lanes']={},focus?:Point,range=25):Car[]{
 const cars:Car[]=[]
 for(const line of focus?nearby(focus,range):all){
  const {slots}=lanes[line],{step,rate}=motion(time,line,states[line])
  const cycle=Math.floor(step/period),ms=step-cycle*period,k=.15
  for(let i=0;i<slots.length-1;i++){
   const t=clamp((ms-offsets[line][i])/10000)
   const f=(t<k?t*t/(2*k):t>1-k?1-k-(1-t)**2/(2*k):t-k/2)/(1-k)
   const delta=slots[i+1]-slots[i],p=pose(line,slots[i]+delta*f)
   if(focus&&(Math.abs(p.x-focus.x)>range||Math.abs(p.z-focus.z)>range))continue
   const model=((i-cycle+line*3)%6+6)%6
   if(!(raw.dispatch[line] & (1<<model)))continue
   const braking=rate===0||t===0||t>=1-k
   cars.push({...p,speed:rate*delta*Math.min(t/k,(1-t)/k,1)/(10*(1-k)),braking,model,line,slot:i})
  }
 }
 return cars
}
export function gap(car:Car,p:Point){
 const x=p.x-car.x,z=p.z-car.z
 return {ahead:x*car.dx+z*car.dz,side:Math.abs(x*car.dz-z*car.dx)}
}
export function touches(car:Car,p:Point){
 const {ahead,side}=gap(car,p)
 return side<1.05&&Math.abs(ahead)<(car.model===0?1.92:car.model===1?2.22:2.34)
}
export const wakeReason='횡단 중 자동차와 닿아 교실에서 깨어났어요.'
