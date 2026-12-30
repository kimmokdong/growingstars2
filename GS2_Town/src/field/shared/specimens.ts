import {isSpecies,species} from './bugs.ts'
import {fishCards} from './wildCards.ts'

// 가방·책상·학급 전시가 같은 채집 목록을 쓴다. 옛 숫자 장식은 저장 파일에만 남긴다.
const fish=new Set<string>(fishCards.map(row=>row[0]))

// 이전 저장의 종 이름 뒤에 붙은 번호만 벗긴다. 'ff-'로 시작하는 원래 종 ID는 유지한다.
export function storedSpecies(key:string){
 if(isSpecies(key))return key
 const base=typeof key==='string'&&/^(.+)-[0-3]$/.exec(key)?.[1]
 if(isSpecies(base))return base
}

export function activeSample(item:string|null,key?:string|null){
 if(item==='life')return isSpecies(key)
 if(item==='fish')return !!key&&fish.has(key)
 return true
}
export function activeSamples(item:string|null,keys:string[]=[]){
 if(item==='life')return [...new Set(keys.map(storedSpecies).filter(isSpecies))]
 return item==='fish'?keys.filter(key=>activeSample(item,key)):keys
}

// 포획 기록의 정수 길이와 쌀바구미처럼 소수점이 있는 도감 기준 길이를 함께 읽는다.
export function bugSpecimen(key:string){
 const match=/^bug-(.+)-(\d{1,3}(?:\.\d{1,2})?)$/.exec(key)
 if(!match)return
 const kind=match[1]
 if(isSpecies(kind))return {species:kind,mm:Number(match[2])||species[kind].mm}
}
