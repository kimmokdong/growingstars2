import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
// 3D 리그와 도감의 실제 소품을 투명 WebP로 렌더한다. 학생 월드에 사용하는 배경은 없다.
const browser=await chromium.launch({channel:'chrome',headless:true})
const base=process.env.GS2_URL||'http://127.0.0.1:5304'
assert.equal(new URL(base).hostname,'127.0.0.1')
try{
 const tab=await browser.newPage()
 tab.on('pageerror',e=>console.log(String(e),e.stack))
 await tab.goto(base+'/test/hub-art.html')
 await tab.waitForFunction(()=>!!window.ready,{},{timeout:17000})
 const outputs=await tab.evaluate(()=>window.ready)
 const path=process.argv.includes('--emit')?'public/launch':'evidence/hub-art'
 await mkdir(path,{recursive:true})
 for(const id of ['friends','pupil','teacher','screen']){
   const data=outputs[id]
   assert.match(data,/^data:image\/webp;base64,/)
   const buffer=Buffer.from(data.split(',')[1],'base64')
   console.log(id,buffer.length)
   await writeFile(path+'/'+id+'.webp',buffer)
 }
}finally{await browser.close()}
