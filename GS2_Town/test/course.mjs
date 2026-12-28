import {harness,reset,quick,follow,depart,choose,walk,btn,read,waitState,press} from './driver.mjs'
import assert from 'node:assert/strict'

// 실제 터치 이벤트를 보내 스틱의 아날로그 이동과 각 단계의 오른쪽 버튼을 함께 확인한다.
async function tablet(p){
 const channel=await p.context().newCDPSession(p)
 const dispatch=(type,pt)=>channel.send('Input.dispatchTouchEvent',{type,touchPoints:pt?[pt]:[]})
 const box=async selector=>{
  const b=await p.locator(selector).boundingBox()
  assert.ok(b?.width>0&&b?.height>0,selector+' 터치 영역')
  return {x:b.x+b.width*.5,y:b.y+b.height*.5,r:b.width*.33}
 }
 const up=()=>dispatch('touchEnd')
 async function trigger(){
  const {x,y}=await box('#s-interact')
  await dispatch('touchStart',{x,y})
  await up()
 }
 async function down(key){
  const {x,y,r}=await box('#s-stick')
  const [dx,dy]={a:[-1,0],d:[1,0],w:[0,-1],s:[0,1]}[key]
  await dispatch('touchStart',{x:x+r*dx,y:y+r*dy})
 }
 async function go(point,gap){
  const b=await box('#s-stick')
  const until=Date.now()+11500
  let active=false
  try{
   while(Date.now()<until){
    const {hero}=await read(p)
    const dx=point.x-hero.x,dz=point.z-hero.z,d=Math.hypot(dx,dz)
    if(d<=gap)return
    const m=Math.SQRT1_2*b.r*Math.max(.34,Math.min(1,d))/d
    await dispatch(active?'touchMove':'touchStart',{x:b.x+(dx-dz)*m,y:b.y+(dx+dz)*m})
    active=true
    await p.waitForTimeout(36)
   }
   throw new Error('스틱으로 발판 접근 시간 초과')
  }finally{if(active)await up()}
 }
 return {trigger,down,up,go}
}
export async function runCourse(p,shot=undefined,practice=false,touch=null){
 const snap=async name=>{if(shot)await shot(p,name,173)}
 const get=async()=>{
  const s=await read(p)
  assert.equal(s.field.anchor,false,'발판을 따라 걸어도 카메라는 학생을 따라간다')
  assert.equal(s.paused,false)
  return s.trial
 }
 const key=async()=>touch?touch.trigger():p.keyboard.press('e')
 const phase=async (x,ms=6000)=>waitState(p,s=>s.trial?.phase===x,ms)
 const target=async threshold=>touch?touch.go((await get()).target,threshold):walk(p,(await get()).target,threshold,9500)
 const holdTo=async (key,predicate)=>{
  if(touch)await touch.down(key);else await p.keyboard.down(key)
  try{return await waitState(p,s=>predicate(s.trial),4200)}
  finally{if(touch)await touch.up();else await p.keyboard.up(key)}
 }
 await waitState(p,s=>s.activity==='quest'&&s.trial&&s.unlocked)
 const first=await get()
 const started=Date.now()
 console.log('출발',first)
 await snap('start')
 if(first.phase==='approach'){await target(.24);await key()}
 await phase('direction')
 if(practice){
  await holdTo('a',t=>t.direction===3)
  await key();await phase('retry');await snap('retry');await phase('direction')
 }
 for(let i=0;i<5;i++){
   await holdTo(['w','d','w','a','w'][i],t=>t.direction===t.answer)
   const aiming=await get()
   assert.equal(aiming.direction,aiming.answer,'방향을 짧게 누르면 이동 없이 다음 별을 가리킨다')
   await key()
   await phase('opening')
   if(i===1)await snap('opening')
   await phase('crossing')
   if(i===1&&practice){
     const miss=await holdTo('a',t=>t.phase==='retry')
     const again=await phase('returning')
     assert.ok(Math.hypot(miss.hero.x-again.hero.x,miss.hero.z-again.hero.z)<.02,'재시도 때 위치가 튀지 않는다')
     assert.ok(Math.hypot(again.hero.x-again.trial.target.x,again.hero.z-again.trial.target.z)>.615)
     await snap('return')
     await target(.24);await key();await phase('crossing')
   }
   await target(.22)
   const landed=await get()
   assert.equal(landed.phase,'crossing',JSON.stringify(landed))
   await key()
   await phase(i===4?'findInk':'direction')
 }
 console.log('첫 신호',JSON.stringify(await get()))
 await snap('bridge')
 for(let i=0;i<3;i++){
  await target(.17);await waitState(p,s=>!s.trial.cooldown);await key()
  await phase('scrub')
  for(let j=0;j<5;j++){
    const k=j%2?'d':'a'
    await waitState(p,s=>!s.trial.cooldown&&s.trial.pressed===-1)
    await holdTo(k,t=>t.wipes===j+1||t.phase!=='scrub')
    if(i===0&&j===1)await snap('ink')
  }
  await phase(i===2?'waitBeat':'findInk')
 }
 console.log('두 번째 신호',JSON.stringify(await get()))
 await snap('erased')
 for(let i=0;i<3;i++){
  await phase('waitBeat')
  await target(.22)
  if(i===0&&practice){
    await waitState(p,s=>s.trial.at<.23||s.trial.at>.76)
    await key();await phase('retry');await phase('waitBeat')
    await target(.28)
  }
  if(i===1)await snap('timing')
  const n=(await get()).needed
  for(let j=0;j<n;j++){
   await waitState(p,s=>s.trial.onBeat&&s.trial.at>.415&&s.trial.at<.533,14000)
   await key();await waitState(p,s=>s.trial.rhythm===j+1)
  }
  await phase('lighting')
  if(i===2)await snap('final')
 }
 const won=await waitState(p,s=>s.bag.includes('quest')&&!s.activity&&!s.paused&&s.unlocked)
 const receipt=p.locator('#s-receipt')
 await receipt.waitFor({state:'visible'})
 await snap('receipt')
 if(touch){
  await touch.down('d')
  try{await waitState(p,s=>Math.hypot(s.hero.x-won.hero.x,s.hero.z-won.hero.z)>.33)}
  finally{await touch.up()}
 }else await press(p,'d',172)
 const moved=await read(p)
 assert.ok(Math.hypot(moved.hero.x-won.hero.x,moved.hero.z-won.hero.z)>.19,'보상을 받은 자리에서 바로 걷는다')
 assert.equal(moved.field.anchor,false)
 if(touch)await receipt.tap();else await receipt.click()
 await waitState(p,s=>s.paused)
 await snap('result')
 const seconds=(Date.now()-started)/1000
 console.log('모험 완주',seconds,'초')
 return seconds
}
if(import.meta.url===new URL('file:///'+process.argv[1].replace(/\\/g,'/')).href||process.argv[1].endsWith('course.mjs')){
const useTouch=process.argv.includes('--touch')
const h=await harness('course')
let p
try{
 const t=await h.open('teacher')
 await reset(t)
 p=await h.open('student','',useTouch?{viewport:{width:1024,height:768},hasTouch:true}:{})
 await quick(p);await choose(p,'quest');await depart(p);await follow(p,47000)
 const arrival=await read(p)
 assert.equal(arrival.prompt,'첫 발판 밟기')
 assert.equal(arrival.field.anchor,false)
 await h.shot(p,'approach')
 const touch=useTouch?await tablet(p):null
 if(touch)await touch.trigger();else await p.keyboard.press('e')
 const began=await waitState(p,s=>s.trial&&s.unlocked)
 assert.ok(Math.hypot(arrival.hero.x-began.hero.x,arrival.hero.z-began.hero.z)<.01,'입장 시 순간이동 없음')
 assert.equal(began.paused,false)
 assert.equal(began.trial.phase,'direction')
 if(touch)await touch.down('d');else await p.keyboard.down('d')
 try{
  await waitState(p,s=>s.trial.phase==='approach'&&Math.hypot(s.hero.x-arrival.hero.x,s.hero.z-arrival.hero.z)>.58)
 }finally{if(touch)await touch.up();else await p.keyboard.up('d')}
 await h.shot(p,'walk-off')
 const seconds=await runCourse(p,h.shot,true,touch)
 await btn(p,'close');await h.shot(p,'cleared')
 const last=await read(p)
 assert.equal(last.activity,undefined)
 assert.deepEqual(h.errors,[])
 await h.save('course',{useTouch,seconds,arrival,began,last})
 console.log('비용',last.stats)
}catch(e){
 if(p){await h.shot(p,'failure');console.log('마지막 상태',JSON.stringify(await read(p)).slice(-1560))}
 throw e
}finally{await h.close()}
}
