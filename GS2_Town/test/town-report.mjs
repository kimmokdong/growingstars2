import { chromium } from 'playwright'
import { access } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { fileURLToPath } from 'node:url'
const url=new URL('../evidence/town/index.html',import.meta.url)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const issues=[]
  page.on('pageerror',e=>issues.push(e.message))
  page.on('requestfailed',q=>issues.push(q.url()))
  const ready=()=>page.locator('img').evaluateAll(img=>Promise.all(img.map(x=>x.decode())))
  await page.goto(url.href)
  await ready()
  for(const width of [1366,1024,768,390]){
    await page.setViewportSize({width,height:width===768?1024:width===390?830:768})
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
    if(width===1366||width===768)await page.screenshot({path:fileURLToPath(new URL(width===1366?'report.png':'report-tablet.png',url))})
  }
  await page.setViewportSize({width:1366,height:768})
  let targets=0
  const select=async(name,n,after)=>{
    const group=page.locator('#'+name+' button')
    assert.equal(await group.count(),n)
    for(const b of await group.all()){
      await b.click()
      assert.equal(await b.getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('#'+name+' [aria-pressed=true]').count(),1)
      await after(await b.getAttribute('data-id'))
    }
  }
  await select('tabs',3,async id=>{
    await select('targets',({cards:7,activity:6,home:9})[id],async landmark=>{
      targets++
      const points=await page.locator('#route').getAttribute('points')
      assert.ok(points.split(' ').length>=2)
      assert.ok(!points.includes('NaN'))
      const trail=await page.locator('#trail').getAttribute('points')
      assert.equal(!!trail,id==='cards')
      await ready()
      if(landmark.startsWith('P')){
        const prev=await page.locator('#photo').getAttribute('src')
        await page.locator('#toggle').click()
        await ready()
        assert.notEqual(prev,await page.locator('#photo').getAttribute('src'))
        await page.locator('#toggle').click()
      }
    })
  })
  assert.equal(targets,22)
  const map=page.locator('.atlas svg')
  await page.locator('#zoom').click()
  assert.equal(await map.getAttribute('viewBox'),'-950 -950 1900 1900')
  await page.locator('#zoom').click()
  assert.notEqual(await map.getAttribute('viewBox'),'-950 -950 1900 1900')
  await select('placesList',5,ready)
  await select('scenes',13,ready)
  await select('seasonPlaces',8,ready)
  await page.locator('#slide').press('ArrowRight')
  assert.equal(await page.locator('#stage').evaluate(e=>e.style.getPropertyValue('--pos')),'39%')
  for(const href of await page.locator('a').evaluateAll(items=>items.map(a=>a.href))){
    const link=new URL(href)
    if(link.protocol==='file:'&&!link.hash)await access(link)
  }
  assert.deepEqual(issues,[])
  console.log('전후 13쌍 · 도보 경로 22개 · 놀이터 5곳 · 사계절 8곳 · 확대와 축소 · 로컬 근거 링크 · 가로 1366, 1024, 768, 390px 검사 통과')
}finally{await browser.close()}
