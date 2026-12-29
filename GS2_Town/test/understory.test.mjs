import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Space,Walking} from '../src/town/walk.ts'
import {lakeStops,landmarks,segments} from '../src/town/map.ts'
import {applyPilot} from '../src/town/mapPatch.ts'
import {expandArea} from '../src/town/pilotDistrict.ts'
import {photoPlan} from '../src/town/pilotSchoolPlan.ts'
import {inPlaySite,revisePlaygrounds} from '../src/town/playSites.ts'
import {openGarden,onLilyDeck} from '../src/town/planting.ts'
import {drifts,plantingClearance,understory} from '../src/town/understory.ts'
import {reserveEstatePaving} from '../src/town/estateDrive.ts'
import {drivewayEstates} from '../src/town/parkingPlan.ts'

const read=name=>JSON.parse(readFileSync(new URL('../public/map/'+name+'.json',import.meta.url),'utf8'))
const core=read('town'),outer=read('outer'),{area,packet}=read('unjeong')
outer.trails=read('links').trails
applyPilot(core,packet)
expandArea(core,area,outer)
photoPlan(core,landmarks)
revisePlaygrounds(core,landmarks)
const features=core.features.concat(outer.features)
const walk=new Walking({...core,features,trails:core.trails.concat(outer.trails)})
const props=read('unjeong-solids')
for(const b of props){
  if(b.polygon)walk.solid.polygon(b.polygon,b.r)
  else walk.solid.add(b)
}
const paving=new Space()
const generate=(sow,fixtures)=>{
  for(const _ of understory(core,outer.features,walk,paving,sow,fixtures)){}
}
const rows=[]
walk.solid.record=walk.preferred.record=()=>assert.fail('시각용 지피식물이 충돌·통행 자료를 변경했습니다.')
generate((...row)=>rows.push(row))

test('지도와 보행 판정은 유지하고 같은 시드로 군락의 위치·높이·색을 재현한다',()=>{
  assert.equal(props.length,23409)
  let n=0
  generate((...row)=>assert.deepEqual(row,rows[n++]))
  assert.equal(n,rows.length)
  assert.ok(n>25000&&n<65000,n)
  assert.deepEqual(new Set(rows.map(q=>q[0])),new Set(drifts))
})

test('포기 전체가 보도와 차도·물길·활동 지점·셔틀·놀이대 바깥에 남는다',()=>{
  const roads=new Space(),facilities=new Space()
  for(const f of features){
    if(f.layer==='road'&&!f.tunnel||f.layer==='path'){
      const r=f.width*.5+(f.sidewalk?2.2:.32)
      segments(f.xy,false,(a,b)=>roads.segment(a,b,r))
    }
    if(f.layer==='playground'||f.layer==='pitch')facilities.polygon(f.xy)
  }
  for(const m of [...landmarks,...lakeStops])facilities.dot(m.x,m.z,m.id.startsWith('bus')?3.45:m.radius)
  for(const [,x,z,k] of rows){
    const r=.9*k
    assert.ok(walk.walkable(x,z,r)&&!walk.preferred.contains(x,z,r)&&!walk.solid.water.contains(x,z,r))
    assert.ok(!roads.contains(x,z,r)&&!facilities.contains(x,z,r))
    assert.ok(!openGarden(x,z,r)&&!inPlaySite(x,z,r)&&!onLilyDeck(x,z,r))
  }
})

test('교문 앞은 낮은 초화, 물가는 이삭과 풀숲, 공원과 단지는 여러 색의 군락을 쓴다',()=>{
  const near=(x,z,r)=>rows.filter(([,u,v])=>Math.hypot(x-u,z-v)<r)
  assert.ok(near(49,-12,9).filter(([k])=>k==='buttercup').length>8)
  assert.ok(near(428,-161,10).filter(([k])=>k==='sedge').length>4)
  for(const [x,z] of [[-28,39],[-590,-55],[-488,-842],[389,-1114],[800,-1300]]){
    assert.ok(new Set(near(x,z,18).map(([k])=>k)).size>=2)
  }
})

test('8단지 정문 양쪽 포장의 끝까지 지피식물과 풀잎을 비운다',()=>{
  const clear=plantingClearance({...core,pads:[]},[])
  for(const [x,z] of [[77,-104],[96.4,-98.9],[110.1,-106.2],[119.55,-98.52]])assert.ok(clear.contains(x,z))
})

test('열두 단지의 안길은 벽돌 보도 끝까지, 부속 시설은 마당까지 비운다',()=>{
  const {estates}=JSON.parse(readFileSync(new URL('../src/town/environment.json',import.meta.url),'utf8'))
  const yards=drivewayEstates(estates),space=new Space()
  reserveEstatePaving(space,yards)
  assert.equal(yards.length,12)
  for(const {lots} of yards)for(const [,x,z,w,d] of lots)for(const s of [-1,1]){
    assert.ok(space.contains(x+s*(w-.01),z-s*(d-.01)))
  }
  for(const [x,z] of [[39.186,-92.192],[43.99,-85.801],[43.951,-90.974]])assert.ok(space.contains(x,z))
})

test('상점과 단지 포장, 쉼터 추가 시 바깥 꽃밭의 위치는 흔들리지 않는다',()=>{
  const clear=new Space(),yardPaving=new Space(),after=new Set()
  const [a,b]=[rows[1],rows.at(-2)]
  paving.dot(a[1],a[2],3.2)
  clear.dot(a[1],a[2],3.2)
  clear.box(b[1],b[2],4,4)
  const [,cx,cz]=rows[Math.floor(rows.length/2)]
  yardPaving.box(cx,cz,4,6)
  clear.box(cx,cz,4,6)
  generate((_,x,z,k)=>{
    assert.ok(!clear.contains(x,z,k*.9))
    after.add(x+','+z)
  },{shelters:[{x:b[1],z:b[2],rx:2,rz:2}],lobbies:[],parkDoors:[],yardPaving})
  assert.ok(after.size<rows.length)
  for(const [,x,z] of rows)if(!clear.contains(x,z,12))assert.ok(after.has(x+','+z))
})
