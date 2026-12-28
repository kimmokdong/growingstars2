import {harness,btn,quick,reset,read,follow,depart,waitState} from './driver.mjs'
import assert from 'node:assert/strict'
const h=await harness('atlas')
const {open,shot,save}=h
const log=[]
let p
try{
 const t=await open('teacher')
 await reset(t)
 const tv=await open('tv')
 p=await open('student')
 await quick(p)
 for(const [w,height] of [[1366,768],[1024,640],[768,1024],[844,390]]){
  await p.setViewportSize({width:w,height})
  await p.keyboard.press('m')
  for(const key of ['map','districts','scenes','hunts',...(process.argv.includes('--interim')?[]:['journal'])]){
    if(key!=='map')await btn(p,key)
    await p.waitForTimeout(210)
    const layout=await p.evaluate(()=>{
      const body=document.querySelector('#s-panel .s-body')
      const overflow=[...body.querySelectorAll('button')].filter(b=>b.scrollWidth>b.clientWidth+3).map(b=>b.innerText)
      const tabs=body.querySelector('.a-tabs')
      return {overflow,tabs:tabs.scrollWidth-tabs.clientWidth,dx:body.scrollWidth-body.clientWidth,dy:body.scrollHeight-body.clientHeight}
    })
    log.push({w,height,key,...layout})
    if(w===1366||w===1024||key==='districts')await shot(p,key+'-'+w,50)
  }
  await p.keyboard.press('Escape')
  await waitState(p,q=>!q.paused)
 }
 await p.setViewportSize({width:1366,height:768})
 await shot(t,'teacher')
 await shot(tv,'tv')
 console.log(log)
 await save('layout',log)
 if(!process.argv.includes('--panels')){
  await p.keyboard.press('m');await btn(p,'go:fish')
  await depart(p)
  let a=await follow(p)
  assert.equal(a.point,'bus0')
  assert.equal(a.to,'bus4')
  await shot(p,'station')
  await p.keyboard.press('e')
  await p.locator('[data-pick="ride:bus4"]').waitFor()
  await shot(p,'boarding')
  assert.equal(await p.evaluate(()=>document.activeElement.dataset.pick),'ride:bus4')
  await p.keyboard.press('Enter')
  await waitState(p,q=>q.hero.x>500&&q.path.length)
  await shot(p,'arrival',330)
  const d=await follow(p)
  assert.equal(d.point,'water')
  await shot(p,'water')
  await p.keyboard.press('e')
  await waitState(p,s=>s.unlocked&&s.activity==='fish'&&s.trial.phase==='aim')
  await shot(p,'first-cast')
 }
 assert.equal(log.filter(z=>z.overflow.length||z.dx>2||z.tabs>2).length,0,'지도의 가로 넘침')
 assert.deepEqual(h.errors,[])
} catch(e){
 if(p){await shot(p,'error').catch(()=>{});console.log(await read(p).catch(()=>null))}
 throw e
}finally{await h.close()}
