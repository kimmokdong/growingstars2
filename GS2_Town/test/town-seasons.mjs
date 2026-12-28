import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const folder=new URL('../evidence/town/seasons/',import.meta.url)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[],views={},images={}
 page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text().slice(0,550))})
 page.on('pageerror',e=>errors.push(e.message))
 // 독립 캡처 도중 로컬 Vite 자동 새로고침으로 검수 장면이 초기화되는 현상을 막는다.
 await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
 await page.goto(host+'/town/preview.html?room=neighbor')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:40000})
 for(const season of ['spring','summer','autumn','winter','reset']){
   const result=await page.evaluate(name=>{
     const {town}=window.view
     window.view.show('life')
     const start=performance.now()
     if(name!=='spring')town.setSeason(name==='reset'?'spring':name)
     const elapsed=performance.now()-start
     const samples={}
     town.root.traverse(mesh=>{
       if(!mesh.userData.flora&&!mesh.name?.startsWith('grass/'))return
       const key=mesh.userData.flora??'lawn'
       const c=mesh.geometry.getAttribute('color')
       const v=samples[key]??=[0,0,0,0]
       for(let i=0;i<c.count;i++){
          v[0]+=c.getX(i);v[1]+=c.getY(i);v[2]+=c.getZ(i);v[3]++
       }
     })
     return {ms:Math.round(elapsed*100)/100,samples}
   },season)
   const stats={}
   for(const scene of ['life','P6','P7','gate','water','arena2']){
     if(season==='reset'&&scene!=='life')continue
     const shot=await page.evaluate(scene=>scene==='P6'||scene==='P7'?window.view.postcard(scene):window.view.show(scene),scene)
     const data=await page.screenshot({type:'png'})
     stats[scene]={calls:shot.calls,triangles:shot.triangles}
     if(scene==='life')images[season]=data
     if(season!=='reset')await writeFile(new URL(scene+'-'+season+'.png',folder),data)
   }
   views[season]={...result,stats}
   console.log(season,result.ms,JSON.stringify(stats.life))
 }
 const identical=images.reset.equals(images.spring)
 const distinct=Object.keys(images).slice(1,4).every(key=>!images[key].equals(images.spring))
 const report={browser:browser.version(),views,identical,distinct,errors}
 console.log({identical,distinct,errors})
 await writeFile(new URL('check.json',folder),JSON.stringify(report,null,2)+'\n')
 assert.deepEqual(errors,[])
 assert.deepEqual(views.spring.samples,views.reset.samples)
 assert(identical&&distinct)
}finally{await browser.close()}
