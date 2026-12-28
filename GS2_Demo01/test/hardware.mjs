import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const path=resolve('../학교기기_24명_성능측정.html')
const dest='evidence/hardware'
await mkdir(dest,{recursive:true})
const br=await chromium.launch({channel:'chrome',headless:true})
const p=await br.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
const result={browser:br.version(),errors:[],outbound:[],checks:[],ok:false}
p.on('pageerror',e=>result.errors.push(e.stack))
p.on('console',m=>{if(m.type()==='error')result.errors.push(m.text())})
p.on('request',r=>{if(!/^(file:|data:|blob:)/.test(r.url()))result.outbound.push(r.url())})
const check=(condition,label)=>{assert.ok(condition,label);result.checks.push(label);console.log(label)}
p.setDefaultTimeout(8300)
const shot=async name=>p.screenshot({path:dest+'/'+name+'.png'})
try{
 await p.context().setOffline(true)
 await p.goto(pathToFileURL(path).toString())
 await p.locator('#start:enabled').waitFor()
 await p.waitForTimeout(1300)
 check(await p.locator('#number').textContent()==='24명 교실','오프라인 24명 교실 초기화')
 await shot('pairs')
 for(const name of ['groups','single','u','pairs']){
   await p.selectOption('#layout',name)
   await p.waitForTimeout(230)
   if(name==='groups')await shot('groups')
 }
 await p.click('#start')
 await p.waitForTimeout(660)
 check(await p.locator('#number').textContent()==='5명 교실','비교용 5명 교실로 전환')
 await p.setViewportSize({width:1024,height:768})
 await p.locator('#start:enabled').waitFor()
 check((await p.locator('#note').textContent()).includes('다시'),'창 크기가 바뀌면 측정 초기화')
 await p.setViewportSize({width:1280,height:720})
 await p.waitForTimeout(350)
 await p.click('#start')
 await p.waitForTimeout(5900)
 await shot('five')
 await p.waitForFunction(()=>document.querySelector('#number').innerText==='24명 교실',undefined,{timeout:18000})
 await p.waitForTimeout(4370);await shot('twenty-four')
 await p.locator('#table:visible').waitFor({timeout:21500})
 await shot('summary')
 result.rows=await p.locator('#rows tr').allTextContents()
 check(result.rows.length===2,'5명과 24명의 두 구간 결과')
 const [download]=await Promise.all([p.waitForEvent('download'),p.click('#save')])
 await download.saveAs(dest+'/sample.txt')
 result.text=await readFile(dest+'/sample.txt','utf8')
 check(result.text.includes('24명')&&result.text.includes('5명')&&result.text.includes('95%'),'익명 측정 결과 파일')
 await p.click('#back')
 await p.setViewportSize({width:390,height:800})
 await p.waitForTimeout(400)
 await shot('narrow')
 check(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('footer').getBoundingClientRect().left>=0),'좁은 창에서 측정 버튼 유지')
 check(!result.outbound.length&&!result.errors.length,'외부 요청 및 콘솔 오류 0건')
 console.log(result.text);result.ok=true
}catch(e){
 console.log(result.errors)
 await shot('failure');throw e
}finally{
 await br.close()
 await writeFile(dest+'/results.json',JSON.stringify(result,null,2))
}
