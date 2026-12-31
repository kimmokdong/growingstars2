import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {randomUUID} from 'node:crypto'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {start,login} from './demo-server.mjs'
import {defaultLook} from '../src/avatar/options.ts'
import {position} from '../src/field/shared/bugs.ts'
import {createStarsWorld} from '../server/world.mjs'

const dir=mkdtempSync(join(tmpdir(),'gs2-load-'))
const out='evidence/demo'
const peers=[],ms=[],samples=[]
const stats={students:26,observers:2,seconds:0,disconnected:0,requests:{},hits:0,catches:0}
let base,record=false,server
const sum=arr=>arr.reduce((s,x)=>s+x,0)
const round=n=>+n.toFixed(2)
const add=(obj,k,n)=>obj[k]=(obj[k]??0)+n

async function connect(role,i=0){
 const who='s'+String(i+1).padStart(2,'0')
 const cookie=role==='student'?await login(base,3301+i):await login(base,'teacher',readFileSync(join(dir,'teacher.txt'),'utf8').trim())
 const q='?room=stars&as='+role+'&who='+who+'&pane='+who+'&pictures=1&receipt=1'
 const ctrl=new AbortController(),p={role,who,ctrl,bytes:{},live:{}}
 peers.push(p)
 const res=await fetch(base+'/api/stream'+q,{headers:{cookie},signal:ctrl.signal})
 assert.equal(res.status,200)
 async function read(){
  const decoder=new TextDecoder()
  let buffer=''
  for await(const chunk of res.body){
   buffer+=decoder.decode(chunk,{stream:true})
   let end
   while((end=buffer.indexOf('\n\n'))>=0){
    const frame=buffer.slice(0,end)
    buffer=buffer.slice(end+2)
    const kind=frame.match(/event: (\w+)/)?.[1]??'control'
    if(record)add(p.bytes,kind,Buffer.byteLength(frame)+2)
    if(kind==='state')p.state=JSON.parse(frame.split('data: ')[1]).state
    if(kind==='field')Object.assign(p.live,JSON.parse(frame.split('data: ')[1]))
   }
  }
 }
 read().catch(()=>{}).finally(()=>{if(!ctrl.signal.aborted)stats.disconnected++})
 for(let n=0;n<200&&!p.state;n++)await pause(10)
 assert.ok(p.state)
 p.post=async(path,body)=>{
  const start=performance.now()
  const r=await fetch(base+'/api/'+path+q,{method:'POST',headers:{cookie,'Content-Type':'application/json'},
   body:JSON.stringify({...body,epoch:p.state.epoch}),signal:AbortSignal.timeout(5000)})
  const raw=await r.text()
  if(record){
   ms.push(performance.now()-start)
   add(p.bytes,'http',Buffer.byteLength(raw))
   add(stats.requests,body.type||path,1)
  }
  assert.ok(r.ok,path+' '+r.status)
  return raw?JSON.parse(raw):{}
 }
 p.action=(type,data,path='event')=>p.post(path,{type,data,id:randomUUID()})
 p.move=({x,z},yaw=0)=>p.post('position',{x,z,yaw,move:true,zone:'town',warp:p.state.me.warp})
 return p
}

function paths(world){
 const points=[]
 for(let r=0;r<14&&points.length<20;r++)for(let i=0;i<Math.max(1,r*7)&&points.length<20;i++){
  const a=i*2*Math.PI/(r*7||1),x=62+r*Math.cos(a),z=-9+r*Math.sin(a)
  if(world.walkable(x,z,.6)&&!points.some(p=>Math.hypot(p.x-x,p.z-z)<.9))points.push({x,z})
 }
 assert.equal(points.length,20)
 return points
}

async function attack(p,i){
 const enemies=p.live.foes?.enemies??p.state.field.foes.enemies
 const target=enemies.filter(e=>e.hp>0)[i%3]??enemies.find(e=>e.hp>0)
 if(!target)return
 await p.move(target)
 const result=await p.action('hit',{move:'attack',foes:[target.id],yaw:0},'field')
 stats.hits+=result.hits?.length??0
}

