import {randomUUID} from 'node:crypto'
import {discoverySite,discoveryTime,familyOf} from '../../src/field/shared/discovery.ts'
import {emptyStudy,plantsById} from '../../src/field/shared/study.ts'
import {count} from '../../src/field/shared/crops.ts'
import {give,take} from './bugs.mjs'
import {schoolDay} from '../../src/field/shared/garden.ts'
import {species} from '../../src/field/shared/bugs.ts'
import {cooldown,food,hiddenName,nameError,names,nearTank,observeTime,pose,scene} from '../../src/field/shared/terrarium.ts'

const fail=reason=>({ok:false,reason})
const missing='곤충통에 없는 친구예요.'
const publicFriend=({owner,caughtAt,...b})=>b.hidden?{...b,name:hiddenName}:b
const dailyLimit='오늘은 이미 기증했어요. 내일 내 자리를 바꿀 수 있어요.'

export function create(ctx){
 const {room}=ctx
 const list=[]
 const waiting=new Map(),watching=new Map(),seeking=new Map()
 let feed=null
 function reset(){
  waiting.clear()
  seeking.clear()
  watching.clear()
  list.length=0
  feed=null
 }
 function leave(p){
  waiting.delete(p)
  seeking.delete(p)
  watching.delete(p)
 }
 function near(p){
  const q=p.position
  return p.zone==='class'&&!p.sit&&!p.activity&&q?.zone==='class'&&q.warp===p.warp&&nearTank(q)
 }
 function ready(p){
  return !p.activity&&['class','hall','town','yard','gallery'].includes(p.zone)
 }
 // 이전 저장 파일은 기증자 이름만 가지고 있다. 동명이인은 임의로 연결하지 않는다.
 function slot(p){
  return list.findLast(b=>b.owner?b.owner===p.id:b.giver===p.name&&room.s.pupils.filter(q=>q.name===p.name).length===1)
 }
 function prepare(p,{id,name,auto},now){
  waiting.delete(p)
  if(!ready(p))return fail('활동을 마친 뒤 기증해요.')
  if(typeof id!=='string'||!p.field.bugs?.box.some(b=>b.id===id))return fail(missing)
  const previous=slot(p)
  if(previous&&schoolDay(previous.at)===schoolDay(now))return fail(dailyLimit)
  if(auto===true)name=names[Math.floor(ctx.random()*names.length)]
  const reason=nameError(name)
  if(reason)return fail(reason)
  const token=randomUUID()
  waiting.set(p,{id,name:name.trim(),token,at:now,previous:previous?.id})
  return {token,name:name.trim()}
 }
 function donate(p,{id,token},now){
  const draft=waiting.get(p)
  if(!draft||draft.id!==id||draft.token!==token||now-draft.at>15000||!ready(p))return fail('기증을 다시 확인해 주세요.')
  waiting.delete(p)
  if(list.some(b=>b.id===id))return fail(missing)
  const previous=slot(p)
  if(previous&&schoolDay(previous.at)===schoolDay(now))return fail(dailyLimit)
  if(previous?.id!==draft.previous)return fail('내 자리를 다시 확인해 주세요.')
  const bug=take(p,id)
  if(!bug)return fail(missing)
  if(previous){
   // 먼저 새 곤충을 꺼내서 곤충통이 가득 차 있어도 교환할 자리를 확보한다.
   const old={id:previous.id,species:previous.species,mm:previous.mm,pattern:previous.pattern,
    habit:previous.habit,place:species[previous.species].place,at:previous.caughtAt??previous.at}
   if(!give(p,old)){give(p,bug);return fail('곤충통을 확인하고 다시 기증해요.')}
   list.splice(list.indexOf(previous),1)
  }
  const {species:kind,mm,pattern,habit}=bug
  list.push({id,species:kind,mm,pattern,habit,name:draft.name,giver:p.name,at:now,owner:p.id,caughtAt:bug.at})
  ctx.log(p,species[kind].name+' 기증','life')
  ctx.changed()
  return {id,replaced:!!previous}
 }
 function offer(p,{zone},now){
  if(!near(p))return fail('유리장 가까이에서 먹이를 놓아요.')
  if(typeof zone!=='string'||!Object.hasOwn(food,zone))return fail('먹이를 다시 골라 주세요.')
  if(feed&&now-feed.at<cooldown)return fail('친구들이 먹고 있어요. '+Math.ceil((feed.at+cooldown-now)/1000)+'초만 기다려요.')
  const previous=feed&&now-feed.at<11400?{zone:feed.zone,at:feed.at}:undefined
  feed={zone,at:now,previous}
  ctx.changed()
  return {feed}
 }
 function observe(p,{id},now){
  const bug=list.find(b=>b.id===id)
  if(!bug||!near(p)){
   watching.delete(p)
   return fail('유리장 가까이에서 친구를 골라 주세요.')
  }
  const mode=scene(pose(bug,now,feed).mode)
  const last=watching.get(p)
  if(!mode){
   watching.delete(p)
   return {}
  }
  const continuous=last?.id===id&&last.mode===mode&&now-last.last<=600&&now>=last.last
  const start=continuous?last.start:now
  watching.set(p,{id,mode,start,last:now})
  if(now-start<observeTime)return {}
  const book=p.field.bugs.book
  const page=book[bug.species]??={count:0,best:0,patterns:[],seen:[],first:now}
  if(page.seen.includes(mode))return {}
  page.seen.push(mode)
  ctx.changed()
  return {seen:mode}
 }
 // 표본은 누구나 볼 수 있으나 수집은 탐사 시작 후 직접 찾아낸 종만 기록한다.
 function discover(p,{name,begin,crop,stage},now){
  const plant=plantsById.get(crop)
  const family=plant?'식물':crop===undefined&&typeof name==='string'&&familyOf(name)
  const q=p.position
  const site=q?.zone===p.zone&&q.warp===p.warp&&discoverySite(q,p.zone,!!room.persistent||room.lab,ctx.layout().habitats)
  if(!family||!site||p.sit||p.activity||site.water!==(family==='물고기')||
    plant&&(!room.s.enabled.life||!room.persistent||stage!==(begin?1:count(plant)))||
    site.habitat&&ctx.world.ground.closedAt(site.point.x,site.point.z)||
    p.zone==='town'&&(!room.s.enabled[site.water?'fish':'life']||room.closedDistrict(q)||room.closedDistrict(site.point))){
   seeking.delete(p)
   return fail('탐사 장소에서 다시 시작해 주세요.')
  }
  const found=p.field.discoveries??[]
  const study=p.field.study??emptyStudy()
  const outside=p.zone==='town'&&room.persistent
  const key=plant?'crop:'+plant.id:name
  if(plant?study.seeds.includes(plant.id):found.includes(name)&&(!outside||study.field.includes(name)))return {already:true}
  if(begin===true){
   if(!plant)p.field.discoveries??=[]
   seeking.set(p,{name:key,at:now,warp:p.warp,point:site.point,zone:p.zone,habitat:site.habitat})
   return {}
  }
  const last=seeking.get(p)
  if(last?.name!==key||last.warp!==p.warp||last.zone!==p.zone||now-last.at>120000||
   last.habitat!==site.habitat||last.point.x!==site.point.x||last.point.z!==site.point.z)return fail('탐사를 다시 시작해 주세요.')
  if(now-last.at<discoveryTime)return fail('조금 더 지켜본 뒤 눌러 보세요.')
  seeking.delete(p)
  if(plant){
   if(!study.plants.includes(plant.id))study.plants.push(plant.id)
   study.seeds.push(plant.id)
   p.field.study=study
  }else{
   if(!found.includes(name))found.push(name)
   p.field.discoveries=found
   if(outside){
    if(!study.field.includes(name))study.field.push(name)
    p.field.study=study
   }
  }
  ctx.changed()
  return {name:plant?.name??name}
 }
 function edit({id,name,hidden}){
  const bug=list.find(b=>b.id===id)
  if(!bug)throw Error('기증한 곤충을 다시 골라 주세요.')
  if(name!==undefined){
   const reason=nameError(name)
   if(reason)throw Error(reason)
   bug.name=name.trim()
  }else{
   if(typeof hidden!=='boolean')throw Error('이름 표시를 다시 골라 주세요.')
   bug.hidden=hidden
  }
  return true
 }
 function open(){
  const visible=list.map(publicFriend)
  return {list:visible,feed,recent:visible.at(-1)??null}
 }
 function mine(p){
  const {discoveries=[],study}=p.field
  // 저장된 발견을 지우지 않고 개인 수첩과 반 누적 목록 양쪽에서 현재 종만 보여 준다.
  return {slot:slot(p)?.id,found:discoveries.filter(familyOf),
   shared:[...new Set(room.s.pupils.flatMap(a=>a.field.discoveries??[]))].filter(familyOf),
   study:study&&{...study,field:study.field.filter(familyOf)},
   sharedPlants:[...new Set(room.s.pupils.flatMap(a=>a.field.study?.plants??[]))]}
 }
 return {reset,leave,open,mine,desk:()=>({list:list.map(b=>({...b}))}),
  syncDistricts(){
   for(const [p,shot] of seeking)if(p.zone==='town'&&room.closedDistrict(shot.point))seeking.delete(p)
  },
  archive:()=>list,
  load(rows){for(const bug of rows)list.push(bug)},
  act:{'discover':discover,'donate-preview':prepare,donate,'terrarium-feed':offer,'terrarium-observe':observe},
  teach:{'terrarium-name':edit}}
}
