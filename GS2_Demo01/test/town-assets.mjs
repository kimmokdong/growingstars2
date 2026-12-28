import { chromium } from 'playwright'
import {mkdir, writeFile} from 'node:fs/promises'
const host=process.env.GS2_URL||'http://127.0.0.1:5297'
const out=new URL('../evidence/town/',import.meta.url)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
  const page=await browser.newPage({viewport:{width:1660,height:915}})
  const issues=[]
  page.on('console',e=>{if(e.type()==='error')issues.push(e.text().slice(0,450))})
  page.on('pageerror',e=>{issues.push(e.message);console.error(e.message)})
  await page.goto(host+'/test/town-assets.html')
  await page.waitForFunction(()=>window.catalogReport,undefined,{timeout:120000})
  const report=await page.evaluate(()=>window.catalogReport)
  await writeFile(new URL('assets.json',out),JSON.stringify({...report,issues},null,2)+'\n')
  await writeFile(new URL('assets.png',out),await page.locator('#sheet').screenshot())
  console.log(JSON.stringify({count:report.result.length,errors:report.errors,remaining:report.remaining,issues}).slice(0,950))
  if(issues.length||report.errors.length)process.exitCode=1
}finally{await browser.close()}
