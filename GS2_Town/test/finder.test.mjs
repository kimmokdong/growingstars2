import assert from 'node:assert/strict'
import test from 'node:test'
import {Scene,Vector3} from 'three'
import {create} from '../src/field/finder.ts'
import {mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Classroom,ActionError} from '../server/session.mjs'
import {checker,generate} from '../server/field/digs.mjs'
import {createWorld,world} from '../server/world.mjs'
import {at,dist} from '../src/town/map.ts'
import {insidePoly} from '../src/field/shared/ground.ts'
import {drawGrade,grades,signal,souvenirs,interval} from '../src/field/shared/finder.ts'

const digs=world.base.digs
const gate=at('gate')
const midnight=Date.UTC(2026,11,28,15)

function lesson(terrain=world,random=()=>0){
 const room=new Classroom(midnight-2000,false,terrain,{random})
 let now=room.now,seq=0
 const call=(type,data={},who='s01',as='student')=>room.command(as,who,{id:'test-'+ ++seq,type,data,epoch:room.s.epoch},now)
 const teacher=(type,data)=>call(type,data,'s01','teacher')
 const act=(type,data={},id='act-'+ ++seq,who='s01')=>room.fieldAct(who,{id,epoch:room.s.epoch,type,data},now)
 const move=(pos,who='s01')=>room.field.move(room.pupil(who),'town',pos)
 const join=who=>{call('join',{},who);move({x:55.7,z:4},who)}
 const live=(who='s01')=>room.field.live('student',who,now,new Map()).finder
 const step=(ms=200)=>{now+=ms;room.tick(now)}
 const desk=()=>room.snapshot('teacher').desk.finder.pupils.find(p=>p.id==='s01')
 join('s01')
 return {room,p:room.pupil('s01'),call,teacher,act,move,join,live,step,desk}
}

test('발굴 후보 전체가 열린 구역의 빈 땅에 있고 교문에서 걸어갈 수 있다',()=>{
 const {valid,near,distance}=checker()
 assert.deepEqual(generate(),digs)
 assert.ok(digs.length>=24&&digs.length<=30)
 assert.equal(new Set(digs.map(d=>d.id)).size,digs.length)
 assert.ok(digs.filter(near).length>=4)
 for(const d of digs){
  assert.ok(d.place&&valid(d),d.id)
  assert.equal(world.ground.areaAt(d).id,d.area)
  assert.ok(world.walkable(d.x,d.z,.55))
  assert.ok(!insidePoly(d,world.layout.battle.xy))
  assert.ok(digs.every(other=>other===d||dist(other,d)>=14))
  const route=world.route(gate,d)
  assert.ok(route.length&&route.every((p,i)=>world.clear(route[i-1]??gate,p)),d.id)
  assert.ok(distance(d)<=220,d.id)
 }
})

test('신호 경계는 안쪽 칸에 포함하고 0.35m 이내에서는 방향을 표시하지 않는다',()=>{
 for(const [d,band] of [[Infinity,0],[40.01,0],[40,1],[25.01,1],[25,2],[15.01,2],[15,3],[5.01,3],[5,4],[1.01,4],[1,5],[0,5]]){
  const s=signal(d)
  assert.equal(s.band,band)
  assert.ok(s.level>=0&&s.level<=1)
 }
 assert.equal(signal(1,1.35).trend,0)
 assert.equal(signal(1.35,1).trend,0)
 assert.equal(signal(12,12.36).trend,1)
 assert.equal(signal(12.36,12).trend,-1)
 assert.equal(interval(0),1.4)
 assert.equal(interval(1),.25)
})

