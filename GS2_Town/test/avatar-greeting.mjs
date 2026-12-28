// 독립 모형 검사. 개인 책상과 의자는 본편의 geometry를 쓰며 교실 데이터에는 접속하지 않는다.
import assert from 'node:assert/strict'
import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
const target='evidence/avatar-polish/greeting/'
await mkdir(target,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const audit={version:browser.version(),errors:[],sheets:{}}
try{
 const page=await browser.newPage()
 await page.routeWebSocket(/[?&]token=/,()=>{})
 page.on('pageerror',e=>audit.errors.push(e.stack))
 page.on('console',m=>{if(m.type()==='error')audit.errors.push(m.text().slice(0,480))})
 await page.goto('http://127.0.0.1:5304/test/avatar-polish.html')
 await page.waitForFunction(()=>!!window.polish,null,{timeout:16000})
 await page.evaluate(async()=>{
   const mod=performance.getEntriesByType('resource').find(e=>/\/three(\.module)?\.js(\?|$)/.test(e.name))
   const T=await import(mod.name)
   const {createAvatar,defaultLook}=await import('/src/avatar/index.ts')
   const {idle}=await import('/src/avatar/options.ts')
   const {sunlight}=await import('/src/avatar/portrait.ts')
   const {desk,chair,notebook,grain}=await import('/src/school/desks.ts')
   const {CHAIR}=await import('/src/school/layout.ts')
   const g=new T.WebGLRenderer({antialias:true,alpha:true}),scene=new T.Scene()
   sunlight(scene)
   const camera=new T.OrthographicCamera(-1,1,1,-1,.05,32)
   const furniture=new T.Group()
   const material=new T.MeshLambertMaterial({vertexColors:true})
   const top=new T.MeshLambertMaterial({vertexColors:true,map:grain()})
   for(const [shape,z,mat] of [[desk(),CHAIR.pushed,top],[chair(),0,material],[notebook(),CHAIR.pushed,material]]){
     const mesh=new T.Mesh(shape,mat);mesh.position.z=z;furniture.add(mesh)
   }
   const plate=document.createElement('canvas'),ctx=plate.getContext('2d'),rad=T.MathUtils.degToRad
   const examples=[
     defaultLook(),{...defaultLook(1),hair:6,top:4,bag:4,topColor:4,bagColor:0},
     {...defaultLook(2),hair:7,top:5,bag:0,topColor:6},{...defaultLook(3),hair:5,top:3}
   ]
   const signs=['wave','thanks','cheer']
   const rows=[
    {action:'idle',az:40,el:48,mode:{},span:1.67,m:0},
    {action:'sit',az:-40,el:48,mode:{lite:true},span:1.66,m:1},
    {action:'sit',az:-135,el:48,mode:{lite:true},span:1.66,m:2},
    {action:'sit',az:-96,el:14,mode:{},span:1.61,m:3},
    {action:'idle',az:7,el:18,mode:{studio:true},span:1.62,m:1}
   ]
   function focus(az,el,span,y,z,aspect=1){
     const a=rad(az),e=rad(el)
     camera.position.set(Math.sin(a)*Math.cos(e)*8,y+Math.sin(e)*8,z+Math.cos(a)*Math.cos(e)*8)
     camera.lookAt(0,y,z)
     Object.assign(camera,{left:-.5*span*aspect,right:.5*span*aspect,top:span*.5,bottom:-span*.5})
     camera.updateProjectionMatrix()
   }
   function draw(src,dx,dy,w,h){
     const wash=ctx.createLinearGradient(0,dy,0,dy+h)
     wash.addColorStop(0,'#d3f1eb');wash.addColorStop(1,'#fff2c7')
     ctx.fillStyle=wash;ctx.fillRect(dx,dy,w,h);ctx.drawImage(src,dx,dy,w,h)
   }
   function pose(actor,action,greeting,phase){
     actor.pose({...idle,action,greeting,phase,time:1+2.15*phase,expression:'smile'})
   }
   function sheet(key){
     const frames=key==='overview'?[.5]:key==='sequence'?[0,.118,.218,.292,.425,.531,.64,.857,1]:[0,.16,.268,.402,.52,.683,.837,1]
     const series=key==='overview'?rows.flatMap((opt,i)=>[undefined,...signs].map((greeting,j)=>({opt,i,j,greeting,phase:.5})))
       :signs.flatMap((greeting,i)=>frames.map((phase,j)=>({opt:rows[key==='sequence'?1:key==='profile'?3:4],i,j,greeting,phase})))
     const cols=key==='overview'?4:frames.length,px=key==='overview'?364:231
     g.setSize(px,px,false);plate.width=cols*px;plate.height=series.length/cols*px
     scene.add(furniture)
     const stats=[]
     for(const {opt,i,j,greeting,phase} of series){
       const {action,az,el,mode,m,span}=opt
       const actor=createAvatar(examples[m],mode)
       scene.add(actor.root)
       const seat=furniture.visible=action==='sit'
       focus(az,el,span,seat?.72:.735,seat?.234:0)
       pose(actor,action,greeting,phase)
       g.render(scene,camera)
       draw(g.domElement,j*px,i*px,px,px)
       stats.push({action,greeting,mode,phase,az,el,calls:g.info.render.calls,triangles:g.info.render.triangles})
       actor.dispose()
     }
     scene.remove(furniture)
     return {image:plate.toDataURL(),stats}
   }
   function pair(){
     const px=490,h=388
     plate.width=px*3;plate.height=h*2;g.setSize(px,h,false)
     const actors=[0,1].map(i=>createAvatar(examples[i?2:1],{lite:true}))
     furniture.visible=true
     const desks=actors.map(()=>furniture.clone())
     for(const [i,actor] of actors.entries()){
       actor.root.position.x=desks[i].position.x=i?.429:-.429
       scene.add(actor.root,desks[i])
     }
     for(const [row,az] of [18,-136].entries())for(const [col,k] of signs.entries()){
       for(const actor of actors)pose(actor,'sit',k,.36)
       focus(az,48,1.94,.71,.218,px/h)
       g.render(scene,camera)
       draw(g.domElement,col*px,row*h,px,h)
     }
     for(const actor of actors)actor.dispose()
     scene.remove(...desks)
     return {image:plate.toDataURL()}
   }
   function group(){
     plate.width=1366;plate.height=768;g.setSize(1366,768,false)
     const actors=Array.from({length:24},(_,i)=>{
       const actor=createAvatar({...examples[i%4],topColor:(i*3)%8,hair:i%8},{lite:true})
       actor.root.position.set((i%6-2.5)*1.26,0,(Math.floor(i/6)-1.5)*1.6)
       scene.add(actor.root);return actor
     })
     const frames=[]
     furniture.visible=true
     const desks=actors.map(a=>{
       const table=furniture.clone()
       table.position.copy(a.root.position)
       return table
     })
     focus(12,48,6.538,.734,0,1366/768)
     for(let i=0;i<=32;i++){
       const a=performance.now()
       for(const [j,actor] of actors.entries())pose(actor,'sit',signs[j%3],i/32)
       const ms=performance.now()-a
       g.render(scene,camera)
       frames.push({ms,calls:g.info.render.calls,triangles:g.info.render.triangles,...g.info.memory})
       if(i===16){
         scene.add(...desks);g.render(scene,camera)
         draw(g.domElement,0,0,1366,768)
         scene.remove(...desks)
       }
     }
     for(const actor of actors)actor.dispose()
     return {image:plate.toDataURL(),frames}
   }
   function close(){
     furniture.children.forEach(o=>o.geometry.dispose())
     top.map.dispose();top.dispose();material.dispose();g.render(scene,camera)
     const memory={...g.info.memory}
     g.dispose()
     return memory
   }
   window.greetPreview={sheet,pair,group,close}
 })
 const names=process.argv.length>2?process.argv.slice(2):['overview','sequence','profile','front','pair','group']
 for(const key of names){
   const {image,...data}=await page.evaluate(k=>k==='pair'?window.greetPreview.pair():k==='group'?window.greetPreview.group():window.greetPreview.sheet(k),key)
   await writeFile(target+key+'.png',Buffer.from(image.split(',')[1],'base64'))
   audit.sheets[key]=data
   if(key==='group')assert.ok(data.frames.every(r=>r.calls===24))
   console.log(key,data.stats?.length??data.frames?.length??6)
 }
 audit.freed=await page.evaluate(()=>window.greetPreview.close())
 assert.deepEqual(audit.freed,{geometries:0,textures:1})
 assert.deepEqual(audit.errors,[])
 if(!process.argv[2])await writeFile(target+'review.json',JSON.stringify(audit,null,2)+'\n')
}finally{await browser.close()}
