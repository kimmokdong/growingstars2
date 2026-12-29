import {importedFish} from './fishSources.ts'
import type {BioCard} from './ecology.ts'

export type Water='river'|'lake'|'jungle'|'reef'|'sand'|'coast'|'blue'|'kelp'
export type Gait='school'|'cruise'|'hover'|'bottom'|'ambush'|'eel'|'flat'|'roam'
export type Maneuver='dash'|'graze'|'rise'|'dive'|'cover'|'display'|'sift'|'stalk'|'drift'|'shoal'|'settle'|'pick'|'glide'

// 표본 크기는 mm. 속도와 꼬리 각속도, 관찰 수조 내 높이(바닥 0~수면 1)는 연출값이다.
export type FishTrait=Omit<BioCard,'measure'|'action'> & {
 asset:number;measure?:string;mode:Gait;move:Maneuver
 depth:number;speed:number;beat:number;count:number;action:string;active:string
}
export type FishGroup={id:string;name:string;habitat:Water;fish:FishTrait[]}

// 기존 학급 기념품 ID와 수족관의 연결은 그대로 유지한다.
export const originals:Record<string,number>={
 koi:3325,sunny:3327,loach:3333,catfish:3101,goldfish:3326,guppy:3383,betta:3386,neon:3384,
 ...importedFish
}
