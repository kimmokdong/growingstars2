import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {crops,count} from '../src/field/shared/crops.ts'
import {freshPlot,needs,shot,supplies,canSize,basicSupplies,specialSupplies,canPickSpecial,isSpecial} from '../src/field/shared/plotPlan.ts'
import {plotSites} from '../src/field/shared/plotSites.ts'
import {schoolDay} from '../src/field/shared/garden.ts'
import {publicPlots,supplyReward,workPlot,validPlot} from '../server/schoolPlot.mjs'
import {personalView} from '../server/campus.mjs'
const [farm,tap,shed]=plotSites
function fixture(seeds=[]){
 const now=Date.parse('2026-12-30T23:59:00+09:00')
 const room={now,persistent:true,closedDistrict:()=>false,log(){},s:{mode:'free',enabled:{life:true},campus:{day:schoolDay(now)}}}
 const p={id:'s01',zone:'yard',position:farm,field:{study:{plants:[...seeds],seeds:[...seeds],field:[]}},journal:{plot:freshPlot()}}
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
  const {room,p,v,next,go,current}=fixture()
  assert.throws(()=>go('sow',{crop:c.id,path}),/씨앗을 먼저/)
  assert.deepEqual(v,freshPlot())
  p.field.study.plants.push(c.id)
  p.field.study.seeds.push(c.id)
  go('sow',{crop:c.id,path})
  assert.deepEqual(p.field.study.seeds,[])
  assert.deepEqual(p.field.study.plants,[c.id])
  for(let n=1;n<count(c);n++){
   assert.equal(v.plant.stage,n,c.id)
   const {target}=current()
   assert.ok([1,2,3].includes(target.times))
   if(target.item){
    used.add(target.item)
    if(isSpecial(target.item)){
     if(v.rewardDay===room.s.campus.day)next()
     supplyReward(room,p,'explore')
    }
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
  assert.throws(()=>go('sow',{crop:c.id,path}),/씨앗을 먼저/)
 }
 assert.deepEqual(used,new Set(Object.keys(supplies)))
})
test('재료대의 기본 4종은 바로 쓸 수 있고 특수 4종은 첫 자연 활동 뒤 사용한다',()=>{
 const {room,p,v,go,next}=fixture(['cactus'])
 assert.deepEqual(basicSupplies,['지주대','잎퇴비','덮개짚','그늘망'])
 assert.deepEqual(specialSupplies,['마사토','수태','유인끈','꽃가루붓'])
 for(const item of basicSupplies)go('take',{item},shed)
 go('sow',{crop:'cactus',path:0})
 const before=structuredClone(v)
 for(const stamp of ['plot','diary','battle'])supplyReward(room,p,stamp)
 for(const item of specialSupplies)assert.throws(()=>go('take',{item},shed),/자연 활동/)
 assert.deepEqual(v,before)
 supplyReward(room,p,'tend')
 assert.ok(canPickSpecial(v))
 for(const item of [...specialSupplies,'지주대','마사토'])go('take',{item},shed)
 assert.ok(canPickSpecial(v))
 assert.throws(()=>go('apply',{owner:'s02'}))
 assert.ok(canPickSpecial(v))
 go('apply')
 assert.equal(canPickSpecial(v),false)
 supplyReward(room,p,'explore')
 assert.throws(()=>go('take',{item:'마사토'},shed),/내일/)
 go('take',{item:'그늘망'},shed)
 assert.deepEqual(p.field.study.seeds,[])
 next();supplyReward(room,p,'lake');next()
 assert.ok(canPickSpecial(v))
 go('take',{item:'수태'},shed)
 assert.equal(validPlot({...v,specialReady:false},room.s.campus.day),false)
 assert.equal(validPlot({...v,specialReady:1},room.s.campus.day),false)
})
test('예전 학급의 특수 재료와 참여 기록은 남고 새 학급은 빈손으로 시작한다',()=>{
 const {room,v,go}=fixture()
 assert.equal(canPickSpecial(v),false)
 assert.ok(canPickSpecial({...v,rewardDay:room.s.campus.day}))
 v.item='꽃가루붓'
 assert.ok(validPlot(v,room.s.campus.day))
 go('take',{item:'지주대'},shed)
 go('take',{item:'수태'},shed)
 assert.ok(canPickSpecial(v))
})
test('교실에서는 텃밭 좌표를 보내도 심기와 돌봄을 할 수 없다',()=>{
 const {go,p,v}=fixture(['strawberry'])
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
 const {v,go,next,room}=fixture(['lettuce'])
 go('sow',{crop:'lettuce',path:0});go('fill',{},tap)
 go('water');next(10)
 assert.deepEqual(v.plant.dates,['2026-12-30'])
 assert.equal(v.plant.stage,1)
 go('water');next();go('water');next();go('fill',{},tap);go('water')
 assert.equal(v.plant.stage,2);assert.throws(()=>go('water'))
 go('take',{item:'지주대'},shed);assert.throws(()=>go('apply'))
 go('take',{item:'그늘망'},shed);go('apply')
 assert.equal(v.plant.stage,3);assert.equal(v.item,undefined)
 for(const bad of [{water:canSize+1},{seeds:-1},{plant:{...v.plant,stage:5}},{lastWater:'2028-01-01'}])
  assert.equal(validPlot({...v,...bad},room.s.campus.day),false)
})
test('수확한 날에는 다시 물을 줄 수 없지만 다음 날 새 씨앗에 첫 물을 줄 수 있다',()=>{
 const {go,next,current}=fixture(['lettuce','cactus'])
 go('sow',{crop:'lettuce',path:0});go('fill',{},tap)
 go('water');next();go('water');next();go('water');next()
 go('take',{item:'그늘망'},shed);go('apply');go('fill',{},tap);go('water')
 go('harvest');go('sow',{crop:'cactus',path:0})
 assert.equal(current().remaining,1);assert.throws(()=>go('water'))
 next();go('water')
 assert.equal(current().remaining,3)
})
test('물을 쉬는 날의 새 관찰은 돌봄 도장만 주고 성장·물·재료를 바꾸지 않는다',()=>{
 const {room,p,v,go,next}=fixture(['cactus'])
 go('sow',{crop:'cactus',path:0});go('fill',{},tap);go('water');next()
 const before=structuredClone(v.plant),events=[]
 function write(text){
  workPlot(room,p,{action:'note',text,revision:v.revision,owner:p.id,day:room.s.campus.day},assert.ok,(_,__,stamp)=>events.push(stamp))
 }
 write('관찰');write('가시 사이에 솜털이 보여요.');write('가시 사이에 솜털이 보여요.')
 assert.deepEqual(events,['plot'])
 assert.deepEqual(v.plant,before);assert.equal(v.water,canSize-1)
})
test('예전 선택권과 도감 기록은 씨앗을 대신할 수 없고 심기에 성공한 종만 한 알 쓴다',()=>{
 const {room,p,v,go}=fixture(['flytrap','cactus'])
 v.seeds=99
 p.field.study.plants.push('tomato')
 assert.ok(validPlot(v,room.s.campus.day))
 const before=structuredClone(p)
 assert.throws(()=>go('sow',{crop:'tomato',path:0}),/씨앗을 먼저/)
 assert.deepEqual(p,before)
 go('sow',{crop:'flytrap',path:0})
 assert.throws(()=>go('sow',{crop:'cactus',path:0}))
 assert.deepEqual(p.field.study.seeds,['cactus'])
 const view=personalView({...p.journal,notes:[],stamps:[],xp:0}).plot
 assert.equal(view.seeds,undefined)
 assert.deepEqual(view.plant,v.plant)
 assert.deepEqual(view.album,v.album)
})
test('급수대·재료대·텃밭 구분, 소유권, 재전송, 활동 잠금과 개인 일지 공개 범위',()=>{
 const {room,p,v,go,next}=fixture(['bean'])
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
 const rev=v.revision
 for(const stamp of ['sort','lake','tend','donate'])supplyReward(room,p,stamp)
 assert.equal(v.revision,rev+1);next();supplyReward(room,p,'life');assert.equal(v.revision,rev+2)
 assert.equal(v.seeds,undefined)
 assert.deepEqual(p.field.study.seeds,[])
})
