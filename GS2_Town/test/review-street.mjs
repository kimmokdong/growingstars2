// 오프라인 산책 사진첩. 서버·학급과 연결하지 않고 파일만 열어 화면과 경로를 확인한다.
import {chromium} from 'playwright'
import {stat,readFile,writeFile,mkdir} from 'node:fs/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const quick=process.argv.includes('--preview')
const folder=resolve('evidence/renewal/review-check')
const file=pathToFileURL(resolve(process.env.GS2_REVIEW||'evidence/renewal/index.html'))
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const report={version:browser.version(),views:[],missing:[],links:0,images:0,errors:[],outbound:[],pass:false}
try{
 const page=await browser.newPage({viewport:{width:1440,height:884},hasTouch:true,offline:true})
 page.setDefaultTimeout(5200)
 page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,175))})
 page.on('pageerror',e=>report.errors.push(e.message.slice(0,220)))
 page.on('request',r=>{if(!/^(file:|data:|blob:)/.test(r.url()))report.outbound.push(r.url())})
 const shot=async name=>page.screenshot({path:resolve(folder,name+'.png')})
 const wait=async()=>page.evaluate(async()=>{
   await document.fonts.ready
   await Promise.all([...document.querySelectorAll('.strip:not([hidden]) img')].map(im=>im.decode()))
   await document.querySelector('#chosen').decode()
   if(!document.querySelector('#stage.single'))await document.querySelector('#before').decode()
 })
 await page.goto(file.href)
 await wait()
 await shot('home')
 const local=await page.evaluate(()=>[...document.querySelectorAll('a[href],link[href],img[src],script[src],[data-src],[data-full]')].flatMap(el=>[el.href||el.src||new URL(el.dataset.src,location.href).href,el.dataset.full?new URL(el.dataset.full,location.href).href:'']).filter(x=>x?.startsWith('file:')))
 for(const url of new Set(local)){
   report.links++
   try{assert.ok((await stat(fileURLToPath(url))).size>0)}
   catch{report.missing.push(decodeURI(url.split('/renewal/').at(-1)))}
 }
 const loaded=await page.locator('.shot img').evaluateAll(async images=>{
   for(const im of images){im.loading='eager';await im.decode()}
   return images.filter(i=>i.naturalWidth>200).length
 })
 report.images=loaded
 assert.equal(loaded,await page.locator('.shot').count())
 const check=async(width,height)=>{
   await page.setViewportSize({width,height})
   for(const subject of ['street','face','town','field','editor','class']){
     await page.locator('[aria-controls="'+subject+'"]').click()
     await wait()
     const result=await page.evaluate(()=>{
       const doc=document.documentElement,blocks=['#stage','.caption','#heading','.actions','.top','.viewer']
       const hits=blocks.filter(s=>{const el=document.querySelector(s);return el.scrollWidth>el.clientWidth+2||el.getBoundingClientRect().right>innerWidth+2})
       return {hits,body:doc.scrollWidth,active:document.querySelector('.strip:not([hidden])').id,font:document.fonts.check('24px GS','한빛마을')}
     })
     assert.equal(result.active,subject);assert.ok(result.body<=width+1)
     assert.deepEqual(result.hits,[]);assert.ok(result.font)
     if(['face','street','town'].includes(subject)&&[390,1366].includes(width))await shot(subject+'-'+width)
     report.views.push({width,height,subject})
   }
 }
 for(const size of [[1366,768],[1024,768],[768,1024],[390,844],[360,720]])await check(...size)
 await page.setViewportSize({width:1366,height:768})
 await page.locator('[aria-controls="face"]').click()
 assert.ok(await page.locator('#stage.duo').isVisible())
 await page.locator('#split').click()
 const slide=page.locator('#slide')
 await slide.focus()
 await page.keyboard.press('Home')
 assert.equal(await slide.inputValue(),'0')
 await page.keyboard.press('End')
 assert.equal(await slide.inputValue(),'100')
 const box=await slide.boundingBox()
 await page.touchscreen.tap(box.x+box.width*.31,box.y+50)
 assert.ok(Math.abs(Number(await slide.inputValue())-31)<2)
 await page.locator('.enlarge').click()
 await page.locator('dialog[open]').waitFor()
 const title=await page.locator('#bigTitle').textContent()
 await page.keyboard.press('ArrowRight')
 assert.notEqual(title,await page.locator('#bigTitle').textContent())
 await page.keyboard.press('Escape')
 await page.locator('#zoom').waitFor({state:'hidden'})
 await page.locator('[aria-controls="editor"]').tap()
 await page.locator('#editor .shot').last().tap()
 await wait()
 assert.ok(page.url().endsWith('#editor-5'))
 await page.reload()
 await wait()
 assert.equal(await page.locator('#editor .shot[aria-pressed=true] span').textContent(),await page.locator('#heading').textContent())
 await page.locator('summary').click()
 await page.locator('details').scrollIntoViewIfNeeded()
 await shot('checks')
 // 동영상은 열기 전에는 불러오지 않고, 닫은 뒤에는 멈춘다. 사진 탐색과 키 입력이 섞이지 않는다.
 const movie=JSON.parse(await readFile(new URL('final/street-tour.json',file)))
 report.build=movie.build
 assert.equal(await page.locator('#tour').getAttribute('src'),null)
 assert.equal(movie.clips.length,8)
 report.film={frames:movie.frames,chapters:[],views:[]}
 const previous=await page.locator('#heading').textContent()
 for(const [width,height] of [[1366,768],[390,844],[812,375],[360,640]]){
   await page.setViewportSize({width,height})
   await page.locator('#watch').tap()
   await page.waitForFunction(()=>{const v=document.querySelector('#tour');return v.videoWidth===1600&&v.readyState>1&&!v.paused})
   const view=await page.locator('#film').evaluate(f=>{
     const box=q=>f.querySelector(q).getBoundingClientRect()
     const v=box('video')
     return {width:innerWidth,height:innerHeight,overflow:f.scrollHeight-f.clientHeight,
       viewHeight:v.height,close:box('#endFilm').top>=0,controls:box('.chapters').bottom<=innerHeight+1}
   })
   assert.ok(view.viewHeight>135&&view.overflow<2&&view.close&&view.controls,JSON.stringify(view))
   report.film.views.push(view)
   const buttons=page.locator('.chapters button')
   assert.equal(await buttons.count(),8)
   for(const i of width===1366?[0,1,2,3,4,5,6,7]:[1,7]){
     const target=movie.clips[i].start/movie.fps
     assert.ok(Math.abs(Number(await buttons.nth(i).getAttribute('data-time'))-target)<.002)
     await buttons.nth(i).tap()
     await page.waitForFunction(at=>{
       const v=document.querySelector('#tour')
       return !v.seeking&&v.readyState>1&&v.currentTime>=at-.01&&v.currentTime<at+1.6
     },target)
     assert.equal(await buttons.nth(i).getAttribute('aria-current'),'true')
     if(width===1366)report.film.chapters.push(i)
   }
   await shot('film-'+width)
   if(width>1000)await page.keyboard.press('Escape')
   else await page.locator('#endFilm').tap()
   await page.waitForFunction(()=>document.querySelector('#tour').paused)
   assert.equal(await page.locator('#heading').textContent(),previous)
 }
 if(quick)assert.ok(report.missing.every(p=>['compare/results.json','hardware/results.json'].includes(p)))
 else{
   assert.deepEqual(report.missing,[])
   const tests=JSON.parse(await readFile(new URL('final/verified/results.json',file)))
   assert.ok(tests.passed)
   assert.equal(tests.build,movie.build)
   assert.ok((await page.locator('footer').textContent()).includes(tests.build))
 }
 assert.deepEqual(report.errors,[])
 assert.deepEqual(report.outbound,[])
 report.pass=true
}finally{
 await browser.close()
 console.log(report.views.length,report.links,report.images,report.missing,report.errors.slice(0,3),report.outbound.slice(0,3))
 await writeFile(resolve(folder,(quick?'preview':'result')+'.json'),JSON.stringify(report,null,2)+'\n')
}
