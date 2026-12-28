import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const folder=new URL('../evidence/town/',import.meta.url)
const tag=process.argv.includes('--previous')?'speed-baseline.json':'speed.json'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,470))})
 await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
 await page.goto(host+'/town/preview.html?room=neighbor')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:45000})
 const report=await page.evaluate(async()=>{
   const {town,show,positions,renderer}=window.view
   const frame=()=>new Promise(res=>requestAnimationFrame(res))
   const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
   const gpu=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
   const sum=values=>values.reduce((p,q)=>p+q,0)
   const n=x=>Math.round(x*100)/100
   const stat=raw=>{
      const sort=[...raw].sort((a,b)=>a-b)
      return {samples:sort.length,mean:n(sum(sort)/sort.length),median:n(sort[Math.floor((sort.length-1)*.5)]),p95:n(sort[Math.floor((sort.length-1)*.95)]),max:n(sort.at(-1))}
   }
   let clock=0
   const trials=[]
   // 보행 길찾기와 검수용 카메라를 함께 사용한다. HUD와 온라인 캐릭터는 꺼져 있다.
   for(const [from,to] of [['entrance','gate'],['P1','P2'],['arena1','bus0'],['bus4','water'],['water','bus4'],
      ['P6','bus2'],['P8','P11'],['P11','P8'],['P9','P10'],['arena4','bus6']]){
     const a=positions[from],b=positions[to]
     const path=town.route(a,b)
     const point=d=>{
       let q=a
       for(const u of path){
         const l=Math.hypot(u.x-q.x,u.z-q.z)
         if(d<=l&&l>0)return {x:q.x+(u.x-q.x)*d/l,z:q.z+(u.z-q.z)*d/l,face:Math.atan2(u.x-q.x,u.z-q.z)}
         d-=l;q=u
       }
       return b
     }
     const ts=[],cpu=[],tris=[],calls=[]
     for(let i=-9;i<48;i++){
       await frame()
       const start=performance.now()
       const p=point(Math.max(i,0)*5.32/60)
       if(!town.walkable(p.x,p.z,.22))throw Error(from+' 보행 중 충돌')
       const s=show(p,8.5,48,45,true,clock+=1/60)
       if(i<0)continue
       cpu.push(performance.now()-start)
       ts.push(start);tris.push(s.triangles);calls.push(s.calls)
     }
     const intervals=ts.slice(1).map((v,i)=>v-ts[i])
     trials.push({from,to,fps:n(1000*intervals.length/sum(intervals)),intervalMs:stat(intervals),submitMs:stat(cpu),
       calls:stat(calls),triangles:stat(tris),detail:town.root.userData.detailStats?.()})
   }
   // 900m 전체를 가로질러 8m마다 한 번씩 지형을 갱신하는 인위적인 고속 순회. 렌더링 FPS와 구분한다.
   const update=[],history=[]
   const routes=[['P7','P11'],['P11','P7'],['P9','P10'],['P10','bus6']]
   let maxLoaded=0
   for(const [from,to] of routes){
      let p=positions[from]
      for(const q of town.route(p,positions[to])){
        const steps=Math.max(1,Math.ceil(Math.hypot(p.x-q.x,p.z-q.z)/8))
        for(let j=0;j<steps;j++){
          const v={x:p.x+(q.x-p.x)*j/steps,z:p.z+(q.z-p.z)*j/steps}
          const start=performance.now()
          town.tick(clock+=.25,v)
          update.push(performance.now()-start)
          const stats=town.root.userData.detailStats?.()
          maxLoaded=Math.max(maxLoaded,stats?.loaded??0)
        }
        p=q
      }
      history.push({from,to,detail:town.root.userData.detailStats?.()})
   }
   const before={geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures}
   const shadowTiles=town.root.userData.shadowTiles,plants=town.root.userData.plants
   town.dispose()
   const after={geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,remaining:town.root.children.length}
   return {gpu,resolution:[innerWidth,innerHeight],constructionMs:window.frame.constructionMs,active:trials,
     traversal:{updateMs:stat(update),maxLoaded,history},plants,shadowTiles,
     footprints:before,disposed:after}
 })
 report.errors=errors;report.browser=browser.version()
 await writeFile(new URL(tag,folder),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({gpu:report.gpu,build:report.constructionMs,active:report.active.map(t=>[t.from,t.fps,t.submitMs.median,t.submitMs.p95]),traversal:report.traversal,errors}))
 assert.deepEqual(errors,[])
 assert.equal(report.disposed.remaining,0)
}finally{await browser.close()}
