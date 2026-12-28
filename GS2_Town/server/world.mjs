import {existsSync,readFileSync} from 'node:fs'
import {Walking} from '../src/town/walk.ts'
import {TOWN_RADIUS as R,squaredToSegment} from '../src/town/map.ts'
import {makeGround} from '../src/field/shared/ground.ts'
import {loadLayout} from './field/layout.mjs'

const root=new URL('../',import.meta.url)
const folder=existsSync(new URL('public/map/',root))?'public/map/':'dist/map/'
const read=name=>JSON.parse(readFileSync(new URL(folder+name+'.json',root),'utf8'))
const town=read('town'),outer=read('outer'),links=read('links')
const data={...town,features:town.features.concat(outer.features),trails:town.trails.concat(links.trails)}
const terrain=new Walking(data)
const solids=read('solids')
for(const b of solids)terrain.solid.add(b)

export const sidewalks=[
 ...data.trails,
 ...data.features.filter(f=>f.layer==='path'&&!f.restricted&&!f.crossing&&!f.bridge&&f.kind!=='cycleway')
]
export const nearTraffic=(x,z)=>terrain.solid.road.contains(x,z,2.5)||terrain.solid.crossing.contains(x,z,3)

function nearest(p,valid,closed){
 if(valid(p.x,p.z))return p
 let best,dist=Infinity,min=0
 const step=.25
 // 닫힌 구역에서 가장 가까운 경계보다 안쪽에 있는 점은 모두 제외한다.
 if(closed){
  const xy=closed.xy
  min=Math.sqrt(Math.min(...xy.map(([x,z],i)=>{
   const [u,v]=xy[(i+1)%xy.length]
   return squaredToSegment(p.x,p.z,x,z,u,v)
  })))
 }
 const first=Math.max(1,Math.floor(min/step*Math.SQRT1_2))
 for(let n=first;n<=R*2/step&&n*step<dist;n++){
  for(let i=-n;i<=n;i++)for(const side of [-1,1]){
   const x=p.x+i*step,z=p.z+side*n*step
   const d=Math.hypot(i,n)*step
   if(d<min||d>=dist)continue
   if(valid(x,z)){best={x,z};dist=d}
   if(Math.abs(i)<n&&valid(p.x+side*n*step,p.z+i*step)){
    best={x:p.x+side*n*step,z:p.z+i*step};dist=d
   }
  }
 }
 return best
}
const road=(x,z)=>terrain.solid.road.contains(x,z,.2)&&!terrain.solid.crossing.contains(x,z,-.2)
const inYard=terrain.inYard

