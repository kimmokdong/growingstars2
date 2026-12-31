import test from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,InstancedMesh,Matrix4,Vector3} from 'three'
import {lakeSpots,lakeSymbols,windPlan,butterflyPlan,rosePlan,reedPlan,splashPlan,fairPlan} from '../src/town/lakePlan.ts'
import {squaredToSegment} from '../src/town/map.ts'
import {GardenCells,showGarden} from '../src/town/gardenCells.ts'
import {northView} from '../src/town/compass.ts'

const plans={LakeMill:windPlan,LakeButterfly:butterflyPlan,LakeRose:rosePlan,LakeHeron:reedPlan,LakeSplash:splashPlan,LakeFair:fairPlan}
const onPath=({x,z},{xy,width})=>xy.slice(1).some((b,i)=>squaredToSegment(x,z,...xy[i],...b)<=(width/2)**2)

test('호수 명소 여섯 곳의 관찰 지점은 산책로에 있고 표식은 해당 시설에 있다',()=>{
 assert.deepEqual(Object.keys(lakeSymbols).sort(),lakeSpots.map(p=>p.id).sort())
 for(const spot of lakeSpots){
  const {paths}=plans[spot.id]
  assert.ok(paths.some(p=>onPath(spot,p)),spot.name)
  for(const {width,xy} of paths){
   assert.ok(width>0&&xy.length>=2)
   for(const [i,[x,z]] of xy.entries()){
    assert.ok(Number.isFinite(x)&&Number.isFinite(z))
    if(i)assert.notDeepEqual([x,z],xy[i-1])
   }
  }
 }
 for(const [id,center] of Object.entries({LakeMill:windPlan.mill,LakeButterfly:butterflyPlan.square,LakeRose:rosePlan.fountain,LakeHeron:reedPlan.platforms[0],LakeSplash:splashPlan.pool})){
  assert.deepEqual([lakeSymbols[id].x,lakeSymbols[id].z],[center.x,center.z])
 }
 const {square,stage}=fairPlan
 assert.equal(lakeSymbols.LakeFair.x,square.x+stage.u)
 assert.equal(lakeSymbols.LakeFair.z,square.z+stage.v)
})

test('억새원 네 전망마루와 세 갈래 순환로가 끊김 없이 이어진다',()=>{
 const {platforms,paths}=reedPlan
 assert.equal(platforms.length,4)
 assert.equal(paths.length,4)
 for(const deck of platforms)assert.ok(paths.some(({xy})=>xy.some(([x,z])=>deck.x===x&&deck.z===z)))
 const [main,...loops]=paths
 for(const {xy} of loops){
  for(const end of [xy[0],xy.at(-1)])assert.ok(main.xy.includes(end))
 }
 const length=paths.reduce((sum,{xy})=>sum+xy.slice(1).reduce((d,[x,z],i)=>d+Math.hypot(x-xy[i][0],z-xy[i][1]),0),0)
 assert.equal(Math.round(length),401)
})

test('억새의 낮은 세로 배율로 가로 폭이 잘리지 않고 전망 전환에도 행렬이 유지된다',()=>{
 const geometry=new BoxGeometry(2,.25,1),count=1050
 const cells=new GardenCells(count,geometry)
 const near=new InstancedMesh(geometry,undefined,count),far=new InstancedMesh(geometry,undefined,count)
 const matrix=new Matrix4().makeRotationY(.37).scale(new Vector3(1.14,.46,1.14)).setPosition(11,0,0)
 for(let i=0;i<count;i++)cells.add(i,matrix)
 const screen={...northView,half:10,height:8,floor:0,stretch:1}
 assert.equal(cells.nearby(near,0,0,23,count,screen),count)
 const art={animators:[],range:2,focus:{y:0}}
 showGarden(art,[{near,far,cells}],Infinity)
 for(const range of [2,4,2]){
  art.range=range
  art.animators[0](0,{x:0,z:0},northView)
  const mesh=range===2?near:far
  assert.ok(mesh.visible&&!(range===2?far:near).visible)
  assert.equal(mesh.count,count)
  assert.deepEqual(mesh.instanceMatrix.array.slice(-16),Float32Array.from(matrix.elements))
 }
})
