import {difference,distance,heading,type Place} from '../activities/life.ts'
import type {Prompt} from '../game.ts'
import type {FieldModule} from './index.ts'

export interface FieldPrompt{
 text:string
 icon:string
 range:number
 module:FieldModule
 point?:Place
 key?:string
}

type Target=Prompt&{range?:number;point?:Place;key?:string;module?:FieldModule}

export class Targets{
 private selected?:Target
 count=0
 clear(){this.selected=undefined;this.count=0}
 choose(hero:Place&{yaw:number},choices:Target[],step=0){
  const score=(target:Target)=>{
   const p=target.point??target.place??target.spot
   const d=target.range??(p?distance(hero,p):0)
   const angle=p?Math.abs(difference(hero.yaw,heading(hero,p))):0
   return d+angle*.85
  }
  choices.sort((a,b)=>score(a)-score(b))
  this.count=choices.length
  if(!this.count){this.clear();return null}
  const old=this.selected
  const index=old?choices.findIndex(p=>p.module===old.module&&
   (p.key??p.id??p.place?.id??p.text)===(old.key??old.id??old.place?.id??old.text)):-1
  const next=choices[(Math.max(0,index)+step+this.count)%this.count]
  this.selected=step||index>=0?next:undefined
  return next
 }
}
