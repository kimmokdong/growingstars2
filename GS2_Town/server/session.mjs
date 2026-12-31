import { randomUUID } from 'node:crypto'
import {publicPlots} from './schoolPlot.mjs'
import {Field} from './field/index.mjs'
import {newCampus,newJournal,nextDay,earn,personalView,campusView,reviews,campusStudent,campusTeacher} from './campus.mjs'
import {levelOf} from '../src/field/shared/garden.ts'
import {questionFor,seasonFor} from '../src/field/shared/questions.ts'
import {validDeskStyle} from '../src/field/shared/deskStyle.ts'
import {beginTyping,validTypingFinish} from '../src/field/shared/typing.ts'
import {people,motions,sameZone} from '../src/field/shared/people.ts'
import {closedDistrict,districts} from '../src/field/shared/districts.ts'
import {makeGround} from '../src/field/shared/ground.ts'
import {at,brookDeck,dist} from '../src/town/map.ts'
import {book as outing} from './field/outings.mjs'
import {recordCapture} from '../src/field/shared/study.ts'
import {activeSample,activeSamples} from '../src/field/shared/specimens.ts'
import {fishName,fishBook,hook} from '../src/river/species.ts'
import {arenaRest,deckKey,minutes,minuteText,owlClearing} from '../src/field/shared/outings.ts'

