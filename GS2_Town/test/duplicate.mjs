// 수정 전 보존본은 node test/duplicate.mjs --baseline
// 수정 뒤 검사는 node test/one.mjs duplicate --source
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {setTimeout as delay} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const baseline=process.argv.includes('--baseline')
const flags=process.argv.slice(2)
const before='evidence/duplicate/baseline'
let isolated

async function startBaseline(){
  // 보존한 번들과 같은 시점의 서버를 한 묶음으로 사용한다. 실행 중인 학급과 포트를 공유하지 않는다.
  isolated=spawn(process.execPath,['server/main.mjs'],{
    cwd:before,windowsHide:true,env:{...process.env,GS2_PORT:'0',GS2_LOAD:'0'},stdio:['ignore','pipe','inherit']})
  let output=''
  isolated.stdout.on('data',b=>output+=b)
  for(let i=0;i<100&&!output.includes('http://127.0.0.1:');i++)await delay(100)
  process.env.GS2_URL=output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]??''
  process.env.GS2_ROOM='test'
}
try{
 if(baseline)await startBaseline()
 assert.match(process.env.GS2_URL??'',/^http:\/\/127\.0\.0\.1:\d+$/)
 assert.equal(process.env.GS2_ROOM,'test')
 const url=new URL(process.env.GS2_URL)
 assert.ok(!['5297','5300','5302','5303'].includes(url.port),'test/one.mjs 시험용 임시 포트만 사용')
 const health=await fetch(url.origin+'/api/health').then(r=>r.json())
 assert.equal(health.app,'gs2-town');assert.equal(health.dev,false)
 if(baseline)process.env.GS2_EVIDENCE='evidence/duplicate/before'
 await compare()
}finally{
 if(isolated&&isolated.exitCode===null)isolated.kill()
}

