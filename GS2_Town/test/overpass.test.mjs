// 본편의 실제 보행 판정과 지도 원본만 사용한다. 영업점 성격의 도착점은 만들지 않는다.
import test from 'node:test'
import assert from 'node:assert/strict'
import {data,stops,fronts,grid} from './front-grid.mjs'
import {Walking} from '../src/town/walk.ts'
import {underpasses} from '../src/town/map.ts'
import {deckHeight,deckPitch,deckStart,deckEnd,deckHalf,deckTop,laneZ,railLanes} from '../src/town/railDeck.ts'
const walk=new Walking(data)
const follow=(p,q,limit)=>{
 const path=walk.route(p,q)
 assert.ok(path.length>0,'다리까지 이어지는 경로')
 let length=0
 for(const next of path){
   assert.ok(walk.clear(p,next,.22,false,.08),'경로 중간에 걸리는 장애물')
   length+=Math.hypot(next.x-p.x,next.z-p.z)
   p=next
 }
 assert.ok(length<limit,'과도한 우회 '+length)
 assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<.001,'도착')
}
test('야당과선교 양측은 상판으로만 횡단하며 소리천 아래 산책로 높이가 변하지 않는다',()=>{
 for(const lane of railLanes){
   const at=x=>({x,z:laneZ(lane,x)})
   for(let i=0;i<=400;i++){
     const {x,z}=at(deckStart+i*(deckEnd-deckStart)/400)
     assert.ok(walk.walkable(x,z,.45),'보도 폭')
     assert.ok(Math.abs(deckHeight(x,z)-deckHeight(x+.02,laneZ(lane,x+.02)))<.008,'고도 연속')
     for(const side of [-1,1])assert.ok(!walk.walkable(x,z+side*deckHalf,.2),'난간')
   }
   const {x,z}=at(628)
   assert.equal(deckHeight(x,z),deckTop)
   assert.ok(deckPitch(620,at(620).z)>0&&deckPitch(638,at(638).z)<0)
   assert.equal(deckHeight(deckStart,at(deckStart).z),0)
   assert.equal(deckHeight(deckEnd,at(deckEnd).z),0)
   assert.ok(walk.solid.rails.contains(x,z,.22))
   follow(at(615),at(646),34)
   follow(at(646),at(615),34)
 }
 for(const z of [-256,-249.1,-246.1,-243,-240.2,-237.2,-233]){
   assert.ok(walk.solid.rails.contains(628,z,.22)&&!walk.walkable(628,z,.2),'철로 진입 방지 '+z)
   assert.equal(deckHeight(628,z),0)
 }
 let count=0
 underpasses(data,(x,z)=>{
   assert.ok(walk.walkable(x,z,.35))
   assert.equal(deckHeight(x,z),0)
   count++
 })
 assert.equal(count,3)
})
test('상가 정면의 보도에서 정류장까지 연결되고 송학1길은 역에서 양방향으로 안내된다',()=>{
 const {places,miss}=grid(walk.walkable,fronts,stops,.45)
 assert.ok(places.length>0)
 assert.deepEqual(miss.map(m=>m.key),[])
 // 수동 간판 변경 후에도 고정된 도로 기준점을 이용해 우회로를 검증한다.
 const p={x:733.881,z:-505.915}
 for(const [q,limit] of [[stops[5],920],[{x:646,z:-247},510],[{x:646,z:-238.13},580]]){
   follow(p,q,limit)
   follow(q,p,limit)
 }
})
