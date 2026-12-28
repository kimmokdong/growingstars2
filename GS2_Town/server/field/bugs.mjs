import {randomUUID} from 'node:crypto'
import {advance,aimAt,capacity,contact,distance,miss,position,recovery,sites,spawn,species,variant} from '../../src/field/shared/bugs.ts'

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
 const bug={id:b.id,species:b.species,mm:b.mm,pattern:b.pattern,habit:b.habit,place:species[b.species].place,at}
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
 const open=()=>room.s.mode==='free'&&room.s.enabled.life
 const ready=p=>open()&&p.online&&!p.activity&&p.zone==='town'&&p.position?.zone==='town'&&p.field.tool==='net'
 const valid=p=>world.walkable(p.x,p.z,.18)
 const pick=n=>Math.floor(random()*n)
 let layout,homes
 function reset(){
  for(const map of [bugs,walk,waiting,last,cooldown,close,caught])map.clear()
  respawn.length=0
  layout=undefined
  for(const p of room.s.pupils)collection(p)
 }
 reset()
 function refresh(){
  const next=ctx.layout()
  if(layout===next)return
  layout=next
  bugs.clear();close.clear();respawn.length=0
  homes=layout.habitats.filter(h=>!world.ground.closedAt(...h.center)).map(h=>{
   const center={x:h.center[0],z:h.center[1]}
   const places=sites(h).filter(p=>h.kind==='oak'||valid(p))
   return {...h,center,places,species:kinds[h.kind],base:h.kind==='oak'?1+pick(2):3}
  }).filter(h=>h.places.length)
 }
 function newBug(home,now,arrival,people){
  const kind=home.species
  const taken=[...bugs.values()].filter(b=>b.habitat===home.id)
  const plants=home.places.filter(p=>!taken.some(b=>b.to.index===p.index))
  const choices=plants.length?plants:home.places
  let to=choices[pick(choices.length)]
  if(arrival&&people.length){
   const gap=p=>Math.min(...people.map(q=>distance(q,p)))
   to=choices.reduce((a,b)=>gap(a)>gap(b)?a:b)
  }
  const tree=kind==='stag'?home.center:undefined
  if(tree){
   const yaw=to.yaw+Math.PI*taken.length+pick(12)*Math.PI/6
   to={...to,yaw,x:tree.x+(home.r+.06)*Math.sin(yaw),z:tree.z+(home.r+.06)*Math.cos(yaw)}
  }
  const mean=species[kind].mm
  const normal=Math.sqrt(-2*Math.log(1-random()))*Math.cos(random()*Math.PI*2)
  const mm=Math.round(mean*(Math.max(.65,Math.min(1.32,1+normal*.1))+(random()<.025?.38:0)))
  const id=randomUUID()
  const seed=pick(4294967296)
  const b={id,habitat:home.id,species:kind,pattern:pick(4),habit:pick(4),mm,seed,to,tree}
  bugs.set(id,spawn(b,now,arrival))
 }
 function populate(now,people){
  const counts={}
  for(const home of homes){
   const nearby=people.filter(q=>distance(q,home.center)<=home.r+4)
   const limit=Math.min(6-(counts[home.species]??0),home.base+Math.floor(nearby.length/2))
   counts[home.species]=(counts[home.species]??0)+limit
   const live=[...bugs.values()].filter(b=>b.habitat===home.id)
   const missing=respawn.filter(r=>r.home===home.id)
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
 }
 function moved(p,now){
  const q=p.position,prev=walk.get(p)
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
   const near=people.map(q=>{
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
  const list=[...bugs.values()]
  const b=aimAt(list,s,s.due)
  if(!b){
   if([...caught.values()].some(c=>c.at>=s.start&&aimAt([c.b],s,s.due)))return fail('친구가 한발 빨랐어요! 옆 꽃에도 있어요')
   return fail(miss(list,s,s.due))
  }
  const result=record(p,b,s.due)
  if(result.ok){
   bugs.delete(b.id)
   caught.set(b.id,{b,at:s.due})
   respawn.push({home:b.habitat,at:s.due+20000+pick(20001)})
   ctx.log(p,species[b.species].name+' 채집','life')
  }
  return result
 }
 function tick(now){
  refresh()
  if(!open()){waiting.clear();close.clear();return}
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
 function release(p,{id}){
  if(p.activity||!['class','hall','town','yard'].includes(p.zone))return fail('활동을 마친 뒤 놓아줘요.')
  const bug=take(p,id)
  if(!bug)return fail('곤충통에 없는 친구예요.')
  if(last.get(p)?.bug?.id===id)last.delete(p)
  ctx.changed()
  return {bug}
 }
 function leave(p){
  waiting.delete(p);last.delete(p);walk.delete(p);cooldown.delete(p)
 }
 return {reset,tick,leave,moved,act:{swing,release},
  open:()=>({habitats:ctx.layout().habitats}),
  mine:p=>({...collection(p),last:last.get(p)}),
  live:p=>p.zone==='town'&&!p.activity&&open()?[...bugs.values()]:undefined}
}
