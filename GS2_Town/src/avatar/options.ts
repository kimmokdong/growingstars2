import type { Group, Object3D } from 'three'
import type {Tool} from '../field/shared/people.ts'
export type {Tool}

// 외형은 카드 번호와 견본 번호 또는 24비트 색만 전달한다. 능력치나 진행 상태가 들어갈 자리가 없다.
export interface Look {
  type: number; face: number; eyes: number; brows: number; nose: number; mouth: number; hair: number
  skin: number; hairColor: number; eyeColor: number
  top: number; bottom: number; shoes: number; bag: number; weapon: number
  topColor: number; bagColor: number; bottomColor:number; shoesColor:number
}
export type Expression = 'neutral' | 'smile' | 'focus' | 'joy'
export type Action = 'dig' | 'pick' | 'pierce' | 'idle' | 'walk' | 'run' | 'sit' | 'gather' | 'attack' | 'dodge' | 'skill' | 'hurt' | 'happy' | 'tool'
export interface Pose {
  action: Action
  phase: number
  time: number
  move: number
  combo: number
  wake?: number
  armed?: boolean
  tool?: Tool
  expression?: Expression
  photo?: 'smile' | 'wave' | 'cheer' | 'hello'
  greeting?: 'wave' | 'thanks' | 'cheer'
  fishing?: import('./angling.ts').RodMotion
}
export interface Avatar {
  root: Group
  pose: (p: Pose) => void
  tip: Object3D
  net?: Object3D
  dispose: () => void
}
export interface EditorOptions {
  look: Look
  step: 'face' | 'outfit'
  first: boolean
  onApply: (look: Look) => void
  onCancel: () => void
}

export const skinTone='#ffc79f'
export const fixedLook=(look:Look):Look=>({...look,bottomColor:look.bottomColor??0,shoesColor:look.shoesColor??0,skin:1,face:4,nose:0})
export const lookHint='자유 활동 때 모습을 바꿀 수 있어요.'
export const hairColors = ['#242f53','#372c31','#684135','#924d39','#b97848','#79518a','#2e5b61','#484c6c']
export const eyeColors = ['#76412d','#3b3549','#437955','#436cac','#724f93','#b77628']
export const topColors = ['#ffbf16','#f27399','#73dfbf','#a683eb','#4279da','#fafff9','#f76b4a','#2e5465']
export const bagColors = ['#0faeac','#ef96b5','#72beec','#9f7acb','#2157b5','#ffb43d','#ef6445','#3f445e']

export const cards = {
  type: ['남학생','여학생'],
  face: ['달걀형','동그란형','갸름한형','복숭아형','부드러운 턱선','통통한 볼'],
  eyes: ['동그란 눈','또렷한 눈','순한 눈','반달눈','고양이 눈','초롱눈'],
  brows: ['부드러운 활','단정한 일자','힘찬 눈썹','가는 초승달','도톰한 눈썹'],
  nose: ['작은 코','오뚝한 코','둥근 코','짧은 코'],
  mouth: ['작은 미소','편안한 입','올라간 입꼬리','수줍은 미소','활짝 미소'],
  hair: ['바람 숏컷','포근한 앞머리','구름 곱슬','가벼운 단발','높이 묶은 머리','긴 생머리','리본 양갈래','옆가르마 숏컷','사과 머리','물결 단발','양쪽 당고','쉼표 머리',
    '스포츠 컷','댄디 투블록','리젠트 컷','스파이키 컷'],
  top: ['별빛 후드','맨투맨','바시티 재킷','반팔 티셔츠','소풍 조끼','누빔 재킷','해바라기 정원사','숲길 탐험가','별빛 마법사','은빛 기사','바다 선원','겨울 축제'],
  bottom: ['반바지','조거 팬츠','플리츠 치마','와이드 팬츠'],
  shoes: ['러닝화','하이탑','슬립온','레인 부츠'],
  bag: ['별 배낭','버클 가방','크로스백','벗기','현장학습 가방'],
  weapon: ['혜성 연필','파도 자','보관'],
} as const

