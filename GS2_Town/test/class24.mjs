import {harness,base,delay,btn,choose,follow,quick,walk,read,teacher,submit,waitState,depart} from './driver.mjs'
import {PhotoStream} from '../src/photo-stream.ts'
import {defaultLook} from '../src/avatar/options.ts'
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'

// GS2_LOAD=1로 세운 일회성 로컬 서버에서만 열린다. 나머지 방의 상태는 조회로만 비교한다.
assert.ok(process.env.GS2_URL&&new URL(base).hostname==='127.0.0.1')
const room='class24',tag='room='+room
const h=await harness('class24',{viewport:{width:1280,height:720}})
const {open,state,save,shot}=h
const zone=who=>'?' + tag+'&as=student&who='+who
const summary={room,studentBrowsers:2,roles:['teacher','tv'],logical:22,ramp:[],metrics:{},proof:{}}
let p,q,t,tv,epoch
const bots=[]
const start=performance.now(),now=()=>performance.now()-start
const quant=(values,x=.95)=>Number(values.slice().sort((a,b)=>a-b)[Math.min(values.length-1,Math.floor(values.length*x))]?.toFixed(2))
const until=async (test,message,ms=8300)=>{
 const end=now()+ms
 while(now()<end){if(await test())return;await delay(26)}
 throw Error(message)
}
class Peer {
 states=0; bytes=0; moves=0; common=0; last=0; listenMs=0; ids=new Set()
 constructor(i){
   this.i=i;this.who='s'+String(i).padStart(2,'0');this.query=zone(this.who)
 }
 async connect(){
  this.ctl=new AbortController()
  const pictures=new PhotoStream()
  const r=await fetch(base+'/api/stream'+this.query+'&pictures=1',{signal:this.ctl.signal})
  assert.ok(r.ok)
  let buf='',dec=new TextDecoder()
  this.reading=(async()=>{
   for await(const block of r.body){
    this.bytes+=block.length
    buf+=dec.decode(block,{stream:true})
    let e
    while((e=buf.indexOf('\n\n'))!==-1){
     const text=buf.slice(0,e)
     buf=buf.slice(e+2)
     const data=text.split('\n').find(l=>l.startsWith('data: '))
     if(!data)continue
     const packet=JSON.parse(data.slice(6))
     if(text.includes('event: state')){
       this.states++
       this.view=pictures.read(packet)
       assert.equal(this.view.me.id,this.who)
       if(this.view.broadcast&&!this.listenMs)this.listenMs=now()
     }else if(text.includes('event: move')){
       this.moves++
       if(packet.zone==='yard'&&!['s01','s06'].includes(packet.id)){
        this.common++
        this.ids.add(packet.id)
        this.last=now()
       }
     }
    }
   }
  })().catch(e=>{if(e.name!=='AbortError')this.error=e.message})
  await until(()=>this.view,'등교하기 전 방 상태 미수신')
 }
 async post(method,data){
   const begin=now()
   const r=await fetch(base+'/api/'+method+this.query+'&receipt=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,epoch})})
   if(!r.ok)throw Error(this.who+' '+method+' '+await r.text())
   if(method==='position'){await r.arrayBuffer();return now()-begin}
   return r.json()
 }
 event(type,data={},id=randomUUID()){return this.post('event',{id,type,data})}
 move(j,frame,stop=false){
   const angle=j*2*Math.PI/22+frame*.083
   return this.post('position',{zone:'yard',x:30.5+Math.cos(angle)*3.59,z:3.5+Math.sin(angle)*3.59,
    yaw:-angle,move:!stop,warp:this.view.me.warp})
 }
 close(){this.ctl?.abort()}
}
async function measure(p,ms){
 return p.evaluate(ms=>new Promise(resolve=>{
   const frames=[]
   let begin,prev
   const run=t=>{
    if(!begin)begin=t
    if(prev&&prev<t)frames.push(t-prev)
    prev=t
    if(t-begin<ms){requestAnimationFrame(run);return}
    const stats=window.__gs2.read().stats
    frames.sort((a,b)=>a-b)
    resolve({actors:stats.actors,triangles:stats.triangles,calls:stats.calls,frameCount:frames.length,
      fps:+(1000*frames.length/(t-begin)).toFixed(2),p95FrameMs:+frames[Math.floor(.95*frames.length)].toFixed(2)})
   }
   requestAnimationFrame(run)
 }),ms)
}
const broadcast=async(text)=>{
 await teacher(t,'broadcast')
 await t.locator('#t-dialog [name=text]').fill(text)
 const start=now()
 await submit(t)
 const observed=[]
 await Promise.all([
  ...[[p,'#s-broadcast'],[q,'#s-broadcast'],[tv,'#v-bottom']].map(async([page,sel])=>{
    await page.locator(sel,{hasText:text}).waitFor()
    observed.push(Math.round(now()-start))
  }),
  until(()=>bots.every(b=>b.view?.broadcast?.text===text),'방송 수신 누락')
 ])
 return {uiObservedMs:observed,logicalP95Ms:quant(bots.map(b=>b.listenMs-start)),logicalMaxMs:Math.round(Math.max(...bots.map(b=>b.listenMs-start))),recipients:25}
}
try{
 const regular=await state('teacher','demo')
 t=await open('teacher',tag)
 const check=await state('teacher',room)
 assert.equal(check.count,0)
 epoch=check.epoch
 tv=await open('tv',tag)
 p=await open('student',tag+'&who=s01')
 q=await open('student',tag+'&who=s06')
 await Promise.all([quick(p),quick(q)])
 const report=async(count)=>{
   await waitState(p,s=>s.stats.actors===count,16000)
   await waitState(q,s=>s.stats.actors===count,16000)
   const data=await state('teacher',room)
   assert.equal(data.count,count)
   assert.equal(data.pupils.filter(x=>x.simulation).length,0)
   assert.equal(data.pupils.filter(x=>x.online&&x.look?.skin===1).length,count)
   await delay(440)
   const detail={count,metrics:await measure(p,1360)}
   summary.ramp.push(detail)
   await shot(p,'peers-'+count,90)
   console.log('등교',count,detail.metrics)
 }
 await report(2)
 const ids=Array.from({length:24},(_,i)=>i+1).filter(n=>n!==1&&n!==6)
 for(const goal of [6,12,24]){
   const batch=ids.slice(bots.length,goal-2).map(i=>new Peer(i))
   bots.push(...batch)
   await Promise.all(batch.map(b=>b.connect()))
   await Promise.all(batch.map(b=>b.event('join',{look:{...defaultLook(b.i-1),skin:b.i%6}})))
   await report(goal)
 }
 await delay(250)
 await Promise.all(bots.map(b=>b.event('sit',{value:true})))
 for(const player of [p,q]){
   await player.keyboard.press('e')
   await btn(player,'sit')
   await waitState(player,s=>s.hero.sit)
 }
 await until(async()=>(await state('tv',room)).seats.filter(a=>a.seated).length===24,'착석 수')
 await delay(1220)
 await shot(tv,'sitting-tv')
 await shot(t,'sitting-teacher')
 await shot(p,'sitting')
 summary.metrics.classroom=await measure(p,3660)
 console.log('착석 완료',summary.metrics.classroom)
 for(const player of [p,q]){
   await player.keyboard.press('e')
   await btn(player,'sit')
   await waitState(player,s=>s.unlocked&&!s.hero.sit)
 }
 await Promise.all([depart(p),depart(q)])
 await Promise.all([walk(p,{x:30.5,z:3.45},.33),walk(q,{x:31.75,z:3.1},.33)])
 for(const area of ['hall','yard'])await Promise.all(bots.map(b=>b.event('zone',{zone:area})))
 await waitState(p,s=>s.stats.actors===24&&s.zone==='yard')
 await waitState(q,s=>s.stats.actors===24&&s.zone==='yard')
 const intervals=[],ack=[],n=84
 const total0=bots.reduce((a,b)=>a+b.bytes,0)
 const t0=now()
 let measured,spoken,delaySoFar=0
 for(let frame=0;frame<n;frame++){
    const then=now()
    if(frame===12)measured=measure(p,5520)
    if(frame===24)spoken=broadcast('한빛마을 한 바퀴를 마치면 교실로 모여요.')
    if(frame===19)await shot(q,'running',0)
    if(frame===42)await shot(p,'notice',0)
    const elapsed=await Promise.all(bots.map((b,j)=>b.move(j,frame,frame===n-1)))
    ack.push(...elapsed)
    intervals.push(now()-then)
    delaySoFar=Math.max(delaySoFar,now()-(t0+(frame+1)*100))
    if(frame<n-1)await delay(Math.max(1,t0+(frame+1)*100-now()))
 }
 const travel=now()-t0
 const num=bots.length*(bots.length-1)*n
 await until(()=>bots.reduce((v,b)=>v+b.common,0)>=num,'이동 전송 수 부족')
 const received=bots.reduce((v,b)=>v+b.common,0)
 const size=bots.reduce((a,b)=>a+b.bytes,0)-total0
 summary.metrics.yard=await measured
 summary.notice=await spoken
 summary.metrics.net={posts:ack.length,deliveredToNodePeers:received,expected:num,seconds:+(travel/1000).toFixed(3),
  perStudentPerSec:+(1000*(n-1)/travel).toFixed(2),p50Ms:quant(ack,.5),p95Ms:quant(ack),p99Ms:quant(ack,.99),
  p95BatchMs:quant(intervals),lagMaxMs:+delaySoFar.toFixed(1),inboundStreamKBpsPerNode:+(size/travel/bots.length).toFixed(2)}
 console.log('달리기',summary.metrics.yard,summary.metrics.net,summary.notice)
 assert.equal(received,num)
 assert.ok(bots.every(b=>b.ids.size===21&&!b.error))
 await waitState(p,s=>s.peers.length===23&&s.peers.every(v=>Math.hypot(v.x-30.5,v.z-3.5)<4.11))
 assert.equal((await state('teacher','demo')).rev,regular.rev)
 assert.equal((await state('teacher','demo')).broadcast,null)
 await shot(tv,'notice-tv')
 await teacher(t,'clear')
 await until(()=>bots.every(b=>!b.view?.broadcast),'방송 삭제')
 // 한 명이 새로 고치는 동안 5.5초 유예 내 재연결하면 기존 자리를 유지한다.
 const hot=bots.at(-1),look=hot.view.me.look
 hot.close()
 await hot.reading
 hot.view=null
 await delay(310)
 await hot.connect()
 assert.equal(hot.view.me.zone,'yard');assert.deepEqual(hot.view.me.look,look)
 assert.equal(hot.view.count,24)
 summary.proof.reconnect=true
 const cmdTime=now()
 await teacher(t,'recall')
 await waitState(p,s=>s.mode==='recall')
 await shot(t,'recall')
 await Promise.all([waitState(p,s=>s.zone==='class'&&s.mode==='lesson',15000),waitState(q,s=>s.zone==='class'&&s.mode==='lesson',15000)])
 await until(()=>bots.every(b=>b.view.me.zone==='class'&&b.view.mode==='lesson'&&b.view.me.returnNo>0),'일부 미복귀')
 summary.proof.recallMs=Math.round(now()-cmdTime)
 const all=await state('teacher',room)
 assert.equal(all.pupils.filter(v=>v.zone==='class'&&v.online&&v.returnNo>0).length,24)
 assert.equal(all.pupils.filter(v=>v.simulation).length,0)
 summary.proof.contacts=all.count
 summary.proof.sameClass=24
 summary.proof.otherClassChanges=(await state('teacher','demo')).rev-regular.rev
 assert.equal(summary.proof.otherClassChanges,0)
 await shot(t,'all-teacher')
 await shot(p,'all-class')
 await shot(tv,'all-tv')
 await save('results',summary)
 console.log(summary.proof)
 assert.deepEqual(h.errors,[])
} catch(e){
 if(p)await shot(p,'error')
 await save('stopped',{summary,bots:bots.map(b=>[b.who,b.view?.me?.zone,b.error,b.states,b.common])})
 throw e
} finally {
 for(const b of bots)b.close()
 await Promise.allSettled(bots.map(b=>b.reading))
 await h.close()
}
