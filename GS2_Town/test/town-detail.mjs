import {chromium} from 'playwright'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=process.env.GS2_URL||'http://127.0.0.1:5304'
const group=process.argv.includes('--original')?'plain':process.argv.includes('--draft')?'review':'refined'
const folder=new URL('../evidence/town/'+group+'/',import.meta.url)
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
    stone:[['slate',-1.315,.721,.739],['granite',-.421,1.374,.709],['river',.444,1.379,.717],['split',1.286,.97,.722]]
 }
 for(const [id,keys] of Object.entries(frames)){
   shots[id]=await page.evaluate(keys=>window.asset(keys),keys)
   await writeFile(new URL(id+'.png',folder),await page.screenshot({type:'png'}))
 }
 const views={
    library:[26.86,579.67,9.24,21,13],book:[32.4,580.89,7.04,28,12],
    station:[635.03,-566.4,9.8,22,-99],apartment:[-66,-7,9,34,70],street:[29,192,9.5,45,34],
    school:[28,-.6,10,35,26],avenue:[-518,-539,10,30,32],garden:[54.15,-2.64,7.9,33,33],
    deck:[584.61,-132.97,8.5,48,45],park:[-517,-537,13,35,34]
 }
 for(const [id,args] of Object.entries(views)){
   shots[id]=await page.evaluate(([x,z,h,e,a])=>window.view.show({x,z},h,e,a,false),args)
   await writeFile(new URL(id+'.png',folder),await page.screenshot({type:'png'}))
 }
 const result={browser:browser.version(),errors,shots}
 await writeFile(new URL('detail.json',folder),JSON.stringify(result,null,2)+'\n')
 console.log(Object.entries(shots).map(([id,r])=>[id,r.calls,r.triangles]),errors)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
