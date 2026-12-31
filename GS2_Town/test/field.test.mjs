import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {Classroom,ActionError,people} from '../server/session.mjs'
import {world,createWorld} from '../server/world.mjs'
import {makeGround,insidePoly,polyClip} from '../src/field/shared/ground.ts'
import {sameZone} from '../src/field/shared/people.ts'

const temp=t=>{
 const dir=mkdtempSync(join(tmpdir(),'gs2-field-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 return join(dir,'field.json')
}
function lesson(terrain=world){
 const room=new Classroom(1000,false,terrain)
 let seq=0
 const command=(type,data={},who='s01',as='student')=>room.command(as,who,{type,data,epoch:room.s.epoch,id:'test-'+ ++seq},1000)
 const teacher=patch=>command('field-layout',{patch},'s01','teacher')
 const act=(type,data,id='field-1',who='s01')=>room.fieldAct(who,{type,data,id,epoch:room.s.epoch},1000)
 const p=room.pupil('s01')
 return {room,p,command,teacher,act}
}

test('실제 나무와 건물, 차도, 참나무와 닫힌 구역을 보행 판정에 반영한다',()=>{
 assert.equal(world.walkable(-61.506,-75.548),false)
 assert.equal(world.walkable(-62.5,-75.548),true)
 assert.equal(world.walkable(20,-13),false)
 assert.equal(world.road(-27.794,-172.358),true)
 assert.equal(world.walkable(-27.794,-172.358),false)
 assert.equal(world.walkable(59.6,16.5),false)
 assert.equal(world.walkable(57.9,12.6),false)
 assert.equal(world.walkable(160,72),false)
 assert.equal(world.walkable(33,70),true)
 assert.equal(world.inYard({x:29,z:-3}),true)
 const a={x:60.5,z:16.5},b={x:58.7,z:16.5}
 assert.equal(world.clear(a,b),false)
 const steps=world.route(a,b)
 assert.ok(steps.length>1)
 assert.ok(steps.every((p,i)=>world.clear(steps[i-1]??a,p)))
})

test('반경을 제한한 거리장은 대각선과 우회로를 계산하고 막힌 곳은 제외한다',()=>{
 const target={x:33,z:70},reach=world.reach(target,6)
 assert.equal(reach.distance(target),0)
 assert.equal(reach.distance({x:36,z:70}),3)
 assert.equal(reach.distance({x:36,z:73}),3*Math.SQRT2)
 assert.equal(reach.distance({x:40,z:70}),Infinity)
 assert.equal(world.reach({x:160,z:72},6).distance(target),Infinity)
 const around=world.reach({x:59,z:16},10)
 assert.ok(around.distance({x:61,z:17})>Math.sqrt(5))
 assert.equal(around.distance({x:59.6,z:16.5}),Infinity)
})

test('다각형의 경계와 반경을 포함하고 구역 밖은 자유롭게 걷는다',()=>{
 const ground=makeGround(world.layout),area=world.layout.areas.find(a=>a.id==='eastwood')
 assert.equal(ground.areaAt({x:152,z:70}),area)
 assert.equal(ground.areaAt({x:300,z:70}),undefined)
 assert.equal(ground.blocked(151.9,70,.2),true)
 assert.equal(ground.blocked(151.7,70,.2),false)
 const p=polyClip({x:151,z:70},area.xy)
 assert.deepEqual(p,{x:152,z:70})
 assert.ok(insidePoly(p,area.xy))
})

test('교사 편집은 변경 항목만 저장하고 잘못된 경계는 원본과 현재 상태를 보존한다',t=>{
 const file=temp(t),terrain=createWorld(file),{teacher,command}=lesson(terrain)
 assert.throws(()=>command('field-layout',{patch:{areas:[]}}),ActionError)
 teacher({areas:[{id:'eastwood',open:true}],litter:{off:['first']}})
 assert.equal(terrain.walkable(160,72),true)
 const raw=readFileSync(file,'utf8'),saved=JSON.parse(raw)
 assert.deepEqual(Object.keys(saved.edits).sort(),['areas','litter'])
 assert.deepEqual(createWorld(file).layout,terrain.layout)
 for(const xy of [
  [[1,2],[1,4]],Array(65).fill([0,0]),[[1,2],[2,2],[2,Infinity]],
  [[0,0],[901,0],[0,1]],[[0,0],[4,4],[4,0],[0,4]],[[0,0],[1,0],[0,1]]
 ])assert.throws(()=>teacher({areas:[{id:'front',xy}]}),ActionError)
 assert.throws(()=>teacher({areas:[{id:'unknown',open:true}]}),ActionError)
 assert.equal(readFileSync(file,'utf8'),raw)
 assert.equal(terrain.revision,1)
 teacher({litter:{off:[]}})
 assert.deepEqual(Object.keys(JSON.parse(readFileSync(file,'utf8')).edits),['areas'])
})

test('구역 개폐와 소품 이동은 이전에 계산한 보행 연결에도 반영된다',t=>{
 const terrain=createWorld(temp(t))
 const a={x:33,z:70},b={x:37,z:70}
 const dist=()=>terrain.reach(a,6).distance(b)
 assert.equal(dist(),4)
 terrain.update({areas:[{id:'block',name:'막힌 길',open:false,xy:[[34,67],[36,67],[36,73],[34,73]]}]})
 assert.equal(dist(),Infinity)
 terrain.update({areas:[{id:'block',open:true}]})
 assert.equal(dist(),4)
 terrain.update({bins:[{id:'gate',center:[35,70]}]})
 assert.ok(dist()>4)
 terrain.update({bins:[{id:'gate',center:[20,-13]}]})
 const [x,z]=terrain.layout.bins[0].center
 assert.ok(world.walkable(x,z,.77))
 assert.equal(dist(),4)
})

test('손상 파일과 이전 형식은 덮어쓰지 않고 알 수 없는 항목은 건너뛴다',t=>{
 const file=temp(t)
 for(const raw of ['{',JSON.stringify({schema:'old',edits:{areas:[]}}),JSON.stringify({schema:world.layout.schema,mapVersion:'old',edits:{areas:[]}})]){
  writeFileSync(file,raw)
  assert.deepEqual(createWorld(file).layout,world.layout)
  assert.equal(readFileSync(file,'utf8'),raw)
 }
 const {schema,mapVersion}=world.layout
 writeFileSync(file,JSON.stringify({schema,mapVersion,edits:{future:true,areas:[{id:'eastwood',open:true}]}}))
 const restored=createWorld(file)
 assert.equal(restored.walkable(160,72),true)
 assert.deepEqual(restored.layout.arenas,world.layout.arenas)
})

test('교사에게만 반별 구역 인원과 바뀐 배치 번호를 보낸다',t=>{
 const terrain=createWorld(temp(t)),{room,p,command,teacher}=lesson(terrain)
 const previous=new Map()
 const live=()=>room.field.live('teacher','s01',1000,previous)
 assert.deepEqual(live().areas.counts,{front:0,west:0,eastwood:0})
 command('join')
 for(const zone of ['hall','yard','town'])command('zone',{zone})
 assert.ok(room.position(p.id,{x:33,z:70,yaw:1,zone:'town',warp:0}))
 assert.deepEqual(live().areas,{revision:0,counts:{front:1,west:0,eastwood:0}})
 assert.equal(live(),undefined)
 assert.equal(room.field.live('student',p.id,1000,new Map()).areas,undefined)
 assert.equal(room.field.live('tv','s01',1000,new Map()).areas,undefined)
 assert.equal(lesson(terrain).room.field.live('teacher','s01',1000,new Map()).areas.counts.front,0)
 teacher({areas:[{id:'front',open:false}]})
 assert.equal(live().areas.counts.front,0)
 assert.match(room.snapshot('student',p.id).me.latest,/학교 앞 산책로 구역이 닫혀서.*옮겼어요/)
 teacher({areas:[{id:'front',open:true}]})
 assert.equal(live().areas.revision,2)
})

test('닫힌 구역을 떠날 때 두 반의 학생을 옮기고 옛 위치를 거절한다',t=>{
 const terrain=createWorld(temp(t)),a=lesson(terrain),b=lesson(terrain)
 const position={x:33,z:70,yaw:1,zone:'town',move:true,warp:0}
 for(const {room,p,command} of [a,b]){
  command('join')
  for(const zone of ['hall','yard','town'])command('zone',{zone})
  assert.ok(room.position(p.id,position))
 }
 a.teacher({areas:[{id:'front',open:false}]})
 b.room.tick(1050)
 for(const {room,p} of [a,b]){
  assert.equal(p.warp,1)
  assert.equal(p.position.move,false)
  assert.equal(terrain.walkable(p.position.x,p.position.z),true)
  assert.ok(Math.hypot(p.position.x-33,p.position.z-70)<11)
  assert.match(p.latest,/닫혀서/)
  assert.equal(room.position(p.id,{...position,x:33,z:81}),undefined)
  assert.equal(room.position(p.id,{...position,warp:1}),undefined)
  assert.ok(room.position(p.id,{...p.position,warp:1}))
 }
})

test('필드 요청은 학생별로 한 번만 처리하며 실패와 성공을 그대로 돌려준다',()=>{
 const {room,command,act,p}=lesson()
 assert.equal(act('tool',{tool:'net'},'before').ok,false)
 command('join')
 assert.equal(act('tool',{tool:'net'},'before').ok,false)
 assert.equal(act('tool',{tool:'net'},'one').ok,true)
 assert.equal(act('tool',{tool:'finder'},'two').ok,true)
 const rev=room.s.rev
 assert.deepEqual(act('tool',{tool:'weapon'},'one'),{ok:true,tool:'net'})
 assert.equal(room.s.rev,rev)
 assert.equal(p.field.tool,'finder')
 command('join',{},'s06')
 assert.equal(act('tool',{tool:'net'},'one','s06').ok,true)
 assert.equal(act('tool',{tool:'net'},'three','s02').ok,false)
 assert.equal(act('tool',{tool:'bad'},'four').ok,false)
 command('recall',{},'s01','teacher')
 assert.equal(act('tool',{tool:'weapon'},'five').ok,false)
 room.disconnect('s01')
 assert.equal(p.field.tool,'finder')
 assert.equal(room.fieldAct('s01',{epoch:'old',id:'one',type:'tool',data:{tool:'net'}}).ok,false)
})

test('특별 구역은 서버만 열고 위치와 동작은 유효한 시각과 도구로 제한한다',()=>{
 const {room,p,command,act}=lesson()
 command('join')
 for(const zone of ['tag','puzzle'])assert.throws(()=>command('zone',{zone}),ActionError)
 assert.ok(sameZone('town','yard'))
 assert.equal(sameZone('tag','town'),false)
 assert.equal(sameZone('puzzle','puzzle'),false)
 assert.ok(sameZone('tag','tag'))
 room.field.move(p,'tag',{x:33,z:70})
 assert.throws(()=>command('zone',{zone:'class'}),ActionError)
 act('tool',{tool:'net'})
 const loc={...p.position,act:{name:'gather',at:1000,combo:1}}
 assert.deepEqual(room.position(p.id,loc,1000),loc)
 for(const change of [
  {tool:'weapon'},{warp:0},{zone:'town'}
 ])assert.equal(room.position(p.id,{...loc,...change},1000),undefined)
 // 늦거나 잘못된 동작은 버려도 자리는 받는다.
 const {act:_,...still}=loc
 for(const act of [{name:'bad',at:1000},{name:'pick',at:3000},{name:'dig',at:-2000},{name:'pick',at:1000,combo:-1}])
  assert.deepEqual(room.position(p.id,{...loc,act},1000),still)
 room.field.move(p,'puzzle',{x:0,z:0})
 assert.equal(room.position(p.id,loc,1000),undefined)
 assert.equal(room.greet(p.id,{epoch:room.s.epoch,zone:'puzzle',kind:'wave'},1000),undefined)
 command('recall',{},'s01','teacher');room.tick(room.s.returnAt,false)
 assert.equal(p.zone,'class')
 assert.equal(p.position,null)
})

test('하위 체계는 반별로 동작하고 공개 상태, 개인 상태, 교사 상태와 실시간 변경분을 분리한다',()=>{
 const {room,command,p}=lesson(),field=room.field
 const events=[]
 let value=1
 Object.assign(field.modules.foes,{
  tick:(now,dt)=>events.push([now,dt]),leave:(p,why)=>events.push(why),
  open:()=>({count:1}),mine:p=>({secret:p.id}),desk:()=>({secret:'교사용'}),
  live:p=>({id:p.id,value}),tvLive:()=>({value}),
  act:{hit:p=>{field.ctx.changed();return {id:p.id}}}
 })
 field.modules.bugs.live=()=>({x:3})
 room.tick(1050)
 assert.equal(events.length,0)
 command('join')
 room.tick(1100)
 assert.deepEqual(events,[[1100,.05]])
 assert.equal(field.ctx.day(),'1970-01-01')
 p.field.hidden={x:32,z:15}
 for(const role of ['student','teacher','tv']){
  const snap=room.snapshot(role,p.id)
  assert.deepEqual(snap.field.foes,{count:1})
  assert.equal(snap.desk?.foes.secret,role==='teacher'?'교사용':undefined)
  assert.equal(snap.me?.field.foes.secret,role==='student'?p.id:undefined)
  assert.equal(JSON.stringify(snap).includes('hidden'),false)
  if(role==='tv')assert.doesNotMatch(JSON.stringify(snap),/secret|position|warp|tool|desk|mine/)
 }
 const student=new Map(),tv=new Map()
 assert.deepEqual(field.live('student',p.id,1100,student),{t:1100,foes:{id:p.id,value:1},bugs:{x:3}})
 assert.deepEqual(field.live('tv',p.id,1100,tv),{t:1100,foes:{value:1}})
 assert.equal(field.live('student',p.id,1200,student),undefined)
 value++
 assert.deepEqual(field.live('student',p.id,1300,student),{t:1300,foes:{id:p.id,value:2}})
 assert.deepEqual(field.live('tv',p.id,1300,tv),{t:1300,foes:{value:2}})
 command('recall',{},'s01','teacher');room.tick(room.s.returnAt,false)
 room.disconnect(p.id)
 assert.deepEqual(events.slice(-2),['recall','offline'])
 assert.deepEqual(people,['s01','s06','s07','s08','s09','s10','s11','s12'])
 assert.ok(people.every(id=>room.pupil(id).display===null))
})
