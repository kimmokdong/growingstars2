import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom,ActionError} from '../server/session.mjs'
import {create as createPlay} from '../src/field/foes.ts'
import {world} from '../server/world.mjs'
import {insidePoly} from '../src/field/shared/ground.ts'
import {along,contains,distance,heading,plan,position,strikes,travel} from '../src/field/shared/foes.ts'

const lawn=world.layout.battle.xy
const floor={...world,walkable:()=>true,clear:()=>true}
function lesson(terrain=world){
 const room=new Classroom(1000,false,terrain,{random:()=>0})
 let now=1000,number=0
 const list=()=>room.field.snapshot('open').foes.enemies
 const foe=(i=0)=>list()[i]
 function join(who='s01'){
  const p=room.pupil(who)
  room.command('student',who,{type:'join',id:'join-'+who+'-'+ ++number,epoch:room.s.epoch},now)
  room.field.move(p,'town',{x:-8,z:58.6})
  return p
 }
 const step=(dt=50)=>{now+=dt;room.tick(now)}
 const act=(p,type,data,id='hit-'+ ++number)=>room.fieldAct(p.id,{id,type,data,epoch:room.s.epoch},now)
 const hit=(p,e,move='attack',combo=0,id)=>act(p,'hit',{move,combo,foes:[e.id],yaw:heading(p.position,e)},id)
 const live=p=>room.field.modules.foes.live(p,now)
 const place=(p,q)=>{Object.assign(p.position,{x:q.x,z:q.z})}
 return {room,step,join,foe,list,act,hit,live,place,now:()=>now}
}

test('각자 순찰하고 쉬는 동안에도 잔디 안에 있고 안전로 학생은 쫓지 않는다',()=>{
 const {join,step,list,place}=lesson()
 const p=join()
 const start=list()
 let watched=false
 for(let i=0;i<900;i++){
  step()
  const all=list()
  for(const e of all){
   assert.ok(insidePoly(e,lawn)&&world.walkable(e.x,e.z,.42))
   assert.ok(all.every(q=>q.id===e.id||distance(q,e)>=1.1))
   assert.equal(e.target,undefined)
   watched||=e.phase==='watch'
  }
  if(i===300)place(p,{x:-8,z:63.49})
 }
 assert.ok(watched)
 assert.ok(list().every((e,i)=>distance(start[i],e)>.5))
})

test('구역 밖으로 나가면 예고를 거두고 갸웃한 뒤 돌아간다',()=>{
 const {join,step,foe,place}=lesson()
 const p=join()
 place(p,along(foe(),0,2))
 step()
 assert.equal(foe().phase,'alert')
 for(let i=0;i<46;i++)step()
 assert.equal(foe().phase,'signal')
 place(p,{x:-8,z:63.49})
 step()
 assert.equal(foe().target,undefined)
 assert.equal(foe().plan,undefined)
 step(550)
 assert.equal(foe().phase,'patrol')
})

test('예고의 길이와 폭, 고리의 가장자리와 막힌 방향을 그대로 판정한다',()=>{
 const open=(x,z)=>x<2.12
 const start={x:0,z:70}
 const line=plan('paper',start,Math.PI/2,1000,lawn,open)
 assert.ok(line.length>2&&line.length<2.12)
 assert.equal(line.warning,700)
 assert.equal(contains(line,line.end),true)
 assert.equal(contains(line,along(line.end,line.yaw,.01)),false)
 assert.equal(contains(line,{x:1,z:70+line.radius}),true)
 assert.equal(contains(line,{x:1,z:70+line.radius+.01}),false)
 assert.equal(travel(line,1700),0)
 assert.ok(distance(position(line,1800),start)-.76<1e-8)
 const shock=plan('clip',start,0,1000,lawn,open,true)
 assert.equal(shock.warning,950)
 assert.equal(contains(shock,{x:0,z:73.1}),true)
 assert.equal(contains(shock,{x:0,z:73.11}),false)
 assert.equal(contains(shock,{x:2.3,z:70}),false)
 const edge=plan('clip',{x:9,z:70},Math.PI/2,1000,lawn,()=>true,true)
 assert.ok(edge.rim.every(v=>insidePoly(v,lawn)))
 assert.ok(!contains(edge,{x:10.1,z:70}))
 assert.ok(strikes('pierce',start,0,{x:.55,z:73.4}))
 assert.ok(!strikes('pierce',start,0,{x:.56,z:73.4}))
})

