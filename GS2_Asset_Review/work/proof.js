import * as T from 'three'
import {modelLibrary,light} from './load.js'
window.test=async(data,meta,angle)=>{
 document.body.style='margin:0;background:#e8ebdc;display:grid;grid-template-columns:repeat(4,1fr);'
 const lib=modelLibrary(data),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
 r.setSize(312,293);r.setClearColor(0xeeeeee,0)
 const scene=new T.Scene()
 light(scene)
 const cam=new T.OrthographicCamera(-1,1,.94,-.94,.05,37)
 const group=new T.Group();scene.add(group)
 for(const subset of [meta.slice(0,4),meta.slice(4)]){
  for(const mode of (subset[0].kind==='tree'?['raw','plain','d']:['raw','d'])){
   for(const [j,m] of subset.entries()){
    group.clear();group.rotation.set(0,0,0)
    const parts=await lib.load(m.key,mode)
    for(const p of parts)if(mode!=='plain'||!p.leaf)group.add(new T.Mesh(p.geometry,p.material))
    const bounds=new T.Box3().setFromObject(group),at=bounds.getCenter(new T.Vector3()),s=bounds.getSize(new T.Vector3())
    const theta=Math.PI/4,phi=angle*Math.PI/180
    cam.position.set(Math.sin(theta)*Math.cos(phi),Math.sin(phi),Math.cos(theta)*Math.cos(phi)).multiplyScalar(12).add(at)
    cam.lookAt(at)
    cam.zoom=m.kind==='tree'?1.54/Math.max(m.height,s.x):1.17
    cam.updateProjectionMatrix()
    group.rotation.y=[.39,1.27,.27,1.06][j]
    r.render(scene,cam)
    let img=new Image()
    img.src=r.domElement.toDataURL();img.width=312;img.height=293
    document.body.append(img)
   }
  }
 }
 await Promise.all([...document.images].map(i=>i.decode()))
}
