import {dist} from '../../src/town/map.ts'
import {newBook,nextStep,trailRange,trails,trees,minuteText,trailRound,clawMarks} from '../../src/field/shared/outings.ts'

export const book=p=>p.field.outings??=newBook()

export function create(ctx){
 const {world,room}=ctx
 if(!world.boundary)return {}
 function nearby(p,q,r){
  return p.online&&!p.activity&&p.zone==='town'&&p.position?.warp===p.warp&&
   dist(p.position,q)<=r&&!world.ground.closedAt(q.x,q.z)&&world.near(p.position,q)
 }
 function read(p,{site,answer}){
  const trail=trails.find(t=>t.steps.some(s=>s.id===site))
  if(!room.s.enabled.explore||!trail)return {ok:false,reason:'탐험이 쉬는 중이에요.'}
  const b=book(p),day=ctx.day(),i=nextStep(b,trail.id,day)
  const step=trail.steps[i]
  if(!step||step.id!==site||!nearby(p,step,trailRange+.25))return {ok:false,reason:'수첩에 표시된 다음 흔적 가까이에서 살펴봐요.'}
  const row=b.trails[trail.id]??={step:0,round:0}
  const last=i===trail.steps.length-1
  if(last){
   if(answer!==trailRound(trail,row.round).answer)return {ok:false,reason:'앞에서 모은 단서를 다시 살펴봐요.'}
   row.round++
   row.day=day
   row.step=0
   ctx.earn(p,'explore')
   ctx.log(p,trail.name+' · '+trail.prize+' 완성','explore')
  }else row.step++
  ctx.changed()
  return {done:last,round:row.round}
 }
 function lure(p,{home},now){
  const h=trees(ctx.layout().habitats).find(h=>h.id===home)
  if(!room.s.enabled.life||p.field.tool!=='net'||!h)return {ok:false,reason:'참나무 앞에서 잠자리채를 들어요.'}
  const [x,z]=h.center
  // 줄기 중심은 충돌 구역이므로 학생 쪽 껍질을 검사한다.
  const a=Math.atan2(p.position?.x-x,p.position?.z-z)
  if(!nearby(p,{x:x+.72*Math.sin(a),z:z+.72*Math.cos(a)},2.1))return {ok:false,reason:'수액 자국에 더 가까이 가요.'}
  const {until}=book(p)
  if(until.trees>now)return {ok:false,reason:'참나무가 쉬고 있어요. '+minuteText(until.trees,now)+'에 돌아와요.'}
  until['lure-'+home]=now+90000
  ctx.changed()
  return {}
 }
 function track(p,{site}){
  const mark=clawMarks.find(m=>m.id===site)
  if(!room.s.enabled.battle||ctx.layout().battle.id!=='saeam-woods'||p.field.tool!=='weapon'||!mark||!nearby(p,mark,trailRange+.25))
   return {ok:false,reason:'학용품 무기를 들고 집게 자국 가까이 가요.'}
  const marks=book(p).tracks??=[]
  if(!marks.includes(site)){marks.push(site);ctx.changed()}
  return {next:clawMarks.find(m=>!marks.includes(m.id))?.name}
 }
 return {act:{'trail-read':read,'tree-lure':lure,'track-clip':track},mine:p=>book(p)}
}
