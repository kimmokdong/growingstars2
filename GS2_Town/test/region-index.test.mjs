import {test} from 'node:test'
import assert from 'node:assert/strict'
import {RegionIndex} from '../src/town/regionIndex.ts'

const area=(x,z,w=8,d=14,reach=21)=>({reach,bounds:{min:{x,z},max:{x:x+w,z:z+d}}})
test('가까운 구획만 검사해도 도보·시점 전환·셔틀 이동 시 전체 순회와 같은 메시를 남긴다',()=>{
 const rows=[]
 for(let i=-40;i<=40;i++)for(let j=-90;j<20;j++)rows.push(area(i*22,j*21,4,9,6+Math.abs(i%20)))
 rows.push(area(-480,-1120,900,24),area(48,-48,0,0,0))
 const grid=new RegionIndex(),mounted=new Set()
 for(const _ of grid.prepare(rows)){}
 for(const [x,z,scale] of [[0,0,1],[47.99,-48,1],[48,-48,1],[49,-47,1],[55,4,.8],
  [389,-1114,1],[389,-1114,5.4],[389,-1114,1],[390,-1113,1],[1400,50,1],[-320,-1500,1],[-480,-1120,1],[0,0,1]]){
  const visible=({bounds:{min,max},reach})=>x>=min.x-reach*scale&&x<=max.x+reach*scale&&z>=min.z-reach*scale&&z<=max.z+reach*scale
  const list=grid.select(rows,x,z,false,scale)
  assert.equal(list.length,new Set(list).size)
  for(const r of list)if(visible(r))mounted.add(r);else mounted.delete(r)
  assert.deepEqual(mounted,new Set(rows.filter(visible)))
  assert.ok(grid.select(rows,x,z,false,scale).length<rows.length/(scale<=1?30:4))
 }
 grid.clear()
 assert.equal(grid.select(rows,0,0,false),rows)
})
test('검수용 구역 추가 시 인덱스가 준비될 때까지 추가한 물체도 검사한다',()=>{
 const grid=new RegionIndex(),rows=[area(0,0)]
 for(const _ of grid.prepare(rows)){}
 rows.push(area(100,100))
 assert.equal(grid.select(rows,100,100,false),rows)
 for(const _ of grid.prepare(rows)){}
 grid.select(rows,100,100,false)
 assert.deepEqual(grid.select(rows,100,100,false),[rows[1]])
})
