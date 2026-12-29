import {fishBy,type FishId} from '../../river/species.ts'
import {habits,species,type Species} from '../shared/bugs.ts'
import type {Friend,Tank} from '../shared/terrarium.ts'
import type {Exhibit} from '../../data.ts'

export type Habitat='aquarium'|'terrarium'
const front:FishId[]=['koi','sunny','silver','loach','silver','sunny','silver','koi','silver']
export const deepStart=front.length
export const schoolFish:FishId[]=[...front,'silver','silver','silver','sunny','loach']
export const families:Species[]=['butterfly','hopper','stag']
export type Subject={id:string;title:string;meta:string;note:string;actor:number;shared:boolean;bug?:Friend}
export const samples:Friend[]=families.map((key,i)=>({
 id:'sample-'+key,species:key,mm:species[key].mm,pattern:[1,0,2][i],habit:0,
 name:species[key].name,giver:'',at:0,
}))

// 공개된 반 전시만 집계한다. 관찰용 개체는 도감이나 기증 목록에 쓰지 않는다.
export function subjects(kind:Habitat,tank:Tank,shares:Exhibit[]):Subject[]{
 if(kind==='aquarium'){
  const fish=shares.filter(s=>s.item==='fish')
  return schoolFish.slice(0,4).map((id,actor)=>{
   const spec=fishBy(id)
   const n=fish.filter(s=>(s.fish||'sunny')===id).length
   return {id,actor,title:spec.name,shared:n>0,
    meta:(n?'우리 반 공유 '+n+'건':'관찰용')+'  ·  '+spec.range.join('–')+' cm',
    note:spec.note}
  })
 }
 const list:Subject[]=[]
 for(const [actor,key] of families.entries()){
  const group=tank.list.filter(b=>b.species===key)
  const info=species[key]
  if(!group.length)list.push({actor,id:samples[actor].id,title:info.name,shared:false,
   meta:'관찰용  ·  '+info.mm+' mm',note:info.note})
  for(const bug of group)list.push({actor,id:bug.id,title:bug.name,shared:true,bug,
   meta:info.name+'  ·  '+bug.mm+' mm  ·  기증 '+bug.giver,note:info.patterns[bug.pattern]+'  ·  '+habits[bug.habit]})
 }
 return list
}
