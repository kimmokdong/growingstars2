import * as T from 'three'
import {oceanZones} from '../src/field/terrarium/ocean.ts'
import {fishLife} from '../src/field/terrarium/fishLife.ts'
import {schoolFish} from '../src/field/terrarium/subjects.ts'
import {loadFish} from '../src/field/terrarium/fishRig.ts'

export async function paint(){
 const w=208,h=124
 const canvas=document.createElement('canvas')
 canvas.width=w*10;canvas.height=h*Math.ceil(oceanZones.flatMap(z=>z.cards).length/10)
 const ctx=canvas.getContext('2d')
 const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
 renderer.setSize(w,h)
 const camera=new T.OrthographicCamera(-1,1,1,-1,.1,15)
 const scene=new T.Scene()
 const sun=new T.DirectionalLight(0xfff8ec,2.42)
 sun.position.set(-4,7,3)
 const edge=new T.DirectionalLight(0xb6eafa,1.68)
 edge.position.set(5,2,-3)
 scene.add(sun,edge,new T.HemisphereLight(0xfffaf6,0xd4f5fb,2.08))
 let count=0
 for(const zone of oceanZones){
  const tank=new T.Scene()
  const life=zone.build?.(tank,1451)??fishLife(tank,schoolFish,1451)
  const errors=await loadFish(life.actors,new AbortController().signal)
  if(errors.length)throw Error('로드 오류 '+errors)
  life.tick(.1)
  const samples=zone.cards.map((_,i)=>life.actors[i].root)
  const weights=samples.map(root=>root.children.find(c=>c.isMesh&&c.morphTargetInfluences)?.morphTargetInfluences?.slice())
  for(let i=0;i<samples.length;i++)life.react(i)
  for(let i=0;i<8;i++)life.tick(.12+i*.07)
  for(const [index,root] of samples.entries()){
   const id=zone.cards[index].id
   if(root.userData.asset){
    const values=root.children.find(c=>c.isMesh&&c.morphTargetInfluences).morphTargetInfluences
    if(!values.every(Number.isFinite)||!values.some((v,j)=>Math.abs(v-weights[index][j])>.01))throw Error('변형 오류 '+id)
   }
   scene.add(root)
   root.position.setScalar(0);root.scale.setScalar(1);root.rotation.set(0,Math.PI+.18,0)
   root.updateMatrixWorld(true)
   const flat=root.userData.pitch>.6||id==='ray'
   camera.position.set(0,flat?4:.56,3)
   camera.lookAt(0,0,0)
   camera.updateMatrixWorld()
   const bounds=new T.Box3(),pt=new T.Vector3()
   root.traverseVisible(o=>{
    if(o.isMesh)for(let i=0;i<o.geometry.attributes.position.count;i++){
     o.getVertexPosition(i,pt)
     bounds.expandByPoint(pt.applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse))
    }
   })
   const c=bounds.getCenter(new T.Vector3()),s=bounds.getSize(new T.Vector3())
   if(!Number.isFinite(s.x)||Math.max(s.x,s.y)<.25)throw Error('크기 오류 '+id)
   const d=Math.max(s.y,s.x*h/w)*.54
   Object.assign(camera,{top:c.y+d,bottom:c.y-d,left:c.x-d*w/h,right:c.x+d*w/h})
   camera.updateProjectionMatrix()
   renderer.render(scene,camera)
   const x=count%10*w,y=Math.floor(count/10)*h
   ctx.drawImage(renderer.domElement,x,y)
   const pixels=ctx.getImageData(x,y,w,h).data
   if(pixels.filter((a,i)=>i%4===3&&a>50).length<230)throw Error('빈 그림 '+id)
   count++
   tank.add(root)
  }
  const disposed=new Set()
  tank.traverse(o=>{
   for(const v of [o.geometry,o.material?.map,o.material])if(v&&!disposed.has(v)){disposed.add(v);v.dispose()}
  })
 }
 renderer.dispose()
 return {url:canvas.toDataURL('image/webp',.93),count}
}
