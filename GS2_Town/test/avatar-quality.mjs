import fs from 'node:fs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5303'
const phase=process.argv[2]||'after'
assert.ok(['before','after','review'].includes(phase))
const path='evidence/avatar/'+phase+'/'
if(phase==='before'&&fs.existsSync(path+'measures.json'))throw new Error('개선 전 기준 자료는 이미 저장했습니다.')
fs.mkdirSync(path,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[]
try{
 const p=await browser.newPage({viewport:{width:1280,height:720}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await p.goto(host+'/test/avatar-quality.html')
 await p.waitForFunction(()=>window.review)
 for(const name of process.argv.length>3?process.argv.slice(3):['portrait','angles','clothing','silhouettes','faces','hands','tools','hairFit','pleats']){
   const data=await p.evaluate(name=>window.review.capture(name),name)
   fs.writeFileSync(path+name+'.png',Buffer.from(data.split(',')[1],'base64'))
 }
 const measures=await p.evaluate(()=>window.review.numbers())
 let crowd
 if(phase==='after'){
   const {png,...metrics}=await p.evaluate(()=>window.review.crowd())
   fs.writeFileSync(path+'crowd.png',Buffer.from(png.split(',')[1],'base64'))
   crowd=metrics
   assert.equal(crowd.students,24)
   assert.equal(crowd.drawCalls,24)
   assert.equal(crowd.geometriesAfter,0)
   assert.equal(crowd.texturesAfter,1)
 }
 assert.deepEqual(errors,[])
 fs.writeFileSync(path+'measures.json',JSON.stringify({version:browser.version(),measures,crowd},null,2)+'\n')
 console.log(measures,crowd||'')
}finally{await browser.close()}
