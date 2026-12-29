import type {LakeCard} from './lakeCards.ts'

// 교문 앞의 공동 정원. 접근 위치와 성장 기준은 화면과 서버가 공유한다.
export const garden={x:60.7,z:27,radius:3.35} as const
export const steps=[0,3,8,16] as const
export const gardenNames=['씨앗','새싹','꽃밭','나비 정원'] as const
export const stamps={
 plot:'학교 텃밭',
 role:'오늘의 역할',diary:'하루 기록',typing:'별빛 타자',tend:'정원 돌봄',sort:'분리배출',donate:'곤충 기증',observe:'유리장 관찰',
 life:'곤충 채집',fish:'물고기 관찰',explore:'풍경 엽서',dig:'보물 발굴',quest:'학용품 모험',battle:'방해꾼 전투',share:'반 전시',lake:'호수공원 산책'
} as const
export type Stamp=keyof typeof stamps
export const missions=[
 {id:'care',name:'작은 정원사',icon:'leaf',tasks:['plot','tend','sort','donate','observe']},
 {id:'explore',name:'마을 탐험가',icon:'compass',tasks:['life','explore','fish','dig','lake']},
 {id:'create',name:'우리 반 주인공',icon:'star',tasks:['role','quest','battle','share','diary','typing']}
] as const
export type Mission=typeof missions[number]['id']
export type Campus={stage:0|1|2|3;points:number;goal:number;day:string;question:string}
export type Note={id:string;day:string;question:string;text:string;checked:boolean;reply:string;card?:string}
export type Journal={
 plot?:import('./plotPlan.ts').Plot
 level:number;xp:number;next:number;stamps:Stamp[];mission?:Mission;complete:boolean;tended:boolean;notes:Note[];walks?:string[];cards?:LakeCard[]
}
export type Review=Note & {student:string;art?:LakeCard}
export const schoolDay=(now:number)=>new Date(now+9*3600000).toISOString().slice(0,10)
export const levelOf=(xp:number)=>Math.min(10,1+Math.floor(xp/10))
