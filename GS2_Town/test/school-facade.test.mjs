import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {schoolWings,unjeongId,playView,farmBeds,schoolStrip,schoolPassage,schoolDoor,atSchoolDoor,schoolGroundPlan} from '../src/town/pilotSchoolPlan.ts'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {plotApproach,plotOwner,plotSites} from '../src/field/shared/plotSites.ts'

const read=name=>JSON.parse(readFileSync(new URL('../public/map/'+name+'.json',import.meta.url),'utf8'))
const area=ring=>ring.reduce((sum,[x,z],i)=>{
 const [u,v]=ring[(i+1)%ring.length]
 return sum+(x*v-z*u)/2
},0)

test('운정초 다섯 지붕이 기존 건물 평면을 빠짐없이 분할한다',()=>{
 const b=read('town').features.find(f=>f.id===unjeongId)
 const original=structuredClone(b),parts=schoolWings(b)
 assert.deepEqual(b,original)
 assert.deepEqual(Object.values(parts).map(p=>p.levels),[5,4,4,1,3.5])
 assert.ok(Math.abs(Object.values(parts).reduce((s,p)=>s+area(p.xy),0)-area(b.xy))<1e-7)
 for(const p of Object.values(parts)){
  assert.equal(p.id,b.id)
  assert.ok(area(p.xy)>0)
  assert.ok(p.xy.every(([x,z])=>x>=p.bounds[0]&&x<=p.bounds[2]&&z>=p.bounds[1]&&z<=p.bounds[3]))
 }
 assert.deepEqual(parts.north.xy.slice(1,7),b.xy.slice(9,15))
 assert.deepEqual(parts.west.xy.slice(1,3),[b.xy[14],parts.south.xy[3]])
 assert.deepEqual(parts.terrace.xy.slice(0,3),b.xy.slice(0,3))
})

test('현관 매트와 계단 발치는 입장할 수 있고 필로티를 가로지를 때는 안내가 뜨지 않는다',()=>{
 assert.ok(atSchoolDoor(schoolDoor))
 assert.ok(atSchoolDoor({x:-8.69,z:-2.14}))
 for(const x of [-12.6,-10.3,-8.6,-6.6,-4.6]){
  for(const z of [-3.8,-2.14,-1.4])assert.ok(atSchoolDoor({x,z}),JSON.stringify({x,z}))
 }
 const b=read('town').features.find(f=>f.id===unjeongId)
 for(const [x,z] of schoolPassage(schoolWings(b).west).steps.slice(2)){
  assert.ok(atSchoolDoor({x,z:z+.28}),JSON.stringify({x,z}))
 }
 for(const x of [-14,-12.6,-8.6,-4.6,-3]){
  for(const z of [-5,-1.3,1,3,5,8])assert.equal(atSchoolDoor({x,z}),false,JSON.stringify({x,z}))
 }
 for(const x of [-13,-4.2])assert.equal(atSchoolDoor({x,z:-2.14}),false)
})

