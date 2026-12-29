import {at,dist,random} from '../../src/town/map.ts'
import {insidePoly} from '../../src/field/shared/ground.ts'
import {drawGrade,grades,signal,souvenirs,strength} from '../../src/field/shared/finder.ts'

const gate=at('gate')
const empty=()=>({found:[],items:{},best:null})
const book=p=>p.field.finder??=empty()
const fail=reason=>({ok:false,reason})
const today=(b,day)=>b.found.filter(f=>f.day===day).length

function shuffled(list,seed){
 let hash=0
 for(const char of seed)hash=Math.imul(31,hash)+char.charCodeAt(0)
 const roll=random(hash)
 const order=list.slice()
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(roll()*(i+1))
  const pick=order[j]
  order[j]=order[i]
  order[i]=pick
 }
 return order
}

export function create(ctx){
 const {world,room}=ctx
 const paths=new Map(),samples=new Map()
 let revision=-1,spots=[]

 function path(spot){
  if(!paths.has(spot.id))paths.set(spot.id,world.reach(spot,60))
  return paths.get(spot.id)
 }

 function release(p,text){
  const b=book(p)
  delete b.target
  samples.delete(p.id)
  if(text)b.notice={at:ctx.now(),text}
  ctx.changed()
 }

 function refresh(){
  if(revision===world.revision)return
  revision=world.revision
  paths.clear()
  samples.clear()
  const layout=ctx.layout()
  spots=layout.digs.filter(d=>{
   const area=world.ground.areaAt(d)
   return !d.off&&area?.open&&d.area===area.id&&!insidePoly(d,layout.battle.xy)&&world.walkable(d.x,d.z,.55)
  })
  for(const p of room.s.pupils){
   const target=p.field.finder?.target
   if(target&&!spots.some(d=>d.id===target.id&&d.x===target.x&&d.z===target.z)){
    release(p,'그곳이 닫혀서 다른 보물을 찾아요.')
   }
  }
 }

 function available(p){
  const b=book(p),day=ctx.day()
  const choices=spots.filter(d=>!b.recent?.includes(d.id))
  const first=!today(b,day)&&!b.target
  const front=first?choices.filter(d=>d.area==='front'&&dist(d,gate)<=40&&path(d).distance(gate)<=40):[]
  return shuffled(front.length?front:choices,day+p.id)
 }

 function nearest(p){
  const b=book(p),pos=p.position
  if(b.target)return b.target
  let nearest,minimum=Infinity
  for(const d of available(p)){
   if(dist(pos,d)>=Math.min(60,minimum))continue
   const distance=path(d).distance(pos)
   if(distance<minimum){nearest=d;minimum=distance}
  }
  if(nearest&&minimum<=40&&p.field.tool==='finder'){
   b.target=nearest
   ctx.changed()
  }
  return nearest
 }

 function problem(p){
  if(!room.s.enabled.explore)return '지금은 쉬는 활동이에요.'
  if(room.s.mode!=='free'||p.activity||p.sit)return '자유롭게 산책할 때 찾아요.'
  if(p.zone!=='town'||p.position?.zone!=='town')return '교문 밖에서 찾아요.'
  if(!world.walkable(p.position.x,p.position.z,.2))return '걸을 수 있는 곳에서 찾아요.'
 }

 function sample(p,now){
  if(!p.online||problem(p))return
  const last=samples.get(p.id)
  if(last&&now-last.at<200&&last.tool===p.field.tool)return last.value
  const target=nearest(p),pos=p.position
  const reach=target&&path(target)
  const distance=reach?.distance(pos)??Infinity
  const history=last&&last.target===target?last.history:[]
  while(history.length>1&&history[1].at<=now-1200)history.shift()
  const previous=history[0]?.at<=now-1200?history[0].distance:Infinity
  const value=signal(distance,previous)
  history.push({at:now,distance})
  if(value.band===4&&reach){
   // 화면의 좌우는 동네의 대각선과 같다.
   const side=.8*Math.SQRT1_2
   value.sweep=[-side,0,side].map(n=>strength(reach.distance({x:pos.x+n,z:pos.z-n})))
  }
  samples.set(p.id,{at:now,target,history,value,tool:p.field.tool})
  return value
 }

 function dig(p,data,now){
  refresh()
  const reason=problem(p)
  if(reason)return fail(reason)
  if(p.field.tool!=='finder')return fail('보물 탐지기를 먼저 들어요.')
  if(Object.keys(data).length)return fail('탐지기로 보물을 다시 찾아요.')
  const b=book(p)
  if(b.found.at(-1)?.at+1100>now)return fail('흙을 파고 있어요.')
  const target=nearest(p)
  if(!target||path(target).distance(p.position)>1)return fail('신호가 다섯 칸이 될 때까지 더 가까이 가요.')
  const grade=drawGrade(ctx.random(),b.misses??0)
  const pool=souvenirs.filter(s=>s.grade===grade)
  const item=pool[Math.floor(ctx.random()*pool.length)].id
  const found={at:now,day:ctx.day(),place:target.place,grade,item}
  b.found.push(found)
  b.recent=[...(b.recent??[]).slice(-5),target.id]
  b.items[item]=(b.items[item]??0)+1
  b.misses=grade==='특별'?0:(b.misses??0)+1
  if(grades.indexOf(grade)>grades.indexOf(b.best))b.best=grade
  release(p)
  return {found,count:b.items[item]}
 }

 return {
  syncDistricts:refresh,
  tick(now){
   refresh()
   for(const p of room.s.pupils)if(p.online&&!p.simulation)sample(p,now)
  },
  live(p,now){
   refresh()
   return sample(p,now)
  },
  leave(p){samples.delete(p.id)},
  reset(){samples.clear()},
  mine(p){
   const {found,items,best,notice}=book(p)
   return {found,items,best,notice}
  },
  desk(){
   refresh()
   const day=ctx.day()
   return {digs:ctx.layout().digs,pupils:room.s.pupils.map(p=>{
    const b=book(p)
    return {id:p.id,target:b.target?.id??samples.get(p.id)?.target?.id??null,today:today(b,day)}
   })}
  },
  act:{'finder-dig':dig},
  teach:{
   'finder-next'({student}){
    refresh()
    const p=room.s.pupils.find(p=>p.id===student&&!p.simulation)
    if(!p)throw Error('학생을 다시 골라 주세요.')
    const b=book(p),current=b.target??samples.get(p.id)?.target
    const next=available(p).find(d=>d.id!==current?.id)
    if(!next)throw Error('바꿀 수 있는 장소가 없어요.')
    release(p,'새 보물의 신호를 찾아요.')
    b.target=next
    return true
   }
  }
 }
}
