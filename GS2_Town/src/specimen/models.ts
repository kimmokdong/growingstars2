import type { Group } from 'three'
import {createBug} from '../field/bugs/model.ts'
import {parseVariant,species} from '../field/shared/bugs.ts'
import { clamp,disposeAll,insect,tau } from '../activities/art'
import { paperTrouble } from '../activities/fx'
import { makeCreature,type Kind } from '../creatures'
import { makeFish } from '../river/fish'
import { fishBy,isFish,type FishId } from '../river/species'

type Profile={
  family:'fish'|'wing'|'book'
  yaw:number; tilt:number; center:number; height:number; width:number; radius:number
}
export type Specimen=Profile&{
  root:Group
  pose:(time:number,u:number)=>void
  dispose:()=>void
  turnWidth?:number
  leap?:number
}
const animals:Record<Kind,Profile>={
  eraser:{family:'book',yaw:-.296,tilt:.234,center:.521,height:1.617,width:1.349,radius:.512},
  ink:{family:'book',yaw:.642,tilt:.277,center:.521,height:1.674,width:1.616,radius:.661},
  ruler:{family:'book',yaw:-.523,tilt:.283,center:.419,height:1.518,width:1.785,radius:.686},
  clip:{family:'book',yaw:-.311,tilt:.302,center:.505,height:1.642,width:2.138,radius:.675},
  owl:{family:'book',yaw:.227,tilt:.228,center:.779,height:2.436,width:3.124,radius:.967},
}
const ease=(u:number)=>{
  const a=clamp(u)
  return a*a*(3-2*a)
}
export const eventWindow=(u:number)=>ease(u/.305)*ease((1-u)/.196)
export function frameFor(actor:Specimen,tilt:number,u:number) {
  const rise=eventWindow(u)
  const width=actor.width+((actor.turnWidth??actor.width)-actor.width)*rise
  const hop=(actor.leap??0)*rise
  const wing=actor.family==='wing'?rise:0
  const bump=Math.max(0,tilt-actor.tilt)*actor.radius*(actor.family==='fish'?1.73:1)
  const center=actor.center+.38*hop+.048*wing
  // 위에서 볼수록 앞쪽 받침대와 줄자 끝의 투영 길이가 길어진다.
  const floor=(center+actor.radius*.154)*Math.cos(tilt)+actor.radius*Math.sin(tilt)
  const sweep=actor.turnWidth?(actor.turnWidth*Math.sin(tilt)+.32)*rise:0
  return {center,width,height:Math.max(actor.height+hop*.893+bump+.169*wing,floor*2.18,sweep)}
}
const beat=(u:number):['watch'|'signal'|'rush'|'rest',number]=>u<=0||u>=1?['watch',0]:
  u<.37?['signal',u/.37]:u<.806?['rush',(u-.37)/.436]:['rest',(u-.806)/.194]
function stationery(kind:Kind):Specimen {
  const model=makeCreature(kind)
  return {...animals[kind],root:model.root,dispose:model.dispose,
    turnWidth:kind==='ruler'?4.023:undefined,
    leap:kind==='eraser'?.382:undefined,
    pose(time,u) {
      const [phase,progress]=beat(u)
      model.pose({time,phase,progress,hit:0,speed:0})
      model.root.position.y=kind==='eraser'&&phase==='rush'?.295*Math.sin(Math.PI*progress):0
    }}
}
function paper():Specimen {
  const doll=paperTrouble()
  return {family:'book',yaw:.294,tilt:.218,center:.573,height:1.831,width:1.79,radius:.611,
    root:doll.root,dispose:()=>disposeAll(doll.root),
    pose(time,u){
      const [phase,progress]=beat(u)
      doll.pose({time,phase,beat:progress,speed:0,hp:1,hit:0})
      doll.root.position.y=phase==='rush'?.036*Math.sin(Math.PI*progress):0
    }}
}
function swimmer(id:FishId):Specimen {
  const fish=makeFish(fishBy(id))
  const level=id==='sunny'?.37:.307
  return {family:'fish',yaw:1.303,tilt:.184,center:level-.064,height:id==='sunny'?.996:id==='koi'?.937:.885,width:1.414,radius:.496,
    root:fish.root,dispose:fish.dispose,
    pose(time,u) {
      const power=eventWindow(u),wave=Math.sin(tau*u)
      fish.root.position.set(.043*power*wave,level-fish.pivot+.019*Math.sin(time*2.04)+power*.043*wave,.018+.067*power*Math.sin(tau*u*1.5))
      fish.root.rotation.set(.04*Math.sin(time*1.43)-.139*power*wave,power*.697*wave,.144*power*Math.sin(u*6.2))
      fish.swim(time*.704,.54+.672*power)
    }}
}
function butterfly(kind:0|1):Specimen {
  const wing=insect(kind)
  return {family:'wing',yaw:kind?.154:-.152,tilt:.924,center:.125,height:.711,width:.806,radius:.242,
    root:wing.root,dispose:()=>disposeAll(wing.root),
    pose(time,u){
      const power=eventWindow(u),arc=Math.sin(Math.PI*u)
      wing.flap(.168+.127*Math.sin(5.52*time)+power*(.251+.471*Math.sin(u*30)))
      wing.root.position.set(.054*Math.sin(tau*u)*power,.163+.015*Math.sin(2.32*time)+.077*arc,-.023*power)
      wing.root.rotation.set(.142+.064*Math.sin(1.76*time),.44*Math.sin(tau*u)*power,.13*power*Math.cos(u*9))
    }}
}
const library:Record<string,()=>Specimen>={
  'fish-silver':()=>swimmer('silver'),
  'fish-sunny':()=>swimmer('sunny'),
  'fish-loach':()=>swimmer('loach'),
  'fish-koi':()=>swimmer('koi'),
  'action-butterfly-0':()=>butterfly(0),
  'action-butterfly-1':()=>butterfly(1),
  'action-crumple':paper,
  'creature-eraser':()=>stationery('eraser'),
  'creature-ink':()=>stationery('ink'),
  'creature-ruler':()=>stationery('ruler'),
  'creature-clip':()=>stationery('clip'),
  'creature-owl':()=>stationery('owl'),
}
export const specimenKeys=Object.keys(library)
export function specimen(key:string):Specimen {
  if(key.startsWith('fish-')){
    const id=key.slice(5)
    if(isFish(id))return swimmer(id)
  }
  const match=/^bug-(.+)-(\d{1,3})$/.exec(key)
  const bug=match&&parseVariant(match[1])
  if(bug&&match){
    const {species:kind,pattern}=bug
    const model=createBug(kind,pattern,Number(match[2])||species[kind].mm)
    const wing=species[kind].motion==='fly'
    return {family:'wing',yaw:.32,tilt:wing?.96:.63,center:.16,height:.68,width:.74,radius:.25,
      root:model.root,dispose:model.dispose,
      pose(t,u){
        const mode=!u?'rest':wing?'fly':species[kind].motion==='jump'?'jump':'walk'
        model.pose({t,mode,phase:u})
        model.root.position.set(0,.16+(wing?.08:.11)*Math.sin(u*Math.PI),0)
        model.root.rotation.y=.48*Math.sin(tau*u)
      }}
  }
  if(!Object.hasOwn(library,key))throw new Error('관찰 수첩에 등록되지 않은 모형입니다.')
  return library[key]()
}
