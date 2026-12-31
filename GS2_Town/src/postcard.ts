import {discoveries} from './town/playSites'
import {environmentPilot} from './town/map'
import {riseAt} from './town/terrain.ts'
import * as T from 'three'
import type {createTown} from './town'
import {createAvatar,type Look,type Pose} from './avatar'
import type {Student} from './data'
import {explorePlaces,place} from './navigation'

type Town=Awaited<ReturnType<typeof createTown>>
type Setting={x:number;z:number;y?:number;az:number;tilt:number;side?:number;distance?:number}
export type PhotoPose='smile'|'wave'|'cheer'|'hello'
export type Shot={site:string;pose:PhotoPose;close:boolean;mirror:boolean;yaw:number}
export const poses:PhotoPose[]=['smile','wave','cheer','hello']
export const names=['미소','손 인사','만세','꽃받침']
export const viewName=(id:string)=>id==='entrance'?'운정초등학교':place(id).name
// 현관과 직접 탐험한 장소, 낚시한 데크만 사용한다. 사진을 찍어도 발견 수와 전시 작품은 바뀌지 않는다.
export function visited(s:Student){
 return ['entrance',...explorePlaces.filter(p=>!!s.me.photos[p.id]).map(p=>p.id),...(s.me.bag.includes('fish')?['water']:[])]
}
const angles:Record<string,Setting>={
 entrance:{x:place('entrance').x,z:place('entrance').z,az:8,tilt:-4,side:-1,distance:3.6},
 P1:{x:-104.1,z:-25.2,az:63,tilt:8},
 P2:{x:-75.8,z:-70.9,az:49,tilt:8},
 P3:{x:-138.2,z:15.2,az:57,tilt:8},
 P4:{x:-132.1,z:-83.7,az:53,tilt:8},
 P5:{x:-585.25,z:-54.82,az:36,tilt:2},
 P6:{x:-515.2,z:-533,az:39,tilt:1},
 P7:{x:-61,z:-657.9,az:-4,tilt:2},
 P8:{x:588,z:-573.6,az:-88,tilt:6},
 P9:{x:26,z:589,az:10,tilt:1},
 P10:{x:125.6,z:730.5,az:10,tilt:3},
 P11:{x:625.65,z:-568.6,az:-82,tilt:-3.5},
 water:{x:583.52,z:-132,az:-53,tilt:12}
}
if(environmentPilot)for(const [id,,x,z] of discoveries)angles[id]={x,z,az:9,tilt:7}
export const placesForPhotos=Object.keys(angles)
export const initialShot=(site='entrance'):Shot=>({site,pose:'smile',close:false,mirror:false,yaw:0})

