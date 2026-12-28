import {chromium} from 'playwright'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const group=process.argv[2]||'after'
assert.match(group,/^[a-z0-9-]+$/)
assert.match(host,/^http:\/\/127\.0\.0\.1:530[34]$/)
const folder=new URL('../evidence/tree-refine/'+group+'/',import.meta.url)
await mkdir(folder,{recursive:true})
const browser=await chromium.launch({headless:true,channel:'chrome'})
try{
 const page=await browser.newPage({viewport:{width:1366,height:768}})
 const errors=[],shots={}
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,570))})
 await page.routeWebSocket(url=>url.host===new URL(host).host,()=>{})
 await page.goto(host+'/town/preview.html?room=neighbor')
 await page.waitForFunction(()=>window.frame,undefined,{timeout:45000})
 await page.evaluate(async()=>{
   const {townAssets}=await import('/src/town/catalog.ts')
   const {renderer,scene,camera,town,show}=window.view
   const library=new Map(townAssets.map(a=>[a.id,a]))
   const clear=()=>show({x:0,z:0},5.4,19,17,false)
   window.asset=async keys=>{
     town.root.visible=false
     clear()
     const values=[]
     for(const [key,x,yaw=0,scale=1] of keys){
       const obj=await library.get('town-'+key).create()
       obj.position.x=x;obj.rotation.y=yaw
       obj.scale.multiplyScalar(scale)
       values.push(obj);scene.add(obj)
     }
     const h=keys.length===4?2.15:5.95,w=h*innerWidth/innerHeight,t=keys.length===4?.47:2.176
     camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2
     camera.position.set(2.9,t+(keys.length===4?10.71:4.96),19.81)
     camera.lookAt(0,t,0);camera.updateProjectionMatrix()
     renderer.render(scene,camera)
     const r={...renderer.info.render}
     for(const obj of values){obj.removeFromParent();obj.userData.assetDispose?.()}
     town.root.visible=true
     return r
   }
 })
 const frames={
    oak:[['oak',-2.538,.116],['birch',.494,-.12],['apple',3.033,.42]],
    cherry:[['cherry',-2.629,-.45],['sapling',.532,.25,1.22],['oak',3.213,1.766]],
    shrubs:[['bush',-1.322,.415,.675],['low',-.494,-.12,.65],['low',.351,1.435,.676],['bush',1.215,3.047,.671]]
 }
 for(const [id,keys] of Object.entries(frames)){
   shots[id]=await page.evaluate(keys=>window.asset(keys),keys)
   await writeFile(new URL(id+'.png',folder),await page.screenshot({type:'png'}))
 }
 const views={
    library:[26.86,579.67,9.24,21,13],book:[32.4,580.89,7.04,28,12],
    station:[635.03,-566.4,9.8,22,-99],apartment:[-66,-7,9,34,70],street:[29,192,9.5,45,34],
    school:[28,-.6,10,35,26],avenue:[-518,-539,10,30,32],garden:[54.15,-2.64,7.9,33,33],
    deck:[584.61,-132.97,8.5,48,45],park:[-517,-537,13,35,34],
    smallCherry:[-514.74,-541.38,6.91,36,37],matureCherry:[-524.77,-537.66,7.589,38,30],
    riverside:[580.53,-131.68,13.25,48,72],whiteBark:[579.53,-127.51,7.45,34,33],
    nearHome:[-66,-7,8.55,48,45]
 }
 for(const [id,args] of Object.entries(views)){
   shots[id]=await page.evaluate(([x,z,h,e,a])=>{
     const {town,show}=window.view
     const shot=show({x,z},h,e,a,false)
     const trees=[]
     town.root.traverse(o=>{
       const key=o.userData.flora
       if(!o.visible||!o.isInstancedMesh||!['oak','birch','apple','cherry','sapling'].includes(key))return
       const p=o.instanceMatrix.array
       for(let i=0;i<o.count;i++)trees.push({key,x:+p[i*16+12].toFixed(2),z:+p[i*16+14].toFixed(2)})
     })
     return {...shot,trees}
   },args)
   await writeFile(new URL(id+'.png',folder),await page.screenshot({type:'png'}))
 }
 for(const season of ['summer','autumn','winter','spring']){
   shots[season]=await page.evaluate(([season,[x,z,h,e,a]])=>{
     window.view.town.setSeason(season)
     return window.view.show({x,z},h,e,a,false)
   },[season,views.park])
   await writeFile(new URL(season+'.png',folder),await page.screenshot({type:'png'}))
 }
 const plants=await page.evaluate(()=>{
   const output=[]
   window.view.town.root.traverse(o=>{
     if(o.isInstancedMesh&&o.userData.flora)output.push({key:o.userData.flora,triangles:o.geometry.attributes.position.count/3})
   })
   return output
 })
 const restored=(await readFile(new URL('park.png',folder))).equals(await readFile(new URL('spring.png',folder)))
 const check=await page.evaluate(()=>{
   const {show,verify,town,renderer}=window.view
   const sample=zoom=>{
     show({x:-517,z:-537},zoom,35,34,false)
     const visible={}
     town.root.traverse(o=>{if(o.userData.flora&&o.visible)visible[o.userData.flora]=o.count})
     return visible
   }
   const range={near:sample(13),far:sample(65),map:sample(204),back:sample(13)}
   const route=verify()
   return {aa:renderer.getContext().getContextAttributes()?.antialias,range,
     counts:town.root.userData.plants,routes:route.reports.length,errors:route.errors,spaces:route.spaces}
 })
 const result={plants,browser:browser.version(),errors,shots,restored,check}
 await writeFile(new URL('detail.json',folder),JSON.stringify(result,null,2)+'\n')
 console.log(Object.entries(shots).map(([id,r])=>[id,r.calls,r.triangles]),errors)
 assert.deepEqual(errors,[])
 assert.deepEqual(check.errors,[])
 assert.deepEqual(check.range.near,check.range.back)
 assert.deepEqual(check.range.map,{})
 assert.ok(restored)
}finally{await browser.close()}
