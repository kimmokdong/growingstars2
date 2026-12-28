import {world} from '../world.mjs'
import {tools,sameZone} from '../../src/field/shared/people.ts'
import * as foes from './foes.mjs'
import * as bugs from './bugs.mjs'
import * as litter from './litter.mjs'
import * as finder from './finder.mjs'
import * as terrarium from './terrarium.mjs'
import * as puzzle from './puzzle.mjs'
import * as tag from './tag.mjs'

const systems={foes,bugs,litter,finder,terrarium,puzzle,tag}
const fail=reason=>({ok:false,reason})
const day=now=>new Date(now+9*3600000).toISOString().slice(0,10)
const handler=(list,kind,type)=>list.find(m=>Object.hasOwn(m[kind]??{},type))?.[kind][type]

export class Field{
 constructor(room,terrain=world,options={}){
  this.room=room
  this.world=terrain
  this.revision=terrain.revision
  this.dirty=false
  this.results=new Map()
  this.lastTick=room.s.at
  this.ctx={
   room,world:terrain,layout:()=>terrain.layout,now:()=>room.now,
   changed:()=>{this.dirty=true},log:(...args)=>room.log(...args),
   day:options.day??(()=>day(room.now)),random:options.random??Math.random
  }
  this.modules=Object.fromEntries(Object.entries(systems).map(([key,mod])=>[key,mod.create(this.ctx)]))
  this.list=Object.values(this.modules)
 }
 reset(){
  for(const mod of this.list)mod.reset?.()
  this.results.clear()
  this.dirty=false
  this.lastTick=this.room.now
 }
 leave(p,why){
  for(const mod of this.list)mod.leave?.(p,why)
 }
 move(p,zone,position){
  if(p.zone!==zone)this.leave(p,'zone')
  p.zone=zone
  p.sit=false
  p.activity=null
  p.galleryFrom=null
  p.warp++
  p.position=position?{x:position.x,z:position.z,yaw:position.yaw??0,move:false,zone,warp:p.warp,tool:p.field.tool}:null
  this.dirty=true
 }
 syncLayout(){
  if(this.revision===this.world.revision)return
  this.revision=this.world.revision
  this.dirty=true
  for(const p of this.room.s.pupils){
   if(!p.online||!p.position||!sameZone(p.zone,'town')&&p.zone!=='tag')continue
   const {x,z,yaw}=p.position
   if(!this.world.ground.blocked(x,z,.2))continue
   const area=this.world.ground.closedAt(x,z,.2)
   const reason=area?area.name+' 구역이 닫혀서 가까운 길로 옮겼어요.':'새 물건이 놓여서 가까운 길로 옮겼어요.'
   const warp=p.warp
   this.leave(p,'close')
   if(p.warp!==warp)continue
   const point=this.world.nearest(p.position)
   if(!point){this.room.home(p,reason);continue}
   const zone=p.zone==='tag'?'tag':this.world.inYard(point)?'yard':'town'
   this.move(p,zone,{...point,yaw})
   this.room.log(p,reason,'area')
  }
 }
 tick(now){
  this.syncLayout()
  const dt=Math.max(0,(now-this.lastTick)/1000)
  this.lastTick=now
  if(this.room.s.pupils.some(p=>p.online&&!p.simulation)){
   for(const mod of this.list)mod.tick?.(now,dt)
  }else{
   this.modules.foes.idle?.(now)
   this.modules.tag.tick(now)
  }
  return this.flush()
 }
 flush(){
  const changed=this.dirty
  this.dirty=false
  return changed
 }
 teach(type,data,now){
  if(type==='field-layout'){
   this.world.update(data.patch)
   this.syncLayout()
   this.room.log(null,'동네 활동 배치를 바꿨어요.','area')
   return true
  }
  return handler(this.list,'teach',type)?.(data,now)
 }
 act(who,body,now=Date.now()){
  const {id,epoch,type,data={}}=body??{}
  if(!this.room.accepts(who))return fail('학생을 확인해 주세요.')
  if(epoch!==this.room.s.epoch)return fail('새 학급 상태를 다시 받아 주세요.')
  if(typeof id!=='string'||!id.length||id.length>90)return fail('요청 번호를 확인해 주세요.')
  const key=who+':'+id
  if(this.results.has(key))return this.results.get(key)
  const p=this.room.pupil(who)
  this.room.now=now
  let result
  if(!p.online)result=fail('먼저 등교해 주세요.')
  else if(this.room.s.mode!=='free')result=fail('자유 활동 시간에 할 수 있어요.')
  else if(typeof type!=='string'||!data||typeof data!=='object'||Array.isArray(data))result=fail('요청 내용을 확인해 주세요.')
  else if(this.modules.tag.has(p)&&!type.startsWith('tag-'))result=fail('경기를 마치고 이용해 주세요.')
  else if(type==='tool'){
   if(!tools.includes(data.tool))result=fail('도구를 다시 골라 주세요.')
   else{
    if(p.field.tool!==data.tool){
     p.field.tool=data.tool
     if(p.position)p.position={...p.position,tool:data.tool,act:undefined}
     this.dirty=true
    }
    result={ok:true,tool:p.field.tool}
   }
  }else{
   const act=handler(this.list,'act',type)
   result=act?{ok:true,...act(p,data,now)}:fail('지금은 할 수 없는 활동이에요.')
  }
  result=structuredClone(result)
  this.results.set(key,result)
  if(this.results.size>3000)this.results.delete(this.results.keys().next().value)
  return result
 }
 snapshot(kind,p,as){
  const out=kind==='mine'?{tool:p.field.tool}:{}
  for(const [key,mod] of Object.entries(this.modules))out[key]=mod[kind]?.(p)??{}
  if(kind==='open'&&as==='tv')out.tag=this.modules.tag.tvOpen()
  return out
 }
 inspect(){return {tag:this.modules.tag.inspect()}}
 live(as,who,now,previous){
  if(as==='teacher'){
   const counts=Object.fromEntries(this.world.layout.areas.map(a=>[a.id,0]))
   for(const p of this.room.s.pupils){
    if(!p.online||!p.position||!sameZone(p.zone,'town')&&p.zone!=='tag')continue
    const area=this.world.ground.areaAt(p.position)
    if(area)counts[area.id]++
   }
   const areas={revision:this.world.revision,counts}
   const next=JSON.stringify(areas)
   if(previous.get('areas')===next)return
   previous.set('areas',next)
   return {t:now,areas}
  }
  const p=as==='student'?this.room.pupil(who):null
  const initial=!previous.size
  const data={t:now}
  for(const [key,mod] of Object.entries(this.modules)){
   if(!p&&key==='tag'){
    if(now-(previous.get('tagAt')??-Infinity)<200)continue
    previous.set('tagAt',now)
   }
   const value=p?mod.live?.(p,now):mod.tvLive?.(now)
   const next=JSON.stringify(value)
   if(previous.has(key)&&previous.get(key)===next)continue
   if(next!==undefined||previous.has(key))data[key]=value??null
   previous.set(key,next)
  }
  return initial||Object.keys(data).length>1?data:undefined
 }
}
