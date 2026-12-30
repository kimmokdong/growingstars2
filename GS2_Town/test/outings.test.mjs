import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {StarsRoom} from '../server/stars.mjs'
import {at,brookDeck} from '../src/town/map.ts'
import {aimAt,position,species} from '../src/field/shared/bugs.ts'
import {allFish,fishName,hook,waters} from '../src/river/species.ts'
import {Cast} from '../src/river/cast.ts'
import {trails,fishIndex,trailRound,clawMarks,insectRest} from '../src/field/shared/outings.ts'
import {riverFish} from '../server/session.mjs'
import {owlClearing} from '../src/field/shared/outings.ts'
import {crops,count} from '../src/field/shared/crops.ts'
import {TERRARIUM} from '../src/field/shared/terrarium.ts'
import {plotApproach} from '../src/field/shared/plotSites.ts'
import {speciesCount,discoveryNames} from '../src/field/shared/discovery.ts'
import {validStudy} from '../src/field/shared/study.ts'
import {HeightField} from '../src/town/terrain.ts'
import relief from '../src/town/relief.json' with {type:'json'}

const noon=Date.UTC(2026,11,29,3)

test('도감의 물고기 57종을 물길·포인트·미끼로 각각 낚아 방류하고 재접속한다',t=>{
 const {room,p,event,move,step,now,file}=setup(t)
 assert.deepEqual(allFish.map(f=>fishName(f.id)).sort(),[...discoveryNames.물고기].sort())
 move(p,at('water'))
 const original=room.field.ctx.random
 room.field.ctx.random=()=>.15
 for(const group of waters){
  for(const fish of group.fish){
   const waterway=group.id
   event(p,'start',{item:'fish',site:'water'})
   const {shoal,id:run}=p.activity
   // 각 물길에서 단서와 일치하는 조합은 아직 낚지 않은 종을 우선한다.
   const cast=new Cast(()=>{},()=>.4)
   cast.shoal=shoal;cast.book=p.catchBook;cast.waterway=waterway
   cast.select(shoal.pool);cast.chooseBait(shoal.bait)
   if(waterway){
    const visit=Array.from({length:12},(_,i)=>hook(waterway,shoal,i%4,Math.floor(i/4),p.catchBook).id)
    assert.deepEqual([...new Set(visit)].sort(),group.fish.map(f=>f.id).sort())
    assert.equal(cast.species.id,fish.id)
   }
   cast.press()
   for(let i=0;i<1200&&cast.phase!=='done';i++){
    if(cast.phase==='bite'||cast.phase==='watch')cast.press()
    cast.tick(1/30,!cast.resist&&cast.tension<.83)
   }
   assert.equal(cast.phase,'done')
   const result={run,waterway,fish:cast.species.id,length:cast.length,pool:cast.slot,bait:cast.baitIndex}
   if(waterway){
    assert.throws(()=>event(p,'finish',{...result,fish:fish.id==='koi'?'silver':'koi'}))
    assert.throws(()=>event(p,'finish',{...result,length:9999}))
    assert.throws(()=>event(p,'finish',{...result,waterway:'bad'}))
   }
   event(p,'finish',result)
   step(301000)
  }
 }
 room.field.ctx.random=original
 room.save()
 const saved=new StarsRoom(file,now()+100).pupil(p.id)
 assert.equal(Object.keys(saved.catchBook).length,57)
 assert.equal(speciesCount(saved.field.discoveries,'물고기'),57)
 assert.equal(speciesCount(saved.field.study.field,'물고기'),57)
 assert.equal(saved.samples.fish.length,57)
})

