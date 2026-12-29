import {landmarks,lakeStops,random,TAU,type MapData,type Point} from './map.ts'
import {Space,type Walking} from './walk.ts'
import {safeWalk} from './cityWalks.ts'
import {inDrive} from './estateDrive.ts'
import {inParking} from './parkingPlan.ts'
import {inPlaySite} from './playSites.ts'
import type {TownArt} from './art.ts'

// 운동장 옆 황토 바닥, 보도가 넓어지는 곳과 공원 입구. 한 곳에 두세 마리만 머문다.
const sites=[
  [31.8,1.9,2],[45,5.4,3],[64.9,36.4,2],[-46,11.5,2],
  [389,-1110,3],[800,-1296,2],[386,-1143,2],[-507,-512,3],
  [-559,35,2],[-109,-661,3],[576,-97,2],[-175,-855,2],
  [39,-104,3],[79,-68,2],[-786,-230,2],[574,-511,3]
]
type Action='feed'|'walk'|'startle'|'fly'|'land'
type Bird=Point&{
  action:Action;age:number;duration:number;seed:number;size:number;yaw:number
  from:Point;to:Point;curve:number;apex:number;reach:number;cool:number;rng:()=>number
}
export type Flock=Point&{birds:Bird[];safe:(a:Point,b:Point)=>boolean}
const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.z-b.z)
const step=(p:Point,a:number,d:number)=>({x:p.x+d*Math.sin(a),z:p.z+d*Math.cos(a)})
const ease=(v:number)=>v*v*(3-2*v)
const limit=(v:number)=>Math.max(0,Math.min(1,v))

export function gatheringPlaces(data:MapData,walk:Walking,roofs:TownArt['shelters']){
  const clear=new Space()
  for(const {x,z,rx,rz} of roofs){
    if(sites.some(([u,v])=>Math.abs(u-x)<rx+10&&Math.abs(v-z)<rz+10))clear.box(x,z,rx*2,rz*2)
  }
  for(const p of data.pads)clear.polygon(p.xy,.25)
  for(const m of [...landmarks,...lakeStops])if(m.id.startsWith('bus')||m.id.startsWith('arena')||['quest','battle','life'].includes(m.id))
    clear.dot(m.x,m.z,m.radius)
  // 보행 안전 검사에 날개의 폭과 곡선 비행의 여유를 더한다. 충돌망에 새를 등록하지 않는다.
  function free(x:number,z:number){
    return !clear.contains(x,z,.65)&&!inDrive(x,z,.72)&&!inParking(x,z,.72)&&!inPlaySite(x,z,.72)
  }
  function safe(a:Point,b:Point){
    if(!free(b.x,b.z)||!safeWalk(walk,a,b))return false
    const n=Math.ceil(distance(a,b)/.32)
    for(let i=0;i<n;i++){
      const x=a.x+(b.x-a.x)*i/n,z=a.z+(b.z-a.z)*i/n
      if(!free(x,z)||!walk.walkable(x,z,.74))return false
    }
    return true
  }
  const groups:Flock[]=[]
  for(const [id,[x,z,count]] of sites.entries()){
    const birds:Bird[]=[],home={x,z}
    for(let i=0;i<count;i++){
      const rng=random(41779+id*32771+i*9383)
      for(let j=0;j<22;j++){
        const p=step(home,j*2.4+rng()*TAU,.19+.09*j+rng()*(i?1.17:.4))
        if(birds.some(b=>distance(b,p)<.8)||!safe(p,{x:p.x+.12,z:p.z}))continue
        const size=.89+rng()*.23
        birds.push({...p,from:p,to:p,action:'feed',age:0,duration:.83+rng()*2.7,
          seed:rng()*TAU,size,yaw:rng()*TAU,curve:0,apex:0,reach:1.9+rng()*.48,cool:0,rng})
        break
      }
    }
    if(birds.length)groups.push({...home,birds,safe})
  }
  return groups
}

function begin(b:Bird,action:Action,duration:number){
  b.action=action;b.duration=duration;b.age=0
}

