import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
import {access,mkdir,readFile} from 'node:fs/promises'
const browser=await chromium.launch({channel:process.env.GS2_CHROME??'chrome',headless:true})
try{
  const page=await browser.newPage({offline:true,viewport:{width:1366,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())})
  const tmp='output/playwright/temp/'
  await mkdir(tmp,{recursive:true})
  await page.goto(pathToFileURL(resolve('output/화풍비교.html')).href)
  const decoded=()=>page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())))
  await decoded()
  await page.screenshot({path:tmp+'report.png'})
  const pick=mode=>page.locator('[data-mode="'+mode+'"]').click()
  for(const style of 'ACB'){
    await pick(style)
    await decoded()
    assert.ok((await page.locator('#back').getAttribute('src')).endsWith('/'+style+'.png'))
  }
  await pick('mix')
  await page.selectOption('#left','C')
  await page.selectOption('#right','B')
  await decoded()
  await page.locator('#split').focus()
  await page.keyboard.press('ArrowRight')
  assert.equal(await page.locator('#viewer').evaluate(el=>el.style.getPropertyValue('--pct')),'51%')
  await page.screenshot({path:tmp+'report-split.png'})
  await page.click('#zoom')
  for (const pose of ['-Face','-Run','']){
    await page.click('[data-pose="'+pose+'"]')
    await decoded()
    assert.equal(await page.locator('#front img').getAttribute('src'),'playwright/C'+pose+'.png')
    assert.equal(await page.locator('#back').getAttribute('src'),'playwright/B'+pose+'.png')
    assert.ok(await page.locator('#viewer').evaluate(el=>el.classList.contains('focus')))
    if(pose){
      await page.locator('#viewer').scrollIntoViewIfNeeded()
      await page.locator('#viewer').screenshot({path:tmp+'compare'+pose+'.png'})
    }
  }
  await page.click('#zoom')
  const buttons=page.locator('[data-image]')
  const count=await buttons.count()
  assert.ok(count>=18)
  for(const b of await buttons.all()){
    await b.click()
    await decoded()
    const key=await b.getAttribute('data-image')
    assert.equal(await page.locator('#action').getAttribute('href'),'playwright/'+key+'.png')
    assert.ok((await page.locator('#action img').evaluate(i=>i.naturalWidth))>=1024)
  }
  assert.equal(await page.locator('.table tbody tr').count(),12)
  const {facts}=JSON.parse(await readFile('output/playwright/performance.json','utf8'))
  const text=await page.locator('body').innerText()
  assert.ok(text.includes(facts.cpu) && text.includes(facts.chrome) && !text.includes(' · D3D11)'))
  for(const a of await page.locator('a[href]').all())await access(resolve('output',await a.getAttribute('href')))
  for(const width of [1366,1024,390]){
    await page.setViewportSize({width,height:820})
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth),width+' 보고서 가로 넘침')
  }
  const video=page.locator('header a[href$=".mp4"]')
  if(await video.count()){
    const info=await page.evaluate(async()=>{
      const player=document.createElement('video')
      player.src=document.querySelector('header a[href$=".mp4"]').href
      player.muted=true
      document.body.appendChild(player)
      await player.play()
      const duration=player.duration
      player.currentTime=duration/2
      await new Promise(res=>player.onseeked=res)
      const item=[player.videoWidth,player.videoHeight,duration]
      player.remove()
      return item
    })
    assert.ok(info[2]>25 && info[0]===1280 && info[1]===720)
    console.log('Chrome 영상 재생 및 중간 탐색',info)
  }
  await page.setViewportSize({width:1280,height:720})
  await page.locator('header a[href$=".html"]').click()
  await page.waitForSelector('html[data-ready="true"]',{state:'attached'})
  assert.ok(await page.locator('canvas#park').isVisible())
  assert.deepEqual(errors,[])
  console.log('오프라인 비교 페이지 · 화풍 선택, 자세 3종, 슬라이더, '+count+'장, 측정 12행, 화면 폭 3종, 직접 플레이 링크 통과')
}finally{await browser.close()}
