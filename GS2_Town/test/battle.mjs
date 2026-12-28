import {harness,reset,quick,follow,depart,choose,btn,read,waitState,delay,press,screenDir,hold} from './driver.mjs'
import assert from 'node:assert/strict'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// 숲 가장자리에서는 공격을 눌러도 활동 요청이나 화면 전환이 없어요.
export async function strikeInField(p,site='battle',click=false,shot){
 const shared=site==='battle'
 const at=await waitState(p,s=>s.unlocked&&!s.activity&&(shared?s.field.foes.enemies.length===4:s.point===site),7500)
 assert.equal(at.field.anchor,false)
 if(shared)assert.equal(at.field.foes.enemies.filter(e=>e.kind==='paper').length,3)
 if(shot)await shot(p,'roam',80)
 const struck=s=>s.unlocked&&(shared?s.field.foes.attacks>at.field.foes.attacks:s.site===site&&s.trial?.attacks===1)
 // 돌아다니던 적에게 막 맞은 순간이면 비틀거림이 끝난 뒤 다시 누른다.
 for(let i=0;i<4;i++){
  if(click)await p.locator('#s-attack').click()
  else await p.keyboard.press('j')
  await delay(shared?700:0)
  if(!shared||struck(await read(p)))break
 }
 const q=await waitState(p,struck)
 assert.equal(q.field.anchor,false)
 if(shared){
  assert.ok(!q.activity&&!q.trial)
  assert.equal(q.field.foes.enemies.length,4)
  assert.equal(await p.locator('#s-stop:visible').count(),0)
 }
 return q
}
export async function enterBattle(p,shot){
 await follow(p,58000)
 return strikeInField(p,'battle',false,shot)
}
// 전투 보상은 이동을 멈추지 않는다. 새 기록을 직접 눌러야 상세 화면이 열린다.
export async function openBattleReceipt(p,shot){
 const receipt=p.locator('#s-receipt')
 await receipt.waitFor({state:'visible',timeout:8200})
 const field=await read(p)
 assert.ok(field.unlocked&&!field.paused&&!field.activity&&!field.trial&&field.bag.includes('battle'))
 assert.ok(field.zone==='town'&&!field.hero.armed&&field.hero.hp===100&&!field.field.anchor)
 if(shot)await shot(p,'receipt',0)
 await receipt.click()
 const result=await waitState(p,s=>s.paused&&!s.activity&&s.bag.includes('battle'))
 await p.locator('.s-reward').waitFor()
 assert.equal(await receipt.isVisible(),false)
 return result
}
export async function clearBattle(p,shot,doLoss=false){
 const snap=async(name,wait=60)=>shot?shot(p,name,wait):null
 const wait=(pred,ms=9000)=>waitState(p,s=>pred(s.field.foes,s),ms)
 const start=await read(p),wins=start.field.foes.wins.paper
 const target=start.field.foes.enemies.filter(e=>e.kind==='paper'&&e.hp).sort((a,b)=>dist(a,start.hero)-dist(b,start.hero))[0]
 const enemy=v=>v.enemies.find(e=>e.id===target.id)
 await snap('begin')
 if(doLoss){
  await wait(v=>enemy(v).phase==='signal')
  await snap('alert',155)
  await wait(v=>v.losing,50000)
  await snap('retry',226)
  await wait((v,s)=>!v.losing&&s.hero.hp===100&&v.immune>0)
 }
 let spun=false,slash=false,dodged=false
 const end=Date.now()+58000
 while(Date.now()<end){
  const s=await read(p),v=s.field.foes,h=s.hero,e=enemy(v)
  if(v.wins.paper>wins)break
  if(h.action!=='idle'||v.losing||!e.hp){await delay(46);continue}
  if(e.phase==='signal'&&e.age>.38&&!v.dodge){
   if(!dodged)await snap('charge-warning',0)
   const release=await hold(p,screenDir(Math.cos(e.yaw),-Math.sin(e.yaw)))
   try{await p.keyboard.press('k')}finally{await release()}
   if(!dodged)await snap('dodge',80)
   dodged=true
   continue
  }
  const d=dist(e,h)
  if(d>1.28){
   const release=await hold(p,screenDir(e.x-h.x,e.z-h.z))
   try{await delay(Math.min(200,(d-.91)/5.32*1000))}finally{await release()}
   continue
  }
  const release=await hold(p,screenDir(e.x-h.x,e.z-h.z))
  try{
   if(!v.skill){
    await p.keyboard.press('u')
    if(!spun)await snap('spell',320)
    spun=true
   }else{
    await p.keyboard.press('j')
    await delay(145)
    await p.keyboard.press('j')
    if(!slash)await snap('slash',30)
    slash=true
   }
  }finally{await release()}
  await delay(70)
 }
 const ended=await wait(v=>v.wins.paper>wins&&v.drops.star>0)
 assert.ok(ended.bag.includes('battle')&&ended.unlocked&&!ended.activity&&!ended.trial)
 await p.locator('#s-field-card').waitFor()
 await snap('won',140)
 return ended.field.foes
}
if(process.argv[1].endsWith('battle.mjs')){
 const h=await harness('battle')
 let p
 try{
  const t=await h.open('teacher')
  await reset(t);p=await h.open('student')
  await quick(p);await choose(p,'battle');await depart(p);await enterBattle(p,h.shot)
  const stats=await clearBattle(p,h.shot,true)
  await h.save('battle',stats)
  await h.shot(p,'cleared')
  await h.shot(t,'logs')
  assert.deepEqual(h.errors,[])
  console.log('비용',(await read(p)).stats)
 }catch(e){
  if(p){await h.shot(p,'failure');console.log('마지막 상태',JSON.stringify(await read(p)).slice(-1900))}
  throw e
 }finally{await h.close()}
}
