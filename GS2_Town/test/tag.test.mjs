import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom,ActionError} from '../server/session.mjs'
import {world} from '../server/world.mjs'
import {checkArena} from '../server/field/tag.mjs'
import {TAG,seekerCount,chooseSeekers,touchReason,rescueProgress,tagWinner} from '../src/field/shared/tag.ts'

const box=(x,z,w,h)=>[[x,z],[x+w,z],[x+w,z+h],[x,z+h]]
const arena={id:'park',name:'놀이터',xy:box(0,0,30,24)}
function terrain(){
 const land={
  near:(a,b)=>land.clear(a,b),
  revision:0,layout:{arenas:[arena],areas:[],habitats:[],bins:[],litter:{off:[]},digs:[],battle:{xy:box(40,0,12,12),safe:[38,6]}},walkable:()=>true,road:()=>false,clear:()=>true,
  inYard:()=>false,nearest:p=>p,ground:{blocked:()=>false}
 }
 return land
}

function fixture(n=4,land=terrain()){
 const room=new Classroom(1000,true,land)
 const people=room.s.pupils
 let now=1000,seq=0
 const body=(type,data,id='시험요청-'+ ++seq)=>({id,epoch:room.s.epoch,type,data})
 const teacher=(type,data={},id)=>room.command('teacher','',body('tag-'+type,data,id),now).result
 const enter=p=>room.command('student',p.id,body('join',{}),now)
 const act=(p,type,data={},id)=>room.fieldAct(p.id,body('tag-'+type,data,id),now)
 const tick=ms=>room.tick(now+=ms)
 const open=()=>room.field.snapshot('open').tag
 const mine=p=>room.field.snapshot('mine',p).tag
 const move=(p,x,z,yaw=0)=>room.position(p.id,{...p.position,x,z,yaw,move:true},now)
 const place=(p,x,z)=>Object.assign(p.position,{x,z,yaw:0})
 const hit=(p=people[0],id)=>act(p,'touch',{...p.position},id)
 const help=(p=people[2],to=people[1],on=true)=>act(p,'rescue',{to:to.id,on})
 const start=()=>{
  assert.equal(teacher('start').ok,true)
  tick(TAG.countMs)
 }
 for(const p of people.slice(0,n))enter(p)
 assert.equal(teacher('open',{arena:'park',minutes:1}).ok,true)
 const join=(p,volunteer=false)=>act(p,'join',{volunteer})
 const fill=()=>{for(const p of people.slice(0,n))assert.equal(join(p).ok,true)}
 const play=()=>{
  fill()
  start()
  for(const [i,p] of people.slice(0,4).entries())place(p,10,10+i)
 }
 return {room,people,teacher,enter,act,tick,open,mine,move,place,hit,help,start,join,fill,play,now:()=>now}
}

test('인원별 술래 수와 연속 배정 회피, 지원 순서, 판정 경계',()=>{
 assert.deepEqual([4,6,7,24].map(seekerCount),[1,1,2,4])
 const players=['a','b','c','d'].map(id=>({id,volunteer:id!=='d'}))
 assert.deepEqual(chooseSeekers(players,{a:0,b:2,c:1},new Set(['a'])),['c'])
 assert.deepEqual(chooseSeekers(players,{a:0,b:2,c:1},new Set(['a','b','c'])),['d'])
 const from={x:0,z:0},to={x:0,z:1.55}
 assert.equal(touchReason(from,Math.PI/3,to,()=>true),undefined)
 assert.match(touchReason(from,Math.PI/3+.01,to,()=>true),/바라/)
 assert.match(touchReason(from,0,{x:0,z:1.56},()=>true),/가까이/)
 assert.equal(touchReason(from,0,to,()=>false),'벽이 있어요.')
 assert.equal(rescueProgress(0,500),.5)
 assert.equal(tagWinner({free:0,seekers:1,ice:3},1,true),undefined)
})

