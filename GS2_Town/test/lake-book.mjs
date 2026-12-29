// test/one.mjs 전용. 위치를 바꾸는 기능은 이 검수 탭 안에서만 사용한다.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'
import {lakeSpots} from '../src/town/lakePlan.ts'

const base=process.env.GS2_URL
assert.ok(base&&new URL(base).hostname==='127.0.0.1'&&process.env.GS2_STARS_FILE)
const city=process.argv.includes('--city'),out='evidence/postcards/'+(city?'town':'book')
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true})
const errors=[]
p.on('pageerror',e=>errors.push(e.message))
p.on('console',e=>{if(e.type()==='error'&&errors.length<4)errors.push(e.text().slice(0,350))})
p.setDefaultTimeout(11000)
const pick=key=>p.locator('[data-pick="'+key+'"]:visible').last().click()
const shot=async(name,target=p)=>{await target.waitForTimeout(285);await target.screenshot({path:out+'/'+name+'.jpg',quality:92})}
const ready=()=>p.waitForFunction(()=>window.__gs2.read().unlocked)
async function at(x,z,north=false){
 await p.evaluate(({x,z,north})=>{
  const g=window.__gs2.game,s=g.stage
  g.nav.set('none');s.outlook=undefined;s.arrive({x,z},0);s.northUp=north;s.refocus()
 },{x,z,north})
 await p.waitForTimeout(650)
}
async function wildlife(){
 await p.evaluate(()=>{
  const sun=window.__gs2.game.stage.town.sun
  sun.prepare=(t,_,__,___,key,sky)=>Object.getPrototypeOf(sun).prepare.call(sun,t,Date.UTC(2026,4,2,4),'맑음','spring',key,sky)
 })
 await at(45,8.9,true)
 await p.waitForFunction(()=>window.__gs2.game.stage.town.root.getObjectByName('동네 비둘기 · 몸')?.visible)
 await shot('flock')
 await p.keyboard.down('KeyW')
 try{
  await p.waitForFunction(()=>{
   const o=window.__gs2.game.stage.town.root.getObjectByName('동네 비둘기 · 몸')
   for(let i=0;i<o.count;i++)if(o.instanceMatrix.array[16*i+13]>.7)return true
   return false
  },null,{timeout:2200})
 }finally{await p.keyboard.up('KeyW')}
 await p.screenshot({path:out+'/flight.jpg',quality:92})
 for(const [x,z,kind,north] of [[389,-1114,'photo',true],[63,39,'map',false],[41.65,-106.48,'apple',true]]){
  await at(x,z,north)
  await p.waitForFunction(kind=>window.__gs2.game.stage.town.root.getObjectByName('운정 이웃들').children.some(o=>o.visible&&o.userData.moment===kind&&o.userData.phase>.4&&o.userData.phase<.64),kind,{timeout:43000})
  await p.screenshot({path:out+'/'+kind+'.jpg',quality:92})
  console.log('주민',kind)
 }
}
async function inspectBook(){
 for(const [idx,spot] of lakeSpots.entries()){
  await at(spot.x,spot.z)
  await p.locator('#s-interact').filter({hasText:spot.name+' 관찰'}).waitFor()
  await p.keyboard.press('e')
  await p.locator('#s-interact').filter({hasText:'그림엽서 만들기'}).waitFor()
  await p.keyboard.press('e')
  await p.locator('.lk-pin').first().waitFor()
  assert.equal(await p.locator('.lk-pin').count(),3)
  if(idx===0)await shot('clues')
  for(let n=0;n<3;n++){
   const id=spot.id+'-'+n
   if(idx===1)await p.locator('[data-pick="lake-find:'+id+'"]').tap()
   else await pick((idx===0&&n===0?'lake-next:':'lake-find:')+id)
   if(n===1)await shot(spot.id)
   await pick('lake-save:'+id)
   await p.locator('.lk-saved').waitFor()
   assert.equal(await p.locator('.lk-pin[data-owned=true]').count(),n+1)
   assert.equal(await p.locator('.lk-hint:visible').count(),n<2?1:0)
   if(idx===2&&n===1){
    await pick('lake-zoom')
    assert.equal(await p.locator('.lk-pin:visible').count(),0)
    assert.ok((await p.locator('.lk-picture').boundingBox()).width>800)
    await shot('full')
    await p.keyboard.press('Escape')
    await p.locator('.lk-saved').waitFor()
    assert.equal(await p.locator('.lk-pin:visible').count(),3)
   }
  }
  if(idx===1){
   await p.setViewportSize({width:390,height:844})
   await shot('mobile')
   assert.ok(await p.locator('.s-body').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
   await p.locator('.lk-expand').tap()
   await p.locator('.lk-wide .lk-expand').tap()
   await p.locator('.lk-saved').waitFor()
   await p.setViewportSize({width:1280,height:720})
  }
  console.log(spot.name,'3장')
  if(idx===5)await shot('reward')
  await pick('close')
  await ready()
 }
 await p.keyboard.press('Home')
 await p.locator('#s-campus:visible').waitFor()
 await ready()
 await p.keyboard.press('e')
 await pick('decorate')
 for(const charm of ['whale','mill','mail']){
  await pick('decor:charm:'+charm)
  await shot(charm)
 }
 await pick('decor:save')
 await pick('campus')
 await pick('lake-album')
 await shot('album')
 await pick('lake-open:LakeMill')
 await pick('lake-find:LakeMill-1')
 await pick('lake-write:LakeMill-1')
 const text='연이 바람 때문에 흔들릴 때, 꼬리 끝이 작은 원을 그렸다.'
 await p.locator('#cp-text').fill(text)
 await pick('lake-remove')
 assert.equal(await p.locator('#cp-text').inputValue(),text)
 await pick('lake-select')
 await shot('picker')
 await pick('lake-attach:LakeMill-1')
 assert.equal(await p.locator('#cp-text').inputValue(),text)
 await p.locator('.lk-thought summary').click()
 await p.locator('.lk-thought p').filter({hasText:'구름까지'}).waitFor()
 await shot('diary')
 await pick('submit-note')
 await p.locator('[data-pick="notebook"]').waitFor()
 const t=await browser.newPage({viewport:{width:1280,height:720}})
 await t.goto(base+'/teacher?room=stars')
 await t.locator('[data-do=campus]').click()
 await t.locator('.cp-list .lk-note').filter({hasText:'방패연'}).waitFor()
 await shot('review',t)
 const view=await fetch(base+'/api/state?room=stars&as=teacher&who=s01').then(r=>r.json())
 assert.equal(view.reviews[0].text,text)
 assert.equal(view.reviews[0].art.id,'LakeMill-1')
 assert.ok(!JSON.stringify(view).includes('LakeFair-0'))
 console.log('교실 보상·일기 첨부와 초안 보존·교사 전달 통과')
}
try{
 await p.route(/\/assets\/student-[^/]+\.js$/,async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace('"__gs2",{value:{read:', '"__gs2",{value:{game:this,read:')
  await route.fulfill({response,body})
 })
 await p.goto(base+'/student?room=stars&qa=1')
 await pick('continue')
 await ready()
 await p.evaluate(async()=>{
  const g=window.__gs2.game
  await g.portalTo('hall');await g.portalTo('yard')
 })
 await p.waitForFunction(()=>window.__gs2.read().townProgress===100,null,{timeout:55000})
 if(city)await wildlife()
 else await inspectBook()
 assert.deepEqual(errors,[])
} catch(e){
 console.log(errors,await p.locator('body').innerText().then(text=>text.slice(-440)))
 await shot('failure')
 throw e
} finally{await browser.close()}
