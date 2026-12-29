import {randomUUID} from 'node:crypto'
import {book as outing} from './outings.mjs'
import {habitatGroup,habitatName,insectRest,sapTree,plantKey,minuteText} from '../../src/field/shared/outings.ts'
import {plantSpots,canFocus,wildPlants} from '../../src/field/shared/plantTrail.ts'
import {discoveryTime} from '../../src/field/shared/discovery.ts'
import {at as landmark,brookDeck} from '../../src/town/map.ts'
import {emptyStudy,plantsById,recordCapture} from '../../src/field/shared/study.ts'
import {advance,aimAt,capacity,contact,distance,miss,position,recovery,sites,spawn,species,variant,guestKinds} from '../../src/field/shared/bugs.ts'

const rotation=24000
const kinds={flowers:'butterfly',grass:'hopper',oak:'stag'}
const fail=reason=>({ok:false,reason})
const collection=p=>p.field.bugs??={box:[],book:{}}
export function take(p,id){
 const {box}=collection(p)
 const i=box.findIndex(b=>b.id===id)
 if(i>=0)return box.splice(i,1)[0]
}
export function give(p,bug){
 const {box}=collection(p)
 if(box.length>=capacity||box.some(b=>b.id===bug.id))return false
 box.push(bug)
 return true
}

function record(p,b,at){
 const bug={id:b.id,species:b.species,mm:b.mm,pattern:b.pattern,habit:b.habit,place:habitatName(b.habitat)??species[b.species].place,at}
 if(!give(p,bug))return fail('곤충통이 가득 찼어요. 가방에서 친구를 놓아줘요.')
 const {book}=collection(p)
 const page=book[b.species]??={count:0,best:0,patterns:[],seen:[],first:at}
 const previous=page.best,first=!page.count,fresh=!page.patterns.includes(b.pattern)
 page.count++
 page.best=Math.max(previous,b.mm)
 if(fresh)page.patterns.push(b.pattern)
 if(!p.bag.includes('life'))p.bag.push('life')
 const key=variant(bug)
 if(!p.samples.life.includes(key))p.samples.life.push(key)
 return {ok:true,bug,previous,first,fresh,patterns:page.patterns.length}
}

