// node test/one.mjs schoolday · 같은 브라우저의 세 화면, 실제 시계, 연속 두 차시
import assert from 'node:assert/strict'
import {base,room,harness,read,waitState,depart,follow,walk,captureBug,delay,teacher} from './driver.mjs'
import {keyButton,editorReady,send} from './classroom.mjs'
assert.equal(room,'test')
assert.equal(new URL(base).hostname,'127.0.0.1')
assert.ok(process.env.GS2_URL&&Number(new URL(base).port)>5500)
process.env.GS2_EVIDENCE='evidence/schoolday'
const h=await harness('schoolday')
const roles=['student','teacher','tv'],tabs={},tools={}
const R={start:new Date().toISOString(),browser:h.browser.version(),steps:[],samples:[],returns:[],links:{},errors:h.errors,expected:[],passed:false}
const since=performance.now(), ms=()=>Math.round(performance.now()-since)
const save=()=>h.save('results',R)
async function step(name,data={}){
 const item={ms:ms(),name,...data};R.steps.push(item);console.log(item);await save()
}
async function open(role){
 const p=tabs[role]=await h.browser.newPage({viewport:role==='tv'?{width:1600,height:900}:{width:1280,height:720}})
 const c=tools[role]=await p.context().newCDPSession(p)
 const l=R.links[role]={streams:[],packets:[],drops:[],navigations:0,previews:0}
 const connected=new Set()
 await c.send('Network.enable');await c.send('Performance.enable')
 c.on('Network.requestWillBeSent',e=>{
   const u=new URL(e.request.url)
   if(u.pathname==='/api/stream'&&u.searchParams.get('as')===role)connected.add(e.requestId)
 })
 c.on('Network.eventSourceMessageReceived',e=>{
   if(e.eventName!=='state'||!connected.has(e.requestId))return
   // 전시 엽서가 들어간 SSE는 사진 목록과 실제 학급 상태가 분리된다.
   const frame=JSON.parse(e.data),a=frame.state??frame
   l.packets.push({ms:ms(),id:e.requestId,rev:a.rev,mode:a.mode,n:a.shares?.length})
 })
 p.setDefaultTimeout(11000)
 // TV 편성 창의 preview=1 iframe은 교사 본창과 별도의 문서와 연결을 갖는다.
 p.on('framenavigated',frame=>{
   if(!frame.url().startsWith(base+'/'))return
   if(frame===p.mainFrame())l.navigations++
   else l.previews++
 })
 p.on('request',r=>{
   if(r.url().includes('/api/stream')&&new URL(r.url()).searchParams.get('as')===role)l.streams.push(ms())
   if(r.url().includes('/api/event'))h.calls.push({ms:ms(),role,type:r.postDataJSON().type})
 })
 p.on('requestfailed',r=>{
   if(r.url().includes('/api/stream')&&new URL(r.url()).searchParams.get('as')===role)
    l.drops.push({ms:ms(),reason:r.failure()?.errorText})
 })
 p.on('pageerror',e=>h.errors.push(role+' '+e.stack))
 p.on('crash',()=>h.errors.push(role+' 중단'))
 p.on('console',m=>{
  if(m.type()==='error'){
   if(role==='tv'&&R.offline&&m.text().includes('net::ERR_'))R.expected.push(m.text())
   else h.errors.push(role+' '+m.text())
  }
  if(m.type()==='warning'&&!h.warnings.includes(m.text()))h.warnings.push(m.text())
 })
 await p.addInitScript(()=>{
   const a=window.classAudit={keys:{},pointer:0,clicks:0,lost:0,beats:0,maxMs:0}
   let last=performance.now()
   setInterval(()=>{const now=performance.now();a.beats++;a.maxMs=Math.max(a.maxMs,Math.round(now-last));last=now},1000)
   addEventListener('keydown',e=>a.keys[e.code]=(a.keys[e.code]||0)+1,true)
   addEventListener('pointerdown',()=>a.pointer++,true)
   addEventListener('click',e=>{if(e.detail)a.clicks++},true)
   addEventListener('webglcontextlost',()=>a.lost++,true)
 })
 await p.goto(base+'/'+role+'?qa=1&room='+room,{waitUntil:'domcontentloaded'})
 if(role==='student')await p.waitForFunction(()=>!!window.__gs2,null,{timeout:20000})
 else await p.locator(role==='tv'?'#v-main':'#t-seats').waitFor()
 return p
}
async function sample(label,collect=false){
 const row={ms:ms(),label,collect}
 await Promise.all(roles.map(async role=>{
  const c=tools[role]
  if(collect)await c.send('HeapProfiler.collectGarbage')
  const data=await tabs[role].evaluate(()=>({
    ...window.classAudit,visible:document.visibilityState,connected:document.querySelector('#connection').hidden,
    clock:document.querySelector('#v-clock')?.textContent,dom:document.querySelectorAll('*').length,
    canvases:document.querySelectorAll('canvas').length,stats:window.__gs2?.read().stats
  }))
  const {metrics}=await c.send('Performance.getMetrics')
  for(const {name,value} of metrics)if(['JSHeapUsedSize','Documents','Nodes','JSEventListeners'].includes(name))data[name]=value
  row[role]=data
  assert.ok(!data.lost&&data.connected,role+' 연결 확인')
 }))
 assert.equal(row.student.pointer+row.student.clicks,0)
 R.samples.push(row);await save()
 console.log(label,row.ms,roles.map(r=>Math.round(row[r].JSHeapUsedSize/1048576)))
}
let p,t,v
const press=k=>p.keyboard.press(k)
const pick=k=>keyButton(p,'[data-pick="'+k+'"]')
const ready=()=>waitState(p,s=>s.unlocked&&!s.paused&&s.playing,16000)
const snap=stem=>Promise.all(roles.map(r=>h.shot(tabs[r],stem+'-'+r,300)))
async function card(part,id,total){
 await keyButton(p,'[data-tab='+part+']');await editorReady(p)
 assert.equal(await p.locator('[data-act=item]').count(),total)
 await keyButton(p,'[data-act=item][tabindex="0"]')
 await press('End')
 for(let n=id+1;n<total;n++)await press('ArrowLeft')
 await press('Enter')
 await p.locator('[data-act=item][data-id="'+id+'"][aria-pressed=true]').waitFor()
}
async function dress(i){
 if(i===1){await pick('first');await pick('setup')}
 else{await press('p');await pick('face')}
 await editorReady(p)
 await card('hair',5+i,16)
 await h.shot(p,'hair-'+(5+i),450)
 if(i===1){
   await keyButton(p,'[data-act=next]');await editorReady(p)
   await card('top',4,12);await card('bag',4,5)
   await h.shot(p,'bag',700)
 }
 await keyButton(p,'[data-act=next]')
 await waitState(p,s=>s.playing&&s.look?.hair===5+i,16000)
 if(i===1)await p.getByRole('button',{name:'교실 둘러보기'}).waitFor()
 if((await read(p)).paused)await press('Escape')
 const s=await ready()
 assert.deepEqual([s.look.hair,s.look.skin,s.look.top,s.look.bag],[5+i,1,4,4])
 await step('학생 외형 적용',{hair:s.look.hair,skin:s.look.skin,top:s.look.top,bag:s.look.bag})
}
async function choose(goal){
 await press('m');await pick('go:'+goal)
 await waitState(p,s=>s.unlocked&&s.nav===goal)
}
async function display(i){
 if(i===2)await choose('explore')
 await depart(p)
 const q=await follow(p,90000)
 let target='life'
 if(i===1)await captureBug(p,null,false)
 else{
   if(!q.point){
    const loc=await waitState(p,s=>!!s.trail)
    await walk(p,loc.trail,1.36,9000)
   }
   target='explore:'+(await waitState(p,s=>!!s.point)).point
   await press('e')
   await p.locator('#s-receipt').waitFor({timeout:10000})
   assert.equal((await p.evaluate(()=>window.__gs2.read())).paused,false)
   await p.keyboard.press('r')
   await waitState(p,s=>s.bag.includes('explore')&&s.paused,10000)
 }
 await p.locator('#s-panel [data-pick=home]').waitFor()
 if(i===1)await press('Home')
 else await keyButton(p,'#s-panel [data-pick=home]')
 await waitState(p,s=>s.zone==='class'&&s.unlocked&&s.prompt==='내 책상',12000)
 await press('e');await pick('put:'+target)
 await waitState(p,s=>s.display===target.split(':')[0])
 const before=await h.state('tv')
 assert.equal(before.shares.length,i-1)
 assert.equal(before.seats.find(s=>s.id==='s01').display,null)
 await pick('share');await waitState(p,s=>s.shares===i)
 await v.locator('#v-goal').getByText(i+'/4').waitFor()
 if(i===1){
   await press('m')
   await p.locator('#s-panel [data-pick="go:life"]').waitFor()
   await step('결과창 Home 귀환과 책상에서 M으로 길 찾기')
 }
 await press('Escape');await ready()
 await teacher(t,'tv')
 await t.locator('[data-do=program][data-val=exhibit]').click()
 await v.locator('.v-gallery').waitFor()
 assert.equal(await v.locator('.v-gallery figure').count(),i)
 await t.keyboard.press('Escape')
 await snap('show-'+i)
 await teacher(t,'tv');await t.locator('[data-do=program][data-val=auto]').click()
 await t.keyboard.press('Escape')
 await step('공유 뒤 TV 전시',{target,count:i})
}
async function recall(i){
 await choose('life')
 await follow(p,16000)
 await press('e');await waitState(p,s=>s.zone==='hall'&&s.unlocked)
 await teacher(t,'recall')
 await waitState(p,s=>s.mode==='recall')
 await v.locator('#v-mode').filter({hasText:'모이는 중'}).waitFor()
 const start=await h.state(),deadline=start.returnAt
 const audit={deadline,remaining:deadline-Date.now(),ticks:[]}
 R.returns.push(audit)
 await snap('return-'+i)
 while(Date.now()<deadline-100){
  const [a,b]=await Promise.all([p.locator('#s-sec').textContent(),v.locator('#v-number').textContent()])
  audit.ticks.push({remaining:deadline-Date.now(),student:parseInt(a),tv:parseInt(b)})
  await delay(260)
 }
 await waitState(p,s=>s.mode==='free'&&s.zone==='class'&&s.unlocked&&s.prompt==='내 책상',10000)
 await v.locator('#v-mode').getByText('활동 중').waitFor()
 audit.afterMs=Date.now()-deadline
 const state=await h.state()
 assert.equal(state.logs.filter(r=>r.text==='내 자리로 복귀').length,i)
 assert.equal(state.logs.filter(r=>r.kind==='share').length,i)
 assert.equal(state.logs.filter(r=>r.text==='방송 보내기').length,i)
 const announced=state.logs.filter(r=>r.text.includes('10초 정리')).sort((a,b)=>b.ts-a.ts)[0]
 audit.scheduledMs=deadline-announced.ts
 assert.equal(audit.scheduledMs,10000)
 assert.ok(audit.ticks.length>4&&audit.ticks.every(k=>Math.abs(k.student-k.tv)<=1))
 await step('10초 복귀 완료',{i,afterMs:audit.afterMs})
}
async function notify(i){
 const message=i===1?'첫 시간에는 풀밭에서 나비를 만나 봐요.':'다음 시간에는 풍경을 엽서에 담아 봐요.'
 const offlineAt=ms()
 if(i===2){
   R.offline=true
   await v.context().setOffline(true)
   await delay(1200)
 }
 const start=ms()
 await send(t,message)
 await p.locator('#s-broadcast').getByText(message).waitFor()
 const studentMs=ms()-start
 if(i===2){
  R.disconnected=await v.locator('#connection').isVisible()
  R.offlineAttemptMs=ms()-offlineAt
  await v.context().setOffline(false)
  if(!R.disconnected){
    R.reconnect='기존 스트림 유지, TV 새로고침으로 재접속'
    await v.reload({waitUntil:'domcontentloaded'})
  }else R.reconnect='TV 네트워크 끊김 뒤 자동 재접속'
 }
 await v.locator('#v-bottom').getByText(message).waitFor()
 await v.locator('#connection').waitFor({state:'hidden'})
 const tvMs=ms()-start
 R.offline=false
 await snap('notice-'+i)
 await teacher(t,'clear')
 await p.locator('#s-broadcast').waitFor({state:'hidden'})
 await step('방송 확인',{i,studentMs,tvMs,reconnect:i===2?R.reconnect:undefined})
}
try{
 ;[p,t,v]=await Promise.all(roles.map(open))
 const at=ms()
 assert.equal((await h.state()).shares.length,0)
 await step('같은 학급 세 화면 연결',{at})
 for(let i=1;i<=2;i++){
   if(i===2)await waitState(p,s=>s.mode==='free')
   await dress(i)
   await notify(i)
   await display(i)
   await recall(i)
   await sample('복귀 '+i,true)
   // 뒤의 장시간 계측에 앞서 본문 탐색과 학급 연결을 분리해 기록했는지 확인한다.
   for(const role of roles){
     const l=R.links[role]
     assert.ok(l.packets.length&&l.packets.every(q=>Number.isInteger(q.rev)),role+' 학급 상태')
     if(role!=='tv')assert.deepEqual([l.navigations,l.streams.length],[1,1],role+' 본문 연결')
   }
   for(const k of ['share','recall','broadcast','clear'])assert.equal(h.calls.filter(e=>e.type===k).length,i,k)
 }
 // TV가 재접속한 뒤에도 같은 문서에서 최소 10분 동안 시계와 키 입력을 추적한다.
 const rest=ms(),end=Math.max(at+630000,rest+600000)
 for(let n=1;ms()<end;n++){
   await delay(Math.min(20000,Math.max(0,end-ms())))
   if(n%3===0){
     await press('p');await p.locator('#s-panel [data-pick=face]').waitFor()
     await press('Escape');await ready()
   }
   const s=await h.state()
   assert.deepEqual([s.mode,s.shares.length,s.pupils[0].look.hair,s.pupils[0].look.skin],['free',2,7,1])
   await sample('유지 '+n,n%9===0)
 }
 await sample('수업 종료',true)
 await snap('end')
 R.totalMs=ms()-at;R.holdMs=ms()-rest
 assert.equal(R.links.student.navigations,1);assert.equal(R.links.teacher.navigations,1)
 assert.ok(R.links.tv.streams.length>=2)
 R.analysis={}
 const kept=R.samples.slice(1)
 for(const role of roles){
   const main=R.links[role],a=kept.map(row=>row[role]),first=a[0],last=a.at(-1)
   assert.ok(main.packets.length>=8&&main.packets.every(e=>Number.isInteger(e.rev)))
   const repeated=main.packets.filter((item,i,list)=>i>0&&list[i-1].id===item.id&&item.rev<=list[i-1].rev)
   R.analysis[role]={
     retainedBytesDelta:last.JSHeapUsedSize-first.JSHeapUsedSize,
     listenerDelta:last.JSEventListeners-first.JSEventListeners,domDelta:last.dom-first.dom,
     maxRawBytes:Math.max(...a.map(r=>r.JSHeapUsedSize)),beats:last.beats-first.beats,
     statePackets:main.packets.length,duplicatesWithinStream:repeated.length,
     contextsLost:last.lost,clockChanges:role==='tv'?new Set(a.map(r=>r.clock)).size-1:undefined
   }
   assert.ok(a.every(r=>r.connected&&!r.lost&&r.visible==='visible'))
   assert.ok(last.beats-first.beats>=540)
   if(role!=='tv'){assert.equal(main.streams.length,1);assert.deepEqual(main.drops,[])}
 }
 assert.ok(R.analysis.tv.clockChanges>=9)
 assert.ok(kept.at(-1).student.keys.KeyP>=10)
 assert.equal(kept.at(-1).student.stats.textures,kept[0].student.stats.textures)
 assert.deepEqual(h.errors,[])
 R.passed=true
 await step('연속 검수 완료',{totalMs:R.totalMs})
}catch(e){
 R.failure=e.stack
 if(p)await snap('failure').catch(()=>{})
 throw e
}finally{
 R.end=new Date().toISOString()
 await save();await h.close()
}
