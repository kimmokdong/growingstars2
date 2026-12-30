import * as T from 'three'
import {disposeAll} from '../activities/art.ts'

// 화면에 등장한 종만 읽는다. 정점당 8바이트(좌표·색·날개·다리), 삼각형당 6바이트.
const cache=new Map<string,Promise<ArrayBuffer>>()
function read(id:string){
 let pending=cache.get(id)
 if(!pending){
  pending=fetch('/wild/'+id+'.bin').then(res=>{
   if(!res.ok)throw Error(String(res.status))
   return res.arrayBuffer()
  }).catch(e=>{cache.delete(id);throw e})
  cache.set(id,pending)
 }
 return pending
}

export function wildModel(id:string,name:string,size:number,fish:boolean,pattern=0){
 const root=new T.Group()
 root.name=name
 const shape=new T.Group()
 root.add(shape)
 let disposed=false,weights:number[]|undefined
 const shade=[0xffffff,0xf2f4ff,0xffedcb,0xe1ffed][pattern]
 const placeholder=new T.Mesh(new T.IcosahedronGeometry(size*.11,1),new T.MeshStandardMaterial({color:fish?0x86abba:0x76543f}))
 placeholder.scale.z=2.3
 shape.add(placeholder)
 const ready=typeof window==='undefined'?undefined:read(id).then(bytes=>{
  if(disposed)return
  const n=new Uint16Array(bytes,0,1)[0],data=new Uint8Array(bytes,2,n*8)
  const faces=new Uint16Array(bytes,2+n*8)
  const v=new Float32Array(3*n),color=new Float32Array(3*n),a=new Float32Array(3*n),b=new Float32Array(3*n)
  const c=new T.Color()
  for(let i=0;i<n;i++){
   const k=i*8,x=data[k]/255-.5,y=data[k+1]/255-.5,z=data[k+2]/255-.5
   const flap=data[k+6]/255,step=data[k+7]/127.5-1
   const j=3*i
   v[j]=x;v[j+1]=y;v[j+2]=z
   c.setRGB(data[k+3]/255,data[k+4]/255,data[k+5]/255,T.SRGBColorSpace).multiplyScalar(1.16).toArray(color,j)
   if(fish){
    const tail=Math.max(0,.19-(id==='horse'?y:z)),phase=5*z
    const bend=(id==='ray'?Math.abs(x)*.33:tail*tail*.29)
    const axis=id==='ray'||id==='oliveFlounder'?1:0
    a[j+axis]=bend*Math.cos(phase);b[j+axis]=bend*Math.sin(phase)
   }else{
    a[j]=-x*.33*flap;a[j+1]=Math.abs(x)*.74*flap
    b[j+2]=.04*step;b[j+1]=.016*step
   }
  }
  const g=new T.BufferGeometry()
  const attr=(array:Float32Array)=>new T.BufferAttribute(array,3)
  g.setIndex(new T.BufferAttribute(faces,1))
  g.setAttribute('position',attr(v));g.setAttribute('color',attr(color))
  g.computeVertexNormals()
  g.morphTargetsRelative=true;g.morphAttributes.position=[attr(a),attr(b)]
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,color:shade,roughness:.63,side:T.DoubleSide}))
  mesh.scale.setScalar(size)
  weights=mesh.morphTargetInfluences
  disposeAll(placeholder)
  shape.add(mesh)
  root.userData.loaded=id
 }).catch(e=>{if(!disposed)console.warn('야외 모형 불러오기 실패',id,e)})
 function animate(t:number,power:number){
  if(!weights)return
  weights[0]=fish?Math.sin(t)*power:(.5+.5*Math.sin(t))*power
  weights[1]=Math.cos(t)*power
 }
 return {root,shape,ready,animate,dispose(){disposed=true;disposeAll(root)}}
}
