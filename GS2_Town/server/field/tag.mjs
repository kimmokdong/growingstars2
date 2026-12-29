import {randomUUID} from 'node:crypto'
import {insidePoly} from '../../src/field/shared/ground.ts'
import {districts} from '../../src/field/shared/districts.ts'
import {TAG,chooseSeekers,tagSpeed,rescueProgress,touchReason,tagWinner} from '../../src/field/shared/tag.ts'
import {validatePoly,intersects} from './layout.mjs'

const fail=reason=>({ok:false,reason})
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const point=([x,z])=>({x,z})
const edges=xy=>xy.map((a,i)=>[a,xy[(i+1)%xy.length]])

function overlaps(xy,other){
 return xy.some(p=>insidePoly(other,...p))||other.some(p=>insidePoly(xy,...p))||
  edges(xy).some(a=>edges(other).some(b=>intersects(...a,...b)))
}
// 시작점만 열려 있어도 경기장 일부가 닫힌 권역을 가로지를 수 있다.
function closedArena(world,arena){
 const ids=world.layout.closedDistricts
 if(ids?.length&&arena)return districts.find(d=>ids.includes(d.id)&&overlaps(arena.xy,d.xy))
}

// 가장 멀리 떨어진 자리부터 골라 술래끼리도 한쪽에 몰리지 않게 한다.
function starts(cells,capacity){
 const chosen=[],distances=new Float64Array(cells.length).fill(Infinity)
 let index=0
 while(chosen.length<capacity){
  const a=cells[index]
  chosen.push([a.x,a.z])
  let best=0
  for(let i=0;i<cells.length;i++){
   distances[i]=Math.min(distances[i],dist(a,cells[i]))
   if(distances[i]>best){best=distances[i];index=i}
  }
  if(best<2)break
 }
 return chosen
}

export function checkArena(world,arena){
 const result={ok:false,errors:[],starts:[],area:0,capacity:0,narrow:0,blocked:[],isolated:0}
 const error=text=>result.errors.push({text})
 if(!arena){error('저장된 놀이터를 골라 주세요.');return result}
 const {xy}=arena
 try{validatePoly(xy,world.boundary)}catch(e){error(e.message);return result}
 result.arena=arena
 if(closedArena(world,arena)){error('닫힌 구역과 겹쳐요.');return result}
 const sides=edges(xy)
 result.area=Math.abs(sides.reduce((sum,[[x,z],[u,v]])=>sum+x*v-u*z,0))/2
 if(result.area<18*TAG.min)error('4명이 뛰려면 72㎡ 이상이 필요해요.')
 if(world.layout.areas.some(a=>!a.open&&overlaps(xy,a.xy)))error('닫힌 구역과 겹쳐요.')
 const xs=xy.map(p=>p[0]),zs=xy.map(p=>p[1])
 const x0=Math.min(...xs),z0=Math.min(...zs),width=Math.ceil(Math.max(...xs)-x0),height=Math.ceil(Math.max(...zs)-z0)
 const cells=new Map()
 let road=sides.some(([[x,z],[u,v]])=>{
  const n=Math.ceil(2*Math.hypot(x-u,z-v))
  for(let i=0;i<=n;i++)if(world.road(x+(u-x)*i/n,z+(v-z)*i/n))return true
  return false
 })
 // 넓은 구역은 차도와 겹치면 바로 중단한다.
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const x=x0+i+.5,z=z0+j+.5
  if(!insidePoly(xy,x,z))continue
  const onRoad=world.road(x,z)
  if(onRoad)road=true
  if(road&&width*height>100000){error('차도와 겹쳐요.');return result}
  if(!onRoad&&world.walkable(x,z))cells.set(j*width+i,{x,z})
  else result.blocked.push([x,z])
 }
 if(road)error('차도와 겹쳐요.')
 const adjacent=k=>{
  const next=[k-width,k+width]
  if(k%width>0)next.push(k-1)
  if(k%width<width-1)next.push(k+1)
  return next.filter(i=>cells.has(i))
 }
 const seen=new Set(),tight=new Set()
 let largest=[]
 for(const key of cells.keys()){
  if(seen.has(key))continue
  const group=[key]
  seen.add(key)
  for(let i=0;i<group.length;i++){
   const k=group[i],next=adjacent(k)
   if(next.length===2&&next[0]+next[1]===2*k)tight.add(k)
   for(const n of next){
    if(seen.has(n)||!world.clear(cells.get(k),cells.get(n)))continue
    seen.add(n)
    group.push(n)
   }
  }
  if(group.length>largest.length)largest=group
 }
 for(const k of tight){
  result.narrow++
  const queue=[k]
  tight.delete(k)
  for(const n of queue)for(const i of adjacent(n))if(tight.delete(i))queue.push(i)
 }
 result.isolated=cells.size?1-largest.length/cells.size:0
 if(result.isolated>.15)error('따로 떨어진 길이 너무 많아요. 경계를 다시 그려 주세요.')
 const capacity=Math.min(TAG.max,Math.floor(Math.min(result.area,largest.length)/18))
 if(capacity)result.starts=starts(largest.map(k=>cells.get(k)),capacity)
 result.capacity=result.starts.length
 if(result.capacity<TAG.min)error('서로 2m 이상 떨어진 시작 자리 4곳이 필요해요.')
 result.ok=!result.errors.length
 return result
}

