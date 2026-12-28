// node test/one.mjs field-open --stable. 별도 시험 서버에서 태블릿 입력과 자유 필드 진입·이탈을 확인한다.
import assert from 'node:assert/strict'
import {camera} from './tour-clip.mjs'
const film=camera()
import {gameCrossings,gateWalks} from '../src/town/crossings.ts'
import {landmarks} from '../src/town/map.ts'
const separate=process.argv.includes('--stable')||process.argv.includes('--source')
if(!separate){process.env.GS2_URL??='http://127.0.0.1:5304';process.env.GS2_ROOM='test2'}
process.env.GS2_EVIDENCE??=separate?'evidence/renewal/field-stable':'evidence/renewal/field-open'
const {base,room,harness,quick,read,depart,choose,follow,hold,screenDir,walk,waitState,delay}=await import('./driver.mjs')
const origin=new URL(base)
if(separate)assert.ok(process.env.GS2_ROOM==='test'&&room==='test'&&origin.hostname==='127.0.0.1'&&origin.protocol==='http:'&&+origin.port>5500)
else assert.equal(base,'http://127.0.0.1:5304')
const health=await (await fetch(base+'/api/health')).json()
assert.ok(health.app==='gs2-town'&&health.dev===!separate&&health.port===+origin.port)
const state=async()=>fetch(base+'/api/state?as=teacher&room='+room).then(r=>r.json())
const initial=await state()
assert.ok(initial.mode==='free'&&!initial.count&&['life','battle','quest'].every(id=>initial.enabled[id]),'다른 활동이 없는 독립 시험방에서만 실행합니다.')
const h=await harness('renewal/field-open')
const p=await h.browser.newPage({viewport:{width:1024,height:768},hasTouch:true,isMobile:true,deviceScaleFactor:1})
const cdp=await p.context().newCDPSession(p)
const report={browser:h.browser.version(),viewport:p.viewportSize(),device:'Chrome 태블릿 터치 에뮬레이션 + 키보드',health,room,errors:h.errors,activities:[],passed:false}
p.setDefaultTimeout(6800)
if(health.dev)await p.routeWebSocket(url=>url.host===new URL(base).host,()=>{})
p.on('pageerror',e=>h.errors.push(e.message))
p.on('console',m=>{if(m.type()==='error')h.errors.push(m.text().slice(0,180))})
p.on('request',r=>{
 if(!r.url().includes('/api/event'))return
 const {type,data}=r.postDataJSON()
 h.calls.push({time:Date.now(),type,site:data?.site,zone:data?.zone,item:data?.item})
})
const same=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const point=h=>({x:h.x,z:h.z})
const wait=(fn,ms=7000)=>waitState(p,fn,ms)
const shot=(name,ms=35)=>h.shot(p,name,ms)
const key=k=>p.keyboard.press(k)
const tap=css=>p.locator(css).tap()
const go=([x,z])=>walk(p,{x,z},.29,15000)
const touch=(type,touchPoints=[])=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
let heldStick
async function stick(x,z){
 const box=await p.locator('#s-stick').boundingBox()
 assert.ok(box&&box.width>=70)
 const at={x:box.x+box.width*.5,y:box.y+box.height*.5,radiusX:5,radiusY:5,force:.58,id:1}
 const scale=box.width*.41/Math.hypot(x-z,x+z)
 heldStick={...at,x:at.x+(x-z)*scale,y:at.y+(x+z)*scale}
 await touch('touchStart',[at]);await touch('touchMove',[heldStick])
 return ()=>touch('touchEnd')
}
async function withKeys(keys,fn){
 const release=await hold(p,keys)
 try{return await fn()}finally{await release()}
}
// 학생의 공개 검사용 읽기 값과 실제 표시 영역만 기록한다. 이동 및 위치를 주입하지 않는다.
async function monitor(){
 await p.evaluate(()=>{
  const samples=[],flags={shown:0,overlap:0,hidden:0},frame=()=>{
   const q=window.__gs2.read()
   const {x,z}=q.hero
   const flag=document.getElementById('s-spotmark')
   if(q.field.crossing){
    if(flag.hidden)flags.hidden++
    else {
     flags.shown++
     const r=flag.getBoundingClientRect()
     if(['s-top-left','s-top-right','s-minimap','s-helpbox'].some(id=>{
       const u=document.getElementById(id).getBoundingClientRect()
       return u.width&&u.height&&r.left<u.right&&r.right>u.left&&r.top<u.bottom&&r.bottom>u.top
     }))flags.overlap++
    }
   }
   samples.push({x,z,zone:q.zone,item:q.activity??'',phase:q.trial?.phase,action:q.hero.action,paused:q.paused,anchor:q.field.anchor,
    overlay:!document.getElementById('s-overlay').hidden,transfer:q.transfers.length,at:Math.round(performance.now())})
   loop=requestAnimationFrame(frame)
  }
  let loop=requestAnimationFrame(frame)
  window.finishWalkSample=()=>{cancelAnimationFrame(loop);return {samples,flags}}
 })
}
async function stopMonitor(){
 return p.evaluate(()=>{const sample=window.finishWalkSample();delete window.finishWalkSample;return sample})
}
async function flags(){
 await withKeys(['Space'],()=>wait(s=>s.hero.x>54.6,22000))
 await delay(150)
 await go([56.7,-1.8]);await go(gateWalks[0][0]);await go(gameCrossings[0].a)
 await go(gameCrossings[0].b);await go([71.56,-13.36])
 await withKeys(['a','w'],()=>wait(s=>s.prompt==='횡단보도 안내'))
 await key('e')
 await wait(s=>s.field.crossing&&s.path.length)
 await monitor()
 await withKeys(['Space'],async()=>{
  await wait(s=>s.hero.x<67.81&&s.field.crossing)
  await shot('crossing-hud',0)
  await wait(s=>!s.field.crossing&&s.nav==='life')
 })
 const {flags}=await stopMonitor()
 report.flags=flags
 assert.equal(flags.overlap,0,'횡단보도 표식이 학생 정보나 지도 위에 겹침')
 assert.ok(flags.shown&&flags.hidden,'사용 가능한 공간에서만 깃발을 표시')
}
async function enter(item){
 const site=landmarks.find(q=>q.id===item)
 if((await read(p)).nav!==item)await choose(p,item)
 await follow(p,51000)
 const at=await wait(q=>q.unlocked&&(item==='battle'?q.field.foes.enemies.length===4:q.point===item))
 const entry={item,site:point(site),start:point(at.hero),events:h.calls.length}
 report.activities.push(entry)
 assert.ok(!at.activity&&!at.field.anchor&&!at.paused&&at.zone==='town')
 await film.begin(p,item)
 await shot(item+'-near')
 await monitor()
 if(item==='life')await key('e')
 else await tap(item==='quest'?'#s-interact':'#s-attack')
 const joined=await wait(s=>s.unlocked&&(item==='battle'?s.field.foes.attacks>at.field.foes.attacks:s.activity===item))
 entry.entered=point(joined.hero)
 assert.ok(same(at.hero,joined.hero)<.36,'진입 시 위치 변경')
 if(item==='life'){
  assert.equal(joined.meadow.length,2)
  // 꽃을 벗어난 위치에서 헛스윙을 한 번 하고 직접 걸어 나온다.
  await withKeys(screenDir(0,1),()=>wait(q=>q.hero.z>site.z+4.2,9000))
  await key('e')
  await wait(q=>q.hero.action==='gather')
  await shot('life-net',130)
  await wait(q=>q.activity==='life'&&q.hero.action==='idle')
 }else if(item==='quest'){
  await wait(q=>q.trial?.phase==='direction')
  await withKeys(['w'],()=>wait(q=>q.trial.direction===0))
  await key('e')
  await wait(q=>q.trial.phase==='opening')
  await shot('quest-open',280)
  await wait(q=>q.trial.phase==='crossing')
 }else{
  assert.ok(!joined.activity&&!joined.trial)
  assert.equal(at.field.foes.enemies.length,4)
  await shot('battle-attack',105)
  await wait(q=>q.hero.action==='idle')
  await tap('#s-skill')
  await wait(q=>q.field.foes.skills===1)
  await shot('battle-skill',240)
  await wait(q=>q.hero.action==='idle')
 }
 return entry
}
async function leave(run){
 const {item,site}=run,limit=item==='life'?7.4:8.3
 const dir=item==='quest'?[-1,0]:item==='battle'?[0,-1]:[0,1]
 run.input=item==='life'?'WASD':'touch'
 const release=run.input==='touch'?await stick(...dir):await hold(p,screenDir(...dir))
 try{
  if(item==='battle'){
   // 스틱을 유지한 상태에서 다른 손가락의 K 버튼 입력을 보낸다.
   const b=await p.locator('#s-dodge').boundingBox()
   assert.ok(b)
   const btn={id:2,x:b.x+b.width/2,y:b.y+b.height/2,radiusX:5,radiusY:5,force:.58}
   await touch('touchStart',[heldStick,btn])
   await wait(q=>q.field.foes.dodges>0,1600)
   await shot('battle-dodge',55)
  }
  await wait(q=>(item==='battle'?!q.activity:q.activity===item)&&same(q.hero,site)>limit-1.88,13000)
  await shot(item+'-leaving',0)
  const end=await wait(q=>!q.activity&&!q.trial&&q.unlocked&&q.zone==='town'&&(item!=='battle'||same(q.hero,site)>limit),11000)
  run.exit=point(end.hero)
  assert.ok(same(end.hero,site)>limit-.08&&same(end.hero,site)<limit+1.38,'범위 이탈 시 같은 위치 유지')
  const after=await wait(q=>!q.activity&&same(q.hero,run.exit)>1.12,2600)
  run.after=point(after.hero)
  run.continued=same(run.exit,run.after)
  assert.ok(after.unlocked&&!after.paused&&after.zone==='town'&&!after.hero.armed)
 }finally{await release()}
 await shot(item+'-walk',55)
 const {samples}=await stopMonitor()
 await film.finish()
 run.frames=samples.length
 run.maxJump=Math.max(...samples.slice(1).map((s,i)=>same(s,samples[i])))
 run.phases=[...new Set(samples.map(q=>q.phase).filter(Boolean))]
 run.actions=[...new Set(samples.map(q=>q.action))]
 run.interruptions={
  transfers:samples.at(-1).transfer-samples[0].transfer,
  indoor:samples.filter(s=>s.zone!=='town').length,
  paused:samples.filter(s=>s.paused).length,
  overlay:samples.filter(s=>s.overlay).length,
  fixedCamera:samples.filter(s=>s.anchor).length
 }
 run.events=h.calls.slice(run.events).map(v=>v.type)
 assert.ok(run.frames>8&&run.maxJump<1.05,'자리 이동이 끊기지 않아야 함')
 assert.ok(Object.values(run.interruptions).every(v=>v===0))
 assert.ok(samples.some(q=>item==='battle'?q.action==='attack'&&!q.item:q.item===item))
 assert.equal(await p.locator('.trial-widget,.book-bar,#s-stop:visible,#s-receipt:visible').count(),0)
 assert.deepEqual(run.events.filter(v=>['start','home','zone','cancel','finish'].includes(v)),item==='battle'?[]:['start','cancel'])
 console.log(item,JSON.stringify(run))
 await film.finish()
 await h.save('results',report)
}
try{
 await p.goto(base+'/student?qa=1&room='+room,{waitUntil:'domcontentloaded'})
 await p.waitForFunction(()=>window.__gs2,null,{timeout:24000})
 await quick(p)
 const old=await read(p)
 if(old.zone!=='class'){
  await key('Home')
  await wait(q=>q.zone==='class'&&q.unlocked)
 }
 await depart(p)
 await flags()
 for(const item of ['life','quest','battle'])await leave(await enter(item))
 const end=await state()
 assert.ok(!end.pupils.find(q=>q.id==='s01').activity)
 assert.deepEqual(h.errors,[])
 report.passed=true
}catch(error){
 report.failure=String(error)
 report.last=await read(p).catch(()=>null)
 await shot('failure',0).catch(()=>{})
 throw error
}finally{
 await film.finish()
 await h.save('results',report)
 await h.close()
}
