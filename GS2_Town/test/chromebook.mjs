// GS2_STARS_FILE을 새 임시 파일로 지정한 뒤 node test/one.mjs chromebook 4
// 실제 저장 학급용 빌드를 격리해 측정한다. CPU 감속은 하드웨어의 GPU·메모리 한계를 재현하지 않는다.
import {chromium} from 'playwright'
import {defaultLook} from '../src/avatar/options.ts'
import {lakeSpots} from '../src/town/lakePlan.ts'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {randomUUID} from 'node:crypto'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import os from 'node:os'
import {execFile} from 'node:child_process'
import {promisify} from 'node:util'
const base=process.env.GS2_URL
assert.ok(base&&new URL(base).hostname==='127.0.0.1'&&process.env.GS2_STARS_FILE)
const build=JSON.parse(await readFile('dist/release.json','utf8')).hash
const out=process.env.GS2_EVIDENCE||'evidence/chromebook-'+build
await mkdir(out,{recursive:true})
const rate=Number(process.argv[2]||4),solo=process.argv.includes('--solo')
assert.ok([1,2,4,6].includes(rate))
const width=process.argv.includes('--small')?1024:1366,height=width===1024?576:768
const background=process.argv.includes('--background')
const trace=process.argv.includes('--trace')
const run=(solo?'solo-':'class-')+rate+'x-'+width+(background?'-background':'')+(trace?'-trace':'')
const report={build,run,rate,width,height,host:os.cpus()[0].model.trim(),ramGiB:Math.round(os.totalmem()/2**30),scenes:[],errors:[]}
const save=()=>writeFile(out+'/'+run+'.json',JSON.stringify(report,null,2)+'\n')
const state=async(who='s01')=>fetch(base+'/api/state?room=stars&as=student&who='+who).then(r=>r.json())
const first=await state()
assert.ok(first.persistent&&first.count===0&&first.me.journal.xp===0)
const students=Array.from({length:solo?0:23},(_,k)=>'s'+String(k+2).padStart(2,'0'))
const stop=new AbortController()
const all=fn=>Promise.all(students.map(fn))
const query=who=>'?room=stars&as=student&who='+who+'&pane=perf-'+who
async function send(who,kind,data){
 const r=await fetch(base+'/api/'+kind+query(who)+'&receipt=1',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,epoch:first.epoch})})
 if(!r.ok)throw Error(who+' '+kind+' '+await r.text())
 if(r.status!==204){
  const result=await r.json()
  assert.ok(!result.offline&&!result.occupied)
 }
}
const act=(type,data={})=>all((who,i)=>send(who,'event',{type,data:typeof data==='function'?data(i):data,id:randomUUID()}))
const warp={}
async function connect(){
 await all(async who=>{
  const feed=await fetch(base+'/api/stream'+query(who)+'&pictures=1',{signal:stop.signal})
  assert.ok(feed.ok)
  void feed.body.pipeTo(new WritableStream()).catch(e=>{if(!stop.signal.aborted)report.errors.push(e.message)})
 })
 await act('join',i=>({look:defaultLook(i+1)}))
 await act('sit',{value:true})
 await all(async who=>{warp[who]=(await state(who)).me.warp})
}
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
report.chrome=browser.version()
p.setDefaultTimeout(90000)
p.on('pageerror',e=>report.errors.push(e.message.slice(0,250)))
p.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,250))})
const cdp=await p.context().newCDPSession(p)
const browserCDP=await browser.newBrowserCDPSession()
const percentile=(rows,q)=>rows.slice().sort((a,b)=>a-b)[Math.max(0,Math.ceil(rows.length*q)-1)]
const n=v=>Math.round(v*100)/100
// 이 검수용 브라우저가 보고한 프로세스만 조회한다. 공유 메모리는 합산하지 않는다.
async function memory(){
 const mem=await cdp.send('Runtime.getHeapUsage')
 const row={heapMiB:n(mem.usedSize/2**20),arrayMiB:n((mem.backingStorageSize??0)/2**20)}
 if(process.platform!=='win32')return row
 const {processInfo}=await browserCDP.send('SystemInfo.getProcessInfo')
 const nodes=processInfo.filter(o=>['renderer','GPU','browser'].includes(o.type)&&Number.isSafeInteger(o.id)&&o.id>0)
 if(!nodes.length)return row
 const cmd='Get-Process -Id '+nodes.map(o=>o.id).join(',')+' -ErrorAction SilentlyContinue | Select-Object Id,WorkingSet64,PrivateMemorySize64 | ConvertTo-Json -Compress'
 const {stdout}=await promisify(execFile)('powershell.exe',['-NoProfile','-Command',cmd],{windowsHide:true})
 row.processes=[JSON.parse(stdout||'[]')].flat().map(v=>({type:nodes.find(o=>o.id===v.Id).type,residentMiB:n(v.WorkingSet64/2**20),privateMiB:n(v.PrivateMemorySize64/2**20)}))
 return row
}
const ready=zone=>p.waitForFunction(zone=>{const g=window.__gs2.game;return g.unlocked&&g.zone===zone},zone)
const count=num=>p.waitForFunction(num=>window.__gs2.game.stage.stats.actors===num,num)
const steer=async(x,z,north=false,rain=false)=>{
 await p.evaluate(({x,z,north,rain})=>{
  const g=window.__gs2.game,s=g.stage,t=s.town
  if(!s.can(x,z))throw Error('막힌 지점 '+x+' '+z)
  g.nav.set('none');s.outlook=undefined;s.arrive({x,z},0);s.northUp=north;s.refocus()
  if(t.sun)t.sun.prepare=(time,_,__,___,key,sky)=>Object.getPrototypeOf(t.sun).prepare.call(t.sun,time,Date.UTC(2026,4,2,4),rain?'소나기':'맑음','spring',key,sky)
 },{x,z,north,rain})
 await wait(1100)
}
async function sample(name,ms=6500,move=false,crowd=false){
 // 학생 탭의 프레임 간격과 실제로 그린 횟수를 별도로 센다.
 const begin=performance.now()
 const measured=p.evaluate(ms=>new Promise(resolve=>{
  const g=window.__gs2.game,s=g.stage,c=document.querySelector('#s-world')
  const intervals=[],samples=[],latency=[],start={x:g.hero.x,z:g.hero.z}
  let initial,last,t0=0,dist=0,key,frames=0
  function pressed(e){if(!e.repeat&&/^(KeyW|KeyS)$/.test(e.code))key={ms:e.timeStamp,x:g.hero.x,z:g.hero.z}}
  document.addEventListener('keydown',pressed,true)
  function record(t){
   if(!initial){initial=t;frames=s.renderer.info.render.frame}
   if(last)intervals.push(t-last)
   last=t
   if(key&&Math.hypot(g.hero.x-key.x,g.hero.z-key.z)>.005){
    latency.push(performance.now()-key.ms);key=null
   }
   dist=Math.max(dist,Math.hypot(g.hero.x-start.x,g.hero.z-start.z))
   if(t-t0>220){
    const q=s.stats
    samples.push({w:c.width,h:c.height,calls:q.calls,tri:q.triangles,actors:q.actors,near:1+[...s.peers.values()].filter(a=>Math.hypot(a.avatar.root.position.x-g.hero.x,a.avatar.root.position.z-g.hero.z)<12).length})
    t0=t
   }
   if(t-initial<ms){requestAnimationFrame(record);return}
   document.removeEventListener('keydown',pressed,true)
   // 프레임 계측을 마친 뒤 현재 카메라에 실제 장착된 세부 표면만 센다.
   const detail={building:0,plantShade:0,shadowPages:0,vertexBytes:0,maskBytes:0}
   if(s.active==='town')for(const item of s.town.root.children){
    if(item.name.startsWith('building/'))detail.building++
    else if(item.name.startsWith('plantShade/'))detail.plantShade++
    else if(item.name==='건물과 시설물 · 고정 그림자'){
     detail.shadowPages++
     detail.maskBytes+=item.material.uniforms.mask.value.image.data.byteLength
    }else continue
    const geo=item.geometry
    for(const attribute of Object.values(geo.attributes))detail.vertexBytes+=attribute.array.byteLength
    detail.vertexBytes+=geo.index?.array.byteLength??0
   }
   resolve({intervals,samples,latency,dist,detail,visible:document.visibilityState,webglLost:s.renderer.getContext().isContextLost(),renderDelta:s.renderer.info.render.frame-frames})
  }
  requestAnimationFrame(record)
 }),ms)
 async function animate(){
  if(!move)return
  await wait(150)
  for(let i=0;i<Math.floor((ms-300)/860);i++){
   const code=i%2?'s':'w'
   await p.keyboard.down(code);await wait(600);await p.keyboard.up(code);await wait(180)
  }
 }
 async function peers(){
  if(!crowd||solo)return
  let tick=0
  do{
   const t=tick++*.089
   await all((who,i)=>{
    const a=i*2*Math.PI/23+t
    return send(who,'position',{zone:'yard',warp:warp[who],x:30.5+Math.cos(a)*3.59,z:3.5+Math.sin(a)*3.59,yaw:-a,move:true})
   })
   await wait(Math.max(1,begin+tick*100-performance.now()))
  }while(performance.now()-begin<ms)
  report.packets=tick*students.length
 }
 const [raw]=await Promise.all([measured,animate(),peers()])
 assert.equal(raw.visible,'visible');assert.equal(raw.webglLost,false)
 const d=raw.intervals,stats=raw.samples,mem=await cdp.send('Runtime.getHeapUsage')
 const fps=1000*d.length/d.reduce((x,y)=>x+y,0),p95=percentile(d,.95)
 const range=key=>[Math.min(...stats.map(s=>s[key])),Math.max(...stats.map(s=>s[key]))]
 const row={name,rate:name.endsWith('-stress')?6:rate,fps:n(fps),p95:n(p95),p99:n(percentile(d,.99)),worst:n(Math.max(...d)),over100:d.filter(v=>v>100).length,
  frames:d.length,passes:raw.renderDelta,actors:range('actors'),near:range('near'),calls:range('calls'),triangles:range('tri'),
  resolution:[...new Set(stats.map(s=>s.w+'x'+s.h))],heapMiB:n(mem.usedSize/2**20),arrayMiB:n((mem.backingStorageSize??0)/2**20),
  moved:n(raw.dist),keyMs:raw.latency.map(n),detail:raw.detail,pass:fps>=30&&p95<=34}
 report.scenes.push(row)
 console.log(name,row.fps,row.p95,row.worst,row.near,row.resolution,row.heapMiB+'MiB',row.moved)
 await save()
}
try{
 await connect()
 await cdp.send('Emulation.setCPUThrottlingRate',{rate})
 await cdp.send('Emulation.setHardwareConcurrencyOverride',{hardwareConcurrency:4})
 if(trace)await p.route(/\/assets\/environment-[^/]+\.js$/,async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace(/export\{(\w+) as plantTown\}/,
   'export function plantTown(...args){const start=performance.now();const result=$1(...args);window.plantMs=performance.now()-start;return result}')
  await route.fulfill({response,body})
 })
 // 기존 검수 탭과 동일하게 위치 전환에만 내부 객체를 사용한다. 플레이 파일을 수정하지 않는다.
 await p.route(/\/assets\/student-[^/]+\.js$/,async route=>{
  const response=await route.fetch()
  const body=(await response.text()).replace('"__gs2",{value:{read:', '"__gs2",{value:{game:this,read:')
  await route.fulfill({response,body})
 })
 const t0=performance.now()
 await p.goto(base+'/student?room=stars&qa=1&who=s01',{waitUntil:'domcontentloaded'})
 await p.locator('[data-pick=continue]').waitFor()
 report.titleMs=n(performance.now()-t0)
 const join=performance.now()
 await p.locator('[data-pick=continue]').click()
 await ready('class')
 await count(students.length+1)
 report.joinMs=n(performance.now()-join)
 report.hardware=await p.evaluate(()=>{
  const gl=document.querySelector('#s-world').getContext('webgl2'),e=gl.getExtension('WEBGL_debug_renderer_info')
  return {cores:navigator.hardwareConcurrency,gpu:e?gl.getParameter(e.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER),ratio:devicePixelRatio}
 })
 console.log(run,report.hardware,report.titleMs,report.joinMs)
 await p.evaluate(()=>{
  const now=performance.now(),stage=window.__gs2.game.stage
  let last=now,progress=stage.townProgress
  window.readyTime=null
  window.loadingFrames=[]
  function check(){
   const t=performance.now()
   window.loadingFrames.push({ms:t-last,at:t-now,from:progress,to:stage.townProgress})
   last=t;progress=stage.townProgress
   if(stage.town)window.readyTime=t-now
   else requestAnimationFrame(check)
  }
  requestAnimationFrame(check)
 })
 await sample('class-loading',6400)
 if(background){
  await p.waitForFunction(()=>window.readyTime!==null,undefined,{timeout:210000})
  await sample('class-warm',5000)
 }
 await p.evaluate(()=>window.__gs2.game.portalTo('hall'))
 await ready('hall')
 const door=performance.now()
 await p.evaluate(()=>window.__gs2.game.portalTo('yard'))
 await ready('yard')
 await p.waitForFunction(()=>window.readyTime!==null)
 report.toYardMs=n(performance.now()-door)
 report.townMs=n(await p.evaluate(()=>window.readyTime))
 report.preparation=await p.evaluate(()=>window.__gs2.game.stage.town.root.userData.preparation)
 if(trace){
  const planting=report.preparation.stages['마을 정원과 단지 산책로']
  if(planting){
   report.plantCpuMs=n(planting.cpuMs)
   report.plantMaxMs=n(planting.maxMs)
   console.log('조경 분할 · 시간 합계와 최장 구간',report.plantCpuMs,report.plantMaxMs)
  }else{
   report.plantMs=await p.evaluate(()=>window.plantMs)
   assert.ok(report.plantMs>0)
   console.log('도시 조경 동기 배치',report.plantMs)
  }
 }
 const frames=await p.evaluate(()=>window.loadingFrames)
 report.loading={frames:frames.length,over100:frames.filter(v=>v.ms>100).length,p95:n(percentile(frames.map(v=>v.ms),.95)),slowest:frames.sort((a,b)=>b.ms-a.ms).slice(0,8)}
 console.log('지도 준비 중 가장 긴 프레임',report.loading.slowest[0])
 console.log('정원 포함 전체 지도 준비',report.townMs,'운동장 진입',report.toYardMs)
 await steer(30.5,3.5,true)
 await sample('yard',6000,true)
 await act('zone',{zone:'hall'});await act('zone',{zone:'yard'})
 await count(students.length+1)
 await wait(1000)
 await sample('yard-run',8200,true,true)
 if(trace){
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:6})
  await steer(30.5,3.5,true)
  await sample('yard-run-stress',9000,true,true)
  await cdp.send('Emulation.setCPUThrottlingRate',{rate})
 }
 await act('home')
 await count(1)
 await steer(42.1,-104.9,true)
 await ready('town')
 await sample('shops',7200,true)
 await steer(45,6,true,true)
 await sample('gate-storm',6200,true)
 await steer(389,-1114,true)
 await sample('lake',6400,true)
 const rose=lakeSpots.find(q=>q.id==='LakeRose')
 await steer(rose.x,rose.z)
 await ready('town')
 await p.locator('#s-interact').filter({hasText:'장미정원 관찰'}).waitFor()
 await p.keyboard.press('e')
 await p.waitForFunction(()=>!!window.__gs2.game.stage.outlook)
 await sample('rose-panorama',5100)
 const cardStart=performance.now()
 await p.keyboard.press('e')
 await p.locator('.lk-pin').first().waitFor()
 report.cardMs=n(performance.now()-cardStart)
 await p.locator('.lk-pin').nth(1).click()
 await p.locator('[data-pick^="lake-save:"]').click()
 await p.locator('.lk-saved').waitFor()
 await p.keyboard.press('Escape')
 await ready('town')
 await p.keyboard.press('Home')
 await ready('class')
 await count(students.length+1)
 await act('sit',{value:true})
 await wait(1100)
 await sample('class-ready',7000)
 if(trace){
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:6})
  await wait(1000)
  await sample('class-ready-stress',6500)
  await cdp.send('Emulation.setCPUThrottlingRate',{rate})
 }
 report.beforeGC=await memory()
 await cdp.send('HeapProfiler.collectGarbage')
 await wait(360)
 report.afterGC=await memory()
 console.log('정리 후',report.afterGC)
 assert.equal(JSON.parse(await readFile('dist/release.json','utf8')).hash,build)
 assert.deepEqual(report.errors,[])
 report.complete=true
} catch(e){
 console.error(e.message,report.errors)
 report.issue=e.message
 throw e
} finally{
 stop.abort()
 await save()
 await browser.close()
}
