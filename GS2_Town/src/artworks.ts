import {type Exhibit,type Item,type Me,items} from './data'
import {picture} from './icons'
import {portrait} from './field/portrait.ts'
import {allFish as fishBook} from './river/species'
import {at} from './town/map'
import {parseVariant,species} from './field/shared/bugs.ts'
import {bugArt} from './field/bugs/view.ts'

// 공개한 작품 하나에 필요한 이름과 그림만 가져온다. 도감의 크기·횟수 등은 렌더러에 넘기지 않는다.
type Work=Omit<Exhibit,'ts'>
const figures:Record<string,[string,string]>={
 battle:['구깃이','action-crumple'],arena1:['통통 지우개','creature-eraser'],
 arena2:['잉크 달팽이','creature-ink'],arena3:['클립 집게','creature-clip'],
 arena4:['책장 올빼미','creature-owl'],arena5:['줄자 도마뱀','creature-ruler']
}
const bugs=['햇살무늬 나비','하늘빛 날개나비']
export function fromDesk(item:Item,detail?:string|null,photo?:string,point?:string|null):Work{
 if(item==='life'&&(detail==='0'||detail==='1'))return {item,kind:detail==='1'?1:0}
 if(item==='life'&&parseVariant(detail))return {item,variant:detail!}
 if(item==='fish'&&detail)return {item,fish:detail}
 if(item==='battle'&&detail)return {item,arena:detail}
 if(item==='explore')return {item,photo,point:point??undefined}
 return {item}
}
export function pieceInfo(r:Work){
 const bug=r.item==='life'&&parseVariant(r.variant)
 if(bug){
  const info=species[bug.species]
  return {name:info.name+' · '+info.patterns[bug.pattern],caption:'곤충 장식',art:bugArt(bug)}
 }
 let name=items[r.item],art=''
 if(r.item==='life'&&r.kind!==undefined){name=bugs[r.kind];art='action-butterfly-'+r.kind}
 if(r.item==='fish'&&r.fish){
   const f=fishBook.find(t=>t.id===r.fish)
   if(f?.portrait!==undefined)return {name:f.name,caption:items.fish,art:portrait('fish',f.portrait,f.name)}
   if(f){name=f.name;art='fish-'+f.id}
 }
 if(r.item==='battle'&&r.arena&&Object.hasOwn(figures,r.arena))[name,art]=figures[r.arena]
 if(r.item==='explore'&&r.point)name=at(r.point)?.name??name
 const url=r.photo||(art?'/catalog/'+art+'.webp':'')
 return {name,caption:items[r.item],art:url?`<img src="${url}" alt="${name}">`:picture(r.item)}
}
export function workCaption(r:Exhibit){
 const {name,caption}=pieceInfo(r)
 return name===caption?name:`${name}<small>${caption}</small>`
}
export function choicesForDesk(me:Me,id:Item){
 const samples=me.samples[id]??[]
 const options:(string|undefined)[]=id==='explore'?Object.keys(me.photos):samples.length?[...samples].reverse():[undefined]
 return options.map((v,i)=>{
   const active=me.display===id&&(id==='explore'?me.exhibitPoint===v:!v||me.featured===v)
   const {name,art}=pieceInfo(fromDesk(id,v,v?me.photos[v]:undefined,v))
   const key='put:'+id+(id==='explore'||i?':'+v:'')
   return `<button data-pick="${key}" ${active?'disabled':''} title="${items[id]}">${art}<span>${name}${id==='explore'?' 엽서':''}</span></button>`
 }).join('')
}
