import {parseVariant,species,variant,type Species} from './bugs.ts'
import {fishCards} from './wildCards.ts'

// 가방·책상·학급 전시가 같은 채집 목록을 쓴다. 옛 숫자 장식은 저장 파일에만 남긴다.
const bugs=new Set(Object.entries(species).flatMap(([key,info])=>
 info.patterns.map((_,pattern)=>variant({species:key as Species,pattern}))))
const fish=new Set<string>(fishCards.map(row=>row[0]))

export function activeSample(item:string|null,key?:string|null){
 if(item==='life')return !!key&&bugs.has(key)
 if(item==='fish')return !!key&&fish.has(key)
 return true
}
export function activeSamples(item:string|null,keys:string[]=[]){
 return item==='life'||item==='fish'?keys.filter(key=>activeSample(item,key)):keys
}

// 포획 기록의 정수 길이와 쌀바구미처럼 소수점이 있는 도감 기준 길이를 함께 읽는다.
export function bugSpecimen(key:string){
 const match=/^bug-(.+)-(\d{1,3}(?:\.\d{1,2})?)$/.exec(key)
 if(!match)return
 const bug=parseVariant(match[1])
 if(bug)return {...bug,mm:Number(match[2])||species[bug.species].mm}
}