export function createWorld(file,pilot=false){
 let surface=terrain
 const store=loadLayout({walkable:terrain.walkable,nearest},file)
 let ground=makeGround(store.layout),revision=0
 const walkable=(x,z,r=.22)=>surface.walkable(x,z,r)&&!ground.blocked(x,z,r)
 // 지형은 한 번만 만들고 편집 시 길찾기 결과와 격자만 새로 계산한다.
 const paths=()=>{
  const walk=new Walking(data,true)
  Object.assign(walk,{solid:surface.solid,preferred:surface.preferred,walkable})
  return walk
 }
 let walk=paths()
 const span=pilot?2048:R,side=span*2+1
 const key=(x,z)=>x+span+(z+span)*side
 const grid=new Uint8Array(side**2)
 const edges=new Uint8Array(grid.length)
 const cell=(x,z)=>grid[key(x,z)]||=walkable(x,z)?1:2
 function canStep(x,z,k){
  const a=key(x,z),bit=1<<k
  if(edges[a]&bit)return true
  const u=x+dx[k],v=z+dz[k]
  if(cell(u,v)!==1||k>=4&&(cell(x,v)!==1||cell(u,z)!==1))return false
  if(!walkable((x+u)*.5,(z+v)*.5))return false
  edges[a]|=bit
  edges[key(u,v)]|=1<<(k^2)
  return true
 }
 // 활동 장소 주변의 보행 연결만 미리 확인한다. 거리 계산은 요청한 반경에서 시작한다.
 function prepare(){
  const {battle,arenas,habitats,bins}=store.layout
  const regions=[battle.xy,...arenas.map(a=>a.xy),...[...habitats,...bins].map(a=>[a.center])]
  for(const xy of regions){
   const xs=xy.map(p=>p[0]),zs=xy.map(p=>p[1])
   const left=Math.floor(Math.min(...xs))-60,right=Math.ceil(Math.max(...xs))+60
   const top=Math.floor(Math.min(...zs))-60,bottom=Math.ceil(Math.max(...zs))+60
   if(right-left>300||bottom-top>300)continue
   for(let z=top;z<=bottom;z++)for(let x=left;x<=right;x++){
    if(x*x+z*z>=R*R||cell(x,z)!==1)continue
    for(const k of [0,1,4,5])canStep(x,z,k)
   }
  }
 }
 const clear=(a,b,r=.22)=>walkable(a.x,a.z,r)&&walk.clear(a,b,r)
 // 밑동·돌을 사이에 둔 가까운 친구는 닿은 것으로, 벽 너머는 닿지 않은 것으로 본다.
 function near(a,b){
  if(clear(a,b))return true
  return [[a,b],[b,a]].some(([from,to])=>{
   const path=walk.route(from,to)
   const total=path.reduce((n,p,i)=>n+Math.hypot(p.x-(path[i-1]??from).x,p.z-(path[i-1]??from).z),0)
   return path.length>0&&total<6.5
  })
 }
 function refresh(before,after){
  const obstacles=layout=>[
   ...layout.areas.filter(a=>!a.open),...layout.habitats.filter(h=>h.kind==='oak'),...layout.bins
  ]
  const old=obstacles(before),next=obstacles(after)
  const changed=(a,b)=>a.filter(v=>!b.some(w=>JSON.stringify(v)===JSON.stringify(w)))
  const dirty=[...changed(old,next),...changed(next,old)]
  if(!dirty.length)return
  walk=paths()
  for(const v of dirty){
   const xy=v.xy??[v.center],pad=2+(v.r??0)
   const xs=xy.map(p=>p[0]),zs=xy.map(p=>p[1])
   const left=Math.max(-R,Math.floor(Math.min(...xs)-pad)),right=Math.min(R,Math.ceil(Math.max(...xs)+pad))
   const top=Math.max(-R,Math.floor(Math.min(...zs)-pad)),bottom=Math.min(R,Math.ceil(Math.max(...zs)+pad))
   for(let z=top;z<=bottom;z++){
    grid.fill(0,key(left,z),key(right,z)+1)
    edges.fill(0,key(left,z),key(right,z)+1)
   }
  }
 }
 function update(patch){
  const before=store.layout,value=store.update(patch)
  ground=makeGround(value)
  refresh(before,value)
  revision++
  return value
 }
 const reach=(target,limit)=>distances(target,limit,walkable,clear,canStep)
 // 로컬 검수 학급의 메모리에만 적용한다. 차도·기타 시설물·활동 설정은 유지한다.
 function preview(packet,props,applyPilot){
  const extended=packet?.full===true
  const within=b=>extended?Math.abs(b.x)<2500&&Math.abs(b.z)<2500:b.x>=70&&b.x<=195&&b.z>=-150&&b.z<=-44
  if(!Array.isArray(props)||props.length>(extended?22000:500)||!props.every(b=>within(b)&&
     [b.x,b.z,b.u,b.v,b.r].every(Number.isFinite)&&Math.hypot(b.x-b.u,b.z-b.v)<(extended?180:30)&&b.r>=0&&b.r<(extended?15:6)))
    throw Error('시범 구역 조경 자료 오류')
  const next={...data}
  applyPilot(next,packet)
  const fresh=new Walking(next)
  for(const b of solids)if(!extended&&!within(b))fresh.solid.add(b)
  for(const {x,z,u,v,r,polygon} of props){
   if(!polygon)fresh.solid.segment([x,z],[u,v],r)
   else if(Array.isArray(polygon)&&(extended?polygon.length>=3&&polygon.length<=128:polygon.length===4)&&polygon.every(([a,b])=>a>=x&&a<=u&&b>=z&&b<=v))
    fresh.solid.polygon(polygon,r)
   else throw Error('검수용 시설물 윤곽 오류')
  }
  surface=fresh
  walk=paths();grid.fill(0);edges.fill(0)
 }
 return {walkable,clear,near,route:(a,b)=>walk.route(a,b),road:pilot?(x,z)=>surface.solid.road.contains(x,z,.2)&&!surface.solid.crossing.contains(x,z,-.2):road,inYard,reach,update,prepare,
  ...(pilot?{preview,curb:p=>nearest(p,(x,z)=>walkable(x,z,.32)&&!surface.solid.road.contains(x,z,.42)),onRoad:(x,z)=>surface.solid.road.contains(x,z,.2),
     trafficStep:(x,z)=>surface.walkable(x,z,.18,true)&&!ground.blocked(x,z,.18)}:{}),
  nearest:p=>nearest(p,walkable,ground.closedAt(p.x,p.z)),get ground(){return ground},base:store.base,get layout(){return store.layout},get revision(){return revision}}
}

