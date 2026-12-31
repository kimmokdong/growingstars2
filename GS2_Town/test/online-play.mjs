// 교사 한 명과 학생 두 명이 서로 다른 브라우저 저장소에서 등교한다.
import assert from 'node:assert/strict'
import {join} from 'node:path'
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import {fixture,secret,pupils} from './online-fixture.mjs'
import {creatureNames} from '../src/creatures/index.ts'
import {souvenirs} from '../src/field/shared/finder.ts'
import {allFish,fishBook} from '../src/river/species.ts'
const dir='evidence/online/'
mkdirSync(dir,{recursive:true})
const portrait=allFish.find(fish=>fish.portrait!==undefined&&fish.waterway==='river')
// 임시 학급에만 관찰 기록과 전시 작품을 미리 준비한다.
async function samples(folder){
 mkdirSync(folder,{mode:0o700})
 process.env.GS2_FIELD_FILE=join(folder,'base.layout.json')
 const {StarsRoom}=await import('../server/stars.mjs')
 const room=new StarsRoom(join(folder,'class.json'),Date.now(),pupils)
 const p=room.pupil(pupils[1].slot)
 p.bag=['battle','fish']
 p.samples={battle:['battle'],fish:[fishBook[0].id,portrait.id]}
 for(const id of p.samples.fish)p.catchBook[id]={count:1,best:15}
 p.field.finder={found:[],items:{[souvenirs[0].id]:1},best:souvenirs[0].grade}
 const base={owner:p.id,ts:Date.now()}
 room.s.shares.push({...base,item:'battle',arena:'battle'},{...base,item:'fish',fish:fishBook[0].id})
 room.save()
}
const f=await fixture(process.argv[2],samples),errors=[],viewport={width:1366,height:768}
let browser,persistent,transfer=0,streamBytes=0,measure=false
const view=async(storageState,profile=false)=>{
 const options={ignoreHTTPSErrors:true,viewport,storageState,permissions:['clipboard-read','clipboard-write']}
 const ctx=profile?persistent=await chromium.launchPersistentContext(join(f.dir,'browser'),{...options,channel:'chrome',headless:true}):await browser.newContext(options)
 ctx.setDefaultTimeout(22000)
 ctx.on('page',p=>p.on('pageerror',e=>errors.push(e.name+' '+e.message.slice(0,85))))
 ctx.on('console',e=>{
  if(/Content Security Policy/i.test(e.text()))errors.push('CSP '+e.text().split('directive').pop().slice(0,90))
  if(e.text().startsWith('그림 오류 '))errors.push(e.text())
 })
 ctx.on('response',r=>{
  const path=new URL(r.url()).pathname
  if(r.status()>=400&&!path.startsWith('/api/'))errors.push('정적 파일 '+r.status()+' '+path)
 })
 await ctx.addInitScript(()=>{
  window.addEventListener('error',e=>{
   const img=e.target
   if(img instanceof HTMLImageElement)console.error('그림 오류 '+(img.src.startsWith(location.origin+'/')?new URL(img.src).pathname:'내장 그림'))
  },true)
 })
 await ctx.route('**/*',route=>route.request().url().startsWith(f.origin+'/')?route.continue():route.abort())
 return ctx.newPage()
}
const shot=async(p,name,mask=[])=>{
 await p.locator('#s-panel:visible').evaluateAll(nodes=>Promise.allSettled(nodes.flatMap(n=>n.getAnimations()
  .filter(a=>a.effect?.getTiming().iterations!==Infinity).map(a=>a.finished))))
 await p.screenshot({path:dir+name+'.jpg',quality:88,mask,maskColor:'#aacfbf'})
}
const state=p=>p.evaluate(async()=>await (await fetch('/api/state')).json())
async function fits(p,selector){
 await p.evaluate(()=>document.fonts.ready)
 const bounds=await p.locator(selector).evaluate(root=>{
  const box=root.getBoundingClientRect()
  return [box.left>=0,box.top>=0,box.right<=innerWidth+1,box.bottom<=innerHeight+1,root.scrollWidth<=root.clientWidth+1,root.scrollHeight<=root.clientHeight+1,
   ...[...root.querySelectorAll('label,button,input,p,th,td,span')].filter(n=>n.getClientRects().length).map(n=>parseFloat(getComputedStyle(n).fontSize)>=12)]
 })
 assert.ok(bounds.every(Boolean),'화면 크기 및 글자 검사 '+selector+' '+bounds.indexOf(false))
}
async function login(p,url,i){
 await p.goto(url)
 const id=p.locator('input[name=id]')
 await id.waitFor()
 assert.ok(!p.url().includes('#')&&!p.url().includes('code='))
 assert.ok(!await p.locator('#si-code').isVisible())
 await id.fill(pupils[i].id)
 await p.keyboard.press('Tab')
 await p.keyboard.type(pupils[i].password)
 await p.keyboard.press('Enter')
 await p.locator('[data-pick=first]').waitFor()
 await title(p,i,'first')
}
async function title(p,i,action){
 const primary=p.locator('#s-title [data-pick="'+action+'"]')
 const logout=p.locator('#s-title [data-pick=logout]')
 await primary.waitFor()
 assert.equal(await p.locator('.s-lockup small').innerText(),pupils[i].nickname)
 const [button,link]=await Promise.all([primary,logout].map(n=>n.evaluate(b=>[b.offsetWidth,b.offsetHeight,parseFloat(getComputedStyle(b).fontSize)])))
 assert.ok(link[0]<button[0]/2&&link[1]>=40&&link[2]>=12&&link[2]<button[2])
 await primary.focus()
 await p.keyboard.press('Tab')
 assert.ok(await logout.evaluate(b=>document.activeElement===b))
 await p.keyboard.press('Shift+Tab')
 assert.ok(await primary.evaluate(b=>document.activeElement===b))
 if(!i)console.log('제목 화면',action,'등교 / 로그아웃 너비·높이·글자(px)',button,link)
}
async function images(p){
 const broken=await p.locator('img[src]').evaluateAll(async list=>{
  await Promise.all(list.map(img=>img.decode().catch(()=>{})))
  return list.filter(img=>img.isConnected&&(!img.complete||!img.naturalWidth)).length
 })
 assert.equal(broken,0)
 assert.deepEqual(errors,[])
}
const pick=(p,key)=>p.locator('[data-pick="'+key+'"]:visible').last().click()
async function views(p){
 await p.bringToFront()
 const panel=async key=>{
  await p.locator('#s-overlay[data-page="'+key+'"]:visible').waitFor()
  await images(p)
  await shot(p,key)
 }
 const map=()=>p.locator('#s-top-right [data-action=map]').click()
 await map()
 await pick(p,'journal')
 await panel('journal')
 const foes=p.locator('.a-records img[src^="/catalog/"]')
 assert.equal(await foes.count(),1+Object.keys(creatureNames).length)
 await foes.last().scrollIntoViewIfNeeded()
 await shot(p,'journal-foes')
 // 수첩 캔버스만 열리지 않는 기기를 재현한다.
 await p.evaluate(()=>{
  const get=HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext=function(...args){
   if(this.dataset.specimen)return null
   return get.apply(this,args)
  }
 })
 for(const fish of [fishBook[0],portrait]){
  await pick(p,'specimen:fish-'+fish.id)
  const still=p.locator('.fb-scene img')
  await still.waitFor()
  await images(p)
  assert.equal(await still.getAttribute('src'),'/catalog/fish-'+fish.id+'.webp')
  if(fish.portrait!==undefined){
   assert.deepEqual(await still.evaluate(img=>['--x','--y'].map(k=>Number(getComputedStyle(img).getPropertyValue(k)))),[fish.portrait%10,Math.floor(fish.portrait/10)])
   await shot(p,'fallback')
  }
  await pick(p,'backbook')
 }
 await pick(p,'hunts')
 await panel('hunts')
 await pick(p,'close')
 await p.locator('#s-profile').click()
 await pick(p,'treasures')
 await panel('treasures')
 assert.equal(await p.locator('.s-treasures > *').count(),souvenirs.length)
 assert.equal(await p.locator('.s-treasures button').count(),1)
 await pick(p,'close')
 await p.locator('#s-top-right [data-action=bag]').click()
 await panel('bag')
 await pick(p,'close')
 await map()
 await pick(p,'go:shelf')
 await walk(p,/전시/)
 await panel('shelf')
 assert.equal(await p.locator('.s-exhibit figure').count(),2)
 await pick(p,'close')
 console.log('도감 · 도전 · 보물 · 가방 · 전시 그림 검사 통과')
}
async function attend(p){
 await p.bringToFront()
 await pick(p,'first')
 await pick(p,'setup')
 const next=p.locator('.gsav [data-act=next]')
 await p.locator('.gsav[data-ready=yes]').waitFor()
 await next.click()
 await p.locator('.gsav [data-tab=top]').waitFor()
 await next.click()
 await p.getByRole('button',{name:'교실 둘러보기'}).click()
 await p.locator('#s-campus:visible').waitFor()
}
async function walk(p,target){
 await p.keyboard.down('Space')
 try{await p.locator('#s-interact:visible').filter({hasText:target}).waitFor({timeout:35000})}
 finally{await p.keyboard.up('Space')}
 await p.keyboard.press('e')
}
try{
 browser=await chromium.launch({channel:'chrome',headless:true})
 const t=await view()
 await t.goto(f.origin+'/teacher')
 await t.locator('[name=setup]').fill(f.setup)
 await t.locator('[name=password]').fill(secret())
 await t.keyboard.press('Enter')
 await t.locator('[data-go=pupils]').click()
 const rows=t.locator('#accounts tbody tr')
 await rows.first().waitFor()
 assert.equal(await rows.count(),24)
 await t.locator('#ac-prefix').fill('star')
 await t.locator('#ac-common').fill(pupils[0].password)
 await t.locator('#ac-fill').click()
 await rows.first().locator('[name=id]').fill('STAR02')
 await t.locator('#ac-save').click()
 assert.equal(await t.locator('tr.ac-wrong').count(),2)
 await t.locator('#ac-paste').click()
 await t.locator('#accounts textarea').fill(pupils.slice(0,2).map((r,i)=>[i+1,r.nickname,r.id,r.password].join('\t')).join('\n'))
 await t.locator('#ac-read').click()
 await t.locator('#ac-save').focus()
 await t.keyboard.press('Enter')
 await rows.last().locator('[data-cmd=view]').waitFor({state:'attached'})
 await t.locator('#t-count').filter({hasText:'/ 등록 24명'}).waitFor()
 await fits(t,'#accounts')
 await shot(t,'accounts')
 await t.locator('[data-go=set]').click()
 await t.locator('[data-do=copy]').click()
 const link=await t.evaluate(()=>navigator.clipboard.readText())
 assert.ok(link.startsWith(f.origin+'/#code='))
 console.log('교사 첫 설정 · 계정 24개 · 중복 검사 · 표 입력 · 링크 복사 통과')
 await t.locator('[data-go=today]').click()
 await t.locator('[data-do=tag]').click()
 await t.locator('#ad-tag select').first().waitFor()
 assert.equal(await t.locator('a[href^="/building-map.html"]').count(),0)
 assert.deepEqual((await state(t)).closedDistricts??[],[])
 await t.locator('[data-do=tag]').click()
 const tv=await t.context().newPage()
 await tv.goto(f.origin+'/tv')
 await tv.locator('#v-logout').waitFor()
 assert.equal((await state(t)).shares.length,2)
 const exhibits=tv.locator('#v-exhibits img[src^="/catalog/"]')
 await exhibits.first().waitFor({state:'attached'})
 assert.equal(await exhibits.count(),2)
 await images(tv)
 const small=await view()
 await small.goto(f.origin)
 await small.locator('#si-code').waitFor()
 for(const [width,height,name] of [[1366,768,'signin'],[1920,1080,'signin-wide'],[844,390,'signin-small']]){
  await small.setViewportSize({width,height})
  await fits(small,'.si-card')
  await images(small)
  assert.notEqual(await small.locator('.si-scene img').evaluate(img=>getComputedStyle(img).maskImage),'none')
  await shot(small,name)
 }
 assert.equal(await small.locator('[name=id]').evaluate(n=>n.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',isComposing:true,bubbles:true,cancelable:true}))),false)
 await small.context().close()
 const a=await view(undefined,true),b=await view()
 const cdp=await a.context().newCDPSession(a)
 await cdp.send('Network.enable')
 const streams=new Set()
 cdp.on('Network.responseReceived',e=>{if(e.type==='EventSource')streams.add(e.requestId)})
 cdp.on('Network.dataReceived',e=>{if(measure&&streams.has(e.requestId))streamBytes+=e.dataLength})
 cdp.on('Network.loadingFinished',e=>{if(measure&&!streams.has(e.requestId))transfer+=e.encodedDataLength})
 const seen=new Set()
 for(const p of [a,b]){
  const channel=p===a?cdp:await p.context().newCDPSession(p)
  if(p!==a)await channel.send('Network.enable')
  channel.on('Network.eventSourceMessageReceived',e=>{if(e.eventName==='move'&&JSON.parse(e.data).move)seen.add(p)})
 }
 measure=true
 await login(a,link,0);await login(b,link,1)
 await shot(b,'first')
 await attend(a);await attend(b)
 for(const p of [a,b]){
  await p.bringToFront()
  await p.keyboard.down('ArrowRight');await p.waitForTimeout(750);await p.keyboard.up('ArrowRight')
 }
 await b.waitForTimeout(700)
 assert.equal(seen.size,2)
 assert.equal((await state(b)).count,2)
 await shot(b,'class')
 console.log('두 학생 등교 · 양쪽 이동 수신 통과')
 await a.bringToFront()
 await a.locator('#s-campus').click()
 await pick(a,'go:garden')
 await walk(a,/복도로/)
 await a.locator('#s-zone').filter({hasText:/복도/}).waitFor()
 await walk(a,/운동장으로/)
 await a.locator('#s-zone').filter({hasText:/운동장/}).waitFor({timeout:55000})
 await a.waitForTimeout(1200)
 measure=false
 await shot(a,'yard')
 const bytes={baselineMB:14.2,previous:9036232,transfer,streamBytes,total:transfer+streamBytes}
 writeFileSync(dir+'transfer.json',JSON.stringify(bytes,null,2))
 console.log('운동장까지 전송량',bytes)
 assert.ok(bytes.total<=bytes.previous+200000,'첫 방문 전송량이 0.2 MB 넘게 늘었습니다.')
 await views(b)
 for(const p of [a,t,tv])await images(p)
 await t.bringToFront()
 await t.locator('#t-call').click()
 await t.locator('#t-mode').filter({hasText:'모이는 중'}).waitFor()
 await t.locator('#t-mode').filter({hasText:'활동 중'}).waitFor({timeout:15000})
 await tv.locator('#v-mode').filter({hasText:'활동 중'}).waitFor()
 const before=await Promise.all([a,b].map(state))
 assert.ok(before.every(s=>s.me.zone==='class'&&s.me.look))
 await tv.close()
 const saved=await Promise.all([b,t].map(p=>p.context().storageState()))
 await f.stop();await f.start()
 await t.locator('#t-count').filter({hasText:'/ 등록 24명'}).waitFor()
 for(const p of [a,b])await p.locator('[data-pick=continue]:visible').waitFor()
 await persistent.close()
 persistent=undefined
 await browser.close()
 browser=await chromium.launch({channel:'chrome',headless:true})
 const [x,y,z]=await Promise.all([view(undefined,true),...saved.map(s=>view(s))])
 await Promise.all([x.goto(f.origin),y.goto(f.origin),z.goto(f.origin+'/teacher')])
 await z.locator('[data-go=pupils]').waitFor()
 for(const [i,p] of [x,y].entries()){
  await title(p,i,'continue')
  if(!i)await shot(p,'continue')
  await pick(p,'continue')
  await p.locator('#s-campus:visible').waitFor()
  const s=await state(p)
  assert.equal(s.me.id,before[i].me.id)
  assert.deepEqual(s.me.look,before[i].me.look)
 }
 await x.reload()
 await x.locator('[data-pick=continue]').waitFor()
 await pick(x,'continue')
 await x.locator('#s-campus:visible').waitFor()
 await z.locator('[data-go=pupils]').click()
 z.once('dialog',dialog=>dialog.accept())
 await z.locator('[data-cmd=view]').first().click()
 await z.locator('[data-cmd=revoke]').click()
 await x.locator('.si-card').waitFor()
 assert.match(await x.locator('#si-notice').innerText(),/다시 로그인/)
 assert.equal(await x.locator('#si-code').count(),0)
 assert.equal((await state(y)).count,1)
 await y.bringToFront()
 await y.keyboard.press('Escape')
 y.once('dialog',dialog=>dialog.accept())
 await pick(y,'logout')
 await y.locator('.si-card').waitFor()
 assert.equal(await y.locator('#si-code').count(),0)
 assert.equal(await z.locator('#ac-close').count(),0)
 await z.locator('[data-go=set]').click()
 z.once('dialog',dialog=>dialog.accept())
 await z.locator('[data-do=logout]').click()
 await z.locator('.si-card').waitFor()
 assert.deepEqual(errors,[])
 console.log('교사 소집 · 서버 및 브라우저 재시작 · 외모 유지 · 강제 및 직접 로그아웃 통과')
}finally{
 if(errors.length)console.error(errors.slice(0,5))
 await persistent?.close()
 await browser?.close()
 await f.close()
}
