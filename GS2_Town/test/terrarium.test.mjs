import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom,ActionError} from '../server/session.mjs'
import {give} from '../server/field/bugs.mjs'
import {hiddenName,names,nameError,pose,visible,television,zones} from '../src/field/shared/terrarium.ts'
import {createTank} from '../src/field/terrarium/model.ts'
import {subjects,schoolFish} from '../src/field/terrarium/subjects.ts'
import {AQUARIUM} from '../src/school/layout.ts'
import {activitySpots,collision,seatsFor,TERRARIUM} from '../src/school/layout.ts'
import {classic,distance} from '../src/field/shared/bugs.ts'

const insect=(id,species='butterfly')=>({id,species,pattern:2,habit:0,mm:45,place:'꽃밭',at:100})
test('관찰용 생물은 기증이나 도감으로 계산하지 않고 수족관은 반의 공개 전시만 센다',()=>{
 const tank={list:[],feed:null,recent:null}
 const empty=subjects('terrarium',tank,[])
 assert.equal(empty.length,3)
 assert.ok(empty.every(row=>!row.bug&&!row.shared))
 const koi={item:'fish',fish:'koi',ts:124}
 const fish=subjects('aquarium',tank,[koi,koi,{item:'life',ts:22}])
 assert.equal(fish.length,4)
 for(const row of fish)assert.equal(schoolFish[row.actor],row.id)
 assert.deepEqual(fish.filter(b=>b.shared).map(b=>b.id),['koi'])
 assert.match(fish[0].meta,/공유 2건/)
 assert.equal(tank.list.length,0)
 const {room,donate}=classroom()
 donate('s01',insect('one','stag'),'도토리')
 donate('s02',insect('two','stag'),'새싹이')
 const list=subjects('terrarium',room.snapshot('student','s01').field.terrarium,[])
 assert.deepEqual(list.filter(r=>r.shared).map(r=>[r.actor,r.bug.id,r.title]),[[2,'one','도토리'],[2,'two','새싹이']])
})

test('네 배치에서 수족관 바로 앞의 길 안내 도착 지점은 다른 책상과 겹치지 않는다',()=>{
 for(const layout of ['pairs','groups','single','u']){
  const plan=seatsFor(layout),spots=activitySpots('class',plan,{seats:[]})
  for(const sit of [true,false]){
   const walk=collision('class',plan,plan.map(()=>sit))
   assert.ok(!walk(AQUARIUM.x,AQUARIUM.z,.22))
   for(const kind of ['aquarium','terrarium']){
    const p=spots.find(s=>s.kind===kind).spawn
    assert.ok(walk(p.x,p.z,.22))
    const near=spots.filter(s=>distance(s,p)<s.range).sort((a,b)=>distance(a,p)-distance(b,p))
    assert.equal(near[0].kind,kind)
   }
  }
 }
})
function classroom(){
 const room=new Classroom(1000,true)
 let n=0
 const event=(as,who,type,data={},at=1000)=>room.command(as,who,{id:'event-'+ ++n,epoch:room.s.epoch,type,data},at)
 const teacher=(type,data)=>event('teacher','s01',type,data)
 const join=who=>event('student',who,'join')
 const act=(who,type,data,at=1000,id='act-'+ ++n)=>room.fieldAct(who,{type,data,epoch:room.s.epoch,id},at)
 const position=(who,x=-4.55,z=-.45)=>{
  const p=room.pupil(who)
  room.position(who,{x,z,zone:p.zone,warp:p.warp,yaw:0})
 }
 const donate=(who,bug,name='구름이')=>{
  assert.ok(give(room.pupil(who),bug))
  const draft=act(who,'donate-preview',{id:bug.id,name})
  assert.ok(draft.ok)
  assert.ok(act(who,'donate',{id:bug.id,token:draft.token}).ok)
 }
 join('s01')
 join('s02')
 return {room,act,teacher,position,join,donate}
}

test('별명은 공백 포함 여덟 글자까지 허용하고 연락처와 욕설은 거절한다',()=>{
 for(const name of ['한별','나비 A 12','ㄱㄴ','1234','1234abcd'])assert.equal(nameError(name),'')
 for(const name of [null,5,'','  ','하늘!','\n','별⭐','123456789','12345','12 345','시 발','바보','왕 따','못생김','ㅅ ㅂ','병신','Fu CK'])assert.ok(nameError(name))
 assert.equal(new Set(names).size,40)
 assert.ok(names.every(n=>!nameError(n)))
})

