import { Group,Vector3 } from 'three'
import type { Item } from '../data'
import { release } from '../school/craft.ts'
import { keepInView } from '../school/visibility.ts'
import { hall } from './hall.ts'
import { aquarium } from './aquarium.ts'
import { garden } from './garden.ts'
import { photographs } from './photos.ts'
import { adventure } from './quest.ts'
import { shelf } from './shelf.ts'
import { entry,exhibits,collect,gallerySpots,labels,walkable,cases,type Exhibit,type Point } from './layout.ts'
import type { Display } from './trim.ts'

export type { GallerySpot, Exhibit } from './layout.ts'
export {entry, gallerySpots,walkable} from './layout.ts'
export const displays:Record<Item,()=>Display> = {
  fish:aquarium,life:garden,explore:photographs,battle:shelf,quest:adventure,
}
export function createGallery(shares:Exhibit[]) {
  const root=new Group(), spots=gallerySpots()
  root.name='우리 반 작은 전시관'
  hall(root)
  const hero=new Vector3(0,-100,0)
  const mounted=exhibits.map(id=>{
    const display=displays[id](),box=cases[id]
    display.root.position.set(box.x,0,box.z)
    display.root.rotation.y=box.angle
    display.root.name=labels[id]
    if(id==='quest') keepInView(display.root,hero)
    root.add(display.root)
    return {display,box}
  })
  let stopped=false,time:number|undefined
  function update(rows:Exhibit[]) {
    if(stopped)return
    const visible=collect(rows)
    for(const {display} of mounted){
      display.update(visible)
      // 첫 바깥 장면의 시각이 커도 사진 벽은 첫 장부터 시작한다.
      if(time!==undefined)display.tick?.(time,true)
    }
  }
  function tick(t:number,p:Point) {
    if(stopped)return
    time=t
    hero.set(p.x,.34,p.z)
    for(const {display,box} of mounted){
      const dx=p.x-box.x,dz=p.z-box.z
      display.tick?.(t,dx*dx+dz*dz<24.01)
    }
  }
  update(shares)
  function dispose() {
    if(stopped)return
    stopped=true
    for(const {display} of mounted) display.dispose?.()
    mounted.length=spots.length=0
    release(root)
  }
  return {root,entry:{...entry},spots,walkable,tick,update,dispose}
}
export type Gallery=ReturnType<typeof createGallery>
