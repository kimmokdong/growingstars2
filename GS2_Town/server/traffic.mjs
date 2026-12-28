import {fleet,gap,touches,trafficRoad,roadTime,light,period,stripeAt,wakeReason} from '../src/field/shared/traffic.ts'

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
  this.clock={at:now,elapsed:21100,hold:''}
  this.crossing=new Map()
 }
 tick(room,now){
  const t=roadTime(this.clock,now),signal=light(t),world=room.field.world
  const road=[]
  for(const p of room.s.pupils){
   const q=p.position
   if(!p.online||p.activity||!['yard','town'].includes(p.zone)||!q||!trafficRoad(q.x,q.z)||!world.onRoad(q.x,q.z)){
    this.crossing.delete(p.id);continue
   }
   const stripe=stripeAt(q.x,q.z)
   if(!stripe)this.crossing.delete(p.id)
   else if(signal.walk)this.crossing.set(p.id,stripe.id)
   road.push({p,q,legal:!!stripe&&this.crossing.get(p.id)===stripe.id})
  }
  let hold='',dirty=false
  const cars=road.length?fleet(t):[]
  for(const {p,q,legal} of road){
   let wait=''
   // 초록불 끝에 진입한 사람까지 보호한다. 점멸 후 전방향 적색 구간에서만 연장한다.
   if(legal&&t%period>=31300)wait='clear'
   for(const car of cars){
    if(car.speed<.01)continue
    const g=gap(car,q)
    if(g.side>1.18||g.ahead< -2.4||g.ahead>3.1+car.speed*.94)continue
    if(touches(car,q)&&!legal&&!this.clock.hold){
     room.home(p,wakeReason)
     p.sit=true
     this.crossing.delete(p.id)
     dirty=true;wait='';break
    }
    if(g.ahead>2.65||legal)wait='brake'
   }
   // 창을 멈춰 놓아도 사거리 전체가 막히지 않도록 오래 정지한 사람만 가까운 인도로 옮긴다.
   if(wait&&this.clock.hold&&now-this.clock.at>=10000){
    const edge=world.curb(q)
    if(edge&&world.walkable(edge.x,edge.z,.25)&&!world.onRoad(edge.x,edge.z)){
     p.position={...q,...edge,move:false,warp:++p.warp}
     room.log(p,'통행을 위해 보도로 옮겼어요','area')
     dirty=true;wait=''
    }
   }
   if(wait)hold=wait
  }
  if(hold!==this.clock.hold)this.clock={at:now,elapsed:t,hold}
  if(dirty)room.changed(now)
  return dirty
 }
}
