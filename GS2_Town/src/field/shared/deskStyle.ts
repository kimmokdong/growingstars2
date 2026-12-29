import {finishedSites,type LakeCard} from './lakeCards.ts'

// 학생 화면과 서버에서 같은 목록으로 소유 조건을 검증한다.
export const souvenirs={
  whale:{name:'물방울 고래',level:1,sites:1},
  mill:{name:'노을 풍차',level:1,sites:3},
  mail:{name:'별빛 우체통',level:1,sites:6}
} as const
export const deskOptions = {
  mat: {
    mint:  { name: '민트', level: 1, color: 0x93d7c7, edge: 0x328978, accent: 0xf28d68 },
    peach: { name: '복숭아', level: 1, color: 0xffb49c, edge: 0xcd685e, accent: 0x69bcb3 },
    sky:   { name: '소다', level: 1, color: 0x99ccf1, edge: 0x477eae, accent: 0xf6b849 },
    dusk:  { name: '별밤', level: 2, color: 0x7169ac, edge: 0x474775, accent: 0xffcc65 },
  },
  plant: {
    none: { name: '비우기', level: 1 },
    sprout: { name: '새싹', level: 1 },
    daisy: { name: '데이지', level: 1 },
    berry: { name: '딸기', level: 2 },
  },
  charm: {
    none: { name: '비우기', level: 1 },
    bunny: { name: '토끼', level: 1 },
    duck: { name: '오리', level: 1 },
    star: { name: '별빛', level: 3 },
    ...souvenirs,
  },
} as const

export type DeskStyle = { [K in keyof typeof deskOptions]: keyof (typeof deskOptions)[K] }
export const deskSlots = ['mat', 'plant', 'charm'] as const

export function validDeskStyle(input: unknown, level: number, cards?:LakeCard[]): input is DeskStyle {
  if (!Number.isInteger(level) || level < 1 || !input || typeof input !== 'object' || Array.isArray(input)) return false
  if (Object.keys(input).length !== deskSlots.length) return false
  return deskSlots.every(slot => {
    const key = (input as Record<string, unknown>)[slot]
    const choices: Record<string, { level: number;sites?:number }> = deskOptions[slot]
    return Object.hasOwn(input, slot) && typeof key === 'string' &&
      Object.hasOwn(choices, key) && level >= choices[key].level &&
      (!choices[key].sites || finishedSites(cards) >= choices[key].sites!)
  })
}

export function initialDeskStyle(id: string): DeskStyle {
  const tint = (Number(id.slice(-2)) || 1) - 1
  return { mat: (['mint', 'peach', 'sky'] as const)[Math.abs(tint) % 3], plant: 'none', charm: 'none' }
}

export function sameDeskStyle(a?: DeskStyle, b?: DeskStyle) {
  return a?.mat === b?.mat && a?.plant === b?.plant && a?.charm === b?.charm
}
