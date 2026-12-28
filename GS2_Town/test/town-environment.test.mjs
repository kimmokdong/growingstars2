import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {photoPlan,playView,sandbox,farmBeds,farmView} from '../src/town/pilotSchoolPlan.ts'
import {expandArea,shopSides} from '../src/town/pilotDistrict.ts'
const map=JSON.parse(readFileSync(new URL('../public/map/town.json',import.meta.url),'utf8'))

function shoppingMap(eight){
 const core={...map,features:map.features.map(b=>b.id===642080908&&eight?eight:b)}
 expandArea(core,{boundary:[[-350,-350],[350,-350],[350,350],[-350,350]],omitted:[],extras:[],updates:{}})
 return id=>core.features.find(b=>b.id===id)
}

test('7단지 무인마트는 동쪽 상가 1층 한 곳뿐이고 정면별 보도와 간판이 일치한다',()=>{
 const feature=shoppingMap()
 const names=[]
 for(const id of [1182992142,1182992143]){
   const b=feature(id)
   assert.equal(b.levels,2)
   for(const {edge,shops,upstairs} of shopSides(b.plaza)){
     assert.deepEqual(b.frontage.faces.find(f=>f.edge===edge).stores,shops)
     for(const [name,kind] of shops)if(name==='도깨비냉장고')names.push([id,kind])
     assert.ok(!upstairs.includes('도깨비냉장고'))
   }
 }
 assert.deepEqual(names,[[1182992142,'unmanned']])
 assert.ok(feature(1182992142).bounds[0]>feature(1182992143).bounds[2])
})

test('8단지 동서 정면은 꼭짓점 순서와 무관하게 바꾸고 원본 점포와 윤곽을 보존한다',()=>{
 const shops=[['편의점','market'],['분식','snack']]
 const b=map.features.find(f=>f.id===642080908)
 const points=[[91,-90],[91,-58],[80,-58],[80,-90]]
 for(const xy of [points,[...points].reverse()]){
   const edge=xy.findIndex(([x],i)=>x===91&&xy[(i+1)%xy.length][0]===91)
   const frame={...b,xy,frontage:{faces:[{edge,stores:shops}]}}
   const before=structuredClone(frame)
   const next=shoppingMap(frame)(b.id)
   assert.deepEqual(next.frontage.faces,[{edge:(edge+2)%4,stores:[shops[1],shops[0]]}])
   assert.deepEqual(next.xy,xy)
   assert.deepEqual(frame,before)
   assert.deepEqual(shoppingMap(next)(b.id).frontage,next.frontage)
 }
})

test('운정초 화분 24개가 남서쪽 울타리 안에서 ㄴ자로 꺾이고 관찰점은 안쪽에 남는다',()=>{
 const beds=farmBeds(),fence=map.features.find(f=>f.id===641490972).xy
 const [corner,south]=fence,west=fence.at(-1)
 const distance=({x,z},[u,v])=>Math.abs((x-corner[0])*(v-corner[1])-(z-corner[1])*(u-corner[0]))/Math.hypot(u-corner[0],v-corner[1])
 assert.equal(beds.length,24)
 for(const [i,b] of beds.entries()){
  const d=distance(b,i<10?west:south)
  assert.ok(d>1&&d<1.8&&b.x>corner[0]&&b.z<corner[1])
  assert.ok(i<10?b.x<farmView.x:b.z>farmView.z)
  if(i>0&&i<=10)assert.ok(b.z>beds[i-1].z)
  if(i>10)assert.ok(b.x>beds[i-1].x)
 }
})

test('사진지도 놀이대, 모래 경계와 관찰 지점을 동쪽으로 함께 옮긴다',()=>{
 const data={pads:map.pads.slice()},marker={id:'P0',radius:2.9}
 const original=map.pads.find(p=>p.id==='P0'),before=structuredClone(original)
 const other=data.pads.filter(p=>p!==original)
 photoPlan(data,[marker])
 const p=data.pads.find(p=>p.id==='P0')
 assert.deepEqual(original,before)
 assert.deepEqual(data.pads.filter(q=>q!==p),other)
 assert.deepEqual(marker.photo,sandbox)
 assert.deepEqual({x:marker.x,z:marker.z},playView)
 assert.equal(marker.radius,2.9)
 assert.equal(marker.face,Math.atan2(p.x-marker.x,p.z-marker.z))
 const [left,top,right,bottom]=p.bounds
 assert.equal(p.area,(right-left)*(bottom-top))
 assert.equal((left+right)/2,p.x)
 assert.ok(Math.abs((bottom+top)/2-p.z)<1e-6)
 assert.ok(left>47&&right<55.33&&top>16.35&&bottom<50)
 assert.ok(marker.x>left&&marker.x<right&&marker.z>top&&marker.z<bottom)
 assert.equal(p.move,Math.hypot(p.raw[0]-p.x,p.raw[1]-p.z))
})

test('놀이대·관찰 지점 중 하나만 있으면 반쪽짜리 좌표를 적용하지 않는다',()=>{
 const data={pads:map.pads.slice()},mark={id:'P0',x:18.1,z:7.6}
 assert.throws(()=>photoPlan(data,[]),/운정초/)
 assert.deepEqual(data.pads,map.pads)
 assert.throws(()=>photoPlan({pads:[]},[mark]),/운정초/)
 assert.deepEqual(mark,{id:'P0',x:18.1,z:7.6})
})
