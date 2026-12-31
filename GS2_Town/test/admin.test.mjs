import test from 'node:test'
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {access,Accounts,fileStore} from '../server/accounts.mjs'
import {questions,questionFor,seasonFor} from '../src/field/shared/questions.ts'
import {pupils,fixture,secret} from './online-fixture.mjs'

test('한국 시각 개방과 마감, 주말과 다음 월요일',()=>{
 const hours={enabled:true,start:'08:00',end:'17:00',weekends:false}
 const at=t=>Date.parse(t+'+09:00')
 assert.deepEqual(access(undefined),{})
 assert.deepEqual(access({...hours,enabled:false}),{})
 const friday=at('2027-01-01T17:00:00')
 assert.equal(access(hours,friday-300001).warning,false)
 assert.equal(access(hours,friday-300000).warning,true)
 assert.equal(access(hours,friday-1).closing,friday)
 for(const time of [friday,friday+86400000,friday+2*86400000,at('2027-01-04T07:59:59')]){
  assert.deepEqual(access(hours,time),{opens:at('2027-01-04T08:00:00'),rest:'지금은 쉬는 시간이에요. 월요일 오전 8:00에 다시 만나요.'})
 }
 assert.equal(access(hours,at('2027-01-04T08:00:00')).warning,false)
 assert.match(access({...hours,start:'12:30',weekends:true},friday).rest,/토요일 오후 12:30/)
 assert.match(access({...hours,start:'00:05'},friday).rest,/월요일 오전 12:05/)
})

test('한 바퀴 동안 평일 질문이 겹치지 않고 계절은 월에 맞는다',()=>{
 assert.ok(questions.length>=60)
 const cycle=[]
 for(let i=0;cycle.length<=questions.length;i++){
  const day=new Date(Date.UTC(2027,0,1+i))
  if(day.getUTCDay()%6)cycle.push(questionFor(day.toISOString().slice(0,10)))
 }
 assert.equal(cycle.pop(),cycle[0])
 assert.equal(new Set(cycle).size,questions.length)
 assert.ok(cycle.every(q=>q&&q.length<=60))
 assert.deepEqual(Array.from({length:12},(_,i)=>seasonFor('2027-'+String(i+1).padStart(2,'0')+'-01')),
  'winter winter spring spring spring summer summer summer autumn autumn autumn winter'.split(' '))
})

test('이전 계정 파일, 고정 운영 설정, 두 교사 창의 중복 확인, 날짜가 바뀐 뒤에도 질문 보존',async t=>{
 const f=await fixture();t.after(()=>f.close())
 const {teacher,code,password}=await f.enroll([pupils[0],pupils[2]])
 await f.stop()
 const store=fileStore(join(f.folder,'accounts.json')),legacy=store.read()
 delete legacy.hours
 store.write(legacy)
 assert.equal(new Accounts(store).data.hours.enabled,false)
 await f.start()
 const another=f.client(),a=f.client()
 await another.ok('/api/login',{role:'teacher',password})
 await a.ok('/api/login',{...pupils[0],code})
 const stream=await a.request('/api/stream',undefined,{},true)
 stream.resume()
 const {epoch,seats,program,timetable,weather,menu,campus:{day,question}}=await teacher.ok('/api/state')
 assert.deepEqual([program,timetable,weather,menu],['auto',[],'',''])
 assert.deepEqual(seats,pupils.map(p=>p.slot))
 const event=(c,type,data={})=>c.request('/api/event?receipt=1',{epoch,type,data,id:secret()})
 for(const type of ['season','layout','program','question','schedule','swap','field-layout','districts'])
  assert.ok((await event(teacher,type,{value:'home',from:0,to:1,day,question:'다른 질문'})).status>=400)
 await event(a,'join')
 await event(a,'diary',{question,day,text:'전시관에 갔어요.'})
 const me=async()=>(await a.ok('/api/state')).me
 const {journal,role}=await me()
 const review={ids:[journal.notes[0].id],reply:'잘했어요.'}
 const rows=[{student:'s01',previous:role}]
 const confirm={day,confirm:true,rows}
 const both=(type,data)=>Promise.all([teacher,another].map(c=>event(c,type,data)))
 assert.equal((await both('review',review)).filter(r=>r.status===200).length,1)
 assert.equal((await me()).journal.xp,journal.xp+1)
 assert.equal((await both('roles',confirm)).filter(r=>r.data.changed).length,1)
 assert.equal((await me()).journal.xp,journal.xp+4)
 const stale={day,confirm:false,rows:[{...rows[0],role:'게시판 도우미'},{student:'s03',previous:'옛 역할',role:'길 안내'}]}
 assert.ok((await event(teacher,'roles',stale)).status>=400)
 assert.equal((await me()).role,role)
 await f.time(Date.now()+4*86400000)
 const after=await a.ok('/api/state')
 assert.equal(after.me.checked,false)
 assert.notEqual(after.campus.question,question)
 assert.equal(after.me.journal.notes[0].question,question)
 assert.ok((await event(teacher,'roles',confirm)).status>=400)
 stream.destroy()
})
