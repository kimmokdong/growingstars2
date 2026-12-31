import {supplyReward,workPlot} from './schoolPlot.mjs'
import {randomUUID} from 'node:crypto'
import {lakeSpots} from '../src/town/lakePlan.ts'
import {cardLight,cardIds,cardSite} from '../src/field/shared/lakeCards.ts'
import {garden,schoolDay,steps,levelOf,missions,gardenNames} from '../src/field/shared/garden.ts'

const prompt='오늘 새로 발견한 것 하나와 궁금해진 점을 적어 보세요.'
export const newCampus=now=>({points:0,day:schoolDay(now),question:prompt})
export const newJournal=()=>({xp:0,stamps:[],mission:null,complete:false,notes:[]})

// 날짜가 바뀌어도 누적 성장, 역할 배정, 이전 일기와 반의 풍경은 그대로 둔다.
export function nextDay(s,now){
 const day=schoolDay(now)
 if(s.campus.day>=day)return false
 s.campus.day=day
 s.campus.question=prompt
 for(const p of s.pupils){
  p.checked=false
  const j=p.journal
  j.stamps=[];j.complete=false;j.mission=null
 }
 return true
}
export function campusView({points,day,question}){
 const stage=steps.findLastIndex(min=>points>=min)
 return {stage,points,goal:steps[stage+1]??steps[3],day,question}
}
export function personalView(j){
 const {xp,mission,complete,stamps,notes}=j
 const level=levelOf(xp)
 const {seeds:oldTickets,...plot}=j.plot??{}
 return {xp,level,next:level<10?level*10:0,mission,complete,stamps,tended:stamps.includes('tend'),notes:notes.slice(0,14),walks:j.walks??[],cards:j.cards??[],plot:j.plot&&plot}
}
export function reviews(s){
 return s.pupils.flatMap(p=>p.journal.notes.filter(n=>!n.checked||n.day===s.campus.day)
  .map(n=>({...n,student:p.id,...(n.card?{art:p.journal.cards?.find(item=>item.id===n.card)}:{})}))).sort((a,b)=>b.day.localeCompare(a.day))
}
function grow(room,amount){
 const c=room.s.campus,was=campusView(c).stage
 c.points+=amount
 const {stage}=campusView(c)
 if(stage>was)room.log(null,'우리 반 정원 · '+gardenNames[stage],'campus')
}
function complete(room,p){
 const j=p.journal,mission=missions.find(m=>m.id===j.mission)
 if(!j.complete&&mission?.tasks.some(key=>j.stamps.includes(key))){
  j.complete=true;j.xp+=3
  grow(room,1)
  room.log(p,mission.name+' 임무 완료','campus')
 }
}
// 일과별 첫 성공만 인정한다. 서버에서 판정된 사건과 같은 변경 안에서 기록한다.
export function earn(room,p,stamp){
 const j=p.journal
 if(j.stamps.includes(stamp))return false
 j.stamps.push(stamp)
 supplyReward(room,p,stamp)
 j.xp+=stamp==='role'?3:2
 if(['sort','tend','donate','observe','diary'].includes(stamp))grow(room,1)
 complete(room,p)
 return true
}
export function fieldSuccess(room,p,type,result){
 if(!result.ok)return false
 switch(type){
  case 'donate':return earn(room,p,'donate')
  case 'terrarium-observe':return result.seen?earn(room,p,'observe'):false
  case 'litter-sort':return earn(room,p,'sort')
  case 'finder-dig':return earn(room,p,'dig')
  case 'puzzle-finish':return earn(room,p,'quest')
  default:return false
 }
}
const trim=(x,max)=>typeof x==='string'&&x.length<=max?x.replace(/[\u0000-\u001f\u007f]+/g,' ').trim():''
export function campusStudent(room,p,type,data,need){
 if(type==='school-plot')return workPlot(room,p,data,need,earn)
 const s=room.s,c=s.campus,j=p.journal
 need(s.mode==='free','교실로 모이는 중이에요.')
 need(!p.activity,'진행 중인 활동을 먼저 마쳐 주세요.')
 switch(type){
  case 'lake-card':
  case 'lake-visit':{
   const keeping=type==='lake-card'
   if(keeping)need(cardIds.includes(data.card),'그림에서 발견한 것을 골라 주세요.')
   const site=keeping?cardSite(data.card):data.site
   const spot=lakeSpots.find(q=>q.id===site),pos=p.position
   need(s.enabled.explore,'지금은 탐험이 닫혀 있어요.')
   need(room.persistent&&p.zone==='town','호수공원에서 관찰해요.')
   need(spot&&pos&&Math.hypot(pos.x-spot.x,pos.z-spot.z)<=spot.radius+.45,'관찰 지점 가까이에서 다시 시도해요.')
   need(!room.closedDistrict(pos)&&!room.closedDistrict(spot),'지금은 이 산책 구역이 닫혀 있어요.')
   if(keeping){
    need(j.walks?.includes(site),'먼저 풍경을 관찰하고 산책 도장을 받아요.')
    const cards=j.cards??=[]
    if(cards.some(card=>card.id===data.card))return false
    cards.unshift({id:data.card,day:c.day,season:s.season,light:cardLight(room.now,s.weather,s.season)})
    return true
   }
   const firstToday=earn(room,p,'lake')
   const visits=j.walks??=[]
   if(visits.includes(spot.id))return firstToday
   visits.push(spot.id)
   room.log(p,spot.name+' 산책 도장','campus')
   return true
  }
  case 'tend':{
   const pos=p.position
   need(s.enabled.life,'지금은 생활 활동이 닫혀 있어요.')
   need(p.zone==='town','교문 앞 정원에서 돌봐 주세요.')
   need(pos&&Math.hypot(pos.x-garden.x,pos.z-garden.z)<=garden.radius+.45,'교문 앞 꽃밭에 조금 더 가까이 다가가요.')
   need(!room.closedDistrict(pos)&&!room.closedDistrict(garden),'지금은 정원 구역이 닫혀 있어요.')
   if(!earn(room,p,'tend'))return false
   room.log(p,'꽃밭에 물을 주었어요','campus')
   return true
  }
  case 'mission':{
   need(c.day===data.day,'오늘의 교실을 다시 열어 주세요.')
   need(missions.some(m=>m.id===data.mission),'임무를 다시 골라 주세요.')
   if(j.mission===data.mission)return false
   need(!j.complete,'오늘의 임무를 이미 마쳤어요.')
   j.mission=data.mission
   complete(room,p)
   return true
  }
  case 'diary':{
   need(p.zone==='class','교실에서 기록을 남겨 주세요.')
   need(data.day===c.day,'날짜가 바뀌었어요. 오늘의 질문을 다시 확인하세요.')
   const text=trim(data.text,180)
   need(text.length>=2,'두 글자 이상 180자 안에서 적어 주세요.')
   const old=j.notes[0]?.day===c.day?j.notes[0]:null
   need(!old?.checked,'이미 선생님이 확인한 기록이에요.')
   need((old?.id??null)===(data.id??null)&&data.question===(old?.question??c.question),'질문이나 기록이 바뀌었어요. 다시 열어 확인해 주세요.')
   const card=data.card===undefined?old?.card:data.card??undefined
   need(card===undefined||j.cards?.some(x=>x.id===card),'내 엽서첩에서 그림을 다시 골라 주세요.')
   if(old?.text===text&&old?.card===card)return false
   const note={id:randomUUID(),day:c.day,text,question:data.question,checked:false,reply:''}
   if(card)note.card=card
   if(old)j.notes[0]=note
   else j.notes.unshift(note)
   earn(room,p,'diary')
   room.log(p,old?'하루 기록 수정':'하루 기록 제출','campus')
   return true
  }
 }
}
export function campusTeacher(room,type,data,need){
 const s=room.s
 switch(type){
  case 'question':{
   const question=trim(data.question,96)
   need(question&&data.day===s.campus.day,'오늘의 질문을 96자 안에서 작성해 주세요.')
   if(s.campus.question===question)return false
   s.campus.question=question
   room.log(null,'오늘의 질문 변경','campus')
   return true
  }
  case 'review':{
   const ids=data.ids,reply=trim(data.reply??'',80)
   need(Array.isArray(ids)&&ids.length>0&&ids.length<=s.pupils.length&&new Set(ids).size===ids.length,'확인할 기록을 1~'+s.pupils.length+'개 골라 주세요.')
   need(!data.reply||reply,'답장은 80자 이내로 적어 주세요.')
   const pending=[]
   for(const p of s.pupils){
    if(p.empty)continue
    for(const n of p.journal.notes)if(ids.includes(n.id)&&!n.checked){
     const text=data.replies?.[n.id]??reply
     need(text===''||trim(text,80),'답장은 80자 이내로 적어 주세요.')
     pending.push([p,n,trim(text,80)])
    }
   }
   // 검토 중 수정된 원고를 실수로 승인하지 않는다.
   need(pending.length===ids.length,'제출 내용이 달라졌어요. 목록을 다시 확인해 주세요.')
   for(const [p,n,message] of pending){
    n.checked=true;n.reply=message;p.journal.xp+=1
    room.log(p,'하루 기록 확인','campus')
   }
   return true
  }
 }
}
