import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFile,writeFile} from 'node:fs/promises'
const out='evidence/map-pilot/',base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838)
const file=p=>pathToFileURL(resolve(p)).href
const browser=await chromium.launch({channel:'chrome'})
const context=await browser.newContext({viewport:{width:1366,height:768}})
const p=await context.newPage(),errors=[]
context.on('page',page=>page.on('pageerror',e=>errors.push(e.message)))
try{
 await p.goto(file('../그로잉스타즈2_건물지도.html'))
 const [q]=await Promise.all([p.waitForEvent('popup'),p.locator('#gameCheck').click()])
 await q.waitForLoadState()
 assert.equal(q.url(),file('../그로잉스타즈2_인게임검수.html'))
 const initial=await q.evaluate(()=>({
  buildings:rows.length,excluded:data.batch.excluded,held:rows.filter(b=>b.held).length,
  confirmed:rows.filter(b=>b.confirmed&&entry(b).building==='있음').length,
  pending:rows.filter(pending).length,completed:rows.filter(done).length,
  operating:rows.flatMap(b=>entry(b).shops).filter(s=>s.state==='영업 중').length,
  noSigns:rows.filter(b=>entry(b).siteState==='영업 중').length
 }))
 assert.deepEqual(initial,{buildings:501,excluded:64,held:0,confirmed:78,pending:0,completed:186,operating:409,noSigns:32})
 assert.equal(await q.locator('[data-f="held"]').count(),0)
 assert.equal(await q.locator('#heldKey').isVisible(),false)
 assert.equal(await q.locator('#moveNext').isDisabled(),true)
 const [baseline]=await Promise.all([q.waitForEvent('download'),q.locator('#export').click()])
 const full=JSON.parse(await readFile(await baseline.path(),'utf8'))
 assert.equal(full.items.length,initial.completed)
 assert.equal(full.items.filter(b=>b.answers.building==='있음').length,initial.confirmed)
 assert.equal(full.items.flatMap(b=>b.answers.shops).filter(s=>s.state==='영업 중').length,initial.operating)
 assert.equal(full.items.filter(b=>b.answers.siteState==='영업 중').length,initial.noSigns)
 await writeFile(out+'review-complete.json',JSON.stringify(full,null,2))
 await q.locator('#search').fill('명동프라자')
 await q.locator('#list button').first().click()
 await q.locator('[data-b="위치 수정"]').click()
 await q.locator('canvas').click({position:{x:464,y:300}})
 await q.locator('[data-shop="0"]').selectOption('상호 변경')
 await q.locator('[data-edit="0"]').fill('검증용 가게')
 await q.locator('#note').fill('검수 메모 테스트')
 await q.reload()
 await q.locator('[data-f="saved"]').click()
 assert.equal(await q.locator('#note').inputValue(),'검수 메모 테스트')
 const [download]=await Promise.all([q.waitForEvent('download'),q.locator('#export').click()])
 const path=await download.path(),packet=JSON.parse(await readFile(path,'utf8'))
 const record=packet.items.find(i=>!i.baseline)
 assert.equal(record.gameId,634835859)
 assert.equal(record.answers.shops[0].edit,'검증용 가게')
 assert.equal(record.answers.pin.length,2)
 await p.goto(base+'/pilot8')
 const [r]=await Promise.all([p.waitForEvent('popup'),p.locator('#gameCheck').click()])
 await r.waitForLoadState()
 await r.screenshot({path:out+'check-main.jpg',quality:91})
 await r.locator('#file').setInputFiles({name:'검수.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(packet))})
 await r.waitForFunction(()=>document.getElementById('progress').textContent.includes('기록 1건'))
 await r.locator('[data-f="saved"]').click()
 await r.locator('#center').click()
 assert.equal(await r.locator('[data-edit="0"]').inputValue(),'검증용 가게')
 await r.locator('[data-f="all"]').click()
 // 개별 폐업 기록은 구버전 JSON에서 불러와도 지워지지 않으며 미확인만 일괄 처리한다.
 const old=structuredClone(full.items.find(i=>i.gameId!==471689284&&i.gameId!==634835859&&i.answers.shops.length>1))
 delete old.baseline
 old.answers.shops.forEach(s=>s.state='미확인')
 old.answers.shops[0].state='폐업'
 await r.locator('#file').setInputFiles({name:'이전.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({format:full.format,items:[old]}))})
 await r.waitForFunction(()=>document.getElementById('progress').textContent.includes('기록 2건'))
 const migrated=await r.evaluate(key=>notes.get(key).shops.map(s=>s.state),old.key)
 assert.equal(migrated[0],'폐업')
 assert.ok(migrated.slice(1).every(s=>s==='영업 중'))
 await r.evaluate(()=>select(rows.find(b=>b.operating&&!b.shops.length)))
 await r.locator('#siteState').selectOption('미확인')
 assert.equal(await r.locator('[data-f="shops"]').textContent(),'영업 미확인 1')
 await r.locator('#siteState').selectOption('영업 중')
 assert.equal(await r.locator('[data-f="shops"]').textContent(),'영업 미확인 0')
 await r.locator('#search').fill('이마트 파주운정점')
 await r.locator('#list button').first().click()
 const details=await r.evaluate(()=>({check:packet().items.length,items:rows.length,site:current.id,labels:rows.flatMap(b=>b.shops).length}))
 assert.equal(details.site,471689284)
 assert.equal(details.check,3)
 await r.screenshot({path:out+'check-mart.jpg',quality:91})
 const href=await r.getByText('게임에서 보기',{exact:false}).getAttribute('href')
 await p.goto(href+'&qa=1')
 await p.waitForURL('**/student?**')
 await p.goto(p.url()+'&who=s08')
 await p.locator('[data-pick="continue"]:visible').first().click()
 await p.waitForFunction(()=>window.pilot8,undefined,{timeout:45000})
 const actual=await p.evaluate(async()=>{
   const {getData,inside}=await import('/src/town/map.ts'),{features,boundary}=await getData()
   const {x,z}=pilot8.game.hero
   return {x,z,buildings:features.filter(b=>b.layer==='building'&&inside(boundary,(b.bounds[0]+b.bounds[2])/2,(b.bounds[1]+b.bounds[3])/2)).map(b=>[b.id,b.xy,b.levels,b.plaza?.shops.map(s=>s[0])])}
 })
 assert.ok(Math.hypot(actual.x+787,actual.z+231)<6)
 const differences=await r.evaluate(bs=>bs.filter(([id,xy,levels,shops])=>{
   const b=rows.find(b=>b.id===id)
   return !b||b.levels!==levels||JSON.stringify(xy)!==JSON.stringify(b.xy)||shops?.some((label,i)=>b.shops[i]?.label!==label)
 }).map(b=>b[0]),actual.buildings)
 assert.deepEqual(differences,[])
 const result={...details,initial,differences,compared:actual.buildings.length,sitePosition:[actual.x,actual.z],errors}
 await writeFile(out+'review-test.json',JSON.stringify(result,null,2))
 console.log(result)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
