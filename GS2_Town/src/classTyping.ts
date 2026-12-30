import type { Student } from './data'
import type { Link } from './sync'
import { icon } from './icons.ts'
import { correction, typingLength, typingLetters, typingMatch, typingMinimum } from './field/shared/typing.ts'

const letterIcons = ['flower', 'send', 'leaf']
const scenery = `<div class="ct-sky">
  <svg class="ct-scene" viewBox="0 0 500 110" preserveAspectRatio="none" aria-hidden="true">
    <circle fill="#ffeda2" cx="458" cy="26" r="16"/><circle fill="#44578c" cx="450" cy="20" r="14"/>
    <path d="M0 79Q63 38 140 75T300 76Q360 25 500 79V110H0" fill="#6084a5"/>
    <path d="M0 110V69Q87 114 200 83T412 81T500 75V110Z" fill="#316c7d"/>
    <path d="M0 110V88Q72 79 138 94T275 98Q376 66 500 90V110Z" fill="#284b60"/>
    ${[8,52,99,348,411,462].map((x, i) => `<g transform="translate(${x} ${i%3*7})"><path fill="#293e54" d="M0 88V65h29v23H0"/><path fill="#ae735f" d="M-5 66 14 53l20 13"/><path fill="#ffda85" d="M4 71h6v7H4zm13 0h7v10h-7z"/></g>`).join('')}
    ${[[24,17],[70,29],[115,10],[141,38],[207,24],[250,9],[318,31],[360,13],[427,33],[489,16]].map(([x,y],i) =>
      `<path class="ct-glint" style="animation-delay:-${i*.43}s" fill="#fff8cc" transform="translate(${x} ${y})" d="M0-4 1-1 4 0 1 1 0 4-1 1-4 0-1-1Z"/>`).join('')}
  </svg>
  <div class="ct-landmarks"><span id="ct-sender"></span><span id="ct-count"></span></div>
  <div class="ct-track" aria-hidden="true">
    <span id="ct-filled"></span>
    ${[1,2,3].map(i=>`<span class="ct-lamp" style="left:${i*100/3}%">${icon('star')}</span>`).join('')}
    <span id="ct-mail"><svg viewBox="0 0 40 30"><rect x="1" y="2" width="38" height="26" rx="4" fill="#ffe8be"/><path d="M2 27 20 12 38 27M2 4l18 14L38 4" stroke="#c87654" stroke-width="2" fill="#fff5dc"/><circle cx="20" cy="17" r="4" fill="#ea7557"/></svg></span>
  </div>
</div>`

const button = (key: string, text: string, symbol: string, primary = false) =>
  `<button type="button" class="s-choice${primary ? ' s-major' : ''}" data-ct="${key}">${icon(symbol)}${text}</button>`

const player = `<div class="ct-tabs" role="group" aria-label="편지 고르기">
  ${typingLetters.map((letter,i) => `<button type="button" data-ct="letter" data-index="${i}">${icon(letterIcons[i])}${letter.sender}</button>`).join('')}
  </div>
  ${scenery}
  <div class="ct-practice">
    <div id="ct-phrase" role="group" aria-live="polite"></div>
    <input id="ct-answer" lang="ko" type="text" inputmode="text" enterkeyhint="next" autocomplete="off" autocorrect="off" autocapitalize="off"
      spellcheck="false" aria-label="편지 문장 따라 쓰기" aria-describedby="ct-phrase ct-tip" placeholder="위 문장을 따라 써 보세요">
    <div class="ct-feedback"><span id="ct-tip" role="status"></span><button type="button" data-ct="fix" hidden>고칠 곳으로</button></div>
  </div>
  <div class="ct-actions">${button('close','교실로','back')}${button('next','다음 줄','arrow',true)}</div>`

