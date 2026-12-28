// node test/one.mjs profile [--source] [--strict]
// 임시 포트의 빈 가상 학급에서 실행 도구에 있는 링크를 그대로 누른다.
// 기본·다중 창 시험은 QA 쿼리 없이 화면과 수신 이벤트로 확인한다.
// 전시 분리 단계에서만 관찰을 위해 학생 창에 읽기 전용 QA를 켠다.
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const base=process.env.GS2_URL??''
assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
assert.ok(Number(new URL(base).port)>5500&&process.env.GS2_ROOM==='test','test/one.mjs 전용 서버 필요')
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(health.port===Number(new URL(base).port)&&health.app==='gs2-town'&&!health.dev)
process.env.GS2_EVIDENCE='evidence/profile'
const {harness,teacher,submit,depart,follow,waitState,captureBug}=await import('./driver.mjs')
const {keyButton}=await import('./classroom.mjs')
const h=await harness('profile')
const context=await h.browser.newContext({viewport:{width:1366,height:768},hasTouch:true})
context.setDefaultTimeout(8200)
const begin=performance.now(),ms=()=>Math.round(performance.now()-begin)
const report={
 chrome:h.browser.version(),headless:true,start:new Date().toISOString(),port:health.port,
 source:process.argv.includes('--source'),latencies:[],steps:[],events:[],streams:[],connections:[],frames:[],
 errors:h.errors,standard:false,pair:false,stress:null,passed:false
}
const names=new Map(),streams=new Map(),owners=new Map(),events=new Map(),debug=new Map()
let opening='실행 도구',hub,t,v,a,b,extra
const shot=(p,n)=>h.shot(p,n,95)
const save=()=>h.save('results',report)
const openStreams=()=>[...streams.values()].filter(row=>row.opened&&!row.ended)
const mark=async (name,data={})=>{
 const current=openStreams()
 const step={name,ms:ms(),tabs:context.pages().length,sse:current.length,
    clients:current.map(q=>q.page??q.role),...data}
 report.steps.push(step);console.log(name,step.tabs+'탭',step.sse+'개 연결',JSON.stringify(data).slice(0,350))
 await save()
}
const until=async(pred,timeout=5200)=>{
 const ends=ms()+timeout
 do{
   const found=pred()
   if(found)return found
   await delay(40)
 }while(ms()<ends)
 throw Error('대기 시간 초과 '+pred)
}
context.on('request',req=>{
 const u=new URL(req.url()),path=u.pathname
 if(u.origin!==base)return
 if(path==='/api/stream'){
   const owner=req.frame().page()
   const record={sent:ms(),role:u.searchParams.get('as'),who:u.searchParams.get('who'),room:u.searchParams.get('room'),
      page:names.get(owner),iframe:req.frame()!==owner.mainFrame()}
   owners.set(record,owner)
   report.streams.push(record);streams.set(req,record)
 }else if(path==='/api/event'||path==='/api/greet'||path==='/api/state'||req.resourceType()==='document'){
   const body=req.method()==='POST'?req.postDataJSON():{}
   const request={sent:ms(),path,type:body.type??body.kind??(path==='/api/state'?'상태 조회':'문서'),who:u.searchParams.get('who')}
   if(path==='/api/state')request.page=names.get(req.frame().page())
   if(req.method()==='POST')h.calls.push(request)
   report.events.push(request);events.set(req,request)
 }
})
context.on('response',res=>{
 const req=res.request(),stream=streams.get(req),event=events.get(req)
 if(stream)Object.assign(stream,{opened:ms(),status:res.status(),type:res.headers()['content-type']})
 if(event)Object.assign(event,{reply:ms(),status:res.status(),latency:ms()-event.sent,
    requestStart:req.timing().requestStart,responseStart:req.timing().responseStart})
 if(res.status()>=400)h.errors.push(new URL(res.url()).pathname+' '+res.status())
})
for(const key of ['requestfinished','requestfailed'])context.on(key,req=>{
 const stream=streams.get(req),event=events.get(req)
 if(stream)Object.assign(stream,{ended:ms(),reason:key})
 if(event&&key==='requestfailed')event.canceled=ms()
})
context.on('page',p=>{
 const role=opening
 names.set(p,role)
 // 탭을 닫으면 DevTools 세션도 함께 끊겨 미완료 SSE의 requestfailed가 생략될 수 있다.
 p.on('close',()=>{
   for(const s of openStreams())if(owners.get(s)===p)Object.assign(s,{ended:ms(),reason:'tab-closed'})
 })
 p.on('pageerror',e=>h.errors.push(role+' '+e.message))
 p.on('console',m=>{if(m.type()==='error')h.errors.push(role+' '+m.text().slice(0,230))})
 p.on('crash',()=>h.errors.push(role+' 중단'))
 const observe=async()=>{
   const client=await context.newCDPSession(p)
   client.on('Network.responseReceived',e=>{
     const r=e.response
     if(new URL(r.url).pathname==='/api/stream')
        report.connections.push({ms:ms(),role,id:r.connectionId,protocol:r.protocol})
   })
   client.on('Network.eventSourceMessageReceived',e=>{
     if(e.eventName!=='move'&&e.eventName!=='greet')return
     const {id,kind,zone,x,z,move}=JSON.parse(e.data)
     report.frames.push({ms:ms(),role,event:e.eventName,id,kind,zone,x,z,move})
   })
   await client.send('Network.enable')
   return client
 }
 debug.set(p,observe())
})
async function fromHub(role,path){
 opening=role
 const next=context.waitForEvent('page',{timeout:12500})
 await hub.locator('a[href="/'+path+'"]').click()
 const p=await next
 assert.equal(p.context(),context)
 await p.waitForURL(base+'/'+path,{waitUntil:'domcontentloaded'})
 assert.equal(p.url(),base+'/'+path)
 await debug.get(p)
 await p.locator(path.startsWith('student')?'[data-pick=continue]':path.startsWith('teacher')?'#t-seats':'#v-main').waitFor({timeout:15000})
 return p
}
async function preview(){
 await teacher(t,'tv')
 await t.frameLocator('iframe').locator('#v-main').waitFor()
 await delay(240)
}
const previewText=(selector,text)=>t.frameLocator('iframe').locator(selector).filter({hasText:text}).waitFor({timeout:5000})
async function closePreview(){
 await t.locator('#t-dialog [data-do=close]').first().click()
 await t.locator('iframe').waitFor({state:'detached'})
 await delay(280)
}
async function broadcast(text){
 await teacher(t,'broadcast')
 await t.locator('[name=text]').fill(text)
 // 백그라운드 탭의 클릭 대기와 통신을 분리한다. 실제 클릭부터 문구가 교체되는 순간까지
 // 각 탭의 같은 PC 시계를 사용하며, 실제 모니터에 픽셀이 표시되기까지의 지연은 별도다.
 const panels=[t,v,a,b].filter(Boolean)
 const selector=p=>p===t?'#t-status':p===v?'#v-bottom':'#s-broadcast'
 await Promise.all(panels.map(p=>p.evaluate(({text,selector,teacher})=>{
   const row=window.broadcastSample={hidden:document.hidden,clicked:0,updated:0}
   const listener=new MutationObserver(()=>{
     const el=document.querySelector(selector)
     if(el?.textContent?.includes(text)){
       row.updated=Date.now();listener.disconnect()
     }
   })
   listener.observe(document.body,{subtree:true,childList:true,characterData:true})
   if(teacher)document.getElementById('t-submit').addEventListener('click',()=>{row.clicked=Date.now()},{once:true,capture:true})
 },{text,selector:selector(p),teacher:p===t})))
 const sent=ms()
 await submit(t)
 await Promise.all(panels.map(p=>p.locator(selector(p)).filter({hasText:text}).waitFor()))
 const total=ms()-sent
 const measurements=await Promise.all(panels.map(p=>p.evaluate(()=>window.broadcastSample)))
 const origin=measurements[0].clicked
 assert.ok(origin>0&&measurements.every(v=>v.updated>=origin))
 const targets=measurements.map((r,i)=>({to:names.get(panels[i]),background:r.hidden,ms:r.updated-origin}))
 const peak=Math.max(...targets.map(v=>v.ms))
 report.latencies.push({automationMs:total,targets,peak})
 console.log('실제 클릭부터 각 창 안내문 갱신까지',targets)
 return total
}
async function touch(p,target,hold){
 const rect=await p.locator(target).boundingBox()
 assert.ok(rect,target)
 const pt={x:rect.x+rect.width/2,y:rect.y+rect.height/2,id:1,radiusX:4,radiusY:4,force:.66}
 const client=await debug.get(p)
 const send=(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points})
 await send('touchStart',[pt])
 try{
   if(target==='#s-stick')await send('touchMove',[{...pt,x:pt.x+.275*rect.width,y:pt.y+.275*rect.width}])
   await hold()
 }finally{await send('touchEnd',[])}
}
const textAt=(p,sel,name)=>p.locator(sel).filter({hasText:name}).waitFor({timeout:14500})
async function travel(p,tap){
 // 직접 걷고 난 뒤에는 지도에서 목적지를 다시 정한다.
 if(tap){
   await p.locator('button[aria-label="길 찾기"]').tap()
   await p.locator('[data-pick="go:life"]').tap()
 }else{
   await p.keyboard.press('m')
   await keyButton(p,'[data-pick="go:life"]')
 }
 await p.locator('#s-follow').waitFor()
 const atDoor=()=>textAt(p,'#s-interact','복도로')
 if(tap){
   await touch(p,'#s-follow',atDoor)
   await p.locator('#s-interact').tap()
 }else{
   await p.keyboard.down('Space')
   try{await atDoor()}finally{await p.keyboard.up('Space')}
   await p.keyboard.press('e')
 }
 await textAt(p,'#s-zone','복도와 현관')
}
async function greeting(){
 await until(()=>['s01','s06'].every(id=>report.frames.some(e=>e.event==='move'&&e.id===id)))
 const start=ms()
 await a.keyboard.down('d')
 await a.keyboard.down('s')
 try{await delay(475)}finally{await a.keyboard.up('s');await a.keyboard.up('d')}
 await delay(220)
 await touch(b,'#s-stick',()=>delay(565))
 await delay(280)
 const seen=(who,p)=>{
   const peer=report.frames.filter(e=>e.event==='move'&&e.id===who&&e.role===names.get(p))
   return [peer.filter(e=>e.ms<=start).at(-1),...peer.filter(e=>e.ms>start)].filter(Boolean)
 }
 const distance=frames=>Math.max(0,...frames.map(f=>Math.hypot(f.x-frames[0].x,f.z-frames[0].z)))
 const keyboard=distance(seen('s01',b)),touchStick=distance(seen('s06',a))
 await mark('상대 창에서 수신한 실제 이동 거리',{keyboard,touchStick})
 assert.ok(keyboard>.2&&touchStick>.2)
 const pop=(p,id)=>p.locator('[data-speaker="'+id+'"]')
 await a.keyboard.press('g')
 await a.locator('[data-pick="salute:wave"]').waitFor()
 await a.keyboard.press('Enter')
 await Promise.all([pop(a,'s01').waitFor(),pop(b,'s01').waitFor()])
 await delay(520)
 await shot(b,'wave')
 await b.locator('#s-greet').tap()
 await b.locator('[data-pick="salute:thanks"]').tap()
 await Promise.all([pop(a,'s06').waitFor(),pop(b,'s06').waitFor()])
 await delay(530)
 await shot(a,'thanks')
 const messages=report.frames.filter(e=>e.event==='greet').map(e=>[e.role,e.id,e.kind].join('/')).sort()
 assert.deepEqual(messages,['한별/s01/wave','솔빛/s01/wave','한별/s06/thanks','솔빛/s06/thanks'].sort())
 await mark('키보드 손인사와 터치 감사',{messages})
}
async function stress(){
 // 6번째 탭은 같은 학생이 열린 또 다른 창이다. TV 편성 대화상자의
 // 미리보기까지 열고 난 뒤 실제 교사 버튼과 7번째 탭 탐색을 시도한다.
 const sample=report.stress={queued:false,restored:false}
 await teacher(t,'free')
 await t.locator('[name=minutes]').fill('0')
 await submit(t)
 await Promise.all([textAt(v,'#v-mode','자유 활동'),textAt(a,'#s-time','자유 활동'),textAt(b,'#s-time','자유 활동')])
 extra=await fromHub('중복 한별','student')
 await extra.locator('[data-pick=continue]').click()
 await textAt(extra,'#s-overlay','다른 창')
 await mark('동일 학생 중복 안내')
 await preview()
 await mark('중복 학생과 TV 편성 미리보기')
 sample.sixSse=openStreams().length
 sample.sixTabs=context.pages().length
 const start=ms()
 await t.locator('[data-do=program][data-val=home]').click()
 const change=await until(()=>report.events.find(e=>e.sent>=start&&e.type==='program'),1800)
 // 버튼 요청이 가로막히더라도 끝없이 기다리지 않고 미리보기를 닫는다.
 await delay(300)
 opening='추가 TV'
 const seventh=context.waitForEvent('page',{timeout:11500}).catch(()=>null)
 const openingAt=ms()
 const clicked=hub.locator('a[href="/tv"]').click({noWaitAfter:true,timeout:8500}).catch(e=>e.message)
 try{await until(()=>report.events.some(e=>e.sent>=openingAt&&e.path==='/tv'),2600)}catch{}
 await delay(1800)
 const navigation=report.events.find(e=>e.sent>=openingAt&&e.path==='/tv')
 sample.elapsed=ms()-start
 sample.programReply=change.reply??null
 sample.nextPageReply=navigation?.reply??null
 sample.queued=!change.reply||!navigation?.reply
 if(!sample.queued){
   const tv2=await seventh
   assert.ok(tv2&&tv2.context()===context)
   await Promise.all([textAt(v,'#v-mode','오늘의 교실'),textAt(tv2,'#v-mode','오늘의 교실'),previewText('#v-mode','오늘의 교실')])
   sample.sevenTabs=context.pages().length
   sample.sevenSse=openStreams().length
   await mark('TV 두 대와 미리보기에서 같은 기본 편성 확인')
   const second=ms()
   await t.locator('[data-do=program][data-val=exhibit]').click()
   const sent=await until(()=>report.events.find(e=>e.sent>=second&&e.type==='program'),2000)
   try{await until(()=>sent.reply,2200)}catch{sample.queued=true}
   if(sent.reply){
     sample.seventhReply=sent.latency
     assert.equal(sent.status,200)
     await Promise.all([textAt(v,'#v-mode','우리 반 전시'),textAt(tv2,'#v-mode','우리 반 전시'),previewText('#v-mode','우리 반 전시')])
     sample.seventhUpdateMs=ms()-second
     await Promise.all([shot(t,'seven-preview'),shot(tv2,'seven-tv')])
     await mark('7개 탭을 유지하며 교사 편성을 두 TV와 미리보기에서 수신',{updateMs:sample.seventhUpdateMs})
   }
 }
 if(sample.queued){
   // 새 브라우저 연결을 하나 더 소비하지 않도록 Node에서 현재 편성만 읽는다.
   const checked=ms()
   const live=await fetch(base+'/api/state?room=demo&as=teacher&who=s01',{signal:AbortSignal.timeout(1800)})
   sample.serverProgram=(await live.json()).program
   sample.serverMs=ms()-checked
 }
 await mark('추가 탭과 교사 명령 응답 대기 확인',{...sample})
 if(sample.queued)await shot(t,'limit')
 const release=ms()
 await closePreview()
 await delay(350)
 sample.repliedAfterPreview=!!change.reply
 await extra.close()
 const last=await seventh
 if(!last)throw Error('추가 TV 탭이 미리보기 해제 뒤에도 열리지 않음')
 await last.locator('#v-main').waitFor({timeout:7600})
 assert.equal(await clicked,undefined)
 await until(()=>change.reply,5500)
 if(sample.queued)await last.close()
 else{
   const releaseTV=ms()
   await v.close();v=last
   await until(()=>openStreams().some(s=>s.role==='tv'&&s.page==='추가 TV'))
   sample.transferMs=ms()-releaseTV
   await mark('첫 TV를 닫고 남은 TV가 연결 인계',{transferMs:sample.transferMs})
 }
 sample.restored=true
 sample.afterReleaseMs=change.reply<release?null:change.reply-release
 sample.programMs=change.latency
 sample.programSendMs=change.requestStart
 sample.navigationMs=navigation?.latency
 await mark('미리보기와 중복 창을 닫은 뒤 전송 확인',{...sample})
 assert.equal(change.status,200)
 sample.finalBroadcastMs=await broadcast('마지막 확인이에요. 교실에서 만나요.')
 assert.ok(sample.finalBroadcastMs<5000)
 await shot(v,'remaining-tv')
 await mark('남은 TV와 학생 두 명이 새 방송을 수신',{receiver:names.get(v),msToAll:sample.finalBroadcastMs})
}
async function separateClasses(){
 const liveTV=room=>openStreams().filter(s=>s.role==='tv'&&s.room===room).length
 const oldTV=report.streams.filter(s=>s.role==='tv'&&s.room==='demo')
 assert.equal(liveTV('demo'),1)
 assert.ok(oldTV.some(s=>s.ended&&s.page==='교실 TV'))
 await teacher(t,'lesson');await submit(t)
 await Promise.all([textAt(v,'#v-mode','수업 중'),textAt(a,'#s-time','수업 중'),textAt(b,'#s-time','수업 중')])
 await shot(v,'remaining-lesson')
 await teacher(t,'free')
 await t.locator('[name=minutes]').fill('0')
 await submit(t)
 await Promise.all([textAt(v,'#v-mode','자유 활동'),textAt(a,'#s-time','자유 활동'),textAt(b,'#s-time','자유 활동')])
 await mark('연결 인계 후 수업과 자유 활동 전환')
 await preview()
 await t.locator('[data-do=program][data-val=exhibit]').click()
 await textAt(v,'#v-mode','우리 반 전시')
 await b.close()
 // 추가 검증은 실제 관찰에 필요한 나비 위치만 QA로 읽는다. 사용자 입력으로
 // 얻은 작품이 공개 버튼을 누르기 전에 다른 화면에 전송되지 않아야 한다.
 await a.goto(base+'/student?qa=1',{waitUntil:'domcontentloaded'})
 await a.bringToFront()
 await a.waitForFunction(()=>!!window.__gs2)
 await keyButton(a,'[data-pick=continue]')
 await waitState(a,s=>s.playing&&s.unlocked&&s.zone==='class')
 await depart(a);await follow(a,50000)
 await waitState(a,s=>s.zone==='town'&&s.unlocked&&s.bugs.some(b=>b.species==='butterfly'))
 await captureBug(a,null,false)
 await keyButton(a,'#s-panel [data-pick=home]')
 await waitState(a,s=>s.prompt==='내 책상'&&s.zone==='class'&&s.unlocked,14500)
 await a.keyboard.press('e')
 await keyButton(a,'#s-panel [data-pick="put:life"]')
 await waitState(a,s=>s.display==='life')
 await mark('직접 얻은 나비 작품을 한별의 책상에 개인 전시')
 await shot(a,'private-desk')
 await hub.locator('#more').click()
 const other=await fromHub('이웃 교사','teacher?room=neighbor')
 await hub.keyboard.press('Escape')
 opening='이웃 TV'
 const next=context.waitForEvent('page')
 await other.locator('footer a[href="/tv?room=neighbor"]').click()
 const neighbor=await next
 await neighbor.locator('#v-main').waitFor()
 await textAt(neighbor,'#v-mode','오늘의 교실')
 const otherNotice='옆 반에만 보내는 준비물 안내입니다.'
 await teacher(other,'broadcast')
 await other.locator('[name=text]').fill(otherNotice);await submit(other)
 await textAt(neighbor,'#v-bottom',otherNotice)
 await teacher(other,'tv')
 const neighboringScreen=other.frameLocator('iframe')
 await neighboringScreen.locator('#v-bottom').filter({hasText:otherNotice}).waitFor()
 await other.locator('[data-do=program][data-val=exhibit]').click()
 await textAt(neighbor,'#v-mode','우리 반 전시')
 await neighboringScreen.locator('#v-mode').filter({hasText:'우리 반 전시'}).waitFor()
 await previewText('#v-mode','우리 반 전시')
 assert.equal(liveTV('demo'),1);assert.equal(liveTV('neighbor'),1)
 await mark('두 반의 TV와 각 교사 미리보기 연결 분리')
 const view=async room=>fetch(base+'/api/state?room='+room+'&as=tv&who=s01').then(r=>r.json())
 const inspect=async count=>{
   const list=[v,t.frameLocator('iframe'),neighbor,neighboringScreen]
   for(let i=0;i<list.length;i++){
     const target=list[i],own=i<2
     const notice=await target.locator('#v-bottom').innerText()
     assert.ok(notice.includes(own?'마지막 확인이에요':otherNotice))
     assert.ok(!notice.includes(own?otherNotice:'마지막 확인이에요'))
     assert.equal(await target.locator('#v-exhibits figure').count(),own?count:0)
   }
   const [here,there]=await Promise.all([view('demo'),view('neighbor')])
   assert.equal(here.shares.length,count)
   assert.equal(there.shares.length,0)
   assert.equal(here.seats.find(p=>p.id==='s01').display,count?'life':null)
   assert.equal(there.seats.find(p=>p.id==='s01').display,null)
   for(const publicData of [here,there])assert.ok(!('me' in publicData)&&!('pupils' in publicData))
 }
 await inspect(0)
 await a.bringToFront()
 await delay(400)
 await mark('직접 얻은 작품을 개인 책상에 놓을 때 두 반 모두 비공개')
 await keyButton(a,'#s-panel [data-pick=share]')
 await v.locator('#v-exhibits figure').waitFor()
 await t.frameLocator('iframe').locator('#v-exhibits figure').waitFor()
 await delay(400);await inspect(1)
 await Promise.all([shot(v,'exhibit-home'),shot(neighbor,'exhibit-other'),shot(t,'preview-home'),shot(other,'preview-other')])
 await mark('공유 작품과 방송을 반별로 구분',{ownExhibits:1,neighborExhibits:0})
 report.separated=true
}
try{
 hub=await context.newPage()
 await hub.goto(base,{waitUntil:'domcontentloaded'})
 report.protocol=await hub.evaluate(()=>performance.getEntriesByType('navigation')[0].nextHopProtocol)
 t=await fromHub('교사','teacher')
 v=await fromHub('교실 TV','tv')
 await v.locator('#v-full').click()
 await v.waitForFunction(()=>document.fullscreenElement===document.documentElement)
 await shot(v,'fullscreen')
 await mark('교실 TV 전체 화면 버튼')
 await v.locator('#v-full').click()
 await v.waitForFunction(()=>!document.fullscreenElement)
 a=await fromHub('한별','student')
 await keyButton(a,'[data-pick=continue]')
 await a.locator('#s-hud').waitFor()
 assert.equal(h.browser.contexts().length,1)
 assert.equal(context.pages().length,4)
 await mark('실행 도구, 교사, TV, 한별의 한 프로필',{broadcastMs:await broadcast('오늘은 친구와 서로 인사해 보세요.')})
 await Promise.all([shot(v,'notice-tv'),shot(t,'notice-teacher'),shot(a,'notice-student')])
 // 두 학생이 서로 쿼터뷰 안에서 보이도록 교사 화면에서 실제 책상을 바꾼다.
 await teacher(t,'swap')
 for(const id of ['s06','s02'])await t.locator('[data-do=seat][data-val='+id+']').click()
 await submit(t)
 await t.locator('#t-dialog').waitFor({state:'hidden'})
 await preview()
 await previewText('#v-bottom','서로 인사')
 await shot(t,'preview')
 await mark('교사 화면에서 TV 미리보기')
 assert.deepEqual(h.errors,[])
 report.standard=true
 await hub.locator('#more').click()
 b=await fromHub('솔빛','student?who=s06')
 await hub.keyboard.press('Escape')
 await b.locator('[data-pick=continue]').tap()
 await b.locator('#s-hud').waitFor()
 await textAt(b,'#s-broadcast','서로 인사')
 await delay(500)
 await mark('두 번째 학생과 교사 TV 미리보기')
 await greeting()
 await closePreview()
 await mark('두 학생 동시 방송',{broadcastMs:await broadcast('잠시 복도로 나가서 복귀 안내를 기다려 주세요.')})
 await travel(a,false)
 await travel(b,true)
 // 상대방 창이 보낸 정지 위치를 각각 한 번 이상 받은 뒤 양쪽 화면을 확인한다.
 const atDoor=id=>report.frames.findLast(f=>f.event==='move'&&f.id===id&&f.zone==='hall'&&!f.move)
 await until(()=>atDoor('s01')&&atDoor('s06'))
 const one=atDoor('s01'),two=atDoor('s06')
 const gap=Math.hypot(two.x-one.x,two.z-one.z)
 report.corridor={one,two,meters:gap}
 await delay(320)
 await Promise.all([shot(a,'corridor-a'),shot(b,'corridor-b')])
 await mark('복도에 나란히 도착한 두 학생의 실제 간격',{meters:gap})
 if(process.argv.includes('--strict'))assert.ok(gap>.65&&gap<1.7,'같은 문에서 등장한 두 학생이 겹치지 않는 거리')
 const call=ms()
 await teacher(t,'recall')
 await Promise.all([textAt(v,'#v-mode','교실 복귀'),...[a,b].map(p=>textAt(p,'#s-recall','교실로 모여요'))])
 await mark('교실로 모이기 방송',{noticeMs:ms()-call})
 await Promise.all([shot(v,'recall-tv'),shot(t,'recall-teacher'),shot(a,'recall-a'),shot(b,'recall-b')])
 await Promise.all([textAt(v,'#v-mode','수업 중'),...[a,b].flatMap(p=>[textAt(p,'#s-zone','우리 교실'),textAt(p,'#s-time','수업 중')])])
 const elapsed=ms()-call
 await mark('두 학생 자동 복귀와 수업 시작',{elapsed})
 assert.ok(elapsed>=9800&&elapsed<14500)
 await Promise.all([shot(a,'returned-a'),shot(b,'returned-b')])
 assert.deepEqual(h.errors,[])
 report.pair=true
 await stress()
 if(!report.stress.queued)await separateClasses()
 assert.equal(h.browser.contexts().length,1)
 assert.ok(report.streams.every(s=>['demo','neighbor'].includes(s.room)&&s.status===200))
 assert.deepEqual(h.errors,[])
 report.allTabsPassed=!report.stress.queued&&report.stress.sevenTabs===7&&report.stress.seventhReply!=null&&!!report.separated
 if(process.argv.includes('--strict'))assert.equal(report.allTabsPassed,true)
 report.passed=true
 await mark('기본 시험 종료',{extraLimit:report.stress.queued})
}catch(e){
 report.failure=e.stack
 await Promise.allSettled(context.pages().map((p,i)=>shot(p,'failure-'+i)))
 throw e
}finally{
 report.durationMs=ms()
 await save()
 await h.close()
}
