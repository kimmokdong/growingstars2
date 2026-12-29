import {count} from '../src/field/shared/crops.ts'
import {plotCrops,cropPlan,supplies,freeSeed,canSize,freshPlot,needs} from '../src/field/shared/plotPlan.ts'
import {atPlotSite} from '../src/field/shared/plotSites.ts'
import {schoolDay} from '../src/field/shared/garden.ts'

// 친구에게는 모형과 단계만. 관찰 글, 물 준 날짜, 재료와 씨앗은 개인 기록이다.
export function publicPlots(pupils){
 const out={}
 for(const p of pupils){
  const a=p.journal.plot?.plant
  if(a)out[p.id]={crop:a.crop,path:a.path,stage:a.stage}
 }
 return out
}
const validLook=a=>{
 const c=plotCrops.get(a?.crop)
 return !!c&&Number.isInteger(a.path)&&a.path>=0&&a.path<c.paths.length&&Number.isInteger(a.stage)&&a.stage>=1&&a.stage<=count(c)
}
export function validPlot(v,day){
 const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d<=day&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().startsWith(d)
 if(!v||![v.revision,v.seeds,v.water,v.harvests].every(n=>Number.isSafeInteger(n)&&n>=0)||v.water>canSize||
  v.item!==undefined&&!(typeof v.item==='string'&&Object.hasOwn(supplies,v.item))||[v.rewardDay,v.lastWater].some(d=>d!==undefined&&!date(d)))return false
 if(!Array.isArray(v.album)||v.album.length>40||!v.album.every(a=>validLook(a)&&date(a.day)&&
  (a.note===undefined||typeof a.note==='string'&&a.note.length<=100)))return false
 if(v.plant===undefined)return true
 const a=v.plant,last=v.album[0]
 if(!validLook(a)||!last||last.stage!==a.stage||last.crop!==a.crop||last.path!==a.path||
    typeof a.applied!=='boolean'||!Array.isArray(a.dates))return false
 const rule=cropPlan(plotCrops.get(a.crop),a.path),t=rule.steps[a.stage-1]
 if(!t)return !a.applied&&!a.dates.length
 return (!a.applied||!!t.item)&&a.dates.length<=t.times&&
  (a.dates.length<t.times||!!t.item&&!a.applied)&&
  (!a.dates.length||a.dates.at(-1)===v.lastWater)&&a.dates.every((d,i)=>date(d)&&d>=last.day&&
    (!i||Date.parse(d)-Date.parse(a.dates[i-1])>=rule.interval*86400000))
}
function record(v,day){
 const {crop,stage,path}=v.plant
 v.album.unshift({crop,stage,path,day})
 if(v.album.length>40)v.album.pop()
}
export function seedReward(room,p,stamp){
 if(!room.persistent||!['tend','life','lake','sort','explore','observe','donate'].includes(stamp))return
 const v=p.journal.plot??=freshPlot()
 if(v.rewardDay!==room.s.campus.day){
  v.seeds++;v.rewardDay=room.s.campus.day;v.revision++
 }
}
export function workPlot(room,p,d,need,earn){
 const {day}=room.s.campus,v=p.journal.plot??freshPlot()
 need(room.persistent&&room.s.mode==='free'&&room.s.enabled.life&&p.zone==='yard'&&!p.activity,'저장 학급의 자유 활동 시간에 운동장으로 나와 주세요.')
 need(p.id===d.owner,'내 텃밭만 돌볼 수 있어요.')
 need(day===schoolDay(room.now)&&d.day===day&&d.revision===v.revision,'날짜나 텃밭이 바뀌었어요. 다시 확인해 주세요.')
 const site=p.position&&atPlotSite(p.position)
 const required=d.action==='fill'?'tap':d.action==='take'?'toolshed':'farm'
 need(site?.id===required&&!room.closedDistrict(p.position)&&!room.closedDistrict(site),'해당 장소 가까이에서 다시 시도해 주세요.')
 const a=v.plant
 switch(d.action){
  case 'fill':
   need(v.water<canSize,'물뿌리개가 가득 찼어요.')
   v.water=canSize
   break
  case 'take':
   need(typeof d.item==='string'&&Object.hasOwn(supplies,d.item)&&v.item!==d.item,'재료를 다시 골라 주세요.')
   v.item=d.item
   break
  case 'sow':{
   const c=plotCrops.get(d.crop)
   need(!a&&c&&Number.isInteger(d.path)&&d.path>=0&&d.path<c.paths.length,'빈 밭에 심을 씨앗을 다시 골라 주세요.')
   const index=p.field?.study?.seeds.indexOf(c.id)??-1
   if(index>=0)p.field.study.seeds.splice(index,1)
   else if(!freeSeed(c)){
    need(v.seeds>0,'오늘의 자연 활동으로 씨앗을 받아요.')
    v.seeds--
   }
   v.plant={crop:c.id,path:d.path,stage:1,dates:[],applied:false}
   record(v,day)
   break
  }
  case 'note':{
   const text=typeof d.text==='string'&&d.text.length<=100&&d.text.replace(/[\u0000-\u001f\u007f]/g,' ').trim()
   need(a&&text,'관찰한 모습을 100자 안에서 적어 주세요.')
   // 물을 쉴 때도 직접 관찰한 내용을 남기면 같은 돌봄 도장을 준다. 성장은 물·재료로만 판정한다.
   const rest=needs(v,day)
   if(!rest.done&&rest.remaining>0&&text.length>=4&&v.album[0].note!==text)earn(room,p,'plot')
   v.album[0].note=text
   break
  }
  case 'harvest':
   need(a&&needs(v,day).done,'마지막 단계가 되면 수확할 수 있어요.')
   delete v.plant
   v.harvests++
   break
  case 'water':
  case 'apply':{
   need(a,'먼저 씨앗을 심어 주세요.')
   const {done,waterDue,remaining,item}=needs(v,day)
   need(!done,'다 자랐어요. 관찰하고 수확해 보세요.')
   if(d.action==='water'){
    need(waterDue&&remaining===0,'오늘은 물이 더 필요하지 않아요.')
    need(v.water>0,'운동장 급수대에서 물을 떠 와요.')
    v.water--;v.lastWater=day;a.dates.push(day)
   }else{
    need(item&&v.item===item,'지금 필요한 재료를 확인해 주세요.')
    a.applied=true;delete v.item
   }
   const next=needs(v,day)
   if(!next.waterDue&&!next.item){
    a.stage++;a.dates=[];a.applied=false
    record(v,day)
    room.log(p,next.c.name+' · 학교 텃밭 '+a.stage+'단계','campus')
   }
   earn(room,p,'plot')
   break
  }
  default:need(false,'알 수 없는 텃밭 행동이에요.')
 }
 v.revision++
 p.journal.plot=v
 return true
}
