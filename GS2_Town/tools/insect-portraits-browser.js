import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {canopyZones} from '../src/field/terrarium/canopy.ts'
import {insectLife} from '../src/field/terrarium/insectLife.ts'
import {loadInsects} from '../src/field/terrarium/meadowRig.ts'

const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,alpha:true})
const scene=new T.Scene()
const sun=new T.DirectionalLight(0xfff5dd,2.1)
sun.position.set(2,4,3)
scene.add(new T.HemisphereLight(0xfffffe,0xe4eeff,2.05),sun)
const camera=new T.OrthographicCamera(-.56,.56,.56,-.56,.05,20)
function release(root){
 root.removeFromParent()
 const used=new Set()
 root.traverse(o=>{
  if(o.geometry)used.add(o.geometry)
  for(const m of [].concat(o.material??[])){
   for(const v of Object.values(m))if(v?.isTexture)used.add(v)
   used.add(m)
  }
 })
 for(const item of used)item.dispose()
}

// 검수용 정투영. 왼쪽은 위에서, 오른쪽은 +Z에서 본다.
export async function inspect(names){
 const sheet=document.createElement('canvas')
 sheet.width=1500;sheet.height=Math.ceil(names.length/5)*172
 const pen=sheet.getContext('2d')
 renderer.setSize(146,146)
 for(const [i,name] of names.entries()){
  const root=(await loader.loadAsync('/insects/'+name)).scene
  scene.add(root)
  const x=i%5*300,y=Math.floor(i/5)*172
  pen.fillStyle=i%2?'#b1c4c9':'#d9e3eb';pen.fillRect(x,y,300,172)
  pen.fillStyle='#000';pen.font='16px monospace';pen.fillText(name.slice(0,-4).slice(0,22),x+10,y+17)
  for(let a=0;a<2;a++){
   camera.position.set(0,a?0:3,a?3:0);camera.up.set(0,a?1:0,a?0:-1);camera.lookAt(0,0,0)
   renderer.render(scene,camera)
   pen.drawImage(renderer.domElement,x+150*a,y+20)
  }
  release(root)
 }
 return sheet.toDataURL('image/jpeg',.93)
}

const w=208,h=124
function wide(card){
 return card.id==='ff-6f651650'||card.kind==='butterfly'||card.kind==='moth'||(card.kind==='dragon'&&card.move!=='submerge')
}

// 둥근 얼굴, 더듬이, 긴 뒷다리를 보기 좋게 고도와 회전각을 따로 조절한다.
const angles={
 'ff-83a27b2b':[.54,-.12],
 'ff-420c247c':[.6,-.1],
 'ff-20a41658':[1.4,Math.PI/2],
 'ff-07215be5':[.7,-.08],
 'ff-c682154a':[.49,.09]
}
// 월드 좌표의 머리는 +X, 등은 +Y. 나비·잠자리는 머리가 화면 위를 향하게 한다.
function frame(root,card){
 const side=['hopper','mantis'].includes(card.kind)
 const [pitch,yaw]=angles[card.id]??(wide(card)?[1.24,Math.PI/2]:[side?.64:.93,-.19])
 const joints=root.userData.joints
 if(joints)joints.wings.set(0,0,0,0)
 root.position.setScalar(0)
 root.scale.setScalar(1)
 root.rotation.set(0,yaw,0)
 root.updateMatrixWorld(true)
 camera.position.set(0,6*Math.sin(pitch),6*Math.cos(pitch))
 camera.up.set(0,1,0)
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 const box=new T.Box3(),point=new T.Vector3(),matrix=new T.Matrix4()
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  matrix.multiplyMatrices(camera.matrixWorldInverse,o.matrixWorld)
  for(let j=0;j<o.geometry.attributes.position.count;j++){
   o.getVertexPosition(j,point)
   box.expandByPoint(point.applyMatrix4(matrix))
  }
 })
 const center=box.getCenter(new T.Vector3()),size=box.getSize(new T.Vector3())
 const r=Math.max(size.y,size.x*h/w)*.59
 if(!Number.isFinite(r)||r<=0)throw Error('표본 크기 오류 '+card.id)
 Object.assign(camera,{left:center.x-r*w/h,right:center.x+r*w/h,bottom:center.y-r,top:center.y+r})
 camera.updateProjectionMatrix()
}

// 날개 가장자리의 투명 영역과 더듬이 끝을 실제 화소로 확인한 뒤 여백을 맞춘다.
function stamp(ctx,sample,index,id){
 const {width,height}=sample.canvas
 sample.clearRect(0,0,width,height)
 sample.drawImage(renderer.domElement,0,0)
 const pixels=sample.getImageData(0,0,width,height).data
 let l=width,r=0,t=height,b=0,ink=0
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  if(pixels[(j*width+i)*4+3]<24)continue
  l=Math.min(l,i);r=Math.max(r,i);t=Math.min(t,j);b=Math.max(b,j)
  ink++
 }
 if(ink<500)throw Error('빈 초상화 '+id)
 if(l===0||t===0||r===width-1||b===height-1)throw Error('초상화 경계 잘림 '+id)
 const sw=r-l+3,sh=b-t+3,s=Math.min((w-12)/sw,(h-10)/sh)
 const x=index%10*w+(w-sw*s)/2,y=Math.floor(index/10)*h+(h-sh*s)/2
 ctx.drawImage(sample.canvas,l-1,t-1,sw,sh,x,y,sw*s,sh*s)
}

export async function paint(){
 const sheet=document.createElement('canvas')
 sheet.width=w*10;sheet.height=h*Math.ceil(canopyZones.flatMap(zone=>zone.cards).length/10)
 const ctx=sheet.getContext('2d')
 ctx.imageSmoothingQuality='high'
 const buffer=document.createElement('canvas')
 buffer.width=w*2;buffer.height=h*2
 const sample=buffer.getContext('2d',{willReadFrequently:true})
 renderer.setSize(buffer.width,buffer.height)
 const rim=new T.DirectionalLight(0xc7e7ff,1.28)
 rim.position.set(-4,2,-3)
 scene.add(rim)
 const ids=new Set()
 for(const zone of canopyZones){
  const garden=new T.Scene()
  const life=zone.build?.(garden,1451)??insectLife(garden,1451)
  const errors=await loadInsects(life.actors,new AbortController().signal)
  if(errors.length)throw Error('곤충 로드 실패 '+errors.join(', '))
  if(zone.build)life.tick(.1)
  // 첫 전시에는 배경용 나비도 한 마리 있다. 오직 카드에 대응하는 개체만 그린다.
  for(const [i,card] of zone.cards.entries()){
   if(ids.has(card.id))throw Error('중복된 곤충 '+card.id)
   const root=life.actors[i].root
   scene.add(root)
   frame(root,card)
   renderer.render(scene,camera)
   stamp(ctx,sample,ids.size,card.id)
   ids.add(card.id)
   garden.add(root)
  }
  release(garden)
 }
 renderer.dispose()
 return {url:sheet.toDataURL('image/webp',.95),count:ids.size}
}
