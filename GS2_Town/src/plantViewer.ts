import {createViewer} from '../../plant-lab/src/viewer.ts'
import {Shelf} from '../../plant-lab/src/scene.ts'
import {closeLibrary,release} from '../../plant-lab/src/kit.ts'
import {Box3,Vector3} from 'three'
import {pathOf} from './field/shared/crops.ts'
import {plotCrops} from './field/shared/plotPlan.ts'
import type {PlotLook as Specimen} from './field/shared/plotPlan.ts'

// 같은 식물의 단계를 바꾸면 흙·잎·빛을 재사용한다. 종을 바꿀 때는 이전 질감을 보관하지 않는다.
async function libraries(signal:AbortSignal){
 const response=await fetch('/plants/index.json',{signal})
 if(!response.ok)throw Error('식물 재료 목록')
 const names:string[]=await response.json()
 const library=()=>new Shelf(async name=>{
  const file=await fetch('/plants/'+name+'.bin',{signal})
  if(!file.ok)throw Error('식물 부위 '+name)
  return new Uint8Array(await file.arrayBuffer())
 },names)
 signal.throwIfAborted()
 return library
}
// 내 텃밭 가까이에서만 한 화분을 조립한다. 화분 바닥은 상자 흙 높이에 고정한다.
export async function outdoorPot(p:Specimen,signal:AbortSignal){
 const shelf=(await libraries(signal))()
 try{
  const plant=await shelf.build(p.crop,p.stage,pathOf(plotCrops.get(p.crop)!,p.stage,p.path))
  const bounds=new Box3().setFromObject(plant),size=bounds.getSize(new Vector3())
  const scale=Math.min(.335,1.1/size.x,.92/size.y,.78/size.z)
  plant.scale.setScalar(scale)
  plant.position.set(-scale*(bounds.min.x+bounds.max.x)/2,.608-scale*bounds.min.y,0)
  plant.name='내 텃밭 · '+p.crop+' '+p.stage+'단계'
  return {plant,dispose(){release(plant);closeLibrary(shelf.lib)}}
 }catch(e){closeLibrary(shelf.lib);throw e}
}
export async function plantViewer(canvas:HTMLCanvasElement,signal:AbortSignal){
 const library=await libraries(signal)
 const sky=library()
 let shelf=library()
 const viewer=createViewer(canvas,sky,()=>{})
 let last=''
 return {
  async show(p:Specimen){
   if(last&&last!==p.crop){
    viewer.pause()
    closeLibrary(shelf.lib)
    shelf=library()
   }
   last=p.crop
   await viewer.show(p.crop,p.stage,pathOf(plotCrops.get(p.crop)!,p.stage,p.path),false,shelf)
  },
  adjust:viewer.adjust,
  traps:viewer.traps,
  pause:viewer.pause,
  dispose(){viewer.dispose();closeLibrary(shelf.lib);closeLibrary(sky.lib)}
 }
}
