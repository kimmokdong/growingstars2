import type {Stage} from './aquaticKit.ts'
import {blueScene,coastScene,dress,kelpScene,pondScene,reefScene,sandScene} from './aquaticReef.ts'
import {shoalLife} from './shoalLife.ts'
import type {FishGroup,Water} from './fishTraits.ts'
import {lagoonGroups} from './fishLagoon.ts'
import {marineGroups} from './fishMarine.ts'
import type {Zone} from './ecology.ts'

export const extraWaters:FishGroup[]=[...lagoonGroups,...marineGroups]

export const saltWater=(water?:Water)=>water==='reef'||water==='kelp'||water==='sand'||water==='coast'||water==='blue'
const scenery:Partial<Record<Water,()=>(s:Stage)=>void>>={
 reef:()=>reefScene(true),sand:()=>sandScene,coast:()=>coastScene,blue:()=>blueScene,kelp:()=>kelpScene,lake:()=>pondScene(false),jungle:()=>pondScene(true)
}

export const fishWaters:Zone[]=extraWaters.map(group=>({
 id:group.id,name:group.name,water:group.habitat,
 cards:group.fish.map(f=>({...f,measure:f.measure??'몸길이'})),
 build(scene,seed){
  dress(scene,group.habitat,scenery[group.habitat]?.(),seed)
  return shoalLife(scene,group,seed)
 }
}))
