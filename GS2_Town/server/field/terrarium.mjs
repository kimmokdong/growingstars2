import {randomUUID} from 'node:crypto'
import {take} from './bugs.mjs'
import {species} from '../../src/field/shared/bugs.ts'
import {cooldown,food,hiddenName,nameError,names,nearTank,observeTime,pose,scene} from '../../src/field/shared/terrarium.ts'

const fail=reason=>({ok:false,reason})
const missing='곤충통에 없는 친구예요.'
const publicFriend=b=>b.hidden?{...b,name:hiddenName}:{...b}

export function create(ctx){
 const {room}=ctx
 const list=[]
 const waiting=new Map(),watching=new Map()
 let feed=null
 function reset(){
  waiting.clear()
  watching.clear()
  list.length=0
  feed=null
 }
 function leave(p){
  waiting.delete(p)
  watching.delete(p)
 }
 function near(p){
  const q=p.position
  return p.zone==='class'&&!p.sit&&!p.activity&&q?.zone==='class'&&q.warp===p.warp&&nearTank(q)
 }
 function ready(p){
  return !p.activity&&['class','hall','town','yard','gallery'].includes(p.zone)
 }
 function prepare(p,{id,name,auto},now){
  waiting.delete(p)
  if(!ready(p))return fail('활동을 마친 뒤 기증해요.')
  if(typeof id!=='string'||!p.field.bugs?.box.some(b=>b.id===id))return fail(missing)
  if(auto===true)name=names[Math.floor(ctx.random()*names.length)]
  const reason=nameError(name)
  if(reason)return fail(reason)
  const token=randomUUID()
  waiting.set(p,{id,name:name.trim(),token,at:now})
  return {token,name:name.trim()}
 }
 function donate(p,{id,token},now){
  const draft=waiting.get(p)
  if(!draft||draft.id!==id||draft.token!==token||now-draft.at>15000||!ready(p))return fail('기증을 다시 확인해 주세요.')
  waiting.delete(p)
  if(list.some(b=>b.id===id))return fail(missing)
  const bug=take(p,id)
  if(!bug)return fail(missing)
  const {species:kind,mm,pattern,habit}=bug
  list.push({id,species:kind,mm,pattern,habit,name:draft.name,giver:p.name,at:now})
  ctx.log(p,species[kind].name+' 기증','life')
  ctx.changed()
  return {id}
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
 return {reset,leave,open,desk:()=>({list:list.map(b=>({...b}))}),
  act:{'donate-preview':prepare,donate,'terrarium-feed':offer,'terrarium-observe':observe},
  teach:{'terrarium-name':edit}}
}
