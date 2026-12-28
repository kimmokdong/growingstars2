import {build} from 'vite'
import {chromium} from 'playwright'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'evidence/slow-tuned')
await mkdir(out,{recursive:true})
const args=process.argv.slice(2)
const key=args.find(x=>/^[a-z0-9-]+$/.test(x)&&!x.startsWith('-'))??'latest'
const source='virtual:town-module'
const pack=await build({root,configFile:false,envFile:false,logLevel:'error',
  plugins:[{name:'probe',resolveId(id){if(id===source)return '\0'+source},
    load(id){if(id==='\0'+source)return 'import {createTown,landmarks} from "/src/town/index.ts";window.townDelivery=createTown;window.landmarks=landmarks;'},
    transform(code,id){if(id.replaceAll('\\','/').includes('/src/town/'))return code.replaceAll('import.meta.env.DEV','true')}
  }],
  build:{write:false,emptyOutDir:false,copyPublicDir:false,outDir:out,target:'es2022',rollupOptions:{
    input:source,output:{format:'iife',inlineDynamicImports:true}}}})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const p=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,180))})
 p.on('pageerror',e=>errors.push(e.message.slice(0,180)))
 const code=pack.output.find(p=>p.isEntry).code
 // 이 시험 탭에서만 가상 호스트의 파일 요청을 처리한다. 사용자 서버나 포트는 열지 않는다.
 const base='http://127.0.0.1:59343'
 await p.route('**/*',async r=>{
    const url=new URL(r.request().url())
    assert.equal(url.origin,base)
    if(url.pathname==='/')return r.fulfill({contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><script src="/town.js"></script>'})
    if(url.pathname==='/town.js')return r.fulfill({contentType:'application/javascript',body:code})
    assert.match(url.pathname,/^\/(?:map\/[a-z]+\.json|nature\/gs2-[a-z]+\.glb)$/)
    return r.fulfill({path:resolve(root,'public',url.pathname.slice(1))})
 })
 const cdp=await p.context().newCDPSession(p)
 if(!args.includes('--fast'))await cdp.send('Emulation.setCPUThrottlingRate',{rate:4})
 await p.goto(base)
 const details=await p.evaluate(async bg=>{
   await document.fonts.ready
   const tasks=[],changes=[]
   let start=performance.now()
   const observer=new PerformanceObserver(list=>{for(const e of list.getEntries())tasks.push({t:Math.round(e.startTime-start),ms:e.duration})})
   observer.observe({type:'longtask'})
   await new Promise(r=>setTimeout(r,100))
   tasks.length=0
   start=performance.now()
   const town=await window.townDelivery({foreground:()=>!bg,progress:(p,stage)=>changes.push({t:Math.round(performance.now()-start),p,stage})})
   const ms=Math.round(performance.now()-start)
   const {timings,preparation,plants,shadowTiles}=town.root.userData
   const summary={ms,tasks,changes,timings,preparation,plants,shadowTiles}
   await new Promise(r=>setTimeout(r,80))
   observer.disconnect()
   for(const t of tasks)t.stage=changes.filter(s=>s.t<=t.t+1).at(-1)?.stage
   window.town=town
   return summary
 },args.includes('--bg'))
 await cdp.send('Emulation.setCPUThrottlingRate',{rate:1})
 if(args.includes('--check')){
   const segments=JSON.parse(await readFile(resolve(root,'evidence/town/segments900.json'),'utf8'))
   details.walk=await p.evaluate(segments=>{
     const t=window.town
     let blocked=0,probes=0,origins=[]
     for(const [[x,z],[a,b]] of segments){
       const n=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)/.08))
       for(let i=0;i<=n;i++){
         const u=x+(a-x)*i/n,v=z+(b-z)*i/n
         if(!t.walkable(u,v,.22)){
           if(blocked<3)origins.push([u,v])
           blocked++
         }
         probes++
       }
     }
     return {segments:segments.length,probes,blocked,origins}
   },segments)
   assert.equal(details.walk.blocked,0)
   // 운동장부터 먼 관찰 지점까지 왕복했다가 돌아온다. 늦게 만든 메시와 계절 복원 모두 확인한다.
   details.views=await p.evaluate(()=>{
     const t=window.town,views=[],errors=[],checked=new Set()
     const trees=[]
     t.root.traverse(o=>{
       if(o.userData.flora){
         const arr=o.geometry.getAttribute('color')?.array
         if(arr)trees.push({arr,original:arr.slice()})
       }
     })
     let clock=0
     for(const p of [...window.landmarks,window.landmarks[0]]){
       const entry={id:p.id,meshes:0,triangles:0}
       for(let i=0;i<3;i++)t.tick(clock+=.11,p)
       t.root.traverseVisible(obj=>{
         if(!obj.isMesh)return
         const g=obj.geometry,position=g.attributes.position
         entry.meshes++
         entry.triangles+=(g.index?.count??position.count)*(obj.isInstancedMesh?obj.count:1)/3
         if(checked.has(g))return
         checked.add(g)
         const bad=g.index?.array.some(i=>i>=position.count)||position.array.some(x=>!Number.isFinite(x))||
           g.boundingSphere&&!Number.isFinite(g.boundingSphere.radius)
         if(bad)errors.push({point:p.id,name:obj.name})
       })
       views.push(entry)
     }
     t.setSeason('summer')
     const changed=trees.filter(({arr,original})=>arr.some((x,i)=>x!==original[i])).length
     for(const season of ['autumn','winter','spring'])t.setSeason(season)
     const mismatch=trees.filter(({arr,original})=>arr.some((x,i)=>x!==original[i])).length
     return {views,checked:checked.size,errors,plants:trees.length,changed,mismatch}
   })
   assert.deepEqual(details.views.errors,[])
   assert.ok(details.views.views.every(v=>v.meshes>2&&v.triangles>0))
   assert.ok(details.views.changed>0)
   assert.equal(details.views.mismatch,0)
 }
 await p.evaluate(()=>window.town.dispose())
 await writeFile(resolve(out,'load-'+key+'.json'),JSON.stringify({...details,errors},null,2))
 assert.deepEqual(errors,[])
 assert.ok(details.changes.every((v,i,all)=>!i||all[i-1].p<=v.p))
 assert.equal(details.changes.at(-1).p,1)
 console.log(details.ms,'ms',details.preparation.yields,'회 양보',Object.values(details.plants).reduce((a,b)=>a+b),'개 식생',details.shadowTiles,'개 타일',details.walk)
 console.log('50ms 이상',details.tasks.slice(0,20))
 console.log('단계별 CPU 및 최대 구간',Object.entries(details.preparation.stages).map(([k,v])=>k+' '+Math.round(v.cpuMs)+'/'+Math.round(v.maxMs)).join(', '))
}finally{await browser.close()}