export const activities=['life','explore','quest','battle','fish']
export const arenas=['arena1','arena2','arena3','arena4','arena5']
export const views=Array.from({length:11},(_,i)=>'P'+(i+1))
export const riverFish=fishBook.map(f=>f.id)
const names=['한별','보라','하늘','새봄','은하','솔빛','해든','새나','누리','아라','다온','이든','나래','가람','소율','나린','다솔','이안','나온','지호','여름','유주','라온','시우']
const roles=['창가 식물 돌봄','학급문고 정리','오늘의 날짜','칠판 지우기','환기 도우미','분리수거','학습 준비물','학급 소식 안내']
const indoorParent={hall:'class',lab:'hall',gym:'hall',yard:'hall',town:'yard'}
const zones=['class',...Object.keys(indoorParent),'gallery']
const seasons={spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'}
const activityName={life:'곤충 관찰',explore:'동네 탐험',quest:'도구 모험',battle:'방해꾼 전투',fish:'소리천 낚시'}
const itemName={life:'곤충 장식',explore:'동네 엽서',quest:'완주 배지',battle:'방해꾼 모형',fish:'물결 유리병'}
const locationName={class:'우리 교실',hall:'복도·현관',lab:'컴퓨터실',gym:'실내체육관',yard:'운동장',town:'동네',gallery:'반 전시관'}
export {people}
const avatarCounts={type:2,face:6,eyes:6,brows:5,nose:4,mouth:5,hair:16,skin:6,hairColor:8,eyeColor:6,top:12,bottom:4,shoes:4,bag:5,weapon:3,topColor:8,bagColor:8,bottomColor:8,shoesColor:8}
const choices=(v,list)=>{if(!list.includes(v))throw new ActionError('선택할 수 없는 값이에요.');return v}
export class ActionError extends Error {}
const need=(ok,reason)=>{if(!ok)throw new ActionError(reason)}
const lookHint='자유 활동 때 모습을 바꿀 수 있어요.'
function clean(s,n=80,allowBlank=false){
 need(typeof s==='string','내용을 입력해 주세요.')
 const text=s.replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,n)
 need(allowBlank||text.length,'내용을 입력해 주세요.')
 return text
}
function appearance(input){
 const out={}
 for(const [key,count] of Object.entries(avatarCounts)){
  // 시연 세션을 다시 열거나 이전 형식의 선택값을 보내도 전신 기본 피부색은 동일하다.
  if(key==='skin'){out.skin=1;continue}
  const v=input?.[key]
  if((key==='bottomColor'||key==='shoesColor')&&v===undefined)continue
  const dye=key.endsWith('Color')&&key!=='eyeColor'&&v>=256&&v<256+0x1000000
  need(Number.isInteger(v)&&v>=0&&(v<count||dye),'외모 선택을 다시 확인해 주세요.')
  out[key]=v
 }
 return out
}
function photo(s){
 need(typeof s==='string'&&s.length<140000&&/^data:image\/(jpeg|webp);base64,[a-zA-Z0-9+/=]+$/.test(s),'사진을 다시 찍어 주세요.')
 return s
}
const schedule=()=>[
 ['09:00','09:40','국어','국어책과 독서 노트'],['09:50','10:30','수학','수학 익힘과 자'],['10:40','11:20','과학','탐구 노트와 필기도구'],
 ['11:30','12:10','체육','운동화와 물병'],['12:10','13:10','점심','수저와 양치 도구'],['13:10','13:50','미술','색연필과 스케치북'],['14:00','14:40','창체','모둠 활동지'],
].map(([start,end,subject,bring])=>({start,end,subject,bring}))
function initial(now,lab=false,roster=names){
 const pupils=roster.map((name,i)=>({
  id:'s'+String(i+1).padStart(2,'0'),name,simulation:!lab&&i>=1&&i<5,
  joined:false,online:false,look:null,zone:'class',sit:false,activity:null,
  field:{tool:'weapon'},warp:0,journal:newJournal(),
  role:roles[i%roles.length],checked:false,note:'',bag:[],photos:{},battleLog:{},catchBook:{},display:lab||i===0||i>=5&&i<12?null:['plant','books','star',null][i%4],
  samples:{life:[],fish:[],battle:[]},featured:null,galleryFrom:null,exhibitPoint:null,at:now,position:null,returnNo:0,latest:'접속 전'
 }))
 return {
  epoch:randomUUID(),rev:0,season:'spring',at:now,mode:'free',until:0,returnAt:0,campus:newCampus(now),board:'오늘 발견한 작은 이야기를 교실 뒤 전시대에 모아 보세요.',
  broadcast:null,program:'auto',layout:'pairs',timetable:schedule(),seats:pupils.map(p=>p.id),
  enabled:Object.fromEntries(activities.map(k=>[k,true])),pupils,shares:[],logs:[],previousLayout:null,
  menu:'현미밥 · 미역국 · 닭갈비 · 배추김치 · 귤',weather:'맑음 · 낮 18℃',
 }
}
const owns=(p,item)=>p.bag.includes(item)
// 예전 전시물은 원본에 보존하되, 공유 자리를 막거나 빈 기념품으로 보이지 않게 한다.
const currentShare=row=>activeSample(row.item,row.item==='life'?row.variant:row.fish)
const deskItem=p=>activeSample(p.display,p.featured)?p.display:null
const bagItems=p=>p.bag.filter(item=>item!=='life'&&item!=='fish'||p.samples[item]?.some(key=>activeSample(item,key)))
// 같은 도감 ID에 여러 장소가 있는 경우 시작한 지점을 소집·구역 폐쇄·완료까지 유지한다.
const sites=new WeakMap()
const activitySite=run=>sites.get(run)??at(run.site)
function allowSite(room,p,point){
 if(!room.persistent)return
 need(point?.stop!=='bus6','운정 지도 안의 활동 지점을 골라 주세요.')
 need(!room.closedDistrict(p.position)&&!room.closedDistrict(point),'닫힌 구역에서는 활동할 수 없어요.')
}
import {trafficRoad} from '../src/field/shared/traffic.ts'
export class Classroom {
 constructor(now=Date.now(),lab=false,world,options){
  this.now=now
  this.lab=lab;this.s=initial(now,lab,options?.roster);this.events=new Map();this.greetings=new Map();this.seq=0;this.beforeRecall=null
  this.field=new Field(this,world,options)
  this.districtAccess=this.field.world.layout.closedDistricts??[]
 }
 roster(rows){
  if(this.size===undefined){
   const s=this.s
   s.layout='pairs';s.seats=s.pupils.map(p=>p.id);s.previousLayout=null
   nextDay(s,this.now)
   s.program='auto';s.menu='';s.weather=''
   s.season=seasonFor(s.campus.day)
   s.campus.question=questionFor(s.campus.day)
   const world=this.field.world
   if(world.layout.closedDistricts?.length)world.setAccess([],world.revision)
  }
  this.size=rows.length
  for(const p of this.s.pupils){
   const row=rows.find(r=>r.slot===p.id)
   p.empty=!row
   p.name=row?.nickname??'빈자리'
   if(p.empty)this.disconnect(p.id)
  }
  this.changed(Date.now())
 }
 accepts(id){return this.lab?this.s.pupils.some(p=>!p.empty&&p.id===id):people.includes(id)}
 pupil(id){
  const p=this.s.pupils.find(x=>x.id===id)
  need(!!p,'가상 학급에 없는 학생이에요.')
  return p
 }
 log(person,text,kind='class',detail=''){
  const record={id:this.s.epoch+'-'+(++this.seq),ts:this.now,student:person?.id??null,zone:person?.zone??null,kind,text,detail}
  this.s.logs.unshift(record)
  if(this.s.logs.length>240)this.s.logs.length=240
  if(person){person.latest=text;person.at=this.now}
 }
 changed(now){this.s.at=now;this.s.rev++}
 friends(){
  const joined=this.s.pupils.some(p=>p.online&&!p.simulation)
  for(const p of this.s.pupils.filter(p=>p.simulation)){
   p.online=joined;p.joined=joined;p.zone='class';p.sit=joined
   p.latest=joined?'교실에서 생활 중':'접속 전'
  }
 }
 disconnect(who,now=Date.now()){
  const p=this.pupil(who)
  if(!p.online)return false
  this.now=now;this.field.leave(p,'offline')
  p.online=false;p.sit=false;p.activity=null;p.zone='class';p.position=null;p.galleryFrom=null;p.warp++
  this.log(p,'접속 종료','presence');this.friends();this.changed(now)
  return true
 }
 home(p,reason){
  this.field.leave(p,'recall')
  p.zone='class';p.activity=null;p.sit=false;p.position=null;p.galleryFrom=null;p.returnNo++;p.warp++
  this.log(p,reason,'return')
 }
 closedDistrict(point){
  if(this.persistent&&point)return closedDistrict(this.field.world.layout.closedDistricts,point.x,point.z)
 }
 syncDistricts(){
  const next=this.field.world.layout.closedDistricts??[]
  const changed=districts.filter(d=>this.districtAccess.includes(d.id)!==next.includes(d.id))
  this.districtAccess=next
  if(!changed.length)return
  // 먼 권역의 설정 변경으로 학교 앞에서 조준한 곤충이나 전투의 공격 예고를 초기화하지 않는다.
  const {closedAt:affected}=makeGround({areas:[],habitats:[],bins:[],closedDistricts:changed.map(d=>d.id)})
  // 특수 장면 안에 있거나 잠깐 접속을 끊은 학생도 원래 자리와 활동 장소를 확인한다.
  for(const mod of this.field.list)mod.syncDistricts?.(affected)
  for(const p of this.s.pupils){
   if(!p.online||!p.activity||p.activity.site==='paths')continue
   const area=this.closedDistrict(activitySite(p.activity))
   if(area)this.home(p,area.name+' 구역이 닫혀서 교실로 돌아왔어요.')
  }
 }
 recall(){
  const s=this.s
  if(s.mode==='recall')return false
  for(const p of s.pupils){
   this.field.modules.terrarium.leave(p)
   delete p.field.typing
  }
  this.beforeRecall={mode:s.mode,until:s.until>this.now?s.until:0}
  s.mode='recall';s.returnAt=this.now+10000;s.until=0
  this.field.modules.tag.recall()
  this.log(null,'교실로 모이기 · 10초 정리','return')
  return true
 }
 lesson(){
  const s=this.s
  s.mode='lesson';s.until=s.returnAt=0;this.beforeRecall=null
  this.field.modules.tag.recall()
  for(const p of s.pupils.filter(p=>p.online&&!p.simulation))this.home(p,'내 자리로 복귀')
  this.log(null,'수업 시작 · 자유 활동 종료','mode')
 }
 tick(now=Date.now(),advance=true){
  this.now=now
  let changed=nextDay(this.s,now)
  if(changed&&this.size!==undefined){
   this.s.season=seasonFor(this.s.campus.day)
   this.s.campus.question=questionFor(this.s.campus.day)
  }
  if(this.s.mode==='recall'&&now>=this.s.returnAt){this.lesson();changed=true}
  else if(this.s.mode==='free'&&this.s.until>0&&now>=this.s.until){this.recall();changed=true}
  if(!advance)this.field.syncLayout()
  const dirty=advance?this.field.tick(now):this.field.flush()
  if(!dirty&&!changed)return false
  this.changed(now)
  return true
 }
 fieldAct(who,body,now=Date.now()){
  const result=this.field.act(who,body,now)
  if(this.field.flush())this.changed(now)
  return result
 }
 command(as,who,body,now=Date.now()){
  this.now=now
  const {id,epoch,type,data={}}=body||{}
  need(as==='teacher'||as==='student'&&this.accepts(who),'읽기 전용 화면이에요.')
  need(epoch===this.s.epoch,'새 학급 상태를 다시 받아 주세요.')
  need(typeof id==='string'&&id.length>=6&&id.length<=90&&typeof type==='string'&&data&&typeof data==='object','요청 형식이 올바르지 않아요.')
  const key=as+who+':'+id
  if(this.events.has(key)){
   const result=this.events.get(key)
   return {changed:false,duplicate:true,...(result&&{result})}
  }
  const handled=as==='teacher'?this.teacher(type,data):this.student(this.pupil(who),type,data,id)
  const result=typeof handled==='object'?structuredClone(handled):undefined
  const changed=this.field.flush()||handled===true
  this.events.set(key,result)
  if(this.events.size>3200)this.events.delete(this.events.keys().next().value)
  if(changed)this.changed(now)
  return {changed:!!changed,duplicate:!changed&&!result,...(result&&{result})}
 }
 teacher(type,d){
  const s=this.s
  if(this.size!==undefined){
   need(['broadcast','clear','board','role','roles','memo','toggle','free','recall','keep','lesson','review',
    'tag-check','tag-open','tag-start','tag-cancel','tag-end','tag-pause','tag-resume'].includes(type),'온라인 학급에서 사용할 수 없는 설정이에요.')
   if(type==='memo'||type==='role')need(this.accepts(d.student),'등록된 학생을 선택해 주세요.')
  }
  switch(type){
   case 'reset':
    need(d.confirm===true,'초기화 확인이 필요해요.')
    this.s=initial(this.now,this.lab);this.seq=0;this.events.clear();this.greetings.clear();this.beforeRecall=null
    this.field.reset();break
   case 'broadcast':{
    const text=clean(d.text,84)
    if(s.broadcast?.text===text)return false
    s.broadcast={text,at:this.now};this.log(null,'방송 보내기','notice',text);break
   }
   case 'clear':if(!s.broadcast)return false;s.broadcast=null;this.log(null,'방송 내리기','notice');break
   case 'board':{
    const text=clean(d.text,110)
    if(text===s.board)return false
    s.board=text;this.log(null,'칠판 안내 변경','notice',text);break
   }
   case 'program':
    s.program=choices(d.value,['auto','home','exhibit','lesson','terrarium']);break
   case 'roles':{
    const {rows,day,confirm}=d
    need(day===s.campus.day&&Array.isArray(rows)&&rows.length>0&&rows.length<=24&&new Set(rows.map(r=>r?.student)).size===rows.length,'오늘의 역할을 다시 확인해 주세요.')
    const changes=rows.map(r=>{
     need(this.accepts(r?.student),'등록된 학생을 선택해 주세요.')
     const p=this.pupil(r.student)
     need(p.role===r.previous,'역할이 바뀌었어요. 다시 열어 주세요.')
     return {p,role:confirm?p.role:clean(r.role,24)}
    })
    let changed=false
    for(const {p,role} of changes){
     if(confirm&&p.checked||!confirm&&p.role===role)continue
     if(confirm){p.checked=true;earn(this,p,'role')}
     else p.role=role
     this.log(p,confirm?'역할 완료 확인':'역할 배정','role',role)
     changed=true
    }
    return changed
   }
   case 'role':{
    const p=this.pupil(d.student),role=clean(d.role,24)
    const checked=d.checked===true
    if(p.role===role&&p.checked===checked)return false
    p.role=role;p.checked=checked
    if(checked)earn(this,p,'role')
    this.log(p,checked?'역할 완료 확인':'역할 배정','role',role);break
   }
   case 'memo':this.pupil(d.student).note=clean(d.text,220,true);break
   case 'swap':{
    const {a,b}=d
    need(a!==b&&s.seats.includes(a)&&s.seats.includes(b),'서로 다른 두 학생을 선택해 주세요.')
    need(s.seats.indexOf(a)===d.from&&s.seats.indexOf(b)===d.to,'좌석이 변경됐어요. 다시 확인해 주세요.')
    s.previousLayout={seats:[...s.seats],layout:s.layout}
    s.seats[d.from]=b;s.seats[d.to]=a
    this.log(null,'두 자리 교환','seats',this.pupil(a).name+' · '+this.pupil(b).name)
    break
   }
   case 'layout':{
    const value=choices(d.value,['pairs','groups','single','u'])
    if(value===s.layout)return false
    s.previousLayout={seats:[...s.seats],layout:s.layout};s.layout=value
    this.log(null,'좌석 배치 변경','seats');break
   }
   case 'undoSeats':
    if(!s.previousLayout)return false
    s.seats=s.previousLayout.seats;s.layout=s.previousLayout.layout;s.previousLayout=null
    this.log(null,'직전 좌석 배치로 복원','seats');break
   case 'toggle':{
    const item=choices(d.item,activities),active=d.enabled===true
    if(s.enabled[item]===active)return false
    s.enabled[item]=active
    if(!active)for(const p of s.pupils)if(p.activity?.item===item){
     if(p.activity.site==='paths')this.field.leave(p,'close')
     p.activity=null;this.log(p,'교사 설정으로 활동 정리',item)
    }
    this.log(null,activityName[item]+(active?' 열기':' 닫기'),'mode');break
   }
   case 'free':{
    const mins=d.minutes
    need(Number.isInteger(mins)&&mins>=0&&mins<=120,'0~120분을 선택해 주세요.')
    s.mode='free';s.until=mins>0?this.now+mins*60000:0;s.returnAt=0;this.beforeRecall=null
    s.program='auto'
    this.log(null,mins?'자유 활동 '+mins+'분 시작':'자유 활동 열기','mode');break
   }
   case 'season':{
    const next=choices(d.season,Object.keys(seasons))
    if(s.season===next)return false
    s.season=next
    this.log(null,'동네 계절 바꾸기','notice',seasons[next]);break
   }
   case 'recall':return this.recall()
   case 'keep':
    if(s.mode!=='recall')return false
    s.returnAt=0;s.mode=this.beforeRecall?.mode??'free';s.until=this.beforeRecall?.until>this.now?this.beforeRecall.until:0
    this.beforeRecall=null;this.log(null,'교실 복귀 취소','mode');break
   case 'lesson':
    if(s.mode==='lesson')return false
    this.lesson();break
   case 'schedule':{
    const rows=d.rows
    need(Array.isArray(rows)&&rows.length===7,'시간표 일곱 칸을 확인해주세요.')
    let last=''
    const q=rows.map(r=>{
     need(r&&typeof r==='object','각 시간표 칸을 확인해 주세요.')
     const valid=str=>typeof str==='string'&&/^([01]\d|2[0-3]):[0-5]\d$/.test(str)
     need(valid(r.start)&&valid(r.end)&&r.end>r.start&&r.start>=last,'수업 시각이 겹치거나 순서가 맞지 않아요.')
     last=r.end
     return {start:r.start,end:r.end,subject:clean(r.subject,12),bring:clean(r.bring,34)}
    })
    const menu=clean(d.menu,68),weather=clean(d.weather,26)
    s.timetable=q;s.menu=menu;s.weather=weather;this.log(null,'시간표와 예시 정보 수정','notice');break
   }
   default:{
    try{
     const result=campusTeacher(this,type,d,need)??this.field.teach(type,d,this.now)
     if(result!==undefined)return result
    }catch(e){throw Object.assign(new ActionError(e.message),{at:e.at})}
    throw new ActionError('지원하지 않는 운영 요청이에요.')
   }
  }
  return true
 }
 student(p,type,d,id){
  const s=this.s
  if(type==='join'){
   const look=d.look?appearance(d.look):p.look
   // 예전 피부 번호는 등교할 때 바꾸지 않는다. 실제 선택 항목은 키 순서와 무관하게 비교한다.
   const same=look===p.look||p.look&&Object.keys(avatarCounts).every(key=>key==='skin'||look[key]===p.look[key])
   need(!p.look||same||s.mode==='free',lookHint)
   if(p.online&&same)return false
   if(!same)p.look=look
   if(!p.online){
    p.online=true;p.joined=true;p.sit=false;p.zone='class';p.activity=null;p.position=null
    this.field.modules.puzzle.reopen(p)
    this.field.modules.tag.rejoin(p,this.now)
    this.log(p,'등교했어요','presence');this.friends()
   }else this.log(p,'새 모습으로 등교','style')
   return true
  }
  if(type==='look')need(s.mode==='free',lookHint)
  need(p.online,'먼저 등교해 주세요.')
  need(!this.field.modules.tag.has(p)||type==='home','경기를 마치고 이용해 주세요.')
  switch(type){
   case 'typing-start':case 'typing-finish':{
    need(s.mode==='free'&&p.zone==='class'&&!p.activity,'자유 활동 때 교실에서 편지를 써 주세요.')
    if(type==='typing-start'){
     const run=beginTyping(d.letter,id,this.now)
     need(run,'편지를 다시 골라 주세요.')
     p.field.typing=run
    }else{
     need(validTypingFinish(p.field.typing,d,this.now),'문장을 확인하고 편지를 다시 써 주세요.')
     delete p.field.typing
     earn(this,p,'typing')
     this.log(p,'별빛 타자 · 편지 완성','campus')
    }
    break
   }
   case 'decorate':{
    need(s.mode==='free'&&p.zone==='class'&&!p.activity,'자유 활동 때 교실에서 꾸며 주세요.')
    need(validDeskStyle(d.decor,levelOf(p.journal.xp),p.journal.cards),'아직 사용할 수 없는 장식이에요.')
    const {mat,plant,charm}=d.decor
    if(p.decor?.mat===mat&&p.decor.plant===plant&&p.decor.charm===charm)return false
    p.decor={mat,plant,charm}
    this.log(p,'책상 꾸미기','desk');break
   }
   case 'look':
    need(!p.activity,'활동을 마친 후 갈아입을 수 있어요.')
    p.look=appearance(d.look);this.log(p,'외모와 착장 변경','style');break
   case 'zone':{
    const zone=choices(d.zone,zones)
    need(zones.includes(p.zone),'지금 활동을 먼저 마쳐 주세요.')
    if(zone===p.zone)return false
    need(!p.activity,'진행 중인 활동을 마쳐 주세요.')
    if(zone==='gallery'){
     need(s.mode==='free'&&(p.zone==='class'||p.zone==='town'&&p.photos.P9),'교실 전시대 또는 도서관 엽서에서 입장해 주세요.')
     if(p.zone==='town')allowSite(this,p,at('P9'))
     p.galleryFrom=p.zone
    }else if(p.zone==='gallery'){
     need(zone===p.galleryFrom&&(s.mode==='free'||zone==='class'),'들어온 문을 이용하거나 내 자리로 돌아가세요.')
     p.galleryFrom=null
    }else{
     const returning=indoorParent[p.zone]===zone
     need(returning||indoorParent[zone]===p.zone,'문이나 교문으로 이동해 주세요.')
     need(s.mode==='free'||returning,'지금은 교실로 돌아갈 시간이에요.')
    }
    this.field.leave(p,'zone')
    p.zone=zone;p.sit=false;p.position=null;this.log(p,locationName[zone]+' 이동','area')
    break
   }
   case 'sit':
    need(p.zone==='class','교실에서만 앉을 수 있어요.')
    if(p.sit===(d.value===true))return false
    p.sit=d.value===true;this.log(p,p.sit?'내 자리에 앉기':'자리에서 일어나기','desk');break
   case 'home':
    this.home(p,'내 자리로 귀환');break
   case 'start':{
    const item=choices(d.item,activities)
    need(item!=='life','잠자리채를 들고 J로 휘둘러요.')
    need(s.mode==='free'&&s.enabled[item],'지금은 이 활동을 시작할 수 없어요.')
    need(p.zone==='town','교문 밖 활동 지점에서 시작해 주세요.')
    if(p.activity?.item===item)return false
    need(!p.activity,'진행 중인 활동을 먼저 정리해 주세요.')
    const site=item==='battle'?choices(d.site,arenas)
      :item==='fish'?choices(d.site??'water',['water'])
      :item==='explore'&&d.site?choices(d.site,views):item
    const point=item==='fish'&&p.position&&dist(p.position,brookDeck)<=brookDeck.radius+.45?brookDeck:
     this.persistent&&this.field.world.boundary&&site===owlClearing.id?owlClearing:at(site)
    allowSite(this,p,point)
    let shoal
    if(this.field.world.boundary&&(item==='fish'||item==='battle')){
     need(site!=='battle','새암 북쪽 숲에서 방해꾼에게 직접 도전해요.')
     const key=item==='fish'?deckKey(point):site
     const {until,shoals}=outing(p)
     need(p.position?.warp===p.warp&&dist(p.position,point)<=point.radius+.75,'목적지에 조금 더 가까이 가요.')
     if(until[key]>this.now)throw new ActionError((item==='fish'?'어군이 이동했어요. ':'무리가 흩어졌어요. ')+minuteText(until[key],this.now)+'에 돌아와요.')
     if(item==='fish'){
      const brook=key==='brook'
      // 학생들이 동시에 도착해도 모두 똑같은 첫 물고기와 미끼를 만나지 않게 한다.
      const index=s.pupils.indexOf(p)
      shoal=shoals[key]??={brook,pool:brook?(index+1)%3:(index+3)%4,bait:(Math.floor(index/4)+(brook?1:2))%3}
     }
    }
    p.activity={item,id,site,started:this.now}
    if(shoal)p.activity.shoal=shoal
    sites.set(p.activity,point)
    this.log(p,activityName[item]+' 시작',item);break
   }
   case 'cancel':
   case 'finish':{
    if(!p.activity||d.run!==p.activity.id)return false
    need(p.activity.site!=='paths','학급문고 모험에서 마쳐 주세요.')
    const item=p.activity.item
    if(type==='cancel'){
     this.log(p,activityName[item]+' 정리',item);p.activity=null;return true
    }
    need(s.mode!=='lesson'&&s.enabled[item]&&(s.mode!=='recall'||this.now<s.returnAt),'활동 시간이 끝났어요.')
    allowSite(this,p,activitySite(p.activity))
    if(item==='explore'){
      const target=choices(d.point,views)
      need(p.activity.site==='explore'||p.activity.site===target,'촬영 위치를 다시 확인해 주세요.')
      allowSite(this,p,at(target))
      p.photos[target]=photo(d.photo)
      if(!p.exhibitPoint||p.display!=='explore')p.exhibitPoint=target
    }
    // 교사와 TV에는 개인별 전투 성과나 물고기 크기를 공개하지 않는다.
    const {site}=p.activity
    if(item==='battle'&&site!=='battle'){
      need(d.arena===site&&Number.isFinite(d.seconds)&&d.seconds>0&&d.seconds<86400,'전투 시간과 장소를 확인해 주세요.')
      need(typeof d.flawless==='boolean'&&[d.dodges,d.retries].every(n=>Number.isSafeInteger(n)&&n>=0&&n<100000),'전투 기록을 다시 확인해 주세요.')
      const old=p.battleLog[site],seconds=Math.max(.1,Math.round(d.seconds*10)/10)
      p.battleLog[site]={wins:(old?.wins??0)+1,fastest:Math.min(old?.fastest??Infinity,seconds),clean:!!old?.clean||d.flawless,dodges:(old?.dodges??0)+d.dodges}
      if(this.field.world.boundary&&arenaRest[site])outing(p).until[site]=this.now+minutes(...arenaRest[site],this.field.ctx.random)
    }else if(item==='fish'){
      const {fish:kind,length:len,pool,bait,waterway=''}=d,shoal=p.activity.shoal
      need(typeof waterway==='string','물길을 다시 골라 주세요.')
      const match=waterway||shoal
      if(match)need([0,1,2,3].includes(pool)&&[0,1,2].includes(bait),'낚시 포인트와 미끼를 골라 주세요.')
      const fish=match?hook(waterway,shoal,pool,bait,p.catchBook):fishBook.find(f=>f.id===kind)
      need(fish&&fish.id===kind,'낚시 포인트와 미끼를 확인해 주세요.')
      const old=p.catchBook[kind],[min,max]=waterway?fish.range:[5,120]
      need(Number.isSafeInteger(len)&&len>=min&&len<=max,'물고기 길이를 다시 확인해 주세요.')
      if(shoal){
       const {until,shoals}=outing(p),key=deckKey(activitySite(p.activity))
       const count=shoal.brook?3:4,random=this.field.ctx.random
       until[key]=this.now+(shoal.brook?minutes(5,8,random):minutes(3,5,random))
       shoals[key]={brook:shoal.brook,pool:(shoal.pool+1+Math.floor(random()*(count-1)))%count,bait:Math.floor(random()*3)}
      }
      recordCapture(p.field,fishName(kind),this.persistent)
      p.catchBook[kind]={count:(old?.count??0)+1,best:Math.max(old?.best??0,len)}
    }
    const choice=item==='fish'?d.fish:item==='battle'?site:null
    if(choice!==null&&!p.samples[item].includes(choice))p.samples[item].push(choice)
    if(!owns(p,item))p.bag.push(item)
    earn(this,p,item)
    p.completedRun=d.run;p.activity=null;this.log(p,activityName[item]+' 완료',item,itemName[item]);break
   }
   case 'display':{
    need(p.zone==='class'&&!p.activity,'교실의 내 책상에서 전시해 주세요.')
    const item=d.item===null?null:choices(d.item,activities)
    need(item===null||owns(p,item),'아직 보관함에 없어요.')
    const target=item==='explore'?choices(d.point||p.exhibitPoint,Object.keys(p.photos)):null
    const keys=activeSamples(item,p.samples[item])
    const sample=keys.length?choices(d.variant??keys.at(-1),keys):null
    need(activeSample(item,sample),'직접 잡은 생물을 골라 주세요.')
    if(p.display===item&&(!target||p.exhibitPoint===target)&&p.featured===sample)return false
    p.featured=sample
    if(target)p.exhibitPoint=target
    p.display=item;this.log(p,item?'책상에 올렸어요':'책상에서 회수','desk',item?itemName[item]:'');break
   }
   case 'share':{
    const item=choices(d.item,activities)
    need(p.zone==='class'&&owns(p,item)&&deskItem(p)===item,'먼저 내 책상에 올려 주세요.')
    if(s.shares.some(r=>r.owner===p.id&&r.item===item&&currentShare(r)))return false
    // 공유한 작품만 고정한다. 이후 개인 기록이나 책상을 바꿔도 공개한 작품은 그대로 남는다.
    const sample=item==='explore'?{photo:p.photos[p.exhibitPoint],point:p.exhibitPoint}
     :item==='life'?{variant:p.featured}
     :item==='fish'?{fish:p.featured}:item==='battle'?{arena:p.featured}:{}
    s.shares.push({owner:p.id,item,ts:this.now,...sample})
    earn(this,p,'share')
    this.log(p,'반 전시에 공유','share',itemName[item]);break
   }
   default:{
    const changed=campusStudent(this,p,type,d,need)
    if(changed!==undefined)return changed
    throw new ActionError('지원하지 않는 학생 요청이에요.')
   }
  }
  return true
 }
 // 정해진 세 가지 동작만 제자리에서 잠깐 보여 준다. 활동 점수·전시·교사 기록에는 넣지 않는다.
 greet(who,body,now=Date.now()){
  const p=this.pupil(who),s=this.s
  if(body?.epoch!==s.epoch||s.mode!=='free'||!p.online||p.activity||p.zone!==body.zone||p.zone==='puzzle')return
  if(!['wave','thanks','cheer'].includes(body.kind))return
  const last=this.greetings.get(who)
  if(last!==undefined&&now-last<2600)return
  this.greetings.set(who,now)
  return {id:who,zone:p.zone,kind:body.kind,ts:now,epoch:s.epoch}
 }
 position(who,v,now=Date.now()){
  const p=this.pupil(who)
  if(p.zone==='puzzle')return
  if(!p.online||v?.warp!==p.warp||p.zone!==v.zone||![v.x,v.z,v.yaw].every(Number.isFinite)||Math.abs(v.yaw)>=450)return
  if(v.tool!==undefined&&v.tool!==p.field.tool)return
  if(p.zone==='tag'&&this.field.modules.tag.has(p)){
   this.now=now
   const valid=this.field.modules.tag.position(p,v,now)
   if(this.field.flush())this.changed(now)
   if(!valid)return
  }
  if(sameZone(p.zone,'town')||p.zone==='tag'){
   // 화면과 같은 반지름이면 경계에 닿은 자리를 반올림 차이로 거절하므로 조금 너그럽게 본다.
   if(!this.field.world.walkable(v.x,v.z,.18)&&
     !(this.traffic&&!p.activity&&trafficRoad(v.x,v.z)&&this.field.world.trafficStep(v.x,v.z)))return
  }else if(Math.max(Math.abs(v.x),Math.abs(v.z))>=450)return
  const position={x:v.x,z:v.z,yaw:v.yaw,move:!!v.move,zone:p.zone,warp:p.warp,tool:p.field.tool}
  if(v.act!==undefined){
   const {name,at,combo}=v.act??{}
   // 늦게 도착한 동작만 버리고 위치는 그대로 받아야 서버와 화면의 자리가 어긋나지 않는다.
   if(motions.includes(name)&&Number.isFinite(at)&&at>=now-2000&&at<=now+350&&(combo===undefined||Number.isInteger(combo)&&combo>=0&&combo<=9))
    position.act={name,at,...(combo===undefined?{}:{combo})}
  }
  p.position=position
  this.field.modules.bugs.moved(p,now)
  return position
 }
 snapshot(as,who){
  const s=this.s,online=s.pupils.filter(p=>p.online)
  const base={
   persistent:!!this.persistent,...(this.size!==undefined&&{size:this.size}),campus:campusView(s.campus),
   ...(this.field.world.layout.closedDistricts&&{closedDistricts:this.field.world.layout.closedDistricts}),
   layoutRev:this.field.world.revision,field:this.field.snapshot('open',undefined,as),
   season:s.season,epoch:s.epoch,rev:s.rev,serverTime:Date.now(),mode:s.mode,until:s.until,returnAt:s.returnAt,layout:s.layout,
   board:s.board,broadcast:s.broadcast,program:s.program,enabled:s.enabled,timetable:this.size===undefined?s.timetable:[],menu:s.menu,weather:s.weather,
   count:online.length,doing:Object.fromEntries(activities.map(k=>[k,online.filter(p=>p.activity?.item===k).length]))
  }
  if(as==='student'&&this.closingAt){
   base.broadcast={at:this.closingAt-300000,text:'곧 쉬는 시간이에요. 5분 안에 활동을 마무리해 주세요.'+(s.broadcast?' · '+s.broadcast.text:'')}
  }
  const exhibits=s.shares.filter(x=>currentShare(x)&&(this.size===undefined||this.accepts(x.owner)))
  if(as==='teacher'){
   return {...base,reviews:reviews(s).filter(r=>this.size===undefined||this.accepts(r.student)),desk:this.field.snapshot('desk'),shares:exhibits,pupils:s.pupils.map(p=>{
    const {journal,decor,field,position,photos,battleLog,catchBook,samples,featured,galleryFrom,completedRun,...rest}=p
    return {...rest,display:deskItem(p),bag:bagItems(p),found:Object.keys(photos)}
   }),
    logs:s.logs,seats:s.seats,canUndo:!!s.previousLayout}
  }
  const shares=exhibits.map(({owner,...exhibit})=>exhibit)
  const seats=s.seats.map(id=>{
   const p=this.pupil(id),display=deskItem(p)
   if(p.empty)return {id,name:p.name,online:false,display:null}
   if(as==='tv'){
    // 공개용 좌석만. 반에 올린 적 없는 개인 전시물과 개인 상태는 내보내지 않는다.
    const pub=exhibits.find(x=>x.owner===p.id&&x.item===display)
    return {id,name:p.name,online:p.online,seated:p.online&&p.sit,display:pub?.item??(p.simulation||!this.accepts(id)?display:null),photo:pub?.photo,detail:pub?.variant??pub?.fish??pub?.arena}
   }
   return {id,name:p.name,online:p.online,decor:p.decor,display,detail:display?p.featured??undefined:undefined,photo:display==='explore'?p.photos[p.exhibitPoint]:undefined,
    seated:p.sit,simulation:p.simulation,zone:p.zone,look:p.look}
  })
  if(as==='tv')return {...base,seats,shares}
  const p=this.pupil(who)
  const {note,position,field,...me}=p
  me.display=deskItem(p)
  if(!me.display)me.featured=null
  me.bag=bagItems(p)
  me.samples={...p.samples,life:activeSamples('life',p.samples.life),fish:activeSamples('fish',p.samples.fish)}
  me.catchBook=Object.fromEntries(Object.entries(p.catchBook).filter(([id])=>activeSample('fish',id)))
  return {...base,seats,shares,plots:this.persistent?publicPlots(s.pupils.filter(p=>!p.empty)):undefined,me:{...me,journal:personalView(p.journal),field:this.field.snapshot('mine',p),shared:exhibits.filter(x=>x.owner===who).map(x=>x.item),position}}
 }
}
