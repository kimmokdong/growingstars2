// 격리된 학급의 실제 학생판을 사용한다. 시작 위치만 정하고 이동은 방향키 입력으로 검증한다.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {screenDir,hold,read} from './driver.mjs'
const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838),out='evidence/map-pilot/'
assert.equal((await fetch(base+'/api/health').then(r=>r.json())).dev,true)
const browser=await chromium.launch({channel:'chrome',headless:true})
const viewport={width:1366,height:768}
const mode=process.argv[2]||'film'
const full=mode==='district'
const errors=[]
const save=(name,r)=>writeFile(out+name+'.json',JSON.stringify(r,null,2))
async function open(variant,film=false){
 const p=await browser.newPage({viewport})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))})
 if(variant==='8'){
  await p.goto(base+'/pilot8')
  await p.evaluate(()=>localStorage.setItem('gs2.pilot8.game',JSON.stringify(review.snapshot())))
 }
 await p.goto(base+'/student?room='+(variant==='8'?'test':'test2')+'&qa=1&pilot='+variant+(full?'':'&style=B'))
 await p.locator('[data-pick="continue"]:visible').first().click({timeout:15000})
 await p.waitForFunction(()=>window.pilot8,undefined,{timeout:40000})
 await p.waitForTimeout(750)
 return p
}
const jump=async(p,x,z)=>{
 assert.ok(await p.evaluate(p=>pilot8.jump(p),{x,z}),'시작 위치 '+[x,z])
 await p.waitForTimeout(450)
}
async function walk(p,x,z){
 const start=Date.now(),a=(await read(p)).hero,dx=x-a.x,dz=z-a.z,len=Math.hypot(dx,dz)
 let release=async()=>{},last=''
 try{
  while(Date.now()-start<8500){
   const s=await read(p),b=s.hero,d=Math.hypot(x-b.x,z-b.z)
   if(d<.21)return [b.x,b.z]
   const at=Math.min(1,((b.x-a.x)*dx+(b.z-a.z)*dz+len*.67)/(len*len))
   const keys=screenDir(a.x+at*dx-b.x,a.z+at*dz-b.z,s.northUp)
   if(d<.55)keys.push('Shift')
   if(last!==keys.join()){await release();last=keys.join();release=await hold(p,keys)}
   await p.waitForTimeout(22)
  }
  throw Error(JSON.stringify({x,z,stuck:(await read(p)).hero}))
 }finally{await release()}
}
const shot=(p,name)=>p.screenshot({path:out+name+'.png'})
async function film(check=false){
 const p=await open('8',true)
 const name=full?'full-walk':check?'corners':'walk'
 if(check)await jump(p,161,-89)
 else await jump(p,106.2,-61)
 await p.evaluate(()=>{
  const {town}=pilot8
  window.auditFrames=[]
  window.roofTrace=[]
  let start=performance.now()
  const sample=()=>{
   const {x,z}=__gs2.read().hero
    const lids=town.root.children.filter(c=>c.name.startsWith('옥상 · '))
    const ms=Math.round(performance.now()-start)
    auditFrames.push([ms,x,z,town.walkable(x,z,.219),...lids.map(c=>Number(c.name.slice(5)))])
    const lid=lids.find(c=>c.name==='옥상 · 642080899')
    if(town.silhouette){
      if(lids.length)throw Error('건물 높이 전환 발생')
      if(town.silhouette.active)auditFrames.at(-1).push('실루엣')
    }
    const top=lid?+(lid.position.y+.34).toFixed(2):null
    if(!roofTrace.length||roofTrace.at(-1)[1]!==top)roofTrace.push([ms,top])
   requestAnimationFrame(sample)
  }
  pilot8.strip.hidden=true
  sample()
 })
 const session=await p.context().newCDPSession(p)
 const captures=[]
 session.on('Page.screencastFrame',({data,metadata,sessionId})=>{
  session.send('Page.screencastFrameAck',{sessionId}).catch(()=>{})
  if(!captures.length||metadata.timestamp-captures.at(-1).at>.023)
   captures.push({at:metadata.timestamp,bytes:Buffer.from(data,'base64')})
 })
 await session.send('Page.startScreencast',{format:'jpeg',quality:92,everyNthFrame:1})
 const t=Date.now()
 await p.waitForTimeout(800)
 if(!check)await shot(p,full?'full-apt-front':'apt-front')
 const route=[[100,-61],[99,-70],[99,-79.85],[108,-79.85],[99,-79.85],[99,-69],[99,-61],[106.2,-61]]
 if(check){
  for(const [key,a,b,ids] of [
   ['bent',[161,-89],[161,-79],[642080898]],
   ['double',[454,-41],[454,-31],[1060207686,1506955959]],
   ['stacked',[460,-11],[470,-11],[1060207686,1060207687]]
  ]){
   await jump(p,...a)
   await walk(p,(a[0]+b[0])/2,(a[1]+b[1])/2)
   await p.waitForTimeout(570)
   await shot(p,key)
   const seen=await p.evaluate(()=>auditFrames.at(-1).slice(4))
   console.log(key,seen)
   assert.ok(ids.every(id=>seen.includes(id)))
   await walk(p,...b);await walk(p,...a)
  }
 }else for(const [i,q] of route.entries()){
  console.log('보행',i,...await walk(p,...q))
  if(i===3){
   await p.waitForTimeout(800);await shot(p,full?'full-apt-back':'apt-back');await p.waitForTimeout(350)
  }
 }
 await p.waitForTimeout(870)
 const ms=Date.now()-t
 const frames=await p.evaluate(()=>auditFrames)
 const heights=await p.evaluate(()=>roofTrace)
 const shifts=frames.filter((f,i)=>!i||f.slice(4).join()!==frames[i-1].slice(4).join())
 const blocked=frames.filter(f=>!f[3])
 await session.send('Page.stopScreencast')
 await p.close()
 const path=out+name+'-video/'
 await mkdir(path,{recursive:true})
 let list=''
 for(const [i,c] of captures.entries()){
  await writeFile(path+i+'.jpg',c.bytes)
  list+='file '+i+'.jpg\noption framerate 1000\nduration '+((captures[i+1]?.at??c.at+.04)-c.at).toFixed(5)+'\n'
 }
 await writeFile(path+'times.txt',list)
 const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error','-y','-f','concat','-safe','0','-i',path+'times.txt',
  '-vf','fps=30','-an','-c:v','libx264','-preset','fast','-crf','17','-pix_fmt','yuv420p','-movflags','+faststart',out+name+'.mp4'],{encoding:'utf8'})
 console.log('영상',ms,frames.length,shifts,blocked.length,errors,r.stderr)
 await save(name,{ms,frames,shifts,blocked,heights,errors})
 assert.equal(r.status,0);assert.equal(blocked.length,0);assert.ok(shifts.length>=3)
}
async function shots(){
 for(const variant of ['original','nohole','closed','8']){
  const p=await open(variant)
  await p.evaluate(()=>pilot8.strip.hidden=true)
  for(const [key,x,z] of [['store',92.85,-73.5],['corner',96,-59.94],['behind',107,-76.5]]){
   await jump(p,x,z)
   await shot(p,key+'-'+variant)
  }
  if(variant==='8'||variant==='original'){
   for(const [i,z] of [-61.8,-69.4,-77.1,-85.5].entries()){
    await jump(p,92.65,z);await shot(p,'shop-'+variant+'-'+i)
   }
   await p.goto(base+'/town/preview.html?room=test&pilot='+variant)
   await p.waitForFunction(()=>window.frame,undefined,{timeout:30000})
   for(const [name,span,aim] of [['street',26,{x:87,z:-74,streetCheck:true}],['towers',57,{x:117,z:-85}]]){
    await p.evaluate(({span,aim})=>view.show({x:95,z:-80},span,48,45,true,2,aim),{span,aim})
    await shot(p,name+'-'+variant)
   }
   if(variant==='8')for(const style of ['A','B','C']){
    await p.goto(base+'/town/preview.html?room=test&pilot=8&style='+style)
    await p.waitForFunction(()=>window.frame,undefined,{timeout:30000})
    await p.evaluate(()=>view.show({x:95,z:-80},65,48,45,true,2,{x:118,z:-86}))
    await shot(p,'style-'+style)
   }
  }
  await p.close()
 }
}
async function perf(){
 const result={browser:browser.version(),viewport,errors,runs:[]}
 for(const variant of ['original','8','8','original']){
  const p=await open(variant)
  const r=await p.evaluate(async()=>{
   const gl=document.querySelector('canvas').getContext('webgl2')
   const info=gl?.getExtension('WEBGL_debug_renderer_info')
   const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):'미확인'
   const frame=()=>new Promise(requestAnimationFrame)
   const traces=[]
   // 프레임마다 동일한 좌표를 방문한다. 실제 키보드 이동 검사는 별도 영상으로 수행한다.
   for(const [a,b] of [[[93,-62],[93,-85]],[[95,-62],[95,-85]],[[98,-81],[119,-81]]]){
    const samples=[],calls=[],triangles=[]
    let last
    for(let j=-32;j<=240;j++){
     const t=Math.max(0,j)/240
     const pt={x:a[0]+(b[0]-a[0])*t,z:a[1]+(b[1]-a[1])*t}
     if(!pilot8.jump(pt))throw Error('공통 보행선 장애물 '+JSON.stringify(pt))
     const now=await frame()
     if(j>0){
      samples.push(+(now-last).toFixed(2))
      const s=__gs2.read().stats
      calls.push(s.calls);triangles.push(s.triangles)
     }
     last=now
    }
    traces.push({a,b,samples,calls,triangles})
   }
   return {gpu,traces}
  })
  result.runs.push({variant,...r})
  await p.close()
  await save('frames',result)
 }
 const mean=a=>a.reduce((s,n)=>s+n,0)/a.length
 const summarize=a=>{
  const times=a.flatMap(q=>q.samples).sort((a,b)=>a-b)
  const q=p=>times[Math.ceil(p*times.length)-1]
  return {frames:times.length,fps:1000/mean(times),median:q(.5),p95:q(.95),p99:q(.99),over33:times.filter(t=>t>33.34).length,slow1:1000/mean(times.slice(-Math.ceil(times.length*.01))),calls:mean(a.flatMap(q=>q.calls)),triangles:mean(a.flatMap(q=>q.triangles))}
 }
 const group=k=>result.runs.filter(r=>r.variant===k).flatMap(r=>r.traces)
 const summary={gpu:result.runs[0].gpu,browser:result.browser,viewport,original:summarize(group('original')),pilot:summarize(group('8')),errors}
 console.log(summary);await save('performance',summary)
}
try{
 if(mode==='film'||full)await film()
 if(mode==='corners')await film(true)
 if(mode==='shots')await shots()
 if(mode==='perf')await perf()
 assert.deepEqual(errors,[])
}finally{await browser.close()}
