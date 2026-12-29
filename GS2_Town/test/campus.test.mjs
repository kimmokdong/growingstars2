import test from 'node:test'
import assert from 'node:assert/strict'
import {Classroom} from '../server/session.mjs'
import {garden} from '../src/field/shared/garden.ts'

const evening=Date.parse('2026-12-29T23:56:00+09:00')
function setup(){
 const room=new Classroom(evening)
 let n=0
 const command=(type,data={},who='s01',as='student',id='request-'+ ++n)=>room.command(as,who,{type,data,id,epoch:room.s.epoch},room.now)
 const teacher=(type,data)=>command(type,data,'s01','teacher')
 const state=(who='s01')=>room.snapshot('student',who)
 const write=(text,who='s01',id)=>command('diary',{text,day:room.s.campus.day,question:room.s.campus.question,id},who)
 for(const who of ['s01','s06'])command('join',{},who)
 return {room,state,command,teacher,write}
}
test('같은 날 역할 재확인·임무 재전송으로 중복 성장하지 않고 한국 날짜가 바뀌면 새 임무가 열린다',()=>{
 const {room,state,command,teacher,write}=setup(),day=room.s.campus.day
 const role={student:'s01',checked:true,role:'화단 돌봄'}
 teacher('role',role)
 teacher('role',{...role,checked:false})
 teacher('role',role)
 const select=()=>command('mission',{day,mission:'create'})
 select();select()
 assert.equal(state().me.journal.xp,6)
 assert.throws(()=>command('mission',{day,mission:'care'}))
 teacher('question',{question:'오늘 무엇을 돌봤나요?',day})
 write('꽃을 돌봤어요.')
 room.tick(evening+300000)
 assert.equal(room.s.campus.day,'2026-12-30')
 assert.equal(state().me.journal.xp,8)
 assert.equal(state().me.journal.notes[0].question,'오늘 무엇을 돌봤나요?')
 assert.equal(state().me.checked,false)
 assert.equal(state().me.role,role.role)
 assert.equal(state().campus.points,2)
 assert.throws(select)
 teacher('role',role)
 assert.equal(state().me.journal.level,2)
})
test('비공개 기록과 답장, 여러 학생 일괄 확인, 수정 중 충돌 시 전체 거절 및 중복 지급 방지',()=>{
 const {room,state,write,teacher}=setup()
 write('작은 정원에 가고 싶다.')
 write('친구와 함께 놀았다.','s06')
 const old=state().me.journal.notes[0].id,other=state('s06').me.journal.notes[0].id
 const privateText='시험용 문장 <별빛>'
 write(privateText,'s01',old)
 const latest=state().me.journal.notes[0].id
 assert.throws(()=>teacher('review',{ids:[old,other]}))
 assert.equal(state('s06').me.journal.notes[0].checked,false)
 const check=()=>teacher('review',{ids:[latest,other],reply:'잘 읽었어요.'})
 check();assert.throws(check)
 assert.throws(()=>write('다시 수정','s01',latest))
 assert.equal(state().me.journal.xp,3)
 assert.equal(state('s06').me.journal.notes[0].reply,'잘 읽었어요.')
 assert.ok(!JSON.stringify(state('s06')).includes(privateText))
 assert.ok(!JSON.stringify(room.snapshot('tv')).includes('잘 읽었어요.'))
 assert.ok(!JSON.stringify(room.snapshot('tv')).includes(privateText))
 assert.ok(!JSON.stringify(room.s.logs).includes(privateText))
 assert.equal(room.s.campus.points,2)
})
test('물 주기는 실제 꽃밭에서만 가능하고 공동 성장과 개인 XP가 분리된다',()=>{
 const {room,state,command,teacher}=setup()
 const water=()=>command('tend')
 assert.throws(water)
 for(const zone of ['hall','yard','town'])command('zone',{zone})
 const p=room.pupil('s01')
 const position=(x,z)=>room.position(p.id,{x,z,yaw:0,zone:p.zone,warp:p.warp})
 position(62.8,39)
 assert.throws(water)
 position(garden.x,garden.z)
 teacher('toggle',{item:'life',enabled:false})
 assert.throws(water)
 teacher('toggle',{item:'life',enabled:true})
 water();water()
 assert.equal(state().me.journal.xp,2)
 assert.equal(state('s06').me.journal.xp,0)
 assert.equal(state('s06').campus.points,1)
 command('mission',{day:state().campus.day,mission:'care'})
 assert.equal(state().me.journal.xp,5)
 teacher('recall',{})
 assert.throws(water)
})
