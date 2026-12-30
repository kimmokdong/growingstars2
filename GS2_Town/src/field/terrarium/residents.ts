import type {Exhibit} from '../../data.ts'
import {habits,species} from '../shared/bugs.ts'
import type {Tank} from '../shared/terrarium.ts'
import type {BioCard,Zone} from './ecology.ts'
import type {Subject} from './subjects.ts'
import {canopyZones} from './canopy.ts'
import {oceanZones} from './ocean.ts'

// 도감의 한 칸과 유리장 안의 한 마리는 별개다. 공유한 사람의 비공개 정보는 받지 않는다.
export type Resident=Subject & {card:BioCard;zone:Zone;at:number;seed:number}
function catalog(zones:Zone[]){
 return new Map(zones.flatMap(zone=>zone.cards.map(card=>[card.id,{zone,card}] as const)))
}
const insects=catalog(canopyZones),fish=catalog(oceanZones)
export function identity(id:string){
 let n=2166136261
 for(let i=0;i<id.length;i++)n=Math.imul(n^id.charCodeAt(i),16777619)
 return n>>>0
}
export function residents(water:boolean,tank:Tank,shares:Exhibit[]):Resident[]{
 const rows:Resident[]=[]
 if(!water){
  const titles=new Map<string,number>()
  for(const bug of tank.list){
   const info=species[bug.species],record=insects.get(info.model??canopyZones[0].cards[info.portrait].id)
   if(!record)continue
   const nth=1+(titles.get(bug.name)??0)
   titles.set(bug.name,nth)
   rows.push({...record,bug,actor:rows.length,id:bug.id,at:bug.at,seed:identity(bug.id),shared:true,
    title:bug.name+(nth===1?'':' · '+nth),
    meta:info.name+' · '+bug.mm+' mm · 기증 '+bug.giver,note:info.patterns[bug.pattern]+' · '+habits[bug.habit]})
  }
 }else{
  const ordinal=new Map<string,number>(),keys=new Map<string,number>()
  for(const e of shares){
   if(e.item!=='fish')continue
   const record=fish.get(e.fish||'sunny')
   if(!record)continue
   const {card}=record,key=card.id+'@'+e.ts
   const nth=(ordinal.get(card.id)??0)+1,repeat=keys.get(key)??0
   ordinal.set(card.id,nth);keys.set(key,repeat+1)
   const id=key+'-'+repeat
   rows.push({...record,id,actor:rows.length,at:e.ts,seed:identity(id),shared:true,
    title:card.name+' · '+nth,meta:'우리 반 공유 · '+record.zone.name,note:card.fact})
  }
 }
 return rows
}
