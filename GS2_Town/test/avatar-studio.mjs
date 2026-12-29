// 실행 중인 게임과 별도로 로컬에서 동일한 구도와 시각을 재현한다.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const name=process.argv[2]??'after'
assert.match(name,/^[a-z0-9-]+$/)
const out='evidence/avatar-studio/'+name+'/'
mkdirSync(out,{recursive:true})
const server=await createServer({server:{host:'127.0.0.1',port:0,hmr:false},logLevel:'error'})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,1600))})
  await page.goto(server.resolvedUrls.local[0]+'test/avatar-quality.html')
  await page.waitForFunction(()=>window.review)
  const list=process.argv.slice(3)
  for(const key of list.length?list:['ponytail','shorts','distance','jaw','fifth','contours','quarter','duo','long','profile','styles','clothes','motion','shoes','themes','tailoring','faces','sling','pins']){
    const data=await page.evaluate(k=>window.review.capture(k),key)
    writeFileSync(out+key+'.png',Buffer.from(data.split(',')[1],'base64'))
    console.log(out+key+'.png')
  }
  assert.deepEqual(errors,[])
}finally{
  await browser?.close()
  await server.close()
}
