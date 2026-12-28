import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const folder=new URL('../evidence/town/seasons/',import.meta.url)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[],result={browser:browser.version(),errors}
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,470))})
 // 독립 캡처 도중 로컬 Vite 자동 새로고침으로 검수 장면이 초기화되는 현상을 막는다.
 await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
 await page.goto(host+'/town/preview.html?room=neighbor')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:40000})
 await page.evaluate(async()=>{
   const {campus}=await import('/src/school/campus.ts')
   const {release}=await import('/src/school/craft.ts')
   const {town,scene,show}=window.view
   town.root.visible=false
   const build=zone=>{
      let count=0
      const root=new town.root.constructor()
      scene.add(root)
      const ready=campus(root,zone,()=>count++)
      const set=root.userData.setSeason
      return {
        root,ready,set,get redraw(){return count},
        release:()=>release(root),
        draw:()=>show(zone==='class'?{x:-6.54,z:-.34}:{x:-6.94,z:-6.73},7.6,40,51,false),
        trees:()=>{const data={};root.traverse(q=>{
          if(!q.isInstancedMesh)return
          const attr=q.geometry.getAttribute('color')
          let sum=0
          for(let i=0;i<attr.count;i++)sum+=(1+i%7)*(attr.getX(i)+attr.getY(i)*.61+attr.getZ(i)*.824)
          data[q.name]={sum,n:attr.count}
        });return data}
      }
   }
   window.openGarden=build
 })
 for(const zone of ['class','hall']){
   const name=zone==='class'?'교실':'복도'
   const info=await page.evaluate(async zone=>{
     const q=window.garden=window.openGarden(zone)
     q.set('summer');q.set('autumn')
     await q.ready
     return {redraw:q.redraw,trees:q.trees()}
   },zone)
   const images={}
   const checks={}
   for(const key of ['pending','winter','spring','summer','autumn']){
     checks[key]=await page.evaluate(k=>{
       const g=window.garden
       if(k!=='pending')g.set(k)
       g.draw()
       return {trees:g.trees(),redraw:g.redraw}
     },key)
     images[key]=await page.screenshot({type:'png'})
     if(key!=='pending')await writeFile(new URL(zone+'-'+key+'.png',folder),images[key])
   }
   const equal=images.pending.equals(images.autumn)
   const released=await page.evaluate(()=>{
     const g=window.garden
     g.release()
     const before=g.redraw
     g.set('summer')
     return !g.root.userData.setSeason&&!g.root.children.length&&before===g.redraw
   })
   const different=['summer','autumn','winter'].every(key=>!images.spring.equals(images[key]))
   result[zone]={equal,different,released,info,checks}
   console.log(name,{equal,different,released})
   assert.equal(Object.keys(info.trees).length,2)
   assert.deepEqual(checks.pending.trees,checks.autumn.trees)
   assert(equal&&different&&released)
 }
 const beforeReady=await page.evaluate(async()=>{
   const g=window.openGarden('class')
   g.set('winter');g.release()
   const before=g.redraw
   await g.ready
   g.set('summer')
   return {before,after:g.redraw,children:g.root.children.length,listener:!!g.root.userData.setSeason}
 })
 result.beforeReady=beforeReady
 console.log(beforeReady,errors)
 await writeFile(new URL('campus-check.json',folder),JSON.stringify(result,null,2)+'\n')
 assert.equal(beforeReady.before,beforeReady.after)
 assert.equal(beforeReady.children,0)
 assert(!beforeReady.listener)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
