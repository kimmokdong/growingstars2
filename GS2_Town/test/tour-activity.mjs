// node test/one.mjs tour-activity --stable --film
// 학생 UI로 포충망을 쓰고 학용품 모험을 끝까지 진행한다. 중도 이탈 장면은 field-open과 별도 보존한다.
import {base,room,harness,quick,read,btn,waitState,captureBug,delay} from './driver.mjs'
import {runCourse} from './course.mjs'
import {reach} from './routes.mjs'
import {camera} from './tour-clip.mjs'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=new URL(base)
assert.ok(host.protocol==='http:'&&host.hostname==='127.0.0.1'&&+host.port>5500&&
 process.env.GS2_ROOM==='test'&&room==='test'&&process.env.GS2_URL&&process.argv.includes('--stable'))
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(health.port===Number(host.port)&&!health.dev&&health.app==='gs2-town')
const build=JSON.parse(await readFile('dist/release.json','utf8')).hash
const h=await harness('renewal/final/tour-activity',{viewport:{width:1024,height:768},hasTouch:true,isMobile:true})
const film=camera()
const report={build,version:h.browser.version(),passed:false,errors:h.errors}
let p
try{
 const state=await h.state()
 assert.ok(state.count===0&&state.mode==='free')
 p=await h.open('student')
 await quick(p)
 await reach(p,'life')
 await film.begin(p,'butterfly')
 report.attempts=await captureBug(p,async (p,id,ms)=>{
   await h.shot(p,id,ms??130)
   if(id==='field-receipt'){
     await delay(960)
     await film.finish()
   }
 },false)
 assert.ok((await read(p)).bag.includes('life'))
 await btn(p,'close')
 await waitState(p,s=>s.zone==='town'&&s.unlocked&&!s.activity)
 await reach(p,'quest')
 await film.begin(p,'footsteps')
 await p.keyboard.press('e')
 await waitState(p,s=>s.activity==='quest'&&s.unlocked)
 report.seconds=await runCourse(p,async(p,name,ms)=>{
    if(name==='bridge')await film.finish()
    await h.shot(p,name,ms)
 },false)
 await btn(p,'close')
 const end=await waitState(p,s=>s.zone==='town'&&s.unlocked&&!s.activity)
 assert.ok(end.bag.includes('life')&&end.bag.includes('quest'))
 report.items=end.bag
 report.zone=end.zone
 assert.deepEqual(h.errors,[])
 report.passed=true
} catch(e){
 if(p)await h.shot(p,'failure',30).catch(()=>{})
 throw e
}finally{
 await film.finish();await h.save('results',report);await h.close()
}
