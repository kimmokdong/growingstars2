// 실제 조경·건물·가로등을 포함한 최종 보행 판정과 경로를 Chrome에서 검사한다.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const base=process.env.GS2_URL||'http://127.0.0.1:5304'
assert.match(base,/^http:\/\/127\.0\.0\.1:530[34]$/)
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(health.dev&&health.app==='gs2-town')
const area=process.argv.includes('--neighborhood')?'renewal/final/routes':'road-fix'
const out=new URL('../evidence/'+area+'/',import.meta.url)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,300))})
 await page.routeWebSocket(url=>url.host===new URL(base).host,()=>{})
 await page.goto(base+'/town/preview.html?hide')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:60000})
 const result=await page.evaluate(async()=>{
   const {town,verify}=window.view
   const {gameCrossings,gateWalks}=await import('/src/town/crossings.ts')
   const {probes}=await import('/test/road-probes.mjs')
   const stats=probes(town.walkable,town.route,gameCrossings,gateWalks)
   const {reports,errors,spaces,follow}=verify()
   stats.errors.push(...errors)
   return {...stats,oldRoutes:reports.length,spaces,follow}
 })
 console.log(result.count,result.pairs,result.edges,result.errors.slice(0,12))
 const shots=[['school',65.9,-8.8,11,48,45],['roundabout',66,4,24.4,67,0],['arc',74.6,8,10.6,48,45],
   ['walk',66,-56.6,11,48,45],['bridge-road',29,-177,15,52,15],['riverside',553,-101,15,49,40],
   ['south',-42,255,10,49,45]]
 result.views={}
 for(const [name,x,z,span,elev,az] of shots){
   result.views[name]=await page.evaluate(([x,z,h,e,a])=>window.view.show({x,z},h,e,a,false),[x,z,span,elev,az])
   await page.screenshot({path:'evidence/'+area+'/'+name+'.png'})
 }
 if(process.argv.includes('--all')){
   const all=await page.evaluate(async()=>{
     const {walkable,route}=window.view.town
     const {landmarks,isSouth}=await import('/src/town/map.ts')
     const failures=[]
     let linked=0,separated=0,checked=0
     for(const p of landmarks)for(const q of landmarks){
       if(p===q)continue
       const path=route(p,q)
       if(isSouth(p)!==isSouth(q)){
         if(path.length)failures.push({from:p.id,to:q.id,reason:'권역 오류'})
         separated++;continue
       }
       let previous=p
       for(const step of path){
         const n=Math.max(1,Math.ceil(Math.hypot(step.x-previous.x,step.z-previous.z)/.09))
         for(let i=0;i<=n;i++){
           const x=previous.x+(step.x-previous.x)*i/n,z=previous.z+(step.z-previous.z)*i/n
           checked++
           if(!walkable(x,z,.22)){failures.push({from:p.id,to:q.id,x,z});break}
         }
         previous=step
       }
       if(!path.length||Math.hypot(previous.x-q.x,previous.z-q.z)>.01)failures.push({from:p.id,to:q.id,reason:'경로 단절'})
       linked++
     }
     return {linked,separated,checked,failures}
   })
   console.log(all)
   result.all=all;result.errors.push(...all.failures)
 }
 result.errors.push(...errors)
 result.browser=browser.version()
 await writeFile(new URL('views.json',out),JSON.stringify(result,null,2)+'\n')
 assert.deepEqual(result.errors,[])
}finally{await browser.close()}
