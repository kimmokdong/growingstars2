import {insidePoly} from '../../src/field/shared/ground.ts'
import {sidewalks as defaultPaths,nearTraffic as defaultTraffic} from '../world.mjs'
import {at,dist,segments} from '../../src/town/map.ts'
import {bins,litter,capacity,pickRange,binRange,goalSize} from '../../src/field/shared/litter.ts'

const rest=8*60000
const stops=['gate','entrance','bus0'].map(at)
const center=b=>({x:b.center[0],z:b.center[1]})
const fail=reason=>({ok:false,reason})

function region(area,{x,z}){
 if(area.id==='front'){
  if(z<55)return '학교 앞 산책로'
  return x<16?'남쪽 산책로 서쪽':'남쪽 산책로 동쪽'
 }
 if(area.id==='west')return '서쪽 마을 '+(z<-50?'북쪽':z<0?'가운데':'남쪽')
 return area.name
}

// 편집기에서 자리를 제외해도 다른 자리의 번호가 바뀌지 않아요.
export function candidates(world){
 const {sidewalks=defaultPaths,nearTraffic=defaultTraffic}=world
 const {areas,litter:edits}=world.layout
 const skip=new Set(edits.off)
 const groups=new Map()
 function add(p,manual=false){
  const area=world.ground.areaAt(p)
  if(!area?.open||p.off||skip.has(p.id)||world.inYard(p))return
  if(!world.walkable(p.x,p.z,.4)||nearTraffic(p.x,p.z)||stops.some(s=>dist(p,s)<3))return
  if(world.layout.bins.some(b=>dist(center(b),p)<binRange+pickRange))return
  if(insidePoly(p,world.layout.battle.xy))return
  const place=region(area,p)
  const list=groups.get(place)??[]
  if(list.some(q=>q.id===p.id||dist(p,q)<2))return
  list.push({...p,area:area.id,place,manual})
  groups.set(place,list)
 }
 for(const p of edits.add??[])add(p,true)
 const bounds=areas.filter(a=>a.open).map(a=>{
  const xs=a.xy.map(p=>p[0]),zs=a.xy.map(p=>p[1])
  return [Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)]
 })
 for(const path of sidewalks){
  const [x,z,u,v]=path.bounds,margin=path.width*.5
  if(!bounds.some(([l,t,r,b])=>x-margin<=r&&u+margin>=l&&z-margin<=b&&v+margin>=t))continue
  segments(path.xy,false,([ax,az],[bx,bz],i)=>{
   const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
   for(let n=0;n*3+1.5<len;n++){
    const t=(n*3+1.5)/len,side=(n%2?1:-1)*path.width*.46/len
    add({id:'path-'+path.id+'-'+i+'-'+n,x:ax+dx*t+dz*side,z:az+dz*t-dx*side})
   }
  })
 }
 // 교문 가까운 자리부터 시작해 이미 고른 자리들과 가장 멀리 떨어진 곳을 차례로 골라요.
 const result=[]
 for(const list of groups.values()){
  const chosen=list.filter(p=>p.manual)
  const options=list.filter(p=>!p.manual)
  if(!chosen.length){
   const start=options.reduce((a,b)=>dist(a,at('gate'))<dist(b,at('gate'))?a:b)
   chosen.push(start)
   options.splice(options.indexOf(start),1)
  }
  while(chosen.length<10&&options.length){
   const gap=p=>Math.min(...chosen.map(q=>dist(p,q)))
   const next=options.reduce((a,b)=>gap(a)>gap(b)?a:b)
   chosen.push(next)
   options.splice(options.indexOf(next),1)
  }
  result.push(...chosen)
 }
 return result
}

