import assert from 'node:assert/strict'
import {harness,quick,reset,depart,choose,waitState,read,btn,follow,walk,captureBug,delay,teacher,submit} from './driver.mjs'
import {first,send,free} from './classroom.mjs'
import {runCourse} from './course.mjs'
import {enterBattle,clearBattle} from './battle.mjs'

const h=await harness('day',{viewport:{width:1280,height:720}})
const {open,shot,state,save}=h
const report={browser:h.browser.version(),events:[],started:Date.now()}
let p,t,v,b
const photo=(page,name,ms=165)=>shot(page,name,ms)
const step=async (title,actor=p)=>{
 const s=await read(actor),tv=await state('tv')
 const record={title,at:Math.round((Date.now()-report.started)/10)/100,zone:s.zone,seat:s.at,display:s.display,bag:s.bag,photos:s.photos,shares:tv.shares.map(j=>j.item),visitors:tv.count}
 report.events.push(record);await save('day',report);console.log(title,record.at,record.zone)
}
const snapAll=async stem=>Promise.all([photo(p,stem+'-student',315),photo(t,stem+'-teacher',315),photo(v,stem+'-tv',315)])
const share=async(actor,item,n,who='s01')=>{
 const [id]=item.split(':')
 const before=await state('tv')
 assert.equal(before.shares.length,n-1)
 await btn(actor,'home')
 const at=await waitState(actor,s=>s.zone==='class'&&s.unlocked&&s.prompt==='내 책상')
 assert.ok(at.bag.includes(id))
 await actor.keyboard.press('e')
 await btn(actor,'put:'+item)
 await waitState(actor,s=>s.display===id)
 const t1=await state('tv')
 assert.equal(t1.shares.length,n-1)
 assert.equal(t1.seats.find(s=>s.id===who).display,null)
 await photo(actor,'desk-'+n,370)
 await btn(actor,'share')
 await waitState(actor,s=>s.shares===n)
 await v.locator('#v-goal').getByText(n+(n>4?'점':'/4')).waitFor({timeout:2200})
 assert.equal((await state('tv')).shares.length,n)
 if(n===4)await snapAll('complete')
 else if(n===5)await Promise.all([photo(actor,'co-op-second'),photo(v,'co-op-tv'),photo(t,'co-op-teacher')])
 await actor.keyboard.press('Escape')
 await waitState(actor,s=>s.unlocked&&!s.paused)
 await step('개인 전시 후 공유 '+n,actor)
}
try{
 t=await open('teacher');await reset(t)
 v=await open('tv','',{viewport:{width:1920,height:1080}})
 p=await open('student')
 await first(p)
 await send(t,'나비와 놀이터를 관찰해 보고, 마음에 드는 작품을 교실에 전시해요.')
 await waitState(p,s=>s.playing&&s.unlocked&&s.look.skin===1)
 await teacher(t,'clear');await free(t,15)
 await step('내 캐릭터로 등교')
 await depart(p)
 await follow(p,23000);await captureBug(p,photo,true)
 await share(p,'life',1)
 await choose(p,'explore');await depart(p)
 for(let i=0;i<4;i++){
   await follow(p,86500)
   const q=await waitState(p,s=>s.trail&&!s.path.length&&!s.point)
   assert.ok(!q.photos.includes(q.trail.id))
   await walk(p,q.trail,1.36,8000)
   await waitState(p,s=>s.point===q.trail.id)
   await p.keyboard.press('e')
   await waitState(p,s=>s.photos.length===i+1&&s.paused)
   await photo(p,'record-'+q.trail.id,420)
   if(i<3){await btn(p,'close');await delay(290)}
 }
 const own=await state('student')
 assert.equal(new Set(Object.values(own.me.photos)).size,4)
 await share(p,'explore:P3',2)
 await choose(p,'quest');await depart(p);await follow(p,43000)
 await p.keyboard.press('e');await btn(p,'begin:quest')
 await waitState(p,s=>s.trial?.phase==='approach')
 report.courseSeconds=await runCourse(p,photo,true)
 await share(p,'quest',3)
 await choose(p,'battle');await depart(p)
 await teacher(t,'swap')
 await t.locator('[data-do=seat][data-val=s01]').click()
 await t.locator('[data-do=seat][data-val=s14]').click()
 await submit(t);await waitState(p,s=>s.at===13&&s.zone==='yard')
 await step('운동장에서 좌석 교환')
 await enterBattle(p)
 report.battle=await clearBattle(p,photo)
 await share(p,'battle',4)
 await waitState(p,s=>s.at===13&&s.bag.length===4&&s.shares===4)
 await choose(p,'shelf')
 await follow(p,12000)
 await photo(p,'shelf-3d',420)
 await p.keyboard.press('e')
 await p.locator('.s-exhibit').waitFor()
 assert.equal(await p.locator('.s-exhibit figure').count(),4)
 await photo(p,'shelf')
 await p.keyboard.press('Escape')
 await teacher(t,'tv')
 await t.locator('[data-do=program][data-val=exhibit]').click()
 await v.locator('.v-gallery').waitFor()
 await photo(v,'tv-four',590)
 await t.keyboard.press('Escape')
 b=await open('student','&who=s06');await quick(b);await depart(b);await follow(b,26000)
 await captureBug(b,null,false)
 await share(b,'life',5,'s06')
 const gallery=await v.locator('.v-gallery').innerText()
 await v.waitForFunction(old=>document.querySelector('.v-gallery')?.innerText!==old,gallery,{timeout:12000})
 await photo(p,'shelf-five')
 await photo(v,'tv-rotated',520)
 const base=await state()
 assert.equal(base.shares.length,5)
 assert.equal(base.shares.filter(s=>s.item==='life').length,2)
 assert.equal(base.pupils[0].bag.length,4)
 assert.equal(base.pupils[0].found.length,4)
 assert.equal(base.pupils[0].look.skin,1)
 await step('두 학생의 다섯 작품 · TV 순환')
 await teacher(t,'recall')
 await waitState(p,s=>s.mode==='recall')
 await snapAll('return')
 await Promise.all([p,b].map(v=>waitState(v,s=>s.mode==='lesson'&&s.zone==='class',12500)))
 await v.reload()
 await v.locator('#v-mode').getByText('수업 중').waitFor()
 await step('두 학생 수업 복귀와 TV 재실행')
 await free(t,10)
 await waitState(p,s=>s.mode==='free'&&s.at===13&&s.prompt==='내 책상')
 await p.keyboard.press('b');await photo(p,'all-collection',550)
 await p.keyboard.press('Escape')
 await step('자리와 가방 보존, 자유 활동 재개')
 assert.deepEqual(h.errors,[])
 report.passed=true
} catch(e){
 report.failure=e.stack
 if(p){
   await photo(p,'failure')
   console.error('학생 상태',JSON.stringify(await read(p)).slice(0,1400))
 }
 if(v)await photo(v,'failure-tv')
 if(t)await photo(t,'failure-teacher')
 throw e
}finally{
 report.seconds=(Date.now()-report.started)/1000;report.errors=h.errors
 await save('day',report);await h.close()
}