test('실제 놀이터의 연결된 시작점과 면적, 자가 교차와 차도·닫힌 구역·고립 지점 검사',()=>{
 for(const a of world.layout.arenas){
  const report=checkArena(world,a)
  assert.ok(report.ok)
  assert.equal(report.capacity,24)
  assert.ok(report.area>=18*report.capacity)
  for(const [i,[x,z]] of report.starts.entries()){
   assert.ok(world.walkable(x,z))
   assert.ok(report.starts.slice(0,i).every(([u,v])=>Math.hypot(x-u,z-v)>=2))
  }
 }
 const land=terrain()
 const check=xy=>checkArena(land,{...arena,xy}).errors.map(e=>e.text).join()
 assert.equal(check(box(.1,.2,30,24)),'')
 assert.match(check([[0,0],[8,8],[8,0],[0,8]]),/교차/)
 assert.match(check(box(0,0,8,8)),/72㎡/)
 land.layout.areas=[{open:false,xy:box(1,1,.1,.1)}]
 assert.match(check(arena.xy),/닫힌/)
 land.road=x=>x>10&&x<12
 assert.match(check(arena.xy),/차도/)
 land.road=()=>false
 land.walkable=x=>x<14||x>16
 assert.match(check(arena.xy),/떨어진 길/)
 land.walkable=(x,z)=>x<14||x>16||z===12.5
 assert.ok(checkArena(land,arena).narrow>0)
})

test('교사 미리보기 재전송, 초대 거절과 지원, 인원 제한, 늦은 참가와 관전',()=>{
 const f=fixture(5),[a,b,c,d,e]=f.people
 const report=f.teacher('check',{arena:'park'},'미리보기-1')
 assert.deepEqual(f.teacher('check',{arena:'bad'},'미리보기-1'),report)
 assert.equal(f.teacher('check',{arena:'bad'}).ok,false)
 assert.equal(f.teacher('open',{arena:'park'}).ok,false)
 assert.ok(f.mine(a).invited)
 f.act(a,'pass')
 assert.equal(f.mine(a).invited,false)
 a.activity={item:'life'}
 assert.equal(f.join(a).ok,false)
 a.activity=null
 assert.ok(f.join(a).ok)
 f.join(b)
 f.join(c)
 assert.equal(f.teacher('start').ok,false)
 f.join(d)
 f.act(b,'volunteer',{on:true})
 assert.ok(f.teacher('start').ok)
 assert.equal(f.mine(b).role,'seeker')
 assert.equal(f.open().phase,'ready')
 const {x,z}=a.position
 assert.equal(f.move(a,x+.1,z),undefined)
 assert.equal(a.position.x,x)
 assert.match(f.join(e).reason,/다음 판/)
 assert.ok(f.act(e,'watch',{on:true}).ok)
 assert.equal(f.room.field.live('student',e.id,f.now(),new Map()).tag.players[0].x,x)
 assert.ok(f.act(e,'watch',{on:false}).ok)
 assert.equal(f.room.field.live('student',e.id,f.now(),new Map()).tag,undefined)
})

test('몸풀기와 경기 중 속도, 경계, 벽, 얼음, 이전 이동 번호를 검증한다',()=>{
 const land=terrain(),f=fixture(4,land),[a,b]=f.people
 f.fill()
 f.place(a,1,1)
 f.tick(100)
 assert.ok(f.move(a,1.5,1))
 const old={...a.position}
 f.tick(100)
 assert.equal(f.move(a,2.2,1),undefined)
 assert.equal(a.warp,old.warp+1)
 assert.equal(f.room.position(a.id,old,f.now()),undefined)
 f.place(a,.1,1)
 f.tick(100)
 assert.equal(f.move(a,-.1,1),undefined)
 land.clear=()=>false
 f.tick(100)
 assert.equal(f.move(a,.2,1),undefined)
 land.clear=()=>true
 f.start()
 f.place(a,10,10)
 f.place(b,10,11)
 f.tick(100)
 assert.ok(f.move(a,10.62,10))
 f.place(a,10,10)
 assert.equal(f.hit().hit,b.id)
 f.tick(100)
 assert.equal(f.move(b,10,11.1),undefined)
 assert.equal(b.position.z,11)
 assert.equal(f.room.fieldAct(a.id,{id:'가방',type:'tool',epoch:f.room.s.epoch,data:{tool:'net'}},f.now()).ok,false)
 assert.throws(()=>f.room.command('student',a.id,{id:'그림그리기',type:'look',epoch:f.room.s.epoch},f.now()),ActionError)
})

