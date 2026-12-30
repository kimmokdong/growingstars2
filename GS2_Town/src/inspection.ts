import * as T from 'three'
import {disposeAll,clamp} from './activities/art'

export interface Sample{
 id:string;name:string;group:string;source:string;notes:string
 create:()=>T.Object3D|Promise<T.Object3D>
}
export const release=(o:T.Object3D)=>{
 o.removeFromParent()
 const clean=o.userData.assetDispose
 if(clean)clean()
 else disposeAll(o)
}
const round=(x:number)=>Math.round(x*10000)/10000
const array=(v:T.Vector3)=>v.toArray().map(round)
// 선택 부위마다 시선을 맞추되 같은 부위 안에서는 카메라를 고정한다.
const studies:Record<string,[number,number,number,number]>={
 face:[.424,.323,0,.045],eyes:[.245,.321,.015,.049],brows:[.273,.356,.045,.055],
 nose:[.277,.286,.668,.04],mouth:[.268,.263,.136,.026],hair:[.482,.29,.424,.106],
 expression:[.403,.323,.08,.035],top:[.581,.077,.4,.104],bottom:[.446,-.137,.19,.086],
 shoes:[.311,-.382,.575,.193],bag:[.663,.033,.348,.146]
}
const study=(a:Sample)=>a.id.startsWith('av-')?studies[a.id.split('-')[1]]:undefined
export const isDetail=(a:Sample)=>Boolean(study(a))
export function analyze(a:Sample,o:T.Object3D){
 const m=o.userData.school??o.userData,av=a.id.startsWith('av-'),school=a.id.startsWith('school-')
 const maps=new Set<T.Texture>(),surfaces=new Set<T.Material>(),geom=new Set<T.BufferGeometry>()
 let meshes=0,bones=0,count=0,triangles=0
 const box=new T.Box3()
 o.updateMatrixWorld(true)
 o.traverseVisible(v=>{
   if(v instanceof T.Bone)bones++
   if(!(v instanceof T.Mesh))return
   const mesh=v as T.Mesh
   const g=mesh.geometry
   if(!g.attributes.position?.count)throw Error('정점이 없는 메시가 있습니다.')
   meshes++
   geom.add(g)
   if(!v.matrixWorld.elements.every(Number.isFinite))throw Error('유효하지 않은 회전 또는 크기')
   for(const mat of Array.isArray(mesh.material)?mesh.material:[mesh.material]){
     surfaces.add(mat)
     for(const u of Object.values(mat)){
       if(u instanceof T.Texture)maps.add(u)
     }
   }
   const n=v instanceof T.InstancedMesh?v.count:1
   count+=n
   if(n===0)return
   const total=g.index?.count??g.attributes.position.count
   triangles+=Math.floor(Math.min(total-g.drawRange.start,g.drawRange.count)/3)*n
   if(v instanceof T.SkinnedMesh||v instanceof T.InstancedMesh){
     v.computeBoundingBox()
     if(v.boundingBox)box.union(v.boundingBox.clone().applyMatrix4(v.matrixWorld))
   }else{
     g.computeBoundingBox()
     box.union(g.boundingBox!.clone().applyMatrix4(v.matrixWorld))
   }
 })
 const size=box.getSize(new T.Vector3()),center=box.getCenter(new T.Vector3())
 if(!size.toArray().every(Number.isFinite)||size.length()<.001||!triangles)throw Error('크기 또는 삼각형 수가 올바르지 않습니다.')
 const sockets=(m.sockets??[]) as {name:string;xyz:number[]}[]
 const module=av?a.source:school?'src/school/'+m.module+'.ts':m.module
 const license=m.license??(a.source.includes('dogfooter')?'dogfooter · 프로젝트 사용·변형 허용 · 출처 표기 · AI 학습 금지':a.source.includes('OpenStreetMap')?'지도 도형 ODbL · 입면 자체 제작':'그로잉스타즈 2 자체 제작')
 const attach=m.attachment??(av?'머리 · 손 · 등 · 발':sockets.length?sockets.map(p=>p.name).join(', '):'별도 소켓 없음')
 const info={
  id:a.id,group:a.group,name:a.name,notes:a.notes,module,
  source:av?'그로잉스타즈 2 · 자체 제작':a.source,license,
  thumbnail:'/catalog/'+a.id+'.webp',units:'m',up:'+Y',front:'+Z',size:array(size),
  pivot:m.pivot??'학생 발밑 중심',origin:[0,0,0],collision:m.collision??'학생 이동과 공용 원형',
  attachment:attach,sockets:sockets.map(p=>({name:p.name,xyz:p.xyz.map(round)})),
  lod:m.lod??'편집, 월드, 원거리 3단계',usage:m.usage??(av?'학생 리그 견본':a.notes.includes('미배치')?'교체 견본':'월드 제작 견본'),
  meshes,bones,count,geometries:geom.size,triangles,materials:surfaces.size,
  materialTypes:[...new Set([...surfaces].map(m=>m.type))],textures:maps.size,
  texels:[...maps].reduce((sum,u)=>sum+((u.image as any)?.width??0)*((u.image as any)?.height??0),0)
 }
 return {size,center,box,info}
}
export type Analysis=ReturnType<typeof analyze>
export type Details=Analysis['info']
export type Record3D=Details&{views:number[];footprint:number[];pixels:number;calls:number;visibleTriangles:number;status:string;hash:string}
export class Inspector{
 private scene=new T.Scene()
 private cam=new T.OrthographicCamera(-1,1,1,-1,.0001,2000)
 private gfx:T.WebGLRenderer
 private current?:T.Object3D
 private metrics?:Analysis
 private selected?:Sample
 private pins=new T.Group()
 private border?:T.Box3Helper
 private anchor=new T.Group()
 private vector=new T.Vector3()
 private request=0
 private spinning=false
 private verify=false
 private handles=false
 private width=1
 private height=1
 private compact=false
 zoom=1
 yaw=.47
 pitch=.29
 constructor(readonly canvas:HTMLCanvasElement,audit=false){
   this.verify=audit
   this.gfx=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:audit,powerPreference:'high-performance'})
   this.gfx.setPixelRatio(audit?1:Math.min(2,devicePixelRatio))
   const sun=new T.DirectionalLight(0xffecd8,1.88)
   sun.position.set(-4,7,6)
   const fill=new T.DirectionalLight(0xe9faff,.87)
   fill.position.set(6,3,-4)
   this.scene.add(new T.HemisphereLight(0xfffdf6,0xffdebb,1.92),sun,fill,this.anchor)
 }
 resize(w:number,h:number){
   this.width=Math.max(1,w|0);this.height=Math.max(1,h|0)
   this.gfx.setSize(this.width,this.height,false);this.draw()
 }
 drop(){
   if(this.current)release(this.current)
   if(this.border){this.border.removeFromParent();this.border.dispose();this.border=undefined}
   disposeAll(this.pins);this.pins=new T.Group()
   this.current=undefined;this.metrics=undefined;this.selected=undefined
 }
 set(a:Sample,model:T.Object3D){
   this.drop()
   this.current=model
   this.metrics=analyze(a,model);this.anchor.add(model);this.selected=a
   const {box,size,info}=this.metrics
   if(!this.verify){
     const side=size.length()
     this.border=new T.Box3Helper(box,0x407c70)
     this.scene.add(this.border,this.pins)
     for(const [index,p]of [[0,0,0],...info.sockets.map(s=>s.xyz)].entries()){
       const ball=new T.Mesh(new T.SphereGeometry(side*(index?.012:.017),14,10),
        new T.MeshBasicMaterial({color:index?0xff7b36:0x028f68,transparent:true,depthTest:false}))
       ball.renderOrder=50;ball.position.set(p[0],p[1],p[2]);this.pins.add(ball)
     }
   }
   this.reset()
   return info
 }
 reset(){
   if(!this.selected)return
   const a=this.selected
   const frame=study(a)
   this.zoom=1;this.compact=!!frame
   this.yaw=frame?frame[2]:a.id.startsWith('av-')?.26:.58
   this.pitch=frame?frame[3]:a.id.startsWith('av-')?.111:/박자|발판|비법|포장|보도|바닥|다리|나비$|모험 공책/.test(a.name)?.824:.394
   if(a.id.startsWith('town-set-')){this.yaw=.28;this.pitch=.695}
   if(a.id==='action-notebook'){this.yaw=.32;this.pitch=.16}
   this.draw()
 }
 bounds(v:boolean){this.handles=v;this.draw()}
 change(x:number,y:number,z=1){
   this.yaw+=x;this.pitch=clamp(this.pitch+y,-1.38,1.49);this.zoom=clamp(this.zoom*z,.58,3.1);this.draw()
 }
 full(){this.compact=false;this.zoom=1;this.draw()}
 rotate(v:boolean){
   if(v===this.spinning)return
   this.spinning=v
   let last=performance.now()
   const frame=(t:number)=>{
     this.yaw+=Math.min(.06,(t-last)/1000)*.58
     last=t;this.draw()
     this.request=requestAnimationFrame(frame)
   }
   if(v)this.request=requestAnimationFrame(frame)
   else cancelAnimationFrame(this.request)
 }
 draw(){
   const item=this.metrics
   if(!item)return
   const {size:s,center:c}=item
   const w=this.width/this.height,a=Math.cos(this.yaw),b=Math.sin(this.yaw),h=Math.sin(this.pitch),q=Math.cos(this.pitch)
   const sideways=Math.abs(s.x*a)+Math.abs(s.z*b)
   const up=s.y*q+Math.abs(s.x*b*h)+Math.abs(s.z*a*h)
   const length=s.length()
   const frame=this.compact&&this.selected?study(this.selected):undefined
   const d=frame?s.y*frame[0]*Math.max(1,1.11/w):Math.max(up,sideways/w)*(this.verify?1.086:1.138)
   const k=.5*d/this.zoom
   this.cam.left=-w*k;this.cam.right=w*k;this.cam.top=k;this.cam.bottom=-k
   this.vector.copy(c)
   if(frame)this.vector.y+=s.y*frame[1]
   this.cam.position.set(b*q,h,a*q).multiplyScalar(length*2).add(this.vector)
   this.cam.lookAt(this.vector)
   this.cam.near=.01*length;this.cam.far=4*length;this.cam.updateProjectionMatrix()
   this.pins.visible=this.handles
   if(this.border)this.border.visible=this.handles
   this.gfx.render(this.scene,this.cam)
 }
 measure(){
   const stats=this.gfx.info.render
   return {calls:stats.calls,visibleTriangles:stats.triangles}
 }
 inspect(){
   if(!this.metrics||!this.verify)throw Error('검사 모드가 아닙니다.')
   const g=this.gfx.getContext(),rgba=new Uint8Array(this.width*this.height*4)
   const sample=()=>{
    g.readPixels(0,0,this.width,this.height,g.RGBA,g.UNSIGNED_BYTE,rgba)
    let area=0
    for(let i=3;i<rgba.length;i+=4)if(rgba[i]>35)area++
    return area
   }
   this.reset()
   this.draw()
   const pixels=sample()
   // 전시판에서 한 점으로 크게 보는 12종은 제작 시에만 원본 모델을 3배로 렌더한다.
   // 네 방향 면적·비용 검사는 모든 견본에 동일한 252×218 기준을 쓴다.
   const large=/^(action-(net-(butterfly|stag)|crumple)|creature-.+|fish-.+)$/.test(this.metrics.info.id)
   if(large){this.gfx.setPixelRatio(3);this.draw()}
   const thumb=this.canvas.toDataURL('image/webp',.9)
   if(large)this.gfx.setPixelRatio(1)
   this.full()
   const views=[],footprint=[]
   let calls=0,visibleTriangles=0
   for(const yaw of [.16,Math.PI*.5+.16,Math.PI+.16,Math.PI*1.5+.16]){
     this.yaw=yaw;this.draw()
     const m=this.measure()
     calls=Math.max(calls,m.calls);visibleTriangles=Math.max(visibleTriangles,m.visibleTriangles)
     views.push(m.visibleTriangles);footprint.push(sample())
   }
   const info=this.metrics.info
   this.drop();this.gfx.render(this.scene,this.cam)
   const memory={...this.gfx.info.memory}
   return {info:{...info,views,footprint,pixels,calls,visibleTriangles},thumb,memory}
 }
}
