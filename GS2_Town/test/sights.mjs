import {harness,btn,quick,read,waitState,walk,reset} from './driver.mjs'
import {reach} from './routes.mjs'
import assert from 'node:assert/strict'
const h=await harness('sights')
let p
const {open,shot,save,state}=h
const reports=[]
const views=process.argv.slice(2).filter(x=>/^P\d+$/.test(x))
if(!views.length)views.push('P5','P6','P7','P8','P11','P9','P10')
try{
 const t=await open('teacher');await reset(t)
 const tv=await open('tv')
 p=await open('student')
 await quick(p)
 for(const id of views){
  await reach(p,id)
  const q=await waitState(p,v=>v.trail&&!v.path.length)
  assert.equal(q.trail.id,id)
  const distance=Math.hypot(q.hero.x-q.trail.x,q.hero.z-q.trail.z)
  assert.ok(distance>12&&distance<21)
  const clue=await p.locator('#s-hint').innerText()
  assert.ok(clue.includes('찾아요'))
  await shot(p,id+'-before')
  await walk(p,q.trail,1.14,8500)
  const here=await waitState(p,v=>v.point===id)
  await shot(p,id+'-view')
  await p.keyboard.press('e')
   await p.locator('#s-receipt').waitFor({timeout:10000})
   assert.equal((await p.evaluate(()=>window.__gs2.read())).paused,false)
   await p.keyboard.press('r')
  const result=await waitState(p,v=>v.photos.includes(id)&&v.paused,8200)
  assert.equal(result.photos.length,reports.length+1)
  await shot(p,id+'-stamp',470)
  const photo=(await state('student')).me.photos[id]
  reports.push({id,distance,clue,name:q.trail.name,x:here.hero.x,z:here.hero.z,bytes:Buffer.from(photo.split(',')[1],'base64').length})
  console.log('발견',id,q.trail.name,distance.toFixed(2),photo.length)
  await save('results',reports)
  await btn(p,'close')
  await waitState(p,v=>v.unlocked)
  await p.keyboard.press('m')
  await shot(p,id+'-map',315)
  await btn(p,'close')
 }
 const saved=(await state('student')).me.photos
 assert.equal(new Set(Object.values(saved)).size,views.length)
 await p.keyboard.press('m')
 await btn(p,'scenes')
 await shot(p,'book')
 await btn(p,'close')
 await p.keyboard.press('Home')
 await waitState(p,q=>q.zone==='class'&&q.prompt==='내 책상')
 await p.keyboard.press('e')
 await btn(p,'put:explore:'+views.at(-1))
 await waitState(p,q=>q.display==='explore')
 await shot(p,'desk')
 assert.equal(await p.locator('.s-display [data-pick^="put:explore:"]').count(),views.length)
 await btn(p,'share')
 await waitState(p,q=>q.shares===1)
 assert.equal((await state('tv')).shares[0].photo,saved[views.at(-1)])
 await shot(tv,'tv')
 assert.deepEqual(h.errors,[])
} catch(e){
 if(p){
  await shot(p,'issue')
  const q=await read(p);await save('stopped',q)
  console.log(JSON.stringify(q).slice(0,1400))
 }
 throw e
}finally{await h.close()}
