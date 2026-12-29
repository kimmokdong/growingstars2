import {build} from 'vite'
import {chromium} from 'playwright'
import {mkdir,readFile,readdir,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const raw=process.argv.includes('--axes')
const entry=resolve('tools/insect-portraits-browser.js')
const result=await build({configFile:false,publicDir:false,logLevel:'warn',build:{
 write:false,target:'es2022',lib:{entry,formats:['iife'],name:'InsectPortraits'}
}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage(),errors=[],read=new Set()
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await p.route('**/*',async route=>{
  const path=new URL(route.request().url()).pathname
  if(path==='/')return route.fulfill({contentType:'text/html',body:'<!doctype html><html lang="ko"></html>'})
  assert.match(path,/^\/insects\/[\w-]+\.glb$/)
  read.add(path)
  await route.fulfill({contentType:'model/gltf-binary',body:await readFile('public'+path)})
 })
 await p.goto('http://localhost/')
 const output=(Array.isArray(result)?result:[result]).flatMap(r=>r.output)
 await p.addScriptTag({content:output.find(a=>a.type==='chunk').code})
 const filter=raw?process.argv.slice(process.argv.indexOf('--axes')+1):[]
 const names=(await readdir('public/insects')).filter(a=>a.endsWith('.glb')&&(!filter.length||filter.some(prefix=>a.startsWith(prefix)))).sort()
 if(raw){
  await mkdir('evidence/nature',{recursive:true})
  for(let i=0;i<names.length;i+=30){
   const sheet=await p.evaluate(list=>InsectPortraits.inspect(list),names.slice(i,i+30))
   await writeFile('evidence/nature/'+(filter.length?'candidates-':'axes-')+i+'.jpg',Buffer.from(sheet.split(',')[1],'base64'))
  }
 }else{
  const {url,count}=await p.evaluate(()=>InsectPortraits.paint())
  assert.equal(count,names.length)
  assert.equal(read.size,count)
  assert.deepEqual(errors,[])
  assert.match(url,/^data:image\/webp;base64,/)
  await writeFile('public/insects/portraits.webp',Buffer.from(url.split(',')[1],'base64'))
  console.log('곤충 도감',count,'종 · 208×124px, 10×'+Math.ceil(count/10))
 }
 assert.deepEqual(errors,[])
 if(raw)assert.equal(read.size,names.length)
 console.log('곤충 GLB',read.size,'개 렌더링 검사 통과')
}finally{await browser.close()}
