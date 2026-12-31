// node test/one.mjs saved-walk --stars <항목> 로 격리한 가상 학급에서만 실행한다.
// 검사용 좌표 이동이나 보상 주입 없이 지도, 셔틀, 키보드와 화면 버튼을 이용한다.
import assert from 'node:assert/strict'
import {tmpdir} from 'node:os'
import {resolve,sep} from 'node:path'
import {harness,quick,btn,read,waitState,follow,choose,delay,teacher,submit,walk,press,hold,screenDir,captureBug,displayItem} from './driver.mjs'
import {trails} from '../src/field/shared/outings.ts'
import {runCourse} from './course.mjs'
import {ed,part,pick,editorReady} from './classroom.mjs'

assert.ok(process.env.GS2_ROOM==='stars'&&process.env.GS2_STARS_FILE&&
 resolve(process.env.GS2_STARS_FILE).startsWith(resolve(tmpdir())+sep)&&
 /^http:\/\/127\.0\.0\.1:\d+$/.test(process.env.GS2_URL??''),'test/one.mjs --stars 로 실행하세요.')
const key=process.argv.at(-1)
const h=await harness('saved-'+key)
const {open,shot,state}=h
let p,q,t
const me=async(id='s01')=>(await state('student','stars',id)).me
const keyin=(k,a=p)=>a.keyboard.press(k)
const click=(k,a=p)=>btn(a,k)
const wait=(fn,ms=13000,a=p)=>waitState(a,fn,ms)
const ready=(a=p)=>wait(s=>s.unlocked&&s.playing,30000,a)
const student=async(id='s01',start=true)=>{
 const a=await open('student','who='+id)
 a.setDefaultTimeout(15000)
 if(start){await click('continue',a);await ready(a)}
 return a
}
const arrive=async(id,tab,a=p)=>{
 await ready(a)
 await keyin('m',a)
 if(tab)await click(tab,a)
 await click('go:'+id,a)
 await wait(s=>s.unlocked&&s.nav===id,12000,a)
 return travel(id,a)
}
async function travel(id,a=p){
 for(let i=0;i<6;i++){
  const initial=await ready(a)
  console.log('출발',id,initial.zone,initial.nav,initial.goal?.key,initial.to)
  const s=await follow(a,130000)
  if(s.zone==='class'&&s.spot?.kind==='door'||s.zone==='hall'&&s.spot?.kind==='yard'){
   await keyin('e',a)
   await wait(v=>v.zone!==s.zone&&v.unlocked,60000,a)
  }else if(s.to&&s.point===s.from){
   await keyin('e',a);await click('ride:'+s.to,a)
   await wait(v=>v.unlocked&&v.nav===id&&v.to!==s.to,25000,a)
  }else return s
 }
 throw Error('이동을 끝내지 못했어요. '+id)
}
async function trace(){
 p=await student()
 for(const route of trails.filter(r=>!process.env.TRACE||r.id===process.env.TRACE)){
  for(const [i,step] of route.steps.entries()){
   if(i===0)await arrive(step.id,'scenes')
   else {await wait(s=>s.nav===step.id);await travel(step.id)}
   await wait(s=>s.prompt?.includes(step.name))
   await keyin('e')
   if(step===route.steps.at(-1)){
    const dialog=p.locator('dialog.outing-quiz[open]')
    await dialog.locator('summary').click()
    await shot(p,route.id+'-quiz')
    await dialog.locator('button').nth(route.answer).click()
    await wait(s=>s.nav==='none')
    const data=(await me()).field.outings.trails[route.id]
    console.log('완주',route.name,data)
    assert.ok(data.day)
   }
  }
 }
 await keyin('m');await click('scenes')
 await shot(p,'trails')
}
async function course(){
 p=await student()
 await arrive('quest')
 await wait(s=>s.prompt==='첫 발판 밟기')
 await keyin('e')
 await runCourse(p,shot,true)
 assert.ok((await read(p)).bag.includes('quest'))
}
async function school(){
 p=await student('s01',false)
 await click('first');await click('setup');await editorReady(p)
 async function change(name,n){
  await part(p,name).click();await pick(p,n).click()
  await editorReady(p)
 }
 await change('hair',13);await change('eyes',5)
 await ed(p,'next').click()
 for(const top of [8,6]){
  if(top===6){await keyin('b');await click('outfit');await editorReady(p)}
  await change('top',top);await ed(p,'coordinate').click();await editorReady(p)
  await ed(p,'next').click()
  if(top===8)await p.getByRole('button',{name:'교실 둘러보기'}).click()
  else{await p.locator('#s-overlay[data-page=bag]').waitFor();await keyin('Escape')}
  await wait(s=>s.unlocked&&s.look?.top===top)
 }
 const look=(await read(p)).look
 await p.reload();await click('continue')
 assert.deepEqual((await ready()).look,look)
 await keyin('p');await wait(s=>s.paused);await shot(p,'profile');await keyin('Escape')
 console.log('꾸미기와 재등교',look)
 q=await student('s06')
 t=await open('teacher')
 await teacher(t,'swap')
 const seat=id=>t.locator('[data-do=seat][data-val='+id+']').click()
 await seat('s06');await seat('s02');await submit(t)
 await wait(s=>s.at===1&&s.unlocked,12000,q)
 await wait(s=>s.peers.some(v=>v.id==='s06'))
 await seat('s01');await t.locator('[name=role]').fill('화분 관찰 도우미')
 await t.locator('[name=checked]').check();await submit(t)
 await wait(s=>s.checked&&s.role==='화분 관찰 도우미');await shot(t,'role')
 await keyin('g');await click('salute:thanks')
 await wait(s=>s.greetings.some(g=>g.kind==='thanks'),5000,q)
 await shot(q,'greet')
 await wait(s=>!s.greetings.length,10000,q)
 await keyin('g',q);await click('salute:cheer',q)
 await wait(s=>s.greetings.some(g=>g.kind==='cheer'));await shot(p,'cheer')
 await p.locator('#s-campus').click();await click('notebook')
 await p.locator('#cp-text').fill('화분 관찰 도우미가 되어서 기뻤어요.')
 await click('submit-note');await click('close')
 await teacher(t,'campus')
 await t.locator('[name=review]').check()
 await t.locator('[name=reply]').fill('어떤 잎이 자랐는지 함께 살펴봐요.')
 await submit(t)
 await p.locator('#s-campus').click();await click('notebook')
 await p.getByText('어떤 잎이 자랐는지 함께 살펴봐요.').waitFor()
 await shot(p,'reply');await click('close')
 console.log('자리 교환·인사·역할·답장 통과')
 for(const dest of ['gym','lab','desk']){
  await arrive(dest)
  await keyin('e')
  await wait(s=>s.zone===(dest==='desk'?'class':dest)&&s.unlocked)
  await shot(p,dest)
  if(dest!=='desk'){
   await keyin('s');await delay(240)
   await choose(p,'desk');await follow(p);await keyin('e')
   await wait(s=>s.zone==='hall'&&s.unlocked)
  }
 }
}
// 실제로 잡은 표본만 가방에서 열고, 돌려 본 뒤 원래 선택한 칸으로 돌아간다.
async function inspectBag(item,prefix,caption){
 await keyin('b')
 if(item==='life'){
  const before=(await me()).field.bugs.box
  await click('tool:lens')
  await wait(s=>s.tool==='lens')
  await click('pocket:bugs')
  const box=p.locator('.s-bug-box button:visible')
  await box.first().waitFor()
  assert.equal(await box.count(),before.length)
  assert.deepEqual((await me()).field.bugs.box,before)
   await shot(p,'caught-bag')
   const picked=await box.first().getAttribute('data-pick')
   await box.first().click()
   await p.locator('[data-page=bug] canvas[data-ready=yes]').waitFor({timeout:24000})
   await click('bag')
   await p.locator('.s-pack[data-show=bugs]').waitFor()
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.pick),picked)
   assert.deepEqual((await me()).field.bugs.box,before)
   await click('pocket:gifts')
 }
 await click('item:'+item)
 const selector='.s-samples [data-pick^="specimen:'+prefix+'"]'
 const choice=p.locator(selector).first()
 await choice.waitFor()
 const pick=await choice.getAttribute('data-pick')
 await choice.click()
 await p.locator('canvas[data-specimen="'+pick.slice(9)+'"][data-ready=yes]').waitFor({timeout:24000})
 await click('turn:1')
 await shot(p,caption+'-model',620)
 await keyin('Escape')
 await choice.waitFor()
 assert.equal(await p.evaluate(()=>document.activeElement.dataset.pick),pick)
  await shot(p,caption+'-sample')
  await p.locator('.s-pack-back').click()
  await p.locator('.s-pack').waitFor()
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.pick),'item:'+item)
  if(item==='life')await p.locator('.s-pack[data-show=gifts]').waitFor()
 }
