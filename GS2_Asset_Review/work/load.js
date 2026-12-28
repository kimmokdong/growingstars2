import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
const loader=new GLTFLoader()
function decode(s){
 const b=atob(s),a=new Uint8Array(b.length)
 for(let i=0;i<a.length;i++)a[i]=b.charCodeAt(i)
 return a.buffer
}
export function modelLibrary(data){
 const available=new Map(),texCache=new Map(),matCache=new Map()
 const load=(key,mode='d')=>{
  if(mode==='plain')mode='d'
  const id=key+'-'+mode
  if(!available.has(id))available.set(id,(async()=>{
   const {scene}=await loader.parseAsync(decode(data[key][mode]),'')
   scene.updateMatrixWorld(true)
   const parts=[]
   scene.traverse(o=>{
     if(!o.isMesh)return
     const leaf=o.name==='leaf_cards'||o.material.name==='GS2_Leaf256'
     const g=o.geometry
     if(!o.matrixWorld.equals(new T.Matrix4()))g.applyMatrix4(o.matrixWorld)
     g.computeBoundingBox();g.computeBoundingSphere()
     let material=o.material
     if(mode!=='raw'){
       const type=leaf?'leaf':material.name==='GS2_Grain128'?'base':material.name
       if(!matCache.has(type)){
         const map=material.map
         map.wrapS=map.wrapT=T.ClampToEdgeWrapping;map.needsUpdate=true
         map.colorSpace=T.SRGBColorSpace
         const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,map,alphaTest:leaf?.48:0})
         mat.name=type
         // 분기한 잎의 가장자리에 흰 점이 생기지 않도록 불투명 컷아웃으로 한 번만 그린다.
         if(leaf)mat.alphaToCoverage=false
         texCache.set(type,map);matCache.set(type,mat)
       } else if(material.map!==texCache.get(type)){material.map.image?.close?.();material.map.dispose()}
       material.dispose()
       material=matCache.get(type)
     }else{
       // 원본 단일 색 지도와 원래 재질 색을 유지한다.
       const mat=new T.MeshLambertMaterial({color:material.color,side:material.side,map:material.map,vertexColors:!!g.attributes.color})
       material.dispose();material=mat
     }
     parts.push({geometry:g,material,leaf,triangles:(g.index?.count||g.attributes.position.count)/3})
   })
   return parts
  })())
  return available.get(id)
 }
 function bounds(key){
   const b=data[key].bounds
   return new T.Box3(new T.Vector3(...b.min),new T.Vector3(...b.max))
 }
 return {load,available,texCache,bounds}
}
export function light(scene){
 const hemi=new T.HemisphereLight(0xe8f4ff,0xc6cec9,1.92),sun=new T.DirectionalLight(0xfff0cf,1.82)
 sun.position.set(-4.75,14,6.9);sun.target.position.set(-1.2,0,0)
 scene.add(sun,sun.target,hemi)
 return sun
}
