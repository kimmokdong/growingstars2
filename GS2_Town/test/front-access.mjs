// 본편에서 생성한 나무·표지판·화단까지 포함한다. 표지별 인게임 상호작용은 만들지 않는다.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {fronts,stops,grid} from './front-grid.mjs'
const url=process.env.GS2_URL||'http://127.0.0.1:5304'
assert.match(url,/^http:\/\/127\.0\.0\.1:\d+$/)
const health=await fetch(url+'/api/health').then(r=>r.json())
assert.ok(health.dev&&health.app==='gs2-town')
const folder=new URL('../evidence/renewal/final/',import.meta.url)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 await page.routeWebSocket(a=>a.host===new URL(url).host,()=>{})
 await page.goto(url+'/town/preview.html?room=neighbor')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:65000})
 const cells=fronts.flatMap(f=>f.names.map((name,k)=>{
   const width=f.width/f.names.length
   const u=(k+.5-f.names.length*.5)*width
   return {...f,x:f.x+u*f.nz,z:f.z-u*f.nx,key:f.key+'-'+k,names:[name],width}
 }))
 // Node 전용 지도 파일을 브라우저에서 다시 읽지 않고 양쪽 조사에서 같은 격자 함수를 사용한다.
 const result=await page.evaluate(async({source,fronts,cells,stops})=>{
   const grid=Function('return ('+source+')')()
   const {town}=window.view
   const {isSouth}=await import('/src/town/map.ts')
   const {gameCrossings,gateWalks}=await import('/src/town/crossings.ts')
   const {probes}=await import('/test/road-probes.mjs')
   const roads=probes(town.walkable,town.route,gameCrossings,gateWalks)
   const studies=[],paths=[],issues=[]
   const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
   function travel(p,q){
     const start=p,steps=town.route(p,q)
     if(!steps.length||dist(steps.at(-1),q)>.01)return {error:'경로 없음',start,q}
     let length=0,samples=0
     for(const next of steps){
       const d=dist(p,next),n=Math.max(1,Math.ceil(d/.08))
       for(let i=1;i<=n;i++){
         const x=p.x+(next.x-p.x)*i/n,z=p.z+(next.z-p.z)*i/n
         if(!town.walkable(x,z,.22))return {error:'장애물',x,z,p,next}
         samples++
       }
       length+=d;p=next
     }
     return {length:+length.toFixed(2),samples,steps:steps.map(p=>[+p.x.toFixed(4),+p.z.toFixed(4)])}
   }
   for(const radius of [.26,.45]){
     const s=grid(town.walkable,[...fronts,...cells],stops,radius)
     const missing=s.miss.map(p=>[p.key,p.names])
     const report={radius,missing,connected:s.places.length-missing.length,hubs:s.hubs}
     studies.push(report)
     if(radius!==.26)continue
     for(const p of s.places){
       if(!p.pick)continue
       const q=p.pick,near=s.hubs.filter(h=>s.region(q.x,q.z)===h.region&&isSouth(q)===isSouth(h)).sort((a,b)=>dist(a,q)-dist(b,q))
       if(!near.length){issues.push({name:p.names,key:p.key,error:'같은 생활권 정류장 없음'});continue}
       const stop=near[0]
       const out=travel(stop,q),back=travel(q,stop)
       const row={key:p.key,label:p.names.join(' · '),stop:stop.id,q,out,back}
       if(out.error||back.error)issues.push({...row,out:out.error?out:out.length,back:back.error?back:back.length})
       paths.push(row)
     }
   }
   return {roads,studies,faces:fronts.length,shops:cells.length,buildings:new Set(fronts.map(f=>f.id)).size,paths,issues}
 },{source:grid.toString(),fronts,cells,stops})
 const {buildings,faces,shops,studies,paths,issues,roads}=result
 const passed=studies.every(s=>!s.missing.length)&&!issues.length&&!roads.errors.length&&!errors.length&&paths.length===faces+shops
 const sum=paths.reduce((n,p)=>n+(p.out.samples??0)+(p.back.samples??0),0)
 await writeFile(new URL('front-access.json',folder),JSON.stringify({passed,chrome:browser.version(),errors,...result,samples:sum},null,2)+'\n')
 console.log({passed,buildings,faces,shops,probes:roads.probes,crossings:roads.count,samples:sum,routes:paths.length*2,errors,roadErrors:roads.errors.slice(0,2)})
 console.log(JSON.stringify(studies.map(s=>[s.radius,s.missing])))
 console.log('오류',issues.length,JSON.stringify(issues.slice(0,4)))
 assert.ok(passed)
}finally{await browser.close()}