export function startTyping(root: HTMLElement, link: Link<Student>, close: () => void, sent: () => void): () => void {
  const abort = new AbortController(), options = { signal: abort.signal }
  const epoch = link.state.epoch, returnNo = link.state.me.returnNo
  const usable = (s: Student) => s.epoch === epoch && s.me.online && s.me.zone === 'class' &&
    s.me.returnNo === returnNo && !s.me.activity && s.mode === 'free'
  const live = () => !abort.signal.aborted && root.isConnected && usable(link.state)
  const finished = new Set<number>()
  const select = <T extends HTMLElement = HTMLElement>(css: string) => root.querySelector<T>(css)!
  const control = (key: string) => select<HTMLButtonElement>(`[data-ct="${key}"]`)
  let answer: HTMLInputElement, tip: HTMLElement, words: HTMLElement
  let letter = 0, row = 0, started = 0, elapsed = 0, clean = 0, peak = 0
  let composing = false, missed = false, sending = false, retry = false
  let run = '', receipt = '', began: Promise<number> | undefined, timer = 0
  let priorReward = false
  const completed: string[] = []
  const current = () => typingLetters[letter]
  const line = () => current().lines[row]

  function track(progress: number) {
    const path = select('.ct-track')
    path.style.setProperty('--ct-progress', 100 * progress + '%')
    path.classList.toggle('done', row === 3)
    root.querySelectorAll('.ct-lamp').forEach((lamp,i) => lamp.classList.toggle('lit', i < row))
  }
  function message(text: string) {
    if (tip.textContent !== text) tip.textContent = text
  }
  function update() {
    const target = line()
    const { matched, wrong, complete } = typingMatch(target, answer.value, composing, answer.selectionStart ?? answer.value.length)
    if (wrong) missed = true
    for (let i = 0; i < words.children.length; i++) {
      const state = i < matched ? 'done' : i === matched ? wrong ? 'miss' : 'cursor' : ''
      if (words.children[i].className !== state) words.children[i].className = state
    }
    answer.setAttribute('aria-invalid', String(wrong))
    control('fix').hidden = !wrong
    control('next').disabled = !complete
    words.classList.toggle('ct-perfect', complete)
    track((row + matched / target.length) / 3)
    if (complete) message(missed ? '잘 고쳤어요! 이제 보내 볼까요?' : '정확해요! 엔터를 눌러 별을 켜요.')
    else if (wrong) message(matched === target.length ? '마지막 글자 뒤를 지워 보세요.' :
      `${matched + 1}번째는 ${target[matched] === ' ' ? '띄어쓰기' : '‘' + target[matched] + '’'}예요.`)
    else if (!answer.value) message(row ? `${row}번째 별을 켰어요. 다음 줄도 써 봐요.` : '띄어쓰기까지 맞추면 별이 켜져요.')
    else message(target[matched] === ' ' ? '한 칸 띄어 쓰세요.' : '천천히 끝까지 써 보세요.')
  }
  function nextLine() {
    composing = missed = false
    answer.value = ''
    answer.maxLength = line().length + 5
    const last = row === 2
    answer.enterKeyHint = last ? 'send' : 'next'
    const next = control('next')
    next.innerHTML = last ? icon('send') + '편지 보내기' : icon('arrow') + '다음 줄'
    select('#ct-count').textContent = `${row+1} / 3줄`
    words.setAttribute('aria-label', line())
    words.innerHTML = [...line()].map(c=>`<span aria-hidden="true">${c === ' ' ? '␣' : c}</span>`).join('')
    answer.setAttribute('aria-label', '따라 쓰기 · ' + line())
    update()
    answer.focus({ preventScroll: true })
  }
  function play(index: number) {
    letter = index
    row = clean = elapsed = started = 0
    retry = sending = false
    began = undefined
    run = crypto.randomUUID()
    receipt = crypto.randomUUID()
    completed.length = 0
    priorReward = link.state.me.journal?.stamps.some(k => k === 'typing') ?? false
    root.innerHTML = player
    answer = select<HTMLInputElement>('#ct-answer')
    tip = select('#ct-tip')
    words = select('#ct-phrase')
    select('#ct-sender').textContent = current().sender + '의 편지 · ' + current().title
    root.querySelectorAll<HTMLButtonElement>('[data-ct=letter]').forEach((tab,i) => {
      tab.setAttribute('aria-pressed', String(i === index))
      if (finished.has(i)) tab.insertAdjacentHTML('beforeend', icon('check'))
    })
    nextLine()
  }
  function result() {
    const mail = current(), length = typingLength(letter)
    const speed = Math.round(length * 60000 / Math.max(1000, elapsed))
    const best = peak > 0 && speed > peak
    peak = Math.max(peak, speed)
    finished.add(letter)
    const reward = !priorReward && link.state.me.journal?.stamps.some(k => k === 'typing')
    root.innerHTML = `${scenery}
      <div class="ct-end" role="status">
        <h3>${reward ? '첫 편지 도착!  +2 XP' : '별 세 개를 모두 켰어요!'}</h3>
        <p>${mail.reply}</p>
        <div><span>${length}자 완성</span><span>한 번에 ${clean}줄</span><span>${best ? '새 기록! ' : ''}분당 ${speed}자</span></div>
      </div>
      <div class="ct-actions">${button('again','다시 쓰기','revert')}${button('another','다른 편지','send',true)}</div>
      ${button('close','오늘의 교실로','back')}`
    select('#ct-sender').textContent = mail.place + ' · ' + mail.sender + '의 답장'
    select('#ct-count').textContent = '별 3개'
    track(1)
    control('another').focus({ preventScroll: true })
  }

  // 입력한 글자는 전송하지 않고 정확히 완성했을 때 고정된 원문만 확인 요청에 넣는다.
  async function begin() {
    if (!link.connected || !live()) return 0
    const ok = await link.send('typing-start', { letter }, true, run)
    return ok ? performance.now() : 0
  }
  function failed() {
    if (!live()) return
    sending = false
    retry = true
    message('연결되면 이 화면에서 다시 보내 주세요.')
    control('next').disabled = false
    control('next').textContent = '다시 보내기'
    control('next').focus()
  }
  async function deliver() {
    if (sending || !live()) return
    sending = true
    control('next').disabled = true
    control('next').textContent = '보내는 중'
    message('편지가 마을을 지나가고 있어요.')
    const ready = await (began ??= begin())
    if (!live()) return
    if (!ready) { began = undefined; failed(); return }
    const wait = typingMinimum(letter) - (performance.now() - ready)
    if (wait > 0) await new Promise<void>(resolve => { timer = window.setTimeout(resolve, wait + 25) })
    if (!live()) return
    const ok = link.connected && await link.send('typing-finish', { run, lines: [...completed] }, true, receipt)
    if (!live()) return
    if (!ok) { failed(); return }
    sent()
    result()
  }
  function advance() {
    if (!live() || sending) return
    if (retry) { void deliver(); return }
    if (composing || !typingMatch(line(),answer.value).complete) return
    if (!missed) clean++
    completed.push(line())
    row++
    if (row < 3) { nextLine(); return }
    elapsed = performance.now() - started
    track(1)
    answer.readOnly = true
    select('#ct-count').textContent = '3 / 3줄'
    void deliver()
  }
  root.addEventListener('input', e => {
    if (e.target !== answer || sending || retry) return
    if (!started && answer.value) {
      started = performance.now()
      began = begin()
      root.querySelectorAll<HTMLButtonElement>('[data-ct=letter]').forEach(tab => { tab.disabled = true })
    }
    update()
  }, options)
  root.addEventListener('compositionstart', e => {
    if (e.target === answer) composing = true
  }, options)
  root.addEventListener('compositionend', e => {
    if (e.target !== answer || sending || retry) return
    composing = false
    update()
  }, options)
  root.addEventListener('keydown', e => {
    if (e.isComposing || composing || e.keyCode === 229) return
    // 공용 게임 패널은 버튼 위주로 순환한다. 타자 화면에서는 중간에 입력란도 거친다.
    if (e.key === 'Tab' && answer.isConnected && !answer.readOnly) {
      const lastTab = [...root.querySelectorAll<HTMLButtonElement>('[data-ct=letter]:enabled')].at(-1)
      const firstAction = control('fix').hidden ? control('close') : control('fix')
      if ((e.shiftKey && e.target === firstAction) || (!e.shiftKey && e.target === lastTab)) {
        e.preventDefault()
        answer.focus()
        return
      }
    }
    if (e.target !== answer) return
    if (e.key === 'Escape') { e.preventDefault(); close() }
    else if (e.key === 'Enter') {
      e.preventDefault()
      if (!e.repeat) advance()
    }
  }, options)
  root.addEventListener('click', e => {
    const b = (e.target as Element).closest<HTMLButtonElement>('button[data-ct]')
    if (!b || b.disabled) return
    switch (b.dataset.ct) {
      case 'close': close(); break
      case 'letter': if (!started) play(Number(b.dataset.index)); break
      case 'again': play(letter); break
      case 'another': play((letter + 1) % typingLetters.length); break
      case 'next':
        if (composing) answer.blur()
        advance()
        break
      case 'fix': {
        const [start, end] = correction(line(), answer.value)
        answer.focus()
        answer.setSelectionRange(start,end)
        break
      }
    }
  }, options)
  play(0)
  const unwatch = link.watch(s => {
    if (!abort.signal.aborted && root.isConnected && !usable(s)) close()
  })
  return () => {
    abort.abort()
    unwatch()
    clearTimeout(timer)
    if (document.activeElement === answer) answer.blur()
  }
}
