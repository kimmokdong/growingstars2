import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom,ActionError,activities} from '../server/session.mjs'
import {cards,ensembles} from '../src/avatar/options.ts'

const look={type:0,face:2,eyes:1,brows:0,nose:0,mouth:0,hair:4,skin:4,hairColor:7,eyeColor:5,top:3,bottom:2,shoes:2,bag:3,weapon:2,topColor:7,bagColor:6}
const fixture=()=>{
 const room=new Classroom(10000)
 let k=0,now=10000
 const recv=(as,who)=>(type,data={},id='test-id-'+ ++k,epoch=room.s.epoch)=>room.command(as,who,{id,epoch,type,data},now)
 const student=recv('student','s01'),friend=recv('student','s06'),teacher=recv('teacher','s01')
 const trav=(f=student)=>['hall','yard','town'].forEach(zone=>f('zone',{zone}))
 const run=(item,f=student)=>{
  const id='play-'+ ++k
  f('start',item==='battle'?{item,site:'arena1'}:{item},id)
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
for(const zone of ['gym','lab'])test(zone+' 출입은 복도를 거치고 소집 시 돌아갈 수 있다',()=>{
 const {teacher,student,snap,step}=fixture()
 student('join',{look})
 assert.throws(()=>student('zone',{zone}),ActionError)
 student('zone',{zone:'hall'})
 student('zone',{zone})
 assert.equal(snap().me.zone,zone)
 assert.throws(()=>student('zone',{zone:'yard'}),ActionError)
 assert.throws(()=>student('zone',{zone:zone==='lab'?'gym':'lab'}),ActionError)
 teacher('recall')
 student('zone',{zone:'hall'})
 assert.throws(()=>student('zone',{zone}),ActionError)
 student('zone',{zone:'class'})
 assert.equal(snap().me.zone,'class')
 step(11000)
})
test('활동별 잠금은 다른 학생의 활동에 영향을 주지 않는다',()=>{
 const {teacher,student,friend,run,snap,trav}=fixture()
 student('join',{look});friend('join',{look})
 trav();trav(friend)
 const a=run('battle'),b=run('quest',friend)
 teacher('toggle',{item:'battle',enabled:false})
 assert.equal(snap().me.activity,null)
 assert.equal(snap('student','s06').me.activity.id,b)
 assert.equal(student('finish',{run:a}).changed,false)
 assert.throws(()=>run('battle'),ActionError)
 friend('finish',{run:b})
 assert.deepEqual(snap().me.bag,[])
 assert.deepEqual(snap('student','s06').me.bag,['quest'])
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
test('다섯 활동을 반복해도 보관함과 같은 학생·종류의 공유 수는 한 개씩 남는다',()=>{
 const {room,student,friend,run,snap,trav}=fixture()
 student('join',{look});friend('join',{look})
 // 현재 채집 가능한 배추흰나비 기념품으로 전시 및 중복 공유를 확인한다.
 for(const p of [room.pupil('s01'),room.pupil('s06')]){
   p.bag.push('life')
   p.samples.life.push('butterfly-0')
 }
 for(const item of activities){
   trav()
   if(item==='life')assert.throws(()=>run('life'),ActionError)
   for(let i=0;item!=='life'&&i<2;i++){
     const id=run(item)
     assert.throws(()=>student('look',{look}),ActionError)
     assert.equal(student('finish',{run:'다른 사건'}).changed,false)
     const data={run:id,fish:'silver',length:13,point:'P1',photo:'data:image/webp;base64,QUFBQQ=='}
     if(item==='battle')Object.assign(data,{arena:'arena1',seconds:20,flawless:true,dodges:0,retries:0})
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
 assert.equal(snap('tv').shares.length,activities.length)
 assert.equal(snap('teacher').logs.filter(x=>x.kind==='share').length,activities.length)
 friend('display',{item:'life'});friend('share',{item:'life'})
 assert.equal(snap('tv').shares.length,activities.length+1)
 assert.equal(snap('tv').shares.filter(s=>s.item==='life').length,2)
})
test('전투와 물고기 도감은 같은 사건을 한 번만 집계하고 공개 상태에 포함하지 않는다',()=>{
 const {student,friend,teacher,snap,trav}=fixture()
 student('join',{look});friend('join',{look});trav()
 for(const [i,seconds] of [39.83,29.1,51].entries()){
   const run='arena-test-'+i
   student('start',{item:'battle',site:'arena2'},run)
   const done={run,arena:'arena2',seconds,dodges:2,retries:0,flawless:i===1}
   for(const bad of [{arena:'arena1'},{seconds:0},{seconds:Infinity},{dodges:-1},{flawless:1},{retries:1.5}])
     assert.throws(()=>student('finish',{...done,...bad}),ActionError)
   assert.equal(student('finish',done).changed,true)
   assert.equal(student('finish',done).changed,false)
 }
 assert.deepEqual(snap().me.battleLog.arena2,{wins:3,fastest:29.1,dodges:6,clean:true})
 for(const [i,len] of [35,44,30].entries()){
   const run='fishing-test-'+i
   student('start',{item:'fish',site:'water'},run)
   for(const fish of ['other','__proto__',''])
     assert.throws(()=>student('finish',{run,fish,length:33}),ActionError)
   for(const length of [0,-10,123,null,9.9])
     assert.throws(()=>student('finish',{run,fish:'koi',length}),ActionError)
   student('finish',{run,fish:'koi',length:len})
 }
 assert.deepEqual(snap().me.catchBook.koi,{count:3,best:44})
 assert.deepEqual(snap('student','s06').me.catchBook,{})
 assert.deepEqual(snap('student','s06').me.battleLog,{})
 for(const role of ['tv','teacher'])assert.doesNotMatch(JSON.stringify(snap(role)),/catchBook|battleLog|fastest|flawless|koi/)
 teacher('reset',{confirm:true})
 assert.deepEqual(snap().me.catchBook,{});assert.deepEqual(snap().me.battleLog,{})
})
test('소리천에서 시작한 낚시는 교사 설정에 따라 중단하고 위치는 동네 반경 안에서만 공유한다',()=>{
 const {room,student,teacher,snap,trav}=fixture()
 student('join',{look});trav()
 const cast={x:584.6,z:-133,yaw:Math.PI/2,move:false,zone:'town',warp:0,tool:'weapon'}
 assert.deepEqual(room.position('s01',cast),cast)
 assert.equal(room.position('s01',{...cast,x:901}),undefined)
 assert.equal(room.position('s01',{...cast,z:Infinity}),undefined)
 for(const [item,site] of [['battle','arena6'],['fish','P5'],['explore','P12']])
   assert.throws(()=>student('start',{item,site}),ActionError)
 student('start',{item:'fish',site:'water'},'fishing-start')
 teacher('toggle',{item:'fish',enabled:false})
 assert.equal(snap().me.activity,null)
 assert.equal(student('finish',{run:'fishing-start',fish:'silver',length:15}).changed,false)
 assert.deepEqual(snap().me.bag,[])
 assert.throws(()=>student('start',{item:'fish'}),ActionError)
})
test('열한 풍경의 촬영 장소와 결과가 같을 때만 엽서로 보관한다',()=>{
 const {student,snap,trav}=fixture()
 student('join',{look});trav()
 for(let i=1;i<=11;i++){
   const run='photo-scene-'+i,site='P'+i,photo='data:image/webp;base64,QUFBQQ=='
   student('start',{item:'explore',site},run)
   assert.throws(()=>student('finish',{run,point:i===1?'P2':'P1',photo}),ActionError)
   student('finish',{run,point:site,photo})
 }
 assert.equal(Object.keys(snap().me.photos).length,11)
 assert.deepEqual(snap().me.bag,['explore'])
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
test('계절은 교사만 바꿀 수 있고 가상 학급 초기화와 함께 봄으로 돌아간다',()=>{
 const {student,teacher,snap}=fixture()
 student('join',{look})
 assert.throws(()=>student('season',{season:'winter'}),ActionError)
 assert.throws(()=>teacher('season',{season:'other'}),ActionError)
 for(const season of ['summer','autumn','winter']){
  assert.ok(teacher('season',{season}).changed)
  assert.equal(teacher('season',{season}).changed,false)
  for(const as of ['teacher','student','tv'])assert.equal(snap(as).season,season)
 }
 teacher('reset',{confirm:true})
 assert.equal(snap('tv').season,'spring')
})
test('교실 또는 촬영을 마친 덕이도서관에서만 전시관을 연결하며 복귀 명령이 우선한다',()=>{
 const {student,teacher,trav,snap,run,step}=fixture()
 student('join',{look})
 const go=zone=>student('zone',{zone})
 go('gallery')
 assert.equal(snap().me.galleryFrom,'class')
 assert.throws(()=>go('town'),ActionError)
 assert.throws(()=>student('sit',{value:true}),ActionError)
 assert.throws(()=>student('start',{item:'life'}),ActionError)
 go('class');trav()
 assert.throws(()=>go('gallery'),ActionError)
 const id=run('explore')
 student('finish',{run:id,photo:'data:image/webp;base64,QUFBQQ==',point:'P9'})
 go('gallery')
 assert.equal(snap().me.galleryFrom,'town')
 assert.throws(()=>go('class'),ActionError)
 go('town');go('gallery')
 teacher('recall')
 assert.throws(()=>go('town'),ActionError)
 step(10001)
 assert.equal(snap().me.zone,'class')
 assert.equal(snap().me.galleryFrom,null)
 assert.throws(()=>go('gallery'),ActionError)
})
test('보유한 대표 장식만 올릴 수 있고 전시한 한 종류만 공유한다',()=>{
 const {room,student,teacher,trav,run,snap}=fixture()
 student('join',{look});trav()
 room.pupil('s01').bag.push('life')
 room.pupil('s01').samples.life.push('butterfly-0','stag-1')
 for(const fish of ['silver','sunny','silver'])student('finish',{run:run('fish'),fish,length:15})
 for(const arena of ['arena5','arena1']){
  const id='finish-'+arena
  student('start',{item:'battle',site:arena},id)
  student('finish',{run:id,arena,seconds:31,dodges:8,retries:2,flawless:false})
 }
 student('home')
 assert.deepEqual(snap().me.samples,{life:['butterfly-0','stag-1'],fish:['silver','sunny'],battle:['arena5','arena1']})
 for(const [item,field,sample,replacement,unknown]of [
  ['life','variant','stag-1','butterfly-0','stag-3'],['fish','fish','silver','sunny','loach'],['battle','arena','arena5','arena1','arena4']
 ]){
  assert.throws(()=>student('display',{item,variant:unknown}),ActionError)
  student('display',{item,variant:sample})
  assert.equal(snap().me.featured,sample)
  assert.equal(snap('tv').seats[0].detail,undefined)
  assert.equal(snap('student','s06').seats[0].detail,sample)
  student('share',{item})
  student('display',{item,variant:replacement})
  assert.equal(snap('tv').seats[0].detail,sample)
  assert.equal(snap('student','s06').seats[0].detail,replacement)
  assert.equal(student('share',{item}).changed,false)
  const shared=snap('tv').shares.find(s=>s.item===item)
  assert.deepEqual(Object.keys(shared).sort(),[field,'item','ts'].sort())
  assert.equal(String(shared[field]),sample)
  student('display',{item:null})
 }
 assert.doesNotMatch(JSON.stringify(snap('teacher')),/catchBook|battleLog|samples|featured|galleryFrom/)
 teacher('reset',{confirm:true})
 assert.deepEqual(snap().me.samples,{life:[],fish:[],battle:[]})
})
test('부하 측정용 학급만 가상 24명의 직접 등교를 허용한다',()=>{
 const normal=new Classroom(0),lab=new Classroom(0,true)
 for(const p of lab.s.pupils){
  assert.equal(normal.accepts(p.id),['s01','s06','s07','s08','s09','s10','s11','s12'].includes(p.id))
  assert.equal(lab.accepts(p.id),true)
  lab.command('student',p.id,{id:'join-'+p.id,epoch:lab.s.epoch,type:'join',data:{look}},10)
 }
 assert.equal(lab.snapshot('tv','s01').count,24)
 assert.equal(lab.s.pupils.filter(p=>p.simulation).length,0)
 assert.equal(lab.accepts('s25'),false)
 assert.equal(normal.snapshot('tv','s01').count,0)
})
test('가상 위치는 같은 구역의 유한 좌표만 수신한다',()=>{
 const {room,student,snap}=fixture()
 const loc={x:3,z:-1,zone:'class',yaw:0,move:true,warp:0,tool:'weapon'}
 assert.equal(room.position('s01',loc),undefined)
 student('join',{look})
 assert.equal(room.position('s01',{...loc,zone:'town'}),undefined)
 assert.equal(room.position('s01',{...loc,x:NaN}),undefined)
 assert.deepEqual(room.position('s01',loc),loc)
 assert.equal(snap('teacher').pupils[0].position,undefined)
 assert.equal(snap('tv').seats[0].position,undefined)
 assert.throws(()=>student('zone',{zone:'town'}),ActionError)
})

test('테마 복장으로 등교하거나 갈아입으면 내 모습과 친구 화면에 같은 옷이 보인다',()=>{
 const {student,snap}=fixture()
 for(let top=6;top<cards.top.length;top++){
  const outfit={...look,...ensembles[top],skin:1,top}
  student(top===6?'join':'look',{look:outfit})
  assert.deepEqual(snap().me.look,outfit)
  assert.deepEqual(snap('student','s06').seats[0].look,outfit)
 }
 assert.throws(()=>student('look',{look:{...look,top:cards.top.length}}),ActionError)
})
test('기존과 새 헤어 모두 내 화면과 친구 화면에서 유지되고 목록 밖 번호는 거부한다',()=>{
 const {snap,student}=fixture()
 for(const hair of cards.hair.keys()){
  student(hair===0?'join':'look',{look:{...look,hair}})
  assert.equal(snap().me.look.hair,hair)
  assert.equal(snap('student','s06').seats[0].look.hair,hair)
 }
 for(const hair of [-1,cards.hair.length])assert.throws(()=>student('look',{look:{...look,hair}}),ActionError)
})
test('확장 외형과 RGB 양 끝을 보존하고 잘못된 색상은 거부한다',()=>{
 const {snap,student}=fixture()
 const custom={...look,hair:15,face:5,eyes:5,brows:4,mouth:4,nose:3,bottom:3,shoes:3,
   hairColor:0x6755de+256,topColor:256,bottomColor:0xffffff+256,bagColor:7,shoesColor:0x12ab34+256}
 student('join',{look:custom})
 assert.deepEqual(snap().me.look,{...custom,skin:1})
 for(const n of [-1,8,255,256.5,0x1000000+256,'#ffffff']){
  assert.throws(()=>student('look',{look:{...custom,shoesColor:n}}),ActionError)
 }
})