export function create(ctx){
 const {room,world,random}=ctx
 const bugs=new Map(),walk=new Map(),waiting=new Map(),last=new Map(),cooldown=new Map()
 const close=new Map(),caught=new Map(),respawn=[]
 const focusing=new Map()
 const open=()=>room.s.mode==='free'&&room.s.enabled.life
 const ready=p=>open()&&p.online&&!p.activity&&p.zone==='town'&&p.position?.zone==='town'&&p.field.tool==='net'
 const valid=p=>world.walkable(p.x,p.z,.18)
 const pick=n=>Math.floor(random()*n)
 const regional=!!world.boundary
 function available(p,id,now){
  if(!regional)return true
  const {until}=outing(p)
  return !(until[habitatGroup(id)]>now)&&(!sapTree(id)||until['lure-'+id]>now)
 }
 let layout,homes,plants=[]
 function reset(){
  for(const map of [bugs,walk,waiting,last,cooldown,close,caught,focusing])map.clear()
  respawn.length=0
  layout=undefined
  for(const p of room.s.pupils)collection(p)
 }
 reset()
 function refresh(){
  const next=ctx.layout()
  if(layout===next)return
  layout=next
  focusing.clear()
  for(const [p,swing] of waiting)if(room.closedDistrict(swing))waiting.delete(p)
  plants=layout.habitats.filter(h=>!world.ground.closedAt(...h.center)).flatMap(plantSpots)
   .filter(p=>valid(p)&&!world.inYard(p))
  // 여섯 종류를 두 지역에 나눈다. 교사가 옮기거나 뺀 서식지는 남아 있는 포기를 쓴다.
  if(regional)plants=plants.filter(p=>{
   const other=({flowers:'poem',grass:'leaf',poem:'flowers',leaf:'grass'})[p.home]
   if(!other||!plants.some(q=>q.home===other&&q.kind===p.kind))return true
   return (p.home==='poem'||p.home==='leaf')===(p.index===8)
  })
  bugs.clear();close.clear()
  if(!regional)respawn.length=0
  homes=layout.habitats.filter(h=>!world.ground.closedAt(...h.center)).map(h=>{
   const center={x:h.center[0],z:h.center[1]}
   const places=sites(h).filter(p=>h.kind==='oak'||valid(p))
   return {...h,center,places,species:kinds[h.kind],base:regional?1:h.kind==='oak'?1+pick(2):3}
  }).filter(h=>h.places.length)
  // 물속까지 걷지 않아도 채 끝이 닿는 데크 동쪽 가장자리.
  for(const [id,point] of [['bank-river',landmark('water')],...(regional||room.lab?[['bank-brook',brookDeck]]:[])]){
   if(!world.ground.closedAt||world.ground.closedAt(point.x,point.z))continue
   const places=[-1.22,-.6,0,.6,1.22].map((dz,index)=>({index,x:point.x+1.31,z:point.z+dz,h:.07,yaw:0}))
   homes.push({id,center:point,places,kind:'water',r:2})
  }
  const offsets={}
  for(const home of homes){
   home.guests=guestKinds(home.kind)
   const n=offsets[home.kind]??0
   home.offset=Math.floor(home.guests.length/2)*n
   offsets[home.kind]=n+1
  }
 }
 function newBug(home,now,arrival,people,kind=home.species,round){
  const tree=home.kind==='oak'?home.center:undefined
  const taken=[...bugs.values()].filter(b=>b.habitat===home.id)
  const plants=home.places.filter(p=>!taken.some(b=>b.to.index===p.index))
  const choices=plants.length?plants:home.places
  let to=choices[pick(choices.length)]
  if(arrival&&people.length){
   const gap=p=>Math.min(...people.map(q=>distance(q,p)))
   to=choices.reduce((a,b)=>gap(a)>gap(b)?a:b)
  }
  if(tree){
   const yaw=round===undefined?to.yaw+Math.PI*taken.length+pick(12)*Math.PI/6:
    (taken[0]?.to.yaw??0)+2*Math.PI*taken.length/3
   to={...to,yaw,x:tree.x+(home.r+.06)*Math.sin(yaw),z:tree.z+(home.r+.06)*Math.cos(yaw)}
  }
  const mean=species[kind].mm
  const normal=Math.sqrt(-2*Math.log(1-random()))*Math.cos(random()*Math.PI*2)
  const mm=Math.round(mean*(Math.max(.65,Math.min(1.32,1+normal*.1))+(random()<.025?.38:0)))
  const id=randomUUID()
  const seed=pick(4294967296)
  const b={id,round,habitat:home.id,species:kind,pattern:pick(4),habit:pick(4),mm,seed,to,tree}
  bugs.set(id,spawn(b,now,arrival))
 }
 function populate(now,people){
  const counts={}
  for(const home of homes){
   const nearby=people.filter(q=>distance(q,home.center)<=home.r+4&&(!regional||available(room.pupil(q.id),home.id,now)))
   // 기본 개체와 별개로 두 종류씩 순환한다. 학생이 바뀌거나 재접속해도 같은 개체를 본다.
   const round=Math.floor(now/rotation)
   if(home.round!==round){
    for(const [id,b] of bugs)if(b.habitat===home.id&&b.round!==undefined)bugs.delete(id)
    home.round=round;home.arrived=false
   }
   if(home.kind!=='water')regulars(home,nearby,counts,now)
   if(!home.arrived&&(nearby.length||!regional)){
    home.arrived=true
    for(let i=0;i<Math.min(2,home.guests.length);i++){
     const kind=home.guests[(2*round+i+home.offset)%home.guests.length]
     newBug(home,now,false,nearby,kind,round)
    }
   }
  }
 }
 function regulars(home,nearby,counts,now){
   const limit=regional?Math.min(2,1+Math.floor(nearby.length/2)):Math.min(6-(counts[home.species]??0),home.base+Math.floor(nearby.length/2))
   counts[home.species]=(counts[home.species]??0)+limit
   const live=[...bugs.values()].filter(b=>b.habitat===home.id&&b.round===undefined)
   const missing=respawn.filter(r=>r.home===home.id)
   if(regional){
    // 늦게 온 친구의 차례는 보장하되, 같은 학생의 휴식 시간은 가방 정리나 재접속으로 줄지 않는다.
    for(const slot of missing)if(slot.at<=now)respawn.splice(respawn.indexOf(slot),1)
    const resting=missing.some(slot=>slot.at>now)
    const wanted=nearby.length?limit:resting?0:1
    while(live.length>wanted)bugs.delete(live.pop().id)
    for(let i=live.length;i<wanted;i++)newBug(home,now,resting||i>0,nearby)
    return
   }
   while(live.length+missing.length>limit){
    if(live.length)bugs.delete(live.pop().id)
    else respawn.splice(respawn.indexOf(missing.pop()),1)
   }
   for(const slot of missing){
    if(now<slot.at)continue
    respawn.splice(respawn.indexOf(slot),1)
    newBug(home,now,true,nearby)
   }
   for(let i=live.length+missing.length;i<limit;i++)newBug(home,now,i>=home.base,nearby)
 }
 function moved(p,now){
  const q=p.position,prev=walk.get(p)
  const shot=focusing.get(p)
  if(shot&&(q.move||distance(shot,q)>.18))focusing.delete(p)
  const delta=prev?distance(prev,q):0
  const speed=prev&&now>prev.at?delta*1000/(now-prev.at):0
  // 정지와 휘두르기 전송이 연달아 와도 바로 앞의 달리기를 반영한다.
  const fast=prev&&now-prev.at<=150&&delta<.02?prev.speed:0
  walk.set(p,{x:q.x,z:q.z,at:now,speed:Math.max(speed,fast)})
 }
 function scouts(now){
  return room.s.pupils.filter(ready).map(p=>{
   const last=walk.get(p)
   return {...p.position,id:p.id,speed:last&&now-last.at<=220?last.speed:0}
  })
 }
 function step(now){
  const people=scouts(now)
  populate(now,people)
  const nearby=new Map()
  for(const [id,b] of bugs){
   const home=homes.find(h=>h.id===b.habitat)
   const pos=position(b,now)
   const near=people.filter(q=>!regional||available(room.pupil(q.id),b.habitat,now)).map(q=>{
    const key=id+q.id
    const start=close.get(key)??now
    if(distance(pos,q)<=1.05)nearby.set(key,start)
    return {...q,wait:now-start}
   })
   let next=b
   for(let i=0;i<10;i++){
    const change=advance(next,now,near,home.places,q=>valid(q)&&distance(q,home.center)<=home.r)
    if(next===change)break
    next=change
   }
   bugs.set(id,next)
  }
  close.clear()
  for(const [key,value] of nearby)close.set(key,value)
 }
 function resolve(p,s){
  if(!ready(p)||distance(p.position,s)>1.2)return fail('채를 들고 가까이에서 다시 해 봐요.')
  const list=[...bugs.values()].filter(b=>available(p,b.habitat,s.due))
  const b=aimAt(list,s,s.due)
  if(!b){
   if([...caught.values()].some(c=>c.at>=s.start&&aimAt([c.b],s,s.due)))return fail('친구가 한발 빨랐어요! 옆 꽃에도 있어요')
   return fail(miss(list,s,s.due))
  }
  if(room.closedDistrict(s)||room.closedDistrict(position(b,s.due)))return fail('열린 구역에서 채집해요.')
  const result=record(p,b,s.due)
  if(result.ok){
   recordCapture(p.field,species[b.species].name,room.persistent)
   bugs.delete(b.id)
   caught.set(b.id,{b,at:s.due})
   const at=s.due+(regional?insectRest(b.habitat,random):20000+pick(20001))
   if(regional)outing(p).until[habitatGroup(b.habitat)]=at
   if(b.round===undefined)respawn.push({home:b.habitat,at})
   ctx.earn?.(p,'life')
   ctx.log(p,species[b.species].name+' 채집','life')
  }
  return result
 }
 function tick(now){
  refresh()
  if(!open()){waiting.clear();close.clear();focusing.clear();return}
  for(const [id,c] of caught)if(now-c.at>1000)caught.delete(id)
  for(const [p,s] of waiting){
   if(now<s.due)continue
   step(s.due)
   waiting.delete(p)
   last.set(p,{swing:s.at,...resolve(p,s)})
   ctx.changed()
  }
  step(now)
 }
 function swing(p,{x,z,yaw,at},now){
  if(!ready(p))return fail('동네에서 잠자리채를 들어요.')
  if(![x,z,yaw,at].every(Number.isFinite)||Math.abs(yaw)>=450||at<now-1000||at>now+350)return fail('한 번 더 휘둘러 봐요.')
  if(distance(p.position,{x,z})>1.2||!valid({x,z}))return fail('걸어서 가까이 다가가 봐요.')
  if(collection(p).box.length>=capacity)return fail('곤충통이 가득 찼어요. 가방에서 친구를 놓아줘요.')
  if(waiting.has(p)||now<(cooldown.get(p)??0))return fail('채를 거두고 다시 휘둘러요.')
  tick(now)
  waiting.set(p,{x,z,yaw,at,start:now,due:now+contact})
  cooldown.set(p,now+recovery)
  return {swing:at}
 }
 function focusPlant(p,{home,index,begin},now){
  refresh()
  const spot=plants.find(s=>s.home===home&&s.index===index)
  const q=p.position
  if(!open()||p.field.tool!=='lens'||p.zone!=='town'||p.activity||q?.zone!=='town'||q.warp!==p.warp||
     !spot||!canFocus(q,spot)||q.move||!valid(q)){
   focusing.delete(p)
   return fail('돋보기를 들고 식물 가까이 멈춰 주세요.')
  }
  const name=wildPlants[spot.kind].name
  const found=p.field.discoveries??=[]
  if(room.persistent?p.field.study?.field.includes(name):found.includes(name))return {already:true,name}
  const key=plantKey(home),until=regional&&outing(p).until[key]
  if(until>now)return fail('이곳의 다음 식물은 '+minuteText(until,now)+'에 관찰할 수 있어요.')
  if(begin===true){
   focusing.set(p,{spot,at:now,x:q.x,z:q.z,warp:p.warp})
   return {name}
  }
  const shot=focusing.get(p)
  if(!shot||shot.spot!==spot||shot.warp!==p.warp||distance(shot,q)>.18||now-shot.at>10000)
   return fail('초점이 흐려졌어요. 다시 관찰해요.')
  if(now-shot.at<discoveryTime)return fail('조금만 더 지켜봐요.')
  focusing.delete(p)
  if(!found.includes(name))found.push(name)
  if(room.persistent){
   const study=p.field.study??=emptyStudy()
   study.field.push(name)
   const crop=[...plantsById.values()].find(c=>c.name===name)
   if(crop){
    if(!study.plants.includes(crop.id))study.plants.push(crop.id)
    if(!study.seeds.includes(crop.id))study.seeds.push(crop.id)
   }
  }
  if(regional){
   outing(p).until[key]=now+insectRest(home,random)
   ctx.earn?.(p,'life')
  }
  ctx.changed()
  return {name}
 }
 function release(p,{id}){
  if(p.activity||!['class','hall','town','yard'].includes(p.zone))return fail('활동을 마친 뒤 놓아줘요.')
  const bug=take(p,id)
  if(!bug)return fail('곤충통에 없는 친구예요.')
  if(last.get(p)?.bug?.id===id)last.delete(p)
  ctx.changed()
  return {bug}
 }
 function leave(p){
  waiting.delete(p);last.delete(p);walk.delete(p);cooldown.delete(p);focusing.delete(p)
 }
 function syncDistricts(affected){
  const next=ctx.layout()
  if(layout?.habitats===next.habitats&&!next.habitats.some(h=>affected(...h.center,h.r+2)))layout=next
  else refresh()
 }
 return {reset,tick,leave,moved,syncDistricts,toolChanged:p=>focusing.delete(p),act:{swing,release,'focus-plant':focusPlant},
  open:()=>{refresh();return {habitats:layout.habitats,plants}},
  mine:p=>({...collection(p),last:last.get(p)}),
  live:p=>p.zone==='town'&&!p.activity&&open()?[...bugs.values()].filter(b=>!regional||
   p.position&&distance(p.position,b.to)<38&&available(p,b.habitat,ctx.now())):undefined}
}