test('터치는 벽, 거리, 각도, 대기와 재전송을 판정하고 얼음은 5초마다 부른다',()=>{
 const land=terrain(),f=fixture(4,land),[a,b,c]=f.people
 f.play()
 land.clear=()=>false
 assert.equal(f.hit().reason,'벽이 있어요.')
 land.clear=()=>true
 f.tick(699)
 assert.match(f.hit().reason,/기다/)
 f.tick(1)
 a.position.yaw=Math.PI
 assert.match(f.hit().reason,/바라/)
 f.tick(700)
 a.position.yaw=0
 f.place(b,10,11.56)
 assert.match(f.hit().reason,/가까이/)
 f.tick(700)
 f.place(b,10,11)
 assert.equal(f.hit(a,'한번').hit,b.id)
 assert.equal(f.hit(a,'한번').hit,b.id)
 assert.ok(f.act(b,'call').ok)
 assert.equal(f.act(b,'call').ok,false)
 f.place(c,10,11.4)
 f.tick(1199)
 assert.equal(f.hit().ok,false)
 f.tick(1)
 assert.equal(f.hit().hit,c.id)
 f.tick(3800)
 assert.ok(f.act(b,'call').ok)
 assert.equal(f.open().counts.ice,2)
})

test('손을 떼거나 멀어지거나 얼면 구출이 취소된다',()=>{
 const f=fixture(),[a,b,c]=f.people
 f.play()
 f.hit()
 f.help()
 f.tick(800)
 f.help(c,b,false)
 f.tick(500)
 assert.equal(f.mine(b).state,'ice')
 f.help()
 f.tick(100)
 assert.ok(f.move(c,10,12.7))
 f.tick(1000)
 assert.equal(f.mine(b).state,'ice')
 f.place(c,10,11.3)
 f.help()
 f.tick(100)
 assert.equal(f.hit().hit,c.id)
 f.tick(1000)
 assert.equal(f.open().rescues,0)
})

test('둘이 도와도 한 번만 구하고 일시 정지 중에는 구출·보호·시계가 멈춘다',()=>{
 const f=fixture(),[a,b,c,d]=f.people
 f.play()
 f.hit()
 f.place(d,10.5,11.5)
 f.help()
 f.help(d)
 f.tick(500)
 f.teacher('pause')
 const left=f.open().left
 f.tick(3000)
 const frozen=f.room.field.inspect().tag
 assert.equal(frozen.left,left)
 assert.equal(frozen.players[1].rescue.progress,.5)
 assert.equal(f.hit().ok,false)
 f.teacher('resume')
 f.tick(500)
 assert.equal(f.open().rescues,1)
 assert.equal(f.mine(b).guardUntil,f.now()+3000)
 assert.equal(f.mine(c).boostUntil,f.now()+1000)
 f.teacher('pause')
 f.tick(4000)
 f.teacher('resume')
 assert.equal(f.mine(b).guardUntil,f.now()+3000)
 assert.equal(f.mine(a).cooldownUntil,f.now()+200)
 f.tick(200)
 assert.match(f.hit().reason,/별빛/)
 f.tick(2800)
 assert.equal(f.hit().hit,b.id)
})

test('동시에 구출과 터치가 들어오면 구출과 보호가 먼저 적용된다',()=>{
 const f=fixture(),[a,b]=f.people
 f.play()
 f.hit()
 f.tick(200)
 f.help()
 // 중간 틱을 생략해도 입력을 받은 시각까지 구출을 먼저 계산한다.
 const result=f.room.fieldAct(a.id,{type:'tag-touch',data:{...a.position},id:'동시',epoch:f.room.s.epoch},f.now()+1000)
 assert.match(result.reason,/별빛/)
 assert.equal(f.mine(b).state,'free')
 assert.equal(f.open().rescues,1)
})

