// 환경 시범의 동일한 위치·조명·카메라로 이전 모습과 개선판을 비교한다.
import {chromium} from 'playwright'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838)
const out='evidence/map-pilot/detail26/'
mkdirSync(out,{recursive:true})
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({headless:true,channel:'chrome'})
const viewport={width:1366,height:768},errors=[]
const locations=[
 ["entry","envEntry","8단지 정문",86,-100.69,11,48,0],
 ["garage","envGarage","지하주차장 입구",114.81,-101,11,43,25],
 ["door","envLobby","815동 공동현관",106.2,-62.22,6.2,32,9],
 ["pine","envPine","소나무 정원",103,-103,9,38,26],
 ["gardenWalk","envGardenWalk","816동 산책로",106,-105.2,15,55,4],
 ["court","envCourt","주민 쉼터",111,-53.17,12,48,45],
 ["park","envVan","학원차와 주차 구획",104,-91,8.3,41,25],
 ["van","envTruck","화물차와 승합차",124.22,-91.1,8,48,45],
 ["store","envShop","8단지 서쪽 상가",79,-74,24,37,-68],
 ["market","envMarket","편의점 음료와 간식",80.1,-66.1,6.6,37,-63],
 ["snack","envSnack","분식집 조리대",80.1,-82.4,6.8,37,-76],
 ["scooter","envDelivery","배달 스쿠터",75.43,-61.26,4.7,40,42],
 ["cross","envRoad","학교 앞 건널목",64,-9.5,13,48,12],
 ["guard","envZone","어린이 보호구역",63,-14,9,43,12],
 ["gate","envDoor","운정초 정문",51,4,11.7,38,43],
 ["school","envSchool","교사동과 교명",41,-9,21,32,49],
 ["front","envClock","현관과 교정",26,-6,19,38,19],
 ["play","envPlay","동쪽 놀이대",50.68,30.16,11,30,-53],
 ["farm","envFarm","남서쪽 텃밭",-52.5,45,14.2,48,38],
 ["lot","envLot","학교 주차장",-5,-39,16,45,42],
 ["flag","envFlag","운동장 깃발",13,47,10,40,18]
]
const result={viewport,locations,errors,frames:[],movement:{},routes:[],views:[],collisions:[],compare:[]}
async function page(){
 const p=await browser.newPage({viewport})
 await p.routeWebSocket(u=>u.host===new URL(base).host,()=>{})
 p.on('pageerror',e=>errors.push(e.message))
 p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,400))})
 return p
}
const snap=async(p,name)=>p.screenshot({path:out+name+'.jpg',quality:93})
async function survey(before){
 const p=await page()
 await p.goto(base+'/pilot8')
 await p.evaluate(()=>localStorage.setItem('gs2.pilot8.game',JSON.stringify(review.snapshot())))
 await p.goto(base+'/town/preview.html?room=test&pilot=8&start=envCourt'+(before?'&detail=before':''))
 await p.waitForFunction(()=>window.frame,undefined,{timeout:70000})
 for(const [key,,,x,z,span,e,a] of locations){
   await p.evaluate(([x,z,h,e,a])=>view.show({x,z},h,e,a,false,2),[x,z,span,e,a])
   await snap(p,(before?'before-':'after-')+key)
 }
 if(!before){
   // 2초 간격의 렌더 버퍼에서 실제로 달라진 픽셀을 세고 움직임 줄이기 상태와 대조한다.
   for(const reduced of [false,true]){
     await p.emulateMedia({reducedMotion:reduced?'reduce':'no-preference'})
     const changes=await p.evaluate(()=>{
       const gl=view.renderer.getContext(),w=gl.drawingBufferWidth,h=gl.drawingBufferHeight
       const take=(x,z,span,t)=>{
         view.show({x,z},span,48,0,false,t)
         const rgba=new Uint8Array(w*h*4)
         gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
         return rgba
       }
       return [['수목',111,-53,11],['소나무',103,-103.5,9],['깃발',13,46.8,8],['실개천',111,-179,11]].map(([name,x,z,span])=>{
         const a=take(x,z,span,1),b=take(x,z,span,3)
         let changed=0
         for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])>18)changed++
         return {name,changed}
       })
     })
     result.movement[reduced?'reduced':'on']=changes
   }
 }
 await p.close()
}
async function measure(p,key){
 await p.waitForTimeout(470)
 const r=await p.evaluate(async()=>{
   const renderer=pilot8.game.stage.renderer,gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
   const next=()=>new Promise(requestAnimationFrame),times=[]
   let now=await next(),frame=renderer.info.render.frame
   const start=now
   for(let i=0;i<180;i++){
     const t=await next()
     if(renderer.info.render.frame===frame)continue
     frame=renderer.info.render.frame
     times.push(t-now);now=t
   }
   const {calls,triangles}=renderer.info.render
   return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null,samples:times.length,
    fps:+(times.length*1000/(now-start)).toFixed(1),p95:+times.sort((a,b)=>a-b)[Math.ceil(times.length*.95)-1].toFixed(2),calls,triangles}
 })
 result.frames.push({key,...r})
}
async function student(){
 const p=await page()
 await p.goto(base+'/pilot8?play=envCourt&qa=1',{waitUntil:'domcontentloaded'})
 await p.waitForURL('**/student?**')
 await p.goto(p.url()+'&who=s09')
 const ready=async()=>{
   await p.waitForFunction(()=>window.pilot8||document.querySelector('[data-pick="continue"]')?.getClientRects().length,undefined,{timeout:50000})
   if(!await p.evaluate(()=>!!window.pilot8))await p.locator('[data-pick="continue"]:visible').first().click({timeout:15000})
   await p.waitForFunction(()=>window.pilot8,undefined,{timeout:70000})
   await p.waitForTimeout(500)
 }
 await ready()
 const checks=await p.evaluate(()=>{
   const {game,town,stops}=pilot8
   const goals=Object.entries(stops).filter(([k])=>k.startsWith('env'))
   const routes=[]
   for(const [key,[name,pt]] of goals){
     for(const reverse of [false,true]){
       const [a,b]=reverse?[pt,stops.school[1]]:[stops.school[1],pt]
       const path=town.route(a,b)
       let q=a,checks=0,blocked=0,traffic=0
       for(const end of path){
         const n=Math.max(1,Math.ceil(Math.hypot(q.x-end.x,q.z-end.z)/.1))
         for(let i=0;i<n;i++){
           const x=q.x+(end.x-q.x)*i/n,z=q.z+(end.z-q.z)*i/n
           checks++
           if(!town.walkable(x,z,.2))blocked++
           if(town.roadAt(x,z))traffic++
         }
         q=end
       }
       routes.push({key,name,reverse,checks,blocked,traffic,ok:game.stage.can(pt.x,pt.z)&&!blocked&&!traffic&&Math.hypot(q.x-b.x,q.z-b.z)<.15})
     }
   }
   const collisions=[['경비실',85.75,-101.398],['차단기 기둥',88.797,-99.12],['안내도',92.31,-100.28],['입구 뒤',114.81,-102.857],['단지명',80.12,-100.47],['학원차',102.63,-91.19],['화물차',120.22,-91.19],['스쿠터',75.43,-61.3],['보호구역 표지',62.42,-12.62],['거울',62.45,-4.18],['펜스',63.4,-13.56],['운정초 셔틀 대기소',60.76,37.45]]
     .map(([name,x,z])=>({name,x,z,ok:!town.walkable(x,z,.2)&&!game.stage.can(x,z)}))
   const path=[]
   for(let i=0;i<=160;i++){
     const z=30+i*.1,center=64.812-(z-16.005)*.45/43.797
     for(const dx of [-.95,0,.95])path.push(town.walkable(center+dx,z,.26)&&game.stage.can(center+dx,z))
   }
   return {sidewalk:{checks:path.length,blocked:path.filter(v=>!v).length},routes,collisions,server:town.root.userData.serverCheck,pines:town.root.userData.pineGardens}
 })
 Object.assign(result,checks)
 console.log('경로',checks.routes.length,checks.routes.filter(r=>!r.ok).slice(0,4),'충돌',checks.collisions.filter(r=>!r.ok))
 const jump=key=>p.locator('[data-pilot-bar] select').selectOption(key)
 for(const key of ['envRose','envWaterGarden','envPier','envBlossom','envPlaza','envArcade','envAvenue','envSeven','envDok','envSevenOther','envWaffle','envShuttle','envCourt','envEntry','envGarage','envPine','envDoor','envRoad','envShop','envDelivery','envFarm','envPlay','envSchool']){
   await jump(key)
   for(const dir of ['north','quarter']){
     await p.locator('#s-'+dir).click()
     await p.waitForTimeout(420)
     const state=await p.evaluate(k=>{
       const {game,stops}=pilot8
       return {north:game.stage.northUp,miss:Math.hypot(game.hero.x-stops[k][1].x,game.hero.z-stops[k][1].z)}
     },key)
     result.views.push({key,dir,...state})
     await snap(p,dir+'-'+key)
     if(['envRose','envBlossom','envPlaza','envCourt','envEntry','envDoor','envShop','envPlay'].includes(key))await measure(p,key+'-'+dir)
   }
 }
 result.occlusion=[]
 for(const [key,x,z] of [['guard',85.75,-103.48],['gate',80.12,-101.53],['scooter',75.43,-62.6],['west',77.7,-72],['open',94,-72]]){
   await p.evaluate(q=>pilot8.jump(q),{x,z})
   for(const dir of ['north','quarter']){
     await p.locator('#s-'+dir).click()
     await p.waitForTimeout(410)
     const state=await p.evaluate(()=>({x:pilot8.game.hero.x,z:pilot8.game.hero.z,active:pilot8.town.silhouette.active}))
     result.occlusion.push({key,dir,...state})
     await snap(p,'cover-'+key+'-'+dir)
   }
 }
 await jump('envShop')
 await p.locator('#s-quarter').click()
 await p.waitForTimeout(420)
 for(const mode of ['after','before','after']){
   if(result.compare.length){
     await Promise.all([p.waitForEvent('framenavigated',{predicate:f=>f===p.mainFrame()}),p.locator('[data-compare]').click()])
     await ready()
   }
   const state=await p.evaluate(async()=>{
     const {detailPilot}=await import('/src/town/map.ts')
     return {x:pilot8.game.hero.x,z:pilot8.game.hero.z,north:pilot8.game.stage.northUp,mode:detailPilot?'after':'before'}
   })
   result.compare.push(state)
   console.log('비교',state)
   assert.equal(state.mode,mode)
 }
 await p.close()
}
try{
 if(!process.argv.includes('--student')){
   await survey(true);await survey(false)
   console.log('움직임',result.movement)
   assert.ok(result.movement.on.every(v=>v.changed>0)&&result.movement.reduced.every(v=>v.changed===0))
 }
 if(!process.argv.includes('--survey')){
   await student()
   assert.equal(result.sidewalk.blocked,0)
   assert.ok(result.server.ok&&result.collisions.every(r=>r.ok)&&result.routes.every(r=>r.ok))
   assert.ok(result.views.every(r=>r.north===(r.dir==='north')&&r.miss<.12))
   assert.ok(result.compare.every(q=>q.x===result.compare[0].x&&q.z===result.compare[0].z&&!q.north))
   // 서쪽 벽 가까이에서는 쿼터뷰만 건물이 가리고 북쪽 고정 시점은 열린다.
   assert.ok(result.occlusion.every(q=>q.active===(q.key==='west'?q.dir==='quarter':q.key!=='open')))
 }
 assert.deepEqual(errors,[])
}finally{
 writeFileSync(out+(process.argv.includes('--survey')?'survey':process.argv.includes('--student')?'student':'checks')+'.json',JSON.stringify(result,null,2))
 await browser.close()
}
