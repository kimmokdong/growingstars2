import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'

const dest='evidence/creatures/'
fs.mkdirSync(dest,{recursive:true})
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1366,height:768},hasTouch:true})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1500))}})
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await page.goto(host+'/test/creature-view.html?audit',{timeout:9000})
 await page.waitForFunction(()=>window.creatureCheck,null,{timeout:8000})
 const screens=process.argv.length>2?process.argv.slice(2):['angles','poses','pair','eraser','ink','ruler','clip','owl','audit','touch']
 for(const name of screens){
   if(name==='audit'||name==='touch')continue
   assert.match(name,/^(angles|poses|pair|eraser|ink|ruler|clip|owl)$/)
   const data=await page.evaluate(name=>window.creatureCheck.sheet(name),name)
   fs.writeFileSync(dest+name+'.png',Buffer.from(data.split(',')[1],'base64'))
   console.log(name)
 }
 if(screens.includes('audit')){
   const measures=await page.evaluate(()=>window.creatureCheck.measure())
   const {assets,photo}=await page.evaluate(()=>window.creatureCheck.inspect())
   fs.writeFileSync(dest+'catalog.png',Buffer.from(photo.split(',')[1],'base64'))
   console.log(measures[0])
   for(const row of measures){
     assert.deepEqual(row,measures[0]);assert.equal(row.calls,5)
     assert.deepEqual(row.active,{geometries:5,textures:6})
     assert.deepEqual(row.empty,{geometries:0,textures:0})
   }
   assert.equal(assets.length,5)
   for(const {info,memory} of assets){
     assert.equal(info.calls,1);assert.ok(info.views.every(n=>n>0)&&info.footprint.every(n=>n>80))
     assert.equal(memory.geometries,0);assert.equal(memory.textures,0)
     console.log(info.id,info.size,info.triangles,info.bones)
   }
   fs.writeFileSync(dest+'chrome.json',JSON.stringify({browser:browser.version(),measures,assets,errors},null,2)+'\n')
 }
 if(screens.includes('touch')){
   await page.goto(host+'/test/creature-view.html')
   await page.waitForSelector('#stage canvas')
   await page.keyboard.press('3')
   assert.equal(await page.locator('#picks [aria-pressed=true]').textContent(),'줄자 도마뱀')
   await page.locator('#picks button').last().tap()
   await page.locator('#phases button').nth(2).tap()
   assert.equal(await page.locator('#phases [aria-pressed=true]').textContent(),'예고')
   assert.equal(await page.locator('#picks [aria-pressed=true]').textContent(),'책장 올빼미')
   const session=await page.context().newCDPSession(page)
   for(const [type,x] of [['touchStart',701],['touchMove',753],['touchEnd',753]])
     await session.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchEnd'?[]:[{x,y:367,id:1}]})
   await page.waitForTimeout(870)
   await page.screenshot({path:dest+'preview.png'})
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
