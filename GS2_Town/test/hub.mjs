import {harness,base} from './driver.mjs'
import assert from 'node:assert/strict'
const h=await harness('opening')
const sizes=[]
try{
 const p=await h.open('')
 await p.locator('.hub-copy').waitFor()
 await p.evaluate(()=>document.fonts.ready)
 const urls=['student','teacher','tv'].map(n=>base+'/'+n)
 assert.deepEqual(await p.locator('.launch-links a').evaluateAll(els=>els.map(el=>el.href)),urls.map(n=>n+'?room=stars'))
 await p.locator('#more').click()
 assert.deepEqual(await p.locator('.demo-links a').evaluateAll(els=>els.map(el=>el.href)),urls)
 await p.keyboard.press('Escape')
 await p.locator('#classmates').click()
 assert.equal(await p.locator('.hub-classmates a').count(),24)
 await p.keyboard.press('Escape')
 const lessons=[]
 for(const tour of await p.locator('[data-tour]').all()){
  await tour.click()
  await p.evaluate(()=>document.querySelector('aside img').decode())
  lessons.push(await p.locator('aside p').innerText())
 }
 assert.equal(new Set(lessons).size,5)
 await p.locator('[data-tour="0"]').click()
 for(const [width,height]of [[1440,900],[1366,768],[1280,720],[1024,768],[768,1024],[844,390],[390,844]]){
  await p.setViewportSize({width,height})
  await h.shot(p,'hub-'+width,200)
  const r=await p.evaluate(()=>{
   const failures=[]
   const bounds=el=>el.getBoundingClientRect()
   const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>3&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>3
   const hubs=[...document.querySelectorAll('.launch-links a')]
   for(const a of hubs){
     const text=document.createRange();text.selectNodeContents(a.querySelector('.hub-card'))
     const image=bounds(a.querySelector('img'))
     if([...text.getClientRects()].some(r=>overlap(r,image)))failures.push(a.querySelector('h3').innerText)
   }
   for(const img of document.images)if(!img.naturalWidth)failures.push(img.src)
   return {failures,dx:document.documentElement.scrollWidth-innerWidth,dy:document.documentElement.scrollHeight-innerHeight}
  })
  sizes.push({width,height,...r})
 }
 await p.setViewportSize({width:1366,height:768})
 for(const id of ['more','how']){
   await p.locator('#'+id).click()
   await h.shot(p,id)
   await p.keyboard.press('Escape')
   assert.equal(await p.locator('dialog').isVisible(),false)
 }
 await h.save('results',{sizes,lessons})
 console.table(sizes)
 assert.deepEqual(h.errors,[])
 assert.ok(sizes.every(s=>s.dx===0))
}finally{await h.close()}
