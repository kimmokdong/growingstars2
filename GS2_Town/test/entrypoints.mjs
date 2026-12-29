import assert from 'node:assert/strict'
import {base,harness,reset,quick,teacher,waitState,btn,delay} from './driver.mjs'
import {send} from './classroom.mjs'
const h=await harness('launch',{viewport:{width:1280,height:720}})
const summary={version:h.browser.version(),checks:[],urls:[],sizes:[]}
const check=(ok,label)=>{assert.ok(ok,label);summary.checks.push(label);console.log(label)}
try{
 const shell=await h.open('')
 const urls=await shell.locator('.launch-links a').evaluateAll(list=>list.map(l=>l.href))
 summary.urls=urls
 check(['student','teacher','tv'].every(n=>urls.includes(base+'/'+n+'?room=stars')),'실행 도구에 저장 학급의 학생·교사·TV 주소 표시')
 await shell.locator('#more').click()
 const demo=await shell.locator('.demo-links a').evaluateAll(list=>list.map(l=>l.href))
 check(['student','teacher','tv'].every(n=>demo.includes(base+'/'+n)),'시연반에 기존 학생·교사·TV 주소 표시')
 await shell.keyboard.press('Escape')
 await h.shot(shell,'hub')
 const t=await h.open('teacher');await reset(t)
 const v=await h.open('tv','',{viewport:{width:1920,height:1080}})
 await v.locator('#v-full').click()
 await v.waitForFunction(()=>!!document.fullscreenElement)
 check(await v.evaluate(()=>document.fullscreenElement===document.documentElement),'전체 화면 버튼으로 Chrome 전체 화면 진입')
 await h.shot(v,'tv-fullscreen',650)
 await v.locator('#v-full').click()
 await v.waitForFunction(()=>!document.fullscreenElement)
 check((await h.state()).count===0,'학생 없이 교실 TV·교사 도구 동시 구동')
 const p=await h.open('student')
 const msg='오늘은 교실 뒤 전시대를 살펴보세요. 작은 발견도 함께 나누어요.'
 await send(t,msg)
 await v.locator('#v-bottom').getByText(msg).waitFor()
 await h.shot(v,'tv-message')
 await h.shot(p,'entrance-message')
 await quick(p)
 await p.locator('#s-broadcast:visible').getByText(msg).waitFor()
 check((await h.state()).count===5,'등교 전 방송을 학생이 직접 입장하며 수신')
 const flat=await h.open('tv','&flat=1')
 await flat.locator('#v-flat span').first().waitFor()
 check(await flat.locator('#v-flat > span').count()===24,'교실 TV의 저사양 좌석도 24칸')
 await h.shot(flat,'tv-flat')
 await teacher(t,'clear');await flat.close()
 const a=await h.read(p)
 await p.keyboard.down('d')
 await delay(230)
 const dispatch=await p.context().newCDPSession(p)
 await dispatch.send('Emulation.setFocusEmulationEnabled',{enabled:false})
 // 실제 브라우저 포커스가 다른 탭으로 넘어갈 때 입력이 남지 않는지 확인한다.
 const other=await h.browser.newPage()
 await other.bringToFront()
 await delay(180)
 const b=await h.read(p)
 await delay(400)
 const c=await h.read(p)
 await p.keyboard.up('d');await other.close();await p.bringToFront()
 let delta=Math.hypot(b.hero.x-c.hero.x,b.hero.z-c.hero.z)
 if(delta>.02){
   await p.keyboard.down('s')
   await delay(150)
   await p.evaluate(()=>window.dispatchEvent(new Event('blur')))
   await delay(230);const x=await h.read(p)
   await delay(200);const y=await h.read(p)
   await p.keyboard.up('s')
   delta=Math.hypot(x.hero.x-y.hero.x,x.hero.z-y.hero.z)
   summary.simulatedBlur=true
 }
 check(delta<.02&&Math.hypot(a.hero.x-b.hero.x,a.hero.z-b.hero.z)>.08,'포커스를 잃으면 이동 입력 해제')
 await p.keyboard.press('Home')
 await waitState(p,q=>q.zone==='class'&&q.prompt==='내 책상')
 for(const [width,height] of [[1280,720],[1366,768],[1024,768]]){
   const measurements={}
   for(const [page,name] of [[p,'학생'],[t,'교사'],[v,'TV']]){
     await page.setViewportSize({width,height});await delay(240)
     measurements[name]=await page.evaluate(()=>({
       width:innerWidth,height:innerHeight,
       extraWidth:document.documentElement.scrollWidth-innerWidth,
       extraHeight:document.documentElement.scrollHeight-innerHeight,
       clipped:[...document.querySelectorAll('button')].filter(el=>el.offsetWidth&&el.scrollWidth>el.clientWidth+4&&getComputedStyle(el).overflow==='hidden').map(el=>el.textContent.trim().slice(0,22))
     }))
   }
   summary.sizes.push(measurements)
   check(Object.values(measurements).every(d=>d.extraWidth===0&&!d.clipped.length)&&measurements.TV.extraHeight===0,'학생·교사·TV '+width+'×'+height+' 가로 잘림 없음')
 }
 await h.shot(t,'teacher-tablet')
 await h.shot(v,'tv-tablet')
 await h.shot(p,'student-tablet')
 await teacher(t,'recall');await waitState(p,q=>q.mode==='recall')
 await teacher(t,'keep');await waitState(p,q=>q.mode==='free')
 check((await h.state('tv')).returnAt===0,'교실로 모이기 취소 시 화면과 새 활동 허용 복원')
 check(!h.errors.length,'진입과 세 화면 전환 중 브라우저 오류 없음')
}finally{await h.save('launch',summary);await h.close()}
