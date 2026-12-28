import * as T from 'three'
import {light,modelLibrary} from './load.js'
window.tiles=async (data,metadata)=>{
 const lib=modelLibrary(data)
 const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
 renderer.setSize(480,400);renderer.setClearColor(0,0)
 const scene=new T.Scene(),cam=new T.OrthographicCamera(-1.2,1.2,1,-1,.1,52)
 const group=new T.Group()
 scene.add(group);light(scene)
 let items={}
 for(const [i,m]of metadata.entries()){
  const tree=i<4
  const angle=[.61,1.07,.72,.41,.66,1.24,.51,1.15][i]
  const a=Math.PI/4,e=(tree?34:42)*Math.PI/180
  group.rotation.y=angle
  const bounds=lib.bounds(m.key)
  const target=bounds.getCenter(new T.Vector3()).applyAxisAngle(new T.Vector3(0,1,0),angle)
  const extent=bounds.getSize(new T.Vector3())
  cam.position.set(Math.sin(a)*Math.cos(e),Math.sin(e),Math.cos(a)*Math.cos(e)).multiplyScalar(15).add(target)
  cam.lookAt(target);cam.zoom=tree?1.73/Math.max(m.height,extent.x*.82):1.21;cam.updateProjectionMatrix()
  for(const mode of ['raw','plain','d']){
   group.clear()
   const parts=await lib.load(m.key,mode)
   for(const p of parts)if(mode!=='plain'||!p.leaf)group.add(new T.Mesh(p.geometry,p.material))
   renderer.render(scene,cam)
   items[m.key+'-'+mode]=renderer.domElement.toDataURL('image/webp',.95).split(',')[1]
  }
 }
 return items
}