async function collect(p){
 const target=p.live.bugs?.find(b=>!b.tree&&b.mode==='rest')??p.live.bugs?.find(b=>!b.tree)
 if(!target)return
 const at=Date.now(),point=position(target,at+200)
 const aim={x:point.x,z:point.z-1.1,yaw:0}
 await p.move(aim)
 await p.action('swing',{...aim,at},'field')
}

try{
 const world=createStarsWorld(null)
 const spots=paths(world)
 server=start(dir,[],{},m=>{if(record)samples.push(m)})
 base=await server.ready()
 const teacher=await connect('teacher'),tv=await connect('tv')
 const bots=await Promise.all(Array.from({length:26},(_,i)=>connect('student',i)))
 await Promise.all(bots.map((p,i)=>p.action('join',{look:defaultLook(i)})))
 for(const zone of ['hall','yard','town'])await Promise.all(bots.map(p=>p.action('zone',{zone})))
 const habitats=bots[0].state.field.bugs.habitats.filter(h=>h.kind==='grass'||h.kind==='flowers')
 for(const [i,p] of bots.entries()){
  if(i<20)p.home=spots[i]
  else if(i<23)p.home=p.state.field.foes.enemies[i-20]
  else{
   const [x,z]=habitats[(i-23)%habitats.length].center
   p.home={x,z}
   await p.action('tool',{tool:'net'},'field')
  }
 }
 await Promise.all(bots.map(p=>p.move(p.home)))
 await pause(500)
 assert.equal(teacher.state.count,26)
 assert.equal(tv.state.count,26)
 const t0=performance.now()
 record=true
 for(let k=0;performance.now()-t0<40000;k++){
  await Promise.all(bots.map(async(p,i)=>{
   if(i<20){
    const a=k*.22+i
    await p.move({x:p.home.x+.17*Math.cos(a),z:p.home.z+.17*Math.sin(a)},-a)
    if(k%40===i)await p.post('greet',{zone:'town',kind:'wave'})
   }else if(i<23&&k%6===i%6)await attack(p,i-20)
   else if(i>=23&&k%10===i%10)await collect(p)
  }))
  await pause(Math.max(0,Math.min(t0+40000,t0+(k+1)*100)-performance.now()))
 }
 record=false
 const seconds=(performance.now()-t0)/1000
 stats.seconds=round(seconds)
 stats.catches=sum(bots.map(p=>p.state.me.field.bugs.box.length))
 const rates={}
 for(const p of bots)for(const [kind,n] of Object.entries(p.bytes))add(rates,kind,n)
 stats.studentBytesPerSecond=Object.fromEntries(Object.entries(rates).map(([k,n])=>[k,round(n/bots.length/seconds)]))
 stats.totalBytes=sum(peers.flatMap(p=>Object.values(p.bytes)))
 stats.totalBytesPerSecond=round(stats.totalBytes/seconds)
 ms.sort((a,b)=>a-b)
 const pct=n=>round(ms[Math.ceil(n*ms.length)-1])
 stats.responseMs={median:pct(.5),p95:pct(.95),max:pct(1)}
 stats.memoryBytes={samples:samples.length,peakRss:Math.max(...samples.map(m=>m.rss)),peakHeapUsed:Math.max(...samples.map(m=>m.heapUsed)),last:samples.at(-1)}
 assert.equal(stats.disconnected,0)
 assert.ok(stats.hits&&stats.requests.swing&&stats.requests.greet)
 console.log(stats)
}finally{
 for(const p of peers)p.ctrl.abort()
 await server?.stop()
 rmSync(dir,{recursive:true,force:true})
 mkdirSync(out,{recursive:true})
 writeFileSync(join(out,'load.json'),JSON.stringify(stats,null,1)+'\n')
}
