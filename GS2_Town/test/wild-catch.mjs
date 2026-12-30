// 발급한 임시 저장 학급에서 데크 채집 → 낚시 → 수첩 상세를 실제 키와 버튼으로 검증한다.
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdtemp,rm} from 'node:fs/promises'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {species} from '../src/field/shared/bugs.ts'

const dir=await mkdtemp(join(tmpdir(),'gs2-wild-'))
const server=spawn(process.execPath,['server/main.mjs'],{windowsHide:true,env:{...process.env,GS2_STARS_FILE:join(dir,'class.json'),GS2_PORT:'0'}})
let h,p
try{
 server.stderr.pipe(process.stderr)
 process.env.GS2_URL=await new Promise((ok,no)=>{
  server.stdout.on('data',data=>{
   const url=String(data).match(/http:\/\/127\.0\.0\.1:\d+/)
   if(url)ok(url[0])
  })
  server.once('exit',()=>no(Error('서버 중단')))
 })
 process.env.GS2_ROOM='stars'
 const {harness,quick,read,waitState,btn,walk,screenDir,hold}=await import('./driver.mjs')
 const {reach}=await import('./routes.mjs')
 h=await harness('wild-catch')
 p=await h.open('student','who=s01')
 const press=key=>p.keyboard.press(key)
 const shot=async(name,delay=300)=>{
  await p.waitForTimeout(delay)
  await p.screenshot({path:h.out+'/'+name+'.jpg',quality:91})
 }
 await quick(p)
 if(!process.argv.includes('--deck')){
  await press('m')
  await btn(p,'go:aquarium')
  await p.keyboard.down('Space')
  try{await p.locator('#s-interact:visible').filter({hasText:/수족관/}).waitFor({timeout:16000})}
  finally{await p.keyboard.up('Space')}
  await press('e')
  const obs=p.locator('dialog.bio')
  await obs.locator('.bio-class').waitFor({timeout:25000})
  await shot('homes')
  await obs.locator('.bio-class').click()
  await obs.locator('[data-pick=book]').click()
  await obs.locator('.bio-tabs').getByText('물고기 57종').waitFor()
  await shot('fishBook')
  await obs.locator('button[data-species=goldfish]').click()
  await p.locator('dialog.bio[data-species=goldfish][data-models=ready]').waitFor({timeout:20000})
  await obs.locator('[data-pick=info]').click()
  await shot('info',1100)
  await obs.locator('[data-pick=close]').click()
  await waitState(p,s=>s.unlocked)
 }
 await reach(p,'water')
 await press('2')
 const at=await waitState(p,s=>s.tool==='net'&&s.bugs.some(b=>b.habitat==='bank-river'))
 await shot('bank')
 for(let i=0;i<8;i++){
  const b=(await read(p)).bugs.find(b=>b.habitat==='bank-river'&&b.mode==='rest')
  if(!b){await p.waitForTimeout(550);continue}
  await walk(p,{x:b.x-1.39,z:b.z},.14,8000,true)
  const up=await hold(p,[...screenDir(1,0,at.northUp),'Shift'])
  await p.waitForTimeout(200);await up()
  if(!(await read(p)).bugs.some(b=>b.hit))continue
  await press('j');await p.waitForTimeout(920)
  if((await read(p)).box.length)break
 }
 const caught=(await read(p)).box[0]
 assert.ok(caught)
 const name=species[caught.species].name
 console.log('채집',name)
 await shot('caught')
 await btn(p,'keepbug')
 await press('1')
 await waitState(p,s=>s.tool==='weapon'&&s.unlocked)
 for(let i=0;i<5&&!/낚시/.test((await read(p)).prompt);i++)await press('Tab')
 await press('e')
 const phase=phase=>waitState(p,s=>s.trial?.phase===phase,14000)
 await phase('aim')
 const select=p.getByLabel('낚시 물길')
 await select.selectOption('reef')
 await shot('reef')
 await p.setViewportSize({width:390,height:844})
 await shot('phone')
 assert.ok(await select.isVisible())
 await p.setViewportSize({width:1366,height:768})
 await select.selectOption('lake')
 for(let pool=0;pool<4;pool++){
  await p.locator('[data-pool="'+pool+'"]').click()
  for(let bait=0;bait<3;bait++){
   await p.locator('[data-bait="'+bait+'"]').click()
   await p.waitForTimeout(70)
   if((await read(p)).trial.fish==='goldfish')break
  }
  if((await read(p)).trial.fish==='goldfish')break
 }
 assert.equal((await read(p)).trial.fish,'goldfish')
 await shot('lake')
 await press('e');await phase('bite');await press('e');await phase('reel')
 let held=false
 for(let i=0;i<300;i++){
  const c=(await read(p)).trial
  if(c.phase==='watch')break
  assert.equal(c.phase,'reel')
  const pull=!c.resist&&c.tension<.83
  if(pull!==held){held=pull;await p.keyboard[pull?'down':'up']('e')}
  await p.waitForTimeout(66)
 }
 await p.keyboard.up('e');await phase('watch')
 await shot('gold',1300)
 await press('e')
 await waitState(p,s=>s.catchBook.goldfish?.count===1,8500)
 const state=await h.state('student')
 for(const title of [name,'금붕어']){
  assert.ok(state.me.field.terrarium.study.field.includes(title))
  assert.ok(state.me.field.terrarium.found.includes(title))
 }
 assert.ok(!state.me.field.terrarium.found.includes('붕어'))
 await p.locator('#s-receipt').click()
 await btn(p,'journal')
 const text=await p.locator('.fb-study').innerText()
 assert.match(text,/물고기 1\/57/)
 assert.match(await p.locator('.fb-caption').innerText(),/2 \/ 107/)
 await shot('journal')
 await p.locator('summary').filter({hasText:'고요한 연못'}).click()
 await btn(p,'specimen:fish-goldfish')
 await shot('gold-3d',650)
 await btn(p,'backbook')
 const page=p.locator('.s-bug-book details[open]').filter({hasText:'데크 물가'})
 assert.equal(await page.locator('.fb-caught').count(),1)
 assert.equal(await page.locator('[data-pick^="specimen:bug-"]').count(),1)
 await page.locator('[data-pick="specimen:bug-'+caught.species+'-'+caught.mm+'"]').click()
 await shot('bug-3d',650)
 assert.deepEqual(h.errors,[])
 console.log('물가 채집·금붕어 낚시·개인 수첩·3D 재관찰 통과')
} catch(e){
 if(p){
  const {zone,hero,nav,point,prompt,tool,trial,box}=await h.read(p)
  console.log({zone,hero,nav,point,prompt,tool,trial,box})
  await h.shot(p,'trouble')
 }
 throw e
} finally {
 await h?.close()
 if(server.exitCode===null){const end=once(server,'exit');server.kill();await end}
 await rm(dir,{recursive:true,force:true})
}