async function compare(){
 const {harness,read,waitState,follow,depart,captureBug,press,reset}=await import('./driver.mjs')
 const h=await harness('duplicate',{viewport:{width:1280,height:720}})
 const start=performance.now(),ms=()=>Math.round(performance.now()-start)
 const R={browser:h.browser.version(),baseline,source:flags.includes('--source'),start:new Date().toISOString(),
   errors:h.errors,events:[],steps:[],passed:false}
 const save=()=>h.save('duplicate',R)
 async function mark(name,details={}){
   const event={ms:ms(),name,...details}
   R.steps.push(event);console.log(name,details);await save()
 }
 const compact=async p=>{
   const s=await read(p)
   return {rev:s.rev,playing:s.playing,paused:s.paused,zone:s.zone,nav:s.nav,activity:s.activity??null,
      x:+s.hero.x.toFixed(3),z:+s.hero.z.toFixed(3),bag:s.bag,shares:s.shares,display:s.display}
 }
 async function student(id){
   const p=await h.open('student','&who=s01')
   p.on('request',r=>{
     const u=new URL(r.url())
     const blockedPost=!baseline&&id==='B'&&r.method()==='POST'&&u.pathname.startsWith('/api/')
     if(!blockedPost&&u.pathname!=='/api/event'&&(baseline||u.pathname!=='/api/field'))return
     const {type,data}=r.postDataJSON()
     R.events.push({ms:ms(),window:id,type:type??u.pathname,who:u.searchParams.get('who'),item:data?.item,zone:data?.zone,tool:data?.tool})
   })
   p.on('crash',()=>h.errors.push(id+' 화면 중단'))
   return p
 }
 // 이동, 채집, 결과 확인, 개인 전시와 공유는 실제 키 입력만 쓴다.
 async function focus(p,selector){
   await p.locator(selector).first().waitFor({timeout:9500})
   for(let n=0;n<44;n++){
     if(await p.evaluate(sel=>document.activeElement?.matches(sel)&&!document.activeElement.disabled,selector))return n
     await p.keyboard.press('Tab')
   }
   throw Error('Tab으로 도달하지 못함 '+selector)
 }
 const choose=async(p,key)=>{
   await focus(p,(key==='home'?'#s-panel ':'')+'[data-pick="'+key+'"]:not(:disabled)')
   await p.keyboard.press('Enter')
 }
 const enter=async p=>{
   await choose(p,'continue')
   return waitState(p,s=>s.playing&&s.unlocked,18000)
 }
 const waitForServer=async(pred,timeout=5000)=>{
   const limit=ms()+timeout
   do{
     const state=await h.state()
     if(pred(state))return state
     await delay(45)
   }while(ms()<limit)
   throw Error('학급 상태 대기 초과 '+pred)
 }
 const place=async()=>{
   const own=await h.state('student'),tv=await h.state('tv')
   return {private:own.me.display,bag:own.me.bag,public:tv.seats.find(q=>q.id==='s01')?.display,
     shared:own.me.shared,tv:tv.shares.map(q=>q.item),displayPosts:R.events.filter(e=>e.type==='display').length,
     sharePosts:R.events.filter(e=>e.type==='share').length}
 }
 const focusName=p=>p.evaluate(()=>document.activeElement?.dataset.pick||document.activeElement?.id||document.activeElement?.tagName)
 const snapshot=async (p,n)=>h.shot(p,n,150)
 async function blocked(p){
   await choose(p,'continue')
   await p.locator('#s-overlay').filter({hasText:'다른 창'}).waitFor()
   const alt=p.locator('#s-overlay [data-pick=other-student]')
   assert.ok(await alt.isVisible()&&await alt.isEnabled())
   assert.equal((await read(p)).playing,false)
 }
 let a,b,c,d
 try{
   if(!baseline){const teacher=await h.open('teacher');await reset(teacher);await teacher.close()}
   const clean=await h.state()
   assert.equal(clean.count,0);assert.equal(clean.shares.length,0)
   a=await student('A');await enter(a)
   b=await student('B')
   if(baseline)await enter(b)
   else{
     await blocked(b)
     await snapshot(b,'blocked')
   }
   const joined=await h.state()
   assert.equal(joined.count,5)
   assert.equal(joined.logs.filter(l=>l.text==='등교했어요').length,1)
   await mark('한별 A와 한별 B',{A:await compact(a),B:await compact(b)})
   await depart(a)
   await follow(a,49000)
   await waitState(a,s=>s.zone==='town'&&s.unlocked&&
     (baseline?s.prompt==='곤충 관찰':s.bugs.some(b=>b.species==='butterfly')))
   await mark('A만 꽃밭에 도착',{A:await compact(a),B:await compact(b)})
   await Promise.all([snapshot(a,'meadow-a'),snapshot(b,'meadow-b')])
   if(baseline){
     const since=ms()
     // 보존본에서는 두 창이 운동장과 마을의 위치를 계속 덮어써, E를 눌러도
     // 안내가 교차하는 동안은 시작 요청 자체가 없는 경우가 있다.
     let started
     for(let i=0;i<32;i++){
       await a.keyboard.press('e')
       try{
         started=await waitForServer(s=>s.logs.some(r=>r.text==='곤충 관찰 시작'),250)
         break
       }catch{}
     }
     assert.ok(started,'관찰 시작 기록')
     const startedAt=ms()
     await delay(2050)
     const later=await h.state(),A=await compact(a),B=await compact(b)
     const cancel=R.events.find(r=>r.type==='cancel')
     const fromA=started.logs.find(r=>r.text==='곤충 관찰 시작')
     const stopped=[...later.logs,...started.logs].find(r=>r.text==='곤충 관찰 정리')
     R.observation={ms:ms()-startedAt,startRequestMs:startedAt-since,
       first:started.pupils[0].activity?.item??null,server:later.pupils[0].activity?.item??null,
       canceledBy:cancel?.window??null,canceledAfterMs:stopped?stopped.ts-fromA.ts:null,
       zoneRequests:R.events.filter(r=>r.type==='zone').length,A,B}
     await mark('곤충 관찰 시작 2초 뒤',R.observation)
     await Promise.all([snapshot(a,'observe-a'),snapshot(b,'observe-b')])
     R.reproduced=cancel?.window==='B'&&!A.activity&&!later.pupils[0].activity
     await mark(R.reproduced?'수정 전 B의 자동 취소 재현':'이번 실행에서 취소 미관찰')
     // 동시 이동과 관찰 진입이 충돌한 기존판의 HTTP 409도 그대로 남긴다.
     assert.ok(R.reproduced)
     assert.deepEqual(h.errors.filter(e=>!e.includes('409 (Conflict)')),[])
     return
   }
   await captureBug(a,null,false)
   await b.keyboard.press('2')
   await b.keyboard.press('j')
   await delay(2050)
   const result=await waitState(a,q=>q.tool==='net'&&q.box.length===1&&q.bag.includes('life')&&q.paused&&!q.activity)
   assert.deepEqual(result.bag,['life'])
   assert.equal(result.box[0].species,'butterfly')
   const own=await h.state('student'),later=await h.state()
   assert.equal(own.me.field.tool,'net')
   assert.deepEqual(own.me.field.bugs.box,result.box)
   assert.deepEqual(own.me.bag,result.bag)
   assert.equal(own.me.zone,'town')
   assert.equal(own.me.activity,null)
   assert.deepEqual(later.logs.filter(r=>r.kind==='life').map(r=>[r.student,r.text]),[['s01','배추흰나비 채집']])
   assert.deepEqual(R.events.filter(e=>e.type==='tool').map(e=>[e.window,e.tool]),[['A','net']])
   assert.ok(R.events.some(e=>e.window==='A'&&e.type==='swing'))
   assert.equal(R.events.filter(e=>e.window==='B'&&e.type!=='join').length,0)
   assert.equal(R.events.some(e=>e.type==='cancel'),false)
   assert.equal((await read(b)).playing,false)
   await mark('A만 나비를 잡고 B의 입력은 차단됨',{A:await compact(a),B:await compact(b),box:result.box.length})
   await Promise.all([snapshot(a,'observe-a'),snapshot(b,'observe-b')])
   await snapshot(a,'reward')
   await choose(a,'home')
   await waitState(a,s=>s.zone==='class'&&s.prompt==='내 책상'&&s.unlocked,14000)
   await a.keyboard.press('e')
   await focus(a,'#s-panel [data-pick="put:life"]:not(:disabled)')
   await a.evaluate(()=>{
     window.duplicateKeys=[]
     for(const type of ['keydown','keyup','click'])addEventListener(type,e=>{
       if(type!=='click'&&e.code!=='Enter'&&e.code!=='Tab')return
       window.duplicateKeys.push({type,repeat:e.repeat,code:e.code,
         target:e.target.closest('[data-pick]')?.dataset.pick||
           (e.target.matches('[data-desk-focus]')?'desk-focus':e.target.id||e.target.tagName)})
     },true)
   })
   const trace=[]
   await a.keyboard.down('Enter')
   try{
     await waitState(a,s=>s.display==='life')
     await delay(100)
     trace.push({when:'배치 직후',focus:await focusName(a)})
     for(let i=0;i<6;i++){await a.keyboard.down('Enter');await delay(65)}
     trace.push({when:'반복 입력',focus:await focusName(a),state:await place()})
   }finally{await a.keyboard.up('Enter')}
   await delay(370);await a.keyboard.press('Enter');await delay(290)
   trace.push({when:'뗀 뒤 다시 누르기',focus:await focusName(a),state:await place()})
   R.keys=await a.evaluate(()=>window.duplicateKeys)
   await mark('책상 개인 전시 포커스 보호',{trace})
   const privateOnly={private:'life',bag:['life'],public:null,shared:[],tv:[],displayPosts:1,sharePosts:0}
   for(const item of trace.slice(1))assert.deepEqual(item.state,privateOnly)
   assert.equal(R.keys.filter(e=>e.type==='keydown'&&e.repeat&&e.code==='Enter').length,6)
   assert.equal(await a.locator('#s-overlay').isVisible(),true)
   await snapshot(a,'private')
   const tabs=await focus(a,'#s-panel [data-pick=share]:not(:disabled)')
   assert.ok(tabs>0,'명시적인 Tab 이동이 있어야 한다')
   await a.keyboard.press('Enter')
   await waitState(a,s=>s.shares===1&&s.display==='life')
   await delay(160)
   const shared={...privateOnly,public:'life',shared:['life'],tv:['life'],sharePosts:1}
   R.keys=await a.evaluate(()=>window.duplicateKeys)
   assert.deepEqual(await place(),shared)
   assert.equal((await read(b)).playing,false)
   assert.equal(R.events.filter(e=>e.window==='B'&&e.type!=='join').length,0)
   await snapshot(a,'shared')
   await mark('Tab으로 반에 공유 선택',{tabs,shared})
   await a.close()
   const closing=ms()
   await delay(5750)
   assert.equal((await read(b)).playing,false)
   await b.locator('#s-overlay').waitFor({state:'hidden',timeout:4000})
   assert.equal(await focusName(b),'continue')
   await snapshot(b,'resume-ready')
   const enteredAt=ms()
   const resumed=await enter(b)
   const waited=enteredAt-closing
   assert.ok(waited>=5500)
   assert.deepEqual(resumed.bag,['life']);assert.equal(resumed.shares,1)
   assert.deepEqual(await place(),shared)
   await b.keyboard.press('b');await b.locator('#s-panel').waitFor()
   await snapshot(b,'restored-bag')
   await b.keyboard.press('Escape')
   await waitState(b,s=>s.unlocked)
   await press(b,'s',480)
   const after=await compact(b)
   const walked=Math.hypot(after.x-resumed.hero.x,after.z-resumed.hero.z)
   assert.ok(walked>.35,'다시 들어온 B의 키보드 이동')
   await snapshot(b,'restored-control')
   await mark('5.5초 이후 B가 직접 이어하기',{waited,walked,after})
   // 이번에는 접속 해제 대기 시간 안에 창을 옮긴다. 접속 타이머가 만료된
   // 뒤에도 새 창이 활동을 계속하는지, 이름을 바꾸면 둘이 따로 놀 수 있는지 본다.
   c=await student('C');await blocked(c)
   await b.close()
   const closedB=ms()
   await delay(230)
   await choose(c,'retry-join')
   const immediate=await waitState(c,s=>s.unlocked&&s.playing)
   const retryMs=ms()-closedB
   assert.ok(retryMs<5500)
   assert.deepEqual(immediate.bag,['life']);assert.equal(immediate.shares,1)
   assert.deepEqual(await place(),shared)
   await mark('5.5초 이내 다른 창에서 바로 이어하기',{retryMs})
   d=await student('D');await blocked(d)
   await choose(d,'other-student')
   await d.waitForURL(u=>u.searchParams.get('who')==='s06'&&u.searchParams.get('room')==='test')
   await d.waitForFunction(()=>!!window.__gs2,{},{timeout:15000})
   const peer=await enter(d)
   assert.deepEqual(peer.bag,[])
   assert.equal(peer.display,null)
   assert.ok(R.events.some(e=>e.type==='join'&&e.window==='D'&&e.who==='s06'))
   await snapshot(d,'other-student')
   await delay(Math.max(0,5900-(ms()-closedB)))
   const oldPos=await compact(c)
   await press(c,'w',470)
   const newPos=await compact(c)
   const moved=Math.hypot(newPos.x-oldPos.x,newPos.z-oldPos.z)
   assert.ok(newPos.playing&&moved>.35,'이전 창의 접속 만료 시점 뒤 키보드 이동 유지')
   assert.deepEqual(await place(),shared)
   assert.equal((await h.state()).count,6)
   await mark('다른 학생으로 변경하고 함께 등교',{C:newPos,D:await compact(d),moved})
   const state=await h.state()
   assert.equal(state.shares.length,1)
   assert.equal(state.logs.filter(q=>q.text==='배추흰나비 채집').length,1)
   assert.equal(state.logs.filter(q=>q.kind==='life').length,1)
   assert.deepEqual(h.errors,[])
   R.passed=true
 }catch(e){
   R.failure=e.stack
   await Promise.allSettled([a,b,c,d].map((p,i)=>p&&!p.isClosed()?snapshot(p,'failure-'+'abcd'[i]):null))
   throw e
 }finally{
   R.durationMs=ms()
   R.end=new Date().toISOString()
   if(a&&!a.isClosed())R.keys=await a.evaluate(()=>window.duplicateKeys).catch(()=>R.keys)
   if(baseline)R.passed=!R.failure&&!!R.reproduced
   await save();await h.close()
 }
}