test('별명 확인과 확정 사이에 소유권을 지키고 재전송해도 한 번만 기증한다',()=>{
 const {room,act,join,teacher}=classroom()
 const p=room.pupil('s01'),bug=insect('one')
 give(p,bug)
 const preview=()=>act('s01','donate-preview',{id:bug.id,auto:true})
 for(const name of ['     ','12345','시발','123456789']){
  assert.equal(act('s01','donate-preview',{id:bug.id,name}).ok,false)
  assert.deepEqual(p.field.bugs.box,[bug])
 }
 assert.equal(act('s02','donate-preview',{id:bug.id,auto:true}).ok,false)
 const {token,name}=preview()
 assert.ok(names.includes(name))
 const data={id:bug.id,token}
 assert.equal(act('s02','donate',data).ok,false)
 assert.deepEqual(p.field.bugs.box,[bug])
 teacher('recall')
 teacher('keep')
 assert.equal(act('s01','donate',data).ok,false)
 const before=preview()
 room.disconnect('s01',1500)
 join('s01')
 assert.equal(act('s01','donate',{id:bug.id,token:before.token}).ok,false)
 assert.deepEqual(p.field.bugs.box,[bug])
 const draft=preview()
 const commit={id:bug.id,token:draft.token}
 const result=act('s01','donate',commit,2000,'gift-1')
 assert.ok(result.ok)
 assert.deepEqual(act('s01','donate',commit,3000,'gift-1'),result)
 assert.equal(act('s01','donate',commit,3500).ok,false)
 assert.equal(p.field.bugs.box.length,0)
 room.disconnect('s01',4000)
 join('s01')
 const publicData=room.snapshot('student','s01').field.terrarium
 assert.deepEqual(publicData.list,[{id:'one',species:'butterfly',mm:45,pattern:2,habit:0,name:draft.name,giver:p.name,at:2000}])
 assert.deepEqual(publicData.recent,publicData.list[0])
 assert.equal(room.snapshot('student','s01').me.field.bugs.box.length,0)
})

test('24명이 같은 종을 기증해도 마지막 학생까지 자기 자리를 쓰고 6마리씩 순환한다',()=>{
 const {room,join,donate}=classroom()
 for(const [i,p] of room.s.pupils.entries()){
  if(i>1)join(p.id)
  donate(p.id,insect('butterfly-'+i))
 }
 const {list}=room.snapshot('tv').field.terrarium
 assert.equal(list.length,24)
 const shown=[0,20000,40000,60000].flatMap(t=>visible(list,t))
 assert.equal(new Set(shown.map(b=>b.id)).size,24)
 assert.equal(room.snapshot('student','s24').me.field.terrarium.slot,'butterfly-23')
})

test('기증은 한 명당 하루 한 번이고 다음 날에는 꽉 찬 곤충통에서도 내 자리만 바꾼다',()=>{
 const {room,act,donate}=classroom()
 const p=room.pupil('s01'),a=insect('old'),b=insect('new','stag')
 donate('s01',a)
 donate('s02',insect('other'))
 assert.ok(give(p,b))
 const ask=at=>act('s01','donate-preview',{id:b.id,auto:true},at)
 const midnight=15*3600*1000
 assert.match(ask(midnight-1).reason,/오늘/)
 assert.equal(p.field.bugs.box[0].id,b.id)
 for(let i=0;i<15;i++)assert.ok(give(p,insect('extra-'+i)))
 const draft=ask(midnight)
 assert.ok(draft.ok)
 const result=act('s01','donate',{id:b.id,token:draft.token},midnight+60)
 assert.ok(result.ok&&result.replaced)
 assert.equal(p.field.bugs.box.length,16)
 assert.deepEqual(p.field.bugs.box.at(-1),a)
 assert.equal(p.field.bugs.box.some(v=>v.id===b.id),false)
 const tank=room.snapshot('tv').field.terrarium
 assert.deepEqual(tank.list.map(v=>v.id),['other','new'])
 assert.equal(tank.recent.owner,undefined)
 assert.equal(room.snapshot('student',p.id).me.field.terrarium.slot,b.id)
 assert.equal(act('s01','donate-preview',{id:a.id,auto:true},midnight+100).ok,false)
})