test('학생 둘의 타격을 합산하고 마지막 요청을 다시 받아도 각자 한 번만 받는다',()=>{
 const {join,step,hit,foe,room,place,act}=lesson()
 const a=join(),b=join('s06')
 const e=foe()
 for(const p of [a,b])place(p,along(e,0,1))
 assert.equal(hit(a,e).ok,true)
 assert.equal(hit(b,e).ok,true)
 assert.equal(foe().hp,104)
 assert.equal(hit(b,e).ok,false)
 step(450)
 for(const p of [a,b])assert.ok(hit(p,e,'attack',1).ok)
 assert.equal(foe().hp,40)
 step(500)
 assert.ok(hit(a,e,'skill').ok)
 const result=hit(b,e,'skill',0,'same')
 assert.equal(result.enemies[0].hp,0)
 assert.deepEqual(hit(b,e,'skill',0,'same'),result)
 assert.equal(hit(b,e).ok,false)
 for(const p of [a,b]){
  assert.deepEqual(p.field.foes,{drops:{star:1,clip:0},wins:{paper:1,clip:0}})
  assert.deepEqual(p.bag,['battle'])
  assert.deepEqual(p.samples.battle,['battle'])
  assert.equal(p.activity,null)
  assert.equal(room.snapshot('student',p.id).me.field.foes.drops.star,1)
 }
 assert.equal(room.snapshot('tv').field.foes.enemies[0].hp,0)
 assert.equal(act(a,'down',{}).ok,false)
 assert.throws(()=>room.command('student',a.id,{id:'start-1',type:'start',data:{item:'battle',site:'battle'},epoch:room.s.epoch}),ActionError)
})

test('아무도 없을 때 체력은 유지하고 재등장 시각이 지나도 빈자리가 없으면 기다린다',()=>{
 const narrow={...floor,layout:{...floor.layout,battle:{...floor.layout.battle,xy:[[-10,69],[-6,69],[-6,73],[-10,73]]}}}
 const {join,step,foe,place,hit,room}=lesson(narrow)
 const p=join()
 const e=foe()
 place(p,along(e,0,-1))
 assert.ok(hit(p,e).ok)
 room.disconnect(p.id,1000)
 step(14500)
 assert.equal(foe().hp,127)
 join()
 place(p,along(e,0,-1))
 for(let i=0;i<6&&foe().hp;i++){
  step(850)
  place(p,along(foe(),0,-1))
  assert.ok(hit(p,foe(),i===0?'skill':'attack').ok)
 }
 assert.equal(foe().hp,0)
 step(19999)
 assert.equal(foe().hp,0)
 step(1)
 assert.equal(foe().hp,0)
 place(p,{x:-8,z:58.6})
 step()
 assert.equal(foe().hp,150)
 assert.ok(distance(foe(),p.position)>=5)
})

test('대장은 두 번째 참여자가 와도 남은 체력 비율을 지키고 다른 도구나 먼 요청을 거절한다',()=>{
 const {join,step,foe,place,hit,act}=lesson()
 const a=join(),b=join('s06'),e=foe(3)
 assert.equal(hit(a,e).ok,false)
 for(const p of [a,b])place(p,along(e,0,1))
 assert.equal(act(a,'hit',{move:'skill',yaw:0,foes:['clip','clip']}).ok,false)
 assert.equal(act(a,'hit',{move:'attack',yaw:0,foes:['없는 적']}).ok,false)
 assert.equal(hit(a,e,'attack',1).ok,false)
 assert.equal(hit(a,e).ok,true)
 assert.equal(foe(3).hp,597)
 assert.ok(hit(b,e).ok)
 assert.equal(foe(3).max,899)
 assert.equal(foe(3).hp,Math.ceil(597*1.45)-23)
 step(500)
 a.field.tool='net'
 assert.equal(hit(a,e).ok,false)
})

test('같은 학생에게는 한 적만 예고하고 첫 .5초 후 방향이 고정된다',()=>{
 const {join,step,foe,list,place}=lesson(floor)
 const p=join()
 place(p,{x:-12.5,z:71.25})
 for(let i=0;i<90;i++){
  step()
  assert.ok(list().filter(e=>e.target===p.id&&e.plan).length<=1)
  if(foe().phase==='signal')break
 }
 assert.equal(foe().phase,'signal')
 const first=foe().yaw
 p.position.z+=1
 step()
 assert.notEqual(foe().yaw,first)
 for(let i=0;i<9;i++)step()
 const fixed=foe().yaw
 p.position.z-=2
 step()
 assert.equal(foe().yaw,fixed)
})

