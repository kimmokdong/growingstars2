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
 else await page.locator('.sp-tabs').waitFor()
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
 // 교실 입구에서는 길 안내와 미리보기만 가능하다.
 await press('seeds');await press('choose:strawberry')
 assert.equal(await page.locator('[data-plot="sow"],[data-plot="water"],[data-plot="apply"]').count(),0)
 await press('mine')
 await press('go:tap')
 await walk(/복도로/,'hall')
 await walk(/운동장으로/,'yard')
 await walk(/급수대/,null,'tap')
 await press('fill');await done();await shot('tap')
 await press('go:farm')
 await walk(/학교 텃밭/,null,'farm')
 await press('seeds');await shot('seeds')
 await press('choose:strawberry')
 await press('path:1');await shot('plan')
 const branch=page.locator('[data-plot="path:1"]')
 assert.equal(await branch.getAttribute('aria-pressed'),'true')
 assert.equal(await branch.evaluate(b=>getComputedStyle(b).backgroundColor),'rgb(35, 115, 91)')
 const loaded=page.waitForResponse(r=>r.url().endsWith('/plants/pot.bin')&&r.ok())
 await press('sow');await done();await loaded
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
 assert.deepEqual(errors,[])
 await page.close()
 await stop();await start()
 assert.deepEqual((await state()).me.journal.plot,j.plot)
 console.log('학교 텃밭 · 급수·씨앗·일지·물 주기·재료·영역 이동·서버 재시작 통과')
}catch(e){
 if(page&&!page.isClosed()){
  await shot('error')
  console.error(await page.evaluate(()=>{const s=window.__gs2?.read();return [s?.zone,s?.hero,s?.nav,s?.goal,s?.prompt,document.querySelector('#s-overlay')?.innerText.slice(-220)]}))
 }
 throw e
}finally{await browser?.close();await stop()}
