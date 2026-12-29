// 현재 게임의 필지와 건물에 맞춘 단지 안길. 전체 지도 검수 자료를 갱신한 뒤 한 번 생성한다.
// node tools/estate-streets.mjs [--write]  기본은 실제 파일을 바꾸지 않는 검수 모드다.
import {readFileSync,writeFileSync} from 'node:fs'
import {inside,segments,squaredToSegment} from '../src/town/map.ts'
import {Space} from '../src/town/walk.ts'
import {estateLots,drivewayEstates} from '../src/town/parkingPlan.ts'
import {gardenPlots} from '../src/town/gardenPlots.ts'
const read=s=>JSON.parse(readFileSync(s+'.json','utf8'))
const d=read('evidence/map-pilot/plan-source'),env=read('src/town/environment')
env.estates=drivewayEstates(env.estates)
const {props}=read('evidence/map-pilot/planting-base')
const dist=([x,z],[u,v])=>Math.hypot(x-u,z-v)
const lerp=([x,z],[u,v],t)=>[x+t*(u-x),z+t*(v-z)]
const fixed=p=>p.map(t=>+t.toFixed(3))
const span=(p,q,check)=>{
 const n=Math.max(1,Math.ceil(dist(p,q)/.68))
 for(let i=0;i<=n;i++)if(!check(...lerp(p,q,i/n)))return false
 return true
}
// 교사동·운동장·담·기존 주민 시설을 먼저 제외하고, 보도와 출입부에는 주차를 허용하지 않는다.
const hard=new Space(),foot=new Space(),alleys=new Space(),keep=new Space(),external=new Space(),edge=new Space()
segments(d.boundary,true,(p,q)=>edge.segment(p,q,.04))
for(const f of d.features){
 if(f.tunnel)continue
 if(['building','campus','playground','pitch','lake','parking','park'].includes(f.layer)||f.kind==='construction')
  hard.polygon(f.xy,f.layer==='building'?1.24:.26,f.holes)
 if(['water','rail','wall'].includes(f.layer))segments(f.xy,false,(p,q)=>hard.segment(p,q,f.width*.5+.36))
 if(f.layer==='road'){
  segments(f.xy,f.closed,(p,q)=>{
   keep.segment(p,q,f.width*.5+1.8)
   if(f.kind!=='service')external.segment(p,q,f.width*.5+.38)
   else alleys.segment(p,q,1.4)
  })
 }
 if(f.layer==='path')segments(f.xy,false,(p,q)=>{
  if(f.kind==='alley'&&!f.restricted)alleys.segment(p,q,1.45)
  else foot.segment(p,q,f.width*.5+.45)
  keep.segment(p,q,f.width*.5+.28)
 })
}
for(const b of props){
 // 자동 생성 나무는 차로를 그리기 전 비운다. 가로등과 조형물은 원래 자리를 지킨다.
 const modelYard=b.x>=70&&b.x<=195&&b.z>=-150&&b.z<=-44
 if(!modelYard&&!b.polygon&&b.x===b.u&&b.z===b.v&&b.r>=.22&&b.r<=.41)continue
 hard.add(b)
}
for(const [,x,z,r] of Object.values(gardenPlots))hard.dot(x,z,r+.7)
for(const e of env.estates)for(const [kind,x,z,w,h] of e.lots)hard.box(x,z,w*2,h*2)
for(const [id,k,x,z,,scale] of env.items){
 if(['tea','bike','car','truck','van','bench','lamp','market','rest','shade','arch','planter'].includes(k)||id.startsWith('pilot-')){
  // 도로를 비우려고 옮긴 자동 소품은 ID에 있는 최초 좌표를 써야 다음 생성 때도 같은 길이 나온다.
  const origin=id.match(/(?:^|-)[a-z]+-(-?\d+)_(-?\d+)$/)
  const [u,v]=origin?[+origin[1]/100,+origin[2]/100]:[x,z]
  hard.dot(u,v,scale*env.types[k][2])
 }
}
const roads=d.features.filter(f=>f.layer==='road'&&!f.bridge&&!f.tunnel&&!f.restricted&&['residential','tertiary','secondary','unclassified'].includes(f.kind))
const nearJunction=new Space()
for(const f of roads)for(const p of [f.xy[0],f.xy.at(-1)])nearJunction.dot(...p,7)
for(const f of d.features)if(f.crossing)segments(f.xy,false,(a,b)=>nearJunction.segment(a,b,f.width/2+4))
const plans=[]
for(const [ix,lot] of estateLots.entries()){
 const {x,z,n,town,w}=lot,hub=[x,z]
 const parcel=d.features.find(f=>f.layer==='parcel'&&inside(f.xy,x,z)&&f.kind==='residential')
 const estate=env.estates.find(e=>e.town===town&&e.n===n)
 const [l,t,r,b]=parcel.bounds
 const block=d.features.filter(f=>f.kind==='apartments'&&inside(parcel.xy,...f.xy[0]))
 const center=block.map(f=>[(f.bounds[0]+f.bounds[2])/2,(f.bounds[1]+f.bounds[3])/2])
 const gate=estate.lots.find(a=>a[0]==='entry')?.slice(1,3)??[83,-100]
 const fence=new Space(),park=new Space()
 segments(parcel.xy,true,(a,b)=>fence.segment(a,b,.04))
 for(const s of [-1,1])park.box(x,z+s*5.7,w-.5,5.34)
 const offLimits=(u,v,h)=>hard.contains(u,v,h)||park.contains(u,v,h)||edge.contains(u,v,h)
 const free=(u,v,h)=>inside(parcel.xy,u,v)&&inside(d.boundary,u,v)&&!fence.contains(u,v,h)&&!offLimits(u,v,h)&&!external.contains(u,v,h)
 // 2m 격자에서 도로 폭과 기존 골목을 반영한 최소비용 경로를 찾고 실제 폭을 다시 대조한다.
 const step=2,W=Math.ceil((r-l)/step)+5,H=Math.ceil((b-t)/step)+5,N=W*H
 const xy=i=>[Math.floor(l)-4+(i%W)*step,Math.floor(t)-4+Math.floor(i/W)*step]
 const cell=([u,v])=>Math.round((u-Math.floor(l)+4)/step)+W*Math.round((v-Math.floor(t)+4)/step)
 const cost=new Float32Array(N),parent=new Int32Array(N),score=new Float64Array(N),root=new Map()
 const moves=[1,-1,W,-W,1-W,1+W,-1-W,-1+W]
 for(let i=0;i<N;i++){
  const [u,v]=xy(i)
  if(!free(u,v,2.21))continue
  cost[i]=(free(u,v,3.55)?1:free(u,v,2.97)?1.33:2.48)*(alleys.contains(u,v)?.68:foot.contains(u,v)?1.65:1)
 }
 function anchor(p,max=8){
  let best=max,j=-1
  const m=cell(p),radius=Math.ceil(max/step)
  for(let a=-radius;a<=radius;a++)for(let s=-radius;s<=radius;s++){
   const i=m+W*a+s
   if(!cost[i])continue
   const q=xy(i),d=dist(p,q)
   if(d<best&&span(p,q,(u,v)=>free(u,v,2.08))){j=i;best=d}
  }
  return j
 }
 // 비용이 줄어든 칸만 다음 탐색에 넣는다.
 function flood(seeds=root,avoid){
  score.fill(Infinity);parent.fill(-1)
  const queue=[],pending=new Uint8Array(N)
  for(const i of seeds.keys()){score[i]=0;queue.push(i);pending[i]=1}
  for(let k=0;k<queue.length;k++){
   const i=queue[k]
   pending[i]=0
   for(let j=0;j<moves.length;j++){
    const m=moves[j],to=i+m
    if(!cost[to])continue
    if(j>=4&&(!cost[i+(m>0?W:-W)]||!cost[to-(m>0?W:-W)]))continue
    const total=score[i]+cost[to]*(j>=4?2.83:2)+(parent[i]>=0&&i-parent[i]!==m?1.14:0)+(avoid?.[to]??0)
    if(total>=score[to])continue
    score[to]=total;parent[to]=i
    if(!pending[to]){pending[to]=1;queue.push(to)}
   }
  }
 }
 const links=[],entries=[]
 function add(p,q,width){
  if(dist(p,q)<.05)return
  p=fixed(p);q=fixed(q)
  links.push([p,q,width])
  const count=Math.ceil(dist(p,q)/1.15)
  for(let k=0;k<=count;k++){
   const v=lerp(p,q,k/count),j=anchor(v,2.1)
   if(j>=0&&!root.has(j))root.set(j,v)
  }
 }
 for(const s of [-1,1]){
  const start=[x+s*(w/2-.35),z]
  add(hub,start,5.9)
  for(const d of [6,4,2.5]){
   const tip=[start[0]+s*d,z]
   if(!span(start,tip,(u,v)=>free(u,v,2.1)))continue
   add(start,tip,4.7)
   break
  }
 }
 if(!root.size)throw Error(town+n+'단지 주차장 출구를 찾지 못함')
 function route(start,at,goal=root){
  if(!Number.isFinite(score[at]))return false
  const path=[start]
  for(let i=at;i>=0;i=parent[i]){
   path.push(xy(i))
   if(parent[i]<0)path.push(goal.get(i))
  }
  const lines=[]
  for(let k=0;k<path.length-1;){
   let j=Math.min(k+36,path.length-1),width
   for(;j>k;j--){
    const p=path[k],q=path[j],len=dist(p,q)
    if(j-k>2&&path.slice(k+1,j).some(m=>squaredToSegment(...m,...p,...q)>Math.min(5,1.32+.038*len)**2))continue
    width=[6,5.3,4.5,3.95].find(w=>span(p,q,(u,v)=>free(u,v,w/2+.06)))
    if(width)break
   }
   if(!width)return false
   lines.push([path[k],path[j],width]);k=j
  }
  for(const seg of lines)add(...seg)
  return true
 }
 // 외부 도로의 아스팔트 안쪽에서 시작해 보도를 직각으로 통과한다.
 const gates=[]
 for(const f of roads){
  if(f.bounds[0]>r+36||f.bounds[1]>b+36||f.bounds[2]<l-36||f.bounds[3]<t-36)continue
  segments(f.xy,f.closed,(a,z)=>{
   const len=dist(a,z)
   for(let j=1.5;j<len;j+=3){
    const p=lerp(a,z,j/len)
    if(p[0]<l-34||p[0]>r+34||p[1]<t-34||p[1]>b+34||nearJunction.contains(...p,3))continue
    for(const s of [1,-1]){
     const normal=h=>[p[0]-s*h*(z[1]-a[1])/len,p[1]+s*h*(z[0]-a[0])/len]
     const from=normal(f.width/2-.68)
     for(let gap=12;gap<35;gap+=2){
      const to=normal(f.width/2+gap)
      if(!free(...to,3.12))continue
      if(!span(from,to,(x,z)=>!offLimits(x,z,3.1)&&inside(d.boundary,x,z)))break
      const id=anchor(to,3.4)
      if(id>=0)gates.push({id,road:f.id,name:f.name,from:fixed(from),to:fixed(to)})
      break
     }
    }
   }
  })
 }
 // 한빛 3단지는 공원 사이의 좁은 목을 통해 미래로408번길로 나간다.
 // 원본에서 보행 겸용인 이 길을 따라 한빛로까지 차도를 연속으로 포장한다.
 if(parcel.id===642080937){
  const approach=d.features.find(f=>f.id===643634219).xy
  const street=d.features.find(f=>f.id===302744246)
  const curb=street.xy.slice(0,street.xy.findIndex(p=>dist(p,approach[0])<.1)+1)
  const to=approach.at(-1),id=anchor(to,11)
  if(!curb.length||id<0)throw Error('미래로408번길 연결점 확인 필요')
  gates.push({id,road:302744848,name:'한빛로 · 미래로408번길',from:curb[0],to,via:[...curb,...approach.slice(1)]})
 }
 flood()
 for(let pass=0;pass<(block.length>=16?3:2);pass++){
  const options=gates.filter(g=>isFinite(score[g.id])&&entries.every(e=>dist(e.from,g.from)>100))
  const value=g=>{
   const far=pass?Math.min(...entries.map(e=>dist(e.from,g.from))):0
   return pass===0?dist(g.from,gate)+score[g.id]*.33:score[g.id]*.16-far-(entries.every(e=>g.road!==e.road)?42:0)
  }
  options.sort((a,b)=>value(a)-value(b))
  for(const g of options){
   if(!route(g.to,g.id))continue
   if(g.via)segments(g.via,false,(a,b,j)=>add(a,b,j<g.via.length-4?6:4.5))
   else add(g.from,g.to,6)
   entries.push({road:g.road,name:g.name,from:g.from,to:g.to})
   flood()
   break
  }
 }
 if(!entries.length){console.warn(town+n+'단지 입구 미연결',gates.length,root.size);continue}
 // 주차장 양 끝을 잇는 우회로. 이미 그린 축 바로 옆에 겹쳐지는 지름길은 채택하지 않는다.
 const byLane=p=>Math.sqrt(Math.min(...links.map(([a,b])=>squaredToSegment(...p,...a,...b))))
 const laneTargets=()=>[...root.keys()].map(i=>({i,p:root.get(i)}))
 const ends=laneTargets()
 let loop=false
 for(const side of [-1,1]){
  const q=[x+side*(w*.5+4),z]
  const id=anchor(q,5)
  if(id<0||!free(...q,2.13))continue
  const alt=new Map(ends.filter(e=>dist(q,e.p)>Math.max(51,w+18)).map(e=>[e.i,e.p]))
  if(!alt.size)continue
  const avoid=new Float32Array(N),network=new Space()
  for(const [a,b] of links)network.segment(a,b,12)
  for(let i=0;i<N;i++)if(cost[i]&&network.contains(...xy(i)))avoid[i]=11
  flood(alt,avoid)
  if(!isFinite(score[id]))continue
  const path=[]
  for(let j=id;j>=0;j=parent[j])path.push(xy(j))
  if(path.length<24||path.length>140||path.filter(p=>byLane(p)>13).length<11)continue
  if(!span([x+side*(w*.5-.35),z],q,(a,b)=>free(a,b,2.07)))continue
  if(route(q,id,alt)){add([x+side*(w*.5-.35),z],q,4.1);loop=true;break}
 }
 flood()
 // 주차램프·충전소 및 주도로에서 먼 주동까지 안길을 뻗는다.
 const follow=(p,max,near)=>{
  if(byLane(p)<near)return
  const choices=[]
  const m=cell(p),radius=Math.ceil(max/step)
  for(let a=-radius;a<=radius;a++)for(let s=-radius;s<=radius;s++){
   const i=m+W*a+s
   if(!isFinite(score[i])||!cost[i])continue
   const q=xy(i),d=dist(p,q)
   if(d>max||!free(...q,3.25))continue
   choices.push({q,i,value:d+score[i]*.066+cost[i]*1.6})
  }
  for(const c of choices.sort((a,b)=>a.value-b.value)){
   if(route(c.q,c.i)){flood();return}
  }
 }
 for(const [kind,u,v,,h] of estate.lots)if(kind==='garage'||kind==='charging'||kind==='entry'){
  const a=[u+(kind==='entry'?4.65:0),v+h+3.25]
  follow(a,10,5.8)
 }
 for(const p of center.sort((a,b)=>byLane(b)-byLane(a)))follow(p,38,47)
 // 지하 진입램프와 전기차 충전면은 정면에 짧은 진입판을 두고 차로 중심선에 접속한다.
 const spurs=links.length
 if(n===8)add([97,-97],[130,-96.35],5.28)
 const portals=[]
 for(const [kind,u,v,,h] of estate.lots){
  if(!['garage','charging','entry'].includes(kind))continue
  const x=u+(kind==='entry'?5:0),z=v+h-.36
  const starts=kind==='entry'?[-1,1]:[1]
  const options=[]
  for(const dir of starts){
   const p=[x,dir===1?z:v-h+.32]
   for(const [a,b] of links.slice(0,spurs)){
    const dx=b[0]-a[0],dz=b[1]-a[1]
    for(const depth of [3.23,2.25,1.26]){
     const corner=[p[0],p[1]+dir*depth]
     const f=Math.min(1,Math.max(0,((corner[0]-a[0])*dx+(corner[1]-a[1])*dz)/(dx*dx+dz*dz)))
     const end=lerp(a,b,f)
     if(dist(p,end)>28)continue
     if(kind!=='entry'&&end[1]<p[1]-.4&&Math.abs(end[0]-p[0])<5.5)continue
     // 자기 시설의 입구 구간만 예외로 둔다.
     const valid=(x,z,radius)=>{
      if(Math.abs(x-u)<(kind==='entry'?7:5)+radius&&Math.abs(z-v)<h+radius+.25)return true
      return !offLimits(x,z,radius)
     }
     const width=[4.6,3.88,3.24].find(w=>span(corner,end,(x,z)=>valid(x,z,w*.5-.03)))
     if(!width)continue
     options.push({p,corner,end,width,score:dist(corner,end)+depth*.25+(4.6-width)*2})
    }
   }
  }
  if(!options.length){console.warn('진입판 확인',town,n,kind,u,v);continue}
  const {p,corner,end,width}=options.sort((a,b)=>a.score-b.score)[0]
  const begin=links.length
  add(p,corner,kind==='charging'?6.7:kind==='garage'?5.6:3.68)
  add(corner,end,width)
  portals.push({kind,begin})
 }
 // 2.72m 폭의 주차열을 안길의 실제 방향으로 회전한다. 주차 차량 앞은 항상 연결된 차로다.
 const network=new Space(),taken=new Space()
 taken.box(x,z,w+2,lot.d+2.1)
 for(const [a,b,width] of links)network.segment(a,b,width/2-.18)
 const rows=[]
 const doors=new Space()
 for(const f of block)doors.polygon(f.xy,3.75)
 const rank=[]
 for(const [index,[a,b,width]] of links.entries()){
  const len=dist(a,b)
  if(index>=spurs||len<13.5||width<4.45)continue
  const yaw=Math.atan2(a[1]-b[1],b[0]-a[0]),cos=Math.cos(yaw),sin=Math.sin(yaw)
  for(const s of [-1,1]){
   const at=(u,v)=>[a[0]+u*cos+v*s*sin,a[1]-u*sin+v*s*cos]
   let row=[]
   function save(){
    if(row.length>=3)rank.push({index,s,yaw:yaw+(s===1?Math.PI:0),points:row})
    row=[]
   }
   const count=Math.floor((len-4)/2.72)
   for(let j=0;j<count;j++){
    const u=len/2+(j+.5-count*.5)*2.72
    const d=width*.5+2.68
    let ok=true
    for(const du of [-1.32,0,1.32])for(const v of [-2.59,-1.27,0,1.27,2.59]){
     const [x,z]=at(u+du,d+v)
     if(doors.contains(x,z,.26)||!free(x,z,.23)||keep.contains(x,z,.2)||network.contains(x,z,.18)||taken.contains(x,z,.27)){ok=false;break}
    }
    if(!ok){save();continue}
    row.push(fixed(at(u,d)))
    if(row.length>=9){save();j++}
   }
   save()
  }
 }
 let spaces=0
 for(const row of rank.sort((a,b)=>b.points.length-a.points.length)){
  if(spaces>=Math.max(44,block.length*5))break
  const dx=Math.sin(row.yaw),dz=Math.cos(row.yaw)
  const busy=([x,z])=>[-1.68,0,1.68].some(d=>taken.contains(x+d*dx,z+d*dz,1.55))
  if(row.points.some(busy))continue
  for(const [x,z] of row.points)taken.segment([x-dx*1.57,z-dz*1.57],[x+dx*1.57,z+dz*1.57],1.56)
  rows.push({link:row.index,yaw:+row.yaw.toFixed(6),points:row.points})
  spaces+=row.points.length
 }
 const total=Math.round(links.reduce((s,[a,b])=>s+dist(a,b),0))
 console.log(town+n,entries.map(a=>a.name||a.road).join('/'),loop?'순환':'분기',total+'m',links.length+'구간',spaces+'면',rows.length+'열',Math.round(Math.max(...center.map(byLane)))+'m')
 plans.push({id:parcel.id,entries,links,rows,loop,spurs,portals})
}
if(plans.length!==estateLots.length)throw Error('일부 주차장 진입로 누락')
if(process.argv.includes('--write'))writeFileSync('src/town/estateStreets.json',JSON.stringify(plans)+'\n')
