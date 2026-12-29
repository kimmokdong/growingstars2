export const typingLetters = [
  {
    sender: '봄이', title: '정원에 온 손님', place: '교문 앞 정원',
    lines: ['우리 반 꽃이 피었어', '나비가 살며시 앉았어', '날개에 작은 별이 있어'],
    reply: '다음에는 무슨 꽃이 필까? 교문 앞 정원에서 만나자!',
  },
  {
    sender: '솔', title: '바람을 탄 엽서', place: '한빛마을',
    lines: ['바람에 엽서 한 장이 날아갔어', '그네 아래에서 찾은 그 엽서에', '우리 학교가 그려져 있었어'],
    reply: '엽서는 무사히 도착했어. 이번에는 어떤 풍경을 담아 볼까?',
  },
  {
    sender: '여울', title: '풀숲 음악회', place: '학교 옆 풀밭',
    lines: ['아침 이슬이 맺힌 풀잎 사이로', '초록 메뚜기가 힘차게 뛰어올라', '풀밭의 지휘자가 되었단다'],
    reply: '풀밭에서 가만히 귀를 기울여 봐. 다음 음악회의 첫 소리가 들릴 거야.',
  },
] as const

export type TypingRun = { letter: number; id: string; started: number }

export function beginTyping(letter: unknown, id: string, now: number): TypingRun | null {
  if (typeof letter !== 'number' || !Number.isInteger(letter) || letter < 0 || letter >= typingLetters.length) return null
  if (typeof id !== 'string' || id.length < 6 || id.length > 90 || !Number.isFinite(now)) return null
  return { letter, id, started: now }
}

export const typingLength = (letter: number) => typingLetters[letter].lines.reduce((sum, row) => sum + row.length, 0)
export const typingMinimum = (letter: number) => typingLength(letter) * 35

// 직전에 시작한 편지, 세 줄의 순서와 내용을 대조한다. 교정 중인 글과 개인 속도는 받지 않는다.
export function validTypingFinish(run: TypingRun | undefined | null, data: unknown, now: number): boolean {
  if (!run || !data || typeof data !== 'object' || !Number.isFinite(now) || !Number.isFinite(run.started)) return false
  const result = data as { run?: unknown; lines?: unknown }
  const lines = result.lines, original = typingLetters[run.letter]?.lines
  if (result.run !== run.id || !original || !Array.isArray(lines) || lines.length !== original.length) return false
  return now - run.started >= typingMinimum(run.letter) && original.every((target, i) => target === lines[i])
}

// IME가 아직 조합 중인 글자는 일단 보류한다. 다음 글자를 넣거나 받침을 확정하면 다시 평가한다.
export function typingMatch(target: string, value: string, composing = false, caret = value.length) {
  const text = value.normalize('NFC')
  let matched = 0
  while (matched < target.length && text[matched] === target[matched]) matched++
  const complete = text === target
  const pending = composing && matched >= value.slice(0, caret).normalize('NFC').length - 1
  const wrong = matched < text.length && !pending
  return { matched, wrong, complete }
}

export function correction(target: string, value: string) {
  const { matched } = typingMatch(target, value)
  const text = value.normalize('NFC')
  const skip = text[matched] === target[matched + 1] && text.slice(matched) === target.slice(matched + 1, matched + 1 + text.length - matched)
  const start = text.slice(0, matched)
  // 조합형 한글을 보내는 입력기에서도 선택 범위는 원래 텍스트의 길이를 기준으로 잡는다.
  const index = (prefix: string) => {
    let n = 0
    while (n < value.length && value.slice(0, n).normalize('NFC') !== prefix) n++
    return n
  }
  return [index(start), index(skip ? start : text.slice(0, matched + 1))] as const
}
