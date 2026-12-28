import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createHash,randomUUID} from 'node:crypto'
import {mkdir,readFile,writeFile,readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve,dirname} from 'node:path'
import {setTimeout as wait} from 'node:timers/promises'
import {btn,read,waitState,walk} from './driver.mjs'
import {defaultLook} from '../src/avatar/options.ts'

// 비교 측정은 별도 디렉터리에 담아 최적화 이전 격리본과 원시값을 보존한다.
const root=fileURLToPath(new URL('../',import.meta.url))
const warm=process.argv.includes('--warm')
const tuned=warm||process.argv.includes('--tuned')
const output=resolve(root,warm?'evidence/slow-tuned/warm':tuned?'evidence/slow-tuned':'evidence/slow-device')
const snapshot=resolve(output,'snapshot')
const save=(name,value)=>writeFile(resolve(output,name+'.json'),JSON.stringify(value,null,2)+'\n')
const argv=process.argv.slice(2)
const viewport={width:1366,height:768}
const cases=[
  {id:'solo',users:1,rate:1,dpr:1,name:'1명 기본'},
  {id:'full',users:24,rate:4,dpr:1,name:'24명 CPU 4배 감속'},
  {id:'scaled',users:24,rate:4,dpr:.75,name:'24명 CPU 4배 감속 · DPR 0.75'}
]
// 첫 야외 전환 시 다른 학생 아바타의 생성 비용을 구분할 때만 쓴다.
if(argv.includes('control'))cases.push({id:'control',users:1,rate:4,dpr:1,name:'1명 CPU 4배 감속 · 추가 대조'})
const n=(x,dec=2)=>Number(x.toFixed(dec))
const quant=(data,q)=>data.slice().sort((a,b)=>a-b)[Math.max(0,Math.ceil(data.length*q)-1)]??0
const avg=values=>values.reduce((a,b)=>a+b,0)/Math.max(1,values.length)
const bounds=samples=>[Math.min(...samples),Math.max(...samples)]
const withTimeout=async(fn,msg,time=16000)=>{
  const end=performance.now()+time
  while(performance.now()<end){const ok=await fn();if(ok)return ok;await wait(80)}
  throw Error(msg)
}
async function prepare(){
  const {build}=await import('vite')
  const config=(await import('../vite.config.ts')).default
  const dist=resolve(snapshot,'dist')
  const built=await build({...config,root,logLevel:'error',configFile:false,envFile:false,
    build:{...config.build,write:false,emptyOutDir:false,outDir:dist,copyPublicDir:false}})
  const files=[]
  async function write(path,data){
    const dst=resolve(snapshot,path)
    await mkdir(dirname(dst),{recursive:true})
    await writeFile(dst,data)
    files.push({path,bytes:Buffer.byteLength(data),sha256:createHash('sha256').update(data).digest('hex')})
  }
  for(const item of built.output)await write('dist/'+item.fileName,item.type==='chunk'?item.code:item.source)
  for(const key of ['mark.svg','map/town.json','map/links.json','map/outer.json',
    ...(await readdir(resolve(root,'public/nature'))).filter(k=>k.endsWith('.glb')).map(k=>'nature/'+k)]){
    await write('dist/'+key,await readFile(resolve(root,'public',key)))
  }
  for(const file of ['main.mjs','session.mjs','frames.mjs']){
    await write('server/'+file,await readFile(resolve(root,'server',file)))
  }
  // 실제 라우터, 번들과 데이터 파일의 해시를 묶어 세 실행이 같은 버전을 썼는지 검증한다.
  files.sort((a,b)=>a.path.localeCompare(b.path))
  const id=createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,16)
  await save('snapshot',{id,files})
  console.log('격리 버전',id,files.length,'개 파일')
}
async function isolated(){
  const streams=new AbortController()
  const server=spawn(process.execPath,['server/main.mjs'],{cwd:snapshot,env:{...process.env,GS2_PORT:'0',GS2_LOAD:'1'},
      windowsHide:true,stdio:['ignore','pipe','inherit']})
  const finish=async()=>{
    streams.abort()
    if(server.exitCode!==null)return
    const ended=once(server,'close')
    server.kill()
    await ended
  }
  let lines=''
  server.stdout.on('data',d=>lines+=d)
  try{
    const base=await withTimeout(()=>lines.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0],'격리 서버 기동 실패')
    const health=await fetch(base+'/api/health').then(r=>r.json())
    assert.ok(health.app==='gs2-town'&&!health.dev&&base==='http://127.0.0.1:'+health.port)
    assert.ok(!lines.includes('실행 중인 학급 연결'))
    const state=async()=>fetch(base+'/api/state?as=teacher&room=class24').then(r=>r.json())
    const initial=await state()
    assert.equal(initial.count,0)
    const send=async(id,method,body)=>{
      const who='s'+String(id).padStart(2,'0')
      const query='?as=student&room=class24&who='+who+'&pane=bench-'+id
      if(method==='event'&&body.type==='join'){
        const feed=await fetch(base+'/api/stream'+query+'&pictures=1',{signal:streams.signal})
        assert.ok(feed.ok)
        // 실제 학생처럼 SSE를 계속 소비한다. 23명은 화면을 그리지 않는다.
        void feed.body.pipeTo(new WritableStream()).catch(e=>{if(!streams.signal.aborted)throw e})
      }
      const result=await fetch(base+'/api/'+method+query+'&receipt=1',{
        method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({epoch:initial.epoch,...body})})
      if(!result.ok)throw Error('가상 학생 '+id+' / '+method+' '+await result.text())
      if(result.status===204)await result.arrayBuffer()
      else{
        const receipt=await result.json()
        assert.ok(!receipt.offline&&!receipt.occupied,'가상 학생 연결을 확인하세요. '+id)
      }
    }
    return {base,finish,state,send}
  }catch(e){await finish();throw e}
}
function peers(server,count){
  const group=Array.from({length:count-1},(_,i)=>i+2)
  const all=fn=>Promise.all(group.map(fn))
  const command=(type,data)=>all(i=>server.send(i,'event',{type,id:randomUUID(),data:typeof data==='function'?data(i):data}))
  const positions=async(zone,center,t,moving)=>{
    if(!group.length)return
    return all(i=>{
      const j=i-2,inner=j<8,phase=inner?j/8:(j-8)/15
      const angle=phase*2*Math.PI+t*(inner?-1:.89),radius=inner?1.44:2.57
      return server.send(i,'position',{zone,x:center.x+Math.sin(angle)*radius,z:center.z+Math.cos(angle)*radius,
         yaw:angle+(inner?-Math.PI/2:Math.PI/2),move:moving})
    })
  }
  return {command,positions}
}
// 렌더러와 입력 처리기는 그대로 둔다. rAF 시각을 기록하고 장면 통계는 약 5Hz로 읽는다.
function instrument(){
  let current=null,lastStamp=0,lastInfo=0,key=null,active=false
  const normalize=v=>Math.round(v*100)/100
  const queued=[],changes=[]
  const startAt=performance.now()
  let next=0,complete=0
  if(PerformanceObserver.supportedEntryTypes.includes('longtask')){
    const observer=new PerformanceObserver(list=>{
      for(const e of list.getEntries())queued.push({t:normalize(e.startTime),ms:normalize(e.duration)})
    })
    observer.observe({type:'longtask',buffered:true})
  }
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
  function info(s,now){
    const c=document.getElementById('s-world')
    const at=s.hero
    current.samples.push({ms:normalize(now-current.start),zone:s.zone,x:normalize(at.x),z:normalize(at.z),
      actors:s.stats.actors,near:s.peers.filter(p=>dist(p,at)<=4.5).length,
      triangles:s.stats.triangles,calls:s.stats.calls,scale:s.stats.scale,w:c.width,h:c.height})
    lastInfo=now
  }
  function frame(t){
    requestAnimationFrame(frame)
    const now=performance.now()
    let state
    if(!complete&&now>=next){
      state=window.__gs2.read()
      if(state.townProgress===undefined)complete=-1
      else{
        if(changes.at(-1)?.progress!==state.townProgress){
          changes.push({ms:normalize(now-startAt),progress:state.townProgress,zone:state.zone})
        }
        if(state.townProgress===100)complete=now
      }
      next=now+190
    }
    if(!current)return
    if(document.hidden)current.background=true
    if(lastStamp&&t>lastStamp)current.intervals.push(normalize(t-lastStamp))
    if(!lastStamp)current.first=t
    lastStamp=t
    if(!key&&now-lastInfo<190)return
    state??=window.__gs2.read()
    if(now-lastInfo>=190)info(state,now)
    if(!key)return
    const moved=dist(key.p,state.hero)
    const kind=key.intent
    const changed=kind==='move'?moved>.025:kind==='enter'?state.unlocked&&state.zone===key.zone:
      kind==='menu'?!!document.querySelector('[data-pick="ride:bus2"]'):state.unlocked&&moved>100&&!state.to
    if(changed||now-key.event>30000){
      key.sample.firstStateMs=changed?normalize(performance.now()-key.event):null
      key.sample.distance=normalize(moved)
      key=null
    }
  }
  addEventListener('keydown',e=>{
    if(!current||!active||e.repeat||!e.isTrusted)return
    if(!['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyE','Enter'].includes(e.code))return
    const received=performance.now(),intent=e.code==='KeyE'?current.id==='shuttle'?'menu':'enter':e.code==='Enter'?'ride':'move'
    const state=window.__gs2.read()
    const sample={key:e.code,intent,ms:normalize(received-current.start),queueMs:normalize(received-e.timeStamp),
      firstStateMs:null,townProgress:state.townProgress}
    current.inputs.push(sample)
    key={p:state.hero,sample,intent,event:e.timeStamp,zone:state.zone==='class'?'hall':'yard'}
  },true)
  requestAnimationFrame(frame)
  window.measurement={
    preparation(){
      const tasks=queued.filter(v=>v.t>=startAt&&v.t<=(complete||performance.now()))
        .map(v=>({...v,t:normalize(v.t-startAt)}))
      return {
        changes,readyMs:complete>0?normalize(complete-startAt):null,zone:changes.at(-1)?.zone,
        maxTask:Math.max(0,...tasks.map(t=>t.ms)),tasks
      }
    },
    async begin(id){
      active=true
      current={id,start:performance.now(),first:0,intervals:[],samples:[],inputs:[],background:false}
      lastStamp=lastInfo=0;key=null
      await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)))
    },
    async end(){
      active=false
      await new Promise(res=>requestAnimationFrame(()=>requestAnimationFrame(res)))
      const data=current
      info(window.__gs2.read(),performance.now())
      data.end=lastStamp;current=null;key=null
      await new Promise(res=>setTimeout(res,0))
      data.longTasks=queued.filter(v=>v.t>=data.start&&v.t<=data.end).map(v=>({...v,t:normalize(v.t-data.start)}))
      if(data.background)throw Error('측정 창이 가려졌습니다.')
      return data
    }
  }
}
function stats(row){
  const raw=row.intervals
  assert.ok(raw.length&&row.samples.length)
  const sorted=raw.slice().sort((a,b)=>b-a)
  const tail=sorted.slice(0,Math.max(1,Math.ceil(.01*raw.length)))
  const compare=key=>row.samples.map(v=>v[key])
  const median=quant(raw,.5)
  const changed=row.samples.filter((v,i,all)=>!i||v.w!==all[i-1].w||v.h!==all[i-1].h)
  return {id:row.id,frames:raw.length,ms:n(row.end-row.first),averageFPS:n(raw.length*1000/(row.end-row.first)),
    medianFrameMs:median,medianFPS:n(1000/median),low1FPS:n(1000/avg(tail)),lowFrameCount:tail.length,
    p95Ms:quant(raw,.95),p99Ms:quant(raw,.99),maxMs:sorted[0],slowFrames:raw.filter(t=>t>33.5).length,
    over50:raw.filter(t=>t>50).length,over100:raw.filter(t=>t>100).length,over250:raw.filter(t=>t>250).length,
    longTasks:row.longTasks.length,maxTask:Math.max(0,...row.longTasks.map(t=>t.ms)),
    sizes:changed.map(s=>({ms:s.ms,px:s.w+'×'+s.h,ratio:s.scale})),actors:bounds(compare('actors')),near:bounds(compare('near')),
    calls:bounds(compare('calls')),triangles:bounds(compare('triangles')),medianCalls:quant(compare('calls'),.5),
    medianTriangles:quant(compare('triangles'),.5),inputs:row.inputs}
}