test('도감 곤충 50종을 실제 서버의 출현·접근·휘두르기로 채집하고 방사 후 기록을 복원한다',t=>{
 const {room,p,step,act,move,file,now}=setup(t)
 const bugs=room.field.modules.bugs
 assert.deepEqual(Object.values(species).map(s=>s.name).sort(),[...discoveryNames.곤충].sort())
 const groups=bugs.open().habitats.slice(0,2).concat(bugs.open().habitats.find(h=>h.id==='sap'),
  {id:'bank-river',kind:'water',center:[at('water').x,at('water').z]})
 for(const h of groups){
  const [x,z]=h.center,tree=h.kind==='oak'
  const remaining=new Set(Object.keys(species).filter(k=>species[k].home===h.kind))
  for(let k=0;k<150&&remaining.size;k++){
   move(p,{x,z:z+(tree?1.4:0)})
   if(p.field.tool!=='net')assert.ok(act(p,'tool',{tool:'net'}).ok)
   if(tree)assert.ok(act(p,'tree-lure',{home:'sap'}).ok)
   step(24000-now()%24000+60)
   const list=bugs.live(p).filter(b=>b.habitat===h.id)
   const target=list.find(b=>remaining.has(b.species))
   if(!target)continue
   const q=position(target,now()+200)
   let swing
   for(let i=0;i<16;i++){
    const yaw=tree?q.yaw+Math.PI:Math.PI/2+i*Math.PI/8
    const aim={x:q.x-1.1*Math.sin(yaw),z:q.z-1.1*Math.cos(yaw),yaw,at:now()}
    if(room.field.world.walkable(aim.x,aim.z,.18)&&aimAt(list,aim,now()+200)?.id===target.id){swing=aim;break}
   }
   if(!swing)continue
   move(p,swing)
   if(!act(p,'swing',swing).ok)continue
   step(205)
   const caught=p.field.bugs.box[0]
   if(!caught){step(800);continue}
   assert.ok(p.samples.life.includes(caught.species))
   assert.ok(!('pattern' in caught))
   remaining.delete(caught.species)
   assert.ok(act(p,'release',{id:caught.id}).ok)
   step(721000)
  }
  assert.deepEqual([...remaining],[],h.kind+' 출현·채집 누락 '+[...remaining])
 }
 room.save()
 const saved=new StarsRoom(file,now()+100).pupil(p.id)
 assert.equal(saved.field.bugs.box.length,0)
 assert.equal(Object.keys(saved.field.bugs.book).length,50)
 assert.equal(saved.samples.life.length,50)
 assert.deepEqual(new Set(saved.samples.life),new Set(Object.keys(species)))
 assert.equal(speciesCount(saved.field.discoveries,'곤충'),50)
 assert.equal(speciesCount(saved.field.study.field,'곤충'),50)
})
function setup(t,count=2){
 const path=mkdtempSync(join(tmpdir(),'gs2-outing-'))
 t.after(()=>rmSync(path,{recursive:true,force:true}))
 const file=join(path,'room.json'),room=new StarsRoom(file,noon)
 let n=0,time=noon
 const req=(type,data)=>({type,data,id:'outing-'+ ++n,epoch:room.s.epoch})
 const [p,q]=room.s.pupils
 const event=(who,type,data)=>room.command('student',who.id,req(type,data),time)
 const act=(who,type,data)=>room.fieldAct(who.id,req(type,data),time)
 const move=(who,point)=>room.field.move(who,'town',point)
 const step=ms=>{time+=ms;room.tick(time)}
 for(const who of room.s.pupils.slice(0,count))event(who,'join')
 return {room,p,q,act,event,step,move,file,now:()=>time,teach:(type,data)=>room.command('teacher',null,req(type,data),time)}
}
test('교실 탐사와 야외 기록은 독립적이고 이전 발견을 지우지 않는다',t=>{
 const {room,p,step,act,move,file,now}=setup(t)
 const find=(name,begin)=>act(p,'discover',{name,begin})
 room.field.move(p,'class',{x:-4.5,z:TERRARIUM.z})
 assert.ok(find('메뚜기',true).ok);step(1500);assert.ok(find('메뚜기',false).ok)
 assert.ok(find('메뚜기',true).already)
 move(p,{x:-591,z:-71})
 assert.ok(!find('메뚜기',true).already);step(1500)
 assert.ok(find('메뚜기',false).ok)
 assert.equal(find('잉어',true).ok,false)
 move(p,brookDeck)
 assert.ok(find('잉어',true).ok);step(1500);assert.ok(find('잉어',false).ok)
 assert.deepEqual(p.field.discoveries,['메뚜기','잉어'])
 assert.deepEqual(p.field.study.field,p.field.discoveries)
 assert.equal(speciesCount(['금붕어','붕어','잉어','잉어','메뚜기'],'물고기'),3)
 assert.equal(speciesCount(discoveryNames.곤충,'곤충'),discoveryNames.곤충.length)
 room.save()
 assert.deepEqual(new StarsRoom(file,now()).pupil(p.id).field.study,p.field.study)
})

