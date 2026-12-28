import {harness,reset,quick,read,waitState,btn,teacher,submit,delay,choose,follow} from './driver.mjs'
import {recordGame} from './capture.mjs'
import assert from 'node:assert/strict'
const h=await harness('greeting')
const {open,shot,save,state}=h
const report={checks:[],frames:[],events:[]}
let p,q,other,t,tv,stop
const done=text=>{report.checks.push(text);console.log(text)}
const pop=(id,page)=>page.locator('[data-speaker="'+id+'"]')
const watch=async(page,role)=>{
 const d=await page.context().newCDPSession(page)
 await d.send('Network.enable')
 page.on('request',req=>{if(req.url().includes('/api/greet'))report.events.push([role,req.postDataJSON().kind])})
 d.on('Network.eventSourceMessageReceived',e=>{
   if(e.eventName==='greet'){const {id,kind,zone}=JSON.parse(e.data);report.frames.push({role,id,kind,zone})}
 })
}
try{
 t=await open('teacher');await reset(t)
 tv=await open('tv')
 p=await open('student')
 q=await open('student','who=s06',{viewport:{width:1024,height:768},hasTouch:true})
 other=await open('student','room=neighbor')
 await Promise.all([quick(p),quick(q),quick(other)])
 await Promise.all([[p,'한별'],[q,'솔빛'],[other,'이웃'],[t,'담임'],[tv,'TV']].map(pair=>watch(...pair)))
 // 두 학생을 나란히 앉히고 모의 친구도 구분한다.
 await teacher(t,'swap')
 for(const who of ['s06','s02'])await t.locator('[data-do=seat][data-val='+who+']').click()
 await submit(t)
 await waitState(q,x=>x.at===1&&x.unlocked)
 await waitState(p,x=>x.peers.some(y=>y.id==='s06'))
 await delay(700)
 const before=await state('teacher')
 if(process.argv.includes('--film'))stop=await recordGame(p,h.out+'/hello')
 await p.keyboard.press('g')
 await shot(p,'menu',450)
 await p.keyboard.press('Enter')
 await Promise.all([pop('s01',p).waitFor(),pop('s01',q).waitFor()])
 // 말풍선은 2초 남짓만 떠 있으므로 화면을 찍기 전에 글을 읽어 둔다.
 const heard=await pop('s01',q).innerText()
 await waitState(p,x=>x.greetings.some(y=>y.answer))
 await Promise.all([shot(p,'my-wave',860),shot(q,'hello-friend',810),shot(other,'other-class',800)])
 assert.equal((await read(other)).greetings.length,0)
 assert.ok(heard.includes('안녕!'))
 await p.keyboard.press('g');await p.keyboard.press('Enter')
 await delay(400)
 assert.equal(report.events.length,2)
 await waitState(p,x=>!x.greetings.length)
 done('G와 Enter로 인사, 모의 친구 한 명의 답, 같은 반 두 학생, 반복 전송 억제')
 await q.keyboard.press('e')
 await btn(q,'sit')
 await waitState(q,x=>x.hero.sit)
 await q.locator('#s-greet').tap()
 await q.locator('[data-pick="salute:thanks"]').tap()
 await pop('s06',p).waitFor()
 await Promise.all([shot(p,'thanks',720),shot(q,'seated',770)])
 await waitState(q,x=>!x.greetings.length)
 await p.keyboard.press('g');await p.keyboard.press('ArrowRight');await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter')
 await waitState(p,x=>x.greetings.some(y=>y.kind==='cheer'))
 await shot(p,'cheer',940)
 await waitState(p,x=>!x.greetings.length)
 if(stop){await stop();stop=null}
 const after=await state('teacher')
 assert.deepEqual(after.shares,before.shares)
 assert.equal(after.pupils[0].latest,before.pupils[0].latest)
 assert.deepEqual(after.logs.filter(l=>l.kind==='activity'),before.logs.filter(l=>l.kind==='activity'))
 assert.deepEqual((await state('tv')).shares,[])
 assert.ok(!JSON.stringify(after).includes('greetings'))
 done('착석한 학생의 감사, 응원, TV·기록·수집품 불변')
 await p.keyboard.press('m')
 await btn(p,'go:life')
 await follow(p,15000);await p.keyboard.press('e')
 await waitState(p,x=>x.zone==='hall'&&x.unlocked)
 await p.keyboard.press('g');await p.keyboard.press('Enter')
 await pop('s01',p).waitFor()
 await delay(210)
 assert.equal((await read(q)).greetings.length,0)
 await shot(p,'hall')
 // 교실 3회 × 2명, 복도 1회 × 1명. 빠진 프레임도 통과시키지 않는다.
 assert.deepEqual(report.frames.map(r=>[r.role,r.id,r.kind,r.zone].join('/')).sort(),[
  '한별/s01/wave/class','솔빛/s01/wave/class','한별/s06/thanks/class','솔빛/s06/thanks/class',
  '한별/s01/cheer/class','솔빛/s01/cheer/class','한별/s01/wave/hall'
 ].sort())
 done('다른 반, 다른 구역, 교사와 TV에 인사 전달 안 됨')
 await teacher(t,'recall');await waitState(p,x=>x.mode==='recall')
 assert.equal((await read(p)).greetings.length,0)
 await p.locator('#s-greet').waitFor({state:'hidden'})
 await p.keyboard.press('g')
 assert.equal(await p.locator('.hello-grid').count(),0)
 await shot(p,'recall')
 await waitState(p,x=>x.mode==='lesson'&&x.zone==='class',14500)
 await p.keyboard.press('g')
 assert.equal(await p.locator('.hello-grid').count(),0)
 assert.equal((await read(p)).greetings.length,0)
 done('교사 복귀 신호에 말풍선과 자세 즉시 해제, 수업 중 차단')
 assert.deepEqual(h.errors,[])
 report.passed=true
} catch(e){
 if(p)await shot(p,'issue')
 if(q)await shot(q,'issue-peer')
 console.log(report)
 throw e
} finally{if(stop)await stop();await save('results',report);await h.close()}
