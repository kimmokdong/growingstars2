import { chromium } from 'playwright'
import { access } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
const url=new URL('../evidence/town/index.html',import.meta.url)
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1366,height:768}})
  const issues=[]
  page.on('pageerror',e=>issues.push(e.message))
  page.on('requestfailed',q=>issues.push(q.url()))
  await page.goto(url.href)
  for(const [name,n] of [['scenes',15],['targets',9],['placesList',5]]){
    const group=page.locator('#'+name+' button')
    assert.equal(await group.count(),n)
    for(const b of await group.all()){
      await b.click()
      assert.equal(await b.getAttribute('aria-pressed'),'true')
      assert.equal(await page.locator('#'+name+' [aria-pressed=true]').count(),1)
      if(name==='targets'){
        const points=await page.locator('#route').getAttribute('points')
        assert.ok(points.split(' ').length>=2)
        assert.ok(!points.includes('NaN'))
      }else{
        await page.locator(name==='scenes'?'#stage img': '#places img').evaluateAll(img=>Promise.all(img.map(x=>x.decode())))
      }
    }
  }
  await page.locator('#slide').press('ArrowRight')
  assert.equal(await page.locator('#stage').evaluate(e=>e.style.getPropertyValue('--pos')),'33%')
  for(const href of await page.locator('a').evaluateAll(items=>items.map(a=>a.href))){
    const link=new URL(href)
    if(link.protocol==='file:'&&!link.hash)await access(link)
  }
  for(const width of [1366,1024,390]){
    await page.setViewportSize({width,height:768})
    assert.ok(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
  }
  assert.deepEqual(issues,[])
  console.log('전후 15장 · 경로 9개 · 놀이터 5곳 · 로컬 근거 링크 · 가로 1366, 1024, 390px 검사 통과')
}finally{await browser.close()}