test('89종의 성장 관찰은 장소·단계·시간을 검사하고 내 밭에 심을 때만 해당 씨앗을 쓴다',t=>{
 const {room,p,q,step,act,event,file,now}=setup(t)
 const find=(crop,stage,begin)=>act(p,'discover',{crop,stage,begin})
 assert.equal(find('flytrap',1,true).ok,false)
 const tank={x:-4.5,z:TERRARIUM.z}
 room.field.move(p,'class',tank)
 assert.equal(find('없는종',1,true).ok,false)
 assert.equal(find('flytrap',3,true).ok,false)
 for(const c of crops){
  assert.ok(find(c.id,1,true).ok,c.id)
  assert.equal(find(c.id,count(c),false).ok,false)
  step(1300)
  assert.ok(find(c.id,count(c),false).ok,c.id)
  assert.ok(find(c.id,count(c),false).already)
 }
 const own=p.field.study
 assert.equal(own.seeds.length,89)
 assert.ok(validStudy(own))
 assert.ok(!validStudy({...own,seeds:['apple','apple']}))
 assert.ok(!validStudy({...own,plants:[]}))
 const friend=room.snapshot('student',q.id).me.field.terrarium
 assert.equal(friend.sharedPlants.length,89)
 assert.equal(friend.study?.seeds.length??0,0)
 const data={action:'sow',crop:'flytrap',owner:p.id,path:0,day:room.s.campus.day,revision:0}
 const sow=extra=>event(p,'school-plot',{...data,...extra})
 assert.throws(()=>sow())
 room.field.move(p,'yard',plotApproach(p.id))
 assert.throws(()=>sow({owner:q.id}))
 assert.throws(()=>sow({path:22}))
 assert.equal(own.seeds.length,89)
 sow()
 assert.throws(()=>sow())
 assert.equal(own.seeds.length,88)
 assert.equal(p.journal.plot.seeds,undefined)
 assert.ok(!own.seeds.includes('flytrap')&&own.plants.includes('flytrap'))
 assert.deepEqual(room.snapshot('student',q.id).plots[p.id],{crop:'flytrap',stage:1,path:0})
 room.field.move(q,'yard',plotApproach(q.id))
 assert.throws(()=>event(q,'school-plot',{...data,owner:q.id}),/씨앗을 먼저/)
 room.field.move(p,'class',tank)
 assert.ok(find('flytrap',1,true).ok)
 step(1300)
 assert.ok(find('flytrap',count(crops.find(c=>c.id==='flytrap')),false).ok)
 assert.equal(own.seeds.length,89)
 assert.equal(own.plants.length,89)
 room.save()
 const back=new StarsRoom(file,now()).pupil(p.id)
 assert.deepEqual(back.field.study,own)
 assert.deepEqual(back.journal.plot,p.journal.plot)
})

test('책장 올빼미는 한빛공원 정류장에서 갈 수 있고 구역이 닫히면 도전도 끝난다',t=>{
 const {room,p,q,move,event,teach}=setup(t)
 const world=room.field.world,site=owlClearing.id
 assert.ok(world.route(at('bus2'),owlClearing).length)
 assert.ok(world.walkable(owlClearing.x,owlClearing.z,8))
 const heights=new HeightField(relief),{x,z}=owlClearing
 for(let dx=-8;dx<=8;dx++)for(let dz=-8;dz<=8;dz++){
  assert.ok(Math.abs(heights.at(x+dx,z+dz)-heights.at(x,z))<.06,'공격 경고가 땅 밑에 가려지지 않는 공터')
 }
 const start=who=>event(who,'start',{item:'battle',site})
 move(p,at('gate'));assert.throws(()=>start(p))
 move(p,owlClearing);start(p)
 event(p,'finish',{run:p.activity.id,arena:site,seconds:52,flawless:false,dodges:1,retries:0})
 assert.equal(p.battleLog[site].wins,1)
 move(q,owlClearing);start(q)
 teach('district-access',{closed:['saeam'],revision:world.revision})
 assert.equal(q.activity,null)
 assert.equal(q.zone,'class')
 assert.throws(()=>start(q))
})

