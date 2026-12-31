import assert from 'node:assert/strict'
import test from 'node:test'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {cpSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as pause} from 'node:timers/promises'
import {StarsRoom} from '../server/stars.mjs'
import {ActionError} from '../server/session.mjs'
import {give} from '../server/field/bugs.mjs'
import {litter} from '../src/field/shared/litter.ts'
import {checkArena} from '../server/field/tag.mjs'
import {validatePoly} from '../server/field/layout.mjs'
import {world} from '../server/world.mjs'
import {lakeStops} from '../src/town/map.ts'
import {lakeSpots} from '../src/town/lakePlan.ts'
import {copyServer} from './server-files.mjs'

const noon=Date.UTC(2026,11,29,3)
test('구형 화분이 있던 반은 기록과 책상 장식을 보존하고 예전 돌봄 명령은 거절한다',t=>{
 const {file}=temp(t)
 const room=new StarsRoom(file,noon),student=room.s.pupils[0]
 const pots={bean:{step:5,path:0,album:1,round:1,day:room.s.campus.day}}
 student.journal.pots=pots
 student.journal.stamps=['cultivate','tend']
 student.journal.xp=12
 student.decor={mat:'peach',plant:'bean',charm:'bunny'}
 room.save()
 const restored=new StarsRoom(file,noon+50),p=restored.pupil(student.id)
 assert.deepEqual(p.decor,{mat:'peach',plant:'none',charm:'bunny'})
 assert.deepEqual(p.journal.pots,pots)
 assert.deepEqual(p.journal.stamps,['tend'])
 assert.equal(p.journal.xp,12)
 assert.equal(p.journal.previousDeskPlant,'bean')
 const event=(type,data={})=>restored.command('student',p.id,{id:'check-'+type,type,data,epoch:restored.s.epoch},noon+55)
 event('join')
 assert.throws(()=>event('pot-care',{crop:'tomato',step:0,round:0,day:room.s.campus.day}),ActionError)
 restored.save()
 assert.deepEqual(new StarsRoom(file,noon+100).pupil(p.id).journal.pots,pots)
})
function temp(t){
 const dir=mkdtempSync(join(tmpdir(),'gs2-stars-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 return {dir,file:join(dir,'class.json')}
}
function lesson(file){
 const room=new StarsRoom(file,noon)
 const epoch=room.s.epoch
 let seq=0
 const event=(type,data={},as='student')=>room.command(as,'s24',{id:'event-'+ ++seq,type,data,epoch},noon)
 const teacher=(type,data)=>event(type,data,'teacher')
 const act=(type,data={},ms=0,id='action-'+ ++seq)=>room.fieldAct('s24',{type,id,data,epoch},noon+ms)
 const p=room.pupil('s24')
 event('join')
 return {room,p,event,teacher,act,epoch}
}

test('예전 전시 전용 기록은 저장에 남고 현재 가방·수첩·전시를 채우거나 막지 않는다',t=>{
 const {file}=temp(t)
 const {room,p}=lesson(file)
 p.bag.push('life','fish')
 p.samples.life.push('0','1')
 p.samples.fish.push('retired')
 p.catchBook.retired={best:19,count:1}
 p.field.discoveries=['배추흰나비','송사리','물자라']
 p.field.study={plants:[],seeds:[],field:['물자라','배추흰나비']}
 p.display='life';p.featured='1'
 room.s.shares.push({owner:p.id,item:'life',kind:1,ts:noon},{owner:p.id,item:'fish',fish:'retired',ts:noon})
 room.save()
 const {room:s,p:a,event}=lesson(file)
 const mine=s.snapshot('student',a.id).me
 assert.deepEqual(mine.samples,{life:[],fish:[],battle:[]})
 assert.deepEqual(mine.catchBook,{})
 assert.deepEqual(mine.bag,[])
 assert.deepEqual(mine.shared,[])
 assert.equal(mine.display,null)
 assert.equal(mine.featured,null)
 assert.deepEqual(mine.field.terrarium.found,['배추흰나비'])
 assert.deepEqual(mine.field.terrarium.study.field,['배추흰나비'])
 assert.deepEqual(s.snapshot('student','s01').me.field.terrarium.shared,['배추흰나비'])
 for(const role of ['teacher','student','tv']){
  const state=s.snapshot(role,'s01')
  assert.deepEqual(state.shares,[])
  const person=(state.pupils??state.seats).find(row=>row.id===a.id)
  assert.equal(person.display,null)
  assert.equal(person.detail,undefined)
  if(role==='teacher')assert.deepEqual(person.bag,[])
 }
 assert.throws(()=>event('share',{item:'life'}),ActionError)
 for(const item of ['life','fish'])assert.throws(()=>event('display',{item}),ActionError)
 for(const [item,key,old] of [['life','stag','1'],['fish','koi','retired']]){
  a.samples[item].unshift(key)
  assert.throws(()=>event('display',{item,variant:old}),ActionError)
  event('display',{item})
  assert.equal(s.snapshot('student',a.id).me.featured,key)
  event('share',{item})
  assert.equal(s.snapshot('tv').seats.find(row=>row.id===a.id).detail,key)
 }
 s.save()
 const next=new StarsRoom(file,noon+100)
 assert.deepEqual(next.snapshot('student',a.id).me.shared,['life','fish'])
 assert.equal(next.snapshot('tv').shares.length,2)
 assert.deepEqual(next.pupil(a.id).samples.life,['stag','0','1'])
 assert.deepEqual(next.pupil(a.id).field.discoveries,p.field.discoveries)
 assert.deepEqual(next.pupil(a.id).field.study,p.field.study)
 assert.equal(next.s.shares.length,4)
})

test('이전 네 가지 무늬는 종별로 합치고 전시, 관찰 기록, 기증한 곤충과 곤충통은 두 번 저장해도 보존한다',t=>{
 const {file}=temp(t)
 const {room,p}=lesson(file)
 p.bag.push('life')
 p.samples.life=['butterfly-1','butterfly-0','butterfly-3','butterfly-2','ff-4119ac29-2','ff-4119ac29-0']
 p.featured='butterfly-1'
 p.display='life'
 room.s.shares.push({owner:p.id,item:'life',variant:'butterfly-3',ts:noon})
 const page={count:6,best:49,seen:['rest'],first:noon-5000}
 p.field.bugs.book.butterfly={...page,patterns:[1,0,3,2]}
 const bug={species:'butterfly',mm:42,habit:1,place:'꽃밭',at:noon}
 const kept=[{...bug,id:'one'},{...bug,id:'two',mm:46}]
 for(const [pattern,b] of kept.entries())give(p,{...b,pattern})
 room.field.modules.terrarium.load([{...bug,id:'gift',pattern:3,owner:p.id,name:'초롱이',giver:p.name}])
 const xp=p.journal.xp
 room.save()
 for(const time of [noon+100,noon+200]){
  const restored=new StarsRoom(file,time)
  const student=restored.snapshot('student',p.id),me=student.me,tv=restored.snapshot('tv')
  assert.deepEqual(me.samples.life,['butterfly','ff-4119ac29'])
  assert.equal(me.featured,'butterfly')
  assert.equal(me.journal.xp,xp)
  assert.deepEqual(me.field.bugs.book.butterfly,page)
  assert.deepEqual(me.field.bugs.box,kept)
  assert.equal(me.field.terrarium.slot,'gift')
  assert.equal(student.field.terrarium.list[0].name,'초롱이')
  assert.ok(!('pattern' in student.field.terrarium.list[0]))
  assert.equal(tv.shares[0].variant,'butterfly')
  assert.equal(tv.seats.find(row=>row.id===p.id).detail,'butterfly')
  assert.deepEqual(restored.pupil(p.id).samples.life,me.samples.life)
  restored.save()
 }
})

test('저장 학급에도 야외 식물 6종이 있고 재시작해도 기증한 자리와 당일 제한이 유지된다',t=>{
 const {file}=temp(t)
 const {room,p,act}=lesson(file)
 const plants=room.snapshot('student',p.id).field.bugs.plants
 assert.equal(new Set(plants.map(s=>s.kind)).size,6)
 const bug={species:'butterfly',habit:1,mm:42,place:'꽃밭',at:noon}
 give(p,{...bug,id:'first'});give(p,{...bug,id:'second'})
 const {token}=act('donate-preview',{id:'first',auto:true})
 assert.ok(act('donate',{id:'first',token}).ok)
 room.save()
 const back=new StarsRoom(file,noon+1000)
 const epoch=back.s.epoch
 back.command('student',p.id,{id:'join-again',type:'join',epoch},noon+1000)
 assert.equal(back.snapshot('student',p.id).me.field.terrarium.slot,'first')
 const result=back.fieldAct(p.id,{id:'again',type:'donate-preview',data:{id:'second',auto:true},epoch},noon+1100)
 assert.match(result.reason,/오늘/)
})

test('24번째 학생의 기증·전시·성장과 자리 교환은 재시작 후에도 함께 남는다',t=>{
 const {file}=temp(t)
 const {room,p,teacher,event,act,epoch}=lesson(file)
 assert.equal(room.s.pupils.filter(s=>room.accepts(s.id)&&!s.simulation).length,24)
 assert.throws(()=>teacher('reset',{confirm:true}),ActionError)
 teacher('role',{student:p.id,role:'정원 돌봄',checked:true})
 teacher('memo',{student:p.id,text:'교사 전용 메모'})
 teacher('swap',{a:'s01',b:p.id,from:0,to:23})
 event('decorate',{decor:{mat:'peach',plant:'sprout',charm:'duck'}})
 event('diary',{...room.s.campus,text:'곤충의 날개를 자세히 보았다.'})
 teacher('review',{ids:[p.journal.notes[0].id],reply:'좋은 관찰이에요.'})
 const bug={id:'butterfly-1',species:'butterfly',habit:1,mm:42}
 give(p,bug)
 p.field.bugs.book.butterfly={count:1,best:42,seen:[],first:noon}
 const draft=act('donate-preview',{id:bug.id,name:'초롱이'})
 const commit={id:bug.id,token:draft.token}
 assert.ok(act('donate',commit,20,'donate-1').ok)
 assert.ok(act('donate',commit,30,'donate-1').ok)
 assert.equal(room.save(),true)
 assert.equal(room.save(),false)
 const start=act('puzzle-start')
 assert.ok(act('puzzle-finish',{run:start.run,route:'left',seconds:12,tools:5,retries:1},12000).ok)
 teacher('broadcast',{text:'잠시 모이세요.'})
 teacher('recall')
 assert.ok(room.save())
 const back=new StarsRoom(file,noon+20000)
 const student=back.snapshot('student',p.id),tv=back.snapshot('tv')
 assert.equal(student.persistent,true)
 assert.notEqual(student.epoch,epoch)
 assert.equal(student.count,0)
 assert.equal(student.mode,'free')
 assert.equal(student.returnAt,0)
 assert.equal(student.broadcast,null)
 assert.equal(student.me.position,null)
 assert.equal(student.me.activity,null)
 assert.equal(student.me.zone,'class')
 assert.equal(student.me.checked,true)
 assert.equal(student.seats[0].id,p.id)
 assert.deepEqual(student.me.decor,p.decor)
 assert.deepEqual(student.me.journal,room.snapshot('student',p.id).me.journal)
 assert.deepEqual(student.campus,room.snapshot('tv').campus)
 assert.equal(student.me.field.bugs.box.length,0)
 assert.equal(student.me.field.bugs.book.butterfly.best,42)
 assert.deepEqual(student.me.field.puzzle.record.paths,['left'])
 assert.equal(tv.field.terrarium.list.length,1)
 assert.equal(tv.field.terrarium.list[0].name,'초롱이')
 assert.equal(back.pupil(p.id).note,p.note)
 assert.doesNotMatch(JSON.stringify(tv),/교사 전용 메모|날개를 자세히|좋은 관찰/)
 assert.throws(()=>back.command('teacher','s01',{id:'old-cmd',type:'board',epoch,data:{text:'옛 요청'}}),ActionError)
 back.tick(noon+86400000)
 assert.equal(back.pupil(p.id).checked,false)
 assert.equal(back.pupil(p.id).journal.xp,p.journal.xp)
 assert.equal(back.pupil(p.id).journal.notes[0].reply,'좋은 관찰이에요.')
})

test('분리배출과 가방, 보물, 전투 기록은 보존하고 진행 중 모험은 정리한다',t=>{
 const {file}=temp(t)
 const {room,p,act}=lesson(file)
 const move=q=>room.field.move(p,'town',q)
 const [a,b]=room.snapshot('tv').field.litter.visible
 for(const piece of [a,b]){
  move(piece)
  assert.ok(act('litter-pick',{id:piece.id}).ok)
 }
 move({x:59.3,z:13.1})
 assert.equal(act('litter-sort',{id:a.id,bin:'gate',slot:litter.find(i=>i.id===a.kind).bin}).total,1)
 move(room.field.world.layout.digs[0])
 act('tool',{tool:'finder'})
 assert.ok(act('finder-dig').ok)
 p.field.foes={drops:{star:2,clip:1},wins:{paper:2,clip:1}}
 assert.ok(act('puzzle-start').ok)
 room.save()
 const back=new StarsRoom(file,noon+100)
 const {me,field}=back.snapshot('student',p.id)
 assert.equal(field.litter.total,1)
 assert.equal(me.field.litter.bag[0].id,b.id)
 assert.ok(field.litter.visible.every(v=>v.id!==b.id))
 assert.deepEqual(me.field.foes,p.field.foes)
 assert.deepEqual(me.field.finder.found,p.field.finder.found)
 assert.equal(me.zone,'class')
 assert.equal(me.activity,null)
})

test('엽서는 중복 없이 별도로 보존하고 손상된 원본은 예비본으로 복구한다',t=>{
 const {file}=temp(t)
 const {room,event,teacher,p}=lesson(file)
 const photo='data:image/jpeg;base64,'+'a'.repeat(90000)
 for(const zone of ['hall','yard','town'])event('zone',{zone})
 event('start',{item:'explore',site:'P1'})
 event('finish',{run:p.activity.id,point:'P1',photo})
 event('home')
 event('display',{item:'explore',point:'P1'})
 event('share',{item:'explore'})
 room.save()
 teacher('board',{text:'오늘의 기록'})
 room.save()
 assert.ok(!readFileSync(file,'utf8').includes(photo))
 const pictures=readdirSync(file+'.pictures').filter(f=>!f.endsWith('.bak'))
 assert.equal(pictures.length,1)
 writeFileSync(join(file+'.pictures',pictures[0]),'손상')
 writeFileSync(file,'손상')
 const back=new StarsRoom(file,noon)
 assert.equal(back.s.board,'오늘의 기록')
 assert.equal(back.pupil(p.id).photos.P1,photo)
 assert.equal(back.snapshot('tv').shares[0].photo,photo)
 assert.equal(readFileSync(file,'utf8'),readFileSync(file+'.bak','utf8'))
 writeFileSync(file,'손상')
 writeFileSync(file+'.bak','예비본 손상')
 assert.throws(()=>new StarsRoom(file,noon),ActionError)
 assert.equal(readFileSync(file,'utf8'),'손상')
})

test('다른 포트에서 먼저 갱신한 학급을 오래된 학급이 덮어쓰지 않는다',t=>{
 const {file}=temp(t)
 const a=lesson(file),b=lesson(file)
 a.teacher('board',{text:'먼저 저장'})
 a.room.save()
 b.teacher('board',{text:'덮어쓰기'})
 assert.throws(()=>b.room.save(),/다른 창/)
 assert.equal(new StarsRoom(file,noon).s.board,'먼저 저장')
})

test('접속 종료 중 모이기가 끝나면 문고 모험의 이전 야외 위치로 돌아가지 않는다',t=>{
 const {file}=temp(t)
 const {room,p,event,teacher,act}=lesson(file)
 room.field.move(p,'town',{x:59.3,z:13.1})
 assert.ok(act('puzzle-start').ok)
 room.disconnect(p.id,noon)
 teacher('recall');room.tick(room.s.returnAt,false)
 event('join')
 assert.equal(p.zone,'class')
 assert.equal(p.position,null)
 assert.ok(act('puzzle-start').ok)
 teacher('recall')
 assert.equal(room.field.modules.puzzle.reopen(p),true)
 teacher('keep')
 assert.equal(p.activity,null)
 assert.equal(p.zone,'class')
 assert.ok(act('puzzle-start').ok)
})

test('운정 지도에서 호수공원과 분수까지 걷고 교사 배치는 실제 경계를 따른다',t=>{
 const {file}=temp(t)
 const {room,teacher}=lesson(file)
 const w=room.field.world
 assert.equal(w.preview,undefined)
 assert.ok(w.boundary.length>10)
 const lake={x:211.395,z:-1607.649}
 assert.ok(!world.walkable(lake.x,lake.z))
 for(const [x,z] of [[lake.x,lake.z],[370,-1186.49],[629,-567.6],[111.2,-187.7],[60.7,27]]){
  assert.ok(w.walkable(x,z),x+', '+z)
 }
 for(const spot of lakeSpots){
  const stop=lakeStops.find(s=>s.id===spot.stop)
  for(const [from,to] of [[spot,stop],[stop,spot]]){
   const path=w.route(from,to)
   assert.ok(path.length&&path.every((p,i)=>w.clear(path[i-1]??from,p)),spot.name)
  }
 }
 for(const arena of w.layout.arenas)assert.equal(checkArena(w,arena).capacity,24)
 for(const d of w.layout.digs)assert.ok(w.walkable(d.x,d.z,.55),d.id)
 assert.ok(w.onRoad(67,-9)&&w.trafficStep(67,-9))
 assert.ok(world.walkable(-730,285)&&!w.walkable(-730,285))
 assert.throws(()=>teacher('field-layout',{patch:{digs:[{id:'outside',x:-730,z:285}]}}),ActionError)
 assert.throws(()=>validatePoly([[-850,55],[-640,300],[-640,55]],w.boundary),/벗어나요/)
 const box={id:'lake',name:'호수공원',xy:[[207,-1612],[216,-1612],[216,-1603],[207,-1603]],open:false}
 const lakePath=()=>w.reach(lake,4).distance(lake)
 assert.equal(lakePath(),0)
 teacher('field-layout',{patch:{areas:[box]}})
 assert.ok(!w.walkable(lake.x,lake.z))
 assert.equal(lakePath(),Infinity)
 assert.ok(!new StarsRoom(file,noon).field.world.walkable(lake.x,lake.z))
 teacher('field-layout',{patch:{areas:[{id:box.id,open:true}]}})
 assert.equal(lakePath(),0)
})

test('호수공원 도장은 그 자리에서만 찍고 여섯 곳을 모아도 하루 한 번만 경험치를 준다',t=>{
 const {file}=temp(t)
 const {room,p,event,teacher}=lesson(file)
 const visit=site=>event('lake-visit',{site})
 event('mission',{mission:'explore',day:room.s.campus.day})
 assert.throws(()=>visit('LakeRose'),ActionError)
 for(const zone of ['hall','yard','town'])event('zone',{zone})
 const pos=({x,z})=>room.position(p.id,{x,z,warp:p.warp,yaw:0,zone:p.zone},noon)
 assert.ok(pos(lakeStops[0]))
 assert.throws(()=>visit('LakeRose'),ActionError)
 assert.ok(pos(lakeSpots[0]))
 teacher('toggle',{item:'explore',enabled:false})
 assert.throws(()=>visit(lakeSpots[0].id),ActionError)
 teacher('toggle',{item:'explore',enabled:true})
 for(const spot of lakeSpots){
  assert.ok(pos(spot),spot.name)
  visit(spot.id);visit(spot.id)
 }
 assert.equal(p.journal.xp,5)
 assert.equal(room.s.campus.points,1)
 assert.deepEqual(room.snapshot('student','s01').me.journal.walks,[])
 room.save()
 const next=new StarsRoom(file,noon+86400000).snapshot('student',p.id)
 assert.deepEqual(next.me.journal.walks,lakeSpots.map(s=>s.id))
 assert.deepEqual(next.me.journal.stamps,[])
})

test('현장 그림엽서가 한 번만 저장되고 교실 기념품과 첨부한 한 장만 전달된다',t=>{
 const {file}=temp(t)
 const {room,p,event,teacher}=lesson(file)
 const collect=card=>event('lake-card',{card,day:'2000-01-01',light:'snow',season:'summer'})
 const desk=charm=>event('decorate',{decor:{mat:'sky',plant:'sprout',charm}})
 assert.throws(()=>desk('whale'),ActionError)
 assert.throws(()=>collect('LakeRose-0'),ActionError)
 for(const zone of ['hall','yard','town'])event('zone',{zone})
 for(const [i,spot] of lakeSpots.entries()){
  assert.ok(room.position(p.id,{x:spot.x,z:spot.z,warp:p.warp,yaw:0,zone:p.zone},noon))
  const id=spot.id+'-0'
  assert.throws(()=>collect(id),ActionError)
  event('lake-visit',{site:spot.id})
  teacher('toggle',{item:'explore',enabled:false})
  assert.throws(()=>collect(id),ActionError)
  teacher('toggle',{item:'explore',enabled:true})
  assert.throws(()=>collect(spot.id+'-5'),ActionError)
  assert.throws(()=>collect(lakeSpots[(i+1)%6].id+'-0'),ActionError)
  for(let j=0;j<3;j++){
   assert.equal(collect(spot.id+'-'+j).changed,true)
   assert.equal(collect(spot.id+'-'+j).changed,false)
  }
  const card=p.journal.cards[0]
  assert.equal(card.light,'day')
  assert.equal(card.season,room.s.season)
  assert.equal(card.day,room.s.campus.day)
 }
 assert.equal(p.journal.xp,2)
 assert.equal(p.journal.cards.length,18)
 assert.deepEqual(room.snapshot('student','s01').me.journal.cards,[])
 assert.equal(room.snapshot('teacher').reviews.length,0)
 for(const zone of ['yard','hall','class'])event('zone',{zone})
 for(const key of ['whale','mill','mail'])desk(key)
 const write=(card,id)=>event('diary',{...room.s.campus,id,text:'방패연이 하늘 끝까지 날아갔다.',card})
 assert.throws(()=>write('LakeRose-9'),ActionError)
 write('LakeMill-1')
 assert.equal(room.snapshot('teacher').reviews[0].art.id,'LakeMill-1')
 const before=p.journal.notes[0].id
 write(null,before)
 assert.equal(room.snapshot('teacher').reviews[0].art,undefined)
 assert.throws(()=>teacher('review',{ids:[before]}),ActionError)
 write('LakeMill-1',p.journal.notes[0].id)
 teacher('review',{ids:[p.journal.notes[0].id]})
 assert.throws(()=>write(null,p.journal.notes[0].id),ActionError)
 for(const view of [room.snapshot('teacher'),room.snapshot('tv'),room.snapshot('student','s01')]){
  assert.ok(!JSON.stringify(view).includes('LakeRose-1'))
 }
 room.save()
 const restored=new StarsRoom(file,noon+86400000).snapshot('student',p.id)
 assert.deepEqual(restored.me.journal.cards,p.journal.cards)
 assert.equal(restored.me.decor.charm,'mail')
 assert.equal(restored.me.journal.notes[0].card,'LakeMill-1')
})

test('학생 24명의 위치와 들고 있는 도구만 바뀌면 학급 파일을 다시 쓰지 않는다',t=>{
 const {file}=temp(t)
 const room=new StarsRoom(file,noon)
 for(const p of room.s.pupils){
  room.command('student',p.id,{id:'join-24',type:'join',epoch:room.s.epoch},noon)
  room.field.move(p,'town',{x:57,z:4})
 }
 room.tick(noon+100)
 room.save()
 writeFileSync(file+'.lock',String(process.pid))
 for(let i=0;i<50;i++){
  for(const p of room.s.pupils){
   assert.ok(room.position(p.id,{warp:p.warp,x:57+i*.01,z:4,yaw:0,zone:'town',move:true},noon+100+i*100))
   if(!i)room.fieldAct(p.id,{id:'net-24',type:'tool',epoch:room.s.epoch,data:{tool:'net'}},noon+100)
  }
  assert.equal(room.save(),false)
 }
})

test('저장 후에만 HTTP 성공을 알리고 stars의 지도와 시연반의 초기화를 분리한다',{timeout:45000},async t=>{
 const {dir,file}=temp(t)
 await copyServer(dir)
 cpSync('public/map',join(dir,'dist/map'),{recursive:true})
 writeFileSync(join(dir,'dist/index.html'),'')
 let child
 const stop=async()=>{
  if(!child||child.exitCode!==null||child.signalCode!==null)return
  const done=once(child,'exit')
  child.kill()
  await done
 }
 try{
  const boot=async()=>{
   child=spawn(process.execPath,['server/main.mjs'],{cwd:dir,windowsHide:true,stdio:['ignore','pipe','pipe'],
    env:{...process.env,GS2_PORT:'0',GS2_STARS_FILE:file,GS2_FIELD_FILE:join(dir,'demo.json')}})
   let log=''
   child.stdout.on('data',b=>log+=b)
   child.stderr.on('data',b=>log+=b)
   for(let n=0;n<300&&!log.includes('http://127.0.0.1:')&&child.exitCode===null;n++)await pause(50)
   const url=log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
   assert.ok(url,log)
   return url
  }
  let url=await boot(),seq=0
  const get=async(room='stars',path='state')=>(await fetch(url+'/api/'+path+'?as=teacher&room='+room)).json()
  const send=(epoch,type,data,room='stars')=>fetch(url+'/api/event?as=teacher&room='+room,{method:'POST',
   headers:{'content-type':'application/json'},body:JSON.stringify({id:'event-'+ ++seq,epoch,type,data})})
  const {epoch}=await get()
  const student='?as=student&who=s24&room=stars&pane=stars-24'
  const stream=await fetch(url+'/api/stream'+student,{signal:AbortSignal.timeout(5000)})
  const reader=stream.body.getReader()
  let events=''
  while(!events.includes('event: traffic')){
   const {value,done}=await reader.read()
   assert.equal(done,false)
   events+=new TextDecoder().decode(value)
  }
  assert.match(events,/event: state/)
  for(const zone of [null,'hall','yard','town']){
   const res=await fetch(url+'/api/event'+student,{method:'POST',headers:{'content-type':'application/json'},
    body:JSON.stringify({id:'stars-s24-'+ ++seq,epoch,type:zone?'zone':'join',data:{zone}})})
   assert.ok((await res.json()).changed)
  }
  const at={x:211.395,z:-1607.649}
  const move=await fetch(url+'/api/position'+student,{method:'POST',headers:{'content-type':'application/json'},
   body:JSON.stringify({...at,epoch,yaw:0,zone:'town',warp:0})})
  assert.equal(move.status,204)
  const current=await (await fetch(url+'/api/state'+student)).json()
  assert.equal(current.me.position.x,at.x)
  assert.equal(current.me.position.z,at.z)
  await reader.cancel()
  assert.ok((await send(epoch,'board',{text:'학급 칠판'})).ok)
  assert.equal(JSON.parse(readFileSync(file,'utf8')).data.board,'학급 칠판')
  assert.equal((await send(epoch,'reset',{confirm:true})).status,409)
  const demo=await get('demo')
  assert.ok((await send(demo.epoch,'reset',{confirm:true},'demo')).ok)
  assert.ok((await send(epoch,'field-layout',{patch:{areas:[{id:'eastwood',open:true}]}})).ok)
  const east=async room=>(await get(room,'field/layout')).layout.areas.find(a=>a.id==='eastwood').open
  assert.equal(await east('stars'),true)
  assert.equal(await east('demo'),false)
  await stop()
  url=await boot()
  const fresh=await get()
  assert.notEqual(fresh.epoch,epoch)
  assert.equal(fresh.count,0)
  assert.equal(fresh.board,'학급 칠판')
  assert.equal(await east('stars'),true)
  writeFileSync(file+'.lock',String(process.pid))
  assert.equal((await send(fresh.epoch,'board',{text:'저장 실패'})).status,409)
  assert.equal(JSON.parse(readFileSync(file,'utf8')).data.board,'학급 칠판')
  assert.ok((await get('demo')).epoch)
 }finally{await stop()}
})

test('생물 탐사 기록은 이전 세대 파일과 호환되고 서버 재시작 후에도 남는다',t=>{
 const {file}=temp(t)
 const {room,p,act}=lesson(file)
 const read=r=>r.snapshot('student','s24').me.field.terrarium.found
 assert.deepEqual(read(room),[])
 room.position(p.id,{x:-4.55,z:-.45,zone:'class',warp:p.warp,yaw:0})
 assert.ok(act('discover',{begin:true,name:'토끼풀'},100).ok)
 assert.ok(act('discover',{begin:false,name:'토끼풀'},1600).ok)
 room.save()
 assert.deepEqual(read(lesson(file).room),['토끼풀'])
})
