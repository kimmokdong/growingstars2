import {icon,picture} from './icons.ts'
import type {Tool} from './avatar/options.ts'

// 한 장에 4열 × 8행. 배낭과 보물 기록, 획득 알림이 같은 그림을 가리킨다.
const badges=[
 'bag','charm','map','book',
 'pencil','net','finder','lens',
 'water','sprout','butterfly','chest',
 'album','outfit','shoes','id',
 'school','desk','wave','camera',
 'fish','medal','stationery','bus',
 'board','jar','play','cup',
 'compass','pot','gift','notice'
] as const
export const inventoryArt=[
 'marble','tile','button','shell','acorn',
 'stamp','pinwheel','whistle','compass','key',
 'moon','train','star','crown','ruler',
 'fish','battle','arena1','arena2','arena3',
 'arena4','arena5','life','explore','quest',
 'litter-paper','litter-pet','litter-can','litter-wrap','litter-cup'
] as const
export const collectionArt=[
 'butterfly-0','butterfly-1','butterfly-2','butterfly-3',
 'hopper-0','hopper-1','hopper-2','hopper-3',
 'stag-0','stag-1','stag-2','stag-3',
 'fish-silver','fish-sunny','fish-loach','fish-koi',
 'whale','mill','mail','seeds',
 'bunny','duck','star','berry',
 'sprout','daisy','skill','skill2',
 'mint','peach','sky','dusk'
] as const
export type Badge=typeof badges[number]
export const gardenArt=[
 '지주대','유인끈','잎퇴비','덮개짚','그늘망','마사토','수태','꽃가루붓',
 'mint','yellow','pink','blue','keyboard','sound','books','drop'
] as const
export const supplyArt=[
 'star','clip','eraser','rod',
 'dough','worm','corn','gel',
 'flowers','grass','oak','trail',
 'diary','tank','recycle','loot'
] as const
export type SupplyArt=typeof supplyArt[number]
export const baitArt=['dough','worm','corn'] as const
export function tile(n:number,style='',rows=8,cols=4,label=''){
 const pos=`--sx:${(n%cols)*100/(cols-1)}%;--sy:${Math.floor(n/cols)*100/(rows-1)}%`
 const text=label?`alt="${label.replaceAll('&','&amp;').replaceAll('"','&quot;')}"`:'alt="" aria-hidden="true"'
 return `<img class="gs-illustration s-sticker${style}" ${text} draggable="false" style="${pos}" src="data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=">`
}
export const gardenSticker=(id:typeof gardenArt[number])=>tile(gardenArt.indexOf(id),' s-garden-art',4)
export const supplySticker=(id:SupplyArt)=>tile(supplyArt.indexOf(id),' s-supply-art',4)
export const sticker=(name:Badge)=>tile(badges.indexOf(name))
export function itemArt(id:string){
 const n=inventoryArt.indexOf(id as typeof inventoryArt[number])
 return n<0?picture(id):tile(n,' s-item-art',6,5)
}
export function specimenArt(id:string){
 const n=collectionArt.indexOf(id as typeof collectionArt[number])
 return n<0?'':tile(n,' s-collection-art')
}
export const toolArt=(name:Tool,weapon=0)=>name!=='weapon'?sticker(name):weapon===1?itemArt('ruler'):sticker(weapon===2?'stationery':'pencil')

const covers:Partial<Record<string,Badge>>={
 bag:'bag',profile:'id',face:'id',desk:'desk',decorate:'stationery',board:'board',
 first:'school',campus:'school',menu:'charm',item:'bag',
 'school-plot':'water',flora:'pot',journal:'book',bug:'butterfly',specimen:'lens',treasures:'chest',
 album:'album',photo:'camera','lake-select':'camera','lake-view':'album','lake-album':'album',
 shelf:'medal',view:'camera',map:'map',districts:'compass',hunts:'finder',scenes:'camera',
 ride:'bus',greet:'wave',result:'gift','paths-result':'medal',home:'desk',cancel:'play','field-card':'lens',
 outfit:'outfit',souvenir:'camera',visit:'school'
}
export function coverArt(key:string,i:string){
 if(key==='notebook')return supplySticker('diary')
 if(key==='litter-route')return supplySticker('recycle')
 if(key==='seed-bag')return specimenArt('seeds')
 if(key==='typing'||key==='help')return gardenSticker('keyboard')
 if(key==='sound')return i==='mute'?icon(i):gardenSticker('sound')
 if(key==='library')return gardenSticker('books')
 const badge=covers[key]
 return badge?sticker(badge):icon(i)
}
const pages=new Set(['seed-bag','desk','decorate','board','campus','notebook','help','school-plot','flora','journal','bug',
 'specimen','treasures','album','photo','lake-select','lake-view','lake-album','shelf','library','view','map',
 'districts','hunts','scenes','ride','field-card'])
export const skinFor=(key:string)=>pages.has(key)?'journal':'keyring'
