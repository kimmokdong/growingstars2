import {crops} from './crops.ts'
import {familyOf} from './discovery.ts'

// 실제 채집 개체와 전시 수조의 표본, 화분에 쓸 종자를 섞지 않는다.
export type Study={plants:string[];field:string[];seeds:string[]}
export const emptyStudy=():Study=>({plants:[],field:[],seeds:[]})
export const plantsById=new Map(crops.map(c=>[c.id,c]))
export function validStudy(value:Study){
 const list=(a:string[],ok:(n:string)=>boolean)=>Array.isArray(a)&&new Set(a).size===a.length&&a.every(n=>typeof n==='string'&&ok(n))
 return !!value&&list(value.plants,id=>plantsById.has(id))&&list(value.seeds,id=>value.plants.includes(id))&&
  list(value.field,name=>!!familyOf(name))
}
