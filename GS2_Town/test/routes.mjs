import {btn,read,depart,follow,waitState} from './driver.mjs'
import assert from 'node:assert/strict'
export async function target(p,id){
 await p.keyboard.press('m')
 if(id.startsWith('arena'))await btn(p,'hunts')
 if(id.startsWith('P'))await btn(p,'scenes')
 if(id.startsWith('bus'))await btn(p,'districts')
 await btn(p,'go:'+id)
 await waitState(p,s=>s.unlocked&&s.nav===id&&(s.goal||s.trail))
 if((await read(p)).zone==='class')await depart(p)
 return waitState(p,s=>s.unlocked&&(s.goal||s.trail),12000)
}
export async function reach(p,id,shot){
 const a=await target(p,id)
 console.log('목적지',id,a.goal?.label,a.to)
 let q=await follow(p,Math.max(52000,Math.ceil((a.path??[]).length*1200)))
 if(q.to){
   assert.equal(q.point,q.from)
   const bus='ride:'+q.to
   if(shot)await shot(p,id+'-from',200)
   await p.keyboard.press('e')
   const link=p.locator('[data-pick="'+bus+'"]')
   await link.waitFor()
   if(shot)await shot(p,id+'-ticket',210)
   assert.equal(await p.evaluate(()=>document.activeElement.dataset.pick),bus)
   await p.keyboard.press('Enter')
   await waitState(p,q=>q.unlocked&&!q.to&&q.nav===id&&(q.goal||q.trail),10000)
   if(shot)await shot(p,id+'-arrive',350)
   q=await follow(p,58000)
 }
 return q
}
