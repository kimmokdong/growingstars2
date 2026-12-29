import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom,ActionError} from '../server/session.mjs'
import {checkArena} from '../server/field/tag.mjs'
import {makeGround} from '../src/field/shared/ground.ts'
import {at,brookDeck,dist} from '../src/town/map.ts'
import {lakeSpots} from '../src/town/lakePlan.ts'

const box=(x,z,w,h)=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h]]
const photo='data:image/webp;base64,QUFBQQ=='
const water=at('water')
const west={x:-426,z:29}

// 운영 지도를 저장하지 않고 경계 양쪽에 경기장과 보상 지점을 둔다.
function lesson(count=1){
 const layout={
  closedDistricts:[],areas:[{id:'park',open:true,name:'서쪽 공원',xy:box(-500,-60,145,120)}],
  arenas:[{id:'edge',name:'경계 놀이터',xy:box(-380,-25,30,30)},{id:'schoolyard',name:'학교 운동장',xy:box(0,0,30,30)}],
  digs:[{id:'buried',place:'보물섬',area:'park',...west}],
  habitats:[{id:'flowers',kind:'flowers',center:[-421,12],r:3}],
  bins:[{id:'bin',center:[-448,11],r:.55,yaw:0}],
  litter:{off:[],add:[{id:'paper',x:-457,z:18}]},
  battle:{xy:box(-470,-40,50,20),safe:[-445,-10]}
 }
 const world={
  layout,revision:0,ground:makeGround(layout),sidewalks:[],nearTraffic:()=>false,
  walkable:(x,z,r)=>!world.ground.blocked(x,z,r),road:()=>false,inYard:()=>false,near:()=>true,
  clear:(_p,q,r)=>world.walkable(q.x,q.z,r),nearest:p=>world.walkable(p.x,p.z)?p:undefined,
  reach:q=>({distance:p=>dist(p,q)}),
  setAccess(closed){
   this.layout={...this.layout,closedDistricts:closed}
   this.ground=makeGround(this.layout)
   this.revision++
   return this.layout
  }
 }
 const room=new Classroom(1000,true,world,{random:()=>.15})
 room.persistent=true
 const people=room.s.pupils.slice(0,count)
 let seq=0,now=1000
 const body=(type,data)=>({id:'request-'+ ++seq,epoch:room.s.epoch,type,data})
 const event=(p,type,data={})=>room.command('student',p.id,body(type,data),now)
 const teach=(type,data={})=>room.command('teacher','',body(type,data),now).result
 const act=(p,type,data={})=>room.fieldAct(p.id,body(type,data),now)
 const access=(...closed)=>teach('district-access',{closed,revision:world.revision})
 const town=(p,q)=>room.field.move(p,'town',q)
 const tick=ms=>room.tick(now+=ms)
 for(const p of people)event(p,'join')
 return {room,world,people,event,teach,act,access,town,tick}
}

test('활동 지점과 학생 위치를 모두 확인하고, 폐쇄 직전의 늦은 완료 요청에 보상하지 않는다',()=>{
 const {room,people:[p,q],town,event,access}=lesson(2)
 event(p,'mission',{mission:'explore',day:room.s.campus.day})
 town(p,at('P5'))
 event(p,'start',{item:'explore',site:'P5'})
 const run=p.activity.id
 // 새 위치가 먼저 도착해도 원래 촬영 장소가 닫히면 진행을 끝낸다.
 assert.ok(room.position(p.id,{zone:'town',x:56,z:4,warp:p.warp,yaw:0}))
 town(q,at('arena3'))
 event(q,'start',{item:'battle',site:'arena3'})
 const battle=q.activity.id
 access('saeam','oreum')
 for(const who of [p,q]){
  assert.equal(who.zone,'class')
  assert.equal(who.returnNo,1)
  assert.equal(who.activity,null)
 }
 event(p,'finish',{run,point:'P5',photo})
 event(q,'finish',{run:battle,arena:'arena3',seconds:8,dodges:1,retries:0,flawless:true})
 town(p,at('gate'))
 for(const site of ['P5','P6','P7','P9','P10'])assert.throws(()=>event(p,'start',{item:'explore',site}),ActionError)
 for(const site of ['arena2','arena3','arena4'])assert.throws(()=>event(p,'start',{item:'battle',site}),ActionError)
 event(p,'start',{item:'explore'})
 assert.throws(()=>event(p,'finish',{run:p.activity.id,point:'P5',photo}),ActionError)
 event(p,'cancel',{run:p.activity.id})
 assert.deepEqual(p.photos,{})
 assert.deepEqual(q.battleLog,{})
 assert.deepEqual(p.bag,[])
 assert.equal(p.journal.xp,0)
 assert.equal(p.journal.complete,false)
 access()
 town(p,at('P5'))
 event(p,'start',{item:'explore',site:'P5'})
 event(p,'finish',{run:p.activity.id,point:'P5',photo})
 assert.equal(p.journal.complete,true)
 assert.equal(p.journal.xp,5)
})

