import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {specimenFiles} from './meadowSources.ts'
import type {MeadowCard} from './meadowTypes.ts'
import type {Life} from './ecology.ts'

export function joints(card:MeadowCard){
 return {card,legs:new T.Vector4(0,0,0,0),feelers:new T.Vector4(0,0,0,0),wings:new T.Vector4(0,0,0,0),height:0}
}
type Joints=ReturnType<typeof joints>
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const {PI,abs,max}=Math
// --axes의 위·옆 정투영을 기준으로 원본마다 다른 축을 머리 +X, 등 +Y로 맞춘다.
const right=new Set('07215be5 24e49a42 7b2b1df0 b13a625c f2d648e6 15790094'.split(' '))
const back=new Set('20a41658 94294868 e6cf4080 e658ed42 c21d4ecd'.split(' '))
const high=new Set('4119ac29 dcd767af 2671fc15'.split(' '))
const front=new Set(['242c1dd3','9b46e546'])
function align(card:MeadowCard,model:T.Group){
 const key=card.id.replace(/^ff-/,'')
 const y=right.has(key)?0:back.has(key)||high.has(key)?-PI/2:front.has(key)?PI/2:PI
 const x=high.has(key)?-PI/2:0
 const rotation=new T.Matrix4().makeRotationFromEuler(new T.Euler(x,y,0,'YXZ'))
 const bounds=new T.Box3()
 model.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  o.geometry.applyMatrix4(rotation)
  o.geometry.computeBoundingBox()
  bounds.union(o.geometry.boundingBox!)
 })
 const center=bounds.getCenter(new T.Vector3())
 model.traverse(o=>{
  if(o instanceof T.Mesh)o.geometry.translate(-center.x,-center.y,-center.z)
 })
 return bounds.getSize(new T.Vector3())
}

// 원본의 같은 정점에 같은 가중치를 주어 UV 경계도 함께 움직인다.
// x는 좌우 교대 보행, y는 더듬이, z는 날개, w는 앞발(+)/뒷발(-)의 영향이다.
function masks(mesh:T.Mesh,size:T.Vector3,c:MeadowCard){
 const g=mesh.geometry,p=g.getAttribute('position')
 const weights=new Float32Array(4*p.count)
 const {kind,move,id}=c
 const winged=c.beat>0,wide=kind==='butterfly'||kind==='moth'||(kind==='dragon'||kind==='cicada')&&winged
 const long=/하늘소/.test(c.name)||kind==='cricket'
 const slim=['mantis','hopper','dragon','stick','cricket'].includes(kind)||move==='skate'||id==='ff-fadf83bb'
 const thick=kind==='beetle'&&!long||kind==='weevil'||kind==='bug'&&!slim
 const r=wide?.068:slim?.087:thick?.29:long?.137:.177
 const ramp=(a:number,b:number,t:number)=>T.MathUtils.smoothstep(t,a,b)
 for(let i=0;i<p.count;i++){
  const x=p.getX(i)/size.x,y=p.getY(i)/size.y,z=p.getZ(i)/size.z,d=abs(z)
  const side=z>0?1:-1,out=ramp(r*.72,r*1.19,d),low=1-ramp(-.39,-.03,y)
  const tip=ramp(.28,.48,x)*ramp(.024,.105,d)
  const antenna=wide?tip*(1-ramp(.035,.12,d)):kind==='dragon'||kind==='cicada'||move==='swim'?0:long?
   max(tip,ramp(.145,.33,d)*ramp(-.06,.22,y)):tip*(1-low)*(thick?ramp(.09,.23,d):1)
  let wing=0
  if(wide)wing=ramp(.032,.104,d)*(1-antenna)*(kind==='dragon'?ramp(-.22,.04,y):1)
  else if(winged||kind==='cricket'&&move==='signal'){
   wing=ramp(.05,.24,d)*ramp(-.07,.13,y)*(1-ramp(.04,.27,x))
   if(id==='ff-242c1dd3')wing=ramp(.18,.34,d)*ramp(-.08,.11,y)
  }
  const front=ramp(.04,.19,x),hind=1-ramp(-.24,-.045,x)
  const foot=max(out*(.56+.44*low),low*ramp(r*.35,r*.89,d))*(1-antenna)*(1-wing)
  weights.set([foot*side*(2*(front+hind)-1),antenna,wing,foot*(front-hind)],4*i)
 }
 g.setAttribute('limb',new T.BufferAttribute(weights,4))
}

