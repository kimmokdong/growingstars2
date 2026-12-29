import {insidePoly} from '../../src/field/shared/ground.ts'
import {minutes,tracked} from '../../src/field/shared/outings.ts'
import {along,baseDamage,contains,distance,heading,plan,point,position,reach,restTime,rocketLength,strikes,timing,travel,turn} from '../../src/field/shared/foes.ts'

const empty=()=>({drops:{star:0,clip:0},wins:{paper:0,clip:0}})
const fail=reason=>({ok:false,reason})
const active=p=>p.online&&!p.simulation&&p.zone==='town'&&!p.activity&&p.position
const busy=e=>['signal','rush','breath','shock'].includes(e.phase)
const recent=(list,now)=>list.filter(v=>now-v.at<2500)
const life=kind=>kind==='clip'?620:150

export function create(ctx){
 const {world,room}=ctx
 const people=new Map()
 let enemies=[],spots=[],revision=-1,hits=[],sequence=0,arena
 const battle=()=>ctx.layout().battle
 const inside=p=>insidePoly(p,battle().xy)
 const open=p=>inside(p)&&world.walkable(p.x,p.z,.42)
 const free=(e,p)=>open(p)&&enemies.every(other=>other===e||!other.hp||distance(p,other)>=1.1)
 const near=(e,players)=>players.some(p=>distance(e,p.position)<45)
 const player=p=>{
  p.field.foes??=empty()
  if(!people.has(p))people.set(p,{contacts:[],rewards:[],boost:0,safe:0,hp:100,last:0,wait:{},hurt:0})
  return people.get(p)
 }

 function phase(e,name,at){
  e.phase=name
  e.at=at
  if(name!=='signal'&&name!=='rush'&&name!=='shock')e.plan=undefined
  if(name==='patrol'||name==='puzzle'||name==='defeated'){
   e.target=undefined
   e.chain=0
  }
 }
 function spawn(e,now,p){
  Object.assign(e,p,{hp:life(e.kind),max:life(e.kind),spawn:now,ready:undefined,last:now,home:p,angle:e.idx*1.7})
  e.rev++
  e.participants.clear()
  phase(e,'patrol',now)
 }
 function layout(now){
  revision=world.revision
  arena=battle()
  const {xy,safe}=arena
  const xs=xy.map(p=>p[0]),zs=xy.map(p=>p[1])
  const left=Math.min(...xs),right=Math.max(...xs),top=Math.min(...zs),bottom=Math.max(...zs)
  const center={x:safe[0],z:(top+bottom)/2}
  const homes=(arena.id==='saeam-woods'?[0,-10,10,-16]:[0,-9,9,-20]).map(dx=>({x:center.x+dx,z:center.z}))
  spots=[]
  for(let z=top+.5;z<bottom;z+=1)for(let x=left+.5;x<right;x+=1){
   const p={x,z}
   if(open(p))spots.push(p)
  }
  for(const e of enemies){
   if(room.closedDistrict(e)){
    e.participants.clear()
    e.spent.clear()
    phase(e,'defeated',now)
   }
   const home=homes[e.idx]
   if(open(home))spots.unshift(home)
   if(e.hp&&open(e)){
    e.home=point(e)
    phase(e,'patrol',now)
    continue
   }
   if(e.hp)e.hp=0
   if(e.ready>now)continue
   const place=spots.filter(p=>free(e,p)).sort((a,b)=>distance(home,a)-distance(home,b))[0]
   if(place)spawn(e,now,place)
   else e.ready=now
  }
 }
 function reset(){
  people.clear()
  hits=[]
  sequence=0
  enemies=Array.from({length:4},(_,idx)=>({
   id:idx===3?'clip':'paper-'+(idx+1),idx,kind:idx===3?'clip':'paper',x:0,z:0,yaw:0,hp:0,rev:0,
   phase:'defeated',participants:new Map(),spent:new Set()
  }))
  layout(ctx.now())
 }
 reset()

 function view(e){
  const {id,kind,x,z,yaw,hp,max,phase,at,target,plan,spawn,rev,ready}=e
  return {id,kind,x,z,yaw,hp,max,phase,at,target,plan,spawn,rev,ready}
 }
 const hunts=()=>!!world.boundary&&battle().id==='saeam-woods'
 const visible=(e,p)=>e.kind!=='clip'||!hunts()||tracked(p.field.outings)
 function list(p){
  const active=ctx.layout().closedDistricts?.length
  if(active&&!spots.length)return []
  return enemies.filter(e=>(!active||!room.closedDistrict(e))&&(!p||visible(e,p))).map(view)
 }
 function live(p){
  const {contacts,rewards,boost,safe}=player(p)
  return {enemies:list(p),hits,contacts,rewards,boost,safe}
 }
 function scale(e,now){
  for(const [p,at] of e.participants)if(now-at>30000)e.participants.delete(p)
  if(e.kind!=='clip'||!e.hp)return
  const max=620+279*Math.max(0,e.participants.size-1)
  if(max===e.max)return
  e.hp=Math.ceil(e.hp*max/e.max)
  e.max=max
  e.rev++
 }
 function join(e,p,now){
  e.participants.set(p,now)
  scale(e,now)
 }
 function give(e,now){
  phase(e,'defeated',now)
  e.ready=now+(world.boundary?(e.kind==='clip'?minutes(5,8,ctx.random):minutes(3,5,ctx.random)):(e.kind==='clip'?60000:20000))
  for(const [p,at] of e.participants){
   if(now-at>30000)continue
   const bag=p.field.foes??=empty()
   if(hunts()&&e.kind==='clip')p.field.outings.tracks=[]
   bag.drops[e.kind==='clip'?'clip':'star']++
   bag.wins[e.kind]++
   if(!p.bag.includes('battle'))p.bag.push('battle')
   if(!p.samples.battle.includes('battle'))p.samples.battle.push('battle')
   player(p).rewards.push({...point(e),kind:e.kind,at:now,id:e.id+':'+e.spawn})
   ctx.earn?.(p,'battle')
   ctx.log(p,e.kind==='clip'?'반짝 클립을 얻었어요.':'종이별 조각을 얻었어요.','battle')
  }
  e.participants.clear()
  ctx.changed()
 }
 function move(e,yaw,d){
  for(const offset of [0,.6,-.6,1.25,-1.25]){
   const q=along(e,yaw+offset,d)
   if(!free(e,q))continue
   Object.assign(e,q)
   return true
  }
  return false
 }
 function patrol(e,now,dt){
  if(e.phase==='watch'){
   e.yaw+=Math.sin((now-e.at)*.008)*dt*2
   if(now-e.at>1100)phase(e,'patrol',now)
   return
  }
  if(now-e.at>6300+e.idx*670){
   phase(e,'watch',now)
   return
  }
  e.angle+=dt*(.31+e.idx*.044)
  const dest={x:e.home.x+Math.cos(e.angle)*(2.2+e.idx*.28),z:e.home.z+Math.sin(e.angle)*1.7}
  e.yaw=heading(e,dest)
  move(e,e.yaw,Math.min(distance(e,dest),dt*.79))
 }
 function aim(e,now,shock=false){
  phase(e,shock?'shock':'signal',now)
  e.plan=plan(e.kind,e,e.yaw,now,battle().xy,world.walkable,shock)
  e.spent.clear()
 }
 function contact(e,p,now,from){
  if(e.spent.has(p))return
  const state=player(p)
  if(state.safe>now||state.hp<=0)return
  const dodge=state.dodge
  const evade=dodge&&now>=dodge.at&&now-dodge.at<=timing.immune
  const pos=p.position
  const a=e.plan
  const to=travel(a,now)
  if(!contains(a,pos,from,to)&&!(evade&&contains(a,dodge.start,from,to)))return
  e.spent.add(p)
  if(evade){
   if(dodge.used)return
   dodge.used=true
   state.boost=now+2200
   for(const key of ['skill','pierce'])state.wait[key]=Math.max(0,(state.wait[key]??0)-1000)
  }else{
   if(state.hurt>now)return
   state.hp=Math.max(0,state.hp-a.damage)
   state.hurt=now+1100
   join(e,p,now)
  }
  state.contacts.push({id:e.id+':'+a.at,at:now,damage:evade?0:a.damage,evade:!!evade,foe:e.id})
 }
 function advance(e,players,now,dt){
  if(!e.hp){
   if(now<e.ready||!spots.length)return
   const candidates=[e.home,...spots].filter(p=>p&&free(e,p)&&players.every(q=>distance(p,q.position)>=5))
   const place=(!world.boundary&&candidates.find(p=>p===e.home))||candidates[Math.floor(ctx.random()*candidates.length)]
   if(place)spawn(e,now,place)
   return
  }
  scale(e,now)
  if(players.length&&!e.target&&now-e.last>=12000&&e.hp<e.max){
   e.hp=Math.min(e.max,e.hp+dt*e.max*.025)
   e.rev++
  }
  if(!near(e,players)){
   if(e.target)phase(e,'patrol',now)
   return
  }
  // 통과하거나 채집하는 학생은 전투에 참여하지 않는다. 첫 타격으로 해당 적만 깨운다.
  const pupils=players.filter(p=>inside(p.position)&&player(p).hp>0&&player(p).safe<=now&&
   (!world.boundary||p.field.tool==='weapon'&&e.participants.has(p)))
  const target=pupils.find(p=>p.id===e.target)
  if(e.target&&!target)phase(e,'puzzle',now)
  const age=now-e.at
  if(e.phase==='puzzle'){
   if(age>=550)phase(e,'patrol',now)
   return
  }
  if(!target){
   const next=pupils.filter(p=>distance(p.position,e)<=6).sort((a,b)=>distance(a.position,e)-distance(b.position,e))[0]
   if(!next)return patrol(e,now,dt)
   phase(e,'alert',now)
   e.target=next.id
   e.yaw=heading(e,next.position)
   return
  }
  const pos=target.position,d=distance(e,pos),yaw=heading(e,pos)
  if(e.phase==='alert'){
   e.yaw=yaw
   if(age>=450)phase(e,'approach',now)
  }else if(e.phase==='approach'||e.phase==='circle'){
   const waiting=enemies.some(q=>q!==e&&q.target===e.target&&busy(q))
   if(waiting){
    if(e.phase!=='circle')phase(e,'circle',now)
    e.yaw=yaw
    move(e,yaw+(e.idx%2?1:-1)*1.5,dt*1.1)
   }else{
    if(e.phase==='circle')phase(e,'approach',now)
    e.yaw=yaw
    const closing=e.kind==='paper'?1850:500
    if(age<closing&&d<2.35)move(e,yaw+Math.PI,Math.min(dt*1.4,2.35-d))
    else if(d>3.45||age<closing)move(e,yaw,Math.min(dt*1.68,Math.max(0,d-2.35)))
    // 소품 뒤에 선 학생에게는 옆으로 돌아 길이 열린 뒤 예고한다.
    else if(age<closing+3500&&plan(e.kind,e,yaw,now,battle().xy,world.walkable).length<d)move(e,yaw+(e.idx%2?1:-1)*(d<2.1?1.8:1.2),dt*1.68)
    else aim(e,now)
   }
  }else if(e.phase==='signal'){
   if(age<=e.plan.warning-200&&Math.abs(turn(e.yaw,yaw))>.01){
    e.yaw=yaw
    e.plan=plan(e.kind,e,yaw,e.at,battle().xy,world.walkable)
   }
   if(age>=e.plan.warning){
    phase(e,'rush',e.at+e.plan.warning)
    for(const p of pupils)contact(e,p,now,0)
   }
  }else if(e.phase==='rush'||e.phase==='shock'){
   const a=e.plan
   if(now<a.at+a.warning)return
   const from=distance(e,a.start)
   if(e.phase==='rush'){
    const pos=position(a,now)
    if(!free(e,pos)){
     phase(e,e.kind==='clip'?'breath':'rest',now)
     return
    }
    Object.assign(e,pos)
   }
   for(const p of pupils)contact(e,p,now,from)
   if(now<a.at+a.warning+a.duration)return
   if(e.phase==='rush'&&e.kind==='clip'){
    e.chain++
    phase(e,'breath',now)
   }else phase(e,'rest',now)
  }else if(e.phase==='breath'&&age>=500){
   e.yaw=yaw
   aim(e,now,e.chain>1||e.hp>=e.max*.5)
  }else if(e.phase==='rest'&&age>=restTime(e.kind)){
   e.chain=0
   phase(e,'approach',now)
  }
 }
 function tick(now,dt){
  if(world.revision!==revision)layout(now)
  const players=room.s.mode==='free'&&room.s.enabled.battle?room.s.pupils.filter(active):[]
  hits=recent(hits,now)
  for(const [p,s] of people){
   s.contacts=recent(s.contacts,now)
   s.rewards=recent(s.rewards,now)
   if(s.hp>0&&now-s.last>4000&&now-s.hurt>2900)s.hp=Math.min(100,s.hp+dt*30)
  }
  for(const p of players){
   const state=player(p),a=p.position.act
   if(a?.name==='dodge'&&a.at>=(state.dodge?.at??-Infinity)+timing.dodgeWait&&now-a.at<timing.immune){
    state.dodge={at:a.at,start:point(p.position)}
   }
   if(enemies.some(e=>e.target===p.id))state.last=now
  }
  for(const e of enemies)advance(e,players,now,Math.min(.1,dt))
 }
 function hit(p,data,now){
  if(world.revision!==revision)layout(now)
  const {move,foes,yaw,combo=0,from}=data
  const reject=reason=>({...fail(reason),enemies:list(p)})
  if(!active(p)||!room.s.enabled.battle||p.field.tool!=='weapon'||!inside(p.position)||!world.walkable(p.position.x,p.position.z,.2))return reject(battle().name+' 안에서 무기를 들어요.')
  if(!['attack','skill','pierce'].includes(move)||!Number.isFinite(yaw)||Math.abs(yaw)>450||
    ![0,1].includes(combo)||move!=='attack'&&combo||!Array.isArray(foes)||foes.length>4||
    new Set(foes).size!==foes.length||foes.some(id=>!enemies.some(e=>e.id===id)))return reject('공격을 다시 확인해 주세요.')
  const s=player(p)
  if(s.hp<=0||s.safe>now||now<(s.wait[move]??0)||now<s.next)return reject('잠깐 기다려요.')
  if(combo&&(!s.first||now-s.first>1000))return reject('먼저 한 번 베어요.')
  const pos=p.position
  let origin=pos,length=rocketLength
  if(move==='pierce'){
   if(from){
    if(!Number.isFinite(from.x)||!Number.isFinite(from.z)||!inside(from)||distance(from,pos)>3.65||
      !world.clear(from,pos,.2)||!strikes(move,from,yaw,pos,rocketLength,.3))return reject('지나온 길을 확인해 주세요.')
    origin=from
   }
   length=reach(origin,yaw,rocketLength,q=>world.walkable(q.x,q.z,.2))
  }
  const targets=enemies.filter(e=>foes.includes(e.id)&&visible(e,p)&&e.hp>0&&(!data.spawn||data.spawn[e.id]===e.spawn)&&
   // 화면과 같은 도형만 쓴다. 사이에 낀 돌이나 나무 밑동은 짧은 공격을 막지 않는다.
   strikes(move,origin,yaw,e,length,.25))
  if(foes.length&&!targets.length)return reject('조금 더 가까이 가요.')
  const boost=s.boost>now?12:0
  if(targets.length){
   s.boost=0
   s.last=now
  }
  s.first=move==='attack'&&!combo?now:0
  s.next=now+(move==='attack'?(combo?380:345):move==='skill'?740:430)
  if(move!=='attack')s.wait[move]=now+(move==='skill'?timing.skillWait:timing.pierceWait)
  for(const e of targets){
   join(e,p,now)
   const damage=Math.round((baseDamage(move,combo)+boost)*(e.phase==='rest'?1.35:1))
   e.hp=Math.max(0,e.hp-damage)
   e.rev++
   e.last=now
   hits.push({id:++sequence,foe:e.id,who:p.id,damage,at:now,move,combo})
   if(!e.hp)give(e,now)
   else if(move==='skill'&&!busy(e)){
    const dir=heading(pos,e)
    const d=reach(e,dir,1.1,q=>free(e,q))
    Object.assign(e,along(e,dir,d))
   }
  }
  return {enemies:list(p),hits:hits.filter(h=>h.who===p.id&&h.at===now)}
 }
 function down(p,data,now){
  const s=player(p)
  if(!active(p)||!room.s.enabled.battle||s.hp>0||s.safe>now)return fail('아직 걸을 수 있어요.')
  const [x,z]=battle().safe
  if(room.closedDistrict({x,z})){
   room.home(p,'쉴 자리가 닫혀서 교실로 돌아왔어요.')
   ctx.changed()
   return {safe:now}
  }
  const safe=world.nearest({x,z})
  if(!safe)return fail('쉴 자리를 찾고 있어요.')
  room.field.move(p,'town',safe)
  s.hp=100
  s.safe=now+3000
  s.boost=0
  s.contacts=[]
  return {safe:s.safe}
 }
 function leave(p){
  for(const e of enemies)if(e.target===p.id)phase(e,'puzzle',ctx.now())
  people.delete(p)
 }
 function syncDistricts(affected){
  // 남은 참여 기록으로 교실에 복귀한 학생에게 전리품이 가지 않게 한다.
  for(const e of enemies)for(const p of e.participants.keys()){
   if(!active(p)||room.closedDistrict(p.position))e.participants.delete(p)
  }
  const [x,z]=arena.xy[0]
  const radius=Math.max(...arena.xy.map(([u,v])=>Math.hypot(x-u,z-v)))
  if(arena===battle()&&!affected(x,z,radius+.42))revision=world.revision
  else{
   layout(ctx.now())
   if(!spots.length)hits=[]
  }
 }
 return {tick,idle:now=>tick(now,0),reset,leave,syncDistricts,act:{hit,down},live,tvLive:()=>({enemies:list(),hits}),
  open:()=>({enemies:list(),xy:battle().xy,trackClip:hunts()}),mine:p=>p.field.foes??empty()}
}
