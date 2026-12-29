import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import {inside,segments,squaredToSegment} from '../src/town/map.ts'
import {expandArea} from '../src/town/pilotDistrict.ts'
import {Walking,Space} from '../src/town/walk.ts'
import {streetPlans,extraBays,inDrive} from '../src/town/estateDrive.ts'
import {estateLots,estateBays,inParking,parkingPlan} from '../src/town/parkingPlan.ts'

const rectangle=(id,layer,x,z,w,d)=>({id,layer,closed:true,bounds:[x,z,x+w,z+d],
 xy:[[x,z],[x+w,z],[x+w,z+d],[x,z+d]]})

test('주차선은 부지 안쪽에 있고 중앙의 건물과 보행로를 침범하지 않는다',()=>{
 const lot=rectangle(1,'parking',0,0,80,56)
 lot.holes=[rectangle(2,'hole',23,17,9,13).xy]
 const block=rectangle(3,'building',45,8,14,24)
 const path={id:4,layer:'path',width:3.2,xy:[[2,42],[78,42]],bounds:[2,42,78,42]}
 const data={features:[lot,block,path],trails:[]}
 const bays=parkingPlan(data)
 assert.ok(bays.length>36)
 assert.deepEqual(parkingPlan(data),bays)
 assert.ok(bays.some(b=>b.model<0)&&bays.some(b=>b.model>=0))
 for(const {x,z,yaw} of bays){
  const c=Math.cos(yaw),s=Math.sin(yaw)
  for(const a of [-1.3,0,1.3])for(const b of [-2.5,0,2.5]){
   const u=x+c*a+s*b,v=z-s*a+c*b
   assert.ok(inside(lot.xy,u,v))
   assert.ok(!inside(block.xy,u,v)&&!inside(lot.holes[0],u,v))
   assert.ok(Math.abs(v-42)>1.6)
  }
 }
})

test('단지 주차면은 고정되며 8단지 줄놀이터에는 차량과 차로가 없다',()=>{
 const bays=estateBays()
 assert.equal(estateLots.length,12)
 assert.deepEqual(bays,estateBays())
 for(const [i,{x,z,w,d}] of estateLots.entries()){
  const lot=bays.filter(b=>b.lot===-i-1),cars=lot.filter(b=>b.model>=0)
  if(estateLots[i].play){
   assert.equal(estateLots[i].n,8)
   assert.equal(lot.length,0)
   assert.ok(!inParking(x,z)&&!inDrive(x,z,7.5))
   continue
  }
  assert.ok(cars.length>=8&&cars.length<=16&&cars.length<lot.length)
  for(const bay of lot){
   assert.ok(inParking(bay.x,bay.z))
   assert.ok(Math.abs(bay.x-x)+1.36<w/2)
   assert.ok(Math.abs(bay.z-z)+2.58<d/2&&Math.abs(Math.abs(bay.z-z)-5.58)<1e-7)
  }
 }
 const env=JSON.parse(readFileSync(new URL('../src/town/environment.json',import.meta.url),'utf8'))
 assert.equal(env.items.filter(([, ,x,z])=>inParking(x,z,.6)).length,0)
 assert.deepEqual(env.items.filter(([,k,x,z,,s])=>inDrive(x,z,env.types[k][2]*s+.05)).map(r=>r[0]),[])
})

const hits=(p,[a,b])=>squaredToSegment(...p,...a,...b)<.01**2

