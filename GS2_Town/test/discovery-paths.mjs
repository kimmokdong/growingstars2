// 장식까지 생성한 실제 마을에서 마지막 단서부터 발견 반경 안까지 8방향 보행 통로를 검사한다.
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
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
 const paths=await page.evaluate(async()=>{
   const {town}=window.view
   const {discoveryPaths}=await import('/src/town/map.ts')
   return discoveryPaths().map(({mark,start})=>{
     const dx=mark.x-start.x,dz=mark.z-start.z,d=Math.hypot(dx,dz),n=Math.ceil((d-1.27)/.04)
     const lanes=[0,-.13,.13,-.27,.27].map(offset=>{
       let fail=0,first
       for(let i=0;i<=n;i++){
         const at=(d-1.27)*i/n
         const x=start.x+(at*dx-offset*dz)/d,z=start.z+(at*dz+offset*dx)/d
         if(!town.walkable(x,z,.22)){
           fail++
           first??=[+x.toFixed(3),+z.toFixed(3)]
         }
       }
       return {offset,fail,first}
     })
     return {id:mark.id,name:mark.name,start,distance:d,lanes,samples:(n+1)*lanes.length}
   })
 })
 const samples=paths.reduce((n,p)=>n+p.samples,0)
 const blocked=paths.filter(p=>p.lanes.some(l=>l.fail>0))
 for(const p of blocked)console.log(p.id,p.start,p.lanes.map(l=>l.first||'ok'))
 const passed=!blocked.length&&!errors.length&&new Set(paths.map(p=>p.id)).size===11&&paths.length===13
 const diagnosis=process.argv.includes('--before')
 const file=diagnosis?'../first-run/blocked-approach.json':'discovery-paths.json'
 await writeFile(new URL(file,folder),JSON.stringify({passed,samples,paths,errors},null,2)+'\n')
 console.log(paths.length,'방향',samples,'지점',blocked.length,'곳에 장애물',errors.slice(0,2))
 if(!diagnosis)assert.ok(passed)
}finally{await browser.close()}
