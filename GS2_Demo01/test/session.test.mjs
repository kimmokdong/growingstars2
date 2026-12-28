import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom,ActionError,activities} from '../server/session.mjs'

const look={type:0,face:2,eyes:1,brows:0,nose:0,mouth:0,hair:4,skin:4,hairColor:7,eyeColor:5,top:3,bottom:2,shoes:2,bag:3,weapon:2,topColor:7,bagColor:6}
const fixture=()=>{
 const room=new Classroom(10000)
 let k=0,now=10000
 const recv=(as,who)=>(type,data={},id='test-id-'+ ++k,epoch=room.s.epoch)=>room.command(as,who,{id,epoch,type,data},now)
 const student=recv('student','s01'),friend=recv('student','s06'),teacher=recv('teacher','s01')
 const trav=(f=student)=>['hall','yard','town'].forEach(zone=>f('zone',{zone}))
 const run=(item,f=student)=>{
  const id='play-'+ ++k
  f('start',{item},id)
  return id
 }
 const snap=(as='student',who='s01')=>room.snapshot(as,who)
 return {room,student,friend,teacher,trav,run,snap,step:(ms)=>{now+=ms;return room.tick(now)},recv}
}
test('등교 전에는 24자리만 있고, 가상 친구 네 명은 직접 등교·종료에 맞춰 활성화된다',()=>{
 const {room,student,friend,snap}=fixture()
 assert.equal(snap('tv').count,0)
 assert.equal(snap('teacher').logs.length,0)
 assert.equal(new Set(snap('teacher').seats).size,24)
 student('join',{look})
 student('join',{look})
 assert.equal(snap().count,5)
 assert.equal(snap('teacher').logs.length,1)
 assert.equal(snap('teacher').pupils.filter(p=>p.simulation&&p.sit).length,4)
 friend('join',{look})
 assert.equal(snap('tv').count,6);room.disconnect('s01')
 assert.equal(snap().count,5);room.disconnect('s06')
 assert.equal(snap().count,0)
 assert.equal(room.disconnect('s01'),false)
})
test('피부는 살구빛 1번만 허용하고 나머지 카드와 색은 독립적으로 보존한다',()=>{
 const {student,snap}=fixture()
 student('join',{look})
 assert.deepEqual(snap().me.look,{...look,skin:1})
 for(const skin of [0,2,3,4,5,234,'other',null,undefined]){
   student('look',{look:{...look,skin}})
   assert.deepEqual(snap().me.look,{...look,skin:1})
   assert.equal(snap('teacher').pupils[0].look.skin,1)
   assert.equal(snap('student','s06').seats[0].look.skin,1)
 }
 assert.throws(()=>student('look',{look:{...look,eyes:9}}),ActionError)
 assert.deepEqual(snap().me.look,{...look,skin:1})
 assert.equal(snap('tv').seats[0].look,undefined)
})
test('좌석 바꾸기의 동시 요청과 미리보기 이후의 변경을 구별한다',()=>{
 const {teacher,snap}=fixture()
 const pos={a:'s01',b:'s09',from:0,to:8}
 teacher('swap',pos)
 assert.throws(()=>teacher('swap',pos),ActionError)
 assert.equal(snap().seats[8].id,'s01')
 assert.equal(snap('tv').seats[0].id,'s09')
 teacher('undoSeats')
 assert.equal(snap().seats[0].id,'s01')
 for(const value of ['single','u','groups','pairs']){
   teacher('layout',{value})
   assert.equal(snap('tv').layout,value)
   assert.equal(snap().layout,value)
 }
 teacher('undoSeats')
 assert.equal(snap().layout,'groups')
})
test('학생·TV 화면과 교사 전용 문구를 전송 단계에서 분리한다',()=>{
 const {teacher,student,friend,snap,recv}=fixture()
 student('join',{look});friend('join',{look})
 teacher('memo',{student:'s01',text:'개인메모_113009'})
 teacher('role',{student:'s01',role:'연필정리_1741',checked:true})
 teacher('broadcast',{text:'공개 안내를 읽어요'})
 assert.ok(JSON.stringify(snap('teacher')).includes('개인메모_113009'))
 for(const s of [snap(),snap('tv'),snap('student','s06')]){
  assert.ok(!JSON.stringify(s).includes('개인메모_113009'))
  assert.equal(s.broadcast.text,'공개 안내를 읽어요')
 }
 for(const s of [snap('tv'),snap('student','s06')])assert.ok(!JSON.stringify(s).includes('연필정리_1741'))
 assert.equal(snap().me.checked,true)
 assert.throws(()=>student('broadcast',{text:'예시'}),ActionError)
 assert.throws(()=>recv('tv','s01')('reset',{confirm:true}),ActionError)
 assert.throws(()=>student('reset',{confirm:true}),ActionError)
 teacher('clear')
 assert.equal(snap().broadcast,null)
})
test('자유 활동 시각, 복귀 취소와 10초 경계, 수업 잠금과 자유 활동 재개',()=>{
 const {teacher,student,step,snap,trav}=fixture()
 student('join',{look});teacher('free',{minutes:1});trav()
 assert.equal(snap().until,70000)
 step(100);teacher('recall')
 assert.equal(snap().returnAt,20100)
 assert.equal(teacher('recall').changed,false)
 step(1020);teacher('keep')
 assert.equal(snap().mode,'free');assert.equal(snap().until,70000)
 assert.equal(step(58879),false);assert.equal(snap().mode,'free')
 assert.equal(step(1),true);assert.equal(snap().mode,'recall')
 assert.throws(()=>student('start',{item:'life'}),ActionError)
 assert.equal(step(9999),false);assert.equal(snap().me.zone,'town')
 assert.equal(step(1),true);assert.equal(snap().mode,'lesson')
 assert.equal(snap().me.returnNo,1);assert.equal(snap().me.zone,'class')
 assert.throws(()=>student('zone',{zone:'hall'}),ActionError)
 assert.throws(()=>teacher('free',{minutes:-1}),ActionError)
 assert.throws(()=>teacher('free',{minutes:121}),ActionError)
 teacher('free',{minutes:0});trav();step(3600000)
 assert.equal(snap().mode,'free')
})
test('활동별 잠금은 다른 학생의 활동에 영향을 주지 않는다',()=>{
 const {teacher,student,friend,run,snap,trav}=fixture()
 student('join',{look});friend('join',{look})
 trav();trav(friend)
 const a=run('battle'),b=run('life',friend)
 teacher('toggle',{item:'battle',enabled:false})
 assert.equal(snap().me.activity,null)
 assert.equal(snap('student','s06').me.activity.id,b)
 assert.equal(student('finish',{run:a}).changed,false)
 assert.throws(()=>run('battle'),ActionError)
 friend('finish',{run:b})
 assert.deepEqual(snap().me.bag,[])
 assert.deepEqual(snap('student','s06').me.bag,['life'])
 teacher('toggle',{item:'battle',enabled:true});run('battle')
 assert.equal(snap().me.activity.item,'battle')
})
test('정리 기한 1ms 전에 끝난 활동은 보존하고 중단한 활동은 늦게 완료될 수 없다',()=>{
 const {teacher,student,friend,run,snap,trav,step}=fixture()
 student('join',{look});friend('join',{look});trav();trav(friend)
 const a=run('quest'),b=run('battle',friend)
 teacher('recall');step(9999)
 assert.equal(student('finish',{run:a}).changed,true)
 step(1);assert.equal(friend('finish',{run:b}).changed,false)
 assert.deepEqual(snap().me.bag,['quest']);assert.deepEqual(snap('student','s06').me.bag,[])
 assert.equal(snap('teacher').logs.filter(v=>v.text.includes('완료')).length,1)
})
test('기록한 엽서와 개인 전시는 공개 전 TV에 실리지 않고 교체해도 공유본은 바뀌지 않는다',()=>{
 const {student,run,snap,trav}=fixture()
 student('join',{look});trav()
 const original='data:image/jpeg;base64,QUFBQQ==',other='data:image/jpeg;base64,QkJCQg=='
 for(const [point,photo] of [['P1',original],['P2',other]]){
   const id=run('explore')
   assert.throws(()=>student('finish',{run:id,point,photo:'file://private'}),ActionError)
   student('finish',{run:id,point,photo})
 }
 assert.deepEqual(snap().me.bag,['explore'])
 student('home');student('display',{item:'explore',point:'P1'})
 assert.equal(snap('tv').seats[0].display,null)
 assert.equal(snap('tv').shares.length,0)
 assert.ok(!JSON.stringify(snap('tv')).includes('base64'))
 student('share',{item:'explore'})
 assert.equal(snap('tv').shares[0].photo,original)
 student('display',{item:'explore',point:'P2'})
 assert.equal(student('share',{item:'explore'}).changed,false)
 assert.equal(snap('tv').shares[0].photo,original)
 assert.ok(!JSON.stringify(snap('tv')).includes(other))
 assert.equal(snap().me.exhibitPoint,'P2')
})
test('네 활동을 반복해도 보관함과 같은 학생·종류의 공유 수는 한 개씩 남는다',()=>{
 const {student,friend,run,snap,trav}=fixture()
 student('join',{look});friend('join',{look})
 for(const item of activities){
   trav()
   for(let i=0;i<2;i++){
     const id=run(item)
     assert.throws(()=>student('look',{look}),ActionError)
     assert.equal(student('finish',{run:'다른 사건'}).changed,false)
     const data={run:id,point:'P1',photo:'data:image/webp;base64,QUFBQQ=='}
     student('finish',data,'event-'+id)
     assert.equal(student('finish',data,'event-'+id).changed,false)
     assert.equal(student('finish',data).changed,false)
   }
   student('home')
   assert.throws(()=>student('share',{item}),ActionError)
   student('display',{item})
   for(let k=0;k<7;k++)student('share',{item})
   student('display',{item:null})
 }
 assert.deepEqual(snap().me.bag,activities)
 assert.equal(snap('tv').shares.length,4)
 assert.equal(snap('teacher').logs.filter(x=>x.kind==='share').length,4)
 trav(friend);const job=run('life',friend)
 friend('finish',{run:job});friend('home');friend('display',{item:'life'});friend('share',{item:'life'})
 assert.equal(snap('tv').shares.length,5)
 assert.equal(snap('tv').shares.filter(s=>s.item==='life').length,2)
})
test('다른 학급 분리와 초기화 이후 도착한 과거 사건의 처리',()=>{
 const {student,teacher,snap}=fixture(),other=fixture()
 student('join',{look})
 const epoch=snap().epoch
 teacher('broadcast',{text:'이 방에만'})
 assert.equal(other.snap().broadcast,null);assert.equal(other.snap().count,0)
 assert.throws(()=>teacher('reset',{confirm:false}),ActionError)
 teacher('reset',{confirm:true})
 assert.notEqual(snap().epoch,epoch)
 assert.throws(()=>student('join',{look},'late-join',epoch),ActionError)
 assert.equal(snap('teacher').logs.length,0)
 assert.equal(snap('tv').broadcast,null);assert.equal(snap().count,0)
})
test('겹치거나 순서가 어긋난 시간표는 일부만 저장되지 않는다',()=>{
 const {teacher,snap}=fixture()
 const old=snap().timetable,rows=structuredClone(old)
 rows[2].start=rows[1].start;rows[1].subject='미술'
 assert.throws(()=>teacher('schedule',{rows,menu:'밥',weather:'맑음'}),ActionError)
 assert.deepEqual(snap('tv').timetable,old)
 rows[2].start=old[2].start
 teacher('schedule',{rows,menu:'밥',weather:'맑음'})
 assert.equal(snap('tv').timetable[1].subject,'미술')
 assert.equal(snap('tv').menu,'밥')
})
test('가상 위치는 같은 구역의 유한 좌표만 수신한다',()=>{
 const {room,student,snap}=fixture()
 const loc={x:3,z:-1,zone:'class',yaw:0,move:true}
 assert.equal(room.position('s01',loc),undefined)
 student('join',{look})
 assert.equal(room.position('s01',{...loc,zone:'town'}),undefined)
 assert.equal(room.position('s01',{...loc,x:NaN}),undefined)
 assert.deepEqual(room.position('s01',loc),loc)
 assert.equal(snap('teacher').pupils[0].position,undefined)
 assert.equal(snap('tv').seats[0].position,undefined)
 assert.throws(()=>student('zone',{zone:'town'}),ActionError)
})