function contact(){
 const c=document.createElement('canvas')
 c.width=c.height=96
 const ctx=c.getContext('2d')!
 const g=ctx.createRadialGradient(48,48,4,48,48,48)
 g.addColorStop(0,'rgba(51,35,36,.46)')
 g.addColorStop(.58,'rgba(50,38,32,.22)')
 g.addColorStop(1,'rgba(55,49,34,0)')
 ctx.fillStyle=g;ctx.fillRect(0,0,96,96)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace
 const stamp=new T.Mesh(new T.PlaneGeometry(.97,.66),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
 stamp.rotation.x=-Math.PI/2
 return stamp
}

// 한 번에 한 장만 촬영한다. 플레이용 WebGL 문맥과 실제 동네 지형을 함께 쓰되 친구, 이름표, 개인 정보는 넣지 않는다.
export function photoLens(renderer:T.WebGLRenderer,town:Town,look:Look){
 const w=1280,h=800
 const target=new T.WebGLRenderTarget(w,h,{samples:Math.min(4,renderer.capabilities.maxSamples),colorSpace:T.SRGBColorSpace})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(35,w/h,.09,108)
 scene.background=new T.Color(0xc2ebf9)
 scene.fog=new T.Fog(0xc2ebf9,16,57)
 const model=createAvatar(look,{studio:true}),foot=contact()
 const sun=new T.DirectionalLight(0xffefd2,1.68),fill=new T.DirectionalLight(0xfff7eb,.61)
 sun.position.set(-5.4,11,6.9)
 scene.add(model.root,foot,new T.HemisphereLight(0xeaf8ff,0xffdcc2,1.93),sun,fill)
 const pixels=new Uint8Array(w*h*4),frame=new ImageData(w,h),preview=new ImageData(w/2,h/2)
 const deg=T.MathUtils.degToRad
 let disposed=false
 function draw(canvas:HTMLCanvasElement,shot:Shot,setting?:Setting,moving=false){
   if(disposed)throw Error('촬영을 종료했어요.')
   const point=setting??angles[shot.site]
   if(!point)throw Error('방문한 장소를 선택해 주세요.')
   const {x,z}=point,y=(point.y??0)+riseAt(x,z),angle=deg(point.az),e=deg(point.tilt)
   const sn=Math.sin(angle),cs=Math.cos(angle)
   const r=(point.distance??3.17)*(shot.close?(shot.pose==='cheer'?.746:.63):1)
   const dx=r*.212*(shot.mirror?-1:1)*(point.side??1)
   const center=new T.Vector3(x+cs*dx,y+(shot.close?1.017:.742),z-sn*dx)
   camera.position.set(sn*Math.cos(e),Math.sin(e),cs*Math.cos(e)).multiplyScalar(r).add(center)
   camera.lookAt(center);camera.updateMatrixWorld()
   fill.position.set(sn*4,3,cs*4)
   const pose:Pose={action:'idle',phase:.5,time:1,move:0,combo:0,expression:shot.pose==='cheer'?'joy':'smile'}
   pose.photo=shot.pose
   model.pose(pose)
   model.root.position.set(x,y+.012,z)
   model.root.rotation.y=angle+Math.atan2(dx,r)+deg(shot.yaw)
   foot.position.set(x,y+.047,z)
   foot.rotation.z=-angle
   const parent=town.root.parent,visible=town.root.visible
   const last=renderer.getRenderTarget(),auto=renderer.autoClear,shadow=renderer.shadowMap.enabled
   const shadowsDirty=renderer.shadowMap.needsUpdate
   try{
     renderer.shadowMap.enabled=false
     renderer.autoClear=true
     scene.add(town.root)
     town.root.visible=true;town.setRange(2.03)
     town.tick(2.89,{x:x-8*sn,z:z-8*cs})
     // 드래그 중에는 렌더 영역과 픽셀 전송량을 1/4로 줄인다. 촬영용 버퍼는 재할당하지 않는다.
     const image=moving?preview:frame,{width,height}=image
     target.viewport.set(0,0,width,height)
     target.scissor.copy(target.viewport)
     target.scissorTest=moving
     renderer.setRenderTarget(target)
     renderer.render(scene,camera)
     renderer.readRenderTargetPixels(target,0,0,width,height,pixels)
     const stride=width*4
     for(let i=0;i<height;i++)image.data.set(pixels.subarray(i*stride,(i+1)*stride),(height-1-i)*stride)
     if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height}
     canvas.getContext('2d',{alpha:false})!.putImageData(image,0,0)
     canvas.dataset.view=shot.site
     canvas.dataset.mood=shot.pose
     return {calls:renderer.info.render.calls,triangles:renderer.info.render.triangles}
   }finally{
     renderer.setRenderTarget(last)
     renderer.autoClear=auto;renderer.shadowMap.enabled=shadow;renderer.shadowMap.needsUpdate=shadowsDirty
     town.setRange(1);town.root.visible=visible
     if(parent)parent.add(town.root)
     else town.root.removeFromParent()
   }
 }
 function dispose(){
   if(disposed)return
   disposed=true;model.dispose();target.dispose()
   foot.geometry.dispose();foot.material.map?.dispose();foot.material.dispose()
   scene.clear()
 }
 return {draw,dispose}
}
