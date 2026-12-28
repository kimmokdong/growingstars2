import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome',headless:true})
const origin=process.env.GS2_URL||'http://127.0.0.1:5297'
const log=[]
try{
 const pages=await Promise.all(['teacher','student','tv'].map(async as=>{
  const page=await browser.newPage()
  page.on('pageerror',e=>console.log('오류',e.message.substring(0,100)))
  await page.goto(origin+'/test/relay.html?room=test&as='+as)
  await page.waitForFunction(()=>!!window.link?.state,null,{timeout:12000})
  return page
 }))
 const [t,s,v]=pages
 const send=(p,type,data={})=>p.evaluate(([k,d])=>link.send(k,d),[type,data])
 const state=p=>p.evaluate(()=>link.state)
 await send(t,'reset',{confirm:true})
 await s.waitForFunction(epoch=>link.state.epoch===epoch,(await state(t)).epoch)
 await send(t,'memo',{student:'s01',text:'TEACHER-ONLY-5392'})
 const message='오늘은 교실 뒤 전시대를 살펴보세요'
 const now=performance.now()
 await send(t,'broadcast',{text:message})
 await Promise.all([s,v].map(p=>p.waitForFunction(msg=>link.state.broadcast?.text===msg,message)))
 log.push(['교사 방송 전달',Math.round(performance.now()-now)])
 await send(s,'join')
 for(const zone of ['hall','yard','town'])assert.equal(await send(s,'zone',{zone}),true)
 await s.keyboard.press('Enter')
 await s.waitForFunction(()=>link.state.me.activity?.item==='life')
 await s.keyboard.press('e')
 assert.equal((await state(s)).me.bag.length,0)
 await s.keyboard.press('ArrowUp');await s.keyboard.press('ArrowUp');await s.keyboard.press('e')
 await s.waitForFunction(()=>link.state.me.bag.includes('life'),null,{timeout:3000})
 await t.waitForFunction(()=>link.state.logs.some(l=>l.text==='곤충 관찰 완료'))
 assert.equal((await state(v)).shares.length,0)
 await send(s,'home');await send(s,'display',{item:'life'})
 assert.equal((await state(v)).seats[0].display,null)
 const t0=performance.now()
 await send(s,'share',{item:'life'})
 await Promise.all([t,v].map(p=>p.waitForFunction(()=>link.state.shares.length===1)))
 log.push(['반 공유 전달',Math.round(performance.now()-t0)])
 await send(s,'share',{item:'life'})
 await v.reload()
 await v.waitForFunction(()=>window.link?.state?.shares.length===1)
 const pub=await state(v);assert.ok(!JSON.stringify(pub).includes('TEACHER-ONLY-5392'))
 assert.ok(!('logs'in pub)&&!('pupils'in pub))
 log.push(['거리 실패 후 수동 채집·교사 기록·개인 전시·한 번만 공개·TV 재연결·교사 전용 필드 분리',true])
 fs.mkdirSync('evidence',{recursive:true});fs.writeFileSync('evidence/first-link.json',JSON.stringify({time:new Date(),log},null,2))
 console.log(log)
}finally{await browser.close()}
