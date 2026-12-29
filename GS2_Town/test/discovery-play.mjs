// 임시 학급에서 학생 입력으로 운동장을 왕복한다.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {mkdir,mkdtemp} from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir=await mkdtemp(join(tmpdir(),'gs2-discovery-'))
const out=resolve('output/playwright/wiki-connect')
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
 page.setDefaultTimeout(25000)
 page.on('pageerror',e=>{console.error(e.message);errors.push(e.message)})
 page.on('response',r=>{if(r.status()>=400&&r.url().includes('/plants/'))errors.push(r.url())})
 await page.goto(base+'/student?room=stars&who=s01&qa=1',{waitUntil:'domcontentloaded'})
 await pick('continue')
 const n=key=>page.locator('[data-n="'+key+'"]:visible').first()
 const model=async()=>{
  await page.locator('#my-nursery canvas:visible').waitFor()
  await page.locator('#my-nursery .np-still').waitFor({state:'detached'})
 }
 await page.waitForFunction(()=>window.__gs2.read().unlocked)
 await page.keyboard.press('m')
 await pick('go:terrarium')
 await walk(/테라리움/)
 await page.locator('.bio-seeds').waitFor()
 await shot('habitats')
 await page.locator('.bio-class').click()
 await pick('book')
 await page.locator('[data-guide=plants]').waitFor()
 await page.locator('.bio-tabs').getByText('곤충 50종').waitFor()
 await shot('guide')
 await page.locator('[data-guide=plants]').click()
 await n('preview:flytrap').waitFor()
 assert.equal(await page.locator('.np-card').count(),89)
 await shot('catalog')
 await n('preview:flytrap').click();await model()
 await n('study').click()
 await page.getByText('다음 단계 살펴보기').waitFor()
 const stages=await page.locator('.np-steps button').count()
 for(let i=2;i<=stages;i++){
  await page.getByText('다음 단계 살펴보기').click()
  await model()
 }
 await n('snap').click();await shot('trap')
 await page.waitForTimeout(1300);await n('study').click()
 await page.getByText(/파리지옥 씨앗 보유/).waitFor();await shot('seed')
 assert.deepEqual((await state()).me.field.terrarium.study.seeds,['flytrap'])
 await page.setViewportSize({width:390,height:844});await shot('mobile')
 await page.setViewportSize({width:1366,height:768})
 await pick('close')
 await page.keyboard.press('m')
 await pick('hunts')
 await page.locator('[data-pick="go:arena4"]:enabled').waitFor()
 await shot('hunts')
 await pick('journal')
 await page.locator('.fb-study details').click();await shot('journal')
 await pick('school-plot');await press('go:tap')
 await walk(/복도로/,'hall')
 await walk(/운동장으로/,'yard')
 await walk(/급수대/,null,'tap')
 await press('fill');await done();await shot('tap')
 await press('go:farm')
 await walk(/학교 텃밭/,null,'farm')
 await press('seeds')
 await press('choose:flytrap')
 await shot('plan')
 await press('sow');await done()
 const data=(await state()).me
 assert.deepEqual(data.field.terrarium.study.seeds,[])
 assert.deepEqual(data.field.terrarium.study.plants,['flytrap'])
 assert.equal(data.journal.plot.seeds,undefined)
 assert.equal(data.journal.plot.plant.crop,'flytrap')
 await page.locator('.sp-note input').fill('덫이 아직 작은 잎처럼 보여요.')
 await press('note');await page.getByText('나만의 관찰 기록을 저장했어요.').waitFor()
 await press('water')
 await page.getByText(/오늘 물 준 날|새 단계로/).waitFor()
 await shot('mine')
 await press('model');await model();await shot('plant')
 await n('return').click()
 await press('class');await shot('friends')
 await press('album');await shot('album')
 await pick('close')
 await page.keyboard.press('m')
 await pick('hunts');await pick('go:arena4')
 await walk(/셔틀 타기/)
 await pick('ride:bus2')
 await page.waitForFunction(()=>window.__gs2.read().hero.z< -480)
 await page.waitForFunction(()=>window.__gs2.read().unlocked)
 await page.keyboard.down('Space')
 try{
  await page.waitForFunction(()=>{const s=window.__gs2.read();return s.prompt==='방해꾼 전투'&&s.point==='arena4'&&s.goal&&Math.hypot(s.hero.x-s.goal.x,s.hero.z-s.goal.z)<1.65},null,{timeout:50000})
 }finally{await page.keyboard.up('Space')}
 await shot('before-owl')
 await page.keyboard.press('j')
 await page.waitForFunction(()=>window.__gs2.read().trial?.enemies?.[0].kind==='owl')
 const read=()=>page.evaluate(()=>{const s=window.__gs2.read();return [s.hero.x,s.hero.z,s.hero.hp,s.trial?.enemies[0],s.point,s.activity]})
 console.log(await read())
 await page.waitForTimeout(550)
 await shot('owl')
 await page.keyboard.press('u')
 await page.waitForTimeout(500)
 await shot('owl-skill')
 console.log(await read())
 assert.equal((await state()).me.activity.site,'arena4')
 await page.close()
 await stop();await start()
 const after=(await state()).me
 assert.deepEqual(after.field.terrarium.study,{plants:['flytrap'],field:[],seeds:[]})
 assert.equal(after.journal.plot.water,2)
 assert.equal(after.journal.plot.plant.crop,'flytrap')
 assert.deepEqual(errors,[])
 console.log('생물도감 → 3D 성장 비교 → 씨앗 → 내 밭 → 물 주기 → 재시작 통과')
}catch(e){
 if(page&&!page.isClosed()){
  await shot('error')
  console.error(await page.evaluate(()=>{const s=window.__gs2?.read();return [s?.zone,s?.hero,s?.nav,s?.goal,s?.prompt,document.querySelector('#s-overlay')?.innerText.slice(-220)]}))
 }
 throw e
}finally{await browser?.close();await stop()}