const dx=[1,0,-1,0,1,-1,-1,1],dz=[0,1,0,-1,1,1,-1,-1]
function distances(target,limit,walkable,clear,canStep){
 if(!Number.isFinite(limit)||limit<0||!walkable(target.x,target.z))return {distance:()=>Infinity}
 limit=Math.min(limit,R*2)
 const radius=Math.ceil(limit),width=radius*2+1
 const ox=Math.round(target.x)-radius,oz=Math.round(target.z)-radius
 const costs=new Float64Array(width*width).fill(Infinity)
 const heap=[]
 const push=(i,d)=>{
  if(d>limit||costs[i]<=d)return
  costs[i]=d
  let k=heap.length
  while(k>0){
   const parent=(k-1)>>1
   if(heap[parent].d<=d)break
   heap[k]=heap[parent];k=parent
  }
  heap[k]={i,d}
 }
 const index=(x,z)=>x-ox+(z-oz)*width
 for(let x=Math.floor(target.x);x<=Math.ceil(target.x);x++)for(let z=Math.floor(target.z);z<=Math.ceil(target.z);z++){
  if(clear(target,{x,z}))push(index(x,z),Math.hypot(x-target.x,z-target.z))
 }
 while(heap.length){
  const {i,d}=heap[0],last=heap.pop()
  if(heap.length){
   let at=0
   while(at*2+1<heap.length){
    let child=at*2+1
    if(child+1<heap.length&&heap[child+1].d<heap[child].d)child++
    if(heap[child].d>=last.d)break
    heap[at]=heap[child];at=child
   }
   heap[at]=last
  }
  if(d!==costs[i]||d+1>limit)continue
  const x=ox+i%width,z=oz+Math.floor(i/width)
  for(let k=0;k<dx.length;k++){
   const next=d+(k<4?1:Math.SQRT2),j=i+dx[k]+dz[k]*width
   if(next>limit||next>=costs[j])continue
   if(canStep(x,z,k))push(j,next)
  }
 }
 function distance(p){
  if(p.x===target.x&&p.z===target.z)return 0
  if(Math.abs(p.x-target.x)>limit||Math.abs(p.z-target.z)>limit)return Infinity
  let best=Infinity
  for(let x=Math.floor(p.x);x<=Math.ceil(p.x);x++)for(let z=Math.floor(p.z);z<=Math.ceil(p.z);z++){
   if(x<ox||x>=ox+width||z<oz||z>=oz+width)continue
   const d=costs[index(x,z)]
   if(!Number.isFinite(d))continue
   if(x===p.x&&z===p.z)return d
   const total=d+Math.hypot(x-p.x,z-p.z)
   if(total<best&&total<=limit&&clear(p,{x,z}))best=total
  }
  return best
 }
 return {distance}
}

export const world=createWorld()
export const {walkable,clear,route,reach}=world
export {road,inYard}
export default world
