// 실제 키 입력과 화면으로 저장 학급 하루를 검증한다. 학생 자료는 테스트마다 임시 폴더에 격리한다.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {mkdtemp,rm,mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {once} from 'node:events'
import assert from 'node:assert/strict'
const dir=await mkdtemp(join(tmpdir(),'gs2-journey-'))
const shots=process.env.GS2_EVIDENCE
let server,base,browser,student
const errors=[]
const shot=async(p,name)=>{if(shots){await mkdir(shots,{recursive:true});await p.screenshot({path:join(shots,name+'.jpg'),quality:89})}}
async function boot(){
 server=spawn(process.execPath,['server/main.mjs'],{windowsHide:true,env:{...process.env,GS2_STARS_FILE:join(dir,'class.json'),GS2_PORT:'0'}})
 base=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('서버 대기 시간 초과')),15000)
  server.stderr.on('data',b=>process.stderr.write(b))
  server.stdout.on('data',b=>{
   const url=String(b).match(/http:\/\/127\.0\.0\.1:\d+/)
   if(url){clearTimeout(timer);resolve(url[0])}
  })
  server.once('exit',n=>{clearTimeout(timer);reject(Error('서버 종료 '+n))})
 })
}
async function stop(){
 if(server&&server.exitCode===null&&server.signalCode===null){
  const end=once(server,'exit')
  server.kill();await end
 }
}
const state=async(as='student',who='s01')=>(await fetch(base+'/api/state?room=stars&as='+as+'&who='+who)).json()
const page=async(path)=>{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)})
 p.on('request',r=>{if(r.url().includes('/api/pilot8'))errors.push('검수 전용 API 호출')})
 p.setDefaultTimeout(13000)
 await p.goto(base+path,{waitUntil:'domcontentloaded'})
 return p
}
const pick=key=>student.locator('[data-pick="'+key+'"]:visible').last().click()
async function walkTo(re,seconds=22){
 const p=student
 await p.keyboard.down('Space')
 try{
  await p.locator('#s-interact:visible').filter({hasText:re}).waitFor({timeout:seconds*1000})
 }finally{await p.keyboard.up('Space')}
 await p.keyboard.press('e')
}
try{
 await boot()
 browser=await chromium.launch({channel:'chrome',headless:true})
 const hub=await page('/')
 await hub.locator('.launch-links a').first().waitFor()
 const links=await hub.locator('.launch-links a').evaluateAll(a=>a.map(x=>x.getAttribute('href')))
 assert.deepEqual(links,['/student?room=stars','/teacher?room=stars','/tv?room=stars'])
 await shot(hub,'hub')
 await hub.close()
 const p=student=await page(links[0]+'&qa=1')
 await pick('continue')
 await p.locator('#s-campus:visible').waitFor()
 await shot(p,'class')
 await p.keyboard.press('e')
 await p.locator('[data-pick="decorate"]:visible').waitFor()
 assert.equal(await p.locator('[data-pick="pots"]').count(),0)
 await shot(p,'desk-menu')
 await pick('decorate')
 for(const key of ['mat:peach','plant:daisy','charm:bunny'])await pick('decor:'+key)
 await shot(p,'decor')
 await pick('decor:save')
 await p.locator('[data-pick="decorate"]').waitFor()
 assert.equal((await state()).me.decor.charm,'bunny')
 console.log('책상 저장 통과')
 await pick('campus')
 await pick('mission:create')
 assert.equal(await p.locator('[data-pick="pots"]').count(),0)
 await shot(p,'campus')
 await pick('typing')
 for(let i=0;i<3;i++){
  const phrase=await p.locator('#ct-phrase').getAttribute('aria-label')
  await p.locator('#ct-answer').fill(phrase)
  if(i===1)await shot(p,'typing')
  await p.locator('[data-ct=next]').click()
 }
 await p.locator('[data-ct=again]').waitFor()
 await pick('close')
 assert.ok((await state()).me.journal.complete)
 await p.locator('#s-campus').click()
 await pick('notebook')
 const text='꽃밭에서 흰나비를 만났다.'
 await p.locator('#cp-text').fill(text)
 await pick('submit-note')
 await p.locator('[data-pick=notebook]').waitFor()
 await pick('close')
 const t=await page(links[1])
 const v=await page(links[2])
 await t.locator('[data-do=campus]').click()
 await t.locator('[name=review]').check()
 await t.locator('[name=reply]').fill('날개 무늬도 관찰해 볼까요?')
 await shot(t,'teacher')
 await t.locator('#t-submit').click()
 await t.locator('#t-dialog').waitFor({state:'hidden'})
 await p.bringToFront()
 await p.locator('#s-campus').click()
 await pick('notebook')
 await p.getByText('날개 무늬도 관찰해 볼까요?').waitFor()
 await shot(p,'feedback')
 await pick('close')
 for(const other of [await state('tv'),await state('student','s02')])assert.ok(!JSON.stringify(other).includes(text))
 console.log('타자·임무·일기·선생님 답장·공개 구분 통과')
 await p.locator('#s-campus').click()
 await pick('go:garden')
 await walkTo(/복도로/)
 await p.waitForFunction(()=>{const s=window.__gs2.read();return s.zone==='hall'&&s.unlocked})
 await walkTo(/운동장으로/)
 await p.waitForFunction(()=>{const s=window.__gs2.read();return s.zone==='yard'&&s.unlocked},null,{timeout:55000})
 await shot(p,'yard')
 await p.keyboard.down('Space')
 try{
  await p.waitForFunction(()=>{const s=window.__gs2.read();return s.zone==='town'&&Math.hypot(s.hero.x-63.1,s.hero.z-27)<.55},null,{timeout:48000})
 }finally{await p.keyboard.up('Space')}
 await p.locator('#s-interact:visible').filter({hasText:/정원사|봄이/}).waitFor()
 await p.keyboard.press('e')
 await p.locator('#s-interact:visible').filter({hasText:/물 주기/}).waitFor()
 await shot(p,'garden')
 await p.keyboard.press('e')
 await p.waitForFunction(()=>window.__gs2.read().field.neighborhood.garden>=1)
 await p.locator('#s-level').filter({hasText:'Lv. 2'}).waitFor()
 const here=await state()
 assert.equal(here.me.journal.tended,true)
 assert.equal(here.campus.stage,1)
 assert.equal(await p.locator('#s-north').getAttribute('aria-pressed'),'true')
 await p.locator('#s-quarter').click()
 await p.waitForFunction(()=>!window.__gs2.read().northUp)
 await shot(p,'quarter')
 console.log('전체 지도·정원사·물 주기·2레벨·시점 전환 통과')
 await p.keyboard.press('m')
 await pick('districts')
 assert.equal(await p.locator('.a-lake button').count(),6)
 assert.equal(await p.locator('#toast').isVisible(),false)
 assert.ok(await p.locator('.a-lake button').evaluateAll(nodes=>nodes.every(n=>{
  const box=n.getBoundingClientRect()
  return n.contains(document.elementFromPoint(box.x+box.width/2,box.y+box.height/2))
 })))
 await shot(p,'districts')
 await pick('go:bus7')
 await walkTo(/셔틀 타기/)
 await pick('ride:bus7')
 await p.waitForFunction(()=>window.__gs2.read().hero.z< -1100)
 await shot(p,'lake')
 console.log('호수공원 셔틀 도착 통과')
 const trail=async key=>{
  await p.keyboard.press('m')
  await pick('districts')
  await pick('go:'+key)
 }
 await trail('LakeRose')
 await walkTo(/장미정원 관찰/,45)
 await p.locator('#s-interact').filter({hasText:'그림엽서 만들기'}).waitFor()
 await p.waitForFunction(()=>window.__gs2.read().field.neighborhood.outlook>1)
 await shot(p,'rose')
 await p.keyboard.press('e')
 await p.locator('.lk-pin').first().waitFor()
 await shot(p,'rose-clues')
 for(const k of [1,0,2]){
  await pick('lake-find:LakeRose-'+k)
  await pick('lake-save:LakeRose-'+k)
  await p.locator('.lk-saved').waitFor()
 }
 await p.locator('.lk-unlocked').filter({hasText:'물방울 고래'}).waitFor()
 await shot(p,'rose-card')
 await pick('lake-replay')
 await p.waitForFunction(()=>window.__gs2.read().field.neighborhood.outlook>1)
 await trail('LakeSplash')
 await walkTo(/셔틀 타기/,45)
 assert.equal(await p.locator('[data-pick=onfoot]').count(),0)
 await pick('ride:bus8')
 await p.waitForFunction(()=>window.__gs2.read().hero.x>795)
 await shot(p,'east')
 await walkTo(/고래 물놀이터 관찰/,75)
 await p.locator('#s-interact').filter({hasText:'그림엽서 만들기'}).waitFor()
 await p.waitForFunction(()=>window.__gs2.read().field.neighborhood.outlook>1)
 await shot(p,'splash')
 const visited=await state()
 assert.equal(visited.me.journal.cards.length,3)
 assert.deepEqual(visited.me.journal.walks,['LakeRose','LakeSplash'])
 assert.equal(visited.me.journal.xp,here.me.journal.xp+2)
 console.log('장미정원·동쪽 환승·고래 물놀이터·산책 수첩 통과')
 await v.bringToFront()
 await v.locator('#v-garden').filter({hasText:'새싹'}).waitFor()
 await shot(v,'tv')
 await t.bringToFront()
 await t.locator('#t-call').click()
 await v.locator('#v-mode').filter({hasText:'교실 복귀'}).waitFor()
 await p.bringToFront()
 await p.waitForFunction(()=>window.__gs2.read().mode==='lesson'&&window.__gs2.read().zone==='class',null,{timeout:18000})
 await p.locator('#s-campus:visible').click()
 await pick('lake-album')
 await shot(p,'album')
 await pick('lake-open:LakeRose')
 assert.equal(await p.locator('.lk-pin[data-owned=true]').count(),3)
 await p.keyboard.press('Escape')
 await pick('campus')
 await pick('notebook')
 await p.locator('summary').filter({hasText:'호수공원 산책 수첩'}).click()
 for(const name of ['장미정원','고래 물놀이터'])await p.locator('.cp-past strong').filter({hasText:name}).waitFor()
 await shot(p,'walks')
 assert.deepEqual(errors,[])
 await browser.close();browser=null
 await stop();await boot()
 const restored=await state()
 assert.deepEqual(restored.me.decor,here.me.decor)
 assert.deepEqual(restored.me.journal,visited.me.journal)
 assert.equal(restored.campus.points,here.campus.points)
 assert.equal(restored.me.online,false)
 console.log('교사·TV 소집 및 완전 종료 후 학급 복원 통과')
}catch(e){
 if(browser&&student&&!student.isClosed()){
  console.error((await student.locator('body').innerText({timeout:2000})).slice(0,480),errors)
  console.error(await student.evaluate(()=>{const s=window.__gs2?.read();return [s?.zone,s?.hero,s?.field?.neighborhood,s?.townProgress]}))
  await shot(student,'failure')
 }
 throw e
}finally{
 await browser?.close();await stop()
 await rm(dir,{recursive:true,force:true,maxRetries:3})
}
