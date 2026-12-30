import {harness,quick,btn,read,reset,waitState,displayItem,walk} from './driver.mjs'
import {reach} from './routes.mjs'
import assert from 'node:assert/strict'
import {recordGame} from './capture.mjs'
import {checkModel,showModel,modelLayout} from './watch-model.mjs'
const film=process.argv.includes('--film')
let stopClip
const h=await harness('river')
const {open,shot,save,state}=h
const results=[]
const arrival={receipts:[]}
const gap=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
let p
try{
 const t=await open('teacher')
 await reset(t)
 const tv=await open('tv')
 p=await open('student')
 const press=()=>p.keyboard.press('e')
 const phase=(what,extra=()=>true,ms=7000)=>waitState(p,q=>q.trial?.phase===what&&extra(q.trial),ms)
 await quick(p)
 const q=await reach(p,'fish',shot)
 assert.equal(q.point,'water')
 await shot(p,'deck')
 const begin=async()=>{
   const from=(await read(p)).hero
   await press()
   const at=await phase('aim')
   assert.equal(at.unlocked,true)
   assert.equal(at.trial.tries,0)
   assert.equal(at.trial.entry.ready,true)
   assert.ok(gap(from,at.trial.entry.from)<.001)
   assert.ok(gap(at.hero,at.trial.entry.to)<.009)
   assert.equal(await p.locator('[data-pick="begin:fish"]:visible').count(),0)
   return at
 }
 // 실제 방향키로 데크의 물가와 뒤쪽 두 위치를 확인한다.
 await walk(p,{x:584.64,z:-133.12},.115,5600,true)
 await waitState(p,q=>q.hero.speed===0)
 const near=await begin()
 assert.ok(near.trial.entry.meters<.001)
 arrival.still=near.trial.entry
 await shot(p,'still')
 await p.locator('#s-stop').click()
 await btn(p,'end')
 const back=await waitState(p,q=>q.unlocked&&!q.activity)
 assert.ok(gap(near.hero,back.hero)<.001)
 assert.equal(back.zone,'town')
 assert.equal(back.field.anchor,false)
 assert.equal(await p.locator('.river-gauge').count(),0)
 arrival.cancel=back.hero
 await walk(p,{x:582.93,z:-131.91},.115,5500,true)
 const edge=await waitState(p,q=>q.hero.speed===0)
 assert.equal(edge.point,'water')
 await press()
 await phase('prepare')
 const samples=p.evaluate(async()=>{
   const samples=[]
   for(let i=0;i<300;i++){
     const s=window.__gs2.read(),entry=s.trial?.entry
     if(!entry)throw Error('준비 중 낚시 종료')
     samples.push({x:s.hero.x,z:s.hero.z,speed:s.hero.speed,elapsed:entry.elapsed,open:entry.opened,rod:entry.extended,span:entry.span})
     if(entry.ready)break
     await new Promise(r=>requestAnimationFrame(r))
   }
   return samples
 })
 const [path]=await Promise.all([samples,(async()=>{
   await shot(p,'approach',182)
   await waitState(p,q=>q.trial?.entry?.extended>.13)
   await shot(p,'raise',0)
 })()])
 const ready=await phase('aim')
 assert.ok(ready.trial.entry.meters>1)
 assert.ok(gap(edge.hero,ready.trial.entry.from)<.001)
 assert.ok(gap(ready.hero,ready.trial.entry.to)<.001)
 assert.ok(path.some(step=>step.speed>.45&&step.speed<=2.1))
 assert.ok(path.some(step=>step.open>0&&step.open<1&&step.rod>0&&step.rod<1))
 for(const [i,step] of path.entries()){
   assert.ok(gap(step,{x:584.6,z:-133})<=2.35)
   assert.ok(step.x<585.0)
   if(!i)continue
   assert.ok(gap(step,path[i-1])<=.14)
   assert.ok(step.open>=path[i-1].open)
   assert.ok(step.span<=path[i-1].span+.00001)
 }
 arrival.approach={...ready.trial.entry,path}
 await save('entry',arrival)
 await shot(p,'aim')
 await shot(tv,'tv-activity')
 assert.equal((await state('tv')).doing.fish,1)
 await p.locator('[data-pool="0"]').click()
 await press()
 await phase('wait',c=>c.age>.44)
 const floating=await read(p)
 assert.ok(Math.abs(floating.trial.bobber[2]-floating.hero.z-.28)<.01)
 await press()
 await phase('again')
 await shot(p,'early',375)
 await press()
 await phase('aim')
 await press()
 await phase('bite')
 await p.keyboard.down('e')
 await phase('again')
 await p.keyboard.up('e')
 assert.equal(Object.keys((await read(p)).catchBook).length,0)
 await shot(p,'snap',410)
 await press()
 const ids=['silver','sunny','loach','koi']
 for(const [i,id] of ids.entries()){
   if(i!==0)await begin()
   if(i===0)await p.locator('[data-pool="0"]').click()
   else for(let j=0;j<i;j++){await p.keyboard.press('ArrowRight',{delay:78});await p.waitForTimeout(70)}
   const start=await phase('aim')
   assert.equal(start.trial.fish,id)
   if(i===0&&film){stopClip=await recordGame(p,h.out+'/sori-stream');await p.waitForTimeout(810)}
   await press()
   await phase('cast',c=>c.age>.12)
   if(i===0)await shot(p,'cast',75)
   await phase('wait',c=>c.age>.23)
   if(i===0)await shot(p,'wait')
   await phase('bite')
   if(i===0)await shot(p,'bite',50)
   await press();await phase('reel')
   let hold=false,snap=false,calm=false
   const started=Date.now()
   try{
    for(;;){
     const now=await read(p),c=now.trial
     if(c.phase==='watch')break
     if(Date.now()-started>23000||c.phase!=='reel')throw Error('감기 실패 '+JSON.stringify(c))
     const need=!c.resist&&c.tension<.83
     if(need!==hold){if(need)await p.keyboard.down('e');else await p.keyboard.up('e');hold=need}
     if(!snap&&c.resist&&i===0){snap=true;await shot(p,'resistance')}
     if(!calm&&hold&&c.reeled>.47&&i===0){calm=true;await shot(p,'reel')}
     await p.waitForTimeout(72)
    }
   }finally{await p.keyboard.up('e')}
   const observed=await phase('watch',c=>c.age>1.57)
   assert.equal(observed.trial.show,true)
   assert.equal(observed.trial.fish,id)
   assert.equal(Object.keys(observed.catchBook).length,i)
   await shot(p,'caught-'+id)
   await press()
   await phase('release',c=>c.age>.31)
   if(i===0)await shot(p,'release')
   const done=await waitState(p,q=>q.bag.includes('fish')&&!q.activity&&q.unlocked&&q.catchBook[id]?.count===1,8400)
   assert.equal(done.paused,false)
   assert.equal(done.field.anchor,false)
   assert.ok(gap(observed.hero,done.hero)<.001)
   const receipt=p.locator('#s-receipt')
   await receipt.waitFor({state:'visible'})
   assert.ok((await receipt.innerText()).includes(observed.trial.length+' cm'))
   if(i===0)await shot(p,'receipt',235)
   await receipt.click()
   await waitState(p,q=>q.paused)
   arrival.receipts.push(id)
   assert.equal(done.catchBook[id].count,1)
   assert.equal(done.catchBook[id].best,observed.trial.length)
   assert.equal(done.bag.length,1)
   await shot(p,'report-'+id)
   if(i===0&&stopClip){await p.waitForTimeout(1030);await stopClip();stopClip=null}
   console.log('방류',id,done.catchBook[id])
   results.push({id,cm:observed.trial.length,pulses:observed.trial.pulses,misses:observed.trial.misses})
   if(i!==ids.length-1){await btn(p,'close');await waitState(p,q=>q.unlocked)}
 }
 await btn(p,'journal')
 await shot(p,'collection')
 assert.equal(await p.locator('.fb-seen').count(),4)
 assert.equal(await p.locator('.fb-wild .a-records button').count(),57)
 assert.equal(await p.locator('.a-records button').count(),57+6) // 낚을 수 있는 물고기와 방해꾼
 assert.equal(await p.locator('#s-panel [data-pick*="action-butterfly-"]').count(),0)
 assert.match(await p.locator('.fb-caption').innerText(),/4\s*\/\s*107/)
 await checkModel(p,'fish-koi',shot)
 if(film)stopClip=await recordGame(p,h.out+'/fieldbook')
 if(film)await p.waitForTimeout(570)
 await btn(p,'specimen:fish-silver')
 for(const id of ids){
   if(id!=='silver')await p.getByRole('button',{name:'다음 친구'}).click()
   await showModel(p,'fish-'+id)
   await shot(p,'detail-'+id,film?730:240)
   await p.keyboard.press('ArrowRight');await p.keyboard.press('Space')
   if(film)await p.waitForTimeout(1420)
 }
 await p.getByRole('button',{name:'다음 친구'}).click()
 await showModel(p,'fish-silver')
 if(film){await p.waitForTimeout(610);await stopClip();stopClip=null}
 await p.getByRole('button',{name:'이전 친구'}).click()
 await showModel(p,'fish-koi')
 await save('field-layout',await modelLayout(p,shot))
 await btn(p,'turn:-1');await btn(p,'turn:1');await btn(p,'motion')
 await btn(p,'backbook')
 await btn(p,'close')
 await p.keyboard.press('b')
 await shot(p,'bag')
 await displayItem(p,'fish',shot)
 assert.equal((await read(p)).feature,'koi')
 await shot(p,'desk-last')
 assert.equal(await p.locator('.s-display button').count(),4)
 await btn(p,'put:fish:sunny')
 await waitState(p,q=>q.feature==='sunny')
 await shot(p,'desk-picked')
 assert.equal((await state('tv')).seats[0].display,null)
 await btn(p,'share')
 await waitState(p,q=>q.shares===1)
 await shot(t,'teacher')
 await shot(tv,'tv')
 assert.equal((await state('tv')).shares[0].item,'fish')
 assert.equal((await state('tv')).shares[0].fish,'sunny')
 await btn(p,'put:fish:loach');await waitState(p,q=>q.feature==='loach')
 assert.equal((await state('tv')).seats[0].detail,'sunny')
 assert.equal((await state('tv')).shares[0].fish,'sunny')
 await shot(p,'desk-after')
 await shot(tv,'tv-after')
 assert.doesNotMatch(JSON.stringify(await state('teacher')),/catchBook|battleLog|fastest/)
 assert.deepEqual(h.errors,[])
 await save('entry',arrival)
 await save('results',results)
} catch(e){
 if(p){console.log(JSON.stringify(await read(p).catch(()=>null)).slice(-1300));await shot(p,'issue').catch(()=>{})}
 throw e
}finally{if(stopClip)await stopClip();await h.close()}
