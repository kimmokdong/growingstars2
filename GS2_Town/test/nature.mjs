import assert from 'node:assert/strict'
import {harness,quick,choose,follow,waitState,press} from './driver.mjs'
import {discoveryNames} from '../src/field/shared/discovery.ts'

// 실제 학생 화면에서 모든 서식지를 전환하고 각 표본·반응·자료 카드를 연다.
const h=await harness('nature',{hasTouch:true})
const seen=new Set(),zones=new Set()
try{
 const p=await h.open('student','who=s01')
 p.setDefaultTimeout(16500)
 await quick(p)
 const obs=p.locator('dialog.bio')
 const button=key=>obs.locator('[data-pick="'+key+'"]')
 const modelsReady=async()=>{
  await p.locator('dialog.bio:is([data-models="ready"],[data-models="error"])').waitFor({timeout:30000})
  assert.equal(await obs.getAttribute('data-models'),'ready',await obs.getAttribute('data-habitat'))
 }
 const selectSpecies=async(target,touch=false)=>{
  const key=await target.getAttribute('data-species')
  if(touch)await target.tap()
  else await target.click()
  await p.locator('dialog.bio[data-mode="follow"][data-species="'+key+'"]').waitFor()
  await modelsReady()
  return key
 }
 const openBook=async family=>{
  await button('book').click()
  await obs.locator('.bio-pages').waitFor()
  const tab=obs.locator('.bio-tabs button').filter({hasText:family==='식물'?/반응 실험|식물 18종/:family})
  if(await tab.getAttribute('aria-pressed')!=='true')await tab.click()
 }
 const shoot=async(name,wait=0)=>{
  if(wait)await p.waitForTimeout(wait)
  await p.screenshot({path:h.out+'/'+name+'.jpg',quality:88})
 }
 for(const id of ['terrarium','aquarium']){
  await choose(p,id)
  const state=await follow(p)
  assert.equal(state.spot.kind,id)
  await press(p,'e')
  await p.locator('dialog.bio[data-ready]').waitFor({timeout:30000})
  await modelsReady()
  await obs.locator('.bio-class').click()
  if(id==='terrarium'){
   await button('next').click()
   await button('next').click()
   await button('capture').click()
   await p.locator('dialog.bio[data-hunting]').waitFor()
   await p.waitForTimeout(1500)
   for(let y=190;y<=560;y+=15){
    if(await obs.getAttribute('data-mode')==='follow')break
    await obs.locator('canvas').click({position:{x:1035,y}})
   }
   await p.waitForFunction(()=>document.querySelector('.bio [data-pick="capture"]')?.disabled)
   console.log('사슴벌레 탐사 및 학급 저장 통과')
  }
  for(const family of id==='aquarium'?['물고기']:['곤충','식물']){
   await openBook(family)
   const buttons=obs.locator('button[data-species]')
   const names=(await buttons.allTextContents()).map(t=>t.trim())
   assert.deepEqual([...names].sort(),[...discoveryNames[family]].sort())
   await shoot('book-'+family)
   for(let index=0;index<names.length;index++){
    const name=names[index]
    if(index)await openBook(family)
    const key=await selectSpecies(buttons.nth(index))
    const zone=await obs.getAttribute('data-habitat')
    if(!zones.has(zone)){console.log(family,zone);zones.add(zone)}
    assert.ok(!seen.has(name));seen.add(name)
    await button('info').click()
    assert.equal(await obs.locator('.bio-detail h3').textContent(),name)
    assert.equal(await obs.locator('.bio-ruler b').count(),2)
    assert.ok(await obs.locator('.bio-detail > a').isVisible())
    if(family==='곤충'||['silver','clown','tang','shark','ray','piranha','horse','puffer'].includes(key))assert.equal(await obs.locator('.bio-source a').count(),2)
    else if(family==='물고기')assert.match(await obs.locator('.bio-source').textContent(),/dogfooter/)
    if(['shark','sensitive','ff-4119ac29'].includes(key))await shoot('size-'+key,370)
    await button('info').click()
    if(await button('react').isVisible()){
     await button('react').click()
     if(key==='flytrap'){await p.waitForTimeout(370);await button('react').click()}
    }
    await p.mouse.move(23,420)
    await shoot(key,830)
    assert.ok((await obs.locator('.bio-state').textContent()).trim().length>0,key)
    assert.deepEqual(h.errors,[])
   }
  }
  await p.setViewportSize({width:390,height:844})
  for(const family of id==='aquarium'?['물고기']:['곤충','식물']){
   const file=family==='곤충'?'insects':id
   await openBook(family)
   await shoot(file+'-phone-book',270)
   const buttons=obs.locator('button[data-species]')
   await selectSpecies(family==='곤충'?buttons.last():buttons.first(),true)
   await shoot(file+'-phone-life',430)
  }
  await p.setViewportSize({width:1366,height:768})
  await p.keyboard.press('Escape')
  await obs.waitFor({state:'detached'})
  await waitState(p,s=>s.unlocked)
 }
 assert.equal(seen.size,125)
 assert.equal(zones.size,45)
 assert.equal([...zones].filter(zone=>zone.startsWith('meadow-')).length,16)
 assert.deepEqual(h.errors,[])
 console.log(seen.size+'개 표본 관찰과 '+zones.size+'개 구역, 모바일 도감 검증 통과')
}finally{await h.close()}