test('이름 숨김은 공개 목록과 새 기증 안내에 동시에 적용되고 원문은 교사만 본다',()=>{
 const {room,teacher,act,donate}=classroom()
 const name='비밀별',id='bug1'
 donate('s01',insect(id),name)
 give(room.pupil('s01'),insect('private'))
 assert.equal(act('s01','terrarium-name',{id,hidden:true}).ok,false)
 teacher('terrarium-name',{id,hidden:true})
 for(const as of ['student','tv']){
  const state=room.snapshot(as,'s02')
  assert.ok(!JSON.stringify(state).includes(name))
  assert.ok(!JSON.stringify(state).includes('private'))
  assert.equal(state.field.terrarium.recent.name,hiddenName)
  assert.equal(state.field.terrarium.list[0].name,hiddenName)
  assert.equal(television(state.field.terrarium,2400).focus.name,hiddenName)
 }
 assert.equal(room.snapshot('teacher').desk.terrarium.list[0].name,name)
 assert.throws(()=>teacher('terrarium-name',{id,name:'12345'}),ActionError)
 teacher('terrarium-name',{id,name:'초롱이'})
 assert.equal(room.snapshot('tv').field.terrarium.list[0].name,hiddenName)
 teacher('terrarium-name',{id,hidden:false})
 assert.equal(room.snapshot('tv').field.terrarium.list[0].name,'초롱이')
 teacher('program',{value:'terrarium'})
 assert.equal(room.snapshot('tv').program,'terrarium')
 teacher('reset',{confirm:true})
 assert.deepEqual(room.snapshot('tv').field.terrarium,{list:[],feed:null,recent:null})
})

test('먹이는 실제 유리장 앞에서만 놓을 수 있고 서로 다른 학생도 10초를 함께 기다린다',()=>{
 const {room,act,position,donate}=classroom()
 donate('s01',insect('one'))
 const offer=(who,zone,now)=>act(who,'terrarium-feed',{zone},now)
 assert.equal(offer('s01','flowers',2000).ok,false)
 position('s01',TERRARIUM.x,TERRARIUM.z)
 assert.equal(offer('s01','flowers',2000).ok,false)
 position('s01')
 position('s02')
 assert.equal(offer('s01','__proto__',2000).ok,false)
 assert.ok(offer('s01','flowers',2000).ok)
 assert.equal(offer('s02','oak',11999).ok,false)
 assert.ok(offer('s02','oak',12000).ok)
 const feed=room.snapshot('tv').field.terrarium.feed
 assert.equal(feed.zone,'oak')
 assert.deepEqual(feed.previous,{zone:'flowers',at:2000})
 assert.deepEqual(room.snapshot('student','s01').field.terrarium.feed,feed)
})

test('따라보는 동안 1.2초가 지나야 도감에 기록하고 다른 학생의 기록과 섞이지 않는다',()=>{
 const {room,act,position,donate}=classroom()
 const bug=insect('one')
 donate('s01',bug)
 position('s02')
 const observe=t=>act('s02','terrarium-observe',{id:bug.id},t)
 const book=room.pupil('s02').field.bugs.book
 const when=Array.from({length:500},(_,i)=>2000+i*20).find(t=>pose(bug,t).mode==='rest'&&pose(bug,t+1200).mode==='rest')
 assert.ok(when)
 observe(when)
 observe(when+1200)
 assert.equal(book.butterfly,undefined)
 for(const dt of [0,400,800,1200])observe(when+dt)
 assert.deepEqual(book.butterfly.seen,['rest'])
 const start=when+3000
 act('s02','terrarium-feed',{zone:'flowers'},start)
 for(const dt of [400,800,1200])observe(start+dt)
 assert.deepEqual(book.butterfly.seen,['rest'])
 observe(start+1600)
 assert.deepEqual(book.butterfly.seen,['rest','feed'])
 assert.equal(room.pupil('s01').field.bugs.book.butterfly,undefined)
 room.disconnect('s02')
 assert.deepEqual(book.butterfly.seen,['rest','feed'])
})

test('일곱 마리 이상은 여섯 마리씩 순환하고 직접 고른 친구는 바로 표시한다',()=>{
 const list=Array.from({length:13},(_,i)=>insect(String(i)))
 const tank={list,recent:{...list[12],at:1000},feed:null}
 assert.equal(visible(list,0).length,6)
 assert.ok(visible(list,0,'12').includes(list[12]))
 assert.equal(visible(list,0,'12').length,6)
 const all=new Set([0,20000,40000].flatMap(t=>visible(list,t)))
 assert.equal(all.size,list.length)
 assert.equal(television(tank,6999).arrival.id,'12')
 assert.equal(television(tank,7000),null)
 assert.ok(television(tank,7000,true).focus)
 assert.ok(television(tank,20000).focus)
 assert.equal(television(tank,40000),null)
 assert.equal(television({list:[],recent:null},20000),null)
 const model=createTank()
 model.update(tank,0,'12')
 assert.equal(model.root.children.filter(q=>q.name==='배추흰나비').length,6)
 model.update({...tank,list:[]},0)
 assert.equal(model.root.getObjectByName('첫 친구를 기다려요').visible,true)
 model.dispose()
})

