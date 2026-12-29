import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {crops,count} from '../src/field/shared/crops.ts'
import {freshPlot,needs,shot,supplies,canSize} from '../src/field/shared/plotPlan.ts'
import {plotSites} from '../src/field/shared/plotSites.ts'
import {schoolDay} from '../src/field/shared/garden.ts'
import {publicPlots,seedReward,workPlot,validPlot} from '../server/schoolPlot.mjs'
const [farm,tap,shed]=plotSites
function fixture(){
 const now=Date.parse('2026-12-30T23:59:00+09:00')
 const room={now,persistent:true,closedDistrict:()=>false,log(){},s:{mode:'free',enabled:{life:true},campus:{day:schoolDay(now)}}}
 const p={id:'s01',zone:'yard',position:farm,journal:{plot:freshPlot()}}
 const v=p.journal.plot
 const next=(n=1)=>{room.now+=n*86400000;room.s.campus.day=schoolDay(room.now)}
 const go=(action,data={},where=farm)=>{
  p.position=where
  const day=room.s.campus.day
  workPlot(room,p,{owner:p.id,revision:v.revision,day,action,...data},assert.ok,()=>{})
  assert.ok(validPlot(v,day),JSON.stringify(v))
 }
 return {room,p,v,next,go,current:()=>needs(v,room.s.campus.day)}
}
test('야외 텃밭 89종 모든 갈래를 심고 단계별 돌봄·사진·수확과 재시작 형식을 확인한다',()=>{
 const {shots}=JSON.parse(readFileSync(new URL('../../plant-lab/tools/shots.json',import.meta.url),'utf8'))
 assert.equal(new Set(crops.map(c=>c.id)).size,89)
 const used=new Set()
 for(const c of crops)for(const path of c.paths.keys()){
  const {v,next,go,current}=fixture()
  go('sow',{crop:c.id,path})
  for(let n=1;n<count(c);n++){
   assert.equal(v.plant.stage,n,c.id)
   const {target}=current()
   assert.ok([1,2,3].includes(target.times))
   if(target.item){
    used.add(target.item)
    go('take',{item:target.item},shed);go('apply')
    assert.equal(v.plant.stage,n)
   }
   for(let k=0;k<target.times;k++){
    if(current().remaining)next(current().remaining)
    if(!v.water)go('fill',{},tap)
    go('water')
    assert.throws(()=>go('water'))
    assert.equal(v.plant.stage,k===target.times-1?n+1:n)
   }
  }
  assert.equal(v.album.length,count(c))
  for(const row of v.album)assert.ok(shots[shot(row).split('/').at(-1).slice(0,-5)],shot(row))
  go('harvest');assert.ok(!v.plant);assert.equal(v.harvests,1)
  assert.throws(()=>go('harvest'))
 }
 assert.deepEqual(used,new Set(Object.keys(supplies)))
})
test('교실에서는 텃밭 좌표를 보내도 심기와 돌봄을 할 수 없다',()=>{
 const {go,p,v}=fixture()
 p.zone='class'
 const strawberry={crop:'strawberry',path:0}
 assert.throws(()=>go('sow',strawberry),/운동장/)
 assert.deepEqual(v,freshPlot())
 p.zone='yard'
 go('sow',strawberry);go('fill',{},tap)
 const before=structuredClone(v)
 p.zone='class'
 for(const action of ['apply','note','water','harvest'])assert.throws(()=>go(action),/운동장/)
 assert.deepEqual(v,before)
})
test('날짜가 지나도 저절로 자라지 않고 물을 다 준 뒤에 재료를 써도 자란다',()=>{
 const {v,go,next,room}=fixture()
 go('sow',{crop:'lettuce',path:0});go('fill',{},tap)
 go('water');next(10)
 assert.deepEqual(v.plant.dates,['2026-12-30'])
 assert.equal(v.plant.stage,1)
 go('water');next();go('water');next();go('fill',{},tap);go('water')
 assert.equal(v.plant.stage,2);assert.throws(()=>go('water'))
 go('take',{item:'유인끈'},shed);assert.throws(()=>go('apply'))
 go('take',{item:'그늘망'},shed);go('apply')
 assert.equal(v.plant.stage,3);assert.equal(v.item,undefined)
 for(const bad of [{water:canSize+1},{seeds:-1},{plant:{...v.plant,stage:5}},{lastWater:'2028-01-01'}])
  assert.equal(validPlot({...v,...bad},room.s.campus.day),false)
})
test('수확한 날에는 다시 물을 줄 수 없지만 다음 날 새 씨앗에 첫 물을 줄 수 있다',()=>{
 const {go,next,current}=fixture()
 go('sow',{crop:'lettuce',path:0});go('fill',{},tap)
 go('water');next();go('water');next();go('water');next()
 go('take',{item:'그늘망'},shed);go('apply');go('fill',{},tap);go('water')
 go('harvest');go('sow',{crop:'cactus',path:0})
 assert.equal(current().remaining,1);assert.throws(()=>go('water'))
 next();go('water')
 assert.equal(current().remaining,3)
})
test('물을 쉬는 날의 새 관찰은 돌봄 도장만 주고 성장·물·재료를 바꾸지 않는다',()=>{
 const {room,p,v,go,next}=fixture()
 go('sow',{crop:'cactus',path:0});go('fill',{},tap);go('water');next()
 const before=structuredClone(v.plant),events=[]
 function write(text){
  workPlot(room,p,{action:'note',text,revision:v.revision,owner:p.id,day:room.s.campus.day},assert.ok,(_,__,stamp)=>events.push(stamp))
 }
 write('관찰');write('가시 사이에 솜털이 보여요.');write('가시 사이에 솜털이 보여요.')
 assert.deepEqual(events,['plot'])
 assert.deepEqual(v.plant,before);assert.equal(v.water,canSize-1)
})
test('현장 관찰 씨앗이 있을 때는 선택권을 남기고 한 알만 사용한다',()=>{
 const {p,v,go}=fixture()
 p.field={study:{seeds:['flytrap','cactus']}}
 go('sow',{crop:'flytrap',path:0})
 assert.deepEqual(p.field.study.seeds,['cactus']);assert.equal(v.seeds,1)
})
test('급수대·재료대·텃밭 구분, 소유권, 재전송, 활동 잠금과 개인 일지 공개 범위',()=>{
 const {room,p,v,go,next}=fixture()
 for(const wrong of [{owner:'s02'},{path:9},{revision:9},{day:'2026-12-29'}])assert.throws(()=>go('sow',{crop:'bean',path:0,...wrong}))
 assert.throws(()=>go('fill'));assert.throws(()=>go('take',{item:'수태'}))
 assert.throws(()=>go('take',{item:'없는 재료'},shed))
 go('sow',{crop:'bean',path:0});go('note',{text:'개인 관찰 기록'})
 assert.deepEqual(publicPlots([p]),{s01:{crop:'bean',path:0,stage:1}})
 go('fill',{},tap)
 assert.throws(()=>go('water',{},tap))
 room.s.mode='recall';assert.throws(()=>go('water'));room.s.mode='free'
 room.s.enabled.life=false;assert.throws(()=>go('water'));room.s.enabled.life=true
 room.closedDistrict=()=>true;assert.throws(()=>go('water'))
 assert.equal(v.water,canSize)
 for(const stamp of ['sort','lake','tend','donate'])seedReward(room,p,stamp)
 assert.equal(v.seeds,2);next();seedReward(room,p,'life');assert.equal(v.seeds,3)
})