test('두 물가의 공통 활동 ID를 구별하고 호수 엽서·도감은 닫힌 현장의 요청을 거절한다',()=>{
 const {room,people:[p,q,r],town,event,access,act}=lesson(3)
 town(p,water)
 town(q,brookDeck)
 for(const who of [p,q])event(who,'start',{item:'fish',site:'water'})
 const run=p.activity.id,brook=q.activity.id
 const rose=lakeSpots.find(s=>s.id==='LakeRose')
 town(r,rose)
 event(r,'lake-visit',{site:rose.id})
 access('yadang','lakeWest')
 assert.equal(p.zone,'class')
 assert.equal(r.zone,'class')
 assert.equal(q.activity.id,brook)
 event(p,'finish',{run,fish:'koi',length:25})
 event(q,'finish',{run:brook,fish:'koi',length:25})
 assert.deepEqual(p.catchBook,{})
 assert.equal(q.catchBook.koi.count,1)
 town(p,at('gate'))
 assert.throws(()=>event(p,'start',{item:'fish',site:'water'}),ActionError)
 town(p,water)
 assert.equal(act(p,'discover',{name:'잉어',begin:true}).ok,false)
 town(r,rose)
 assert.throws(()=>event(r,'lake-card',{card:'LakeRose-0'}),ActionError)
 assert.throws(()=>event(r,'lake-visit',{site:rose.id}),ActionError)
 assert.deepEqual(r.journal.walks,['LakeRose'])
 assert.equal(r.journal.cards,undefined)
 for(const as of ['student','teacher','tv'])assert.deepEqual(room.snapshot(as,p.id).closedDistricts,['yadang','lakeWest'])
})

test('문고 모험의 출발지가 닫히면 진행·재접속 기록만 정리하고 교실 모험은 이어진다',()=>{
 const {room,people:[p,q,r],town,event,access,act,tick}=lesson(3)
 for(const who of [p,q])town(who,west)
 const runs=[p,q,r].map(who=>act(who,'puzzle-start').run)
 room.disconnect(q.id,1100)
 access('saeam')
 assert.equal(p.zone,'class')
 assert.equal(r.zone,'puzzle')
 access()
 event(q,'join')
 assert.equal(q.zone,'class')
 tick(12000)
 for(const [i,who] of [p,q,r].entries()){
  const result=act(who,'puzzle-finish',{run:runs[i],route:'left',seconds:12,tools:5,retries:0})
  assert.equal(result.ok,who===r)
  assert.equal(who.journal.stamps.includes('quest'),who===r)
 }
})

test('얼음땡 경계 일부가 닫혀도 즉시 종료하고 관전자·오프라인 참가자의 복귀를 정리한다',()=>{
 const {room,world,people,teach,access,act,event,tick}=lesson(5)
 assert.equal(teach('tag-open',{arena:'edge'}).ok,true)
 for(const p of people.slice(0,4))assert.equal(act(p,'tag-join').ok,true)
 assert.equal(teach('tag-start').ok,true)
 tick(5000)
 assert.equal(act(people[4],'tag-watch',{on:true}).ok,true)
 room.disconnect(people[1].id,room.now)
 access('saeam')
 const tag=room.field.modules.tag
 assert.deepEqual(tag.open(),{phase:'none'})
 assert.equal(tag.mine(people[4]).watching,false)
 assert.equal(tag.tvLive(room.now),undefined)
 assert.equal(checkArena(world,world.layout.arenas[0]).ok,false)
 assert.equal(teach('tag-open',{arena:'edge'}).ok,false)
 event(people[1],'join')
 assert.ok(people.every(p=>p.zone==='class'&&!tag.has(p)))
 assert.equal(teach('tag-open',{arena:'schoolyard'}).ok,true)
})

