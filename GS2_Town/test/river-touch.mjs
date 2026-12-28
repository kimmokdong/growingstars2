import {harness,reset,waitState,read,teacher,submit,delay} from './driver.mjs'
import assert from 'node:assert/strict'
const h=await harness('river-touch',{hasTouch:true,isMobile:true,viewport:{width:1024,height:768},deviceScaleFactor:1})
const {open,shot,state,save}=h
let p,cdp
const results={device:'Chrome 태블릿 터치 에뮬레이션',ui:[]}
const tap=css=>p.locator(css+':visible').first().tap()
const pick=id=>tap('[data-pick="'+id+'"]')
const pos=async css=>{
 const b=await p.locator(css).boundingBox()
 assert.ok(b,'터치 위치 '+css)
 return {x:b.x+b.width/2,y:b.y+b.height/2,force:.58,radiusX:5,radiusY:5,id:1}
}
const touch=(type,points=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points})
const down=async(css='#s-interact')=>touch('touchStart',[await pos(css)])
const up=()=>touch('touchEnd')
async function follow(){
 await waitState(p,q=>q.path.length&&q.unlocked)
 await down('#s-follow')
 try{await waitState(p,q=>!q.path.length&&q.unlocked,41000)}finally{await up()}
 await delay(150)
}
const phase=(name,ms=7600)=>waitState(p,q=>q.trial?.phase===name,ms)
const aim=async()=>{
 const from=(await read(p)).hero
 await tap('#s-interact')
 const s=await phase('aim')
 const ready=s.trial.entry
 assert.ok(ready.ready)
 assert.ok(Math.hypot(ready.from.x-from.x,ready.from.z-from.z)<.001)
 assert.ok(Math.hypot(ready.to.x-s.hero.x,ready.to.z-s.hero.z)<.009)
 assert.equal(await p.locator('[data-pick="begin:fish"]:visible').count(),0)
 results.entry=ready
}
async function inspect(name){
 await delay(225)
 await shot(p,name,80)
 const data=await p.evaluate(()=>{
   const rect=sel=>{const a=document.querySelector(sel),r=a?.getBoundingClientRect()
     return a&&r&&!a.hidden&&r.width>0&&r.height>0?{l:r.left,r:r.right,t:r.top,b:r.bottom}:null}
   const keys=['#s-interact','.river-gauge','#s-hint','#s-broadcast','#s-home','#s-profile','#s-stick','#s-stop']
   const all=keys.map(key=>({key,r:rect(key)})).filter(k=>k.r)
   const failures=[]
   const gauge=document.querySelector('.river-gauge')
   if(gauge&&gauge.scrollWidth>gauge.clientWidth+4)failures.push('낚시 안내문 너비')
   for(const [i,a]of all.entries()){
     const r=a.r
     if(r.t<-.5||r.b>innerHeight+1||r.l<-.5||r.r>innerWidth+1)failures.push('화면 밖 '+a.key)
     for(const {key,r:q} of all.slice(i+1)){
       if(Math.min(r.r,q.r)-Math.max(r.l,q.l)>5&&Math.min(r.b,q.b)-Math.max(r.t,q.t)>5)failures.push(a.key+' / '+key)
     }
   }
   return {width:innerWidth,height:innerHeight,failures,all}
 })
 results.ui.push({name,...data})
 if(data.failures.length)console.log(name,data.failures)
}
try{
 const t=await open('teacher','',{viewport:{width:1280,height:720},isMobile:false,hasTouch:false})
 await reset(t)
 const tv=await open('tv','',{isMobile:false,hasTouch:false})
 p=await open('student')
 cdp=await p.context().newCDPSession(p)
 await pick('continue');await waitState(p,q=>q.unlocked)
 await tap('[data-action=map]');await pick('go:fish')
 await follow();await tap('#s-interact')
 await waitState(p,q=>q.unlocked&&q.zone==='hall')
 await follow();await tap('#s-interact')
 await waitState(p,q=>q.unlocked&&q.zone==='yard',17800)
 await follow();await tap('#s-interact')
 await pick('ride:bus4')
 await follow()
 await waitState(p,q=>q.point==='water')
 await aim()
 await inspect('wide')
 // 방송이 열려도 입질 안내와 실제 터치 버튼이 같이 보인다.
 await teacher(t,'broadcast')
 await t.locator('#t-dialog [name=text]').fill('탐험을 마치면 우리 반의 전시관에서 친구들이 이번에 발견한 물고기를 관찰해 보세요. 2교시 준비물은 색연필과 스케치북입니다.')
 await submit(t)
 await p.locator('#s-broadcast').waitFor()
 for(const [width,height] of [[1024,768],[768,1024],[844,390],[1280,720],[1024,600]]){
   await p.setViewportSize({width,height})
   await inspect('notice-'+width+'-'+height)
 }
 await teacher(t,'clear')
 await p.setViewportSize({width:768,height:1024})
 await inspect('portrait')
 await tap('[data-pool="1"]')
 assert.equal((await read(p)).trial.fish,'sunny')
 await tap('#s-interact');await phase('bite')
 await down();await phase('reel')
 await delay(148);await touch('touchCancel')
 await waitState(p,q=>q.trial?.phase==='reel'&&!q.trial.held)
 results.cancel=true
 let hold=false,turn=false,released=0
 const began=Date.now()
 try{
   for(;;){
     const c=(await read(p)).trial
     if(c.phase==='watch')break
     if(Date.now()-began>24000||c.phase!=='reel')throw Error('감기 '+JSON.stringify(c))
     const need=!c.resist&&c.tension<.84
     if(need!==hold){if(need)await down();else {await up();released++};hold=need}
     if(!turn&&c.resist){
       await shot(p,'resist',40)
       await p.setViewportSize({width:1024,height:768})
       turn=true
     }
     await delay(55)
   }
 }finally{if(hold)await up()}
 assert.ok(turn&&released>0)
 results.fingerLifts=released
 await waitState(p,q=>q.trial.show&&q.trial.age>1.45)
 await inspect('watch')
 await tap('#s-interact')
 const caught=await waitState(p,q=>!q.activity&&q.unlocked&&q.bag.includes('fish'))
 assert.equal(caught.catchBook.sunny.count,1)
 assert.equal(caught.paused,false)
 await p.locator('#s-receipt').waitFor()
 await shot(p,'receipt')
 await tap('#s-receipt')
 await waitState(p,q=>q.paused)
 results.receipt=true
 await shot(p,'report')
 await pick('journal')
 await pick('specimen:fish-sunny')
 const model='[data-specimen="fish-sunny"][data-ready=yes]'
 await p.locator(model).waitFor()
 await shot(p,'model',360)
 const v=await pos(model)
 await down(model)
 for(let i=1;i<=8;i++){
   await touch('touchMove',[{...v,x:v.x+i*11,y:v.y+i*3}])
   await delay(26)
 }
 await up()
 await pick('motion')
 await shot(p,'model-turned',290)
 assert.equal((await read(p)).paused,true)
 await pick('backbook')
 assert.equal(await p.locator(model).count(),0)
 results.modelDrag=true
 await pick('close')
 const standing=(await read(p)).hero
 await tap('#s-interact')
 await phase('prepare')
 await tap('#s-interact')
 const waiting=await phase('wait')
 assert.equal(waiting.trial.tries,1)
 assert.ok(Math.hypot(standing.x-waiting.hero.x,standing.z-waiting.hero.z)<.001)
 results.secondTap=true
 await t.locator('[data-do="toggle"][data-val="fish"]').click()
 const back=await waitState(p,q=>!q.activity&&q.unlocked)
 assert.ok(Math.hypot(standing.x-back.hero.x,standing.z-back.hero.z)<.001)
 assert.equal((await state('tv')).doing.fish,0)
 assert.equal(await p.locator('.river-gauge').count(),0)
 results.teacherClose=true
 await shot(p,'closed')
 await t.locator('[data-do="toggle"][data-val="fish"]').click()
 await waitState(p,q=>q.prompt==='낚시하기')
 await tap('#s-home')
 await waitState(p,q=>q.unlocked&&q.prompt==='내 책상')
 await tap('#s-interact');await pick('put:fish');await pick('share')
 await waitState(p,q=>q.shares===1)
 assert.equal((await state('tv')).shares[0].fish,'sunny')
 await shot(tv,'fish-tv');await shot(p,'desk')
 await save('results',results)
 assert.deepEqual(results.ui.flatMap(r=>r.failures.map(f=>[r.name,f])),[])
 assert.deepEqual(h.errors,[])
 console.log('터치 경로 · 셔틀 · 찌 · 물고기 · 전시 · 교사 중단, 화면 배치',results.ui.length,'회 통과')
}catch(e){
 if(p){await shot(p,'issue');await save('stopped',{results,s:await read(p)})}
 throw e
}finally{await h.close()}
