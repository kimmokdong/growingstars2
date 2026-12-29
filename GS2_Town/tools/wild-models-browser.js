import * as T from 'three'
import {MeshoptSimplifier} from 'meshoptimizer'
import {joints,loadInsects} from '../src/field/terrarium/meadowRig.ts'
import {rig,loadFish} from '../src/field/terrarium/fishRig.ts'

// 도감의 축 보정·날개 가중치를 그대로 사용한다. 등 +Y, 머리 +Z, 최장축 1.
export async function convert(card,fish){
 await MeshoptSimplifier.ready
 const root=new T.Group()
 if(fish)rig(root,card.asset)
 else root.userData.joints=joints(card)
 const failed=await (fish?loadFish:loadInsects)([{root}],new AbortController().signal)
 if(failed.length)throw Error(card.name+' 원본을 읽을 수 없어요.')
 const bounds=new T.Box3(),meshes=[]
 let total=0
 root.traverse(o=>{
  if(!o.isMesh)return
  const g=o.geometry
  g.computeBoundingBox()
  bounds.union(g.boundingBox)
  meshes.push(o)
  total+=g.index?.count??g.attributes.position.count
 })
 const center=bounds.getCenter(new T.Vector3()),scale=1/Math.max(...bounds.getSize(new T.Vector3()).toArray())
 const bytes=[],indices=[],pos=new T.Vector3(),uv=new T.Vector2(),color=new T.Color()
 const byte=v=>Math.max(0,Math.min(255,Math.round(255*v)))
 for(const {geometry:g,material:m} of meshes){
  const {position:p,uv:coords,color:rgb,limb}=g.attributes
  const map=m.map,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
  if(map){
   canvas.width=map.image.width;canvas.height=map.image.height
   ctx.drawImage(map.image,0,0)
   map.updateMatrix()
  }
  const {width:w,height:h}=canvas,tex=ctx.getImageData(0,0,w,h).data
  const src=g.index?Uint32Array.from(g.index.array):Uint32Array.from({length:p.count},(_,i)=>i)
  const target=Math.max(12,Math.floor((fish?980:1480)*src.length/total))*3
  const xyz=new Float32Array(p.count*3)
  for(let i=0;i<p.count;i++)pos.fromBufferAttribute(p,i).toArray(xyz,3*i)
  const [simple]=MeshoptSimplifier.simplify(src,xyz,3,Math.min(target,src.length),.12,['Prune','Permissive'])
  const remap=new Map()
  for(const i of simple){
   if(!remap.has(i)){
    pos.fromBufferAttribute(p,i).sub(center).multiplyScalar(scale)
    color.copy(m.color)
    if(rgb)color.multiply(new T.Color().fromBufferAttribute(rgb,i))
    if(map&&coords){
     map.transformUv(uv.fromBufferAttribute(coords,i))
     const j=4*(Math.min(w-1,Math.floor(uv.x*w))+w*Math.min(h-1,Math.floor(uv.y*h)))
     color.multiply(new T.Color().setRGB(tex[j]/255,tex[j+1]/255,tex[j+2]/255,T.SRGBColorSpace))
    }
    color.convertLinearToSRGB()
    remap.set(i,bytes.length/8)
    bytes.push(byte(.5-pos.z),byte(.5+pos.y),byte(.5+pos.x),byte(color.r),byte(color.g),byte(color.b),byte(limb?.getZ(i)??0),byte(.5+.5*(limb?.getX(i)??0)))
   }
   indices.push(remap.get(i))
  }
  g.dispose();map?.dispose();m.dispose()
 }
 if(!indices.length||bytes.length/8>65535)throw Error(card.name+' 변환 실패')
 const out=new Uint8Array(2+bytes.length+indices.length*2)
 new Uint16Array(out.buffer,0,1)[0]=bytes.length/8
 out.set(bytes,2)
 new Uint16Array(out.buffer,2+bytes.length).set(indices)
 let binary=''
 for(const n of out)binary+=String.fromCharCode(n)
 return btoa(binary)
}