test('열린 경기장에 계속 참가할 수 있고 닫힌 원래 위치에는 복귀하지 않는다',()=>{
 const {people:[p],town,teach,access,act}=lesson()
 town(p,west)
 teach('tag-open',{arena:'schoolyard'})
 assert.ok(act(p,'tag-join').ok)
 access('saeam')
 assert.equal(p.zone,'tag')
 assert.ok(act(p,'tag-leave').ok)
 assert.equal(p.zone,'class')
})

test('닫힌 곳의 탐지기·전투·채집·분리배출은 즉시 멈추며 재개방할 때 이전 공격을 이어 받지 않는다',()=>{
 const {room,people:[p,q],town,access,act,tick}=lesson(2)
 const open=()=>room.field.snapshot('open')
 const foes=()=>open().foes.enemies
 town(p,west)
 act(p,'tool',{tool:'finder'})
 town(q,{x:-421,z:12})
 act(q,'tool',{tool:'net'})
 tick(100)
 assert.equal(p.field.finder.target.id,'buried')
 assert.equal(foes().length,4)
 assert.ok(open().bugs.plants.length)
 assert.ok(open().litter.visible.length)
 assert.ok(act(q,'swing',{x:-421,z:12,yaw:0,at:room.now}).ok)
 access('saeam')
 assert.equal(p.field.finder.target,undefined)
 assert.equal(foes().length,0)
 assert.deepEqual(open().bugs.plants,[])
 assert.deepEqual(open().litter.visible,[])
 assert.deepEqual(open().litter.bins,[])
 tick(600)
 assert.equal(q.field.bugs.box.length,0)
 assert.equal(act(p,'finder-dig').ok,false)
 assert.equal(p.journal.xp,0)
 access()
 assert.equal(foes().length,4)
 assert.ok(foes().every(e=>e.hp===e.max&&e.phase==='patrol'))
})

test('다른 지역이 닫혀도 관찰과 전투는 계속되고 귀환한 학생에게 뒤늦은 보상이 가지 않는다',()=>{
 const {room,people:[p,q,r],town,access,act,tick}=lesson(3)
 const foe=()=>room.field.modules.foes.open().enemies[0]
 const strike=who=>act(who,'hit',{move:'attack',foes:[foe().id],yaw:0})
 const stand=who=>town(who,{x:foe().x,z:foe().z-1})
 const spot=room.field.modules.bugs.open().plants[0]
 town(r,spot)
 act(r,'tool',{tool:'lens'})
 assert.ok(act(r,'focus-plant',{...spot,begin:true}).ok)
 stand(p)
 stand(q)
 assert.ok(strike(p).ok)
 town(p,water)
 tick(100)
 assert.equal(foe().phase,'alert')
 access('yadang')
 assert.equal(foe().phase,'alert')
 assert.equal(p.zone,'class')
 for(let i=0;i<6;i++){
  stand(q)
  assert.ok(strike(q).ok)
  tick(400)
 }
 assert.ok(act(r,'focus-plant',{...spot,begin:false}).ok)
 assert.equal(q.field.foes.drops.star,1)
 assert.equal(p.field.foes.drops.star,0)
 assert.equal(p.journal.xp,0)
})

test('관찰을 시작한 물가가 닫힌 뒤 다른 낚시터나 재개방된 같은 곳에서 탐사를 끝낼 수 없다',()=>{
 const {room,people:[p],town,access,act,tick}=lesson()
 const observe=begin=>act(p,'discover',{name:'잉어',begin})
 town(p,water)
 assert.ok(observe(true).ok)
 const move=point=>room.position(p.id,{zone:'town',warp:p.warp,x:point.x,z:point.z,yaw:0})
 assert.ok(move(brookDeck))
 access('yadang')
 tick(1500)
 assert.equal(observe(false).ok,false)
 access()
 assert.ok(move(water))
 assert.equal(observe(false).ok,false)
 assert.deepEqual(p.field.discoveries,[])
})
