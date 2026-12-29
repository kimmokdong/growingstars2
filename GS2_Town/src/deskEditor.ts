import type { Student } from './data'
import {finishedSites} from './field/shared/lakeCards.ts'
import { deskOptions, deskSlots, initialDeskStyle, sameDeskStyle, validDeskStyle, type DeskStyle } from './field/shared/deskStyle.ts'
import { action } from './student-action.ts'
import { icon } from './icons.ts'

const headings = { mat: '책상 매트', plant: '작은 화분', charm: '미니어처' }
const color = (n: number) => '#' + n.toString(16).padStart(6, '0')

// 작은 카드에서도 모양으로 구별할 수 있도록 실제 소품과 같은 색과 실루엣을 쓴다.
function drawing(key: DeskStyle[keyof DeskStyle]) {
  if(key==='whale')return '<path fill="#339dbc" d="M43 33q9-4 7-12-7 0-8-9 7 0 10 6 1-6 7-8 1 8-5 11 3 16-13 19"/><ellipse cx="26" cy="34" rx="21" ry="17" fill="#65c8df"/><path d="M8 40q12 9 33-1-14 23-33 1" fill="#fffbdb"/><circle cx="16" cy="32" r="2.5" fill="#18415f"/><path fill="#3fa3cd" d="M26 36q15-5 11 9-8-1-11-9"/><path fill="none" stroke="#45accf" stroke-width="3.5" stroke-linecap="round" d="M26 16q-2-12-9-8m9 8q2-13 10-10"/>'
  if(key==='mill')return '<path fill="#f6cf80" stroke="#be7752" stroke-width="2" d="m17 52 5-31h16l5 31z"/><path fill="#b44839" d="M14 22 30 5l16 17Z"/><path stroke="#694c42" fill="none" stroke-width="7" d="M30 52V41"/><g transform="rotate(22,30,25)" fill="#fff4ce" stroke="#ae643c" stroke-width="1.5">'+[0,90,180,270].map(a=>'<path transform="rotate('+a+',30,25)" d="M30 25 26 4h9l-1 15Z"/>').join('')+'</g><circle cx="30" cy="25" r="5" fill="#316663"/>'
  if(key==='mail')return '<path fill="#665ca2" d="M26 40h8v11h9v4H17v-4h9z"/><rect width="40" height="36" x="10" y="9" rx="9" fill="#ce534e"/><path d="M9 19a21 15 0 0 1 42 0Z" fill="#fa8064"/><rect x="16" y="21" width="28" height="4" fill="#63374c" rx="2"/><path fill="#ffcc63" d="m30 26 3 5 6 1-5 4 1 6-5-3-5 3 1-6-5-4 6-1Z"/>'
  if (Object.hasOwn(deskOptions.mat, key)) {
    const mat = deskOptions.mat[key as DeskStyle['mat']]
    const stars = key === 'dusk' ? '<path fill="#fff1af" d="m23 18 2 5 5 2-5 2-2 5-2-5-5-2 5-2Zm12 9 1 3 3 1-3 1-1 3-1-3-3-1 3-1Z"/>' : ''
    return `<g transform="rotate(-9 30 30)"><rect x="6" y="14" width="48" height="34" rx="6" fill="${color(mat.edge)}"/>
      <rect x="6" y="11" width="48" height="34" rx="6" fill="${color(mat.color)}"/>
      <rect x="10" y="15" width="40" height="26" rx="4" stroke="#fff9ec" stroke-width="1.5" stroke-dasharray="4 2" fill="none"/>
      <path fill="${color(mat.accent)}" d="M39 33h15v8H39z"/>${stars}</g>`
  }
  if (key === 'none') return '<circle cx="30" cy="30" r="17" fill="none" stroke="#b9c9ba" stroke-width="3" stroke-dasharray="5 4"/><path d="M19 30h22" stroke="#759282" stroke-width="3.5" stroke-linecap="round"/>'
  const face = '<g fill="#503f38"><circle cx="23" cy="32" r="2.3"/><circle cx="37" cy="32" r="2.3"/></g><g fill="#ffa89b"><ellipse cx="18" cy="37" rx="4" ry="2.4"/><ellipse cx="42" cy="37" rx="4" ry="2.4"/></g>'
  if (key === 'bunny') return `<g stroke="#c39475" stroke-width="2.3" fill="#fff4df"><path d="M15 24C5-3 27-3 27 20h6C34-3 55-3 45 24a20 15 0 1 1-30 0Z"/><ellipse cx="30" cy="35" rx="21" ry="16"/></g>
    <path d="m18 10 3 9m21-9-3 9" stroke="#f6a69c" stroke-width="5" stroke-linecap="round"/>${face}<path d="m27 36 3 3 3-3" fill="#7d4c46"/>`
  if (key === 'duck') return `<path fill="#ffcd52" stroke="#df8f3b" stroke-width="2" d="M9 33q0-16 15-19L22 7q6 0 10 5l5-5 1 7q13 5 13 19c0 22-42 22-42 0Z"/>${face}<ellipse fill="#e97d3e" cx="30" cy="38" rx="8" ry="4.5"/>`
  if (key === 'star') return `<path stroke="#cc853b" stroke-width="2.4" stroke-linejoin="round" fill="#ffda68" d="m30 6 8 15 17 3-12 12 3 17-16-9-16 9 3-17L5 24l17-3Z"/>${face}<path d="M27 37q3 4 6 0" fill="none" stroke="#81483c" stroke-width="2"/>`
  const flower = key === 'daisy' ? `<g fill="#fffdf0" stroke="#e7ca8b" stroke-width="1.3">${Array.from({length: 6}, (_, i) => `<ellipse cx="30" cy="8" rx="5" ry="7" transform="rotate(${60*i} 30 17)"/>`).join('')}</g><circle cx="30" cy="17" r="6.5" fill="#ffba38"/>`
    : key === 'berry' ? '<path fill="#ea5950" d="M30 30Q7 11 30 9q23 2 0 21"/><path fill="#458c58" d="m30 4 3 4 7-1-6 7-4-3-4 3-6-7 7 1Z"/><path stroke="#ffe7ad" stroke-width="2" d="M26 16v3m7-3v3m-3 2v3"/>' : ''
  return `<path stroke="#579450" stroke-width="3" fill="none" d="M30 38V16"/><g transform="translate(0 ${key==='sprout'?-8:1})"><path d="M30 33Q11 35 11 19q18-1 19 14" fill="#478f65"/><path d="M30 33Q33 16 50 19q-2 17-20 14" fill="#84bc4d"/></g>${flower}
    <path fill="#d77951" d="M15 35h30l-4 16q-1 4-11 4t-11-4Z"/><rect x="13" y="33" width="34" height="7" rx="3" fill="#ffa96a"/><circle cx="30" cy="46" r="3" fill="#fff0c9"/>`
}

export function art(key: DeskStyle[keyof DeskStyle]) {
  return `<svg viewBox="0 0 60 60" aria-hidden="true">${drawing(key)}</svg>`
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