test('외곽 도로 한 곳에서 각 단지의 모든 차로·램프·충전면·주차 마당까지 연결된다',()=>{
 assert.equal(streetPlans.length,estateLots.length)
 for(const [i,{entries,links,rows,portals}] of streetPlans.entries()){
  const {town,n,x,z}=estateLots[i],title=town+n+'단지'
  assert.ok(entries.length&&portals.some(p=>p.kind==='garage')&&portals.some(p=>p.kind==='charging'),title)
  // 한 진입구에서만 출발한다. 나머지 진입구가 단지 안쪽에서 끊겨도 잡아낸다.
  const seen=new Set(links.filter(l=>hits(entries[0].from,l)))
  const queue=[...seen]
  for(const a of queue){
   for(const b of links){
    if(seen.has(b))continue
    if(hits(a[0],b)||hits(a[1],b)||hits(b[0],a)||hits(b[1],a)){
     seen.add(b);queue.push(b)
    }
   }
  }
  assert.equal(seen.size,links.length,title)
  if(estateLots[i].play)assert.ok(links.some(l=>hits([320.34,-79],l)),title)
  else assert.ok(links.some(l=>hits([x,z],l)),title)
  assert.ok(entries.every(e=>links.some(l=>hits(e.from,l))),title)
  assert.ok(links.every(([,,width])=>width>=3.2),title)
  const parked=extraBays.filter(b=>b.lot===-1-i)
  assert.ok(parked.filter(b=>b.model>=0).length>=25&&parked.some(b=>b.model<0),title)
  for(const {yaw,link,points} of rows){
   const axis=links[link],depth=axis[2]*.5+2.68
   assert.ok(seen.has(axis)&&points.length>=3)
   for(const [u,v] of points)assert.ok(hits([u+Math.sin(yaw)*depth,v+Math.cos(yaw)*depth],axis),title)
  }
 }
})

test('서버가 다각형에서 재구성한 외곽선은 클라이언트와 통행 결과가 같다',()=>{
 const original=new Space(),copy=new Space(),packet=[]
 original.record=(item,outline)=>{if(!outline)packet.push(item)}
 original.box(4,4,5,3)
 original.segment([2,8],[6,8],.84)
 assert.equal(packet.length,2)
 for(const b of packet)if(b.polygon)copy.polygon(b.polygon,b.r);else copy.add(b)
 for(let x=0;x<=9;x+=.15)for(let z=0;z<=10;z+=.15)assert.equal(copy.contains(x,z,.36),original.contains(x,z,.36))
})

const world=new URL('../evidence/map-pilot/world.json',import.meta.url)
test('실제 검수 지도의 주차장과 아파트 진출입 통로 검사',{skip:!existsSync(world)},()=>{
 const get=name=>JSON.parse(readFileSync(new URL('../public/map/'+name+'.json',import.meta.url),'utf8'))
 const core=get('town'),outer=get('outer')
 expandArea(core,JSON.parse(readFileSync(world,'utf8')),outer)
 const data={...core,features:core.features.concat(outer.features),trails:core.trails.concat(get('links').trails)}
 const walk=new Walking(data)
 for(const {id,entries,rows} of streetPlans){
  const parcel=data.features.find(f=>f.layer==='parcel'&&f.id===id)
  for(const {road,from} of entries){
   const f=data.features.find(f=>f.layer==='road'&&f.id===road)
   assert.ok(f&&!f.restricted&&!f.tunnel&&!f.bridge)
   let gap=Infinity
   segments(f.xy,f.closed,(p,q)=>gap=Math.min(gap,Math.sqrt(squaredToSegment(...from,...p,...q))-f.width/2))
   assert.ok(gap<-.4,'바깥 아스팔트와 연결되지 않은 진입로 '+road)
  }
  for(const {points,yaw} of rows)for(const [x,z] of points){
   for(const u of [-1.33,1.33])for(const v of [-2.54,2.54]){
    const a=x+u*Math.cos(yaw)+v*Math.sin(yaw),b=z-u*Math.sin(yaw)+v*Math.cos(yaw)
    assert.ok(inside(parcel.xy,a,b)&&walk.walkable(a,b,.08),'주차구획 경계 '+id)
   }
  }
 }
 const bays=parkingPlan(data,walk.preferred)
 assert.ok(new Set(bays.map(b=>b.lot)).size>=30)
 assert.ok(bays.filter(b=>b.model>=0&&inside(data.boundary,b.x,b.z)).length>450)
 const footprints=new Map(data.features.filter(b=>b.layer==='parking').map(b=>[b.id,b.xy]))
 for(const bay of bays){
  assert.ok(inside(footprints.get(bay.lot),bay.x,bay.z))
  assert.ok(!walk.preferred.contains(bay.x,bay.z,1.32))
 }
 for(const {x,z,w,d} of estateLots){
  for(let i=-w/2+.5;i<w/2;i++)for(let j=-d/2+.5;j<d/2;j++){
   assert.ok(walk.walkable(x+i,z+j,.42)&&!walk.preferred.contains(x+i,z+j,.42))
  }
 }
})
