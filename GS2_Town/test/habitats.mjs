import assert from 'node:assert/strict'
import {harness,quick,choose,follow,waitState,press} from './driver.mjs'
import {insectPlaces,fishPlaces} from '../src/field/terrarium/habitatMenu.ts'

// 격리된 로컬 학급에서 길 안내부터 닫기까지 실제 학생 조작으로 확인한다.
const h=await harness('habitats',{hasTouch:true})
try{
 const p=await h.open('student','who=s01')
 await quick(p)
 const obs=p.locator('dialog.bio')
 const button=key=>obs.locator('[data-pick="'+key+'"]')
 const check=async key=>await p.locator('dialog.bio[data-mode="'+key+'"]').waitFor()
 for(const id of ['terrarium','aquarium']){
  await choose(p,id)
  const state=await follow(p)
  assert.equal(state.spot?.kind,id)
  await h.shot(p,id+'-class')
  await press(p,'e')
  await p.locator('dialog.bio[data-ready]').waitFor({timeout:20000})
  console.log(id,'첫 화면')
  await h.shot(p,id,700)
  const menu=obs.locator('.bio-destinations')
  assert.equal(await menu.locator('.bio-trips button').count(),id==='terrarium'?3:6)
  for(const location of id==='terrarium'?insectPlaces:fishPlaces){
   const card=menu.locator('[data-place="'+location.id+'"]')
   await card.locator('img').evaluate(img=>img.decode())
   await card.click()
   assert.equal(await obs.getAttribute('data-place'),location.id)
   const stop=obs.locator('.bio-stop')
   assert.deepEqual(await stop.locator('option').evaluateAll(rows=>rows.map(o=>o.value)),location.stops)
   for(const zone of location.stops){
    if(await stop.inputValue()!==zone)await stop.selectOption(zone)
    assert.equal(await obs.getAttribute('data-habitat'),zone)
    await p.locator('dialog.bio[data-models="ready"]').waitFor({timeout:25000})
   }
   await button('places').click()
  }
  await menu.locator('.bio-class').click()
  assert.equal(await obs.getAttribute('data-habitat'),id==='terrarium'?'grove':'stream')
  await p.locator('dialog.bio[data-models="ready"]').waitFor({timeout:25000})
  if(id==='terrarium'){
   // 중심이 고정된 줄기를 따라 움직이는 사슴벌레를 화면에서 직접 선택한다.
   const canvas=obs.locator('canvas')
   for(let y=204;y<=595;y+=18){
    if(await obs.getAttribute('data-mode')==='follow')break
    await canvas.click({position:{x:1035,y}})
   }
   await check('follow')
   assert.equal(await obs.locator('.bio-pick select').inputValue(),'sample-stag')
   await button('home').click()
   await obs.locator('.bio-pick select').selectOption({index:0})
   await check('follow')
   await button('home').click()
  }
  const n=id==='aquarium'?4:3
  const select=obs.locator('.bio-pick select')
  assert.equal(await select.locator('option').count(),n)
  await button('follow').click()
  await check('follow')
  for(let i=0;i<n;i++){
   if(i)await button('next').click()
   await h.shot(p,id+'-'+await select.inputValue(),1050)
   if(id==='terrarium'&&i===2){
    await p.keyboard.press('h')
    await p.mouse.wheel(0,-90)
    await h.shot(p,'beetle-close',620)
    await p.keyboard.press('h')
   }
  }
  await p.keyboard.press('r');await check('home')
  await p.keyboard.down('w');await p.waitForTimeout(1360);await p.keyboard.up('w')
  await check('free')
  await p.mouse.move(674,336);await p.mouse.down();await p.mouse.move(615,360,{steps:4});await p.mouse.up()
  await p.mouse.wheel(0,-270)
  await h.shot(p,id+'-free')
  await button('tour').click();await check('tour')
  await p.keyboard.press('h')
  assert.equal(await button('show').isVisible(),true)
  await h.shot(p,id+'-tour',820)
  await p.locator('dialog.bio[data-zone="inner"]').waitFor({timeout:16000})
  await h.shot(p,id+'-deep',1300)
  const download=p.waitForEvent('download',{timeout:15000})
  await p.keyboard.press('p')
  assert.ok((await download).suggestedFilename().endsWith('.png'))
  await p.keyboard.press('h')
  await button('free').click()
  await check('free')
  await select.selectOption({index:id==='aquarium'?2:0})
  await check('follow')
  await h.shot(p,id+'-deep-follow',1150)
  assert.equal(await obs.getAttribute('data-zone'),'inner')
  await p.setViewportSize({width:390,height:844})
  await button('home').tap()
  await h.shot(p,id+'-phone',750)
  await button('free').tap()
  await check('free')
  await button('KeyW').tap()
  await p.setViewportSize({width:1366,height:768})
  await p.keyboard.press('Escape')
  await obs.waitFor({state:'detached'})
  const back=await waitState(p,s=>s.unlocked)
  assert.ok(Math.hypot(state.hero.x-back.hero.x,state.hero.z-back.hero.z)<.15)
  console.log(id,'조작과 교실 복귀 통과')
 }
 assert.deepEqual(h.errors,[])
}finally{await h.close()}
