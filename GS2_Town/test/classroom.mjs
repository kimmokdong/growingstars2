import {harness,reset,quick,follow,depart,choose,walk,btn,read,waitState,delay,press,screenDir,hold,teacher,submit,captureBug,displayItem} from './driver.mjs'
import assert from 'node:assert/strict'
export const ed=(p,a)=>p.locator('.gsav [data-act="'+a+'"]')
export const part=(p,a)=>p.locator('.gsav [data-tab="'+a+'"]')
export const pick=(p,i)=>p.locator('.gsav [data-act=item][data-id="'+i+'"]')
export async function editorReady(p){
 await p.locator('.gsav[data-ready=yes]').waitFor({timeout:14000})
 await p.waitForTimeout(200)
}
export async function keyButton(p,selector){
 await p.locator(selector).first().waitFor()
 for(let i=0;i<58;i++){
  if(await p.evaluate(q=>document.activeElement?.matches(q),selector)){
    await p.keyboard.press('Enter');return
  }
  if(selector.startsWith('[data-tab')&&await p.evaluate(()=>document.activeElement?.hasAttribute('data-tab')))await p.keyboard.press('ArrowRight')
  else await p.keyboard.press('Tab')
 }
 throw Error('키보드로 선택 못함 '+selector)
}
export async function first(p,shot){
 const snap=(name,ms=260)=>shot?shot(p,name,ms):delay(ms)
 await keyButton(p,'[data-pick=first]')
 await keyButton(p,'[data-pick=setup]')
 await editorReady(p);await snap('face')
 await p.keyboard.press('q');await snap('angle',500)
 await p.keyboard.press('r')
 await keyButton(p,'[data-tab=hair]')
 await keyButton(p,'[data-act=item][tabindex="0"]')
 await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter')
 await snap('hair')
 await keyButton(p,'[data-act=next]')
 await part(p,'top').waitFor()
 await snap('outfit',670)
 await keyButton(p,'[data-tab=bag]');await keyButton(p,'[data-act=item][tabindex="0"]')
 await p.keyboard.press('ArrowRight');await p.keyboard.press('Enter')
 await keyButton(p,'[data-act=rear]');await snap('outfit-back',660)
 await keyButton(p,'[data-act=next]')
 await p.getByRole('button',{name:'교실 둘러보기'}).waitFor()
 await p.keyboard.press('Enter')
 const a=await waitState(p,s=>s.unlocked&&s.playing)
 assert.equal(a.look.skin,1);assert.notEqual(a.look.hair,0);assert.notEqual(a.look.bag,0)
 return a
}
export async function send(t,text){
 await teacher(t,'broadcast')
 await t.locator('[name=text]').fill(text)
 await submit(t)
}
export async function free(t,mins=10){
 await teacher(t,'free')
 await t.locator('[name=minutes]').fill(String(mins))
 await submit(t)
 await t.locator('#t-dialog').waitFor({state:'hidden'})
}
export async function inspectTV(p){
 const cdp=await p.context().newCDPSession(p)
 const packets=[]
 cdp.on('Network.eventSourceMessageReceived',event=>{packets.push(event.data)})
 await cdp.send('Network.enable')
 return packets
}
export async function classroom(){
 const h=await harness('classroom')
 const {open,shot,read,state}=h
 const report={browser:h.browser.version(),checks:[],errors:h.errors}
 const mark=(ok,text)=>{assert.ok(ok,text);report.checks.push(text);console.log('✓',text)}
 let p,t,v
 try{
   t=await open('teacher')
   await reset(t)
   v=await open('tv')
   const packets=await inspectTV(v)
   await v.reload()
   await v.locator('#v-room').waitFor()
   p=await open('student')
   await shot(v,'tv-home',620)
   const before=await state()
   mark(before.count===0&&before.logs.length===0,'첫 등교 전 0명, 자동 활동 없음')
   await shot(p,'title')
   const a=await first(p,shot)
   mark(a.peers.length===4,'키보드로 얼굴/착장 편집해 등교, 친구 네 명')
   await shot(p,'class',360);await shot(t,'teacher')
   const q='오늘은 교실 뒤 전시대를 살펴보세요.'
   await teacher(t,'broadcast');await t.locator('[name=text]').fill(q)
   await shot(t,'broadcast-preview')
   const start=Date.now();await submit(t)
   await Promise.all([p.locator('#s-broadcast').getByText(q).waitFor(),v.locator('#v-bottom').getByText(q).waitFor()])
   report.broadcastMs=Date.now()-start;mark(report.broadcastMs<1200,'학생·TV 방송 안내 수신')
   await Promise.all([shot(p,'student-broadcast'),shot(t,'teacher-broadcast'),shot(v,'tv-broadcast')])
   const token='교사메모만확인_60486'
   await t.locator('[data-do=seat][data-val=s01]').click()
   await t.locator('[name=role]').fill('식물 돌보기')
   await t.locator('[name=checked]').check()
   await t.locator('[name=memo]').fill(token)
   await submit(t)
   await waitState(p,s=>s.checked&&s.role==='식물 돌보기')
   await p.keyboard.press('p');await shot(p,'profile',420)
   await p.keyboard.press('Escape')
   mark((await state()).pupils[0].note===token,'역할 확인 및 개인 메모 설정')
   await v.reload()
   await v.locator('#v-bottom').getByText(q).waitFor()
   mark(packets.length>=3&&!packets.join('').includes(token)&&!JSON.stringify(await state('tv')).includes(token)&&!JSON.stringify(await state('student')).includes(token)&&!(await v.locator('body').innerText()).includes(token),'교사 메모가 실제 TV 전송·공개 상태·화면에 없음')
   report.tvPackets=packets.length
   await teacher(t,'clear')
   await free(t,10)
   await shot(v,'tv-free')
   const travel=Date.now()
   await depart(p,shot)
   const filming=!!process.env.GS2_FILM
   const finish=filming?await (await import('./record.mjs')).recordTrio(p,t,v,h.out+'/share-live'):null
   await follow(p,23500)
   report.meadowMs=Date.now()-travel
   await captureBug(p,shot,true)
   if(filming)await delay(1470)
   await keyButton(p,'#s-panel [data-pick=home]')
   await waitState(p,s=>s.zone==='class'&&s.unlocked&&s.prompt==='내 책상')
   await p.keyboard.press('e')
   await keyButton(p,'[data-pick="put:life"]')
   await waitState(p,s=>s.display==='life')
   await shot(p,'personal',470);await shot(v,'tv-before')
   if(filming)await delay(1220)
   const tvBefore=await state('tv')
   mark(!tvBefore.shares.length&&!tvBefore.seats.find(p=>p.id==='s01').display,'공개 전 개인 전시물은 TV에 미전송')
   const now=Date.now()
   await keyButton(p,'[data-pick=share]')
   await waitState(p,s=>s.shares===1)
   await v.locator('#v-goal').getByText('1/4').waitFor({timeout:2000}).catch(()=>{})
   await t.locator('#t-feed').getByText('반 전시에 공유',{exact:false}).first().waitFor()
   report.shareMs=Date.now()-now
   await Promise.all([shot(p,'share-student',250),shot(v,'share-tv',250),shot(t,'share-teacher',250)])
   mark((await state('tv')).shares.length===1,'학생 키보드 조작으로 귀환·책상·반 공유')
   if(finish){await delay(2350);await finish()}
   await p.keyboard.press('Escape')
   await teacher(t,'swap')
   await t.locator('[data-do=seat][data-val=s01]').click()
   await t.locator('[data-do=seat][data-val=s10]').click()
   await shot(t,'seat-preview');await submit(t)
   await waitState(p,s=>s.at===9)
   await shot(p,'seat-after',220)
   mark((await state('tv')).seats[9].display==='life','책상과 기념품 이동')
   await t.locator('#t-layout').selectOption('groups')
   await waitState(p,s=>s.prompt==='내 책상')
   await shot(p,'groups',225);await shot(v,'tv-groups')
   await p.keyboard.press('e');await btn(p,'sit')
   await waitState(p,s=>s.hero.sit===true)
   await shot(p,'seated')
   await teacher(t,'recall')
   await waitState(p,s=>s.mode==='recall')
   await Promise.all([shot(p,'recall-student'),shot(t,'recall-teacher'),shot(v,'recall-tv')])
   await waitState(p,s=>s.mode==='lesson'&&!s.hero.sit&&s.zone==='class',13000)
   await v.reload();await v.locator('#v-mode').getByText('수업 중').waitFor()
   await shot(v,'lesson-reopened')
   mark((await state()).mode==='lesson','앉은 상태 10초 복귀, TV 재연결 일치')
   await free(t,5)
   await waitState(p,s=>s.mode==='free')
   const prev=await read(p)
   await p.keyboard.press('p');await btn(p,'face');await editorReady(p)
   await part(p,'eyes').click();await pick(p,2).click()
   await p.keyboard.press('Escape');await p.keyboard.press('Escape')
   mark(JSON.stringify((await read(p)).look)===JSON.stringify(prev.look),'외모 편집 취소 복구')
   await p.keyboard.press('b');await btn(p,'outfit');await editorReady(p)
   await part(p,'shoes').click();await pick(p,2).click();await ed(p,'next').click()
   const changed=await waitState(p,s=>s.look.shoes===2&&!s.editor)
   mark(JSON.stringify({...changed.look,shoes:prev.look.shoes})===JSON.stringify(prev.look),'신발만 변경')
   await p.reload();await quick(p)
   const reopened=await read(p)
   mark(reopened.look.shoes===2&&reopened.at===9&&reopened.shares===1&&reopened.display==='life','학생 재연결 시 착장·좌석·반 공유 보존')
   await p.keyboard.press('p');await shot(p,'rejoined',540);await p.keyboard.press('Escape')
   // 동네를 미리 불러오는 동안 한 번 늘어나는 텍스처를 가방의 자원으로 세지 않는다.
   await waitState(p,s=>s.townProgress===100,40000);await delay(1500)
   const stats=[]
   for(let i=0;i<20;i++){
     await p.keyboard.press('b')
     await p.locator('#s-panel .s-bag').waitFor()
     await p.keyboard.press('Escape')
     stats.push((await read(p)).stats)
   }
   report.bag20=stats
   mark(stats.at(-1).geo<=stats[2].geo+1&&stats.at(-1).textures<=stats[2].textures+1,'가방 20회 반복 리소스')
   await t.locator('#t-student').selectOption('s01')
   await t.locator('#t-kind').selectOption('life')
   await t.locator('.t-entry').first().click();await shot(t,'log-detail')
   mark((await t.locator('.t-entry').count())===1&&(await t.locator('.t-entry').innerText()).includes('배추흰나비 채집'),'활동 필터와 상세 기록')
   mark(!h.errors.length,'브라우저 오류 없음')
 }catch(e){
   report.failure=e.message
   if(p){await shot(p,'failure');console.log(JSON.stringify(await read(p)).slice(0,1060))}
   if(t)await shot(t,'failure-t')
   throw e
 }finally{
   await h.save('results',report);await h.close()
 }
}
if(process.argv[1].endsWith('classroom.mjs'))await classroom()
