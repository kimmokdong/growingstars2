import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Space} from '../src/town/walk.ts'
import {segments} from '../src/town/map.ts'
import {openGarden,onLilyDeck,canopyTint,springTones} from '../src/town/planting.ts'
import {plantingBeds} from '../tools/planting-beds.mjs'

const plan=JSON.parse(readFileSync(new URL('../src/town/environment.json',import.meta.url),'utf8'))

test('새잎은 좌표에 따라 색이 고정되고 갈색은 소수의 군락에만 나타난다',()=>{
 const trees=plan.items.filter(([,k])=>k==='oak')
 const colors=trees.map(([, ,x,z])=>canopyTint(x,z,0xffffff))
 const warm=colors.filter(c=>springTones.slice(0,3).includes(c))
 assert.ok(warm.length>trees.length*.08&&warm.length<trees.length*.25)
 assert.ok(springTones.every(c=>colors.includes(c)))
 assert.deepEqual(trees.reverse().map(([, ,x,z])=>canopyTint(x,z,0xffffff)),colors.reverse())
})

test('수련은 보행교와 산책로를 비우고, 공원 식재는 현관과 주제정원 바깥에 남는다',()=>{
 const paths=new Space()
 for(const [width,xy] of plan.walks)segments(xy,false,(a,b)=>paths.segment(a,b,width/2))
 const seen=new Set()
 let lotus=0
 for(const [id,kind,x,z,,scale,solid] of plan.items){
  assert.ok(!seen.has(id),id)
  seen.add(id)
  if(kind==='reed')assert.ok(!onLilyDeck(x,z,plan.types[kind][2]*scale+.05),id)
  if(kind==='lotus'){
   assert.ok(!paths.contains(x,z,scale+.6),id)
   lotus++
  }else if(!solid&&/^(border-|reed-|(park|yard|ds)-(oak|pine|cherry|stone|border|hydrangea|reed|rose)-)/.test(id)){
   assert.ok(!openGarden(x,z,plan.types[kind][2]*scale),id)
  }
 }
 assert.ok(lotus>0)
})

test('수면을 가로지르는 차도를 피하고 같은 ID로 재생성해도 좌표가 누적되지 않는다',()=>{
 const outline=[[-90,-90],[90,-90],[90,90],[-90,90]]
 const water=new Space(),road=new Space()
 water.polygon(outline)
 road.segment([0,-90],[0,90],5)
 const rows=[['lotus-0_0','lotus',0,0,0,1,false],['bench-9_9','bench',.09,.09,0,1,true]]
 const settings={items:rows,data:{boundary:outline,features:[{layer:'lake',xy:outline}]},
  types:plan.types,zones:{},margins:new Space(),walk:{solid:{water,road,bridge:new Space()},preferred:new Space()}}
 const bench=rows[1].slice()
 plantingBeds(settings,[])
 const [, ,x,z,,k]=rows[0]
 assert.ok(!road.contains(x,z,5+k)&&water.contains(x,z))
 assert.equal(rows[0][0],'lotus-0_0')
 assert.deepEqual(rows[1],bench)
 const first=structuredClone(rows)
 plantingBeds(settings,[])
 assert.deepEqual(rows,first)
})
