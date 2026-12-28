import {gameCrossings} from '../../town/crossings.ts'

// 시범판의 도로 중심선. X1~7은 운정초와 7·8단지 사이, X17~20은 와석순환로 사거리의 네 모퉁이다.
type Pair=[number,number]
type Point={x:number,z:number}
const ns:Pair[]=[[79.388,-273.537],[73.612,-187.575],[67.978,-96.473],[67.034,-21.077],[66.726,3.685]]
const ew:Pair[]=[[-27.794,-172.358],[6.27,-173.634],[9.047,-173.734],[43.975,-178.851],[73.612,-187.575],[228.059,-233.314]]
export const stripes=gameCrossings.filter(f=>[880314068,880314069,880314070,880314071].includes(f.road)&&f.id!=='X48')
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const lane=1.56
function center(main:boolean,t:number){
 const pts=main?ns:ew,index=main?1:0
 let i=1
 while(i<pts.length-1&&t>pts[i][index])i++
 const [x,z]=pts[i-1],[u,v]=pts[i],dx=u-x,dz=v-z,len=Math.hypot(dx,dz)
 const f=(t-pts[i-1][index])/(pts[i][index]-pts[i-1][index])
 return {x:x+dx*f,z:z+dz*f,dx:dx/len,dz:dz/len}
}
// 도로 검수 범위는 중심선에서 차도 폭까지만 열고, 철도·담장·건물 등은 별도로 검사한다.
export function trafficRoad(x:number,z:number){
 if(z>=-230&&z<3.5&&x>58&&x<86){
   const p=center(true,z)
   if(Math.abs(x-p.x)<3.75)return true
 }
 if(x>=10&&x<194&&z< -164&&z> -232){
   const p=center(false,x)
   if(Math.abs(z-p.z)*p.dx<6.12)return true
 }
 return false
}
export function stripeAt(x:number,z:number,extra=0){
 for(const q of stripes){
  const dx=q.b[0]-q.a[0],dz=q.b[1]-q.a[1],l=Math.hypot(dx,dz)
  const u=x-q.a[0],v=z-q.a[1],along=(u*dx+v*dz)/l
  if(along>=-extra&&along<=l+extra&&Math.abs(u*dz-v*dx)/l<=q.width*.5+extra)return q
 }
}
export type Clock={at:number,elapsed:number,hold:'clear'|'brake'|''}
export const roadTime=(c:Clock,now:number)=>c.elapsed+(c.hold?0:Math.max(0,now-c.at))
export const period=32000
export function light(time:number){
 const t=time%period
 const phase=t<10000?'main':t>=10800&&t<20800?'side':t>=21600&&t<30600?'walk':'stop'
 return {phase,walk:phase==='walk',flash:t>=27600&&t<30600,
  seconds:Math.ceil((phase==='walk'?30600-t:t<21600?21600-t:period+21600-t)/1000),
  amber:t>=8500&&t<10000||t>=19300&&t<20800}
}
// 각 값은 차 한 대의 정지 위치다. 앞 범퍼와 흰 띠 사이에 여유를 둔다.
// 남쪽 종점에서는 운정초 회차부를 돌아 반대편 차로에 이어진다.
const turns=[-263,-207.4,-154.3,-111.45,-91.4,-61.95,-37.4,-14.2]
const back=[-3.4,-26.7,-51.25,-80.65,-100.65,-143.6,-169.55,-217,-263]
const arc=lane*Math.PI,end=ns.at(-1)![1]
const north=turns.concat(back.map(z=>2*end+arc-z))
const lines=[north,[-19,23.5,55,88.6,132,170.4,220],[220,181.5,141,100.6,55,34.7,-19]]
function pose(line:number,d:number){
 if(!line&&d>end&&d<end+arc){
  const a=(d-end)/lane,c=Math.cos(a),s=Math.sin(a)
  return {x:66.726-lane*c,z:end+lane*s,dx:s,dz:c}
 }
 const rev=line===2||line===0&&d>end
 const {x,z,dx,dz}=center(!line,!line&&rev?2*end+arc-d:d)
 const dir=rev?-1:1,r=dir*(line?1.42:lane)
 return {x:x-dz*r,z:z+dx*r,dx:dx*dir,dz:dz*dir}
}
export type Car=ReturnType<typeof pose>&{model:number;speed:number;line:number;slot:number}
export function fleet(time:number):Car[]{
 const cars:Car[]=[],cycle=Math.floor(time/period)
 for(let line=0;line<lines.length;line++){
  const lane=lines[line],t=clamp((time%period-(line?10800:0))/10000)
  // 1.5초 동안 출발·감속. 앞 차가 다음 구간으로 넘어갈 때에도 차종과 방향을 유지한다.
  const k=.15,f=t<k?t*t/(2*k):t>1-k?1-k-(1-t)**2/(2*k):t-k/2
  for(let i=0;i<lane.length-1;i++){
   const delta=lane[i+1]-lane[i],d=lane[i]+delta*f/(1-k)
   const model=((i-cycle+line*3)%6+6)%6
   cars.push({...pose(line,d),speed:Math.abs(delta)*Math.min(t/k,(1-t)/k,1)/(10*(1-k)),model,line,slot:i})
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
