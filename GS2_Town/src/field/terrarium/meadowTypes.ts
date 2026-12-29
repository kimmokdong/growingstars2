import type {BioCard} from './ecology.ts'

export type InsectKind='ant'|'beetle'|'weevil'|'butterfly'|'moth'|'fly'|'bee'|'dragon'|'hopper'|'cricket'|'bug'|'mantis'|'stick'|'cicada'|'roach'
export type InsectMove='trail'|'graze'|'nectar'|'patrol'|'hover'|'jump'|'hide'|'lunge'|'signal'|'climb'|'bask'|'dig'|'sip'|'prowl'|'swim'|'submerge'|'skate'

// 모든 신규 항목은 내려받은 원본과 연결된다. 체장과 날개폭은 mm,
// pace와 beat는 학습용 근접 화면에서 읽기 쉽게 조절한 이동 배율과 초당 날개 주기다.
export type MeadowCard=BioCard & {
 kind:InsectKind;move:InsectMove;pace:number;beat:number;example:boolean
 action:string;active:string
}
