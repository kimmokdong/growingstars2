import type { Exhibit, Item } from '../data'
import type { Kind } from '../creatures'
import type { FishId } from '../river/species'
import {parseVariant} from '../field/shared/bugs.ts'

export type { Exhibit }
export type GalleryItem = Item | 'exit'
export type Point = {x:number;z:number}
export type GallerySpot = Point & {
  id:GalleryItem; label:string; range:number; stand:Point; focus:Point & {y:number}
  az:number; el:number; span:number; width:number
}
export type Cabinet = Point & {w:number;d:number;angle:number}
export const extent = {x:4.86,z:4.14}
export const entry = {x:1.04,z:1.76,yaw:-Math.PI*.75}
export const cases:Record<Item,Cabinet> = {
  fish:{x:-1.514,z:-3.443,w:3.986,d:1.24,angle:0},
  battle:{x:2.631,z:-3.552,w:3.511,d:1.064,angle:0},
  explore:{x:-4.413,z:-1.27,w:3.536,d:.742,angle:Math.PI/2},
  life:{x:-4.052,z:2.318,w:2.89,d:1.368,angle:Math.PI/2},
  quest:{x:2.875,z:.374,w:2.686,d:1.783,angle:.177},
}
export const labels:Record<GalleryItem,string> = {
  fish:'소리천 수족관',explore:'우리 동네 사진 벽',life:'작은 날개 관찰대',
  battle:'학용품 방해꾼',quest:'공책 속 모험',exit:'나가는 곳',
}
export const exhibits:Item[]=['explore','fish','battle','quest','life']
const raised = (id:Item,y:number,depth=0) => {
  const {x,z,angle}=cases[id]
  return {x:x+depth*Math.sin(angle),y,z:z+depth*Math.cos(angle)}
}

export function gallerySpots():GallerySpot[] {
  return [
    {id:'explore',label:labels.explore,x:-4.04,z:-1.27,range:1.75,stand:{x:-3.29,z:-1.25},
      focus:raised('explore',1.781,-.125),az:Math.PI/2,el:.169,span:3.483,width:3.941},
    {id:'fish',label:labels.fish,x:-1.514,z:-2.826,range:1.86,stand:{x:-1.49,z:-2.01},
      focus:raised('fish',1.689),az:.067,el:.168,span:3.251,width:4.397},
    {id:'battle',label:labels.battle,x:2.631,z:-3.018,range:1.771,stand:{x:2.6,z:-2.173},
      focus:raised('battle',1.677),az:.063,el:.265,span:3.342,width:3.851},
    {id:'quest',label:labels.quest,x:1.622,z:.198,range:1.56,stand:{x:.831,z:.215},
      focus:raised('quest',.967),az:.228,el:.94,span:2.51,width:3.051},
    {id:'life',label:labels.life,x:-3.367,z:2.318,range:1.809,stand:{x:-2.561,z:2.235},
      focus:raised('life',1.543),az:Math.PI/2-.064,el:.22,span:2.959,width:3.154},
    {id:'exit',label:labels.exit,x:1.04,z:3.903,range:1.27,stand:{x:1.04,z:3.28},
      focus:{x:1.04,y:.29,z:3.575},az:Math.PI/4,el:.832,span:4.9,width:5},
  ]
}

// 전시용 원점과 실제 가구 치수를 공유한다. 방위가 다른 탁자도 같은 원-사각형 충돌을 쓴다.
const furniture:Cabinet[] = [
  ...Object.values(cases),
  {x:-4.258,z:-3.615,w:.703,d:.693,angle:0},
  {x:4.334,z:3.58,w:.762,d:.773,angle:0},
  ...[-1,1].map(sign=>({x:1.04+sign*1.15,z:3.87,w:.236,d:.26,angle:0})),
]
const blocks = furniture.map(bounds=>({...bounds,cos:Math.cos(bounds.angle),sin:Math.sin(bounds.angle)}))
export function walkable(x:number,z:number,r=.257) {
  if (!Number.isFinite(x+z+r) || r<0) return false
  if (Math.abs(x)+r>extent.x-.086||Math.abs(z)+r>extent.z-.092) return false
  for (const b of blocks) {
    const dx=x-b.x, dz=z-b.z
    const u=Math.max(0,Math.abs(b.cos*dx-b.sin*dz)-b.w/2)
    const v=Math.max(0,Math.abs(b.sin*dx+b.cos*dz)-b.d/2)
    if (u*u+v*v<=r*r) return false
  }
  return true
}

const collections:Record<string,(Kind|'paper')[]> = {
  battle:['paper'],arena1:['eraser'],arena2:['ink'],arena3:['clip'],
  arena4:['owl'],arena5:['ruler'],
}
export type Plate = {photo:string;point:string}
export type Collection = {
  explore:Plate[]; fish:FishId[]; life:(0|1)[]; battle:(Kind|'paper')[]; quest:number; variants?:string[]
}

// 공개된 분류와 작품만 추린다. 동일 종류는 모형을 함께 쓰며, 작품 자체가 없는 분류는 빈 전시대로 둔다.
export function collect(rows:Exhibit[]):Collection {
  const explore:Plate[]=[], fish=new Set<FishId>(), life=new Set<0|1>(), battle=new Set<Kind|'paper'>()
  let quest=0
  const variants=new Set<string>()
  for(const row of rows) {
    switch (row.item) {
      case 'explore': {
        const src=row.photo
        if (typeof src==='string' && src.length<=1_500_000 && /^data:image\/(?:jpeg|webp|png);base64,[a-zA-Z0-9+/]+=*$/.test(src)) {
          explore.push({photo:src,point:row.point && /^P(?:[0-9]|1[01])$/.test(row.point)?row.point:''})
        }
        break
      }
      case 'fish': fish.add(row.fish==='koi'||row.fish==='silver'||row.fish==='loach'?row.fish:'sunny');break
      case 'life':
        if(parseVariant(row.variant))variants.add(row.variant!)
        else life.add(row.kind===1?1:0)
        break
      case 'battle':
        for(const kind of row.arena && Object.hasOwn(collections,row.arena)?collections[row.arena]:collections.battle) battle.add(kind)
        break
      case 'quest': quest++; break
    }
  }
  return {explore,fish:[...fish].sort(),life:[...life].sort(),battle:[...battle].sort(),quest:Math.min(24,quest),...(variants.size?{variants:[...variants]}:{})}
}
