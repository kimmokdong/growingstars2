// 기념사진과 같은 35° 렌즈에서 인물만 따로 찍어 얼굴·손 가림과 자세 복원 여부를 본다.
// node test/avatar-photo.mjs [full | close | side | wave]
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
const base='http://127.0.0.1:5304'
const dest='evidence/avatar-polish/photo/'
const views=process.argv.length>2?process.argv.slice(2):['full','close','side','wave']
const errors=[]
await mkdir(dest,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const audit={browser:browser.version(),errors,views:{}}
try{
 const page=await browser.newPage()
 await page.routeWebSocket(/[?&]token=/,()=>{})
 page.on('pageerror',e=>errors.push(e.stack))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,600))})
 await page.goto(base+'/test/avatar-polish.html')
 await page.waitForFunction(()=>!!window.polish,null,{timeout:15000})
 await page.evaluate(async()=>{
   const module=performance.getEntriesByType('resource').find(e=>/\/three(\.module)?\.js(\?|$)/.test(e.name))
   const T=await import(module.name)
   const {createAvatar,defaultLook}=await import('/src/avatar/index.ts')
   const {idle}=await import('/src/avatar/options.ts')
   const g=new T.WebGLRenderer({antialias:true,alpha:true}),scene=new T.Scene()
   const camera=new T.PerspectiveCamera(35,1.6,.09,108)
   const sun=new T.DirectionalLight(0xffefd2,1.68),fill=new T.DirectionalLight(0xfff7eb,.61)
   sun.position.set(-5.4,11,6.9);fill.position.set(0,3,4)
   scene.add(new T.HemisphereLight(0xeaf8ff,0xffdcc2,1.93),sun,fill)
   g.setSize(1280,800,false)
   const board=document.createElement('canvas'),ctx=board.getContext('2d')
   const characters=[
     defaultLook(),
     {...defaultLook(9),hair:6,top:4,bag:4},
     {...defaultLook(3),hair:7,top:5,topColor:6,bag:2},
     {...defaultLook(1),hair:5,top:2,bag:1}
   ]
   const deg=T.MathUtils.degToRad,poses=['smile','wave','cheer','hello']
   const frames={
    full:[4,380,528,characters.slice(0,2).map((look,i)=>poses.map(photo=>({look,photo,close:false,tilt:i?10:2})))],
    close:[4,430,408,characters.map((look,i)=>poses.map(photo=>({look,photo,close:true,tilt:i*3})))],
    side:[4,417,396,['wave','cheer','hello'].map((photo,i)=>[-68,-26,28,81].map(yaw=>({look:characters[[1,1,2][i]],photo,close:true,yaw,tilt:3})))],
    wave:[4,365,347,[0,1].map(n=>Array.from({length:4},(_,i)=>({look:characters[1],photo:'wave',time:1+(i+4*n)*.122,close:true,tilt:3})))],
   }
   const render=(actor,{photo,time=1,close=false,tilt=3,yaw=0})=>{
     const d=3.17*(close?.615:1),dx=d*.212,h=close?1.017:.742,e=deg(tilt)
     camera.position.set(dx,h+d*Math.sin(e),d*Math.cos(e))
     camera.lookAt(dx,h,0)
     actor.root.rotation.y=Math.atan2(dx,d)+deg(yaw)
     actor.root.position.y=.012
     actor.pose({...idle,time,phase:.5,photo,expression:photo==='cheer'?'joy':'smile'})
     g.render(scene,camera)
   }
   function table(key){
     const [cols,w,h,items]=frames[key],stats=[]
     board.width=cols*w;board.height=items.length*h
     for(const [row,line] of items.entries())for(const [col,entry] of line.entries()){
       const actor=createAvatar(entry.look,{studio:true})
       scene.add(actor.root)
       render(actor,entry)
       // 1280×800 원본의 인물 중심을 화면비 변형 없이 모은다.
       const scale=entry.close?1.91:1.45,sw=w*scale,sh=h*scale
       const x=w*col,y=h*row
       const sky=ctx.createLinearGradient(0,y,0,y+h)
       sky.addColorStop(0,'#c6e7f7');sky.addColorStop(.75,'#f7f3da');sky.addColorStop(1,'#d3edb6')
       ctx.fillStyle=sky;ctx.fillRect(x,y,w,h)
       ctx.drawImage(g.domElement,Math.max(0,370-sw/2),entry.close?4:22,sw,sh,x,y,w,h)
       const mesh=actor.root.children[0]
       const hands=mesh.skeleton.bones.filter(b=>b.name==='손').map(b=>b.getWorldPosition(new T.Vector3()).toArray())
       stats.push({photo:entry.photo,tilt:entry.tilt,yaw:entry.yaw??0,hair:entry.look.hair,hands,
         calls:g.info.render.calls,triangles:g.info.render.triangles,bones:mesh.skeleton.bones.length})
       actor.dispose()
     }
     return {image:board.toDataURL(),stats,memory:{...g.info.memory}}
   }
   function reset(){
    const comparisons=[]
    for(const [i,look] of characters.entries()){
      const actor=createAvatar(look,{studio:true})
      scene.add(actor.root)
      render(actor,{})
      const before=g.domElement.toDataURL()
      for(const photo of [...poses,...poses])render(actor,{photo})
      render(actor,{})
      const equal=before===g.domElement.toDataURL()
      actor.dispose()
      comparisons.push({hair:look.hair,repeats:8,equal})
    }
    return {comparisons,memory:{...g.info.memory}}
   }
   window.photoReview={table,reset}
 })
 for(const key of views){
   const {image,...data}=await page.evaluate(k=>window.photoReview.table(k),key)
   await writeFile(dest+key+'.png',Buffer.from(image.split(',')[1],'base64'))
   audit.views[key]=data
   assert.ok(data.stats.every(s=>s.calls===1&&s.bones<32))
   assert.deepEqual(data.memory,{geometries:0,textures:1})
   console.log(key,data.stats.length,'장',data.memory)
 }
 audit.reset=await page.evaluate(()=>window.photoReview.reset())
 assert.ok(audit.reset.comparisons.every(s=>s.equal))
 assert.deepEqual(errors,[])
 if(!process.argv[2])await writeFile(dest+'lens.json',JSON.stringify(audit,null,2)+'\n')
}finally{await browser.close()}
