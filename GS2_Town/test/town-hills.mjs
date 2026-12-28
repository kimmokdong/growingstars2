// 로컬 전체 지도에서 동일한 카메라로 평지/경사를 찍고, 실제 렌더된 지표와 학생을 대조한다.
import {chromium} from 'playwright'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {hills} from '../src/town/hills.ts'
import {HeightField} from '../src/town/terrain.ts'
const base='http://127.0.0.1:'+(Number(process.env.GS2_PORT)||5838),out='evidence/map-pilot/'
const grid=new HeightField(JSON.parse(readFileSync('src/town/relief.json','utf8')))
assert.ok((await fetch(base+'/api/health').then(r=>r.json())).dev)
const browser=await chromium.launch({headless:true,channel:'chrome'})
const viewport={width:1366,height:768}
const result={viewport,frames:[],checks:[],errors:[]}
const shot=(p,key)=>p.screenshot({path:out+'full-'+key+'.jpg',quality:93})
async function measure(p,name){
 await p.waitForTimeout(650)
 const stats=await p.evaluate(async()=>{
   const renderer=pilot8.game.stage.renderer,gl=renderer.getContext(),info=gl.getExtension('WEBGL_debug_renderer_info')
   const gpu=info?gl.getParameter(info.UNMASKED_RENDERER_WEBGL):null
   const times=[],next=()=>new Promise(requestAnimationFrame)
   let t=await next(),frame=renderer.info.render.frame
   const start=t
   for(let i=0;i<120;i++){
     const now=await next(),current=renderer.info.render.frame
     if(current!==frame){times.push(now-t);frame=current;t=now}
   }
   const count=times.length,{calls,triangles}=renderer.info.render
   return {gpu,count,fps:+(1000*count/(t-start)).toFixed(1),p95:+times.sort((a,b)=>a-b)[Math.ceil(count*.95)-1].toFixed(2),calls,triangles}
 })
 result.frames.push({name,...stats})
}
async function run(flat){
 const p=await browser.newPage({viewport})
 p.on('pageerror',e=>result.errors.push(e.message))
 await p.goto(base+'/pilot8?play='+(flat?'flat-hills':'hills')+'&qa=1',{waitUntil:'domcontentloaded'})
 await p.waitForURL('**/student?**')
 await p.goto(p.url()+'&who=s09')
 await p.locator('[data-pick="continue"]:visible').first().click({timeout:20000})
 await p.waitForFunction(()=>window.pilot8&&pilot8.game.flightFrame,undefined,{timeout:65000})
 await p.waitForTimeout(650)
 const select=p.locator('#gs-flight select'),lines=p.locator('[data-contour]')
 assert.equal(await lines.isVisible(),!flat)
 const start=await p.evaluate(()=>[pilot8.game.hero.x,pilot8.game.hero.z])
 for(const [key,h] of Object.entries(hills)){
   if(flat&&!['hill-saeam','hill-lake','hill-yubi'].includes(key))continue
   await select.selectOption(key)
   await p.waitForTimeout(360)
   const label=await p.locator('#gs-flight output').textContent()
   assert.ok(label.startsWith(h.view[0]+', '+h.view[1]+' m'))
   assert.ok(label.includes(flat?'평지 비교':'지면 +'+grid.at(...h.view).toFixed(1)))
   if(key==='hill-saeam')await measure(p,flat?'평지 비행':'언덕 비행')
   await shot(p,(flat?'flat-':'')+key)
   if(flat)continue
   await lines.click()
   await p.waitForTimeout(180)
   await shot(p,'contour-'+key)
   if(key!=='hill-green')await lines.click()
 }
 await p.keyboard.press('Escape')
 await p.waitForTimeout(400)
 assert.deepEqual(await p.evaluate(()=>[pilot8.game.hero.x,pilot8.game.hero.z]),start)
 assert.ok(await p.evaluate(()=>!pilot8.game.flightFrame&&!pilot8.town.root.children.some(o=>o.isLineSegments&&o.visible)))
 for(const [key,h] of Object.entries(hills)){
   if(flat&&key!=='hill-saeam')continue
   await p.locator('[data-pilot-bar] select').selectOption(key)
   await p.waitForTimeout(440)
   const state=await p.evaluate(()=>{
     const [x,y,z]=pilot8.game.stage.avatar.root.position.toArray(),hits=[]
     // 그려진 잔디 삼각형에서 수직 투영한 높이. 발밑 조회 함수를 재사용하지 않는다.
     for(const m of pilot8.town.root.children){
       if(!m.visible||!m.name.startsWith('grass/'))continue
       const g=m.geometry,v=g.attributes.position.array,index=g.index.array
       for(let i=0;i<index.length;i+=3){
         const a=index[i]*3,b=index[i+1]*3,c=index[i+2]*3
         const u=v[b]-v[a],w=v[b+2]-v[a+2],s=v[c]-v[a],t=v[c+2]-v[a+2],d=u*t-w*s
         if(Math.abs(d)<1e-10)continue
         const j=((x-v[a])*t-(z-v[a+2])*s)/d,k=((z-v[a+2])*u-(x-v[a])*w)/d
         if(j>=-1e-6&&k>=-1e-6&&j+k<=1.000001)hits.push(v[a+1]*(1-j-k)+v[b+1]*j+v[c+1]*k)
       }
     }
     return {x,y,z,hits}
   })
   const expected=flat?0:grid.at(state.x,state.z)
   const error=Math.min(...state.hits.map(v=>Math.abs(v+.047-expected)))
   result.checks.push({key,flat,...state,expected,error})
   assert.ok(Math.hypot(state.x-h.step[0],state.z-h.step[1])<.1&&Math.abs(state.y-expected)<.001&&error<.001,JSON.stringify(state))
   if(!flat)await shot(p,'play-'+key)
   if(key==='hill-saeam'||key==='hill-lake')await measure(p,flat?'평지 보행 시점':h.name+' 보행 시점')
 }
 await p.close()
}
try{
 await run(false)
 await run(true)
 assert.deepEqual(result.errors,[])
 console.table(result.frames.map(({gpu,...rest})=>rest))
 console.log(result.frames[0].gpu,result.checks.length,'지면 대조 통과')
}finally{
 writeFileSync(out+'hill-checks.json',JSON.stringify(result,null,2))
 await browser.close()
}
