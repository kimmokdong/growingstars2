// 실제 비교 메뉴와 구역 밖 장애물 보존을 검사한다.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838),out='evidence/map-pilot/'
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width:1366,height:768}})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
try{
const pts=[]
for(const v of ['original','8']){
if(v==='8'){await p.goto(base+'/pilot8');await p.evaluate(()=>localStorage.setItem('gs2.pilot8.game',JSON.stringify(review.snapshot())))}
await p.goto(base+'/town/preview.html?room=test&style=B&pilot='+v);await p.waitForFunction(()=>window.frame)
const result=await p.evaluate(async()=>{
 const probes=(await (await fetch('/map/solids.json')).json()).filter(w=>w.x===w.u&&w.z===w.v&&!(w.x>=70&&w.x<=195&&w.z>=-150&&w.z<=-44))
 const x=probes.filter(w=>view.town.walkable(w.x,w.z,.18))
 const extra=[]
 for(let z=-299;z<299;z+=1.5)for(let x=-299;x<299;x+=1.5){
  if(x>=68&&x<=197&&z>=-152&&z<=-42)continue
  if(view.town.walkable(x,z,.22))extra.push(x+','+z)
 }
 return {n:probes.length,h:x.length,extra}
})
pts.push(result)
}
const a=new Set(pts[0].extra),b=new Set(pts[1].extra)
const delta=[...[...a].filter(k=>!b.has(k)),...[...b].filter(k=>!a.has(k))]
const stats={outside:pts.map(({n,h,extra})=>[n,h,extra.length]),delta:delta.length}
console.log(stats,delta.slice(0,3))
writeFileSync(out+'outside.json',JSON.stringify(stats))
assert.equal(stats.delta,0)
assert.ok(stats.outside.every(a=>a[1]===0))
await p.goto(base+'/pilot8?building=v2011178286244673683400000000')
const edits8=await p.evaluate(()=>clone(edits))
for(const [name,active] of [['parcel-before',false],['parcel-after',true]]){
 const removed=await p.evaluate(({edits8,active})=>{
  review.show.game=false
  edits=active?edits8:{}
  cx=46.06;cz=-63.73;scale=19
  build();stats();panel();paint()
  return gone(byId.get(selected))
 },{edits8,active})
 assert.equal(Boolean(removed),active)
 await p.waitForTimeout(240)
 await p.screenshot({path:out+name+'.png'})
}
await p.goto(base+'/pilot8?building=w1060207685')
assert.equal(await p.evaluate(()=>selected),'w1060207685')
await p.locator('[data-p=home]').click()
const opened=p.context().waitForEvent('page')
await p.locator('[data-p=launch]').click()
const page=await opened
page.on('pageerror',e=>errors.push(e.message))
// 기존 시범 구역의 A·B·C 호환성을 검사한다. 전체 지도는 pilot-world.mjs에서 별도로 확인한다.
await page.waitForURL('**/student?**')
const legacy=new URL(page.url())
legacy.searchParams.set('style','B')
await page.goto(legacy.href)
const records=[]
for(const key of ['B','A','C']){
 if(key!=='B'){
  await page.locator('select[title*="같은 지점"]').selectOption(key)
  await page.waitForURL(/style=/)
  await page.waitForURL(url=>url.searchParams.get('style')===key)
 }
 await page.locator('[data-pick="continue"]:visible').first().click({timeout:15000})
 await page.waitForFunction(()=>window.pilot8,undefined,{timeout:30000})
 await page.waitForTimeout(650)
 const result=await page.evaluate(()=>{
  const {x,z}=__gs2.read().hero
  return {x,z,key:pilot8.strip.querySelector('select').value}
 })
 records.push(result)
 if(key==='B'){
  await page.getByRole('button',{name:'성능',exact:true}).click()
  await page.waitForTimeout(700)
  await page.screenshot({path:out+'controls.png'})
 }
 console.log(result)
 assert.ok(result.key===key&&Math.hypot(result.x-records[0].x,result.z-records[0].z)<.08)
}
writeFileSync(out+'menu.json',JSON.stringify({records,errors}))
assert.deepEqual(errors,[])
}finally{await browser.close()}