test('종료 직전 전원 동결과 정각 시간 종료, 결과 한 번과 화면별 표시 시간',()=>{
 const f=fixture(),[a,b,c,d]=f.people
 f.play()
 f.hit()
 f.tick(1200)
 f.place(c,10,11.1)
 f.hit()
 f.place(d,10,11.2)
 f.tick(58799)
 assert.equal(f.hit().hit,d.id)
 assert.equal(f.open().winner,'seekers')
 const rev=f.room.s.rev
 assert.equal(f.teacher('end').ok,false)
 f.tick(5999)
 assert.equal(f.room.s.rev,rev)
 assert.deepEqual(f.mine(b).score,{rescues:0,ms:59999})
 f.tick(1)
 assert.equal(f.open().phase,'none')
 assert.equal(b.zone,'class')
 assert.equal(f.room.snapshot('tv').field.tag.winner,'seekers')
 f.tick(2000)
 assert.equal(f.room.snapshot('tv').field.tag.phase,'none')
 const g=fixture()
 g.play()
 g.tick(60000)
 assert.equal(g.hit().ok,false)
 assert.equal(g.open().winner,'runners')
 assert.equal(g.open().rescues,0)
})

test('9초 재접속은 역할·위치·얼음 유지, 10초 이탈은 유예 뒤 승패 판정',()=>{
 const f=fixture(),[a,b,c,d]=f.people
 f.play()
 f.hit()
 const saved={...b.position}
 f.room.disconnect(b.id,f.now())
 f.tick(9000)
 assert.equal(f.mine(b).joined,true)
 f.enter(b)
 assert.equal(b.zone,'tag')
 assert.equal(b.position.z,saved.z)
 assert.equal(f.mine(b).state,'ice')
 f.place(c,10,11.2)
 f.hit()
 f.room.disconnect(d.id,f.now())
 f.tick(9999)
 assert.equal(f.open().phase,'play')
 f.tick(1)
 assert.equal(f.open().winner,'seekers')
 assert.equal(f.mine(d).joined,false)
 f.enter(d)
 assert.equal(d.zone,'class')
})

test('마지막 술래 이탈 뒤 재배정과 일시 정지, 4명 미만은 무효',()=>{
 for(const n of [4,5]){
  const f=fixture(n),a=f.people[0]
  f.play()
  f.room.disconnect(a.id,f.now())
  f.tick(9999)
  assert.equal(f.open().phase,'play')
  f.tick(1)
  if(n===4)assert.equal(f.open().winner,'void')
  else{
   assert.equal(f.open().phase,'paused')
   assert.equal(f.open().counts.seekers,1)
   assert.equal(f.mine(f.people[1]).role,'seeker')
   assert.ok(f.teacher('resume').ok)
  }
 }
})

test('닫힌 자리 근처로 도구와 함께 복귀하고 다음 판에는 술래를 바꾼다',()=>{
 const land=terrain(),f=fixture(4,land),[a,b]=f.people
 a.field.tool='finder'
 f.room.field.move(a,'town',{x:50,z:50,yaw:1})
 f.play()
 land.walkable=x=>x!==50
 land.nearest=()=>({x:49,z:50})
 assert.ok(f.teacher('end').ok)
 assert.equal(f.open().winner,'void')
 f.tick(6000)
 assert.equal(a.position.x,49)
 assert.equal(a.position.yaw,1)
 assert.equal(a.field.tool,'finder')
 assert.equal(f.teacher('open',{arena:'park'}).ok,true)
 f.fill()
 f.act(a,'volunteer',{on:true})
 f.start()
 assert.equal(f.mine(a).role,'runner')
 assert.equal(f.mine(b).role,'seeker')
 assert.equal(f.room.snapshot('tv').field.tag.phase,'play')
})

test('소집과 수업 시작은 즉시 내 자리로 옮겨 경기와 효과를 지운다',()=>{
 for(const type of ['recall','lesson']){
  const f=fixture(),[a,b]=f.people
  f.play()
  f.hit()
  f.help()
  f.room.command('teacher','',{id:'수업시작-1',type,epoch:f.room.s.epoch},f.now())
  assert.equal(f.open().phase,'none')
  assert.equal(f.room.snapshot('tv').field.tag.phase,'none')
  assert.equal(a.zone,'class')
  assert.equal(a.returnNo,1)
  assert.equal(b.position,null)
  assert.equal(f.mine(b).state,undefined)
  assert.equal(f.mine(a).cooldownUntil,undefined)
  assert.equal(f.room.field.inspect().tag.players.length,0)
 }
})

