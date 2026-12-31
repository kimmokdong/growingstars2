import {readFileSync,writeFileSync,renameSync,mkdirSync,rmSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {randomUUID} from 'node:crypto'
import {TOWN_RADIUS,inside} from '../../src/town/map.ts'
import {districts} from '../../src/field/shared/districts.ts'
import {unjeongField} from '../../src/field/shared/outings.ts'

const defaults=JSON.parse(readFileSync(new URL('./layout.json',import.meta.url),'utf8'))
const {schema,mapVersion}=defaults
const keys=['areas','arenas','battle','habitats','bins','litter','digs']
const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const need=(ok,msg)=>{if(!ok)throw Error(msg)}
const validPoint=(p,boundary)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&
 (boundary?inside(boundary,...p):Math.hypot(...p)<=TOWN_RADIUS)
const validId=id=>typeof id==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(id)
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])
export function intersects(a,b,c,d){
 if(Math.max(a[0],b[0])<Math.min(c[0],d[0])||Math.max(c[0],d[0])<Math.min(a[0],b[0])||
    Math.max(a[1],b[1])<Math.min(c[1],d[1])||Math.max(c[1],d[1])<Math.min(a[1],b[1]))return false
 return cross(a,b,c)*cross(a,b,d)<=0&&cross(c,d,a)*cross(c,d,b)<=0
}
export function validatePoly(xy,boundary){
 need(Array.isArray(xy)&&xy.length>=3&&xy.length<=64,'경계는 점 3~64개로 그려 주세요.')
 need(xy.every(p=>validPoint(p,boundary)),'동네 안의 좌표를 골라 주세요.')
 let area=0
 for(let i=0;i<xy.length;i++){
  const a=xy[i],b=xy[(i+1)%xy.length],c=xy[(i+2)%xy.length]
  need(a[0]!==b[0]||a[1]!==b[1],'같은 점이 이어져 있어요.')
  // 운정의 경계에는 오목한 부분이 있어 두 끝점이 안쪽이어도 변은 넘어갈 수 있다.
  if(boundary)need(!boundary.some((p,j)=>intersects(a,b,p,boundary[(j+1)%boundary.length])),'구역의 선이 동네를 벗어나요.')
  need(cross(a,b,c)!==0||(b[0]-a[0])*(c[0]-b[0])+(b[1]-a[1])*(c[1]-b[1])>0,'경계가 겹쳐요.')
  area+=a[0]*b[1]-b[0]*a[1]
  for(let j=i+2;j<xy.length;j++){
   if(i===0&&j===xy.length-1)continue
   need(!intersects(a,b,xy[j],xy[(j+1)%xy.length]),'경계가 서로 교차해요.')
  }
 }
 need(Math.abs(area)>=2,'구역을 1㎡ 이상으로 넓혀 주세요.')
}
function region(v,boundary){
 need(object(v)&&validId(v.id)&&typeof v.name==='string'&&v.name.trim()&&v.name.length<=40,'구역 이름과 번호를 확인해 주세요.')
 validatePoly(v.xy,boundary)
 return {id:v.id,name:v.name,xy:v.xy}
}
function spot(v,boundary){
 need(object(v)&&validId(v.id)&&validPoint([v.x,v.z],boundary),'동네 안의 자리를 골라 주세요.')
 need(v.place===undefined||typeof v.place==='string'&&v.place.length<=60,'장소 이름을 60자까지 써 주세요.')
 return v
}
function item(key,v,boundary){
 if(key==='areas'){
  need(typeof v.open==='boolean','구역을 열지 닫을지 골라 주세요.')
  return {...region(v,boundary),open:v.open}
 }
 if(key==='arenas')return region(v,boundary)
 if(key==='digs')return spot(v,boundary)
 need(validPoint(v.center,boundary),'동네 안의 자리를 골라 주세요.')
 const {id,center,kind,yaw}=v
 if(key==='habitats'){
  need(['flowers','grass','oak'].includes(kind),'꽃, 풀, 참나무 중에서 골라 주세요.')
  const r=kind==='oak'?.42:v.r
  need(Number.isFinite(r)&&r>0&&r<=60,'서식지 크기를 확인해 주세요.')
  return {id,kind,center,r}
 }
 need(Number.isFinite(yaw)&&Math.abs(yaw)<=Math.PI*2,'분리배출함 방향을 확인해 주세요.')
 return {id,center,yaw,r:.55}
}
function apply(base,patch,boundary,reading=false){
 need(object(patch),'바꿀 내용을 확인해 주세요.')
 const edits=Object.keys(patch).filter(k=>keys.includes(k))
 need(reading||patch.schema===schema||edits.length&&edits.length===Object.keys(patch).length,'바꿀 수 있는 항목을 골라 주세요.')
 const next=structuredClone(base)
 for(const key of edits){
  const change=patch[key]
  if(key==='battle'){
   const battle={...base.battle,...change}
   need(object(change)&&validPoint(battle.safe,boundary),'안전한 자리를 확인해 주세요.')
   next.battle={...region(battle,boundary),safe:battle.safe}
  }else if(key==='litter'){
   need(object(change),'쓰레기 목록을 확인해 주세요.')
   if(reading&&change.off===undefined)continue
   need(Array.isArray(change.off)&&change.off.every(validId),'제외할 쓰레기 번호를 확인해 주세요.')
   next.litter={off:[...new Set(change.off)],...(change.add?.length?{add:change.add.map(v=>spot(v,boundary))}:{})}
  }else{
   need(Array.isArray(change)&&change.length<=256,'배치 목록을 확인해 주세요.')
   const ids=new Set()
   const partial=key==='areas'&&change.some(v=>!Object.hasOwn(v??{},'xy'))
   const rows=change.map(v=>{
    need(object(v)&&validId(v.id)&&!ids.has(v.id),'같은 번호가 있거나 번호가 잘못됐어요.')
    ids.add(v.id)
    const previous=base[key].find(b=>b.id===v.id)
    if(partial)need(previous,'등록된 구역을 골라 주세요.')
    try{return item(key,{...previous,...v},boundary)}catch(e){throw Object.assign(e,{at:v.id})}
   })
   // 일부 구역의 열림 상태만 보낸 경우 나머지 구역도 유지한다.
   if(partial){
    next.areas=base.areas.map(a=>rows.find(b=>b.id===a.id)??a)
   }else next[key]=rows
  }
 }
 return next
}
function place(layout,terrain){
 const props=[]
 for(const v of [...layout.habitats,...layout.bins]){
  const [x,z]=v.center
  const solid=v.kind==='oak'||!v.kind
  const radius=solid?v.r+.22:.22
  const valid=(x,z)=>terrain.walkable(x,z,radius)&&props.every(b=>Math.hypot(x-b.center[0],z-b.center[1])>=radius+b.r)
  if(!valid(x,z)){
   const p=terrain.nearest({x,z},valid)
   need(p,'걸어갈 수 있는 자리를 골라 주세요.')
   v.center=[p.x,p.z]
   console.warn(v.id+' 위치 조정 '+x+', '+z+' → '+p.x+', '+p.z)
  }
  if(solid)props.push(v)
 }
 return layout
}

