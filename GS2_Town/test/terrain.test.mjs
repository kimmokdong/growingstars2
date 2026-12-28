import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {HeightField,riseAt} from '../src/town/terrain.ts'
import {hills} from '../src/town/hills.ts'
const data=JSON.parse(readFileSync(new URL('../src/town/relief.json',import.meta.url),'utf8'))
const grid=new HeightField(data)
test('평지 기본값과 교실·운동장·차도·호수·전투 지점이 유지된다',()=>{
 assert.equal(riseAt(-568,-16),0)
 for(const [x,z] of [[0,0],[29,-3],[92.85,-73.5],[-553,-151],[-129,-639],[561,-187],[137,69],[629,-567.6],[-30.493,425.628],[370,-1186.49],[1650,-2350]])assert.equal(grid.at(x,z),0)
})
test('보행용 언덕 9곳이 모두 유효하고 격자 대각선과 구역 경계에 단차가 없다',()=>{
 assert.equal(Object.keys(hills).length,9)
 for(const {step} of Object.values(hills))assert.ok(grid.at(...step)>0)
 const {columns,west,north,step}=data
 for(const [k,cm] of data.samples){
   const x=west+k%columns*step,z=north+Math.floor(k/columns)*step
   assert.ok(Math.abs(grid.at(x,z)-cm/100)<1e-5)
   assert.ok(grid.touches(x-.1,z-.1,x+.1,z+.1))
   for(const [u,v] of [[x,z],[x+4,z],[x+4,z+4],[x,z+4]]){
     assert.ok(Math.abs(grid.at(u-.0001,v+.0001)-grid.at(u+.0001,v-.0001))<.0001)
   }
   for(const [dx,dz] of [[-step,0],[step,0],[0,-step],[0,step]])assert.ok(Math.abs(grid.at(x+dx,z+dz)-cm/100)<1.321)
 }
})
test('1m 등고선의 양 끝과 중간 점은 실제 지면에서 9cm 위다',()=>{
 const v=grid.contours()
 assert.ok(v.length>600&&v.length%6===0)
 for(let i=0;i<v.length;i+=6){
   const [x,y,z,a,b,c]=v.slice(i,i+6)
   assert.equal(y,b)
   for(const t of [0,.5,1])assert.ok(Math.abs(grid.at(x+t*(a-x),z+t*(c-z))+.09-y)<1e-5)
 }
})