function move(f:Flock,b:Bird,person?:Point){
  const rng=b.rng,side=rng()>.5?1:-1
  const away=person?Math.atan2(b.x-person.x,b.z-person.z):Math.atan2(f.x-b.x,f.z-b.z)
  const start=distance(f,b)>2.2?away:b.yaw
  for(let j=0;j<(person?16:6);j++){
    const angle=person?away+side*(j%2?-1:1)*(.31+rng()*.32+Math.floor(j/2)*.185):start+(rng()-.5)*3.75
    const d=person?(j<8?3.92:2.17)+1.59*rng():.57+rng()*.93
    const at=step(b,angle,d)
    if(distance(at,f)>(person?8.8:Math.max(2.64,distance(f,b)-.12)))continue
    if(person&&distance(at,person)<3.04||f.birds.some(q=>q!==b&&(distance(q.to,at)<.99||distance(q,at)<.68)))continue
    if(!f.safe(b,at))continue
    b.from={x:b.x,z:b.z};b.to=at
    if(person){
      b.curve=side*(.09+rng()*.105)
      b.apex=.68+d*.104+rng()*.26
      begin(b,'startle',.067+rng()*.11)
    }else begin(b,'walk',d/(.48+rng()*.31))
    return true
  }
  return false
}

export function advanceFlock(f:Flock,dt:number,person?:Point){
  for(const b of f.birds){
    b.age+=dt;b.cool-=dt
    if((b.action==='feed'||b.action==='walk')&&person&&b.cool<=0&&distance(b,person)<b.reach){
      if(!move(f,b,person))b.cool=.48
    }
    const u=limit(b.age/b.duration)
    if(b.action==='feed'||b.action==='land'){
      if(u===1&&!move(f,b))begin(b,'feed',.87+b.rng()*2.12)
      continue
    }
    const dx=b.to.x-b.from.x,dz=b.to.z-b.from.z,d=Math.hypot(dx,dz)
    const fly=b.action==='fly'
    const yaw=Math.atan2(dx,dz)+(fly?Math.atan(4*b.curve*(1-2*u)/d):0)
    const turn=yaw-b.yaw
    b.yaw+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-dt*(b.action==='walk'?11:25)))
    if(b.action==='startle'){
      if(u===1)begin(b,'fly',.49+d*.146)
      continue
    }
    const s=fly?.39*u+.61*ease(u):ease(u),bend=fly?4*s*(1-s)*b.curve/d:0
    b.x=b.from.x+dx*s+dz*bend;b.z=b.from.z+dz*s-dx*bend
    if(u===1){
      if(fly){begin(b,'land',.56+b.rng()*.46);b.cool=.61}
      else begin(b,'feed',1.41+b.rng()*3.42)
    }
  }
}

// 발을 구르고 이륙한 뒤 날개 끝이 어깨보다 한 박자 늦게 접힌다.
// 머리는 쪼는 순간에만 깊이 숙이고 걸을 때는 발과 반대로 앞으로 내민다.
export function pigeonPose(b:Bird){
  const u=limit(b.age/b.duration),fly=b.action==='fly',walk=b.action==='walk'
  const start=b.action==='startle',land=b.action==='land',v=b.age+b.seed
  const open=fly?ease(limit(u*7))*ease(limit((1-u)*5.8)):0
  const phase=(b.age*(5.65+.52*Math.sin(b.seed))+.063*Math.sin(u*TAU))*TAU
  const dip=b.action==='feed'?Math.pow(Math.max(0,Math.sin(v*9.3)),5)*ease(limit(5*u))*ease(limit(5*(1-u))):0
  const stride=walk?Math.sin(b.age*19)*Math.sin(u*Math.PI):0
  return {
    lift:fly?4*u*(1-u)*b.apex:0,
    open,beat:open*(.16+.89*Math.cos(phase)),wrist:open*(.4*Math.sin(phase)-.12),
    tilt:fly?(u-.5)*.48*open:dip*.39+Math.abs(stride)*.055,
    bank:fly?open*b.curve*1.36:stride*.042,
    squat:start||land?.033*Math.sin(Math.PI*limit(u*(land?3:1))):0,
    dip,stride,look:b.action==='feed'?Math.sin(v*2.41)*.53*(1-dip):0
  }
}