test('들기 전에는 가까운 곳을 따라가고, 신호를 잡으면 재접속과 자정에도 이어진다',()=>{
 const {room,p,act,move,live,step,join,desk}=lesson()
 assert.ok(live().band>0)
 assert.equal(p.field.finder.target,undefined)
 move(digs[0]);step()
 assert.equal(live().band,5)
 assert.equal(desk().target,digs[0].id)
 act('tool',{tool:'finder'})
 assert.equal(live().band,5)
 move(digs[1]);step(2100)
 assert.equal(desk().target,digs[0].id)
 assert.notEqual(live().band,5)
 room.disconnect(p.id)
 join(p.id)
 step()
 assert.equal(desk().target,digs[0].id)
 move(digs[0]);step()
 assert.equal(live().band,5)
 assert.equal(act('finder-dig').found.day,'2026-12-29')
 assert.equal(desk().today,1)
})

test('신호는 200ms 간격으로 바뀌고 1.2초 전과 비교하며, 가까울 때만 세 점을 읽는다',()=>{
 const {act,move,live,step}=lesson()
 act('tool',{tool:'finder'})
 move(digs[3])
 const start=live()
 assert.equal(start.band,5)
 move({x:digs[3].x+2,z:digs[3].z})
 step(100)
 assert.deepEqual(live(),start)
 step(100)
 const close=live()
 assert.equal(close.band,4)
 assert.deepEqual(Object.keys(close).sort(),['band','level','sweep','trend'])
 assert.equal(close.sweep.length,3)
 assert.ok(close.sweep[0]>close.sweep[2])
 step(1000)
 assert.equal(live().trend,-1)
 step(200)
 assert.equal(live().trend,0)
})