if(argv.includes('--source'))await prepare()
async function trial(browser,scenario,snapshotId){
 const {id,users,rate,dpr}=scenario
 const server=await isolated()
 const {command,positions}=peers(server,users)
 const context=await browser.newContext({viewport,deviceScaleFactor:dpr,serviceWorkers:'block'})
 const p=await context.newPage()
 const cdp=await context.newCDPSession(p)
 const report={id,version:snapshotId,scenario,viewport,metrics:[],errors:[],runs:[]}
 const shot=tag=>p.screenshot({path:resolve(output,id+'-'+tag+'.png'),timeout:16000,scale:'css'})
 const see=async(pred,ms=20000)=>waitState(p,pred,ms)
 const start=async key=>p.evaluate(key=>window.measurement.begin(key),key)
 const stop=async()=>{
   const raw=await p.evaluate(()=>window.measurement.end())
   const result=stats(raw)
   report.metrics.push(result);report.runs.push(raw)
   console.log(id,raw.id,'fps',result.averageFPS,'중앙값',result.medianFPS,'하위 1%',result.low1FPS,'최장',result.maxMs+'ms',result.actors,result.sizes.map(s=>s.px))
   return result
 }
 const follow=async()=>{
   await see(q=>q.unlocked&&q.path.length)
   await p.keyboard.down('Space')
   try{
      await wait(230)
      await see(q=>q.unlocked&&!q.path.length,50000)
   }finally{await p.keyboard.up('Space')}
   return read(p)
 }
 const locate=async()=>{
    await p.keyboard.press('m');await btn(p,'scenes');await btn(p,'go:P6')
    await see(s=>s.nav==='P6'&&s.unlocked&&s.path.length)
 }
 try{
   p.setDefaultTimeout(20000)
   p.on('pageerror',e=>report.errors.push(e.message.slice(0,400)))
   p.on('console',m=>{
     if(m.type()==='error'||m.text().includes('일부 실외 재질은'))report.errors.push(m.text().slice(0,280))
   })
   p.on('response',r=>{if(r.status()>=400)report.errors.push('상태 '+r.status()+' '+new URL(r.url()).pathname)})
   await context.route(/^https?:\/\/(?!127\.0\.0\.1:\d+\/)/,route=>{
     report.errors.push('외부 요청 차단');return route.abort()
   })
   // 논리 학생 23명은 등교·착석·구역·위치 API를 사용한다. 별도 학생 탭이나 교사·TV를 만들지 않는다.
   await command('join',i=>({look:defaultLook(i-1)}))
   await command('sit',{value:true})
   assert.equal((await server.state()).count,users-1)
   await cdp.send('Emulation.setCPUThrottlingRate',{rate})
   const startAt=performance.now()
   await p.goto(server.base+'/student?room=class24&qa=1&who=s01',{waitUntil:'domcontentloaded',timeout:60000})
   await p.waitForFunction(()=>window.__gs2!==undefined,undefined,{timeout:60000})
   await btn(p,'continue')
   await see(s=>s.playing&&s.unlocked&&s.stats.actors===users,35000)
   report.joinMs=n(performance.now()-startAt)
   await p.evaluate(instrument)
   const meta=await p.evaluate(()=>{
     const gl=document.querySelector('#s-world').getContext('webgl2')
     const ext=gl.getExtension('WEBGL_debug_renderer_info')
     return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),dpr:devicePixelRatio,width:innerWidth,height:innerHeight}
   })
   report.observed=meta
   assert.deepEqual([meta.width,meta.height,meta.dpr],[viewport.width,viewport.height,dpr])
   assert.equal((await server.state()).count,users)
   await wait(1500)
   await start('class')
   await wait(5400)
   const room=await stop()
   assert.deepEqual(room.actors,[users,users])
   assert.ok(room.sizes.every(s=>s.ratio<=dpr+.001))
   await shot('class')
   await locate()
   await start('school')
   assert.equal((await follow()).spot?.kind,'door')
   await p.keyboard.press('e')
   await see(s=>s.zone==='hall'&&s.unlocked&&s.path.length)
   assert.equal((await follow()).spot?.kind,'yard')
   await stop()
   await command('zone',{zone:'hall'});await command('zone',{zone:'yard'})
   await wait(740)
   await start('firstOutdoor')
   await p.keyboard.press('e')
   await see(s=>s.zone==='yard'&&s.unlocked&&s.stats.actors===users,65000)
   await positions('yard',{x:31,z:3.8},0,false)
   await wait(1400)
   await stop()
   if(tuned){
     report.preparation=await p.evaluate(()=>window.measurement.preparation())
     report.transfers=(await read(p)).transfers
     if(report.transfers)console.log('전환별 비용',report.transfers.map(({zone,total,population,draw,reused})=>
       [zone,n(total),n(population),n(draw),reused]))
     assert.ok(report.preparation.readyMs!==null,'사전 준비 미완료')
     console.log('등교 후 준비 시간',report.preparation.readyMs,'ms',report.preparation.zone,
       '준비 중 최장 작업',report.preparation.maxTask,'ms')
     await shot('yard')
   }
   await start('walk')
   const q=await follow()
   await stop()
   assert.equal(q.zone,'town');assert.equal(q.point,'bus0');assert.equal(q.to,'bus2')
   await command('zone',{zone:'town'})
   await wait(650)
   await start('shuttle')
   await p.keyboard.press('e')
   await p.locator('[data-pick="ride:bus2"]').waitFor()
   await p.keyboard.press('Enter')
   await see(s=>s.zone==='town'&&s.unlocked&&s.hero.x< -490&&s.hero.z< -490&&s.nav==='P6'&&!s.to)
   await wait(900)
   await stop()
   const center={x:-515.2,z:-534.7}
   await positions('town',center,0,false)
   await see(s=>s.peers.length===users-1&&s.peers.every(v=>Math.hypot(v.x-center.x,v.z-center.z)<3.4))
   await start('parkArrival')
   const arrival=await follow()
   assert.equal(arrival.trail?.id,'P6')
   // 마지막 단서에서 한빛공원으로 직접 걷는다. 보행 중 조향 키는 입력 반응 통계와 구분한다.
   await walk(p,{x:-517,z:-534.1},.39,14000)
   await walk(p,center,.39,7000)
   await stop()
   await see(s=>s.stats.actors===users&&s.peers.every(v=>Math.hypot(v.x-s.hero.x,v.z-s.hero.z)<4.1))
   await shot('park')
   await wait(420)
   // 10Hz 이동 동기화와 실제 키 이벤트를 병행한다. 입력을 가로막는 고정 지연은 두지 않는다.
   const batches=[]
   await start('crowd')
   const t0=performance.now()
   await Promise.all([
     (async()=>{
       for(let k=0;k<100;k++){
         await wait(Math.max(0,t0+k*100-performance.now()))
         const sent=performance.now()
         await positions('town',center,k/10,true)
         if(users>1)batches.push(n(performance.now()-sent))
       }
     })(),
     (async()=>{
       for(let j=0;j<16;j++){
         await wait(Math.max(0,t0+j*580+200-performance.now()))
         const key=j%2?'ArrowRight':'ArrowLeft'
         await p.keyboard.down(key)
         await wait(134)
         await p.keyboard.up(key)
       }
     })()
   ])
   const duration=performance.now()-t0
   const cycle=await stop()
   assert.deepEqual(cycle.actors,[users,users])
   const inputs=cycle.inputs.filter(k=>k.firstStateMs!==null).map(k=>k.firstStateMs)
   report.pressure={actors:users,updatesPerSecond:users>1?n(batches.length*1000/duration):0,
     posts:batches.length*(users-1),batchP95:quant(batches,.95),keys:cycle.inputs.length,responses:inputs.length,
     keyToPositionMedianMs:quant(inputs,.5),keyToPositionP95Ms:quant(inputs,.95),keyQueueP95Ms:quant(cycle.inputs.map(v=>v.queueMs),.95)}
   assert.ok(cycle.inputs.length>=14&&inputs.length>=10)
   assert.ok(cycle.near[0]===users-1,'주변 4.5m 안의 가상 학생 수 확인 필요')
   const end=await read(p)
   report.transfers=end.transfers
   if(warm)assert.ok(report.transfers?.some(row=>row.draw>0),'장면별 첫 화면 계측 누락')
   const movement=end.peers.map(v=>Math.hypot(v.x-center.x,v.z-center.z))
   assert.ok(movement.every(d=>d<3.5))
   assert.deepEqual(report.errors,[])
   report.ok=true
   console.log(id,'입력',report.pressure)
 }catch(error){
   report.ok=false;report.problem=String(error)
   console.error(report.errors.slice(0,3))
   await shot('issue').catch(()=>{})
   try{const s=await read(p);report.issue={zone:s.zone,hero:s.hero,path:s.path,point:s.point,goal:s.goal,to:s.to,from:s.from,prompt:s.prompt,stats:s.stats}}catch{}
   throw error
 }finally{
   await cdp.send('Emulation.setCPUThrottlingRate',{rate:1}).catch(()=>{})
   await context.close()
   await server.finish()
   await save(id,report)
 }
 const {runs,...summary}=report
 return summary
}
async function reportTable(report){
 const names={class:'교실',school:'교실→복도',firstOutdoor:'첫 운동장 열기',walk:'학교→정류장',shuttle:'셔틀',parkArrival:'공원 이동',crowd:'공원 방향키 이동'}
 const lines=[
  '# 학교와 동네에서 느린 기기 조건 비교',
  '한 번 만든 격리본 **'+report.version+'**을 Chrome '+report.browser+'에서 실행했다. 각 조건은 임시 서버와 새 브라우저 컨텍스트 한 개를 사용했다. 창은 1366×768 CSS 픽셀이다. 첫 야외 진입과 셔틀 탑승은 장면 전환 비용을 포함한다.',
  '기본 조건은 1명이다. 24명 조건은 실제 학생 창 한 개와 API로 등교한 가상 학생 23명이다. 4배 감속은 Chrome CDP가 학생 페이지의 CPU를 늦춘 실험이며 GPU, 서버, 램과 네트워크는 실제 크롬북과 다르다. DPR 0.75는 실험용 설정이다. 본편의 자동 해상도 조절을 켰다.',
  '중앙값과 하위 1%는 fps 단위다. 하위 1%는 가장 긴 프레임 간격 상위 1%를 올림한 개수만큼 뽑은 뒤 평균 간격으로 1초를 나눴다. 짧은 전환은 표본이 적어 최장 간격도 함께 보는 편이 좋다. 프레임은 보이는 탭의 requestAnimationFrame 간격이다.',
  '입력 반응은 브라우저의 키 이벤트 시각부터 이동한 캐릭터 위치가 처음 관측될 때까지다. 모니터의 발광 시간과 키보드 하드웨어 지연은 측정하지 않았다. 구역 이동은 문을 연 시점부터 새 구역의 조작이 풀릴 때까지 기록했다.'
 ]
 const prior=tuned?JSON.parse(await readFile(resolve(root,'evidence/slow-device/results.json'),'utf8')):null
 for(const profile of report.profiles){
  lines.push('## '+profile.scenario.name,'[구간 원시값]('+profile.id+'.json) · [교실]('+profile.id+'-class.png) · [공원]('+profile.id+'-park.png)')
  const before=prior?.profiles.find(row=>row.id===profile.id)
  if(warm)lines.push('[준비 단계를 분리한 1차 결과](../README.md) · [정적 화면의 RGB 표본](../image-samples.json) · [시야와 보행 검증](../load-geometry.json)')
  if(profile.transfers?.length){
    const timings=['| 구역 전환 | 전환 처리 ms | 인물 배치 ms | 첫 화면 그리기 ms | 누적 친구 재사용 |','|---|---:|---:|---:|---:|']
    for(const row of profile.transfers){
      timings.push('| '+[row.zone,n(row.total),n(row.population),n(row.draw),row.reused].join(' | ')+' |')
    }
    lines.push(timings.join('\n'),'인물 배치는 전환 처리에 포함한다. 첫 화면 그리기 시간은 첫 렌더 호출이 CPU에 반환될 때까지다.')
  }
  if(profile.preparation&&before){
    const p=profile.preparation
    const transition=(result,id,key)=>{
      const row=result.metrics.find(r=>r.id===id)
      return [row.inputs.find(e=>e.key===key)?.firstStateMs??'—',row.maxTask,row.maxMs]
    }
    const first=profile.metrics.find(r=>r.id==='firstOutdoor').inputs.find(e=>e.key==='KeyE')
    const zone=({class:'교실',hall:'복도',yard:'운동장'})[p.zone]??p.zone
    lines.push('### 첫 이동과 화면 전환 비교',
     '[변경 전 '+prior.version+']('+(warm?'../../':'../')+'slow-device/README.md)와 동일한 기기·감속·해상도·동선을 썼다. 전후 각 한 번의 관측이며 테스트 당시 통합 빌드 전체의 차이를 포함한다. 이번 측정에서는 서버의 연결 검사를 반영해 가상 학생도 모두 SSE 스트림을 수신했다. 모든 수치는 ms 단위다. [운동장 화면]('+profile.id+'-yard.png)도 함께 남겼다.',
     '학생 등교와 화면 인원 확인 직후부터 약 190ms마다 준비율을 읽었다. '+zone+'에서 '+p.readyMs+'ms 후 100%를 확인했다. 이 시간 동안 페이지 전체의 단일 작업 최댓값은 '+p.maxTask+'ms였다. 현관에서 E를 눌렀을 때 준비율은 '+first?.townProgress+'%였다.')
    const table=['| 조작 | 이전 조작 대기 | 이후 조작 대기 | 이전 최장 작업 | 이후 최장 작업 | 이전 최장 프레임 | 이후 최장 프레임 |',
      '|---|---:|---:|---:|---:|---:|---:|']
    for(const [id,key,label] of [['school','KeyE','교실 문 열기'],['firstOutdoor','KeyE','현관에서 운동장 열기'],['shuttle','Enter','셔틀 탑승']]){
      const a=transition(before,id,key),b=transition(profile,id,key)
      table.push('| '+[label,a[0],b[0],a[1],b[1],a[2],b[2]].join(' | ')+' |')
    }
    lines.push(table.join('\n'),'50ms 이상 단일 작업은 PerformanceObserver의 longtask로 관측했다. 구역 이동의 가장 긴 프레임 간격과 키 입력 후 조작이 풀릴 때까지의 시간은 서로 다른 값이다. 준비 중의 작업은 게임의 다른 계산도 포함한다.','### 장면별 렌더링')
  }
  const rows=['| 장면 | 프레임 수 | 평균 fps | 중앙값 | 하위 1% | 99백분위 ms | 최장 ms | 100ms 초과 | 관측 해상도 | 호출 중앙값 | 삼각형 중앙값 |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|']
  for(const m of profile.metrics)rows.push('| '+[names[m.id],m.frames,m.averageFPS,m.medianFPS,m.low1FPS,m.p99Ms,m.maxMs,m.over100,
     m.sizes.map(v=>v.px).join(' → '),m.medianCalls,m.medianTriangles].join(' | ')+' |')
  lines.push(rows.join('\n'))
  const m=profile.pressure
  lines.push('공원에서 방향키 '+m.keys+'회 중 '+m.responses+'회 이동을 관측했다. 입력 반응 중앙값은 '+m.keyToPositionMedianMs+'ms, 95백분위는 '+m.keyToPositionP95Ms+'ms다. 위치 메시지는 총 '+m.posts+'건이며 학생별 갱신 속도는 초당 '+m.updatesPerSecond+'회다.')
 }
 const script='node test/slow-device.mjs'+(warm?' --warm':tuned?' --tuned':'')
 lines.push('## 실행 범위','생성은 GS2_Town에서 `'+script+' --source --prepare`로 한 번 수행한다. 이어 `'+script+' '+report.profiles.map(v=>v.id).join(' ')+'`을 실행한다. 같은 격리본에 대해 필요한 경우에만 solo, full, scaled 중 하나를 인자로 추가해 개별 조건을 측정한다. 실행 중 다른 GPU 부하를 피한다. [전체 결과](results.json)와 [격리본 구성](snapshot.json)에 버전과 장면별 값을 기록했다.')
 await writeFile(resolve(output,'README.md'),lines.join('\n\n')+'\n')
}
async function main(){
 const source=JSON.parse(await readFile(resolve(output,'snapshot.json'),'utf8'))
 for(const item of source.files){
   const bytes=await readFile(resolve(snapshot,item.path))
   assert.equal(createHash('sha256').update(bytes).digest('hex'),item.sha256)
 }
 const browser=await chromium.launch({headless:true,channel:'chrome'})
 const report={version:source.id,browser:browser.version(),profiles:[]}
 try{
   const selected=argv.filter(k=>cases.some(v=>v.id===k))
   for(const scenario of cases){
     const rerun=!selected.length||selected.includes(scenario.id)
     let row
     if(rerun)row=await trial(browser,scenario,source.id)
     else{
       const old=await readFile(resolve(output,scenario.id+'.json'),'utf8').catch(()=>null)
       if(!old)continue
       const {runs,...prev}=JSON.parse(old)
       if(prev.version!==source.id||!prev.ok)continue
       row=prev
     }
     report.profiles.push(row)
   }
   report.ok=report.profiles.length>0&&report.profiles.every(r=>r.ok)&&
     (selected.length?selected.every(id=>report.profiles.some(r=>r.id===id)):report.profiles.length===cases.length)
   if(report.ok)await reportTable(report)
 }finally{
   await browser.close()
   await save('results',report)
 }
}
if(argv.includes('--report'))await reportTable(JSON.parse(await readFile(resolve(output,'results.json'),'utf8')))
else if(!argv.includes('--prepare'))await main()
