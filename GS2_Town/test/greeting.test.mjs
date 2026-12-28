import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Classroom} from '../server/session.mjs'
import {defaultLook} from '../src/avatar/options.ts'

function state(){
 const r=new Classroom(5000)
 let i=0
 const cmd=(type,data={},as='student')=>r.command(as,'s01',{id:'gesture-'+ ++i,epoch:r.s.epoch,type,data},5001+i)
 cmd('join',{look:defaultLook()})
 return {r,cmd,id:r.s.epoch}
}
test('인사는 가상 학급의 정해진 세 문구만 허용하고 점수·공개·교사 기록에 남지 않는다',()=>{
 const {r,id}=state()
 const before=JSON.stringify(r.s)
 const tell=(kind,now=8400,zone='class')=>r.greet('s01',{epoch:id,kind,zone,text:'다른 내용'},now)
 for(const kind of [null,89,['wave'],'wave!','__proto__','임의 문장',{},''])assert.equal(tell(kind),undefined)
 assert.equal(tell('wave',8400,'town'),undefined)
 assert.deepEqual(tell('wave'),{id:'s01',zone:'class',kind:'wave',ts:8400,epoch:id})
 assert.equal(tell('thanks',10999),undefined)
 assert.equal(tell('thanks',11000).kind,'thanks')
 assert.equal(tell('cheer',13600).kind,'cheer')
 assert.equal(JSON.stringify(r.s),before)
 assert.ok(!JSON.stringify(r.snapshot('tv','s01')).includes('다른 내용'))
})
test('복귀·수업·활동 중 인사 차단 및 초기화 전후의 방 구분',()=>{
 const {r,cmd,id}=state()
 const tell=(epoch=id)=>r.greet('s01',{epoch,kind:'wave',zone:r.pupil('s01').zone},21000)
 cmd('recall',{},'teacher')
 assert.equal(tell(),undefined)
 r.tick(18000);assert.equal(r.s.mode,'lesson')
 assert.equal(tell(),undefined)
 cmd('reset',{confirm:true},'teacher')
 assert.equal(tell(),undefined)
 cmd('join',{look:defaultLook()})
 assert.equal(tell(),undefined)
 assert.ok(tell(r.s.epoch))
 for(const zone of ['hall','yard','town'])cmd('zone',{zone})
 cmd('start',{item:'quest'})
 assert.equal(r.greet('s01',{epoch:r.s.epoch,kind:'wave',zone:'town'},29000),undefined)
 r.disconnect('s01')
 assert.equal(r.greet('s01',{epoch:r.s.epoch,kind:'wave',zone:'class'},33000),undefined)
})
