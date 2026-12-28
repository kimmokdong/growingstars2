import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {readFile,stat,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
const root=resolve(process.argv[2]??'evidence')
const browser=await chromium.launch({channel:'chrome',headless:true})
const errors=[],trials=[]
try{
 const p=await browser.newPage({viewport:{width:1366,height:768}})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 p.on('requestfailed',r=>{if(!r.url().endsWith('.mp4'))errors.push(r.url()+' '+r.failure()?.errorText)})
 p.on('request',r=>{if(!r.url().startsWith('file:'))errors.push(r.url())})
 await p.goto(pathToFileURL(resolve(root,'index.html')).toString())
 await p.evaluate(async()=>{
  for(const i of document.images)i.loading='eager'
  await Promise.all([...document.images].filter(i=>i.getAttribute('src')).map(i=>i.decode()))
 })
 const files=await p.locator('a').evaluateAll(list=>list.map(a=>a.getAttribute('href')).filter(s=>s&&!s.startsWith('#')))
 for(const f of files)assert.ok((await stat(resolve(root,f))).size>0,'빈 링크 '+f)
 await p.waitForFunction(()=>document.querySelector('video').readyState>=1)
 const video=await p.evaluate(async()=>{
  const v=document.querySelector('video')
  v.muted=true
  await v.play()
  await new Promise(r=>setTimeout(r,280))
  v.pause()
  return {duration:v.duration,width:v.videoWidth,head:v.currentTime}
 })
 assert.ok(video.duration>10&&video.head>0)
 const clips=await p.evaluate(async()=>{
  const list=[]
  for(const v of [...document.querySelectorAll('video')].slice(1)){
   v.muted=true
   await v.play()
   const target=v.duration*.53
   v.currentTime=target
   await new Promise(r=>setTimeout(r,380))
   v.pause()
   list.push({duration:v.duration,w:v.videoWidth,h:v.videoHeight,target,head:v.currentTime})
  }
  return list
 })
 assert.equal(clips.length,2)
 for(const v of clips)assert.ok(v.w===1280&&v.h===720&&v.head>v.target&&v.duration>6&&v.duration<120)
 await p.screenshot({path:resolve(root,'report-top.png')})
 await p.locator('a[href="#design"]').click()
 await p.waitForTimeout(700)
 await p.locator('input[type=range]').first().focus()
 await p.keyboard.press('ArrowLeft')
 assert.equal(await p.locator('.compare').first().evaluate(el=>el.style.getPropertyValue('--cut')),'46%')
 await p.screenshot({path:resolve(root,'report-comparison.png')})
 const n=await p.locator('.photo').count()
 await p.locator('.photo').first().click()
 await p.locator('dialog[open]').waitFor()
 assert.ok(await p.locator('dialog img').evaluate(img=>img.naturalWidth>500))
 await p.keyboard.press('Escape')
 await p.locator('label textarea').first().fill('동네를 둘러볼 때 방향키 쓰기')
 await p.locator('#copy').click()
 assert.match(await p.locator('#combined').inputValue(),/방향키/)
 for(const w of [1366,1024,768,390]){
   await p.setViewportSize({width:w,height:820})
   await p.waitForTimeout(90)
   const m=await p.evaluate(()=>({width:innerWidth,extra:document.body.scrollWidth-innerWidth}))
   trials.push(m)
   assert.equal(m.extra,0)
 }
 const check={version:browser.version(),video,clips,files:files.length,photos:n,widths:trials,errors}
 await writeFile(resolve(root,'report-check.json'),JSON.stringify(check,null,2))
 console.log(check)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
