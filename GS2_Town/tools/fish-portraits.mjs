import {build} from 'vite'
import {chromium} from 'playwright'
import {readFile,readdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
// 실제 게임의 전시 모형으로 도감 그림판을 다시 만든다. 네트워크, 학급 서버 불필요.
const entry=resolve('tools/fish-portraits-browser.js')
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{
 write:false,target:'es2022',lib:{entry,formats:['iife'],name:'FishPortraits'}
}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage()
 const errors=[],read=new Set()
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.route('**/*',async route=>{
  const url=new URL(route.request().url())
  if(url.pathname==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"></html>'})
  assert.match(url.pathname,/^\/fish\/\d{4}\.glb$/)
  read.add(url.pathname)
  await route.fulfill({contentType:'model/gltf-binary',body:await readFile('public'+url.pathname)})
 })
 await p.goto('http://localhost/')
 const output=(Array.isArray(result)?result:[result]).flatMap(r=>r.output)
 await p.addScriptTag({content:output.find(a=>a.type==='chunk').code})
 const {url,count}=await p.evaluate(()=>FishPortraits.paint())
 assert.deepEqual(errors,[])
 const models=(await readdir('public/fish')).filter(f=>f.endsWith('.glb')).map(f=>'/fish/'+f)
 assert.equal(read.size,count)
 assert.deepEqual([...read].sort(),models.sort())
 await writeFile('public/fish/portraits.webp',Buffer.from(url.split(',')[1],'base64'))
 console.log('수조 표본',count,'개 렌더링 검사 통과 · GLB',read.size,'개')
}finally{await browser.close()}
