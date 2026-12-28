import assert from 'node:assert/strict'
import {harness,reset,quick,follow,depart,captureBug,waitState} from './driver.mjs'

// 실제 등교해 채집하면서 휘두르기 요청과 서버 응답을 따로 끊는다.
const h=await harness('recovery')
const {open,shot,state,save}=h
const report={checks:[],runs:[],passed:false}
const mark=(message)=>{report.checks.push(message);console.log(message)}
let p,attempts=[],plan,index=0
async function check(expected){
 const {me}=await state('student'),teacher=await state('teacher'),tv=await state('tv')
 const {box,book,last}=me.field.bugs
 assert.equal(box.length,expected)
 assert.equal(book.butterfly?.count??0,expected)
 assert.equal(me.bag.filter(k=>k==='life').length,expected?1:0)
 const logs=teacher.logs.filter(r=>r.kind==='life')
 assert.equal(logs.length,expected)
 assert.ok(logs.every(r=>r.student===me.id&&r.text==='배추흰나비 채집'))
 assert.equal(tv.shares.length,0)
 for(const view of [teacher,tv]){
  const json=JSON.stringify(view)
  assert.doesNotMatch(json,/"(?:completedRun|swing)":/)
  assert.equal(view.field.bugs.box,undefined)
  assert.equal(view.field.bugs.book,undefined)
  assert.equal(view.field.bugs.last,undefined)
  for(const {id,at} of attempts){
   assert.ok(!json.includes(id))
   assert.ok(!json.includes(String(at)))
  }
  for(const bug of box)assert.ok(!json.includes(bug.id))
 }
 return last
}
try{
 const t=await open('teacher')
 await reset(t)
 const tv=await open('tv')
 p=await open('student')
 await quick(p)
 await p.route('**/api/field?*',async route=>{
  const {type,id,data}=route.request().postDataJSON()
  if(type!=='swing')return route.continue()
  const attempt={id,at:data.at,ms:Date.now()}
  attempts.push(attempt)
  if((plan==='miss'&&attempts.length===1)||(plan==='retry'&&attempts.length<=3)){
   return route.abort('aborted')
  }
  const response=await route.fetch()
  attempt.status=response.status()
  attempt.reply=await response.json()
  if(plan==='lost'&&attempts.length===1){
   // 첫 응답을 버리기 전에 서버가 채집을 끝냈다는 상태를 받아야 한다.
   await waitState(p,s=>s.box.length===index+1,1800)
   return route.abort('aborted')
  }
  return route.fulfill({response})
 })
 await depart(p)
 await follow(p,24000)
 await check(0)
 for(const mode of ['miss','retry','lost']){
  if(index){
   await p.keyboard.press('Escape')
   await waitState(p,s=>s.unlocked&&s.zone==='town'&&s.tool==='net')
  }
  plan=mode;attempts=[]
  let retrySeen=false
  const capture=async(page,key)=>{
   if(key!=='net'||mode!=='retry'||retrySeen)return
   await page.locator('#toast').filter({hasText:'학급 연결을 확인해 주세요.'}).waitFor()
   assert.equal(attempts.length,3)
   const ready=await waitState(page,s=>s.unlocked&&s.tool==='net'&&s.hero.action!=='gather')
   assert.equal(ready.box.length,index)
   await check(index)
   await shot(page,'pending',0)
   // 안내를 확인한 뒤에만 채집 도우미가 다시 조준하고 J를 누른다.
   retrySeen=true
  }
  const swings=await captureBug(p,capture,false)
  const manual=mode==='retry'
  assert.equal(swings,manual?2:1)
  assert.equal(attempts.length,manual?4:2)
  const first=attempts[0],final=attempts.at(-1)
  assert.ok(first.id&&Number.isFinite(first.at))
  for(const retry of attempts.slice(1,manual?3:2)){
   assert.equal(retry.id,first.id)
   assert.equal(retry.at,first.at)
  }
  if(manual){
   assert.ok(retrySeen)
   assert.notEqual(final.id,first.id)
   assert.ok(final.at>first.at)
  }
  assert.equal(final.status,200)
  assert.deepEqual(final.reply,{ok:true,swing:final.at})
  if(mode==='lost'){
   assert.equal(first.status,200)
   assert.deepEqual(first.reply,final.reply)
  }
  const last=await check(++index)
  assert.equal(last.swing,final.at)
  assert.equal(last.ok,true)
  await p.locator('#s-panel [data-pick="bug:'+last.bug.id+'"]').waitFor()
  await shot(p,mode)
  report.runs.push({mode,attempts,records:index})
  mark(({miss:'첫 요청을 끊은 뒤 같은 번호로 자동 재시도',retry:'세 번 끊은 뒤 안내를 확인하고 J로 다시 채집',lost:'채집 후 응답만 잃어도 같은 번호로 재시도해 한 마리만 보관'})[mode])
 }
 await shot(t,'teacher');await shot(tv,'tv')
 assert.deepEqual(h.errors,[])
 mark('곤충통에 나비 세 마리, 채집 기록 세 건, 가방 한 종류, 공개 작품 없음')
 report.passed=true
} catch(e){
 if(p)await shot(p,'issue').catch(()=>{})
 console.log(plan,attempts)
 console.log((await state('teacher')).logs.slice(0,4).map(r=>r.text))
 throw e
}finally{
 await save('results',report);await h.close()
}