test('세 종은 먹이가 겹치는 시간에도 16ms마다 2cm 이내로 움직인다',()=>{
 for(const [species,zone] of Object.entries(zones)){
  const bug=insect('한별-123',species),feed={zone,at:2000}
  const next={zone,at:12000,previous:feed}
  assert.deepEqual(pose(bug,2399,feed),pose(bug,2399))
  if(classic.includes(species)){
   assert.equal(pose(bug,2400,feed).mode,'feed')
   assert.equal(pose(bug,4500,feed).mode,'eat')
  }else{
   assert.deepEqual(pose(bug,2400,feed),pose(bug,2400))
   assert.deepEqual(pose(bug,4500,feed),pose(bug,4500))
  }
  assert.deepEqual(pose(bug,24000,next),pose(bug,24000))
  let old=pose(bug,0)
  for(let t=16;t<=24000;t+=16){
   const q=pose(bug,t,t<2000?null:t<12000?feed:next)
   assert.ok(Math.hypot(q.x-old.x,q.y-old.y,q.z-old.z)<.02)
   old=q
  }
 }
})

test('네 배치 모두 유리장 앞에서 유리장이 먼저 선택되고 유리장 안으로 들어갈 수 없다',()=>{
 for(const layout of ['pairs','groups','single','u']){
  const plan=seatsFor(layout),spots=activitySpots('class',plan,{seats:[]})
  for(const sit of [true,false]){
   const walk=collision('class',plan,plan.map(()=>sit))
   assert.equal(walk(TERRARIUM.x,TERRARIUM.z),false)
   const p={x:-4.55,z:-.45}
   assert.ok(walk(p.x,p.z,.22))
   const inRange=spots.filter(s=>distance(s,p)<s.range)
   assert.deepEqual(inRange.map(s=>s.kind),['terrarium'])
  }
 }
})

test('종마다 움직임의 높이와 이동 거리와 쉼이 바뀌며 같은 시각은 학급 전체에 동일하다',()=>{
 for(const key of Object.keys(zones)){
  const b=insect('seed-동일',key)
  const motions=new Set(),stops=new Set()
  let old=pose(b,0)
  for(let t=30;t<180000;t+=30){
   const q=pose(b,t)
   if(old.mode!=='rest'&&q.mode==='rest')stops.add([q.x,q.y,q.z].map(x=>x.toFixed(3)).join(','))
   if(old.mode==='rest'&&q.mode!=='rest')motions.add(t)
   assert.deepEqual(q,pose(b,t))
   old=q
  }
  assert.ok(motions.size>15&&stops.size>15,key)
 }
})

test('도감 탐사는 위치와 관찰 시간을 확인하고 공유 도감에는 발견자 이름을 넣지 않는다',()=>{
 const {room,act,position}=classroom()
 const ask=(name,begin,t)=>act('s01','discover',{name,begin},t)
 assert.equal(ask('메뚜기',true,1000).ok,false)
 position('s01')
 assert.equal(ask('미모사',false,1100).ok,false)
 assert.equal(ask('고래상어',true,1200).ok,false)
 assert.equal(ask('가짜 이름',true,1300).ok,false)
 assert.equal(ask('미모사',true,1400).ok,true)
 assert.equal(ask('미모사',false,2100).ok,false)
 assert.equal(ask('미모사',false,2700).ok,true)
 assert.equal(ask('미모사',false,2900).already,true)
 position('s01',-4.56,AQUARIUM.z)
 assert.equal(ask('고래상어',true,3200).ok,true)
 assert.equal(ask('고래상어',false,4800).ok,true)
 const mine=id=>room.snapshot('student',id).me.field.terrarium
 assert.deepEqual(mine('s01').found,['미모사','고래상어'])
 assert.deepEqual(mine('s02').shared,mine('s01').found)
 assert.deepEqual(mine('s02').found,[])
 assert.deepEqual(room.snapshot('student','s01').field.terrarium.list,[])
})