// 정점 좌표는 GPU에서만 움직인다. 배, 앞다리, 뒷다리, 좌우 더듬이를 서로 다른 속도로 제어한다.
const transform=`
 vec3 q=position/sizeOfBug;
 float sideOfBug=sign(q.z);
 float turn=-sideOfBug*limb.z*(flap.x+flap.y*sideOfBug+flap.z*q.x);
 float co=cos(turn),si=sin(turn);
 mat2 beat=mat2(co,si,-si,co);
 vec2 pivot=vec2(flap.w,sideOfBug*.036*sizeOfBug.z);
 transformed.yz=pivot+beat*(transformed.yz-pivot);
 transformed.x+=strides.x*limb.x+strides.z*max(0.,limb.w)+strides.w*max(0.,-limb.w);
 transformed.y+=max(0.,strides.y*limb.x)+abs(strides.z)*.27*max(0.,limb.w);
 transformed.z+=sideOfBug*strides.w*min(0.,limb.w)*.57;
 transformed.z+=limb.y*(q.z<0.?senses.x:senses.y);
 transformed.y+=limb.y*senses.z+senses.w*smoothstep(.0,.42,-q.x)*(1.-limb.z);
`
function attach(mesh:T.Mesh,rig:Joints,size:T.Vector3){
 if(!mesh.geometry.hasAttribute('limb'))masks(mesh,size,rig.card)
 const mat=mesh.material as T.MeshStandardMaterial|T.MeshBasicMaterial
 // 촬영된 조명은 약하게 남기고 숲의 방향광과 반사광을 받는다.
 const m=mat instanceof T.MeshBasicMaterial?new T.MeshStandardMaterial({
   map:mat.map,color:mat.color,emissiveMap:mat.map,emissive:new T.Color(.28,.28,.28),
   side:mat.side,transparent:mat.transparent,opacity:mat.opacity,alphaTest:mat.alphaTest,
   metalness:.025,roughness:rig.card.kind==='beetle'?.53:.72
  }):mat
 if(m!==mat){mesh.material=m;mat.dispose()}
 // 밝은 날개와 벌의 잔털은 직사광선에서도 원본 무늬가 보이도록 조정한다.
 if(rig.card.id==='ff-e658ed42'||rig.card.id==='ff-242c1dd3'){
  m.color.multiplyScalar(rig.card.kind==='bee'?.73:.64)
  m.roughness=.77
 }
 if(['submerge','swim'].includes(rig.card.move)){
  m.color.multiply(new T.Color(.53,.69,.75))
  m.roughness=.69
 }
 m.metalness=Math.min(.25,m.metalness)
 if(rig.card.id==='orchid-mantis'){
  // 흰 꽃잎과 겹쳐도 넓적한 다리와 마디가 구별되도록 직사광선의 흰색 포화를 줄인다.
  m.color.multiply(new T.Color(.68,.45,.49))
  m.roughness=.65
 }
 if(rig.card.id==='ff-215c74ff'&&m.name==='Fluegel'){
  m.transparent=true;m.depthWrite=false;m.opacity=.53
  m.color.multiply(new T.Color(.51,.55,.58))
 }
 if(rig.card.id==='ff-21dfbdeb'){
  m.color.multiplyScalar(.74)
  m.roughness=.47;m.metalness=.13
 }
 if(rig.card.id==='ff-f40560b6'||rig.card.id==='ff-ed5b0587'){
  const shell=rig.card.kind==='beetle'
  m.roughness=shell?.31:.57
  m.metalness=shell?.41:.14
 }
 const sheen=rig.card.id==='ff-ed5b0587'?'morpho':rig.card.id==='ff-f40560b6'?'rainbow':''
 m.onBeforeCompile=s=>{
  if(sheen)s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   float glancing=pow(saturate(1.-abs(dot(normal,normalize(vViewPosition)))),1.4);
   diffuseColor.rgb*=mix(vec3(1.),${sheen==='morpho'?'vec3(1.23,.54,.85)':'vec3(1.42,.68,1.16)'},glancing);`)
  Object.assign(s.uniforms,{flap:{value:rig.wings},strides:{value:rig.legs},senses:{value:rig.feelers},sizeOfBug:{value:size}})
  s.vertexShader='attribute vec4 limb; uniform vec4 flap,strides,senses; uniform vec3 sizeOfBug;\n'+s.vertexShader
   .replace('#include <beginnormal_vertex>',`#include <beginnormal_vertex>
    float angle=-sign(position.z)*limb.z*(flap.x+flap.y*sign(position.z)+flap.z*position.x/sizeOfBug.x);
    objectNormal.yz=mat2(cos(angle),sin(angle),-sin(angle),cos(angle))*objectNormal.yz;`)
   .replace('#include <begin_vertex>','#include <begin_vertex>\n'+transform)
 }
 m.customProgramCacheKey=()=>'meadow-v2'+sheen
 mesh.frustumCulled=false
 mesh.receiveShadow=true
 // 햇빛을 받는 다리와 날개가 움직인 위치에 그대로 그림자를 드리운다.
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:m.map,alphaTest:Math.max(.26,m.alphaTest),side:m.side})
 depth.onBeforeCompile=m.onBeforeCompile
 depth.customProgramCacheKey=()=>'meadow-shadow'
 mesh.customDepthMaterial=depth
 mesh.castShadow=true
 m.addEventListener('dispose',()=>depth.dispose())
}
async function read(file:string,signal:AbortSignal){
 const embedded=document.getElementById('insect-'+file)?.textContent
 if(embedded){
  const bytes=atob(embedded),data=new Uint8Array(bytes.length)
  for(let i=0;i<bytes.length;i++)data[i]=bytes.charCodeAt(i)
  return data.buffer
 }
 const response=await fetch(import.meta.env.BASE_URL+'insects/'+file+'.glb',{signal})
 if(!response.ok)throw Error('표본 읽기 실패 '+response.status)
 return response.arrayBuffer()
}
function discard(group:T.Group){
 group.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  o.geometry.dispose()
  for(const v of Object.values(o.material))if(v instanceof T.Texture)v.dispose()
  o.material.dispose()
 })
}
export async function loadInsects(actors:Life['actors'],signal:AbortSignal){
 const failed:string[]=[]
 const groups=new Map<string,T.Group[]>()
 for(const {root} of actors){
  const rig=root.userData.joints as Joints|undefined
  if(!rig||root.userData.loaded)continue
  const id=rig.card.id
  const roots=groups.get(id)??[]
  roots.push(root)
  groups.set(id,roots)
 }
 await Promise.all([...groups].map(async([id,roots])=>{
  let group:T.Group|undefined
  try{
   const data=await read(specimenFiles[id],signal)
   if(signal.aborted)return
   group=(await loader.parseAsync(data,'')).scene
   if(signal.aborted){discard(group);return}
   const size=align(roots[0].userData.joints.card,group)
   // 같은 종의 정점과 사진은 공유하고, 날개·더듬이·다리의 관절과 재질만 개체별로 둔다.
   for(let i=roots.length-1;i>=0;i--){
    const root=roots[i],rig=root.userData.joints as Joints
    const model=i?group.clone():group
    rig.height=size.y/2
    model.traverse(o=>{
     if(!(o instanceof T.Mesh))return
     if(i)o.material=o.material.clone()
     attach(o,rig,size)
     if(root.userData.resident){
      const tint=[0xffffff,0xe3ebff,0xffe8cd,0xe1ffdf][root.userData.pattern]??0xffffff
      o.material.color.multiply(new T.Color(tint))
     }
    })
    model.name='곤충 표본 · '+rig.card.name
    root.add(model)
    root.userData.loaded=id
   }
  }catch(err){
   if(group)discard(group)
   if(!signal.aborted){failed.push(id);console.warn(id,err)}
  }
 }))
 return failed
}
