import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const out=new URL('../evidence/town/',import.meta.url)
await mkdir(out,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',error=>errors.push(error.message))
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,360))})
 // 독립 캡처 도중 로컬 Vite 자동 새로고침으로 검수 장면이 초기화되는 현상을 막는다.
 await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
 await page.goto(host+'/town/preview.html?room=neighbor')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:60000})
 const checks=await page.evaluate(async()=>{
   const {town,positions,verify}=window.view
   const {isSouth,landmarks}=await import('/src/town/map.ts')
   const {walkable,route}=town
   const original=verify()
   const d=(p,q)=>Math.hypot(p.x-q.x,p.z-q.z)
   const round=n=>Math.round(n*100)/100
   const err=[...original.errors],routes=[],blocked=[],times=[],recommended=[]
   const spaces={...original.spaces},trails=[],exits=[]
   const distinct=new Map()
   const t0=performance.now()
   let probes=0,blockedPairs=0
   const verifyPath=(p,q,path,r=.22,key='',step=.09)=>{
     let distance=0,last=p,visits=0,hit
     for(const end of path){
        const n=Math.max(1,Math.ceil(d(last,end)/step))
        for(let i=1;i<=n;i++){
          const x=last.x+(end.x-last.x)*i/n,z=last.z+(end.z-last.z)*i/n
          probes++;visits++
          if(!walkable(x,z,r)&&!hit)hit=[round(x),round(z)]
        }
        distance+=d(last,end);last=end
     }
     if(!path.length||d(last,q)>.015||hit)err.push({from:p.id,to:q.id,key,endDistance:round(d(last,q)),hit})
     return {distance:round(distance),samples:visits}
   }
   for(const p of landmarks){
     if(!walkable(p.x,p.z,.22))err.push('지점 자체가 막힘 '+p.id)
     for(const q of landmarks){
       if(q.id===p.id)continue
       const start=performance.now(),path=route(p,q),time=performance.now()-start
       if(isSouth(p)!==isSouth(q)){
         if(path.length)err.push('다른 권역 도보 연결 '+p.id+' → '+q.id)
         else blockedPairs++
         continue
       }
       const result=verifyPath(p,q,path)
       let previous=p
       for(const end of path){
         const pts=[[previous.x,previous.z],[end.x,end.z]]
         const key=pts.map(v=>v.join(',')).sort().join('/')
         if(!distinct.has(key))distinct.set(key,pts)
         previous=end
       }
       routes.push({from:p.id,to:q.id,...result,corners:path.length,ms:round(time)})
       times.push(time)
     }
     if(p.stop&&p.id!==p.stop){
       const from=positions[p.stop],to=p.trail??p,path=route(from,to)
       const check=verifyPath(from,to,path,.22,'정류장')
       recommended.push({from:from.id,to:p.id,...check,trailLength:round(d(to,p)),points:[from,...path].map(q=>[round(q.x),round(q.z)])})
     }
     if(/^arena|^bus|^water/.test(p.id)){
       const radius=p.id.startsWith('arena')?6:p.id==='water'?.75:1.25
       const n=radius*20
       let tested=0,obstacles=0
       for(let i=-n;i<=n;i++)for(let j=-n;j<=n;j++){
         if(i*i+j*j>n*n)continue
         tested++
         if(!walkable(p.x+i*.05,p.z+j*.05,.22))obstacles++
       }
       if(obstacles)err.push({area:p.id,obstacles})
       spaces[p.id]={radius,tested,blocked:obstacles}
     }
     const home=positions[p.stop&&p.id!==p.stop?p.stop:isSouth(p)?'P9':'entrance']
     let checked=0
     for(const offset of [.32,.81])for(let i=0;i<8;i++){
       const a=Math.PI*i/4,x=p.x+Math.sin(a)*p.radius*offset,z=p.z+Math.cos(a)*p.radius*offset
       if(!walkable(x,z,.22))continue
       const start={id:p.id,x,z},path=route(start,home)
       checked++
       if(!path.length)err.push({from:p.id,to:home.id,key:'복귀',x,z})
       else verifyPath(start,home,path,.22,'복귀',.195)
     }
     exits.push({from:p.id,to:home.id,checked})
   }
   const diag=20*Math.SQRT1_2
   const hints={P1:[[-diag,-diag],[20,0]],P2:[[12,-12],[diag,diag]],P3:[[20,0]],P4:[[diag,diag]]}
   for(const q of landmarks){
     for(const [u,v] of hints[q.id]??(q.trail?[[q.trail.x-q.x,q.trail.z-q.z]]:[])){
       const p={id:'단서',x:q.x+u,z:q.z+v},radius=q.trail?.54:.22
       const check=verifyPath(p,q,[q],radius,'직진',.035)
       const stop=positions[q.stop??'entrance']
       verifyPath(stop,p,route(stop,p),.22,q.id+' 단서 접근')
       trails.push({id:q.id,x:p.x,z:p.z,radius,...check})
     }
   }
   for(const [x,z] of [[591,-133],[0,96],[-880,210],[901,0],[-901,0],[0,901],[0,-901],[640,-566],[27,574],[126,-912],[0,-13]]){
     const closed=!walkable(x,z,.22)
     blocked.push({x,z,closed})
     if(!closed)err.push({x,z,reason:'금지 구역 열림'})
   }
   times.sort((a,b)=>a-b)
   const stat=q=>round(times[Math.floor(q*(times.length-1))])
   return {summary:{points:landmarks.length,connected:routes.length,blockedPairs,probes,exits:exits.reduce((n,q)=>n+q.checked,0),
     segments:trails.length,ms:{median:stat(.5),p95:stat(.95),max:stat(1),elapsed:round(performance.now()-t0)}},
     errors:err,spaces,trails,recommended,blocked,exits,routes,edges:[...distinct.values()],original:{paths:original.reports.length,follow:original.follow,errors:original.errors}}
 })
 checks.errors.push(...errors)
 console.log(JSON.stringify(checks.summary))
 console.log(JSON.stringify(checks.errors.slice(0,22)))
 checks.summary.distinctSegments=checks.edges.length
 await writeFile(new URL('segments900.json',out),JSON.stringify(checks.edges)+'\n')
 delete checks.edges
 await writeFile(new URL('walking900.json',out),JSON.stringify(checks,null,2)+'\n')
 assert.equal(checks.errors.length,0,'보행 검사 실패')
}finally{await browser.close()}
