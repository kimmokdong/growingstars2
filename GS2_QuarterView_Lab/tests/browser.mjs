import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'
import { mkdir, writeFile } from 'node:fs/promises'
import { cpus, platform, release } from 'node:os'
import assert from 'node:assert/strict'

const out = 'output/playwright'
await mkdir(out+'/temp',{recursive:true})
const errors = [], external = []
const browser = await chromium.launch({channel:process.env.GS2_CHROME ?? 'chrome',headless:true})
const url = pathToFileURL(resolve('그로잉스타즈2.html')).href
const args = new Set(process.argv.slice(2))
const facts = {
  cpu:cpus()[0].model.trim(), os:platform()+' '+release(),chrome:browser.version(), headless:true, offline:true
}
async function open(width=1280,height=720,tablet=false,params='lab&manual&clean') {
  const page=await browser.newPage({viewport:{width,height},hasTouch:tablet,isMobile:tablet,deviceScaleFactor:1,offline:true})
  page.on('request',req=>{if(req.url().startsWith('http'))external.push(req.url())})
  page.on('pageerror',err=>{console.error(err); errors.push(String(err))})
  page.on('console',msg=>{if (msg.type()==='error' || msg.type()==='warning') {
    console.warn(msg.text());errors.push(msg.text())
  }})
  await page.goto(url+(params?'?'+params:''))
  await page.waitForSelector('html[data-ready="true"]',{state:'attached',timeout:15000})
  await page.evaluate(()=>document.fonts.ready)
  if(params.includes('lab')){
    facts.gpu=await page.evaluate(()=>{
      const gl=window.gs.stage.renderer.getContext()
      const ext=gl.getExtension('WEBGL_debug_renderer_info')
      return ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
    })
  }
  return page
}
const save=(name,data)=>writeFile(out+'/'+name+'.json',JSON.stringify(data,null,2)+'\n')
try {
  const { run } = args.has('--bench') ? await import('./benchmark.mjs') : args.has('--stress') ? await import('./stress.mjs') : await import('./interactions.mjs')
  await run({out,open,save,facts,errors,external,args})
  assert.deepEqual(errors,[],'브라우저 오류와 경고')
  assert.deepEqual(external,[],'독립 파일에서 외부 요청이 발생함')
  console.log('브라우저 점검 완료',facts)
} finally {
  await browser.close()
}