async function fishing(){
 p=await student()
 const phase=name=>wait(v=>v.trial?.phase===name,20000)
 for(const [i,site] of ['fish','water'].entries()){
  await arrive(site)
  await wait(s=>s.prompt?.includes('낚시'))
  await keyin('e');await phase('aim')
  const {shoal}=(await me()).activity
  assert.equal(shoal.brook,!i)
  await p.locator('[data-pool="'+shoal.pool+'"]').click()
  await p.locator('[data-bait="'+shoal.bait+'"]').click()
  await shot(p,site+'-aim')
  await keyin('e');await phase('bite');await keyin('e');await phase('reel')
  let held=false
  const start=Date.now()
  try{
   while(Date.now()-start<30000){
    const s=(await read(p)).trial
    if(s.phase==='watch')break
    assert.equal(s.phase,'reel')
    const pull=!s.resist&&s.tension<.83
    if(held!==pull){await p.keyboard[pull?'down':'up']('e');held=pull}
    await delay(65)
   }
  }finally{await p.keyboard.up('e')}
  const {trial}=await wait(s=>s.trial?.phase==='watch'&&s.trial.show)
  console.log('낚시 성공',site,trial.fish,trial.length)
  await shot(p,site+'-caught',1000)
  await keyin('e')
  await wait(s=>s.bag.includes('fish')&&!s.activity&&s.unlocked&&s.catchBook[trial.fish]?.count)
  await p.locator('#s-receipt').click();await wait(s=>s.paused)
  await click('close');await ready()
  await inspectBag('fish','fish-'+trial.fish,site)
  await click('close');await ready()
 }
 const book=(await read(p)).catchBook
 assert.equal(Object.values(book).reduce((n,v)=>n+v.count,0),2)
 await p.reload();await click('continue')
 assert.deepEqual((await ready()).catchBook,book)
 await keyin('m');await click('journal');await shot(p,'catch-book')
}
async function puzzle(){
 const {solvePuzzle}=await import('./play/puzzle.mjs')
 await solvePuzzle({read,shot,state,enter:ready,open:async()=>p=await student(),
  until:(a,fn,ms)=>waitState(a,fn,ms)})
}
async function district(){
 t=await open('teacher')
 p=await student()
 const update=async(season,value)=>{
  await teacher(t,'settings')
  await t.locator('[data-do=season][data-val='+season+']').click()
  await t.locator('[data-do=season][data-val='+season+'][aria-pressed=true]').waitFor()
  await keyin('Escape',t)
  await teacher(t,'schedule');await t.locator('[name=weather]').fill(value);await submit(t)
  await t.locator('#t-dialog').waitFor({state:'hidden'})
  await wait(s=>s.season===season)
  assert.equal((await state('student')).weather,value)
 }
 await update('summer','비')
 await arrive('bus5','districts')
 await shot(p,'station',1200)
 await update('winter','눈')
 await shot(p,'winter',1600)
 await arrive('P11','scenes')
 await shot(p,'street',1000)
 await teacher(t,'field');await t.locator('[data-tab=zones]').click()
 const row=t.locator('[data-district-list] [data-district]').filter({hasText:/1명/})
 await row.first().waitFor()
 console.log('학생이 있는 구역',await row.allInnerTexts())
 await t.locator('[data-preset=school]').click()
 await t.locator('[data-district-preview]').filter({hasText:'학생 1명'}).waitFor()
 await shot(t,'close-preview')
 const apply=async()=>{
  await t.locator('[data-district-apply]').click()
  await t.locator('[data-district-preview]').filter({hasText:'개방 범위를 적용했어요.'}).waitFor()
 }
 await apply()
 await wait(s=>s.zone==='class'&&s.unlocked,35000)
 await keyin('m');await click('districts')
 const button=p.locator('[data-pick="go:bus5"]')
 await p.locator('[data-pick="go:bus5"]:disabled').waitFor()
 await shot(p,'closed')
 await t.locator('[data-preset=all]').click();await apply()
 await keyin('Escape');await ready()
 await keyin('m');await click('districts')
 assert.ok(await button.isEnabled())
 await shot(p,'reopen')
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
async function natureWalk(){
 p=await student()
 await arrive('life')
 await wait(s=>s.prompt==='곤충·식물 탐사')
 await keyin('e');await p.locator('dialog.bio[data-ready]').waitFor({timeout:30000})
 await p.locator('dialog.bio[data-models=ready]').waitFor({timeout:30000})
 await shot(p,'outside',700);await keyin('Escape');await ready()
 await keyin('Tab')
 await wait(s=>s.prompt?.includes('봄이'))
 await keyin('Tab')
 await arrive('garden')
 await wait(s=>s.prompt?.includes('봄이'))
 await keyin('e')
 await wait(s=>s.prompt==='정원에 물 주기')
 await keyin('e')
 await assertEventually(async()=> (await me()).journal.tended)
 await p.locator('.garden-chat[data-scene=reward]:visible button').click()
 await arrive('life')
 await keyin('4')
 const s=await wait(v=>v.tool==='lens')
 const flower=(await state('student')).field.bugs.plants.filter(v=>[3,5].includes(v.kind))
 .sort((a,b)=>distance(a,s.hero)-distance(b,s.hero))[0]
 console.log('관찰 장소',flower)
 await walk(p,flower,.39,14000);await wait(v=>v.hero.speed<.1)
 await keyin('j')
 await p.locator('#s-field-card:visible').filter({hasText:'첫 발견'}).waitFor()
 await shot(p,'lens')
 const study=(await me()).field.terrarium.study
 assert.equal(study.seeds.length,1)
 console.log('식물 기록',study)
 await captureBug(p,shot,false)
 const specimen=(await read(p)).box[0]
 assert.equal(specimen.species,'butterfly')
 await click('close');await ready()
 await keyin('m');await click('journal')
 const book=p.locator('.s-bug-book')
 await book.waitFor()
 assert.equal(await book.locator('article').count(),50)
 assert.equal(await book.locator('.fb-caught').count(),1)
 assert.equal(await book.locator('[data-pick^="specimen:bug-"]').count(),1)
 assert.equal(await book.locator('[data-pick="specimen:bug-butterfly-'+specimen.mm+'"]').count(),1)
 assert.match(await book.locator('.fb-caught').innerText(),new RegExp('채집 1회 · 최고 '+specimen.mm+'mm'))
 assert.doesNotMatch(await book.locator('.fb-caught').textContent(),/무늬|1\s*\/\s*4\b/)
 assert.equal(await p.locator('#s-panel .fb-wild .a-records button').count(),57)
 assert.match(await p.locator('.fb-caption').innerText(),/1\s*\/\s*107/)
 assert.match(await p.locator('.fb-study h3').innerText(),/\/\s*196종/)
 assert.equal(await p.locator('#s-panel [data-pick*="action-butterfly-"]').count(),0)
 assert.doesNotMatch(await p.locator('#s-panel').textContent(),/햇살무늬 나비|하늘빛 날개나비/)
 await shot(p,'journal-caught')
 await book.locator('[data-pick^="specimen:bug-butterfly-"]').scrollIntoViewIfNeeded()
 await shot(p,'journal-species')
 await keyin('Escape');await ready()
 await inspectBag('life','bug-butterfly-','butterfly')
 // 같은 나비를 두 번 채집해도 수첩과 장식은 한 칸이고, 기증할 때는 한 마리만 옮긴다.
 await keyin('Escape');await ready()
 // 교문 앞 꽃밭이 쉬는 동안 셔틀을 타고 다른 서식지인 새암 시비길로 간다.
 await arrive(trails.find(t=>t.id==='ink').steps[0].id,'scenes')
 const {center:[x,z]}=(await state('student')).field.bugs.habitats.find(h=>h.id==='poem')
 // 시비와 화단 사이 통로를 지난 뒤 꽃밭 앞에서 채를 든다.
 await walk(p,{x:x+3,z:z+16},.22,9000)
 await walk(p,{x:x+3,z:z+9},.41,9000)
 await walk(p,{x,z},4.2,12000)
 await captureBug(p,null,false)
 const after=await me()
 const pair=after.field.bugs.box
 assert.deepEqual(pair.map(x=>x.species),['butterfly','butterfly'])
 assert.notEqual(pair[0].id,pair[1].id)
 assert.match(pair[1].place,/새암/)
 const best=Math.max(...pair.map(x=>x.mm))
 assert.deepEqual(after.samples.life,['butterfly'])
 assert.equal(after.field.bugs.book.butterfly.count,2)
 assert.equal(after.field.bugs.book.butterfly.best,best)
 await click('journal')
 await book.waitFor()
 assert.equal(await book.locator('.fb-caught').count(),1)
 assert.equal(await book.locator('[data-pick^="specimen:bug-"]').count(),1)
 const row=book.locator('.fb-caught')
 await row.scrollIntoViewIfNeeded()
 assert.match(await row.innerText(),new RegExp('채집 2회 · 최고 '+best+'mm · 곤충통 2마리'))
 await shot(p,'journal-repeat')
 await keyin('Escape');await ready()
 await keyin('b');await click('pocket:bugs')
 assert.equal(await p.locator('.s-bug-box button:visible').count(),2)
 await shot(p,'box-repeat')
 await click('pocket:gifts');await click('item:life')
 assert.equal(await p.locator('.s-samples figure').count(),1)
 assert.equal(await p.locator('.s-samples [data-pick="specimen:bug-butterfly-'+best+'"]').count(),1)
 await shot(p,'bag-repeat')
 console.log('배추흰나비 두 마리, 장식 한 칸, 채집 두 번',pair.map(x=>x.mm),best)
 await click('bag')
 await displayItem(p,'life',shot)
 await click('share');await wait(s=>s.shares===1)
 await click('close')
 q=await student('s06')
 await arrive('shelf',null,q)
 await keyin('e',q);await click('visit',q)
 await wait(s=>s.zone==='gallery'&&s.unlocked,15000,q)
 await keyin('m',q);await click('go:life',q)
 await wait(s=>s.station==='life'&&s.goal?.key==='life',9000,q)
 await follow(q)
 await keyin('e',q)
 await wait(s=>s.paused&&s.lens==='life'&&s.shares===1,13000,q)
 await shot(q,'shared')
 await click('close',q)
 await keyin('m',q);await click('go:exit',q);await wait(s=>s.station==='exit',9000,q)
 await follow(q);await keyin('e',q);await wait(s=>s.zone==='class'&&s.unlocked,15000,q)
 console.log('다른 학생 전시관 확인')
 const tank=async a=>{
  await arrive('terrarium',null,a);await keyin('e',a)
  await a.locator('.bio-class').click({timeout:32000})
 }
 await tank(p);await click('gift')
 await p.locator('.s-gift [data-pick="'+pair[0].id+'"]').click()
 const name=p.locator('.s-gift input')
 await name.fill('★별');await name.press('Enter')
 assert.ok((await p.locator('.s-gift [role=status]').innerText()).length)
 await name.fill('구름나비');await name.press('Enter')
 await wait(s=>s.box.length===1&&s.terrarium.list.some(v=>v.name==='구름나비'))
 const donated=await me()
 assert.deepEqual(donated.field.bugs.box.map(x=>x.id),[pair[1].id])
 assert.deepEqual(donated.samples.life,['butterfly'])
 assert.equal(donated.field.bugs.book.butterfly.count,2)
 assert.equal(donated.field.bugs.book.butterfly.best,best)
 await tank(q)
 await q.locator('.bio-pick select').selectOption({label:'구름나비'})
 await click('food',q);await click('food:flowers',q)
 await shot(q,'feeding',2000)
 await assertEventually(async()=>!!(await me('s06')).field.bugs.book.butterfly?.seen.length,26000)
 console.log('친구가 관찰한 행동',(await me('s06')).field.bugs.book)
 await shot(q,'watch')
 await q.reload();await click('continue',q)
 await wait(s=>s.terrarium.list.some(v=>v.name==='구름나비'),18000,q)
 assert.ok((await me('s06')).field.bugs.book.butterfly.seen.length)
}
async function assertEventually(fn,ms=12000){
 const start=Date.now()
 while(!(await fn())){
  assert.ok(Date.now()-start<ms,'저장 확인 시간 초과 '+fn)
  await delay(300)
 }
}
async function tag(){
 const {Pad}=await import('./play/lib.mjs')
 const tv=await open('tv')
 t=await open('teacher')
 const ids=['s01','s02','s03','s04']
 const pages={}
 for(const id of ids)pages[id]=await student(id)
 p=pages.s01;q=pages.s02
 await teacher(t,'field');await t.locator('[data-tab=tag]').click()
 const control=v=>t.locator('#t-field button[value="'+v+'"]').click()
 await t.locator('select[aria-label=놀이터]').selectOption('lawn')
 await control('open')
 await shot(p,'invite',700)
 for(const id of ids)await click('tag-join',pages[id])
 const together=fn=>Promise.all(ids.map(id=>wait(fn,50000,pages[id])))
 await together(s=>s.zone==='tag'&&s.unlocked)
 await shot(t,'joined')
 await control('start')
 await together(s=>s.tag?.phase==='play')
 const current=async id=>read(pages[id])
 const seeker=(await current('s01')).tag.players.find(v=>v.role==='seeker').id
 const runners=ids.filter(id=>id!==seeker)
 const [victim,helper]=runners
 console.log('술래',seeker,'도망자',runners)
 const pads=Object.fromEntries(ids.map(id=>[id,Object.assign(new Pad(pages[id]),{inside:[12,61.5,56,79.5]})]))
 const move=async(id,point,reach=1.12)=>{
  const a=await pads[id].goto({read},point.x,point.z,reach,15000)
  console.log('이동 거리 차이',id,distance(point,a.hero).toFixed(2))
  return a
 }
 const freeze=async id=>{
  for(let i=0;i<4;i++){
   await move(seeker,(await current(id)).hero)
   await keyin('j',pages[seeker])
   await delay(500)
   if((await current(id)).tag?.state==='ice'||(await current(id)).tag?.phase==='result')return
   await delay(700)
  }
  throw Error('얼리기 실패 '+id)
 }
 await freeze(victim)
 const frozen=(await current(victim)).hero
 await press(pages[victim],'w',400)
 assert.ok(distance(frozen,(await current(victim)).hero)<.14)
 await keyin('e',pages[victim]);await shot(pages[victim],'ice')
 await move(seeker,{x:frozen.x+(frozen.x>34?-9:9),z:frozen.z},1.8)
 await move(helper,frozen)
 await press(pages[helper],'e',370);await delay(300)
 assert.equal((await current(victim)).tag.state,'ice')
 await pages[helper].keyboard.down('e')
 await shot(pages[helper],'rescue',530)
 await delay(900);await pages[helper].keyboard.up('e')
 await wait(s=>s.tag.state==='free',5000,pages[victim])
 await shot(tv,'rescue-tv')
 await control('pause');await together(s=>s.tag.phase==='paused')
 const left=(await read(p)).tag.left
 await delay(1250)
 assert.equal((await read(p)).tag.left,left)
 await control('resume');await together(s=>s.tag.phase==='play')
 console.log('구조·정지·재개 통과')
 for(const id of runners)await freeze(id)
 await wait(s=>s.tag.phase==='result')
 const result=(await state()).field.tag
 console.log('승리',result.winner,'구조',result.rescues)
 assert.equal(result.winner,'seekers');assert.equal(result.rescues,1)
 await shot(tv,'result-tv');await shot(p,'result')
 await together(s=>s.zone==='class'&&s.unlocked)
 await shot(p,'returned')
}
async function seeds(){
 const {crops,count}=await import('../src/field/shared/crops.ts')
 const {discoveryTime}=await import('../src/field/shared/discovery.ts')
 p=await student()
 await arrive('terrarium');await keyin('e')
 await p.locator('.bio-seeds').click({timeout:35000})
 const action=k=>p.locator('[data-n="'+k+'"]:visible').first().click()
 const model=async()=>{
  await p.locator('#my-nursery canvas:visible').waitFor()
  await p.locator('#my-nursery .np-still').waitFor({state:'detached'})
 }
 let stages=0
 for(const [i,c] of crops.entries()){
  await action('preview:'+c.id);await model()
  assert.equal(await p.locator('.np-steps button').count(),count(c))
  await action('study')
  await p.getByText('다음 단계 살펴보기').waitFor()
  const start=Date.now()
  await model()
  for(let n=2;n<=count(c);n++){
   await p.getByText('다음 단계 살펴보기').click()
   await model()
   assert.ok((await p.locator('.np-note b').innerText()).startsWith(n+'단계'))
  }
  stages+=count(c)
  await delay(Math.max(0,discoveryTime+100-(Date.now()-start)))
  await action('study')
  await p.getByText(c.name+' 씨앗 보유',{exact:false}).first().waitFor()
  if(i%10===0||i===crops.length-1)console.log(i+1,c.name,stages)
  await action('catalog')
 }
 await shot(p,'all-seeds')
 await p.reload();await click('continue');await ready()
 const data=(await me()).field.terrarium.study
 assert.deepEqual(data.plants,crops.map(c=>c.id))
 assert.deepEqual(data.seeds,data.plants)
 await keyin('m');await click('journal');await p.locator('.fb-study details').click()
 await shot(p,'plant-book')
}
async function treasure(){
 const {Pad}=await import('./play/lib.mjs')
 const {createStarsWorld}=await import('../server/world.mjs')
 const world=createStarsWorld(process.env.GS2_STARS_FILE+'.map')
 const step=async(a,point,range=.5)=>{
  const pad=Object.assign(new Pad(a),{world})
  const end=Date.now()+25000
  try{
   while(Date.now()<end){
    const {hero,northUp}=await read(a)
    if(distance(hero,point)<range)return
    const goal=world.clear(hero,point,.23)?point:world.route(hero,point)?.find(v=>distance(v,hero)>.42)??point
    const dx=goal.x-hero.x,dz=goal.z-hero.z
    if(northUp)await pad.dir(dx+dz,dz-dx)
    else await pad.dir(dx,dz)
    await delay(48)
   }
   throw Error('도보 접근 실패 '+JSON.stringify(point))
  }finally{await pad.stop()}
 }
 p=await student();q=await student('s06')
 await Promise.all([p,q].map(async a=>{
  await arrive('life',null,a)
  await keyin('3',a);await wait(s=>s.tool==='finder',10000,a)
  await keyin('j',a);await delay(700)
 }))
 const targets=async()=>{
  const {digs,pupils}=(await state()).desk.finder
  return ['s01','s06'].map(id=>digs.find(d=>d.id===pupils.find(v=>v.id===id).target))
 }
 const list=await targets()
 console.log('두 학생의 첫 신호',list)
 await shot(p,'meter')
 for(const [i,a] of [p,q].entries()){
  const id=i?'s06':'s01'
  assert.ok(list[i])
  await step(a,list[i])
  await wait(s=>s.field.finder.band===5&&s.prompt==='보물 파기',11000,a)
  await shot(a,'hot-'+id)
  await keyin('e',a)
  await a.locator('#s-field-card:visible').waitFor()
  await shot(a,'found-'+id)
  const found=(await me(id)).field.finder.found
  assert.equal(found.length,1)
  console.log('발굴',id,found[0])
  if(!i)assert.equal((await me('s06')).field.finder.found.length,0)
 }
 assert.equal((await targets()).some((d,i)=>d?.id===list[i].id),false)
 await keyin('b');await click('treasures');await shot(p,'collection')
 await keyin('Escape');await p.locator('[data-pick="treasures"]:visible').waitFor()
 await keyin('Escape');await ready()
 await keyin('1')
 const {hero,field}=await read(p)
 const choice=field.litter.visible.filter(v=>world.clear(hero,v,.3)).sort((a,b)=>distance(a,hero)-distance(b,hero))[0]
  ??field.litter.visible.sort((a,b)=>distance(a,hero)-distance(b,hero))[0]
 console.log('쓰레기 위치',choice,field.litter.total)
 await step(p,choice,.78)
 await delay(350)
 for(let i=0;i<4&&!(await read(p)).prompt?.includes('줍기');i++)await keyin('Tab')
 await wait(s=>s.prompt?.includes('줍기'))
 await keyin('e')
 const item=(await wait(s=>s.field.litter.bag.length===1)).field.litter.bag[0]
 await wait(s=>!s.field.litter.visible.some(v=>v.id===item.id),10000,q)
 await delay(650)
 await keyin('b');await click('litter-route')
 await wait(s=>s.goal?.key==='litter');await follow(p,60000)
 await wait(s=>s.prompt?.includes('분리배출'))
 await keyin('e');await p.locator('#s-sort:visible').waitFor()
 const slot=['paper','pet','can','wrap','cup'].indexOf(item.kind)
 await keyin(String((slot+1)%5+1));await keyin('j')
 await shot(p,'wrong',950)
 assert.equal((await read(q)).field.litter.total,field.litter.total)
 await keyin(String(slot+1));await keyin('j')
 await wait(s=>!s.field.litter.bag.length)
 await wait(s=>s.field.litter.total===field.litter.total+1,12000,q)
 await shot(p,'sorted',450)
 await p.reload();await click('continue');await ready()
 assert.equal((await me()).field.finder.found.length,1)
 assert.equal((await read(p)).field.litter.total,field.litter.total+1)
 await tomorrow(list[0],field.litter.total+1,step)
}
// 원본 학급과 OS 시계에는 손대지 않는다. 임시 저장본을 복사해 다음 날 시각의 서버에서 연다.
async function tomorrow(previous,total,step){
 const {copyFile}=await import('node:fs/promises')
 const {spawn}=await import('node:child_process')
 const {once}=await import('node:events')
 const file=process.env.GS2_STARS_FILE+'.next'
 await copyFile(process.env.GS2_STARS_FILE,file)
 const script='const now=Date.now;Date.now=()=>now()+86400000;await import("./server/main.mjs")'
 const srv=spawn(process.execPath,['--input-type=module','-e',script],{windowsHide:true,
  env:{...process.env,GS2_PORT:'0',GS2_STARS_FILE:file},stdio:['ignore','pipe','inherit']})
 try{
  let info=''
  srv.stdout.on('data',b=>info+=b)
  await assertEventually(()=>/127\.0\.0\.1:\d+/.test(info),20000)
  const base=info.match(/http:\/\/127\.0\.0\.1:\d+/)[0]
  const get=as=>fetch(base+'/api/state?room=stars&who=s01&as='+as).then(r=>r.json())
  await p.goto(base+'/student?room=stars&who=s01&qa=1')
  await click('continue');await ready()
  const today=await get('student')
  assert.notEqual(today.campus.day,today.me.field.finder.found[0].day)
  assert.equal(today.field.litter.total,total)
  const target=async()=>{
   const {pupils,digs}=(await get('teacher')).desk.finder
   const v=pupils.find(a=>a.id==='s01')
   assert.equal(v.today,0)
   return digs.find(a=>a.id===v.target)
  }
  await arrive('life')
  if((await read(p)).tool!=='finder')await keyin('3')
  await wait(s=>s.tool==='finder'&&s.field.finder.band>0)
  const point=await target()
  assert.notEqual(previous.id,point.id)
  await step(p,point)
  await wait(s=>s.field.finder.band===5&&s.prompt==='보물 파기')
  await keyin('e')
  await assertEventually(async()=> (await get('student')).me.field.finder.found.length===2)
  await shot(p,'tomorrow',1750)
  console.log('다음 날 발굴',point.id,today.campus.day,'분리배출 누적',total)
  await p.close()
 }finally{
  if(srv.exitCode===null){const closed=once(srv,'exit');srv.kill();await closed}
 }
}
const cases={trace,course,school,fishing,puzzle,district,natureWalk,tag,seeds,treasure}
try{
 await cases[key]()
 assert.deepEqual(h.errors,[])
 console.log('플레이 통과',key)
}catch(e){
 for(const [id,a] of Object.entries({p,q,t}))if(a&&!a.isClosed()){
  await shot(a,'failed-'+id).catch(()=>{})
  if(a!==t){
   const s=await read(a).catch(()=>null)
   await h.save('last-'+id,s)
   console.error(id,s?.zone,s?.hero?.x,s?.hero?.z,s?.nav,s?.prompt,s?.goal,s?.path?.length)
  }
  console.error((await a.locator('body').innerText().catch(()=>'')).slice(-480))
 }
 throw e
}finally{await h.close()}