test('회피 성공은 한 번만 보너스를 주며 다음 피해와 두 비법 대기를 바꾼다',()=>{
 const {join,step,foe,place,hit,live,now}=lesson(floor)
 const p=join()
 place(p,along(foe(),0,2))
 assert.ok(hit(p,foe(),'skill').ok)
 for(let i=0;i<90;i++){
  step()
  const e=foe()
  if(e.phase==='rush'&&distance(e,p.position)<.65){
   p.position.act={name:'dodge',at:now()}
   step()
   p.position.x+=2
   step()
   break
  }
 }
 assert.equal(live(p).contacts.filter(c=>c.evade).length,1)
 assert.ok(live(p).boost>now())
 const e=foe()
 place(p,along(e,0,1))
 assert.ok(hit(p,e).ok)
 assert.equal(live(p).hits.at(-1).damage,35)
 assert.equal(live(p).boost,0)
})

function simulate(idx){
 const {join,step,foe,hit,place,live,now}=lesson(floor)
 const p=join()
 const start=now()
 place(p,along(foe(idx),0,3))
 let last='',attack=0,turn=0,signal=0,shocks=0,twice=false
 for(let i=0;i<1700;i++){
  step()
  const e=foe(idx),h=p.position
  if(!e.hp)return {seconds:(e.at-start)/1000,shocks,twice,foe:e,step,now,p,place,live}
  if(e.phase!==last){
   if(e.phase==='rest'){attack=0;signal=0}
   if(e.phase==='signal'){signal++;twice||=signal>1}
   if(e.phase==='shock')shocks++
   last=e.phase
  }
  if(e.phase==='signal'&&now()-e.at===e.plan.warning-150){
   turn=e.yaw+Math.PI/2
   if(!insidePoly(along(h,turn,1.2),lawn))turn+=Math.PI
  }
  if(e.phase==='signal'&&now()-e.at>=e.plan.warning-150||e.phase==='rush'&&now()-e.at<100)place(p,along(h,turn,.24))
  if(e.phase==='shock'&&distance(h,e)<3.5)place(p,along(h,heading(e,h),.25))
  if(e.phase==='rest'){
   const d=distance(h,e)
   if(d>1.1)place(p,along(h,heading(h,e),Math.min(.26,d-1.1)))
   if(d<1.6&&attack<2&&now()-e.at>=attack*450+150){
    if(hit(p,e,'attack',attack).ok)attack++
   }
  }
  if(e.phase==='approach'&&distance(h,e)>3.2)place(p,along(h,heading(h,e),.2))
 }
 assert.fail('제한 시간 안에 전투가 끝나지 않았어요.')
}

test('예고를 피하고 빈틈에 베는 학생의 전투 시간과 대장 재등장',()=>{
 const paper=simulate(0),clip=simulate(3)
 console.log('구깃이',paper.seconds,'초 · 클립 대장',clip.seconds,'초')
 assert.ok(paper.seconds>=12&&paper.seconds<=30)
 assert.ok(clip.seconds>=40&&clip.seconds<=75)
 assert.ok(clip.shocks&&clip.twice)
 assert.equal(clip.p.field.foes.drops.clip,1)
 assert.equal(clip.foe.ready-clip.foe.at,60000)
 clip.step(clip.foe.ready-clip.now()-1)
 assert.equal(clip.live(clip.p).enemies[3].hp,0)
 clip.step(1)
 const again=clip.live(clip.p).enemies[3]
 assert.equal(again.hp,620)
 assert.ok(distance(again,clip.p.position)>=5)
})

test('돌진에 맞은 학생도 보상을 받고 체력이 바닥나면 안전한 자리로 한 번만 이동한다',()=>{
 const {join,step,foe,place,live,hit,act,room}=lesson(floor)
 const p=join(),friend=join('s06')
 place(p,along(foe(),0,2))
 for(let i=0;i<100&&!live(p).contacts.length;i++)step()
 assert.equal(live(p).contacts[0].damage,16)
 place(p,{x:-8,z:58.6})
 for(let i=0;i<8&&foe().hp;i++){
  place(friend,along(foe(),0,-1))
  assert.ok(hit(friend,foe()).ok)
  step(450)
 }
 assert.equal(p.field.foes.drops.star,1)
 const boss=()=>foe(3)
 place(p,along(boss(),0,1.1))
 for(let i=0;i<900;i++){
  if(boss().phase==='approach'||boss().phase==='signal')place(p,along(boss(),0,1.1))
  if(boss().phase==='breath')place(p,along(boss(),0,-1.1))
  step()
  if(live(p).contacts.length&&act(p,'down',{}).ok)break
 }
 assert.deepEqual([p.position.x,p.position.z],room.field.world.layout.battle.safe)
 assert.ok(live(p).safe>0)
 assert.equal(act(p,'down',{}).ok,false)
})