export function create(ctx){
 const {room,world,changed}=ctx
 const players=new Map(),watching=new Set(),passed=new Set()
 const list=()=>[...players.values()]
 let game,preview,revision,history={},previous=new Set(),tvResult
 const phase=()=>game?.phase??'none'
 const running=()=>['ready','play','paused'].includes(phase())
 const clock=now=>game?.pausedAt??now
 const left=now=>game?.endsAt?Math.max(0,game.endsAt-clock(now)):0
 const invited=p=>phase()==='invite'&&p.online&&!p.simulation&&room.s.mode==='free'&&!passed.has(p.id)
 const counts=()=>{
  const c={free:0,ice:0,seekers:0}
  for(const a of players.values())c[a.role==='seeker'?'seekers':a.state]++
  return c
 }
 function open(){
  if(!game)return {phase:'none'}
  const {id,arena,minutes,startsAt,endsAt,rescues,last,winner,reason}=game
  return {phase:phase(),id,arena,minutes,joined:players.size,needed:Math.max(0,TAG.min-players.size),
   startsAt,endsAt,left:phase()==='paused'?left(ctx.now()):undefined,counts:counts(),rescues,last,winner,reason}
 }
 function mine(p){
  const a=players.get(p.id)
  const base={invited:invited(p)&&!a,joined:!!a,volunteer:!!a?.volunteer,watching:watching.has(p.id)}
  if(!a)return base
  return {...base,role:a.role,state:a.state,guardUntil:a.guard,cooldownUntil:a.cooldown,callAt:a.call,boostUntil:a.boost,
   score:phase()==='result'?{rescues:a.rescues,ms:game.elapsed}:undefined}
 }
 const desk=()=>({history:{...history},preview:revision===world.revision?preview:undefined,
  players:list().map(({p,role,state})=>({id:p.id,name:p.name,role,state,online:p.online}))})
 function broadcast(now,position,tv=false){
  const time=clock(now),rescues=new Map()
  for(const a of players.values())if(a.help){
   const progress=rescueProgress(a.help.at,time)
   if(progress>(rescues.get(a.help.to)?.progress??-1))rescues.set(a.help.to,{by:a.p.id,progress})
  }
  return {left:left(now),players:list().map(a=>{
   const {p,role,state,guard,call,away}=a
   const {x,z,yaw,move}=p.position??a.saved
   return {id:p.id,role,state,guard,rescue:rescues.get(p.id),
    ...(!tv&&{name:p.name,call,away:away!==undefined}),...(position&&{x,z,yaw,move})}
  })}
 }
 function live(p,now){
  const watch=watching.has(p.id)
  if(game&&p.online&&(watch||players.has(p.id)))return broadcast(now,watch)
 }
 const tvLive=now=>game?broadcast(now,true,true):undefined
 const inspect=()=>({...open(),...broadcast(ctx.now(),true)})

 function clear(){
  game=undefined
  players.clear()
  passed.clear()
  watching.clear()
  changed()
 }
 function reset(){
  clear()
  tvResult=preview=undefined
  history={}
  previous.clear()
 }
 function move(a,pos,now){
  room.field.move(a.p,'tag',pos)
  a.at=now
  a.budget=0
 }
 function restore(a){
  const {p,back}=a
  p.field.tool=back.tool
  if(!p.online)return
  let {zone,position}=back
  if((zone==='town'||zone==='yard')&&room.closedDistrict(position)){
   room.home(p,'경기 전 자리가 닫혀서 교실로 돌아왔어요.')
   return
  }
  if(position&&(zone==='town'||zone==='yard')&&!world.walkable(position.x,position.z,.2)){
   const near=world.nearest(position)
   if(!near){room.home(p,'내 자리로 돌아왔어요.');return}
   zone=world.inYard(near)?'yard':'town'
   position={...near,yaw:position.yaw}
  }
  room.field.move(p,zone,position)
  p.galleryFrom=back.galleryFrom
  p.sit=back.sit
 }
 function stop(a){
  a.help=undefined
  if(a.p.position)a.p.position.move=false
 }
 function remove(a,returning=true){
  players.delete(a.p.id)
  for(const b of players.values())if(b.help?.to===a.p.id)b.help=undefined
  if(returning)restore(a)
  changed()
 }
 function close(){
  const all=list()
  clear()
  for(const a of all)restore(a)
 }
 function syncDistricts(){
  if(tvResult&&closedArena(world,tvResult.data.arena)){tvResult=undefined;changed()}
  const area=closedArena(world,game?.arena)
  if(!area)return
  // 순서대로 퇴장시키면 마지막 술래가 나가는 순간 승패를 판정한다. 먼저 경기를 지운다.
  const all=list()
  clear()
  for(const {p,back} of all){
   p.field.tool=back.tool
   if(p.online)room.home(p,area.name+' 구역이 닫혀서 얼음땡을 정리하고 교실로 돌아왔어요.')
  }
 }
 function recall(){
  if(!game&&!tvResult)return
  const all=list()
  clear()
  tvResult=undefined
  if(room.s.mode==='recall')for(const a of all)if(a.p.online)room.home(a.p,'내 자리로 돌아왔어요.')
 }
 function finish(winner,now,reason){
  if(!running())return
  game.elapsed=Math.max(0,Math.min(clock(now),game.endsAt)-game.startsAt)
  game.phase='result'
  game.winner=winner
  game.reason=reason
  game.until=now+TAG.resultMs
  for(const a of players.values())stop(a)
  changed()
 }
 function pause(now){
  game.phase='paused'
  game.pausedAt=now
  for(const a of players.values())if(a.p.position)a.p.position.move=false
  changed()
 }
 function resume(now){
  const delta=now-game.pausedAt
  game.endsAt+=delta
  game.startsAt+=delta
  for(const a of players.values()){
   for(const key of ['guard','cooldown','boost','call'])if(a[key]!==undefined)a[key]+=delta
   if(a.help)a.help.at+=delta
   a.at=now
   a.budget=0
  }
  game.phase='play'
  game.pausedAt=undefined
  changed()
 }
 function assign(a){
  a.role='seeker'
  a.state='free'
  a.guard=a.boost=a.call=undefined
  stop(a)
  for(const b of players.values())if(b.help?.to===a.p.id)b.help=undefined
  history[a.p.id]=(history[a.p.id]??0)+1
  previous.add(a.p.id)
 }
 function settle(now){
  if(!running()||list().some(a=>a.away!==undefined))return
  const c=counts()
  if(!c.seekers){
   if(players.size<TAG.min){finish('void',now,'친구가 줄어서 이번 판은 여기서 마쳐요.');return}
   if(phase()==='play')pause(now)
   const ids=chooseSeekers(list().map(a=>({id:a.p.id,volunteer:a.volunteer})),history,previous)
   for(const id of ids)assign(players.get(id))
   return
  }
  const winner=tagWinner(c,left(now))
  if(winner)finish(winner,now)
 }
 function rescue(a,now){
  const b=players.get(a.help.to)
  if(!b||b.state!=='ice'||a.state!=='free'||a.away!==undefined||b.away!==undefined||
    dist(a.p.position,b.p.position)>TAG.rescueReach||!world.near(a.p.position,b.p.position)){
   a.help=undefined
   return
  }
  if(rescueProgress(a.help.at,now)<1)return
  b.state='free'
  b.guard=now+TAG.guardMs
  b.call=undefined
  b.at=now
  b.budget=0
  a.boost=now+1000
  a.rescues++
  game.rescues++
  game.last={kind:'rescue',by:a.p.name,to:b.p.name,at:now}
  for(const other of players.values())if(other.help?.to===b.p.id)other.help=undefined
  changed()
 }
 function tick(now){
  if(tvResult&&now>=tvResult.until){tvResult=undefined;changed()}
  if(game&&game.revision!==world.revision)syncDistricts()
  if(!game)return
  if(room.s.mode!=='free'){recall();return}
  if(phase()==='result'){
   if(now>=game.until){
    if(now<game.until+2000)tvResult={until:game.until+2000,data:open()}
    close()
   }
   return
  }
  if(game.revision!==world.revision){
   const report=check({arena:game.arena.id})
   if(!report.ok||JSON.stringify(report.arena.xy)!==JSON.stringify(game.arena.xy)||report.capacity<players.size){
    if(running())finish('void',now,'놀이터가 바뀌어서 경기를 마쳤어요.')
    else close()
    return
   }
   game.revision=world.revision
   game.arena=report.arena
   game.starts=report.starts
  }
  for(const a of players.values())if(a.away!==undefined&&now>=a.away+TAG.graceMs)remove(a)
  if(phase()==='ready'&&now>=game.startsAt){
   game.phase='play'
   for(const a of players.values())a.at=game.startsAt
   changed()
  }
  if(phase()==='play'){
   for(const a of players.values()){
    if(a.guard!==undefined&&now>=a.guard){a.guard=undefined;changed()}
    if(a.boost!==undefined&&now>=a.boost){a.boost=undefined;changed()}
    if(a.help&&a.help.at+TAG.rescueMs<=game.endsAt)rescue(a,Math.min(now,game.endsAt))
   }
  }
  settle(now)
 }
 function leave(p,why){
  if(why==='recall'&&room.s.mode!=='free'){if(game||tvResult)recall();return}
  const a=players.get(p.id)
  if(!a||p.zone!=='tag'){
   if(why==='offline'&&watching.delete(p.id))changed()
   return
  }
  if(why==='offline'){
   a.away=ctx.now()
   a.saved={...p.position,move:false}
   stop(a)
   for(const b of players.values())if(b.help?.to===p.id)b.help=undefined
   changed()
   return
  }
  if(why==='close'){close();return}
  remove(a,false)
  settle(ctx.now())
 }
 function rejoin(p,now){
  tick(now)
  const a=players.get(p.id)
  if(!a||a.away===undefined)return
  a.away=undefined
  move(a,a.saved,now)
  a.saved=undefined
 }

 function check({arena}){
  const id=typeof arena==='string'?arena:arena?.id
  const saved=ctx.layout().arenas.find(a=>a.id===id)
  if(!preview||revision!==world.revision||!saved||saved!==preview.arena){
   preview=checkArena(world,saved)
   revision=world.revision
  }
  return preview
 }
 function start(now){
  const all=list()
  if(all.length<TAG.min||all.some(a=>!a.p.online))return fail('접속한 친구가 4명 이상 모여야 해요.')
  const ids=chooseSeekers(all.map(a=>({id:a.p.id,volunteer:a.volunteer})),history,previous)
  previous.clear()
  for(const id of ids)assign(players.get(id))
  const positions=game.starts.map(point)
  const hunters=positions.splice(0,ids.length)
  for(const [i,id] of ids.entries())move(players.get(id),hunters[i],now)
  const distance=p=>Math.min(...hunters.map(q=>dist(p,q)))
  positions.sort((a,b)=>distance(b)-distance(a))
  for(const a of all)if(a.role==='runner')move(a,positions.shift(),now)
  game.phase='ready'
  game.startsAt=now+TAG.countMs
  game.endsAt=game.startsAt+game.minutes*60000
  changed()
 }
 function command(type,data,now){
  tick(now)
  if(type==='check')return check(data)
  if(type==='open'){
   if(room.s.mode!=='free')return fail('자유 활동 시간에 열 수 있어요.')
   if(game)return fail('지금 열린 경기를 먼저 마쳐 주세요.')
   const minutes=data.minutes===undefined?3:data.minutes
   if(!Number.isInteger(minutes)||minutes<1||minutes>5)return fail('1~5분 중에서 골라 주세요.')
   const report=check(data)
   if(!report.ok)return fail(report.errors[0].text)
   tvResult=undefined
   game={phase:'invite',id:randomUUID(),minutes,arena:report.arena,starts:report.starts,revision:world.revision,rescues:0}
   changed()
  }else if(type==='start'&&phase()==='invite')return start(now)
  else if(type==='cancel'&&phase()==='invite')close()
  else if(type==='pause'&&phase()==='play')pause(now)
  else if(type==='resume'&&phase()==='paused')resume(now)
  else if(type==='end'&&running())finish('void',now,'선생님이 경기를 마쳤어요.')
  else return fail('지금은 할 수 없어요. 경기 상태를 확인해 주세요.')
 }
 const teach={}
 for(const type of ['check','open','start','pause','resume','end','cancel']){
  teach['tag-'+type]=(data,now)=>command(type,data,now)??{ok:true}
 }
 function join(p,data,now){
  if(phase()!=='invite')return fail(game?'다음 판을 기다려요.':'아직 열린 경기가 없어요.')
  if(p.activity||p.zone==='puzzle'||p.zone==='tag')return fail('하던 활동을 마치고 참가해 주세요.')
  if(data.volunteer!==undefined&&typeof data.volunteer!=='boolean')return fail('술래 지원을 다시 골라 주세요.')
  if(players.size>=game.starts.length)return fail('자리가 다 찼어요. 다음 판을 기다려요.')
  const back={zone:p.zone,position:p.position,tool:p.field.tool,sit:p.sit,galleryFrom:p.galleryFrom}
  const a={p,back,volunteer:!!data.volunteer,role:'runner',state:'free',rescues:0}
  const start=game.starts.find(s=>list().every(b=>dist(point(s),b.p.position??b.saved)>=2))
  if(!start)return fail('친구들이 자리를 비우면 다시 참가해 주세요.')
  passed.delete(p.id)
  move(a,point(start),now)
  players.set(p.id,a)
 }
 function touch(a,data,now){
  if(a.role!=='seeker')return fail('술래만 터치할 수 있어요.')
  if(a.cooldown>now)return fail('잠깐 기다린 뒤 터치해요.')
  const {x,z,yaw}=data,from=a.p.position
  if(![x,z,yaw].every(Number.isFinite)||Math.abs(yaw)>Math.PI*2||dist(from,data)>1)return fail('자리를 확인하고 다시 터치해요.')
  a.cooldown=now+TAG.missMs
  changed()
  const targets=list().filter(b=>b.role==='runner'&&b.state==='free'&&b.away===undefined)
  targets.sort((b,c)=>dist(from,b.p.position)-dist(from,c.p.position))
  let reason
  for(const b of targets){
   const miss=touchReason(from,yaw,b.p.position,world.near)??(b.guard>now?'별빛이 친구를 지켜 줘요.':undefined)
   if(miss){reason??=miss;continue}
   a.cooldown=now+TAG.hitMs
   b.state='ice'
   b.guard=b.boost=undefined
   stop(b)
   game.last={kind:'freeze',by:a.p.name,to:b.p.name,at:now}
   settle(now)
   return {hit:b.p.id}
  }
  return fail(reason??'가까운 친구를 찾아봐요.')
 }
 function help(a,{to,on},now){
  if(a.role!=='runner'||a.state!=='free')return fail('움직일 수 있는 친구만 구할 수 있어요.')
  if(typeof on!=='boolean'||typeof to!=='string')return fail('도울 친구를 다시 골라 주세요.')
  if(!on){
   if(a.help?.to===to)a.help=undefined
   return
  }
  const b=players.get(to)
  if(!b||b.state!=='ice'||b.away!==undefined)return fail('얼음이 된 친구를 찾아봐요.')
  if(dist(a.p.position,b.p.position)>TAG.rescueReach)return fail('친구에게 더 가까이 가요.')
  if(!world.near(a.p.position,b.p.position))return fail('벽이 있어요.')
  if(a.help?.to!==to)a.help={to,at:now}
 }
 function action(type,p,data,now){
  tick(now)
  const a=players.get(p.id)
  if(type==='watch'){
   if(a||typeof data.on!=='boolean'||data.on&&!running())return fail('지금은 경기를 볼 수 없어요.')
   if(data.on)watching.add(p.id)
   else watching.delete(p.id)
   changed()
   return
  }
  if(!a){
   if(type==='join')return join(p,data,now)
   if(type==='pass'&&phase()==='invite'){passed.add(p.id);changed();return}
   return fail('먼저 경기에 참가해 주세요.')
  }
  if(p.zone!=='tag'||a.away!==undefined)return fail('경기로 돌아와 주세요.')
  if(type==='leave'){
   remove(a)
   settle(now)
   return
  }
  if(type==='volunteer'&&phase()==='invite'&&typeof data.on==='boolean'){
   a.volunteer=data.on
   changed()
   return
  }
  if(type==='rescue'&&data.on===false&&running())return help(a,data,now)
  if(phase()==='paused')return fail('잠깐 쉬고 있어요.')
  if(phase()!=='play'||now>=game.endsAt)return fail('지금은 경기 중이 아니에요.')
  if(type==='touch')return touch(a,data,now)
  if(type==='rescue')return help(a,data,now)
  if(type==='call'&&a.state==='ice'){
   if(a.call!==undefined&&a.call+TAG.callMs>now)return fail('잠시 뒤 다시 불러요.')
   a.call=now
   changed()
   return
  }
  return fail('지금은 할 수 없어요.')
 }
 const act={}
 for(const type of ['join','pass','volunteer','leave','touch','rescue','call','watch']){
  act['tag-'+type]=(p,data,now)=>action(type,p,data,now)
 }

 function position(p,v,now){
  const a=players.get(p.id)
  if(!a)return
  tick(now)
  if(!players.has(p.id)||v.warp!==p.warp)return false
  const from=p.position,d=dist(from,v)
  const locked=phase()!=='invite'&&phase()!=='play'||a.state==='ice'||phase()==='play'&&now>=game.endsAt
  const dt=Math.max(0,now-a.at)
  const speed=tagSpeed(a.role,a.boost>now)*1.25
  const budget=Math.min(.32*speed,a.budget+dt*speed/1000)
  const steps=Math.ceil(d/.1)
  let valid=!locked&&d<=budget+1e-6&&Math.abs(v.yaw)<=Math.PI*2&&!v.act
  for(let i=1;valid&&i<=steps;i++){
   const x=from.x+(v.x-from.x)*i/steps,z=from.z+(v.z-from.z)*i/steps
   valid=insidePoly(game.arena.xy,x,z)&&!world.road(x,z)
  }
  if(!valid||!world.clear(from,v,.2)){
   if(d>0||v.move)move(a,from,now)
   return false
  }
  a.at=now
  a.budget=budget-d
  if(a.help){
   const to=players.get(a.help.to)?.p.position
   if(!to||dist(v,to)>TAG.rescueReach||!world.near(v,to))a.help=undefined
  }
  return true
 }
 return {open,mine,desk,live,tvLive,inspect,teach,act,tick,leave,reset,position,rejoin,recall,syncDistricts,
  archive:()=>({history,previous:[...previous]}),
  load(data){history=data.history;previous=new Set(data.previous)},
  tvOpen:()=>tvResult?.data??open(),has:p=>players.has(p.id)}
}
