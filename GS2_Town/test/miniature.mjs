import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const dest='evidence/miniature/'
fs.mkdirSync(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
  const page=await browser.newPage({viewport:{width:1480,height:1218}})
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
  page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,1300))}})
  await page.goto(host+'/test/miniature.html?audit')
  await page.waitForFunction(()=>window.miniature,null,{timeout:9000})
  const views=process.argv.length>2?process.argv.slice(2):['front','turn','desk','back']
  let previous
  for(const name of views){
     assert.match(name,/^(front|turn|desk|back)$/)
     const {png,stats}=await page.evaluate(name=>window.miniature(name),name)
     fs.writeFileSync(dest+name+'.png',Buffer.from(png.split(',')[1],'base64'))
     assert.equal(stats.length,12)
     for(const row of stats){
       assert.equal(row.calls,1)
       assert.deepEqual(row.empty,{textures:0,geometries:0})
     }
     if(previous)assert.deepEqual(stats,previous)
     previous=stats
     console.log(name,stats.length)
  }
  assert.deepEqual(errors,[])
  fs.writeFileSync(dest+'chrome.json',JSON.stringify({browser:browser.version(),views,stats:previous,errors},null,2)+'\n')
}finally{await browser.close()}