test('연필 로켓은 통로의 모든 적에게 한 번씩만 닿고 벽 뒤는 제외한다',()=>{
 const terrain={...floor,layout:{...floor.layout,battle:{...floor.layout.battle,xy:[[-9,69],[-5,69],[-5,72],[-9,72]]}}}
 const {join,foe,place,act}=lesson(terrain)
 const p=join()
 const a=foe(),b=foe(1)
 const yaw=heading(a,b)
 place(p,along(a,yaw,-.3))
 const data={move:'pierce',yaw,foes:[a.id,b.id],from:{x:p.position.x,z:p.position.z}}
 assert.ok(act(p,'hit',data).ok)
 assert.equal(foe().hp,120)
 assert.equal(foe(1).hp,120)
 assert.equal(act(p,'hit',data).ok,false)
 assert.equal(foe().hp,120)
 assert.equal(foe(1).hp,120)
})

test('첫 타 중 예약한 회피는 손을 떼도 방향을 기억하고 거절된 피해는 되돌린다',async()=>{
 const {foe}=lesson()
 const enemy=foe(),calls=[]
 let now=1000
 const hero={...along(enemy,0,-1),yaw:0,hp:100,action:'idle',live:false,phase:0,combo:0,
  play(action,duration,combo=0){Object.assign(this,{action,duration,combo,live:true,phase:0})},
  stop(){this.live=false;this.action='idle'}
 }
 const me={id:'s01',field:{tool:'weapon'}}
 const game={hero,me,s:{me,enabled:{battle:true},field:{foes:{enemies:[enemy],xy:lawn}}},
  stage:{sparks:{burst(){}},move(){},bounce(){},can:()=>true},fx:{play(){}},float(){},link:{now:()=>now}}
 const field={town:true,tool:'weapon',act:async(type,data)=>{calls.push(data);return {ok:false,enemies:[enemy]}}}
 const play=createPlay(game,field)
 const still={speed:0,x:0,z:0}
 play.intent('attack',still)
 assert.equal(hero.duration,.401)
 hero.phase=.13
 play.intent('dodge',{speed:1,x:1,z:0})
 hero.phase=.367
 play.tick(.016,still)
 assert.equal(calls.length,1)
 assert.equal(play.inspect().enemies[0].hp,127)
 await Promise.resolve()
 assert.equal(play.inspect().enemies[0].hp,150)
 hero.phase=.54
 play.tick(.05,still)
 play.tick(.016,still)
 assert.equal(hero.action,'dodge')
 assert.equal(hero.yaw,Math.PI/2)
 assert.equal(hero.duration,.358)
 assert.equal(play.inspect().dodge,.81)
 hero.stop()
 now+=850
 play.intent('attack',still)
 play.intent('attack',still)
 hero.stop()
 play.tick(.016,still)
 assert.equal(hero.duration,.448)
 assert.equal(hero.combo,1)
})

test('사이에 낀 돌은 짧은 공격을 막지 않고 적은 옆으로 돌아 나와 공격한다',()=>{
 let rock
 const terrain={...world,walkable:(x,z,r=.22)=>world.walkable(x,z,r)&&!(rock&&Math.hypot(x-rock.x,z-rock.z)<.3+r)}
 const {join,step,foe,hit,place,live}=lesson(terrain)
 const p=join()
 const e=foe()
 rock=along(e,0,.75)
 place(p,along(e,0,1.5))
 assert.equal(world.walkable(p.position.x,p.position.z,.2),true)
 assert.equal(hit(p,e).ok,true)
 assert.equal(foe().hp,127)
 let touched=false
 for(let i=0;i<240&&!touched;i++){step();touched=live(p).contacts.length>0}
 assert.ok(touched,'돌 뒤에 서 있기만 해서는 피할 수 없다')
})