test('저장 학급의 새암 북쪽 숲은 먼저 공격한 사람만 맞서고 교문에는 적이 없다',t=>{
 const {room,p,q,step,move,act,now}=setup(t)
 const foes=()=>room.field.modules.foes.open().enemies
 const list=foes()
 assert.equal(list.length,4)
 assert.ok(list.every(e=>e.x< -550&&e.z< -350))
 const enemy=list[0]
 move(p,enemy);move(q,enemy);step(50)
 assert.ok(foes().every(e=>!e.target))
 for(let i=0;i<7;i++){
  const f=foes()[0]
  if(!f.hp)break
  move(p,f)
  assert.ok(act(p,'hit',{move:'attack',foes:[f.id],yaw:0}).ok)
  step(510)
  assert.ok(foes().every(e=>!e.target||e.target===p.id))
 }
 const defeated=foes()[0]
 assert.equal(defeated.hp,0)
 assert.ok(defeated.ready-now()>178000&&defeated.ready-now()<=300000)
 assert.equal(p.field.foes.drops.star,1)
 move(p,at('gate'));move(q,at('gate'))
 step(120000);assert.equal(foes()[0].hp,0)
 step(181000);assert.ok(foes()[0].hp>0)
})

test('잠자리채와 수액 젤로 사슴벌레를 유인한다. 포획 직후에는 친구 차례가 남고 방사·재접속으로 시간을 줄이지 못한다',t=>{
 const {room,p,q,act,move,step,now,file}=setup(t)
 const bugs=room.field.modules.bugs
 const {plants}=bugs.open()
 assert.equal(new Set(plants.map(s=>s.kind)).size,6)
 assert.equal(plants.filter(s=>s.x>0).length,4)
 const here={x:-569,z:-163.6}
 move(p,here)
 assert.equal(act(p,'tree-lure',{home:'sap'}).ok,false)
 act(p,'tool',{tool:'net'});step(20)
 assert.equal(bugs.live(p).some(b=>b.tree),false)
 assert.equal(act(p,'tree-lure',{home:'sap'}).ok,true)
 const b=bugs.live(p).find(b=>b.tree)
 assert.ok(b)
 const pos=position(b,now()+200),yaw=pos.yaw+Math.PI
 const aim={x:pos.x-1.1*Math.sin(yaw),z:pos.z-1.1*Math.cos(yaw),yaw,at:now()}
 move(p,aim)
 assert.ok(act(p,'swing',aim).ok)
 step(210)
 const caught=p.field.bugs.box[0]
 assert.equal(caught.species,'stag')
 assert.match(caught.place,/새암/)
 assert.ok(act(p,'release',{id:caught.id}).ok)
 const end=p.field.outings.until.trees
 assert.ok(end-now()>=239900&&end-now()<=360000)
 assert.equal(act(p,'tree-lure',{home:'sap'}).ok,false)
 move(q,here);act(q,'tool',{tool:'net'})
 assert.ok(act(q,'tree-lure',{home:'sap'}).ok)
 step(200)
 assert.ok(bugs.live(q).some(b=>b.tree))
 assert.ok(!bugs.live(p).some(b=>b.tree))
 room.save()
 const reloaded=new StarsRoom(file,now()+500)
 assert.equal(reloaded.pupil(p.id).field.outings.until.trees,end)
 step(end-now()+10)
 assert.ok(act(p,'tree-lure',{home:'sap'}).ok)
})

