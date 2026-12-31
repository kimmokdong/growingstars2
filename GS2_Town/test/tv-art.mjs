// node test/one.mjs tv-art --source [--flat]
// 시험 전용 교사 탭이 공개 자료만 합성한다. 실제 학생 기록·작품·학급과 연결하지 않는다.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {setTimeout as delay} from 'node:timers/promises'
import {Classroom} from '../server/session.mjs'
import {harness,teacher,base,room} from './driver.mjs'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
assert.match(process.env.GS2_URL??'',/^http:\/\/127\.0\.0\.1:\d+$/)
assert.ok(room==='test'&&Number(new URL(base).port)>5500)
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(health.app==='gs2-town'&&health.port===Number(new URL(base).port)&&!health.dev)
process.env.GS2_EVIDENCE??='evidence/tv-art'
const h=await harness('tv-art'),flat=process.argv.includes('--flat')
const start=performance.now(),ms=()=>Math.round(performance.now()-start)
const report={
 start:new Date().toISOString(),chrome:h.browser.version(),source:process.argv.includes('--source'),flat,
 data:'Classroom의 시험용 공개 상태. 24명 5종씩 120건을 모사하며 별도 가상 학급에서 실제 UI로 확인한 공유와 구분한다.',
 method:'실제 방송 채널에서 공개 상태의 공급 역할만 시험용으로 대체. 첫 전환은 실제 시간, 120점 전수는 Playwright 가상 시간.',
 steps:[],cases:[],issues:[],rotations:{},errors:h.errors,passed:false
}
const save=()=>h.save('results',report)
async function mark(name,data={}){
 report.steps.push({name,ms:ms(),...data})
 console.log(name,JSON.stringify(data).slice(0,280));await save()
}
const classroom=new Classroom(Date.now(),true)
const trial=classroom.s
const labels=[
 ['배추흰나비','곤충 장식'],['덕이근린공원 축구장','동네 엽서'],['책장 올빼미','방해꾼 모형'],
 ['별꼬리잉어','물결 유리병'],['완주 배지','모험']
]
const counts=[0,1,2,3,4,5,120]
const announcement='우리 반 친구들이 동네를 걸으며 발견한 작품을 함께 감상해요. 나비와 물고기, 반짝이는 완주 배지 중 가장 기억에 남는 작품을 이야기해 볼까요?'.slice(0,84)
const board='친구들과 함께 한빛마을을 탐험하고, 마음에 드는 기념품을 내 책상에 놓아 보세요. 우리 반 전시를 보면서 장식에 담긴 이야기를 서로 나눠 봅시다.'
let t,v,frame,photo,offset=0
// HTTP 서버에는 상태 변경을 보내지 않는다. 교사와 TV의 실제 경로, 앱, 공개 구독부, 시계와 레이아웃을 쓴다.
async function fixtures(){
 const context=await h.browser.newContext({viewport:{width:1366,height:768}})
 t=await context.newPage()
 t.setDefaultTimeout(8900)
 t.on('pageerror',e=>h.errors.push('교사 '+e.message))
 t.on('console',m=>{if(m.type()==='error')h.errors.push('교사 '+m.text())})
 await t.goto(base+'/teacher?room=test',{waitUntil:'domcontentloaded'})
 await t.locator('#t-seats').waitFor()
 const art=await readFile('evidence/portrait/P10.jpg').then(b=>b.toString('base64')).catch(()=>null)
 report.photo=art?'기존 시험용 P10 풍경 기념사진':'기존 운동장 골대 도감 자료'
 photo=await t.evaluate(async blob=>{
   const url=blob?URL.createObjectURL(new Blob([Uint8Array.from(atob(blob),c=>c.charCodeAt(0))],{type:'image/jpeg'})):'/catalog/town-goal.webp'
   const channel='gs2-public-screen-test'
   await new Promise((resolve,reject)=>{
     navigator.locks.request(channel,{ifAvailable:true},async lock=>{
       if(!lock)return reject(Error('다른 TV와 시험 프로필이 겹쳤습니다.'))
       const bus=new BroadcastChannel(channel)
       let current
       const publish=()=>{if(current)bus.postMessage({kind:'state',value:current})}
       bus.onmessage=e=>{if(e.data?.kind==='hello')publish()}
       window.playTVExample=next=>{current=next;publish()}
       resolve(true)
       await new Promise(done=>addEventListener('pagehide',done,{once:true}))
       bus.close()
     }).catch(reject)
   })
   return url
 },art)
 for(const p of trial.pupils)Object.assign(p,{online:true,sit:true,display:null})
 await feed(0,true,false)
 v=await t.context().newPage()
 v.on('pageerror',e=>h.errors.push('TV '+e.message))
 v.on('console',m=>{if(m.type()==='error')h.errors.push('TV '+m.text())})
 v.setDefaultTimeout(7500)
 await v.clock.install({time:new Date()})
 await v.goto(base+'/tv?room=test'+(flat?'&flat=1':''),{waitUntil:'domcontentloaded'})
 await v.locator('#v-main').waitFor({timeout:15000})
 await v.evaluate(()=>document.fonts.ready.then(()=>true))
 report.canvas=await v.locator('#v-room').evaluate(node=>({hidden:node.hidden,width:node.width,height:node.height}))
 if(!flat)assert.ok(!report.canvas.hidden&&report.canvas.width>0)
}
function shares(n,ts){
 const items=[{item:'life',variant:'butterfly'},{item:'explore',point:'P10',photo},{item:'battle',arena:'arena4'},{item:'fish',fish:'koi'},{item:'quest'}]
 return Array.from({length:n},(_,i)=>({...items[(i+offset)%5],owner:trial.pupils[Math.floor(i/5)].id,ts:ts-1000*(n-i-1)}))
}
async function feed(n,gallery,live,change='new'){
 const now=Date.now()
 if(change==='append')trial.shares.push(shares(n,now).at(-1))
 else if(change==='new')trial.shares=shares(n,now)
 assert.equal(trial.shares.length,n)
 trial.rev++
 Object.assign(trial,{program:gallery?'exhibit':'auto',mode:'free',board,broadcast:live?{text:announcement,at:now}:null})
 const data=classroom.snapshot('tv','s01')
 assert.ok(data.shares.every((work,i)=>!('owner' in work)&&work.by===trial.pupils[Math.floor(i/5)].name))
 await t.evaluate(s=>window.playTVExample(s),data)
 return now
}
async function waitDisplay(target,n,gallery,live,index=n-1){
 const wanted=gallery?'exhibit':'break'
 const stop=ms()+4800
 while(ms()<stop){
   if(await target.evaluate(({wanted,n,live,index})=>{
     const el=document.querySelector('#app'),count=document.querySelector('#v-goal strong')?.firstChild?.textContent
     const first=document.querySelector('#v-exhibits figure')
     return el?.dataset.view===wanted&&el.dataset.live===String(live)&&Number(count)===n&&
       (!n||Number(first?.dataset.artIndex)===index)
   },{wanted,n,live,index}))return
   await delay(24)
 }
 throw Error('전시 전환 대기 초과 '+[wanted,n,live,index])
}
const order=(n,limit,page=0)=>Array.from({length:Math.min(n,limit)},(_,i)=>n-1-(page*limit+i)%n)
// 캡션의 실제 글자 경계와 이미지 디코딩, 부모 영역에서 잘리는 정도를 확인한다.
// 자세를 비스듬히 한 카드는 회전 후의 화면 경계와 회전 전 스크롤 크기를 함께 본다.
async function geometry(){
 await document.fonts.ready
 const $=s=>document.querySelector(s)
 const box=n=>n.getBoundingClientRect()
 const outside=(child,parent)=>{
   const a=child.getBoundingClientRect?box(child):child,b=box(parent)
   return Math.max(0,b.left-a.left,b.top-a.top,a.right-b.right,a.bottom-b.bottom)
 }
 const overflow=node=>Math.max(0,node.scrollWidth-node.clientWidth,node.scrollHeight-node.clientHeight)
 const scene=$('.v-scene'),goal=$('#v-goal'),bottom=$('#v-bottom')
 const figures=[...document.querySelectorAll('#v-exhibits figure')]
 const cards=[]
 for(const fig of figures){
   const media=fig.querySelector('img,svg'),text=fig.querySelector('figcaption')
   const title=text.querySelector('strong')||text,small=text.querySelector('small')
   if(media instanceof HTMLImageElement)await media.decode().catch(()=>{})
   const tx=document.createRange();tx.selectNodeContents(title)
   const r=box(media)
   const strings=[...tx.getClientRects()].filter(x=>x.width>0&&x.height>0)
   cards.push({index:Number(fig.dataset.artIndex),name:title===text?text.firstChild.textContent:title.textContent,category:small?.textContent,
     finder:text.querySelector('span')?.textContent,
     captionSize:parseFloat(getComputedStyle(title).fontSize),lines:strings.length,media:[Math.round(r.width),Math.round(r.height)],
     natural:media instanceof HTMLImageElement?[media.naturalWidth,media.naturalHeight]:undefined,
     decoded:!(media instanceof HTMLImageElement)||media.complete&&media.naturalWidth>0,
     overflow:Math.max(overflow(text),overflow(title),small?overflow(small):0),
     frameClip:Math.max(outside(fig,scene),outside(media,scene),outside(text,scene)),
     cardClip:Math.max(outside(media,fig),...strings.map(x=>outside(x,fig)),small?outside(small,fig):0)})
 }
 return {width:innerWidth,height:innerHeight,cards,empty:!!$('.v-invite'),view:$('#app').dataset.view,
   goal:goal.innerText.replace(/\s/g,''),stars:goal.querySelectorAll('.filled').length,
   status:bottom.querySelector('p').innerText,boxClip:Math.max(overflow(goal),overflow(bottom),overflow(bottom.querySelector('p')),
    ...[...document.querySelectorAll('.v-invite>*')].map(child=>outside(child,scene)),
    Math.max(0,box(bottom).bottom-innerHeight),Math.max(0,box(goal).right-innerWidth))}
}
async function inspect(target,where,n,gallery,live,page=0){
 const result=await target.evaluate(geometry)
 const mode=gallery?'전시':'리본'
 const row={where,n,mode,live,page,...result}
 const err=[]
 const expected=order(n,gallery?4:3,page)
 if(result.cards.map(c=>c.index).join()!==expected.join())err.push('공개 순서')
 if(!n&&result.empty!==gallery)err.push('빈 전시 안내')
 const goal=(n>=4?'목표달성':'우리반전시')+n+(n>4?'점':'/4')
 if(result.goal!==goal||result.stars!==Math.min(n,4))err.push('목표와 별 '+result.goal)
 if(result.status!==(live?announcement:board))err.push('방송 또는 안내')
 if(result.boxClip>2)err.push('안내 영역 '+result.boxClip)
 for(const c of result.cards){
   const [name,category]=labels[(c.index+offset)%5]
   if(c.name!==name||gallery&&c.category!==category)err.push('이름 또는 종류 '+c.name)
   if(c.finder!=='찾은 친구 · '+trial.pupils[Math.floor(c.index/5)].name)err.push('찾은 친구 '+c.index)
   if(!c.decoded||Math.min(...c.media)<15||!c.lines)err.push('비어 있는 그림 또는 글 '+c.index)
   if(Math.max(c.overflow,c.frameClip,c.cardClip)>2)err.push('잘림 '+JSON.stringify(c))
 }
 if(err.length)report.issues.push({where,n,mode,live,page,err})
 if(!page)report.cases.push(row)
 return row
}
async function realtime(){
 // 5점에서 1쪽의 4점이 한 번에 교체되는 시점과 새 공유 직후 첫 장 복귀를 실시간으로 확인한다.
 await v.evaluate(()=>{
   window.tvArtTime=[]
   const o=new MutationObserver(()=>{
     const pos=document.querySelector('#v-exhibits figure')?.dataset.artIndex
     if(pos!==undefined)window.tvArtTime.push({index:Number(pos),ms:performance.now()})
     if(Number(pos)===5)o.disconnect()
   })
   o.observe(document.querySelector('#v-exhibits'),{childList:true})
 })
 const ts=await feed(5,true,true)
 await waitDisplay(v,5,true,true)
 const first=await inspect(v,'실시간',5,true,true)
 await v.locator('#v-exhibits figure[data-art-index="0"]').waitFor({timeout:11500})
 const elapsed=Date.now()-ts
 const next=await inspect(v,'실시간',5,true,true,1)
 await feed(5,true,false,'notice')
 await waitDisplay(v,5,true,false,0)
 const sent=await feed(6,true,true,'append')
 await waitDisplay(v,6,true,true)
 const fresh=await inspect(v,'실시간',6,true,true)
 const observations=await v.evaluate(()=>window.tvArtTime)
 const visibleMs=Math.round(observations[1].ms-observations[0].ms)
 const info={elapsed,visibleMs,observations,addMs:Date.now()-sent,first:first.cards.map(c=>c.index),next:next.cards.map(c=>c.index),fresh:fresh.cards.map(c=>c.index)}
 await mark('실시간 첫 장과 새 작품의 맨 앞 표시',info)
 assert.ok(visibleMs>=8650&&visibleMs<10600)
 assert.deepEqual(observations.map(x=>x.index),[4,0,0,5])
}
async function layouts(target,where,owner){
 const from=report.issues.length
 for(const gallery of [true,false])for(const live of [false,true])for(const n of counts){
   if(owner===t&&!live&&!n){
     const program=gallery?'exhibit':'auto'
     await t.locator('[data-do=program][data-val='+program+']').click()
     await t.locator('[data-do=program][data-val='+program+'][aria-pressed=true]').waitFor()
   }
   await feed(n,gallery,live)
   await waitDisplay(target,n,gallery,live)
   await inspect(target,where,n,gallery,live)
   const shot=gallery&&(!live&&[0,1,2,3,4].includes(n)||live&&n===120)||!gallery&&live&&n===4
   if(shot){
     const key=where+'-'+(gallery?'gallery':'ribbon')+'-'+n+(live?'-live':'')
     await h.shot(owner,key,56)
   }
 }
 await mark(where+' 안내와 방송 28가지',{addedIssues:report.issues.length-from})
 if(owner===t){
   await t.locator('[data-do=program][data-val=exhibit]').click()
   await t.locator('[data-do=program][data-val=exhibit][aria-pressed=true]').waitFor()
 }
 offset=1
 for(const live of [false,true]){
   await feed(1,true,live)
   await waitDisplay(target,1,true,live)
   await inspect(target,where+'-긴제목',1,true,live)
   if(live)await h.shot(owner,where+'-single-long',56)
 }
 offset=0
}
async function rotate(gallery){
 const count=120,limit=gallery?4:3,all=count/limit
 await feed(count,gallery,true)
 await waitDisplay(v,count,gallery,true)
 const pages=[]
 for(let i=0;i<=all;i++){
   if(i)await v.clock.fastForward(9000)
   const current=order(count,limit,i)
   await waitDisplay(v,count,gallery,true,current[0])
   const result=await inspect(v,gallery?'전시 순환':'리본 순환',count,gallery,true,i)
   pages.push(result.cards.map(c=>c.index))
 }
 const seen=pages.slice(0,-1).flat()
 assert.equal(seen.length,count);assert.equal(new Set(seen).size,count)
 assert.deepEqual(pages[all],pages[0])
 const details={pages,unique:new Set(seen).size,seconds:all*9}
 report.rotations[gallery?'gallery':'ribbon']=details
 await mark((gallery?'전시':'리본')+' 120점 가상 시간 전수',{pages:all,seconds:details.seconds,unique:details.unique})
}
try{
 await fixtures()
 await realtime()
 for(const [width,height] of [[1366,768],[1280,720],[1024,768],[1920,1080]]){
   await v.setViewportSize({width,height})
   await layouts(v,width+'x'+height,v)
 }
 await teacher(t,'tv')
 await t.frameLocator('iframe').locator('#v-main').waitFor()
 frame=await (await t.locator('iframe').elementHandle()).contentFrame()
 report.preview={size:await t.locator('iframe').boundingBox(),inner:await frame.evaluate(()=>[innerWidth,innerHeight])}
 await layouts(frame,'teacher',t)
 await mark('다섯 환경에서 가장 긴 단독 엽서 명칭',{cases:report.cases.filter(c=>c.where.endsWith('긴제목')).length})
 await t.locator('#t-dialog [data-do=close]').first().click()
 await t.locator('iframe').waitFor({state:'detached'})
 // 이 뒤로만 가상 시간을 쓴다. 프레임을 통째로 재생하지 않고 9초 단위로 시계를 넘긴다.
 await v.clock.pauseAt(new Date(await v.evaluate(()=>Date.now()+480)))
 await rotate(true)
 await rotate(false)
 await mark('작품 크기와 화면 경계 확인',{issues:report.issues.length,errors:h.errors.length})
 if(report.issues.length)console.error(report.issues.slice(0,2))
 assert.equal(report.issues.length,0)
 assert.deepEqual(h.errors,[])
 report.passed=true
}catch(e){
 report.failure=e.stack
 if(v)await h.shot(v,'failure',0).catch(()=>{})
 throw e
}finally{
 report.durationMs=ms()
 await save()
 await h.close()
}
