import assert from 'node:assert/strict'
import {harness,reset,quick,follow,depart,delay,captureBug,read,waitState,choose,btn} from './driver.mjs'

// 로컬 진단. 실제 등교해 채집하고 완료 요청 또는 그 응답만 선택적으로 보류한다.
const h=await harness('recovery')
const {open,shot,state,save}=h
const report={checks:[],runs:[],passed:false}
const mark=(message)=>{report.checks.push(message);console.log(message)}
let p,attempts,plan
try{
 const t=await open('teacher')
 await reset(t)
 const tv=await open('tv')
 p=await open('student')
 await quick(p)
 await p.route('**/api/event?*',async route=>{
  const req=route.request(),msg=req.postDataJSON()
  if(msg.type!=='finish')return route.continue()
  attempts.push({id:msg.id,run:msg.data.run,ms:Date.now()})
  if((plan==='miss'&&attempts.length===1)||(plan==='retry'&&attempts.length<4)){
   await route.fulfill({json:{ok:false,offline:true}})
   return
  }
  if(plan==='lost'){
    const r=await route.fetch()
    assert.equal(r.status(),200)
    await delay(340)
    await route.fulfill({json:{ok:false,offline:true}})
    return
  }
  return route.continue()
 })
 await depart(p)
 await follow(p,24000)
 let index=0
 for(const mode of ['miss','retry','lost']){
  if(index){
    await btn(p,'close')
    await waitState(p,s=>s.unlocked)
    if((await read(p)).prompt!=='곤충 관찰'){
      await choose(p,'life')
      await follow(p,12000)
    }
  }
  plan=mode;attempts=[]
  let retrySeen=false
  const capture=async(page,key,time)=>{
    if(key==='net')await delay(time+(plan==='retry'?520:0))
    if(key==='net'&&plan==='retry'&&attempts.length){
      await waitState(p,q=>q.retrying&&q.unlocked,7200)
      await shot(p,'pending',160)
      assert.equal((await state('teacher')).logs.filter(r=>r.text==='곤충 관찰 완료').length,index)
      retrySeen=true
      await p.keyboard.press('e')
    }
    if(key==='reward')await shot(p,mode)
  }
  await captureBug(p,capture,false)
  if(mode==='retry')assert.ok(retrySeen)
  const me=await state('student'),teacher=await state('teacher'),publicState=await state('tv')
  assert.equal(attempts.length,mode==='miss'?2:mode==='retry'?4:1)
  assert.equal(new Set(attempts.map(v=>v.id)).size,1)
  assert.equal(new Set(attempts.map(v=>v.run)).size,1)
  assert.equal(me.me.completedRun,attempts[0].run)
  assert.equal(me.me.bag.filter(k=>k==='life').length,1)
  assert.ok(!JSON.stringify(teacher).includes('completedRun'))
  assert.ok(!JSON.stringify(publicState).includes('completedRun'))
  assert.equal(publicState.shares.length,0)
  assert.equal(teacher.logs.filter(r=>r.text==='곤충 관찰 완료').length,++index)
  report.runs.push({mode,attempts,records:index})
  mark(({miss:'한 번 보류한 완료 요청 자동 재시도',retry:'세 번 보류 후 다시 보내기 버튼과 E로 복구',lost:'서버가 완료한 뒤 응답만 유실되어도 수신 상태로 확인'})[mode])
 }
 await shot(t,'teacher');await shot(tv,'tv')
 assert.deepEqual(h.errors,[])
 mark('실제 채집 세 번, 완료 로그 세 건, 가방 한 종류, 공개 작품 없음')
 report.passed=true
} catch(e){
 if(p)await shot(p,'issue').catch(()=>{})
 console.log(plan,attempts)
 console.log((await state('teacher')).logs.slice(0,4).map(r=>r.text))
 throw e
}finally{
 await save('results',report);await h.close()
}
