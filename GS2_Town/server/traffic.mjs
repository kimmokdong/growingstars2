import {fleet,gap,touches,occupied,halt,release,trafficRoad,roadTime,light,period,stripeAt,wakeReason} from '../src/field/shared/traffic.ts'

// 실내와 게임 활동은 원래의 빈도를 유지한다. 거리가 바뀌거나 멈추면 마지막 위치를 바로 보낸다.
export function sendMovement(history,id,from,to,now){
 if(!from||!['yard','town'].includes(to.zone)||!['yard','town'].includes(from.zone)){
  history.delete(id);return true
 }
 const d=(from.x-to.x)**2+(from.z-to.z)**2
 const interval=d<900?0:d<6400?250:d<22500?1000:Infinity
 const last=history.get(id)
 if(last&&last.interval===interval&&now-last.at<interval&&last.warp===to.warp&&
   (interval===Infinity||last.move===to.move&&last.tool===to.tool&&last.act===to.act?.at))return false
 history.set(id,{at:now,interval,warp:to.warp,move:to.move,tool:to.tool,act:to.act?.at})
 return true
}

// 서버만 비상 정지·재출발과 충돌을 결정한다. 일반 주행 중에는 차량 좌표를 방송하지 않는다.
export class SchoolTraffic{
 constructor(now){
  this.clock={at:now,elapsed:21100,lanes:{}}
  this.crossing=new Map()
  this.waiting=new Map()
 }
 tick(room,now){
  const t=roadTime(this.clock,now),signal=light(t),world=room.field.world
  const lanes=this.clock.lanes,holds=new Map()
  let dirty=false
  for(const p of room.s.pupils){
   const q=p.position
   if(!p.online||p.activity||!['yard','town'].includes(p.zone)||!q||!trafficRoad(q.x,q.z)||!world.onRoad(q.x,q.z)){
    this.crossing.delete(p.id);this.waiting.delete(p.id);continue
   }
   const stripe=stripeAt(q.x,q.z)
   if(!stripe)this.crossing.delete(p.id)
   else if(signal.walk)this.crossing.set(p.id,stripe.id)
   const legal=!!stripe&&this.crossing.get(p.id)===stripe.id
   const wait=new Map()
   for(const id of occupied(q)){
    if(legal&&(t%period>=31300||t%period<21600))wait.set(id,'clear')
    else if(lanes[id]?.hold==='brake')wait.set(id,'brake')
   }
   for(const car of fleet(t,lanes,q,24)){
    if(car.speed<.01||car.y>.01)continue
    const g=gap(car,q)
    if(g.side>1.18||g.ahead< -2.4||g.ahead>3.1+car.speed*.94)continue
    if(touches(car,q)&&!legal){
     room.home(p,wakeReason)
     p.sit=true
     this.crossing.delete(p.id)
     dirty=true;wait.clear();break
    }
    if(g.ahead>2.65||legal)wait.set(car.line,legal?'clear':'brake')
   }
   if(!wait.size){this.waiting.delete(p.id);continue}
   if(!this.waiting.has(p.id))this.waiting.set(p.id,now)
   // 길을 계속 막는 학생만 보도로 옮긴다. 다른 학생에게 정지 시간을 넘기지 않는다.
   if(now-this.waiting.get(p.id)>=10000){
    const edge=world.curb(q)
    if(edge&&world.walkable(edge.x,edge.z,.25)&&!world.onRoad(edge.x,edge.z)){
     p.position={...q,...edge,move:false,warp:++p.warp}
     room.log(p,'통행을 위해 보도로 옮겼어요','area')
     dirty=true;this.waiting.delete(p.id);this.crossing.delete(p.id);continue
    }
   }
   for(const [id,why] of wait)if(holds.get(id)!=='brake')holds.set(id,why)
  }
  let next
  for(const [id,b] of Object.entries(lanes)){
   if(b.hold&&!holds.has(+id))(next??={...lanes})[id]=release(t,+id,b)
   else if(!b.hold&&t>=b.end&&Math.floor(b.end/period)===Math.floor(b.step))delete (next??={...lanes})[id]
  }
  for(const [id,why] of holds)if(lanes[id]?.hold!==why)(next??={...lanes})[id]=halt(t,id,why,lanes[id])
  if(next)this.clock={...this.clock,lanes:next}
  if(dirty)room.changed(now)
  return dirty
 }
}
