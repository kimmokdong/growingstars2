// node test/one.mjs open-air --crowd walk
// 24대의 PC 성능을 뜻하지 않는다. 화면 한 개에서 교실 인원만큼의 접속과 움직임을 함께 그리는 검사다.
import assert from 'node:assert/strict'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {writeFile} from 'node:fs/promises'

export async function crowd(p,base,out){
 assert.equal(new URL(base).hostname,'127.0.0.1')
 assert.ok(process.env.GS2_STARS_FILE?.includes('gs2-open-air-'))
 const ctrl=new AbortController(),fail=[],streams=[],results=[]
 async function peer(index){
  const who='s'+String(index).padStart(2,'0')
  const query='?as=student&room=stars&who='+who+'&pane=openair-'+who
  const r=await fetch(base+'/api/stream'+query,{signal:ctrl.signal})
  assert.ok(r.ok)
  streams.push((async()=>{
   try{for await(const _ of r.body){/* SSE 연결을 유지한다. */}}
   catch(e){if(!ctrl.signal.aborted)fail.push(e.message)}
  })())
  const state=()=>fetch(base+'/api/state'+query).then(r=>r.json())
  const {epoch}=await state()
  const send=async(method,value)=>{
   const response=await fetch(base+'/api/'+method+query,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...value,epoch})
   })
   if(!response.ok)throw Error(who+' '+method+' '+response.status+' '+(await response.text()).slice(0,180))
   if(method==='event')assert.ok((await response.json()).changed)
   else await response.arrayBuffer()
  }
  const event=(type,data={})=>send('event',{type,data,id:randomUUID()})
  return {event,state,send}
 }
 try{
  const bots=await Promise.all(Array.from({length:23},(_,i)=>peer(i+2)))
  for(const zone of [null,'hall','yard','town']){
   await Promise.all(bots.map(b=>zone?b.event('zone',{zone}):b.event('join')))
  }
  const states=await Promise.all(bots.map(b=>b.state()))
  assert.ok(states.every(s=>s.me.zone==='town'&&s.count===24))
  const grid=await p.evaluate(()=>{
   const g=window.__gs2.game,s=g.stage,t=s.town
   const target={x:36,z:20}
   g.nav.set('none')
   s.arrive(target,Math.PI/4)
   s.frameAnchor=undefined;s.northUp=false;t.setRange(1);s.refocus()
   const points=[]
   for(let row=-2;row<=2;row++)for(let col=-3;col<=3;col++){
    if(row===0&&col===0)continue
    const x=target.x+.7071*(col*1.813+row*2.094),z=target.z+.7071*(row*2.094-col*1.813)
    if(t.walkable(x,z,.56)&&s.can(x,z))points.push([x,z,row*row+col*col])
   }
   return points.sort((a,b)=>a[2]-b[2]).slice(0,23)
  })
  assert.equal(grid.length,23)
  const move=async time=>Promise.all(bots.map((b,i)=>{
   const a=time*3+i*4.37
   const x=grid[i][0]+.23*Math.cos(a),z=grid[i][1]+.23*Math.sin(a)
   return b.send('position',{x,z,yaw:-a,zone:'town',move:true,tool:'weapon',warp:states[i].me.warp})
  }))
  await move(0)
  await p.waitForFunction(()=>window.__gs2.game.s.count===24&&window.__gs2.game.stage.peers.size===23,null,{timeout:12000})
  for(const [key,weather,season] of [['sun','맑음','spring'],['rain','비','summer'],['snow','눈','winter']]){
   await p.evaluate(([weather,season])=>{
    const {town:t}=window.__gs2.game.stage,sun=t.sun
    t.setSeason(season)
    sun.prepare=(time,_,__,___,key,fill)=>Object.getPrototypeOf(sun).prepare.call(sun,time,Date.UTC(2026,5,8,4),weather,season,key,fill)
   },[weather,season])
   for(let i=0;i<14;i++){await move(i*.1);await delay(90)}
   await p.screenshot({path:out+'/crowd-'+key+'.jpg',quality:92})
   const check=p.evaluate(async()=>{
    const s=window.__gs2.game.stage,gl=s.renderer,t=s.town
    const next=()=>new Promise(requestAnimationFrame),dt=[]
    const start=await next()
    let prev=start,n=gl.info.render.frame
    while(prev-start<9990){
     const at=await next()
     if(at-start>13000)throw Error('화면 갱신 중단')
     if(n===gl.info.render.frame)continue
     n=gl.info.render.frame
     dt.push(at-prev);prev=at
    }
    const players=[s.avatar.root,...Array.from(s.peers.values(),u=>u.avatar.root)].filter(r=>r.visible&&r.parent)
    const count=name=>{const m=t.root.getObjectByName(name);return m.visible?m.count:0}
    return {frames:dt.length,fps:Math.round(dt.length*100000/(prev-start))/100,p95:Math.round(10*dt.sort((a,b)=>a-b)[Math.floor(.95*dt.length)])/10,
     players:players.length,umbrellas:players.filter(r=>r.getObjectByName('동네 우산')?.visible).length,
     marks:count('발자국과 물방울'),shadows:count('걸음에 따른 햇그늘'),calls:s.stats.calls,triangles:s.stats.triangles,scale:s.stats.scale}
   })
   const start=performance.now()
   for(let j=0;j<100;j++){
    await move(j*.1+1.4)
    await delay(Math.max(0,start+100*(j+1)-performance.now()))
   }
   const result=await check
   console.log('24명',key,result)
   assert.equal(result.players,24)
   assert.equal(result.umbrellas,key==='rain'?24:0)
   if(key==='sun')assert.ok(result.shadows>=24)
   else assert.ok(result.marks>0&&result.marks<=108)
   results.push({key,...result})
  }
  assert.deepEqual(fail,[])
  await writeFile(out+'/crowd.json',JSON.stringify({chrome:1,node:23,results},null,2))
 }finally{
  ctrl.abort()
  await Promise.allSettled(streams)
 }
}
