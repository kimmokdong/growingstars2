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
 assert.equal(clips.length,7)
 for(const v of clips)assert.ok(v.w===1280&&v.h===720&&v.head>v.target&&v.duration>3&&v.duration<160)
 const film=p.locator('#trio video')
 const where=async name=>{
   const b=p.locator('#trio [data-at]').filter({hasText:name})
   const t=Number(await b.getAttribute('data-at'))
   await b.click()
   await p.waitForFunction(t=>{
     const f=document.querySelector('#trio video')
     return f.paused&&!f.seeking&&f.readyState>=2&&Math.abs(f.currentTime-t)<.03
   },t,{timeout:4200})
   return t
 }
 const focusPane=async(role,time)=>{
   await p.locator('button[data-pane='+role+']').click()
   const pos=await p.locator('#film-box').evaluate(el=>{
      const clip=el.getBoundingClientRect(),v=el.querySelector('video'),r=v.getBoundingClientRect()
      return {x:Math.round((clip.left-r.left)*v.videoWidth/r.width),
        y:Math.round((clip.top-r.top)*v.videoHeight/r.height),
        w:Math.round(clip.width*v.videoWidth/r.width),h:Math.round(clip.height*v.videoHeight/r.height),
        controls:v.controls,second:v.currentTime}
   })
   const expected={all:[0,0,1920,720],student:[0,0,1280,720],teacher:[1280,0,640,360],tv:[1280,360,640,360]}[role]
   assert.deepEqual([pos.x,pos.y,pos.w,pos.h],expected)
   assert.equal(pos.controls,role==='all')
   assert.ok(Math.abs(time-pos.second)<.04)
   assert.equal(await p.locator('#trio button[aria-pressed=true]').count(),1)
   return {role,...pos}
 }
 const marks=[]
 for(const name of ['꽃밭 도착','나비 포착','관찰 카드','내 책상','반에 공유'])marks.push(await where(name))
 const layout=[]
 for(const role of ['student','teacher','tv','all'])layout.push(await focusPane(role,marks[4]))
 await focusPane('tv',marks[4])
 const composition=[]
 for(const [width,height] of [[1280,720],[1024,768],[1366,768]]){
   await p.setViewportSize({width,height})
   await where('내 책상')
   const rect=await p.evaluate(()=>{
     const box=document.getElementById('trio').getBoundingClientRect()
     return {width:innerWidth,height:innerHeight,above:Math.floor(box.top-document.querySelector('nav').getBoundingClientRect().bottom),below:Math.floor(innerHeight-box.bottom)}
   })
   composition.push(rect)
   assert.ok(rect.above>=0&&rect.below>=0,JSON.stringify(rect))
 }
 await p.locator('#trio').screenshot({path:resolve(root,'report-private.png')})
 await where('반에 공유')
 await p.locator('#trio').screenshot({path:resolve(root,'report-public.png')})
 await p.locator('#film-toggle').click()
 await p.waitForFunction(t=>document.querySelector('#trio video').currentTime>t+.1,marks[4])
 await p.locator('#film-toggle').click()
 await where('관찰 카드')
 await p.locator('#film-track').focus()
 await p.keyboard.press('ArrowRight')
 assert.ok(await film.evaluate((v,t)=>v.paused&&v.currentTime>t,marks[2]))
 await p.locator('#film-expand').click()
 await p.waitForFunction(()=>document.fullscreenElement?.id==='trio')
 await p.locator('#film-expand').click()
 await p.waitForFunction(()=>!document.fullscreenElement)
 await where('꽃밭 도착')
 await focusPane('all',marks[0])
 await p.evaluate(()=>{for(const video of document.querySelectorAll('video'))video.currentTime=0;scrollTo({top:0,behavior:'instant'})})
 await p.waitForTimeout(120)
  await p.screenshot({path:resolve(root,'report-top.png')})
 await p.locator('a[href="#design"]').click()
 await p.waitForTimeout(700)
 await p.locator('.compare input[type=range]').first().focus()
 await p.keyboard.press('ArrowLeft')
 assert.equal(await p.locator('.compare').first().evaluate(el=>el.style.getPropertyValue('--cut')),'46%')
  assert.equal(await p.locator('.compare').count(),14)
  assert.deepEqual(await p.locator('.compare').evaluateAll(list=>list.map(q=>[...q.querySelectorAll('img')].map(i=>[i.naturalWidth,i.naturalHeight])).filter(([a,b])=>a.join()!==b.join())),[])
 await p.screenshot({path:resolve(root,'report-comparison.png')})
 const n=await p.locator('.photo').count()
 await p.locator('.photo').first().click()
 await p.locator('dialog[open]').waitFor()
 assert.ok(await p.locator('dialog img').evaluate(img=>img.naturalWidth>500))
 const file=await p.locator('dialog img').getAttribute('src')
  await p.keyboard.press('ArrowRight')
  assert.notEqual(await p.locator('dialog img').getAttribute('src'),file)
  await p.keyboard.press('ArrowLeft')
  assert.equal(await p.locator('dialog img').getAttribute('src'),file)
  await p.keyboard.press('Escape')
 const photoSites=await p.locator('#photo-site option').count()
 assert.equal(photoSites,13)
 const frames=new Set()
 for(let i=0;i<photoSites;i++){
   await p.locator('#photo-site').selectOption(String(i))
   const current=await p.locator('#photo-views img').evaluateAll(list=>Promise.all(list.map(async i=>{
     await i.decode()
     if(!i.complete||i.naturalWidth<600||i.getAttribute('src')!==i.parentElement.dataset.full)throw Error(i.alt)
     return i.src
   })))
   assert.equal(current.length,4)
   current.forEach(url=>frames.add(url))
 }
 assert.equal(frames.size,52)
 await p.locator('[data-place="1"]').click()
 assert.equal(await p.locator('#photo-site').inputValue(),'0')
 await p.locator('#photo-views .photo').last().click()
 assert.match(await p.locator('dialog img').getAttribute('src'),/entrance-winter\.jpg/)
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
    if(w===390){
      const at=await where('반에 공유')
      await focusPane('tv',at)
      assert.equal(await p.evaluate(()=>document.body.scrollWidth-innerWidth),0)
      await p.locator('#trio').screenshot({path:resolve(root,'report-film-phone.png')})
      await p.evaluate(()=>scrollTo({top:0,behavior:'instant'}))
      await p.screenshot({path:resolve(root,'report-phone.png')})
    }
 }
 const audit=JSON.parse(await readFile(resolve(root,'build.json'),'utf8'))
  const check={marks,layout,composition,build:audit.hash,ok:errors.length===0,version:browser.version(),video,clips,files:files.length,photos:n,photoSites,photoFrames:frames.size,widths:trials,errors}
 await writeFile(resolve(root,'report-check.json'),JSON.stringify(check,null,2))
 console.log(check)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
