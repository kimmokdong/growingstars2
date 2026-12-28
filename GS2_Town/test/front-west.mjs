// 서북쪽 점포의 보행 연결 시험. 게임·원본 지도는 건드리지 않는다.
// node test/front-west.mjs
import assert from 'node:assert/strict'
import {writeFile} from 'node:fs/promises'
import {scan,data,stops} from './front-grid.mjs'
import {Walking} from '../src/town/walk.ts'
import {gameCrossings,gateWalks,nearestCrossing} from '../src/town/crossings.ts'
import {squaredToSegment} from '../src/town/map.ts'
import {probes} from './road-probes.mjs'

const targets=[471689284,472299771,472299772,472299773,472299774,472299775,642102951,642102977]
const roads=data.features.filter(r=>r.layer==='road')
const round=n=>Math.round(n*1000)/1000
const dist=(x,z,road)=>Math.sqrt(Math.min(...road.xy.slice(1).map(([u,v],i)=>
  squaredToSegment(x,z,...road.xy[i],u,v))))
const point=([x,z])=>({x,z})
// 서쪽 두 상권의 지선과 북쪽 두 블록에 각각 하나씩 둔다. 미래로 긴 구간에는
// 북쪽 서점과 남쪽 미술학원에서 지나치게 멀어지지 않도록 보행 연결을 분산한다.
// 좌표는 도로 중심선에서 뽑은 게임용 후보로 실제 횡단시설의 유무를 뜻하지 않는다.
const candidates=[
 [556029778,'미래로 서점길',[-672.129,-435.419],[-686.404,-435.809],4.1,11],
 [556029778,'미래로 미술학원길',[-674.077,-364.165],[-688.351,-364.555],4.1,11],
 [1096498339,'서쪽 상가 안쪽길',[-752.824,-343.790],[-743.247,-343.520],3.65,6.3],
 [556029778,'미래로 마트 입구',[-677.171,-250.917],[-691.445,-251.308],4.1,11],
 [302744246,'미래로408번길 북쪽 상가',[-77.367,-705.109],[-80.739,-714.076],3.65,6.3],
 [642102954,'북쪽 과일가게길',[29.139,-841.014],[28.673,-833.247],3.65,4.5]
]
// 통합 전에는 후보를 메모리의 보행 판정에만 넣고 통합 후 같은 검사를 반복할 때는 중복을 피한다.
const same=(g,[id,,a,b])=>g.road===id&&g.a[0]===a[0]&&g.a[1]===a[1]&&g.b[0]===b[0]&&g.b[1]===b[1]
const added=candidates.filter(t=>!gameCrossings.some(g=>same(g,t))).map(([road,name,a,b,width,span],i)=>({
 id:'WEST-'+(i+1),road,name,a,b,width,span
}))
function install(w){
 for(const {a,b,width} of added){
   w.solid.crossing.segment(a,b,width/2)
   w.preferred.segment(a,b,width/2+.21)
 }
}
const w=new Walking(data)
const base=scan(),linked=scan(.26,install)
install(w)
const missing=g=>g.miss.filter(p=>targets.includes(p.id))
const before=missing(base),after=missing(linked)
assert.equal(after.length,0,'상가가 보행 격자에서 분리되어 있음')
const shops=linked.places.filter(p=>targets.includes(p.id))
assert.equal(new Set(shops.map(p=>p.id)).size,targets.length)
const region=linked.hubs.find(p=>p.id==='bus2').region
assert.ok(shops.every(f=>f.pick?.region===region))
assert.equal(linked.hubs.find(p=>p.id==='bus3').region,region)

