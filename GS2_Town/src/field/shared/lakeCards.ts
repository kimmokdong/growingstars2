import {lakeSpots} from '../../town/lakePlan.ts'
import {skyAt} from '../../town/daylight.ts'
import type {Season} from '../../town/seasons.ts'

export type CardLight='day'|'sunset'|'night'|'rain'|'snow'
export type LakeCard={id:string;day:string;season:Season;light:CardLight}

// 장면당 세 장. 첫 발견 날짜와 색을 간직하도록 그림에 쓰이는 값만 보관한다.
export const subjects=['LakeMill','LakeButterfly','LakeRose','LakeHeron','LakeSplash','LakeFair'] as const
export type LakeSite=typeof subjects[number]
export const cardIds=subjects.flatMap(site=>[0,1,2].map(n=>site+'-'+n))
export const cardSite=(id:string)=>id.split('-')[0]
export const siteName=(id:string)=>lakeSpots.find(q=>q.id===cardSite(id))?.name??''
export function finishedSites(cards:LakeCard[]=[]){
 return subjects.filter(site=>[0,1,2].every(i=>cards.some(c=>c.id===site+'-'+i))).length
}
export function cardLight(now:number,weather:string,season:Season):CardLight{
 const sky=skyAt(now,weather,season)
 return sky.snow?'snow':sky.rain?'rain':sky.dark>.7?'night':sky.amber>.65?'sunset':'day'
}
export function validCards(cards:LakeCard[],walks:string[]){
 return Array.isArray(cards)&&cards.length<=cardIds.length&&cards.every(c=>c&&cardIds.includes(c.id)&&
  walks.includes(cardSite(c.id))&&typeof c.day==='string'&&/^\d{4}-\d\d-\d\d$/.test(c.day)&&
  ['spring','summer','autumn','winter'].includes(c.season)&&['day','sunset','night','rain','snow'].includes(c.light))&&
  new Set(cards.map(c=>c.id)).size===cards.length
}
