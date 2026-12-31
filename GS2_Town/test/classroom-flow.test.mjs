import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdtempSync,readFileSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Classroom,ActionError} from '../server/session.mjs'
import {StarsRoom} from '../server/stars.mjs'
import {startingLook,lookHint} from '../src/avatar/options.ts'

const noon=Date.UTC(2026,11,29,3)
const look=startingLook(1)
const decor={mat:'sky',plant:'sprout',charm:'duck'}
function fixture(){
 const room=new Classroom(noon,true)
 let now=noon,seq=0
 const send=(as,who)=>(type,data={})=>room.command(as,who,{type,data,id:'class-'+ ++seq,epoch:room.s.epoch},now)
 const teacher=send('teacher',''),a=send('student','s01'),b=send('student','s02')
 const town=student=>{for(const zone of ['hall','yard','town'])student('zone',{zone})}
 const step=ms=>room.tick(now+=ms)
 a('join',{look});b('join',{look})
 return {room,teacher,a,b,town,step}
}

test('두 번 연달아 모여도 자기 자리에서 곧바로 꾸미고 나갈 수 있다',()=>{
 const {room,teacher,a,b,town,step}=fixture()
 teacher('swap',{a:'s01',b:'s02',from:0,to:1})
 for(let n=1;n<=2;n++){
  town(a);town(b)
  teacher('recall')
  step(9999)
  assert.equal(room.s.mode,'recall')
  assert.equal(room.pupil('s01').zone,'town')
  assert.throws(()=>a('look',{look}),{message:lookHint})
  assert.throws(()=>a('decorate',{decor}),{message:lookHint})
  step(1)
  assert.equal(room.s.mode,'free')
  assert.equal(room.s.returnAt,0)
  for(const [i,id] of ['s02','s01'].entries()){
   const {me,seats}=room.snapshot('student',id)
   assert.equal(seats[i].id,id)
   assert.deepEqual([me.zone,me.position,me.activity,me.returnNo],['class',null,null,n])
  }
  const next={...look,eyes:n,top:n}
  a('look',{look:next});a('decorate',{decor:{...decor,mat:n===1?'sky':'mint'}})
  assert.deepEqual(room.pupil('s01').look,next)
  assert.equal(room.snapshot('student','s02').seats[1].decor.mat,n===1?'sky':'mint')
 }
 town(a)
 assert.ok(a('start',{item:'quest'}).changed)
 assert.throws(()=>a('join',{look}),ActionError)
 assert.throws(()=>a('look',{look}),ActionError)
 assert.throws(()=>a('typing-start',{letter:0}),ActionError)
})

test('모이기 취소는 활동을 유지하고, 다시 모이면 미완주 활동을 정리한다',()=>{
 const {room,teacher,a,b,town,step}=fixture()
 town(a);town(b)
 a('start',{item:'quest'});b('start',{item:'explore'})
 const run=room.pupil('s01').activity.id
 teacher('recall');step(8500);teacher('keep');step(2000)
 assert.equal(room.s.mode,'free')
 assert.equal(room.s.returnAt,0)
 assert.equal(room.pupil('s01').activity.id,run)
 assert.equal(room.pupil('s02').zone,'town')
 teacher('recall');step(9999)
 assert.equal(room.pupil('s01').activity.id,run)
 step(1)
 for(const p of room.s.pupils.filter(p=>p.online)){
  assert.deepEqual([p.zone,p.activity,p.bag],['class',null,[]])
 }
 assert.ok(b('typing-start',{letter:0}).changed)
 assert.equal(room.s.mode,'free')
})

test('공개 전시는 현재 별명만 보내고 명단에서 빠지면 숨긴다',()=>{
 const {room,a}=fixture()
 const rows=[{slot:'s01',nickname:'한별'},{slot:'s02',nickname:'솔빛'}]
 room.roster(rows)
 const p=room.pupil('s01')
 p.bag.push('life');p.samples.life.push('butterfly')
 a('display',{item:'life',variant:'butterfly'});a('share',{item:'life'})
 const check=by=>{
  for(const role of ['student','tv']){
   const {shares}=room.snapshot(role,'s02')
   assert.deepEqual(shares,by?[{item:'life',variant:'butterfly',ts:noon,by}]:[])
  }
 }
 check('한별')
 rows[0].nickname='한솔'
 room.roster(rows);check('한솔')
 assert.equal(room.snapshot('teacher').shares[0].owner,'s01')
 room.roster(rows.slice(1));check()
 assert.equal(room.s.shares.length,1)
})

test('예전 모드와 예약 시각은 복원하지 않고 칠판·좌석·꾸미기·전시 기록을 보존한다',()=>{
 const dir=mkdtempSync(join(tmpdir(),'gs2-classroom-'))
 const file=join(dir,'base.json'),room=new StarsRoom(file,noon)
 const board='함께 발견한 나비를 관찰해요. '.repeat(9).trim()
 room.command('teacher','',{id:'board-1',epoch:room.s.epoch,type:'board',data:{text:board}},noon)
 assert.ok(board.length>=120)
 room.pupil('s01').decor=decor
 room.s.seats.reverse()
 room.s.shares.push({owner:'s01',item:'life',variant:'butterfly',ts:noon})
 room.save()
 const saved=JSON.parse(readFileSync(file,'utf8'))
 for(const mode of ['lesson','recall','free']){
  const data={...saved.data,mode,returnAt:mode==='recall'?noon+5000:0,until:mode==='free'?noon+30000:0}
  const checksum=createHash('sha256').update(JSON.stringify(data)).digest('hex')
  const old=join(dir,mode+'.json')
  writeFileSync(old,JSON.stringify({...saved,data,checksum}))
  const restored=new StarsRoom(old,noon+1)
  assert.equal(restored.s.mode,'free')
  assert.equal(restored.s.returnAt,0)
  assert.ok(!('until' in restored.s))
  restored.tick(noon+60000)
  assert.equal(restored.s.mode,'free')
  assert.equal(restored.s.returnAt,0)
  assert.ok(!('until' in restored.snapshot('student','s01')))
  assert.equal(restored.s.board,board)
  assert.deepEqual(restored.s.seats,room.s.seats)
  assert.deepEqual(restored.s.shares,room.s.shares)
  assert.deepEqual(restored.pupil('s01').decor,decor)
 }
})
