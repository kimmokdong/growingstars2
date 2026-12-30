import type { Student } from './data'
import {finishedSites} from './field/shared/lakeCards.ts'
import { deskOptions, deskSlots, initialDeskStyle, sameDeskStyle, validDeskStyle, type DeskStyle } from './field/shared/deskStyle.ts'
import { action } from './student-action.ts'
import { icon } from './icons.ts'
import { specimenArt } from './student-art.ts'

const headings = { mat: '책상 매트', plant: '작은 화분', charm: '미니어처' }
export function art(key: DeskStyle[keyof DeskStyle]) {
  return key === 'none' ? '<svg viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="17" fill="none" stroke="#b9c9ba" stroke-width="3" stroke-dasharray="5 4"/><path d="M19 30h22" stroke="#759282" stroke-width="3.5" stroke-linecap="round"/></svg>' : specimenArt(key)
}

export function deskSummary(id: string, style = initialDeskStyle(id)) {
  return `<div class="ds-summary">${deskSlots.map(slot => {
    const key = style[slot]
    const names: Record<string, { name: string }> = deskOptions[slot]
    return key === 'none' ? '' : `<span>${art(key)}${names[key].name}${slot === 'mat' ? ' 매트' : ''}</span>`
  }).join('')}</div>`
}

export function changeDeskStyle(s: Student, draft: DeskStyle | undefined, slot: string, key: string) {
  const current = draft ?? s.me.decor ?? initialDeskStyle(s.me.id)
  const selection = { ...current, [slot]: key }
  return validDeskStyle(selection, s.me.journal?.level ?? 1,s.me.journal?.cards) ? selection : current
}

export function deskEditorHTML(s: Student, draft?: DeskStyle) {
  const saved = s.me.decor ?? initialDeskStyle(s.me.id)
  const value = draft ?? saved
  const level = s.me.journal?.level ?? 1
  const dirty = !sameDeskStyle(value, saved)
  const done=finishedSites(s.me.journal?.cards)
  const rows = deskSlots.map(slot => {
    const choices = Object.entries(deskOptions[slot]).map(([id, spec]) => {
      const goal='sites' in spec?Number(spec.sites):0
      if(goal&&!s.persistent)return ''
      const locked = level < spec.level||done<goal
      const selected = value[slot] === id
      const tag = locked ? `<b>${goal?'엽서 '+goal+'곳':'Lv. '+spec.level}</b>` : selected ? `<i>${icon('check')}</i>` : ''
      return `<button type="button" data-pick="decor:${slot}:${id}" aria-pressed="${selected}" ${locked ? 'disabled' : ''}>
        ${art(id as DeskStyle[keyof DeskStyle])}<span>${spec.name}</span>${tag}</button>`
    }).join('')
    return `<section class="ds-row" aria-label="${headings[slot]}"><h3>${headings[slot]}</h3><div>${choices}</div></section>`
  }).join('')
  const tip = level < 3 ? `${s.me.journal?.next ? s.me.journal.next - s.me.journal.xp + ' XP 뒤 ' : ''}${level === 1 ? '별밤 매트와 딸기 화분이' : '별빛 미니어처가'} 열려요.` : '하나씩 골라 내 책상에 놓아 봐요.'
  return `<div class="ds-note"><strong>Lv. ${level}</strong><span aria-live="polite">${dirty ? '저장하면 친구도 볼 수 있어요.' : tip}</span></div>
    ${rows}<div class="ds-actions">${action('decor:back', '돌아가기', 'back')}${action('decor:save', '저장하기', 'check', 's-major', dirty ? '' : 'disabled')}</div>`
}
