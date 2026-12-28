const {root,path,browserJob,save}=require('./common.cjs')
const {pathToFileURL}=require('node:url')
const assert=require('node:assert/strict')
browserJob(async(page,browser)=>{
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(pathToFileURL(path.join(root,'index.html')).href)
 await page.waitForFunction(()=>!!window.art)
 const environment=await page.evaluate(()=>({gpu:art.renderer,ua:navigator.userAgent,dpr:devicePixelRatio,visibility:document.visibilityState}))
 environment.chrome=browser.version()
 console.log(environment)
 const data={}
 const presets=[
  {view:'class',mode:'raw'},{view:'class',mode:'d'},{view:'class',mode:'plain'},
  {view:'bank',mode:'plain'},{view:'bank',mode:'d'},{view:'bank',mode:'raw'},
  {view:'class',mode:'d',low:true}
 ]
 for(const cfg of [...presets,...presets.slice().reverse()]){
  const info=await page.evaluate(async cfg=>{
    const meta=await art.set(cfg)
    const gl=document.getElementById('game').getContext('webgl2'), query=gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const next=()=>new Promise(f=>requestAnimationFrame(f))
    const wait=24,total=100, gpuTimers=[],durations=[],gpu=[],cpu=[]
    let prev=await next(), t0=performance.now(),disjoint=false
    for(let i=-wait;i<total;i++){
     const t=await next()
     const q=query&&i>=0?gl.createQuery():null
     if(q)gl.beginQuery(query.TIME_ELAPSED_EXT,q)
     let before=performance.now()
     art.draw(1/60)
     const host=performance.now()-before
     if(q){
      gl.endQuery(query.TIME_ELAPSED_EXT);gpuTimers.push(q)
     }
     if(i>=0){durations.push(t-prev);cpu.push(host)}
     prev=t
    }
    await next();await next();await next()
    if(query){
     disjoint=gl.getParameter(query.GPU_DISJOINT_EXT)
     for(const q of gpuTimers){
      if(gl.getQueryParameter(q,gl.QUERY_RESULT_AVAILABLE)&&!disjoint){
       const ms=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6
       if(ms>0)gpu.push(ms)
      }
      gl.deleteQuery(q)
     }
    }
    return {meta,durations,cpu,gpu,query:!!query,disjoint,visible:document.visibilityState}
  },cfg)
  assert.equal(info.visible,'visible')
  if(cfg.view==='class')assert.equal(info.meta.people,24)
  const key=cfg.view+'-'+cfg.mode+(cfg.low?'-low':'')
  if(!data[key])data[key]={meta:info.meta,intervals:[],cpu:[],gpu:[],timer:info.query,disjoint:false}
  assert.deepEqual(data[key].meta,info.meta)
  const row=data[key];row.intervals.push(...info.durations);row.gpu.push(...info.gpu);row.cpu.push(...info.cpu);row.disjoint ||= info.disjoint
  console.log(key,info.durations.length,'frames',info.gpu.length,'timers')
 }
 assert.equal(errors.length,0)
 const summary={}
 const round=(v,d=2)=>Number(v.toFixed(d)),pct=(list,n)=>list.length?round(list.slice().sort((a,b)=>a-b)[Math.ceil(n*list.length)-1],3):null
 for(const [key,d] of Object.entries(data)){
  const n=d.intervals.length
  summary[key]={...d.meta,frames:n,avgFPS:round(1000*n/d.intervals.reduce((a,b)=>a+b,0),1),p50ms:pct(d.intervals,.5),p95ms:pct(d.intervals,.95),msOver33:d.intervals.filter(x=>x>33.4).length,cpuMedian:pct(d.cpu,.5),gpuMedian:pct(d.gpu,.5),gpuSamples:d.gpu.length}
 }
 save('test/performance.json',JSON.stringify({environment,summary,data},null,2))
 console.table(Object.entries(summary).map(([key,v])=>({key,tri:v.triangles,calls:v.calls,average:v.avgFPS,p95ms:v.p95ms,cpu:v.cpuMedian,gpu:v.gpuMedian})))
}).catch(e=>{console.error(e.message.slice(0,600));process.exitCode=1})