export function create(ctx){
 const {world,room,random,changed}=ctx
 const visible=new Map(),cleaned=new Map(),groups=new Map()
 let revision,serial=0,total=0,last,stations=[]
 const bag=p=>p.field.litter??=[]
 const summary=()=>{
  const stage=Math.floor(total/goalSize)+1
  return {total,goal:stage*goalSize,stage,last}
 }
 const next=now=>now+120000+random()*120000
 function spawn(group,now,initial=false){
  const available=group.sites.filter(p=>{
   if([...visible.values()].some(v=>v.site===p.id))return false
   if((cleaned.get(p.id)??0)>now)return false
   return !room.s.pupils.some(s=>s.online&&s.zone==='town'&&s.position&&dist(p,s.position)<4)
  })
  if(!available.length)return false
  const p=available[initial?0:Math.floor(random()*available.length)]
  const near=[...visible.values()].filter(v=>v.place===p.place).map(v=>v.kind)
  // 한 구역 안에서는 아직 없는 종류부터 놓아 다섯 종류가 고르게 보이게 한다.
  const few=litter.filter(k=>!near.includes(k.id)),kinds=few.length?few:litter
  const id='litter-'+ ++serial,kind=kinds[Math.floor(random()*kinds.length)].id
  visible.set(id,{id,kind,x:p.x,z:p.z,site:p.id,place:p.place})
  group.count++
  return true
 }
 function refresh(now){
  if(revision===world.revision)return
  revision=world.revision
  stations=world.layout.bins.filter(b=>!world.ground.closedAt(...b.center,b.r))
  const old=new Map(groups)
  groups.clear()
  const sites=new Map()
  for(const p of candidates(world)){
   sites.set(p.id,p)
   if(!groups.has(p.place))groups.set(p.place,{sites:[],count:0,at:old.get(p.place)?.at??next(now)})
   groups.get(p.place).sites.push(p)
  }
  for(const [id,v] of visible){
   const p=sites.get(v.site)
   if(!p||p.x!==v.x||p.z!==v.z||p.place!==v.place)visible.delete(id)
   else groups.get(v.place).count++
  }
  for(const [name,group] of groups){
   if(old.has(name))continue
   while(group.count<4&&spawn(group,now,true)){}
  }
 }
 function reset(){
  total=serial=0
  last=revision=undefined
  visible.clear()
  cleaned.clear()
  groups.clear()
  refresh(ctx.now())
 }
 reset()
 function check(p){
  if(p.simulation||p.zone!=='town'||p.activity||p.sit)return '동네를 산책할 때 할 수 있어요.'
  if(!p.position||p.position.zone!=='town'||p.position.warp!==p.warp||!world.walkable(p.position.x,p.position.z,.2))
   return '지금 있는 곳을 확인하고 다시 눌러 주세요.'
 }
 function pick(p,data,now){
  refresh(now)
  const reason=check(p)
  if(reason)return fail(reason)
  const v=visible.get(data.id)
  if(!v)return fail(cleaned.has(data.id)?'친구가 먼저 주웠어요!':'여기에는 쓰레기가 없어요.')
  if(dist(p.position,v)>pickRange||!world.near(p.position,v))return fail('쓰레기 가까이에서 주워요.')
  const items=bag(p)
  if(items.length>=capacity)return fail('가방이 가득 찼어요. 분리함으로 가요.')
  visible.delete(v.id)
  groups.get(v.place).count--
  cleaned.set(v.site,now+rest)
  cleaned.set(v.id,now+rest)
  items.push({id:v.id,kind:v.kind})
  changed()
  return {count:items.length}
 }
 function sort(p,data,now){
  refresh(now)
  const reason=check(p)
  if(reason)return fail(reason)
  const bin=stations.find(b=>b.id===data.bin)
  if(!bin)return fail('분리함을 다시 확인해 주세요.')
  if(dist(p.position,center(bin))>binRange)return fail('분리함 가까이에서 던져요.')
  const items=bag(p),piece=items[0]
  if(!piece||piece.id!==data.id)return fail('가방에서 맨 앞 물건을 확인해 주세요.')
  if(!bins.some(b=>b.id===data.slot))return fail('다섯 칸 중 하나를 골라 주세요.')
  const kind=litter.find(k=>k.id===piece.kind)
  if(kind.bin!==data.slot)return {ok:false,wrong:true,reason:kind.hint}
  items.shift()
  total++
  last={kind:piece.kind,at:now}
  changed()
  return {count:items.length,...summary()}
 }
 return {
  archive:()=>({total,last,serial,cleaned:[...cleaned]}),
  load(data){
   // 가방 속 물건은 그대로 두고 새 물건에는 이어지는 번호를 준다.
   total=data.total;last=data.last;serial=data.serial
   revision=undefined
   visible.clear()
   groups.clear()
   for(const [id,until] of data.cleaned)if(until>ctx.now())cleaned.set(id,until)
   refresh(ctx.now())
  },
  reset,syncDistricts:()=>refresh(ctx.now()),act:{'litter-pick':pick,'litter-sort':sort},
  tick(now){
   refresh(now)
   for(const [id,until] of cleaned)if(now>=until)cleaned.delete(id)
   for(const group of groups.values()){
    if(now<group.at)continue
    group.at=next(now)
    if(group.count<6&&spawn(group,now))changed()
   }
  },
  open(){
   refresh(ctx.now())
   return {...summary(),bins:stations,visible:[...visible.values()].map(({id,kind,x,z})=>({id,kind,x,z}))}
  },
  mine:p=>({bag:bag(p).slice()}),
  desk:()=>({...summary(),areas:[...groups].map(([name,g])=>({name,count:g.count}))})
 }
}