test('실개천·소리천 어군은 따로 이동한다. 미끼와 물결에 맞는 어종만 저장하고 취소는 소모하지 않는다',t=>{
 const {room,p,q,event,move,step,now}=setup(t)
 const fish=who=>event(who,'start',{item:'fish',site:'water'})
 move(p,at('water'));fish(p)
 const a=p.activity.shoal
 event(p,'cancel',{run:p.activity.id});fish(p)
 assert.deepEqual(p.activity.shoal,a)
 const data={run:p.activity.id,fish:'koi',pool:a.pool,bait:a.bait,length:47}
 assert.throws(()=>event(p,'finish',{...data,bait:(a.bait+1)%3}))
 event(p,'finish',data)
 const wait=p.field.outings.until.river-now()
 assert.ok(wait>=180000&&wait<=300000)
 assert.throws(()=>fish(p))
 move(q,at('water'));fish(q)
 move(p,brookDeck);fish(p)
 const b=p.activity.shoal
 assert.equal(b.brook,true)
 assert.notEqual(riverFish[fishIndex(b,3,2)],'koi')
 event(p,'cancel',{run:p.activity.id})
 step(wait+10);move(p,at('water'));fish(p)
 assert.notEqual(p.activity.shoal.pool,a.pool)
 assert.equal(room.snapshot('student',p.id).me.catchBook.koi.count,1)
})

test('흔적 다섯 코스의 접근성·순서·풀이·기념품과 다음 날 단서 교체를 검사한다',t=>{
 const {room,p,q,move,act,step,file,now}=setup(t)
 const read=(s,answer)=>act(p,'trail-read',{site:s.id,answer})
 for(const trail of trails){
  const first=trail.steps[0],last=trail.steps.at(-1)
  move(p,last)
  assert.equal(read(last,trail.answer).ok,false)
  assert.equal(read(first).ok,false)
  let prev=at(first.stop)
  for(const s of trail.steps){
   const path=room.field.world.route(prev,s)
   assert.ok(path.length&&Math.hypot(path.at(-1).x-s.x,path.at(-1).z-s.z)<.3,s.id)
   move(p,s)
   if(s===last)assert.equal(read(s,(trail.answer+1)%3).ok,false)
   const result=read(s,trail.answer)
   assert.equal(result.ok,true,s.id)
   assert.equal(result.done,s===last)
   prev=s
  }
  move(p,first);assert.equal(read(first).ok,false)
 }
 assert.equal(p.journal.xp,2)
 assert.deepEqual(room.snapshot('student',q.id).me.field.outings.trails,{})
 room.save()
 const reload=new StarsRoom(file,now()+500)
 assert.equal(reload.pupil(p.id).field.outings.trails.light.round,1)
 step(86400000)
 for(const t of trails){
  const other=trailRound(t,1)
  assert.notEqual(other.steps[0].clue,t.steps[0].clue)
  for(const s of other.steps){
   move(p,s)
   if(s===other.steps.at(-1))assert.equal(read(s,t.answer).ok,false)
   assert.ok(read(s,other.answer).ok)
  }
  assert.equal(p.field.outings.trails[t.id].round,2)
 }
})

test('새암 클립 대장은 각자 두 자국을 찾은 뒤 도전하고 승리하면 다시 추적한다',t=>{
 const {room,p,q,move,act,step,now}=setup(t)
 const foes=room.field.modules.foes
 const clip=()=>foes.open().enemies.find(e=>e.kind==='clip')
 const hit=()=>act(p,'hit',{move:'attack',foes:['clip'],yaw:0})
 move(p,clip())
 assert.equal(hit().ok,false)
 assert.equal(foes.live(p).enemies.length,3)
 const track=m=>act(p,'track-clip',{site:m.id})
 assert.equal(track(clawMarks[0]).ok,false)
 for(const mark of clawMarks){
  move(p,mark)
  assert.ok(track(mark).ok)
  assert.ok(track(mark).ok)
 }
 assert.equal(foes.live(p).enemies.length,4)
 assert.equal(foes.live(q).enemies.length,3)
 for(let i=0;i<32&&clip().hp;i++){
  move(p,clip())
  assert.ok(hit().ok)
  step(460)
 }
 assert.equal(clip().hp,0)
 assert.equal(foes.live(p).enemies.length,3)
 assert.equal(p.field.foes.drops.clip,1)
 assert.ok(clip().ready-now()>=299000&&clip().ready-now()<=480000)
})
test('식물 첫 발견은 학교와 공원별로 쉬고 재관찰·친구·곤충 탐색은 이어진다',t=>{
 const {room,p,q,move,act,step,now}=setup(t)
 const {plants}=room.field.modules.bugs.open()
 const [one,two]=plants.filter(s=>s.x>0)
 const park=plants.find(s=>s.x<0)
 const shoot=(who,spot,begin=true)=>act(who,'focus-plant',{...spot,begin})
 for(const who of [p,q]){move(who,one);act(who,'tool',{tool:'lens'})}
 assert.ok(shoot(p,one).ok)
 step(1300)
 assert.ok(shoot(p,one,false).ok)
 assert.equal(shoot(p,one).already,true)
 assert.ok(shoot(q,one).ok)
 const until=p.field.outings.until
 assert.ok(until['plant-school']-now()>=480000&&until['plant-school']-now()<=720000)
 assert.equal(until.school,undefined)
 move(p,two)
 assert.equal(shoot(p,two).ok,false)
 move(p,park)
 assert.ok(shoot(p,park).ok)
 step(1300)
 assert.ok(shoot(p,park,false).ok)
 assert.equal(p.journal.xp,2)
 step(until['plant-school']-now()+1)
 move(p,two)
 assert.ok(shoot(p,two).ok)
})