export function loadLayout(terrain,file=process.env.GS2_FIELD_FILE||resolve('data/field-edits.json')){
 // 운정 학급의 새 지도는 작은 활동 구역도 모두 열린다. 교사가 저장한 기존 배치는 존중한다.
 const base=terrain.boundary?unjeongField(defaults):defaults
 const optional=districts.slice(1).map(d=>d.id)
 function access(ids){
  need(terrain.boundary&&Array.isArray(ids)&&ids.length<=optional.length&&
   new Set(ids).size===ids.length&&ids.every(id=>optional.includes(id)),'열고 닫을 수 있는 지도 구역을 확인해 주세요.')
  return optional.filter(id=>ids.includes(id))
 }
 let value
 if(file===null)value=place(structuredClone(base),terrain)
 else try{
  const saved=JSON.parse(readFileSync(file,'utf8'))
  need(saved?.schema===schema&&saved.mapVersion===mapVersion,'이전 지도 형식이에요.')
  value=place(apply(base,saved.edits===undefined?{}:saved.edits,terrain.boundary,true),terrain)
  if(terrain.boundary&&saved.closedDistricts!==undefined){
   try{value.closedDistricts=access(saved.closedDistricts)}
   catch{console.warn('저장된 개방 구역 번호를 확인해 주세요. 활동 배치는 유지합니다.')}
  }
 }catch(e){
  if(e.code!=='ENOENT')console.warn('동네 배치를 읽지 못해 기본 배치로 시작해요. '+e.message)
  value=place(structuredClone(base),terrain)
 }
 function update(patch){
  if(patch?.schema!==undefined)need(patch.schema===schema&&patch.mapVersion===mapVersion,'이전 지도에서 만든 배치예요.')
  // 편집기 가져오기·활동 배치 초기화는 월드 개방 설정을 바꾸지 않는다.
  const next=place(apply(patch?.schema?base:value,patch,terrain.boundary),terrain)
  if(terrain.boundary)next.closedDistricts=value.closedDistricts
  return persist(next)
 }
 function setAccess(ids){
  const closedDistricts=access(ids)
  if(closedDistricts.length===value.closedDistricts.length&&closedDistricts.every((id,i)=>id===value.closedDistricts[i]))return value
  return persist({...value,closedDistricts})
 }
 function persist(next){
  if(file===null)return value=next
  const edits=Object.fromEntries(keys.filter(k=>JSON.stringify(next[k])!==JSON.stringify(base[k])).map(k=>[k,next[k]]))
  const temp=file+'.'+randomUUID()+'.tmp'
  try{
   mkdirSync(dirname(file),{recursive:true})
   writeFileSync(temp,JSON.stringify({schema,mapVersion,edits,closedDistricts:next.closedDistricts},null,2)+'\n',{flag:'wx'})
   renameSync(temp,file)
  }catch(e){
   try{rmSync(temp,{force:true})}catch{}
   throw Error('동네 배치를 저장하지 못했어요. 저장 폴더를 확인해 주세요.')
  }
  value=next
  return next
 }
 return {base,get layout(){return value},update,setAccess}
}

export function visibleLayout(layout,as){
 if(as==='teacher')return layout
 const {digs,litter,...visible}=layout
 return visible
}