// 기본 옷 0~5는 종전 번호를 유지한다. 테마 상의도 개별 착용할 수 있다.
export const ensembles:Partial<Record<number,Partial<Look>>>={
  6:{topColor:2,bottom:3,bottomColor:0,shoes:3,shoesColor:3,bag:3},
  7:{topColor:256+0xc5874e,bottom:0,bottomColor:5,shoes:1,shoesColor:2,bag:4,bagColor:5},
  8:{topColor:256+0x59489a,bottom:2,bottomColor:0,shoes:1,shoesColor:5,bag:3},
  9:{topColor:256+0x334e81,bottom:1,bottomColor:7,shoes:3,shoesColor:1,bag:3},
  10:{topColor:5,bottom:0,bottomColor:0,shoes:2,shoesColor:1,bag:3},
  11:{topColor:256+0xd52e49,bottom:1,bottomColor:7,shoes:3,shoesColor:7,bag:3},
}
export const colors = { hairColor: hairColors, eyeColor: eyeColors, topColor: topColors, bagColor: bagColors,
  bottomColor:['#21355f','#4988b3','#b48b6a','#e0bb7d','#795387','#46755f','#fa8194','#353944'],
  shoesColor:['#fffef9','#314867','#ef576a','#f6ab32','#68c0aa','#9d7abb','#1b82cd','#393c46'] }
// 기존 카드 번호는 유지하고 RGB를 별도 범위에 넣어 검정과 첫 견본도 구분한다.
export const rgbBase=256
export function pigment(part:Swatch,id:number,stock=colors[part][0]){
  return id>=rgbBase?'#'+(id-rgbBase).toString(16).padStart(6,'0'):id?colors[part][id]??stock:stock
}
export type Part = keyof typeof cards
export type Swatch = keyof typeof colors
export const labels: Record<Part|Swatch,string> = {
  type:'성별',bottomColor:'아래옷 색',shoesColor:'신발 색',face:'얼굴형',eyes:'눈',brows:'눈썹',nose:'코',mouth:'입',hair:'머리',
  hairColor:'머리색',eyeColor:'눈동자색',top:'윗옷',bottom:'아래옷',shoes:'신발',bag:'가방',
  weapon:'학용품',topColor:'윗옷 색',bagColor:'가방 색',
}
export const swatchNames: Record<Swatch,string[]> = {
  bottomColor:['기본','청바지','모카','모래','포도','솔잎','산딸기','흑연'],
  shoesColor:['기본','남색','체리','망고','민트','라벤더','파랑','차콜'],
  hairColor:['밤하늘','흑갈색','초콜릿','적갈색','꿀밤색','자두빛','청록빛','회보라'],
  eyeColor:['갈색','흑갈색','숲빛','바다색','보랏빛','호박색'],
  topColor:['햇살','딸기','민트','라일락','파랑','우유','코랄','짙은 청록'],
  bagColor:['청록','분홍','하늘','보라','남색','귤색','주홍','먹색'],
}

const base: Look = {
  type:0,face:0,eyes:0,brows:0,nose:0,mouth:0,hair:0,skin:1,hairColor:0,eyeColor:0,
  top:0,bottom:0,shoes:0,bag:0,weapon:0,topColor:0,bagColor:0,bottomColor:0,shoesColor:0,
}
export const presets=['햇살','벚꽃','푸른 하늘','라일락']
const students: Look[] = [
  base,
  {...base,type:1,face:1,eyes:2,mouth:2,hair:4,hairColor:2,eyeColor:5,top:1,bottom:2,shoes:1,bag:1,weapon:1,topColor:1,bagColor:1},
  {...base,face:2,eyes:1,brows:2,nose:1,mouth:1,hair:2,hairColor:1,eyeColor:2,top:2,bottom:1,shoes:1,bag:2,weapon:0,topColor:4,bagColor:5},
  {...base,type:1,face:0,eyes:0,brows:1,mouth:0,hair:5,hairColor:5,eyeColor:4,top:3,bottom:0,shoes:2,bag:0,weapon:1,topColor:2,bagColor:2},
  {...base,type:1,face:2,eyes:1,brows:1,nose:1,hair:3,hairColor:1,eyeColor:3,top:0,bottom:2,shoes:2,bag:1,topColor:3,bagColor:3},
]
export function defaultLook(index=0): Look {
  const n = Math.max(0,Math.trunc(index))
  if (n<students.length) return {...students[n]}
  return {
    ...students[n%students.length],type:n%2,face:n%3,eyes:(n*5)%3,hair:n%6,
    hairColor:n%8,eyeColor:(n*5)%6,top:n%4,bottom:(n*2)%3,
    shoes:Math.floor(n/4)%3,bag:(n+1)%4,topColor:1+n%7,bagColor:(n*3)%8,
  }
}

// 내 첫 모습에만 쓰고, 주변 학생과 전시용 견본은 원래 조합을 유지한다.
export function startingLook(index=0){
  const look=fixedLook(defaultLook(index))
  if(look.type===1)look.hair=5
  return look
}

export const idle: Pose = {action:'idle',phase:0,time:0,move:0,combo:0}