test('새암 숲터와 소리천 둔치에서 승리 뒤 2~4분 동안 자리 이동이나 재입장으로 재도전할 수 없다',t=>{
 const {p,q,event,move,now,step}=setup(t)
 for(const site of ['arena2','arena5']){
  const start=who=>event(who,'start',{item:'battle',site})
  assert.throws(()=>start(p))
  move(p,at(site));start(p)
  event(p,'finish',{run:p.activity.id,arena:site,seconds:52,flawless:false,dodges:1,retries:0})
  const delay=p.field.outings.until[site]-now()
  assert.ok(delay>=120000&&delay<=240000)
  move(p,at(site));assert.throws(()=>start(p))
  move(q,at(site));start(q)
  event(q,'cancel',{run:q.activity.id})
  step(delay);start(p);event(p,'cancel',{run:p.activity.id})
 }
})

test('20분 내내 즉시 성공해도 서식지별 개인 포획 기회가 계획 범위에 머문다',()=>{
 function chances(home,roll){
  let n=0
  for(let ms=0;ms<1200000;ms+=insectRest(home,()=>roll))n++
  return n
 }
 for(const [id,slow,fast] of [['flowers',2,3],['grass',2,3],['poem',3,4],['leaf',3,4],['sap',4,5],['bark',4,5]]){
  assert.equal(chances(id,1),slow)
  assert.equal(chances(id,0),fast)
 }
})

for(const count of [1,6,24])test(count+'명이 같은 장소를 방문해도 산책길 비전투·나무 유인·개인 어군이 유지된다',t=>{
 const {room,move,act,event,step}=setup(t,count)
 const group=room.s.pupils.slice(0,count)
 const {foes,bugs}=room.field.modules
 for(const p of group)move(p,at('gate'))
 step(1000)
 assert.ok(foes.open().enemies.every(e=>!e.target))
 for(const p of group){
  move(p,{x:-569,z:-163.6})
  act(p,'tool',{tool:'net'})
  assert.ok(act(p,'tree-lure',{home:'sap'}).ok)
 }
 step(200)
 for(const p of group){
  const near=bugs.live(p).filter(b=>b.tree)
  assert.ok(near.length>=1&&near.length<=4)
  assert.ok(foes.live(p).enemies.every(e=>!e.target))
 }
 const groups=new Set()
 for(const p of group){
  move(p,at('water'))
  event(p,'start',{site:'water',item:'fish'})
  const {pool,bait}=p.activity.shoal
  groups.add(pool+'-'+bait)
  event(p,'finish',{run:p.activity.id,pool,bait,fish:riverFish[pool],length:14})
  assert.equal(p.catchBook[riverFish[pool]].count,1)
  assert.throws(()=>event(p,'start',{site:'water',item:'fish'}))
 }
 assert.equal(groups.size,Math.min(count,12))
})
