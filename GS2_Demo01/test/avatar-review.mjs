import {chromium} from 'playwright'
import fs from 'node:fs'
import assert from 'node:assert/strict'
const dest='evidence/avatar/'
fs.mkdirSync(dest,{recursive:true})
const origin=process.env.GS2_URL||'http://127.0.0.1:5297'
const browser=await chromium.launch({channel:'chrome',headless:true})
const sheets=process.argv.slice(2)
const errors=[]
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}})
  page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())})
  page.on('pageerror',e=>{console.log(e.message,e.stack);errors.push(e.message)})
  page.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,700))})
  for(const name of sheets.length?sheets:['faces','profile','mood','fits','moves','cards']){
    const [mode,part,w,h,n]=name.split('-')
    if(mode==='view')await page.setViewportSize({width:Number(w),height:Number(h)})
    else await page.setViewportSize({width:name==='editor'||name==='outfit'?1280:1260,height:name==='editor'||name==='outfit'?720:840})
    const outfit=['top','bottom','shoes','weapon','bag'].includes(part)
    const query=name==='editor'?'':name==='outfit'?'step=outfit':mode==='view'?'step='+(outfit?'outfit':'face')+'&n='+(n||'0'):'sheet='+name
    await page.goto(origin+'/test/avatar-preview.html?'+query)
    await page.waitForFunction(()=>window.loaded,null,{timeout:16000})
    if(name==='editor'||name==='outfit'||mode==='view'){
      if(part)await page.locator('[data-tab="'+part+'"]').click()
      await page.waitForSelector('.gsav[data-ready="yes"]',{timeout:10000})
      console.log(await page.evaluate(()=>{
        const b=document.querySelector('.gsav-scroll')
        return {scroll:b.scrollHeight-b.clientHeight,card:document.querySelector('.gsav-pick img').offsetHeight}
      }))
    }
    await page.waitForTimeout(250)
    await page.screenshot({path:dest+name+'.png',fullPage:true})
    console.log(name,'완료')
  }
  assert.deepEqual(errors,[])
} finally {await browser.close()}
