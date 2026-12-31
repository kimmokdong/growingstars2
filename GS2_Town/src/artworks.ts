import {type Exhibit,type Item,type Me,items,esc} from './data.ts'
import {icon,picture} from './icons.ts'
import {itemArt,specimenArt,supplySticker} from './student-art.ts'
import {portrait} from './field/portrait.ts'
import {allFish} from './river/species.ts'
import {activeSamples} from './field/shared/specimens.ts'
import {at} from './town/map.ts'
import {isSpecies,species} from './field/shared/bugs.ts'
import {bugArt} from './field/bugs/view.ts'

// 공개한 작품 하나에 필요한 이름과 그림만 가져온다. 도감의 크기·횟수 등은 렌더러에 넘기지 않는다.
type Work=Omit<Exhibit,'ts'>
const figures:Record<string,[string,string]>={
 battle:['구깃이','action-crumple'],arena1:['통통 지우개','creature-eraser'],
 arena2:['잉크 달팽이','creature-ink'],arena3:['클립 집게','creature-clip'],
 arena4:['책장 올빼미','creature-owl'],arena5:['줄자 도마뱀','creature-ruler']
}
export function fromDesk(item:Item,detail?:string|null,photo?:string,point?:string|null):Work{
 if(item==='life'&&isSpecies(detail))return {item,variant:detail}
 if(item==='fish'&&detail)return {item,fish:detail}
 if(item==='battle'&&detail)return {item,arena:detail}
 if(item==='explore')return {item,photo,point:point??undefined}
 return {item}
}
export function pieceInfo(r:Work,sticker=false){
 if(r.item==='life'&&isSpecies(r.variant)){
  return {name:species[r.variant].name,caption:'곤충 장식',art:bugArt(r.variant)}
 }
 let name=items[r.item],art=''
 if(r.item==='fish'&&r.fish){
   const f=allFish.find(t=>t.id===r.fish)
   if(f?.portrait!==undefined)return {name:f.name,caption:items.fish,art:portrait('fish',f.portrait,f.name)}
   if(f){
     name=f.name;art='fish-'+f.id
     if(sticker)return {name,caption:items.fish,art:specimenArt(art)}
   }
 }
 if(r.item==='battle'&&r.arena&&Object.hasOwn(figures,r.arena))[name,art]=figures[r.arena]
 if(r.item==='explore'&&r.point)name=at(r.point)?.name??name
 if(sticker&&!r.photo){
   const id=r.item==='battle'&&r.arena&&Object.hasOwn(figures,r.arena)?r.arena:r.item
   return {name,caption:items[r.item],art:itemArt(id)}
 }
 const url=r.photo||(art?'/catalog/'+art+'.webp':'')
 return {name,caption:items[r.item],art:url?`<img src="${url}" alt="${name}">`:picture(r.item)}
}
export function finderCaption(by:string){return '찾은 친구 · '+esc(by)}
export function workCaption(r:Exhibit&{by?:string}){
 const {name,caption}=pieceInfo(r)
 return name+(name===caption?'':`<small>${caption}</small>`)+(r.by?`<small>${finderCaption(r.by)}</small>`:'')
}
// 옛 저장의 숫자 장식과 미등록 키는 보존하되 소장·전시·도감의 선택지에는 넣지 않는다.
export function samplesFor(me:Me,id:Item){
 return activeSamples(id,me.samples[id])
}
export function ownsMemento(me:Me,id:Item){
 return me.bag.includes(id)&&(!(id==='life'||id==='fish')||samplesFor(me,id).length>0)
}
function collection(me:Me,id:Item){
 const samples=samplesFor(me,id)
 if((id==='life'||id==='fish')&&!samples.length)return []
 const options:(string|undefined)[]=id==='explore'?Object.keys(me.photos):samples.length?[...samples].reverse():[undefined]
 return options.map(v=>{
   const active=me.display===id&&(id==='explore'?me.exhibitPoint===v:!v||me.featured===v)
   const {name,art}=pieceInfo(fromDesk(id,v,id==='explore'&&v?me.photos[v]:undefined,v),true)
   return {active,name,art,v}
 })
}
// 숲에서 얻는 전리품 수량은 책상에 전시하는 모형과 별도로 기록된다.
export function battleLoot(me:Me){
 const drops=me.field?.foes?.drops
 if(!drops)return ''
 return `<div class="s-loot">
  <h3>${supplySticker('loot')} 숲 전리품</h3>
  <span>${supplySticker('star')}종이별 조각 <b>${drops.star??0}개</b></span>
  <span>${supplySticker('clip')}반짝 클립 <b>${drops.clip??0}개</b></span>
 </div>`
}
// 모형을 열 때 원래 관찰 수첩과 같은 기록을 쓴다. 그림만 있는 옛 저장본에서는 빈 창을 열지 않는다.
export function sampleAction(me:Me,id:Item,v?:string){
 if(!v)return ''
 if(id==='life'&&isSpecies(v)){
  const entry=me.field?.bugs?.book?.[v]
  if(entry?.count)return 'specimen:bug-'+v+'-'+(entry.best||species[v].mm)
 }
 if(id==='fish'&&me.catchBook?.[v]&&allFish.some(f=>f.id===v))return 'specimen:fish-'+v
 if(id==='battle'&&Object.hasOwn(figures,v)&&(v==='battle'||me.battleLog?.[v]))return 'specimen:'+figures[v][1]
 if(id==='explore'&&me.photos[v]&&at(v))return 'photo:'+v
 return ''
}
export function collectedHTML(me:Me,id:Item){
 if(!me.bag.includes(id))return ''
 const all=collection(me,id)
 if(!all.length||all.length===1&&!all[0].v)return ''
 const inspect=id==='explore'?'사진 보기':'돌려 보기'
 const picks=all.map(({v})=>sampleAction(me,id,v))
 const cards=all.map(({art,name,active},index)=>{
  const key=picks[index]
  const open=key?`<button data-pick="${key}" aria-label="${name} ${inspect}">${icon(id==='explore'?'expand':'revert')}</button>`:''
  return `<figure>${art}<figcaption>${name}${active?'<small>전시 중</small>':''}</figcaption>${open}</figure>`
 }).join('')
 const total=id==='life'?all.length+' / '+Object.keys(species).length+'종':all.length
 return `<h3>내가 모은 것 <small>${total}${picks.some(Boolean)?' · 눌러서 '+inspect:''}</small></h3>
  <div class="s-samples" data-item="${id}" tabindex="0" role="region" aria-label="내가 모은 것">${cards}</div>`
}
export function choicesForDesk(me:Me,id:Item){
 return collection(me,id).map(({v,active,art,name})=>{
   // 기본 전시는 서버의 마지막 원본을 쓰므로, 숨긴 항목이 마지막이면 보이는 키를 명시한다.
   const key='put:'+id+(id==='explore'||v&&me.samples[id]?.at(-1)!==v?':'+v:'')
   return `<button data-pick="${key}" ${active?'disabled':''} title="${items[id]}">${art}<span>${name}${id==='explore'?' 엽서':''}</span></button>`
 }).join('')
}
