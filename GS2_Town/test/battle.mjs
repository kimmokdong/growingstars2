import {harness,reset,quick,follow,depart,choose,btn,read,waitState,delay,press,screenDir,hold} from './driver.mjs'
import assert from 'node:assert/strict'
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
// 도착 후에는 안내창이나 공간 전환 없이 필드의 첫 공격이 곧 전투 시작이다.
export async function strikeInField(p,site='battle',click=false,shot){
 const before=await waitState(p,s=>s.unlocked&&!s.activity&&s.point===site,7500)
 assert.equal(before.field.anchor,false)
 if(site==='battle')assert.equal(before.field.paper.length,2)
 if(shot)await shot(p,'roam',80)
 const at=await read(p)
 if(click)await p.locator('#s-attack').click()
 else await p.keyboard.press('j')
 const q=await waitState(p,s=>s.activity==='battle'&&s.site===site&&s.trial?.attacks===1&&s.unlocked)
 assert.equal(q.field.anchor,false,'전투 중에도 학생을 따라가는 카메라')
 assert.ok(dist(q.hero,at.hero)<.34,'처음 휘두르는 거리보다 큰 위치 변화')
 if(site==='battle'){
  assert.deepEqual(q.field.paper,[],'배회 중인 적을 중복 표시하지 않음')
  for(const e of q.trial.enemies)assert.ok(dist(at.field.paper[e.idx],e)<.37,'배회하던 개체의 자리에서 시작')
  const nearest=q.trial.enemies.slice().sort((a,b)=>dist(a,at.hero)-dist(b,at.hero))[0]
  const angle=q.hero.yaw-Math.atan2(nearest.x-at.hero.x,nearest.z-at.hero.z)
  assert.ok(Math.cos(angle)>.97,'첫 공격은 가장 가까운 방해꾼 쪽으로 향함')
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
 const play=p.keyboard
 let q=await waitState(p,s=>s.trial?.enemies?.length>0)
 await snap('begin')
 if(doLoss){
  await waitState(p,s=>s.trial.enemies.some(e=>e.phase==='signal'))
  await snap('alert',155)
  await waitState(p,s=>s.trial.losing,38000)
  await snap('retry',226)
  q=await waitState(p,s=>s.trial?.retries===1)
  assert.equal(q.trial.attacks,1,'진입 때 한 공격 외에 자동 공격이 없어야 함')
  assert.equal(q.hero.hp,100)
  await press(p,'j',940)
  q=await read(p);assert.equal(q.trial.attacks,2)
 }
 const aim=await waitState(p,s=>s.trial.enemies.some(e=>e.phase==='signal'&&e.age<.55),7000)
 const enemy=aim.trial.enemies.find(e=>e.phase==='signal')
 const yaw=enemy.yaw
 await snap('charge-warning',45)
 let up=async()=>{}
 try{
   const t=await waitState(p,s=>s.trial.enemies[enemy.idx].phase==='rush'||s.trial.enemies[enemy.idx].age>.817)
   const phase=t.trial.enemies[enemy.idx]
   const ms=Math.max(0,(Math.hypot(phase.x-t.hero.x,phase.z-t.hero.z)/7.79-.18)*1000)
   await delay(Math.min(320,ms))
   up=await hold(p,screenDir(Math.cos(yaw),-Math.sin(yaw)))
   await play.press('k')
   await snap('dodge',103)
   q=await read(p)
   assert.ok(Math.abs(q.trial.enemies[enemy.idx].yaw-yaw)<.001)
 }finally{await up()}
 await delay(320)
 let a=0,previous={},spun=false,slash=false
 for(;a<115;a++){
  q=await read(p)
  if(!q.trial)break
  previous=q.trial
  const hero=q.hero,dist=e=>Math.hypot(hero.x-e.x,hero.z-e.z)
  const e=q.trial.enemies.filter(e=>e.hp>0).sort((x,y)=>dist(x)-dist(y))[0]
  if(!e){await delay(450);break}
  if(q.trial.losing||hero.action!=='idle'){await delay(88);continue}
  if(dist(e)>1.2){
    const rel=await hold(p,screenDir(e.x-hero.x,e.z-hero.z));await delay(Math.min(356,Math.max(15,(dist(e)-.76)/3.66*1000)));await rel()
    await delay(93)
  }
  const step=await read(p)
  if(!step.trial)break
  const enemy2=step.trial.enemies[e.idx],h=step.hero
  const release=await hold(p,screenDir(enemy2.x-h.x,enemy2.z-h.z))
  await delay(24)
  if(step.trial.skill<=.01&&Math.hypot(h.x-enemy2.x,h.z-enemy2.z)<2.72){
   await play.press('u');await release()
   if(!spun){await snap('spell',360);spun=true}
   await delay(588)
  }else{
    await play.press('j');await release()
    if(!slash){await snap('slash',166);slash=true}else await delay(148)
    await play.press('j')
    await delay(413)
  }
 }
 const ended=await openBattleReceipt(p,shot)
 await snap('won',140)
 console.log('승리',JSON.stringify({presses:previous.inputs,attacks:previous.attacks,hits:previous.hits,misses:previous.misses,dodges:previous.dodges,evades:previous.evades,combos:previous.combos,skills:previous.skills,damage:previous.damage,elapsed:previous.elapsed}))
 assert.ok(ended.bag.includes('battle'))
 return previous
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
  await btn(p,'close');await h.shot(p,'cleared')
  await h.shot(t,'logs')
  assert.deepEqual(h.errors,[])
  console.log('비용',(await read(p)).stats)
 }catch(e){
  if(p){await h.shot(p,'failure');console.log('마지막 상태',JSON.stringify(await read(p)).slice(-1900))}
  throw e
 }finally{await h.close()}
}
