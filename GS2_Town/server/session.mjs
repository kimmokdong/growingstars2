import { randomUUID } from 'node:crypto'
import {Field} from './field/index.mjs'
import {people,motions,sameZone} from '../src/field/shared/people.ts'

export const activities=['life','explore','quest','battle','fish']
export const arenas=['arena1','arena2','arena3','arena4','arena5']
export const views=Array.from({length:11},(_,i)=>'P'+(i+1))
export const riverFish=['silver','sunny','loach','koi']
const names=['한별','보라','하늘','새봄','은하','솔빛','해든','새나','누리','아라','다온','이든','나래','가람','소율','나린','다솔','이안','나온','지호','여름','유주','라온','시우']
const roles=['창가 식물 돌봄','학급문고 정리','오늘의 날짜','칠판 지우기','환기 도우미','분리수거','학습 준비물','학급 소식 안내']
const zones=['class','hall','yard','town','gallery']
const seasons={spring:'봄',summer:'여름',autumn:'가을',winter:'겨울'}
const activityName={life:'곤충 관찰',explore:'동네 탐험',quest:'도구 모험',battle:'방해꾼 전투',fish:'소리천 낚시'}
const itemName={life:'나비 장식',explore:'동네 엽서',quest:'완주 배지',battle:'방해꾼 모형',fish:'물결 유리병'}
const locationName={class:'우리 교실',hall:'복도·현관',yard:'운동장',town:'동네',gallery:'반 전시관'}
export {people}
const avatarCounts={type:2,face:6,eyes:6,brows:5,nose:4,mouth:5,hair:16,skin:6,hairColor:8,eyeColor:6,top:12,bottom:4,shoes:4,bag:5,weapon:3,topColor:8,bagColor:8,bottomColor:8,shoesColor:8}
const choices=(v,list)=>{if(!list.includes(v))throw new ActionError('선택할 수 없는 값이에요.');return v}
export class ActionError extends Error {}
const need=(ok,reason)=>{if(!ok)throw new ActionError(reason)}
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
function initial(now,lab=false){
 const pupils=names.map((name,i)=>({
  id:'s'+String(i+1).padStart(2,'0'),name,simulation:!lab&&i>=1&&i<5,
  joined:false,online:false,look:null,zone:'class',sit:false,activity:null,
  field:{tool:'weapon'},warp:0,
  role:roles[i%roles.length],checked:false,note:'',bag:[],photos:{},battleLog:{},catchBook:{},display:lab||i===0||i>=5&&i<12?null:['plant','books','star',null][i%4],
  samples:{life:[],fish:[],battle:[]},featured:null,galleryFrom:null,exhibitPoint:null,at:now,position:null,returnNo:0,latest:'접속 전'
 }))
 return {
  epoch:randomUUID(),rev:0,season:'spring',at:now,mode:'free',until:0,returnAt:0,board:'오늘 발견한 작은 이야기를 교실 뒤 전시대에 모아 보세요.',
  broadcast:null,program:'auto',layout:'pairs',timetable:schedule(),seats:pupils.map(p=>p.id),
  enabled:Object.fromEntries(activities.map(k=>[k,true])),pupils,shares:[],logs:[],previousLayout:null,
  menu:'현미밥 · 미역국 · 닭갈비 · 배추김치 · 귤',weather:'맑음 · 낮 18℃',
 }
}
const owns=(p,item)=>p.bag.includes(item)
import {trafficRoad} from '../src/field/shared/traffic.ts'
export class Classroom {
 constructor(now=Date.now(),lab=false,world,options){
  this.now=now
  this.lab=lab;this.s=initial(now,lab);this.events=new Map();this.greetings=new Map();this.seq=0;this.beforeRecall=null
  this.field=new Field(this,world,options)
 }
 accepts(id){return this.lab?this.s.pupils.some(p=>p.id===id):people.includes(id)}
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
 recall(){
  const s=this.s
  if(s.mode==='recall')return false
  for(const p of s.pupils)this.field.modules.terrarium.leave(p)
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
  let changed=true
  if(this.s.mode==='recall'&&now>=this.s.returnAt)this.lesson()
  else if(this.s.mode==='free'&&this.s.until>0&&now>=this.s.until)this.recall()
  else changed=false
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
   case 'role':{
    const p=this.pupil(d.student),role=clean(d.role,24)
    const checked=d.checked===true
    if(p.role===role&&p.checked===checked)return false
    p.role=role;p.checked=checked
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
     const result=this.field.teach(type,d,this.now)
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
   if(p.online&&JSON.stringify(look)===JSON.stringify(p.look))return false
   p.look=look
   if(!p.online){
    p.online=true;p.joined=true;p.sit=false;p.zone='class';p.activity=null;p.position=null
    this.field.modules.puzzle.reopen(p)
    this.field.modules.tag.rejoin(p,this.now)
    this.log(p,'등교했어요','presence');this.friends()
   }else this.log(p,'새 모습으로 등교','style')
   return true
  }
  need(p.online,'먼저 등교해 주세요.')
  need(!this.field.modules.tag.has(p)||type==='home','경기를 마치고 이용해 주세요.')
  switch(type){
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
     p.galleryFrom=p.zone
    }else if(p.zone==='gallery'){
     need(zone===p.galleryFrom&&(s.mode==='free'||zone==='class'),'들어온 문을 이용하거나 내 자리로 돌아가세요.')
     p.galleryFrom=null
    }else{
     const diff=zones.indexOf(zone)-zones.indexOf(p.zone)
     need(Math.abs(diff)===1,'문이나 교문으로 이동해 주세요.')
     need(s.mode==='free'||diff<0,'지금은 교실로 돌아갈 시간이에요.')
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
    p.activity={item,id,site,started:this.now}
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
    if(item==='explore'){
      const target=choices(d.point,views)
      need(p.activity.site==='explore'||p.activity.site===target,'촬영 위치를 다시 확인해 주세요.')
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
    }else if(item==='fish'){
      const kind=choices(d.fish,riverFish),len=d.length,old=p.catchBook[kind]
      need(Number.isSafeInteger(len)&&len>=5&&len<=120,'물고기 길이를 다시 확인해 주세요.')
      p.catchBook[kind]={count:(old?.count??0)+1,best:Math.max(old?.best??0,len)}
    }
    const choice=item==='fish'?d.fish:item==='battle'?site:null
    if(choice!==null&&!p.samples[item].includes(choice))p.samples[item].push(choice)
    if(!owns(p,item))p.bag.push(item)
    p.completedRun=d.run;p.activity=null;this.log(p,activityName[item]+' 완료',item,itemName[item]);break
   }
   case 'display':{
    need(p.zone==='class'&&!p.activity,'교실의 내 책상에서 전시해 주세요.')
    const item=d.item===null?null:choices(d.item,activities)
    need(item===null||owns(p,item),'아직 보관함에 없어요.')
    const target=item==='explore'?choices(d.point||p.exhibitPoint,Object.keys(p.photos)):null
    const keys=p.samples[item]
    const sample=keys?.length?choices(d.variant??keys.at(-1),keys):null
    if(p.display===item&&(!target||p.exhibitPoint===target)&&p.featured===sample)return false
    p.featured=sample
    if(target)p.exhibitPoint=target
    p.display=item;this.log(p,item?'책상에 올렸어요':'책상에서 회수','desk',item?itemName[item]:'');break
   }
   case 'share':{
    const item=choices(d.item,activities)
    need(p.zone==='class'&&owns(p,item)&&p.display===item,'먼저 내 책상에 올려 주세요.')
    if(s.shares.some(r=>r.owner===p.id&&r.item===item))return false
    // 공유한 작품만 고정한다. 이후 개인 기록이나 책상을 바꿔도 공개한 작품은 그대로 남는다.
    const sample=item==='explore'?{photo:p.photos[p.exhibitPoint],point:p.exhibitPoint}
     :item==='life'?(['0','1'].includes(p.featured)?{kind:Number(p.featured)}:{variant:p.featured})
     :item==='fish'?{fish:p.featured}:item==='battle'?{arena:p.featured}:{}
    s.shares.push({owner:p.id,item,ts:this.now,...sample})
    this.log(p,'반 전시에 공유','share',itemName[item]);break
   }
   default:throw new ActionError('지원하지 않는 학생 요청이에요.')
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
   layoutRev:this.field.world.revision,field:this.field.snapshot('open',undefined,as),
   season:s.season,epoch:s.epoch,rev:s.rev,serverTime:Date.now(),mode:s.mode,until:s.until,returnAt:s.returnAt,layout:s.layout,
   board:s.board,broadcast:s.broadcast,program:s.program,enabled:s.enabled,timetable:s.timetable,menu:s.menu,weather:s.weather,
   count:online.length,doing:Object.fromEntries(activities.map(k=>[k,online.filter(p=>p.activity?.item===k).length]))
  }
  if(as==='teacher'){
   return {...base,desk:this.field.snapshot('desk'),shares:s.shares,pupils:s.pupils.map(({field,position,photos,battleLog,catchBook,samples,featured,galleryFrom,completedRun,...rest})=>({...rest,found:Object.keys(photos)})),
    logs:s.logs,seats:s.seats,canUndo:!!s.previousLayout}
  }
  const shares=s.shares.map(({owner,...exhibit})=>exhibit)
  const seats=s.seats.map(id=>{
   const p=this.pupil(id)
   if(as==='tv'){
    // 공개용 좌석만. 반에 올린 적 없는 개인 전시물과 개인 상태는 내보내지 않는다.
    const pub=s.shares.find(x=>x.owner===p.id&&x.item===p.display)
     return {id,name:p.name,online:p.online,seated:p.online&&p.sit,display:pub?.item??(p.simulation||!this.accepts(id)?p.display:null),photo:pub?.photo,detail:pub?.variant??pub?.fish??pub?.arena??(pub?.kind===undefined?undefined:String(pub.kind))}
   }
   return {id,name:p.name,online:p.online,display:p.display,detail:p.featured??undefined,photo:p.display==='explore'?p.photos[p.exhibitPoint]:undefined,
    seated:p.sit,simulation:p.simulation,zone:p.zone,look:p.look}
  })
  if(as==='tv')return {...base,seats,shares}
  const p=this.pupil(who)
  const {note,position,field,...me}=p
  return {...base,seats,shares,me:{...me,field:this.field.snapshot('mine',p),shared:s.shares.filter(x=>x.owner===who).map(x=>x.item),position}}
 }
}
