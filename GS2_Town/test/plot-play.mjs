// 임시 학급에서 학생 입력으로 운동장을 왕복한다.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdir,mkdtemp} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=await mkdtemp(join(tmpdir(),'gs2-school-plot-'))
const out=resolve('evidence/school-plot')
await mkdir(out,{recursive:true})
let server,browser,base,page
const errors=[]
const shot=async key=>{
 await page.waitForTimeout(450)
 await page.screenshot({path:join(out,key+'.jpg'),quality:91})
}
async function start(){
 server=spawn(process.execPath,['server/main.mjs'],{windowsHide:true,env:{...process.env,GS2_STARS_FILE:join(dir,'class.json'),GS2_PORT:'0'}})
 server.stderr.on('data',b=>console.error(String(b).slice(-300)))
 base=await new Promise((ok,no)=>{
  const timeout=setTimeout(()=>no(Error('서버 시작 대기')),16000)
  server.stdout.on('data',b=>{
   const url=String(b).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
   if(url){clearTimeout(timeout);ok(url)}
  })
 })
}
async function stop(){
 if(server&&server.exitCode===null&&server.signalCode===null){
  const stopped=once(server,'exit');server.kill();await stopped
 }
}
const state=async()=>await fetch(base+'/api/state?room=stars&as=student&who=s01').then(r=>r.json())
const press=key=>page.locator('[data-plot="'+key+'"]:visible').first().click()
const pick=key=>page.locator('[data-pick="'+key+'"]:visible').last().click()
const done=()=>page.locator('.sp-ok').waitFor()
async function walk(text,zone,site){
 await page.waitForFunction(()=>window.__gs2.read().unlocked)
 await page.keyboard.down('Space')
 try{
  if(site)await page.waitForFunction(key=>{
   const s=window.__gs2.read()
   return s.goal?.key===key&&Math.hypot(s.hero.x-s.goal.x,s.hero.z-s.goal.z)<.5
  },site,{timeout:55000})
  await page.locator('#s-interact:visible').filter({hasText:text}).waitFor({timeout:35000})
 }finally{await page.keyboard.up('Space')}
 if(site)await shot('place-'+site)
 await page.keyboard.press('e')
 if(zone)await page.waitForFunction(z=>{const s=window.__gs2.read();return s.zone===z&&s.unlocked},zone,{timeout:55000})
 else if(site)await page.locator('.sp-tabs').waitFor()
 console.log('도착',text)
}
try{
 await start()
 browser=await chromium.launch({channel:'chrome',headless:true})
 page=await browser.newPage({viewport:{width:1366,height:768}})
 page.setDefaultTimeout(14000)
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('/plants/'))errors.push(r.url())})
 await page.goto(base+'/student?room=stars&who=s01&qa=1',{waitUntil:'domcontentloaded'})
 await pick('continue')
 await page.locator('#s-campus:visible').click()
 await pick('school-plot')
 await shot('intro')
 assert.match(await page.locator('.sp-tabs').innerText(),/씨앗 0개/)
 await press('seeds');await press('choose:strawberry')
 assert.equal(await page.locator('[data-plot="sow"],[data-plot="water"],[data-plot="apply"]').count(),0)
 await press('go:terrarium')
 await walk(/테라리움/)
 await page.locator('.bio-seeds').click()
 const n=key=>page.locator('[data-n="'+key+'"]:visible').first()
 for(const crop of ['strawberry','lettuce']){
  await n('preview:'+crop).click()
  await n('study').click()
  const next=page.getByText('다음 단계 살펴보기')
  await next.waitFor()
  const stages=await page.locator('.np-steps button').count()
  for(let i=2;i<=stages;i++){
   await next.click()
   await page.locator('#my-nursery .np-still').waitFor({state:'detached'})
  }
  await page.waitForTimeout(1300);await n('study').click()
  await page.getByText(crop==='strawberry'?/딸기 씨앗 보유/:/상추 씨앗 보유/).waitFor()
  if(crop==='strawberry')await n('catalog').click()
 }
 assert.deepEqual((await state()).me.field.terrarium.study.seeds,['strawberry','lettuce'])
 await pick('close')
 await page.locator('#s-campus:visible').click()
 await pick('school-plot')
 await press('go:tap')
 await walk(/복도로/,'hall')
 await walk(/운동장으로/,'yard')
 await walk(/급수대/,null,'tap')
 await press('fill');await done();await shot('tap')
 await press('go:farm')
 await walk(/학교 텃밭/,null,'farm')
 await press('seeds');await shot('seeds')
 assert.equal(await page.locator('[data-plot^="choose:"]').count(),2)
 assert.equal(await page.locator('[data-plot="choose:lettuce"] .sp-simple').count(),1)
 assert.equal(await page.locator('[data-plot="choose:strawberry"] .sp-simple').count(),0)
 await press('group:1');await press('choose:tomato')
 assert.equal(await page.locator('[data-plot="sow"]').count(),0)
 await page.getByText(/방울토마토 씨앗이 필요해요/).waitFor()
 await shot('missing')
 await press('seeds')
 await press('choose:strawberry')
 await press('path:1');await shot('plan')
 const branch=page.locator('[data-plot="path:1"]')
 assert.equal(await branch.getAttribute('aria-pressed'),'true')
 assert.equal(await branch.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(35, 115, 91)')
 await press('sow');await done()
 assert.deepEqual((await state()).me.field.terrarium.study.seeds,['lettuce'])
 assert.match(await page.locator('.sp-tabs').innerText(),/씨앗 1개/)
 await page.keyboard.press('Escape')
 await page.waitForFunction(()=>window.__gs2.read().unlocked)
 await page.waitForTimeout(750)
 await shot('outdoor')
 await page.keyboard.press('e')
 await page.locator('.sp-tabs').waitFor()
 await page.locator('.sp-note input').fill('잎이 세 장씩 모였어요.')
 await press('note')
 await page.getByText('나만의 관찰 기록을 저장했어요.').waitFor()
 await press('water')
 await page.locator('.sp-goal').filter({hasText:'덮개짚'}).waitFor()
 await shot('growth')
 await press('go:toolshed')
 await walk(/재료대/,null,'toolshed')
 assert.equal(await page.locator('.sp-shelf.special .sp-items button:disabled').count(),4)
 assert.equal(await page.locator('.sp-shelf:not(.special) .sp-items button:enabled').count(),4)
 await press('take:덮개짚');await done();await shot('tools')
 await press('go:farm');await walk(/학교 텃밭/,null,'farm')
 await press('apply');await done()
 await shot('applied')
 await press('model')
 const model=n=>page.locator('canvas[data-model="strawberry-'+n+'-0"]:visible').waitFor()
 await model(2)
 assert.equal(await page.locator('.np-steps button:disabled').count(),3)
 await shot('my-plant')
 await page.locator('[data-n="step:1"]').click();await model(1)
 await page.locator('[data-n="return"]').click()
 await press('class');await shot('friends')
 await press('album');await shot('album')
 await press('mine')
 await page.setViewportSize({width:390,height:780})
 await shot('mobile')
 assert.ok(await page.locator('#school-plot').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 const j=(await state()).me.journal
 assert.equal(j.plot.water,2)
 assert.equal(j.plot.plant.path,1)
 assert.equal(j.plot.plant.stage,2)
 assert.ok(j.plot.plant.applied)
 assert.equal(j.plot.album[1].note,'잎이 세 장씩 모였어요.')
 assert.equal(j.xp,2)
 await page.setViewportSize({width:1366,height:768})
 await press('go:toolshed');await walk(/재료대/,null,'toolshed')
 await press('go:garden')
 await page.waitForFunction(()=>window.__gs2.read().unlocked)
 await page.keyboard.down('Space')
 try{
  await page.waitForFunction(()=>{const s=window.__gs2.read();return s.zone==='town'&&Math.hypot(s.hero.x-63.1,s.hero.z-27)<.55},null,{timeout:55000})
 }finally{await page.keyboard.up('Space')}
 await page.locator('#s-interact:visible').filter({hasText:/정원사|봄이/}).waitFor()
 await page.keyboard.press('e')
 await page.locator('#s-interact:visible').filter({hasText:/물 주기/}).waitFor()
 await page.keyboard.press('e')
 // 첫 학생이 물을 준 뒤에도 반 전체 정원은 아직 씨앗 단계일 수 있다.
 await page.locator('.garden-chat:visible').filter({hasText:'오늘 물 주기 완료'}).waitFor()
 assert.equal((await state()).me.journal.tended,true)
 assert.equal((await state()).me.journal.plot.specialReady,true)
 await page.keyboard.press('m');await pick('go:toolshed')
 await walk(/재료대/,null,'toolshed')
 assert.equal(await page.locator('.sp-shelf.special .sp-items button:enabled').count(),4)
 await press('take:유인끈');await done();await shot('special')
 await page.setViewportSize({width:390,height:780})
 await page.locator('.sp-shelf.special').scrollIntoViewIfNeeded()
 await shot('special-mobile')
 assert.ok(await page.locator('#school-plot').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 const packed=(await state()).me.journal.plot
 assert.equal(packed.item,'유인끈')
 assert.equal(packed.seeds,undefined)
 assert.deepEqual((await state()).me.field.terrarium.study.seeds,['lettuce'])
 assert.deepEqual(errors,[])
 await page.close()
 await stop();await start()
 assert.deepEqual((await state()).me.journal.plot,packed)
 assert.deepEqual((await state()).me.field.terrarium.study.seeds,['lettuce'])
 console.log('학교 텃밭 · 급수·씨앗·일지·물 주기·재료·영역 이동·서버 재시작 통과')
}catch(e){
 if(page&&!page.isClosed()){
  await shot('error')
  console.error(await page.evaluate(()=>{const s=window.__gs2?.read();return [s?.zone,s?.hero,s?.nav,s?.goal,s?.prompt,document.querySelector('#s-overlay')?.innerText.slice(-220)]}))
 }
 throw e
}finally{await browser?.close();await stop()}
