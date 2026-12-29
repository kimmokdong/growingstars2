// test/one.mjs로 시작한 임시 학급에서만 실행한다. 학생의 이동 도우미는 검수 탭에만 주입한다.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {tmpdir} from 'node:os'
import {resolve,sep} from 'node:path'
const base=process.env.GS2_URL,file=process.env.GS2_STARS_FILE
assert.ok(base&&new URL(base).hostname==='127.0.0.1'&&file&&resolve(file).startsWith(resolve(tmpdir())+sep))
const out='output/playwright/districts'
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
const page=async(width=1366,height=768,hasTouch=false)=>{
 const p=await browser.newPage({viewport:{width,height},hasTouch})
 p.setDefaultTimeout(14000)
 p.on('pageerror',e=>errors.push(e.message))
 return p
}
const teacher=await page(),other=await page(390,844,true),student=await page(1280,720)
async function shot(p,name){
 await p.evaluate(()=>Promise.all(document.getAnimations().filter(a=>a instanceof CSSTransition).map(a=>a.finished.catch(()=>{}))))
 await p.screenshot({path:out+'/'+name+'.png'})
}
const onMap='[data-district-map] [data-district=lakeWest]'
const onList='[data-district-list] [data-district=lakeWest]'
const cancel='[data-district-cancel]',apply='[data-district-apply]'
async function open(t){
 await t.goto(base+'/teacher?room=stars')
 await t.locator('[data-do=field]').click()
 await t.locator('[data-tab=zones]').click()
 await t.locator('[data-district-map]').waitFor()
}
const waitText=(p,sel,text)=>p.locator(sel).filter({hasText:text}).waitFor()
async function save(t){
 await t.locator(apply).click()
 await waitText(t,'[data-district-preview]','개방 범위를 적용했어요.')
}
async function outside(){
 await student.waitForFunction(()=>window.__gs2.read().unlocked)
 await student.evaluate(async()=>{
  const g=window.__gs2.game
  await g.portalTo('hall');await g.portalTo('yard')
 })
 await student.waitForFunction(()=>window.__gs2.read().townProgress===100&&window.__gs2.read().zone==='yard',null,{timeout:55000})
}
try{
 await Promise.all([open(teacher),open(other)])
 assert.equal(await teacher.locator('[data-district-summary]').textContent(),'7곳 열림')
 assert.ok(await teacher.locator('[data-district-list] [data-district=school]').isDisabled())
 await shot(teacher,'open')
 await other.locator('[data-preset=school]').tap()
 await waitText(other,'[data-district-summary]','1곳 열림')
 await shot(other,'mobile')
 await student.route(/\/assets\/student-[^/]+\.js$/,async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace('"__gs2",{value:{read:', '"__gs2",{value:{game:this,read:')
  await route.fulfill({response,body})
 })
 await student.goto(base+'/student?room=stars&qa=1')
 await student.locator('[data-pick=continue]:visible').last().click()
 await outside()
 await student.evaluate(()=>{
  const g=window.__gs2.game,s=g.stage
  g.nav.set('none');s.outlook=undefined;s.arrive({x:389,z:-1114},0);s.refocus()
 })
 await student.waitForFunction(()=>window.__gs2.read().zone==='town')
 await waitText(teacher,onList+' .tz-count','1명')
 const label=teacher.locator(onMap+' .tz-label')
 await label.scrollIntoViewIfNeeded()
 const box=await label.boundingBox()
 await teacher.mouse.click(box.x+box.width/2,box.y+box.height/2)
 assert.equal(await teacher.locator(onList).getAttribute('aria-checked'),'false')
 await waitText(teacher,'[data-district-preview]','학생 1명')
 await shot(teacher,'desktop')
 assert.equal(await student.evaluate(()=>window.__gs2.read().zone),'town')
 await save(teacher)
 await waitText(other,cancel,'최신 설정 보기')
 assert.ok(await other.locator(apply).isDisabled())
 await other.locator(cancel).tap()
 await waitText(other,'[data-district-summary]','6곳 열림')
 await student.waitForFunction(()=>window.__gs2.read().zone==='class')
 await outside()
 await student.waitForFunction(()=>!!window.__gs2.game.stage.ground?.closedAt(389,-1114))
 assert.deepEqual(await student.evaluate(()=>{
  const s=window.__gs2.game.stage
  return [s.can(389,-1114),s.can(800.4,-1300.45)]
 }),[false,true])
 await student.keyboard.press('m')
 await student.locator('[data-pick=districts]:visible').last().click()
 await student.locator('[data-pick="go:bus7"]:disabled').waitFor()
 assert.ok(await student.locator('[data-pick="go:bus8"]').isEnabled())
 await shot(student,'student')
 await student.keyboard.press('Escape')
 await student.waitForFunction(()=>window.__gs2.read().unlocked)
 const yard=await student.evaluate(()=>{
  const {stage:s,nav}=window.__gs2.game
  const point={x:s.hero.x,z:s.hero.z}
  nav.set('none');s.arrive({x:0,z:-997.5},0);s.northUp=true;s.refocus()
  return point
 })
 await student.waitForFunction(()=>window.__gs2.game.stage.town.root.getObjectByName('가까운 권역 경계')?.children.length>0)
 await student.waitForFunction(()=>window.__gs2.read().zone==='town')
 await student.keyboard.down('w')
 try{
  await student.waitForFunction(()=>window.__gs2.read().hero.z< -999.5)
  await student.waitForFunction(()=>window.__gs2.game.stage.closed.message(window.__gs2.game.link.now()))
 }finally{await student.keyboard.up('w')}
 assert.ok(await student.evaluate(()=>window.__gs2.read().hero.z> -1000))
 await shot(student,'boundary')
 await student.evaluate(point=>{
  const s=window.__gs2.game.stage
  s.arrive(point,0);s.refocus()
 },yard)
 await student.waitForFunction(()=>window.__gs2.read().zone==='yard'&&!window.__gs2.game.stage.town.root.getObjectByName('가까운 권역 경계'))
 await student.keyboard.press('m')
 await student.locator('[data-pick=districts]:visible').last().click()
 await open(teacher)
 assert.equal(await teacher.locator(onMap).getAttribute('aria-checked'),'false')
 await teacher.locator(onMap).press('Space')
 assert.equal(await teacher.locator(onList).getAttribute('aria-checked'),'true')
 await teacher.locator(cancel).click()
 assert.equal(await teacher.locator(onList).getAttribute('aria-checked'),'false')
 await teacher.locator('[data-preset=school]').click()
 await save(teacher)
 await student.locator('[data-pick="go:bus8"]:disabled').waitFor()
 await teacher.locator('[data-preset=all]').click()
 await save(teacher)
 await student.locator('[data-pick="go:bus7"]:enabled').waitFor()
 await student.waitForFunction(()=>window.__gs2.game.stage.can(389,-1114))
 assert.equal(await teacher.locator('[data-district-summary]').textContent(),'7곳 열림')
 assert.deepEqual(errors,[])
 console.log('권역 지도 · 전체 개방, 지도와 목록, 교사 동시 편집, 학생 1명 복귀, 통행과 셔틀, 재개방 통과')
}catch(e){
 console.error(errors,await student.evaluate(()=>window.__gs2?.read()?.zone).catch(()=>null))
 await Promise.all([shot(teacher,'teacher-error'),shot(student,'student-error')]).catch(()=>{})
 throw e
}finally{await browser.close()}
