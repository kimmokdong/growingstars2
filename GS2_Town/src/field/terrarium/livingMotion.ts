import {Group,Vector3,MathUtils} from 'three'
import type {Resident} from './residents.ts'
export {motionRoll as roll} from '../shared/terrarium.ts'

export const {clamp,lerp,smoothstep}=MathUtils
export const ease=(dt:number,rate:number)=>1-Math.exp(-rate*dt)
export const turn=(a:number,b:number)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))
export function body(row:Resident,size:number,radius:number){
 const root=new Group()
 root.name=row.card.name
 root.userData.resident=row.id
 root.scale.setScalar(size)
 return {root,radius,size,seed:row.seed,at:row.at,card:row.card,
  spot:new Vector3(),ahead:new Vector3(),velocity:new Vector3(),offset:new Vector3(),steer:new Vector3(),
  padding:size*.32,mobility:1,onGround:false,
  heading:0,bank:0,pitch:0,started:false,neighbor:0,effort:0,status:''}
}
export type Body=ReturnType<typeof body>

// 움직인 뒤에도 몸통이 닿는 쌍만 따로 벌린다. 나무껍질, 수면 등의 제약은 한 차례마다 복원한다.
// 쉬는 개체보다 움직이는 개체가 더 양보한다. 같은 위치에서 출발한 개체들이 같은 지점에서 멈추지 않게 한다.
export function spaceApart<T extends Body>(all:T[],surface:(a:T)=>void){
 for(let pass=0;pass<5;pass++){
  let changed=false
  for(let i=0;i<all.length;i++){
   const a=all[i],p=a.root.position
   for(let j=i+1;j<all.length;j++){
    const b=all[j],q=b.root.position,range=a.padding+b.padding
    const d2=p.distanceToSquared(q)
    if(d2>=range*range)continue
    changed=true
    gap.subVectors(p,q)
    // 땅을 걷는 두 개체는 위아래로 떠서 피할 수 없다. 도약 높이를 뺀 나머지 간격만 옆으로 벌린다.
    let target=range
    if(a.onGround&&b.onGround){
     target=Math.sqrt(Math.max(0,range*range-gap.y*gap.y))
     gap.y=0
    }
    const d=gap.length()
    if(d<.00001)gap.set(a.seed>b.seed?1:-1,0,.31).normalize()
    else gap.multiplyScalar(1/d)
    const push=(target-d)/(a.mobility+b.mobility)
    p.addScaledVector(gap,push*a.mobility)
    q.addScaledVector(gap,-push*b.mobility)
   }
  }
  if(!changed)break
  for(const a of all)surface(a)
 }
}

const gap=new Vector3(),forecast=new Vector3()
// 먼저 배치하고 같은 시각의 이웃을 살핀다. 비킬 방향은 두 쪽에 반대로 적용한다.
export function avoid(a:Body,b:Body,clearance:number,lead:number,vertical:number){
 gap.subVectors(a.spot,b.spot)
 const d=gap.length()
 if(d>clearance+lead*5)return
 forecast.subVectors(a.velocity,b.velocity)
 const closing=Math.max(0,-gap.dot(forecast))
 const until=Math.min(lead,closing/Math.max(.001,forecast.lengthSq()))
 forecast.multiplyScalar(until).add(gap)
 const distance=forecast.length()
 if(distance>=clearance)return
 // 정면에서 만나도 서로 같은 쪽으로 피하지 않게 옆으로 휘는 성분을 준다.
 const side=a.seed<b.seed?1:-1
 if(distance<.001)forecast.set(.001*side,0,0)
 forecast.y*=vertical
 forecast.normalize()
 if(until>.01||closing>.04){
  const x=forecast.x
  forecast.x+=forecast.z*.73
  forecast.z-=x*.73
  forecast.normalize()
 }
 const force=(clearance-distance)*.46*(1-.45*until/Math.max(.01,lead))
 a.steer.addScaledVector(forecast,force)
 b.steer.addScaledVector(forecast,-force)
 a.neighbor=Math.max(a.neighbor,force/clearance)
 b.neighbor=Math.max(b.neighbor,force/clearance)
}

export function face(a:Body,yaw:number,dt:number,maxTurn:number){
 const angle=turn(a.heading,yaw)
 const rate=clamp(angle*7,-maxTurn,maxTurn)
 if(!a.started)a.heading=yaw
 else a.heading+=rate*dt
 return a.started?rate:0
}