test('교문에서 필로티까지 점자 유도선과 기존 마당 길, 텃밭·놀이대·셔틀 접근이 유지된다',async t=>{
 globalThis.location={search:'?room=stars'}
 t.after(()=>{delete globalThis.location})
 t.mock.method(globalThis,'fetch',async path=>({ok:true,json:async()=>read(path.slice(5,-5))}))
 const m=await import('../src/town/map.ts')
 const {Walking}=await import('../src/town/walk.ts')
 const data=await m.getData(),w=new Walking(data)
 for(const b of read('unjeong-solids'))b.polygon?w.solid.polygon(b.polygon,b.r):w.solid.add(b)
 const pair=({x,z})=>[x,z],entry=m.at('entrance'),gate=m.at('gate')
 assert.deepEqual(pair(entry),[-8.6,-3.24])
 assert.equal(entry.face,0)
 assert.deepEqual(pair(gate),[50,4])
 assert.deepEqual(pair(m.at('P0')),pair(playView))
 assert.deepEqual(pair(m.at('bus0')),[62.8,39])
 assert.equal(farmBeds().length,24)
 for(const line of [[...schoolStrip,pair(entry)],
  [[29,-4.46],[29,.7],[32,3.9],[50,4]],[[29,.7],[19,.7],[19,2.45]]]){
  for(let j=1;j<line.length;j++){
   const [x,z]=line[j-1],[u,v]=line[j]
   assert.ok(w.clear({x,z},{x:u,z:v},.26,false,.04),JSON.stringify([x,z,u,v]))
  }
 }
 const b=data.features.find(f=>f.id===unjeongId)
 const {west}=schoolWings(b),{room,columns,ceiling}=schoolPassage(west)
 assert.ok(Math.abs(area(west.xy)-area(room)-area(ceiling))<1e-7)
 const {north,south,passage}=schoolGroundPlan(b)
 assert.deepEqual(passage,ceiling)
 assert.ok(Math.abs(area(b.xy)-area(north)-area(south)-area(passage))<1e-7)
 for(const x of [-22,-15,-8.6,-2.5,3]){
  assert.ok(!m.inside(north,x,3)&&!m.inside(south,x,3))
 }
 assert.ok(m.inside(north,-8.6,-10)&&m.inside(south,-8.6,13)&&m.inside(south,-28,29))
 const {createStarsWorld}=await import('../server/world.mjs')
 const server=createStarsWorld(join(tmpdir(),'gs2-piloti-'+process.pid+'.json'))
 const court={x:-26,z:8}
 for(const walk of [w,server]){
  for(const [x,z] of [[-8.6,-5],[-8.6,-4.13],[-8,10.62],[-4,22],[-15,13],[-9,-10],[-28,29],[-41,-10],...columns]){
   assert.equal(walk.walkable(x,z,.2),false,JSON.stringify([x,z]))
  }
  for(const [x,z] of columns){
   const sign=x< -8?1:-1
   const free=d=>z<0?walk.walkable(x,z+d,.2):walk.walkable(x+sign*d,z,.2)
   assert.equal(free(.55),false)
   assert.equal(free(.64),true)
  }
  for(const [from,to] of [[gate,court],[court,gate],[entry,court],[court,entry]]){
   const route=walk.route(from,to)
   assert.ok(route.length)
   let prev=from,length=0,through=false
   for(const q of route){
    const d=Math.hypot(q.x-prev.x,q.z-prev.z),n=Math.ceil(d/.05)
    for(let i=1;i<=n;i++){
     const x=prev.x+(q.x-prev.x)*i/n,z=prev.z+(q.z-prev.z)*i/n
     assert.ok(walk.walkable(x,z,.2),JSON.stringify({x,z}))
     if(x< -10&&x> -14&&z> -4&&z<9.92)through=true
    }
    prev=q;length+=d
   }
   assert.ok(through&&length<Math.hypot(from.x-to.x,from.z-to.z)+8,JSON.stringify(route))
  }
 }
 // 필로티 전역에서 서버와 클라이언트의 반경 판정을 대조한다.
 for(let x=-16;x<=-.5;x+=.2)for(let z=-7;z<=11;z+=.2){
  assert.equal(w.walkable(x,z,.2),server.walkable(x,z,.2),JSON.stringify([x,z]))
 }
 const targets=[gate,m.at('P0'),m.at('bus0'),...plotSites,...farmBeds().map((_,i)=>plotApproach(plotOwner(i)))]
 for(const target of targets){
  assert.ok(w.walkable(target.x,target.z,.24),JSON.stringify(target))
  for(const [from,to] of [[entry,target],[target,entry]]){
   const path=w.route(from,to)
   assert.ok(path.length,JSON.stringify([from,to]))
   assert.deepEqual(pair(path.at(-1)),pair(to))
  }
 }
})
