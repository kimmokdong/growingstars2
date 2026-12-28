import {btn,read} from './driver.mjs'
import assert from 'node:assert/strict'
const sel='canvas[data-specimen][data-ready=yes]'
export async function showModel(p,key){
 const canvas=p.locator(sel+'[data-specimen="'+key+'"]')
 await canvas.waitFor()
 await p.waitForFunction(selector=>{
  const cv=document.querySelector(selector)
  return cv&&cv.width>0&&cv.getContext('2d').getImageData(8,8,1,1).data[1]>70
 },sel)
 assert.ok(await canvas.evaluate(c=>c===document.activeElement))
 assert.equal((await read(p)).paused,true)
 return canvas
}
export async function checkModel(p,key,shot){
 const start=await read(p)
 await btn(p,'specimen:'+key)
 const cv=await showModel(p,key)
 await shot(p,'model-'+key,320)
 const angle=await cv.evaluate(c=>c.toDataURL('image/jpeg',.65))
 await p.keyboard.press('ArrowLeft')
 await p.keyboard.press('ArrowLeft')
 await p.keyboard.press('Space')
 await shot(p,'motion-'+key,395)
 const other=await cv.evaluate(c=>c.toDataURL('image/jpeg',.65))
 assert.notEqual(angle===other,true,'모형이 화면에서 움직여야 함')
 const current=await read(p)
 assert.equal(current.zone,start.zone)
 assert.equal(current.hero.x,start.hero.x)
 assert.equal(current.hero.z,start.hero.z)
 assert.deepEqual(current.bag,start.bag)
 await p.keyboard.press('Home')
 await p.keyboard.press('Escape')
 const record=p.locator('[data-pick="specimen:'+key+'"]')
 await record.waitFor()
 assert.ok(await record.evaluate(c=>document.activeElement===c))
 assert.equal(await p.locator(sel).count(),0)
}
export async function modelLayout(p,shot){
 const old=p.viewportSize()
 const metrics=[]
 try{
   for(const [width,height] of [[1366,768],[1024,768],[768,1024],[844,390],[390,844]]){
     await p.setViewportSize({width,height})
     await shot(p,'model-'+width,235)
     const r=await p.locator('#s-panel').evaluate(el=>{
       const nodes=['.s-body','.fb-notes','.fb-scene','.fb-links','.fb-controls']
       const {width:w,height:h}=el.querySelector('canvas[data-specimen]').getBoundingClientRect()
       const overflow=nodes.map(s=>el.querySelector(s)).map(d=>[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight])
       return {width:innerWidth,height:innerHeight,w,h,overflow}
     })
     metrics.push(r)
     assert.ok(r.w>185&&r.h>124&&r.overflow.every(([x,y])=>x<=1&&y<=1),JSON.stringify(r))
   }
 }finally{await p.setViewportSize(old)}
 return metrics
}
