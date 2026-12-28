// 별도 임시 서버에 학생 24명(Chrome 1명 + Node 23명), 교사와 TV를 연결한다.
// HTTP 헤더·정적 파일은 제외한다. SSE 본문은 Chrome DevTools와 Node 스트림에서 각각 계측한다.
import {chromium} from 'playwright'
import {spawn} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {setTimeout as delay} from 'node:timers/promises'
import {randomUUID} from 'node:crypto'
import assert from 'node:assert/strict'
import {defaultLook} from '../src/avatar/options.ts'

const dir='evidence/map-pilot/traffic/'
mkdirSync(dir,{recursive:true})
const proc=spawn(process.execPath,['tools/pilot.mjs'],{env:{...process.env,GS2_PORT:'0'},windowsHide:true,stdio:['ignore','pipe','inherit']})
const peers=[],errors=[],stats={clients:24,chrome:1,node:23,observers:2,viewport:{width:1366,height:768},samples:[],errors}
let base,browser,record
const id=n=>'s'+String(n).padStart(2,'0')
const total=arr=>arr.reduce((s,x)=>s+x,0)
function receive(who,kind,data,bytes){
 if(!record)return
 if(kind==='move'){
  assert.ok(who.startsWith('s'))
  const k=JSON.parse(data).id
  record.out+=bytes
  const o=record.flows[k]??={}
  o[who]=(o[who]||0)+bytes
  record.count++
 }else if(kind==='traffic'){
  assert.ok(who.startsWith('s'))
  record.control+=bytes
 }else record.other+=bytes
}
async function connect(i,role='student'){
 const who=id(i),key=role==='student'?who:role,query='?room=traffic&who='+who+'&as='+role+'&pictures=1&receipt=1'
 const ctrl=new AbortController()
 const q={who,key,ctrl,query}
 peers.push(q)
 const stream=await fetch(base+'/api/stream'+query,{signal:ctrl.signal})
 assert.ok(stream.ok)
 let buffer=''
 const dec=new TextDecoder()
 const read=async()=>{
  for await(const block of stream.body){
   buffer+=dec.decode(block,{stream:true})
   let end
   while((end=buffer.indexOf('\n\n'))!==-1){
    const frame=buffer.slice(0,end);buffer=buffer.slice(end+2)
    const kind=frame.match(/event: (\w+)/)?.[1],data=frame.split('data: ')[1]
    if(kind==='state')q.state=JSON.parse(data).state
    if(kind==='traffic')q.clock=JSON.parse(data)
    receive(key,kind,data,Buffer.byteLength(frame)+2)
   }
  }
 }
 read().catch(e=>{if(!ctrl.signal.aborted)errors.push(String(e))})
 for(let i=0;i<300&&!q.state;i++)await delay(10)
 assert.ok(q.state)
 q.post=async (method,value)=>{
  const body=JSON.stringify({...value,epoch:q.state.epoch})
  const start=performance.now()
  const r=await fetch(base+'/api/'+method+query,{method:'POST',headers:{'Content-Type':'application/json'},body})
  if(method==='position'&&record){
   record.ms.push(performance.now()-start)
   record.up+=Buffer.byteLength(body)
  }
  assert.equal(r.status,method==='position'?204:200)
  if(method==='event')assert.ok((await r.json()).changed)
  else await r.arrayBuffer()
 }
 q.event=(type,data)=>q.post('event',{type,data,id:randomUUID()})
 return q
}
try{
 base=await new Promise((resolve,reject)=>{
  const timeout=setTimeout(()=>reject(Error('서버 실행 시간 초과')),40000)
  proc.stdout.on('data',data=>{
   const url=String(data).match(/http:\/\/127\.0\.0\.1:\d+/)
   if(url){clearTimeout(timeout);resolve(url[0])}
  })
 })
 browser=await chromium.launch({headless:true,channel:'chrome'})
 const p=await browser.newPage({viewport:stats.viewport})
 p.on('pageerror',e=>errors.push(e.message))
 const cdp=await p.context().newCDPSession(p)
 await cdp.send('Network.enable')
 cdp.on('Network.eventSourceMessageReceived',({eventName:k,data})=>{
   receive('s01',k,data,Buffer.byteLength('event: '+k+'\ndata: '+data+'\n\n'))
 })
 p.on('request',r=>{if(record&&r.url().includes('/api/position?'))record.up+=r.postDataBuffer().length})
 await p.goto(base+'/pilot8?play=trafficGate&qa=1')
 await p.waitForURL('**/student?**')
 await p.locator('[data-pick="continue"]:visible').first().click()
 await p.waitForFunction(()=>window.pilot8,undefined,{timeout:60000})
 const teacher=await connect(1,'teacher'),tv=await connect(1,'tv')
 const bots=await Promise.all(Array.from({length:23},(_,i)=>connect(i+2)))
 await Promise.all(bots.map((q,i)=>q.event('join',{look:defaultLook(i+1)})))
 for(const zone of ['hall','yard','town'])await Promise.all(bots.map(q=>q.event('zone',{zone})))
 await p.waitForFunction(()=>pilot8.game.s.count===24&&pilot8.game.stage.peers.size===23)
 assert.equal(teacher.state.count,24);assert.equal(tv.state.count,24)
 stats.gpu=await p.evaluate(()=>{
  const gl=pilot8.game.stage.renderer.getContext()
  return gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL)
 })
 // 플레이어와 같은 보도, 반대 보도, 여러 거리대의 실제 보행면에서 0.17m 원을 그린다.
 const layouts=await p.evaluate(()=>{
  const {game,town}=pilot8
  const pick=(x,z,n)=>{
   const points=[]
   for(let r=0;r<14&&points.length<n;r++)for(let j=0;j<Math.max(1,r*7)&&points.length<n;j++){
    const a=j*2*Math.PI/(r*7||1),u=x+r*Math.cos(a),v=z+r*Math.sin(a)
    if(points.some(([a,b])=>Math.hypot(a-u,b-v)<.86))continue
    if(town.walkable(u,v,.6)&&game.stage.can(u,v)&&!town.traffic.manual(u,v,.2))points.push([u,v])
   }
   if(points.length!==n)throw Error('보행면 부족 '+x+' '+z)
   return points
  }
  const crowd=[...pick(62,-9,12),...pick(72,-9,12)]
  const spread=[[62,-9],[62,-56],[62,-107],[71,-175],[380,-1173],[629,-567.6],[85,-1550.32],[-787,-231]].flatMap(([x,z])=>pick(x,z,3))
  return {crowd,spread}
 })
 const fps=()=>p.evaluate(async ()=>{
  const phases=new Set(),dt=[],gl=pilot8.game.stage.renderer,frame=()=>new Promise(requestAnimationFrame)
  const start=await frame()
  let prev=start,n=gl.info.render.frame
  while(prev-start<31900){
   const t=await frame()
   if(gl.info.render.frame===n)continue
   phases.add(pilot8.town.traffic.state.phase);n=gl.info.render.frame;dt.push(t-prev);prev=t
  }
  return {phases:[...phases],frames:dt.length,fps:+(dt.length*1000/(prev-start)).toFixed(2),p95:+dt.sort((a,b)=>a-b)[Math.floor(dt.length*.95)].toFixed(2),
   calls:gl.info.render.calls,triangles:gl.info.render.triangles,actors:pilot8.game.stage.peers.size+1,
   peopleDrawn:1+[...pilot8.game.stage.peers.values()].filter(v=>v.avatar.root.visible).length}
 })
 for(const [scene,pts] of Object.entries(layouts)){
  const move=async frame=>{
   const u=frame*.27
   await Promise.all([p.evaluate(([x,z])=>{const h=pilot8.game.hero;h.x=x;h.z=z},[pts[0][0]+.17*Math.cos(u),pts[0][1]+.17*Math.sin(u)]),
    ...bots.map((b,i)=>b.post('position',{x:pts[i+1][0]+.17*Math.cos(u+i),z:pts[i+1][1]+.17*Math.sin(u+i),yaw:-u,zone:'town',move:true,warp:b.state.me.warp,tool:'weapon'}))])
  }
  for(let k=-12;k<0;k++){await move(k);await delay(90)}
  assert.deepEqual(bots.filter(b=>!b.state.me.online||b.state.me.zone!=='town').map(b=>b.who),[])
  await p.screenshot({path:dir+scene+'.jpg',quality:92})
  const draw=fps()
  const q=record={scene,control:0,other:0,out:0,up:0,count:0,ms:[],flows:{}},t0=performance.now()
  for(let k=0;k<320;k++){await move(k);await delay(Math.max(0,t0+100*(k+1)-performance.now()))}
  q.seconds=+( (performance.now()-t0)/1000 ).toFixed(3)
  record=null
  q.graphics=await draw
  assert.equal(q.graphics.phases.length,4)
  q.postP95=+q.ms.sort((a,b)=>a-b)[Math.floor(.95*q.ms.length)].toFixed(2)
  q.posts=q.ms.length;delete q.ms
  // 각 송신자에게 30m 이내 수신자가 있으므로 해당 수신량을 23명으로 환산한다.
  assert.equal(Object.keys(q.flows).length,24)
  const single=Object.values(q.flows).map(o=>Math.max(...Object.values(o)))
  assert.ok(Math.min(...single)>8000)
  q.allPeersEstimate=total(single)*23
  q.savedPct=+(100*(1-q.out/q.allPeersEstimate)).toFixed(2)
  q.kBpsPerStudent=+(q.out/24/q.seconds/1000).toFixed(2)
  writeFileSync(dir+scene+'-flows.json',JSON.stringify(q.flows,null,2));delete q.flows
  console.log(q)
  stats.samples.push(q)
 }
 assert.equal(stats.samples.length,2)
 assert.ok(stats.samples[1].savedPct>50)
 assert.deepEqual(errors,[])
}finally{
 for(const q of peers)q.ctrl.abort()
 await browser?.close()
 proc.kill()
 writeFileSync(dir+'load.json',JSON.stringify(stats,null,2))
}
