// 운동장에 모인 24명이 원을 그리며 걷는다. HTTP 헤더와 TLS 비용은 제외한다.
import {fixture,pupils} from './online-fixture.mjs'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const f=await fixture(),seconds=Number(process.argv[2]??600)
const report={seconds,pupils:24,hz:10},bots=[]
try{
 const {code}=await f.enroll()
 const bot=async(row,i)=>{
  const c=f.client(),q='?pane='+randomUUID()+'&receipt=1'
  await c.ok('/api/login',{...row,code})
  const stream=await c.request('/api/stream'+q,undefined,{},true)
  const b={stream,up:0,down:0,moves:0}
  stream.on('data',bytes=>{b.down+=bytes.length;b.moves+=bytes.toString().split('event: move').length-1})
  stream.on('error',()=>{b.broken=true})
  const {epoch}=await c.ok('/api/state')
  for(const zone of ['class','hall','yard'])await c.ok('/api/event'+q,{epoch,id:randomUUID(),type:zone==='class'?'join':'zone',data:{zone}})
  b.step=async t=>{
   const a=t*.5+i*.26,round=x=>Math.round(x*100)/100
   const r=await c.request('/api/position'+q,{epoch,zone:'yard',warp:0,x:round(6*Math.cos(a)),z:round(6*Math.sin(a)),yaw:round(-a%6.28),move:true})
   assert.equal(r.status,204)
   b.up+=r.up
  }
  bots.push(b)
 }
 await Promise.all(pupils.map(bot))
 await delay(300)
 for(const b of bots)b.up=b.down=b.moves=0
 const start=await f.sample(),t0=performance.now()
 let tick=0,peak=start.rss
 for(;tick<seconds*10;tick++){
  await Promise.all(bots.map(b=>b.step(tick/10)))
  await delay(Math.max(0,t0+(tick+1)*100-performance.now()))
  if(tick<600&&tick%10===9){
   const m=await f.sample()
   peak=Math.max(peak,m.rss)
   if(tick===599||tick===seconds*10-1){
    const ms=Math.round(performance.now()-t0)
    report.server={ms,cpuOneCorePct:+(((m.cpu.user+m.cpu.system-start.cpu.user-start.cpu.system)/ms)/10).toFixed(2),
     rssMiB:+(m.rss/1048576).toFixed(1),peakSampleMiB:+(peak/1048576).toFixed(1)}
    console.log('서버 측정',report.server)
   }
  }
 }
 report.ms=Math.round(performance.now()-t0)
 report.posts=tick*24
 for(const key of ['up','down','moves'])report[key]=Math.round(bots.reduce((n,b)=>n+b[key],0)/24)
 assert.ok(bots.every(b=>!b.broken&&b.moves>0))
 console.log('학생 1인당 평균',report)
 mkdirSync('evidence/online',{recursive:true})
 writeFileSync('evidence/online/load-'+seconds+'.json',JSON.stringify(report,null,2))
}finally{await f.close()}