test('초대 취소와 지도 변경은 남은 경기 상태를 정리한다',()=>{
 const land=terrain(),f=fixture(4,land),[a]=f.people
 f.fill()
 assert.ok(f.teacher('cancel').ok)
 assert.equal(a.zone,'class')
 assert.equal(f.open().phase,'none')
 assert.ok(f.teacher('open',{arena:'park'}).ok)
 f.play()
 land.layout.areas.push({xy:box(1,1,2,2),open:false})
 land.revision++
 f.tick(50)
 assert.equal(f.open().winner,'void')
 f.tick(6000)
 assert.equal(a.zone,'class')
})

test('일시 정지 중 손을 떼면 구출을 취소하고 모두 끊겨도 유예 시간이 흐른다',()=>{
 const f=fixture(),[a,b,c]=f.people
 f.play()
 f.hit()
 f.help()
 f.tick(500)
 f.teacher('pause')
 assert.ok(f.help(c,b,false).ok)
 f.teacher('resume')
 f.tick(1000)
 assert.equal(f.open().rescues,0)
 for(const p of f.people.slice(0,4))f.room.disconnect(p.id,f.now())
 f.tick(10000)
 assert.equal(f.open().winner,'void')
 f.tick(8000)
 assert.equal(f.open().phase,'none')
 assert.equal(f.room.snapshot('tv').field.tag.phase,'none')
})

test('비참가자와 TV의 정보 범위, 200ms 중계, 학급별 경기와 이력 격리',()=>{
 const f=fixture(),g=fixture(),[a,b,c,d,e]=f.people
 f.play()
 f.hit()
 f.help()
 f.tick(100)
 const live=f.room.field.live('student',a.id,f.now(),new Map()).tag
 assert.equal(live.players[0].x,undefined)
 assert.equal(live.players[1].rescue.progress,.1)
 assert.equal(f.room.field.live('student',e.id,f.now(),new Map()).tag,undefined)
 const previous=new Map()
 const tv=f.room.field.live('tv','',f.now(),previous).tag
 assert.equal(tv.players[0].x,10)
 assert.equal(tv.players[0].name,undefined)
 assert.equal(tv.players[0].volunteer,undefined)
 assert.equal(f.room.field.live('tv','',f.now()+100,previous),undefined)
 assert.ok(f.room.field.live('tv','',f.now()+200,previous).tag)
 assert.equal(f.room.snapshot('tv').desk,undefined)
 assert.equal(g.open().phase,'invite')
 assert.equal(g.open().joined,0)
 assert.equal(g.mine(g.people[0]).role,undefined)
 assert.deepEqual(g.room.field.snapshot('desk').tag.history,{})
})

for(const size of [4,24])test(size+'명 모의 경기 60초 동안 이동·터치·구출을 반복한다',()=>{
 const f=fixture(size)
 f.fill()
 f.start()
 const people=f.people.slice(0,size)
 for(let i=0;i<1200;i++){
  f.tick(50)
  if(f.open().phase!=='play')continue
  for(const p of people){
   const {role,state}=f.mine(p)
   if(state==='ice')continue
   const target=people.find(q=>role==='seeker'?f.mine(q).state==='free'&&f.mine(q).role==='runner':f.mine(q).state==='ice')
   const {x,z}=p.position
   const yaw=target?Math.atan2(target.position.x-x,target.position.z-z):i*.08
   const d=target?Math.min(.2,Math.hypot(target.position.x-x,target.position.z-z)):.2
   f.move(p,x+Math.sin(yaw)*d,z+Math.cos(yaw)*d,yaw)
   if(role==='seeker')f.hit(p)
   else if(target)f.help(p,target)
  }
 }
 assert.equal(f.open().phase,'result')
 assert.ok(['seekers','runners'].includes(f.open().winner))
})