test('구역이 닫히면 대상을 해제하고, 교사만 학생별로 다음 장소를 지정한다',t=>{
 const dir=mkdtempSync(join(tmpdir(),'gs2-finder-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const {room,p,call,teacher,act,move,live,step,desk}=lesson(createWorld(join(dir,'layout.json')))
 act('tool',{tool:'finder'})
 live()
 const first=desk().target
 assert.throws(()=>call('finder-next',{student:p.id}),ActionError)
 assert.throws(()=>teacher('finder-next',{student:'s99'}),ActionError)
 teacher('finder-next',{student:p.id})
 assert.notEqual(desk().target,first)
 teacher('field-layout',{patch:{areas:[{id:'front',open:false}]}})
 step()
 assert.ok(!p.field.finder.target||p.field.finder.target.area==='west')
 assert.ok(!digs.some(d=>d.area==='front'&&d.id===desk().target))
 assert.match(room.snapshot('student',p.id).me.field.finder.notice.text,/닫혀서/)
 move(p.field.finder.target??digs.find(d=>d.area==='west'));step()
 assert.equal(live().band,5)
 assert.equal(p.field.finder.target.area,'west')
})

test('학생에게는 대상 위치를 공개하지 않고, 발굴은 친구의 보물과 탐험 기록에 영향을 주지 않는다',()=>{
 const {room,p,act,move,live,join,step}=lesson()
 join('s06')
 for(const who of [p.id,'s06']){
  move(digs[1],who)
  act('tool',{tool:'finder'},'hold',who)
  assert.equal(live(who).band,5)
 }
 assert.equal(act('finder-dig',{id:digs[1].id}).ok,false)
 const result=act('finder-dig',{},'dig')
 assert.ok(result.ok)
 assert.deepEqual(act('finder-dig',{},'dig'),result)
 assert.equal(act('finder-dig').ok,false)
 assert.equal(p.field.finder.found.length,1)
 assert.equal(p.field.finder.items.marble,1)
 assert.equal(p.bag.includes('explore'),false)
 assert.equal(live('s06').band,5)
 assert.equal(act('finder-dig',{},'dig','s06').ok,true)
 step(1200)
 const personal=room.snapshot('student',p.id).me.field.finder
 const publicData=room.snapshot('tv').field.finder
 assert.deepEqual(publicData,{})
 for(const value of [personal,live(),result]){
  assert.doesNotMatch(JSON.stringify(value),/"(x|z|id|target|digs|area|countOfSpots)"|dig[0-9]/)
 }
 assert.equal(room.snapshot('teacher').desk.finder.digs.length,digs.length)
})

test('도구, 거리, 활동 상태와 현재 구역을 확인한 뒤에만 발굴을 허용한다',()=>{
 const {p,act,move,teacher,live}=lesson()
 assert.match(act('finder-dig').reason,/탐지기/)
 act('tool',{tool:'finder'})
 assert.match(act('finder-dig').reason,/가까이/)
 move(digs[1]);live()
 p.activity={item:'life'}
 assert.match(act('finder-dig').reason,/산책/)
 p.activity=null
 teacher('toggle',{item:'explore',enabled:false})
 assert.match(act('finder-dig').reason,/쉬는/)
 assert.equal(live(),undefined)
 teacher('toggle',{item:'explore',enabled:true})
 p.zone='yard'
 assert.match(act('finder-dig').reason,/교문/)
 assert.equal(p.field.finder.found.length,0)
})

test('등급 비율과 특별 보장, 중복 수량, 최근 여섯 곳 제외를 확인한다',()=>{
 const counts=grades.map(grade=>souvenirs.filter(s=>s.grade===grade).length)
 assert.deepEqual(counts,[7,5,2])
 const rolls=Array.from({length:10000},(_,i)=>drawGrade(i/10000,0))
 assert.deepEqual(grades.map(g=>rolls.filter(r=>r===g).length),[6800,2500,700])
 const {p,act,move,step,live}=lesson()
 act('tool',{tool:'finder'})
 for(let i=0;i<14;i++){
  const recent=p.field.finder?.found.slice(-6)??[]
  const spot=digs.find(d=>!recent.some(f=>f.place===d.place))
  move(spot);step(1200)
  assert.equal(live().band,5)
  const result=act('finder-dig')
  assert.ok(result.ok)
  assert.equal(result.found.grade,i===12?'특별':'일반')
  assert.equal(result.count,i<12?i+1:i===12?1:13)
 }
 assert.equal(p.field.finder.best,'특별')
})

test('상자 세 종류가 흙을 세 번 튀기고 기념품 카드 한 장을 남긴 뒤 사라진다',async t=>{
 const element=()=>({
  style:{setProperty(){}},classList:{toggle(){},remove(){}},append(){},remove(){},
  querySelector:()=>element(),querySelectorAll:()=>Array.from({length:5},element)
 })
 globalThis.document={querySelector:element,createElement:element}
 globalThis.matchMedia=()=>({matches:true})
 t.after(()=>{delete globalThis.document;delete globalThis.matchMedia})
 for(const grade of grades){
  const scene=new Scene(),cards=[],bursts=[]
  let now=1000
  const found={grade,at:now,item:souvenirs.find(s=>s.grade===grade).id}
  const game={
   s:{enabled:{explore:true}},hero:{x:0,z:0,yaw:0,play(){},stop(){}},
   stage:{scene,camera:{position:new Vector3(4,5,4)},can:()=>true,screen:()=>({x:0,y:0,inside:true}),
    sparks:{burst:(p,y,kind)=>bursts.push(kind)}},
   link:{now:()=>now},fx:{play(){}},float(){}
  }
  const field={town:true,tool:'finder',act:async()=>({ok:true,found,count:2}),card:card=>cards.push(card)}
  const finder=create(game,field)
  finder.live(signal(1))
  assert.equal(finder.prompt().text,'보물 파기')
  await finder.use()
  for(const elapsed of [370,740,1100,1700,2170,2450,3700]){
   now=1000+elapsed
   finder.frame()
  }
  assert.equal(bursts.filter(k=>k==='dust').length,3)
  assert.equal(cards.length,1)
  assert.match(cards[0].title,/두 번째/)
  assert.equal(bursts.includes('paper'),grade==='특별')
  finder.dispose()
  assert.equal(scene.children.length,0)
 }
})
