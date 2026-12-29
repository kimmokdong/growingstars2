import {randomUUID} from 'node:crypto'

const fail=reason=>({ok:false,reason})
const routes=['left','right']

export function create({room,world,log}){
 const runs=new Map(),records=new Map(),returning=new Map()
 const current=p=>{
  const run=runs.get(p.id)
  return run&&p.zone==='puzzle'&&p.activity?.site==='paths'&&p.activity.id===run.id?run:null
 }
 const closed=run=>run&&(run.zone==='town'||run.zone==='yard')&&room.closedDistrict(run.position)
 function syncDistricts(){
  for(const [id,run] of returning)if(closed(run))returning.delete(id)
  for(const [id,run] of runs){
   const area=closed(run)
   if(area)room.home(room.pupil(id),area.name+' 구역이 닫혀서 모험을 정리하고 교실로 돌아왔어요.')
  }
 }
 function restore(p,run){
  runs.delete(p.id)
  if(closed(run))return room.home(p,'출발한 구역이 닫혀서 교실로 돌아왔어요.')
  let {zone,position}=run
  if(position&&(zone==='town'||zone==='yard')&&!world.walkable(position.x,position.z,.2)){
   position=world.nearest(position)
   if(!position)return room.home(p,'가까운 길이 없어 내 자리로 돌아왔어요.')
   zone=world.inYard(position)?'yard':'town'
  }
  room.field.move(p,zone,position)
  p.sit=run.sit
 }
 function leave(p,why){
  const run=runs.get(p.id)
  runs.delete(p.id)
  returning.delete(p.id)
  if(why==='offline'&&run)returning.set(p.id,run)
  if(why==='close'&&run)restore(p,run)
 }
 function reopen(p){
  const run=runs.get(p.id)??returning.get(p.id)
  if(!run)return false
  returning.delete(p.id)
  if(room.s.mode!=='free'){
   runs.delete(p.id)
   // 5.5초 접속 유예 중이면 여전히 모험 안에 있다. 복귀가 취소돼도 빈 모험에 남기지 않는다.
   if(p.zone!=='puzzle')return false
   room.field.move(p,'class',null)
   return true
  }
  restore(p,run)
  return true
 }
 function start(p,data,now){
  if(!room.s.enabled.quest)return fail('지금은 학용품 모험이 닫혀 있어요.')
  if(p.activity||runs.has(p.id))return fail('먼저 지금 활동을 마쳐요.')
  if(data.last!==undefined&&typeof data.last!=='boolean')return fail('시작할 구간을 다시 골라요.')
  if(!['class','hall','town','yard'].includes(p.zone))return fail('교실이나 동네에서 시작해요.')
  if(closed(p))return fail('열린 구역에서 모험을 시작해요.')
  const previous=records.get(p.id)
  const last=data.last===true
  if(last&&(!previous||data.run!==previous.run))return fail('완주 기록을 다시 확인해 주세요.')
  const id=randomUUID()
  const run={id,started:now,last,zone:p.zone,position:p.position,sit:p.sit}
  room.field.move(p,'puzzle',null)
  runs.set(p.id,run)
  p.activity={item:'quest',site:'paths',id,started:now}
  log(p,'학급문고 모험 시작','quest')
  return {run:id,started:now,last}
 }
 function finish(p,data,now){
  const run=current(p)
  if(!run||data.run!==run.id||!room.s.enabled.quest||closed(run))return fail('지금 모험의 기록을 확인해 주세요.')
  const {seconds,retries,tools,route}=data
  const elapsed=(now-run.started)/1000
  if(!Number.isFinite(seconds)||seconds<(run.last?1.5:5)||seconds>elapsed+.75||elapsed-seconds>10)
   return fail('걸린 시간을 다시 확인해 주세요.')
  if(!routes.includes(route)||!Number.isSafeInteger(retries)||retries<0||retries>seconds*2||
   !Number.isSafeInteger(tools)||tools<(run.last?2:5)||tools>seconds*12)
   return fail('완주 기록을 다시 확인해 주세요.')
  const fresh=!p.bag.includes('quest')
  if(fresh)p.bag.push('quest')
  const previous=records.get(p.id)
  const best=run.last?previous?.lastBest:previous?.best
  const paths=[...new Set([...(previous?.paths??[]),route])]
  const record={run:run.id,seconds,retries,tools,route,last:run.last,previous:best,paths,fresh,
   best:run.last?previous?.best:Math.min(best??Infinity,seconds),
   lastBest:run.last?Math.min(best??Infinity,seconds):previous?.lastBest}
  records.set(p.id,record)
  p.completedRun=run.id
  restore(p,run)
  log(p,'학급문고 모험 완료','quest','완주 배지')
  return {record}
 }
 function quit(p,data){
  const run=current(p)
  if(!run||data.run!==undefined&&data.run!==run.id)return fail('지금 모험을 확인해 주세요.')
  restore(p,run)
  log(p,'학급문고 모험 정리','quest')
  return {}
 }
 return {
  archive:()=>[...records],
  load(rows){for(const [id,record] of rows)records.set(id,record)},
  act:{'puzzle-start':start,'puzzle-finish':finish,'puzzle-leave':quit},
  mine(p){
   const run=current(p)
   return {last:run?.last,record:records.get(p.id)}
  },
  leave,reopen,syncDistricts,
  reset(){runs.clear();records.clear();returning.clear()}
 }
}
