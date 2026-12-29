import raw from './estateStreets.json' with {type:'json'}
import {random,type Pair} from './map.ts'
import {Space} from './walk.ts'
import type {Bay} from './parkingPlan.ts'
import type {Estate} from './estateYards.ts'

export type Drive=[a:Pair,b:Pair,width:number]
export type Row={link:number;yaw:number;points:Pair[]}
type StreetPlan={id:number;entries:{road:number;name:string;from:Pair;to:Pair}[];links:Drive[];rows:Row[];loop:boolean;spurs:number;portals:{kind:string;begin:number}[]}
// 8단지 802·803동 사이의 주차장 지선만 제거한다. 남은 두 도로는 보행광장 서쪽에서 만난다.
function playgroundAccess(plan:StreetPlan):StreetPlan{
 const removed=new Set<number>()
 for(const [i,[a,b]] of plan.links.entries()){
   if(a[1]===-79&&b[1]===-79&&Math.min(a[0],b[0])>=318.68&&Math.max(a[0],b[0])<=355.32)removed.add(i)
 }
 if(!removed.size)return plan
 const index=(i:number)=>i-[...removed].filter(j=>j<i).length
 const join=(p:Pair):Pair=>p[0]===319.69&&p[1]===-79?[320.34,-79]:p
 const links=plan.links.filter((_,i)=>!removed.has(i)).map(([a,b,w]):Drive=>[join(a),join(b),w])
 return {...plan,links,spurs:index(plan.spurs),
   rows:plan.rows.filter(r=>!removed.has(r.link)).map(r=>({...r,link:index(r.link)})),
   portals:plan.portals.map(p=>({...p,begin:index(p.begin)}))}
}
export const streetPlans=(raw as StreetPlan[]).map(plan=>plan.links.some(([a])=>a[0]===337&&a[1]===-79)?playgroundAccess(plan):plan)
export const driveSpace=new Space(),stallSpace=new Space()
// 8단지 문주·경비실 및 지하 주차장 앞의 포장. 바닥과 식재 제외선이 같은 경계를 쓴다.
export const entryIslands=[[86.67,-101.426,19.77,5.264],[114.81,-102.358,9.703,7.804]] as const
export const estateSidewalk=1.62

// 시설 배치와 보행로 탐색이 끝난 다음, 실제 그려진 보도까지 식재 제외 영역을 넓힌다.
export function reserveEstatePaving(paving:Space,estates:Estate[]){
 for(const {lots} of estates)for(const [,x,z,w,d] of lots)paving.box(x,z,w*2,d*2)
 for(const {links} of streetPlans)for(const [p,q,w] of links)paving.segment(p,q,w/2+estateSidewalk)
}

export const extraBays:Bay[]=[]
const pitch=2.72

// 차도와 주차열이 같은 위치 자료를 공유한다. 가로수와 식재, 보도, 주차금지 구역도 여기서 판정한다.
for(const [i,plan] of streetPlans.entries()){
 const rng=random(plan.id+312),ratio=.69+.2*rng()
 for(const [p,q,w] of plan.links)driveSpace.segment(p,q,w/2+.13)
 for(const {yaw,points} of plan.rows){
  const vacant=Math.floor(rng()*points.length)
  for(const [k,[x,z]] of points.entries()){
   const a=1.4*Math.sin(yaw),b=1.4*Math.cos(yaw)
   stallSpace.segment([x-a,z-b],[x+a,z+b],pitch/2+.07)
   const model=k!==vacant&&(k===0||rng()<ratio)?Math.floor(rng()*12):-1
   extraBays.push({x,z,yaw,model,lot:-i-1})
  }
 }
}
export const inDrive=(x:number,z:number,h=0)=>driveSpace.contains(x,z,h)||stallSpace.contains(x,z,h)
