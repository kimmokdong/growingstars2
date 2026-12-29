import type {Group,Scene} from 'three'

// 실제 표본과 관찰 카메라에 맞춘 모형 배율을 분리한다. 크기는 측정 부위 기준 mm 단위.
export type BioCard={
 id:string;name:string;latin:string;sizeMm:number;measure:string
 habitat:string;fact:string;source:string;action?:string;example?:boolean
}
export type Life={
 actors:{root:Group;radius:number}[]
 tick:(t:number)=>void
 state:(index:number)=>string
 react?:(index:number)=>void
}
export type Zone={
 id:string;name:string;cards:BioCard[];night?:boolean
 water?:import('./fishTraits.ts').Water
 build?:(scene:Scene,seed:number)=>Life
}