const safety=[]
const keep=gameCrossings.length
let result
try{
 gameCrossings.push(...added)
 result=probes(w.walkable,w.route,gameCrossings,gateWalks)
 assert.deepEqual(result.errors,[])
 assert.equal(new Set(gameCrossings.map(q=>q.id)).size,gameCrossings.length)
 for(const g of gameCrossings){
   const {id,road,a,b,span,width}=g
   const r=roads.find(f=>f.id===road)
   assert.ok(r&&!r.restricted&&!r.tunnel&&!r.bridge&&!['trunk','trunk_link','construction'].includes(r.kind),id)
   assert.equal(r.width,span)
   assert.ok(width>3&&width<4.8)
   const x=(a[0]+b[0])*.5,z=(a[1]+b[1])*.5
   const error=dist(x,z,r)
   assert.ok(error<.002,id+' 도로 중심선 일치')
   for(const end of [a,b]){
     assert.ok(dist(...end,r)>span/2+1.1,id+' 대기 공간')
     assert.equal(nearestCrossing(...end)?.crossing.id,id)
   }
   if(!candidates.some(t=>same(g,t)))continue
   // 차로 전체를 따라 25cm 간격으로 흰 띠 양옆까지 인접 도로와의 간격을 잰다.
   const len=Math.hypot(a[0]-b[0],a[1]-b[1]),n=Math.ceil(len/.25)
   const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
   const near=roads.filter(s=>s.id!==r.id&&dist(x,z,s)<70)
   let clearance=Infinity
   for(let j=0;j<=n;j++)for(const side of [-1,0,1]){
     const t=side*width/2
     const u=a[0]+dx*len*j/n-dz*t,v=a[1]+dz*len*j/n+dx*t
     assert.ok(!w.solid.water.contains(u,v,.7))
     for(const other of near)clearance=Math.min(clearance,dist(u,v,other)-other.width/2)
   }
   assert.ok(clearance>6,id+' 다른 도로와 충분한 이격')
   safety.push({name:g.name,road,centerErrorMM:round(error*1000),clearance:round(clearance),regions:[base.region(...a),base.region(...b)]})
 }
} finally {
 gameCrossings.length=keep
}
assert.equal(safety.length,candidates.length)
// 목적지까지 실제 길 찾기 후, 생략된 선분 안쪽도 8cm 이내 간격으로 검사한다.
let samples=0,paths=0
function travel(start,end){
 const route=w.route(start,end)
 assert.ok(route.length,'안내 경로 누락 '+JSON.stringify({start,end}))
 let a=start,total=0
 for(const b of route){
   const dx=b.x-a.x,dz=b.z-a.z,length=Math.hypot(dx,dz),n=Math.ceil(length/.08)||1
   for(let i=0;i<=n;i++){
     const x=a.x+i/n*dx,z=a.z+i/n*dz
     assert.ok(w.walkable(x,z,.22),'막힌 안내 구간 '+x+','+z)
     samples++
   }
   total+=length;a=b
 }
 assert.ok(Math.hypot(a.x-end.x,a.z-end.z)<.01)
 paths++
 return total
}
const bus=id=>stops.find(t=>t.id===id)
const via=point(gameCrossings.find(g=>g.road===555994650).b)
const overview=[]
for(const f of shops){
 const stop=bus(f.x< -500?'bus2':'bus3')
 const entry=f.pick
 const row={name:f.names[0],from:stop.id,to:round(travel(stop,entry)),back:round(travel(entry,stop))}
 // 건물 정면의 양쪽 점포도 개별 왕복이 가능한지 검사한다.
 for(const s of [-.25,.25]){
   const spot={x:f.x+f.nx*2-f.nz*f.width*s,z:f.z+f.nz*2+f.nx*f.width*s}
   travel(stop,spot);travel(spot,stop)
 }
 if(f.id===471689284){
   row.fromBus1=round(travel(bus('bus1'),entry))
   const p={x:-610,z:-382}
   row.bus2Mid=round(travel(stop,p)+travel(p,entry))
   row.backMid=round(travel(entry,p)+travel(p,stop))
 }else if(stop.id==='bus2'){
   row.bus2Mid=round(travel(stop,via)+travel(via,entry))
   row.backMid=round(travel(entry,via)+travel(via,stop))
 }
 overview.push(row)
}
const tuple=([id,name,a,b,width,span])=>'  ['+id+','+JSON.stringify(name)+',['+a.map(v=>v.toFixed(3)).join(',')+'],['+b.map(v=>v.toFixed(3)).join(',')+'],'+width+','+span+']'
const content='[\n'+candidates.map(tuple).join(',\n')+'\n]\n'
assert.deepEqual(JSON.parse(content),candidates)
await writeFile(new URL('../evidence/renewal/west-crossings.json',import.meta.url),content,'utf8')
console.log(JSON.stringify({before:before.length,after:after.length,region,paths,samples,safety,overview,
 probes:{count:result.count,pairs:result.pairs,edges:result.edges,samples:result.probes,errors:result.errors}},null,2))
