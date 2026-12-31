import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'

// node test/recall.mjs [edit|notice|quest|battle|finish|edge]
// 별도 검수 학급의 화면과 게임 입력으로만 재현한다. 상태 API와 QA 브리지는 읽기 전용이다.
process.env.GS2_URL ??= 'http://127.0.0.1:5302'
process.env.GS2_ROOM ??= 'test2'
process.env.GS2_EVIDENCE ??= fileURLToPath(new URL('../evidence/recall/', import.meta.url))
// 초기화 버튼을 누르는 시험이므로 브라우저나 네트워크를 열기 전에 대상부터 제한한다.
const target = new URL(process.env.GS2_URL)
assert.ok(target.protocol === 'http:' && target.hostname === '127.0.0.1' && target.port &&
  target.href === target.origin + '/' && process.env.GS2_ROOM === 'test2',
  '복귀 시험은 http://127.0.0.1:포트의 test2 방에서만 실행할 수 있습니다.')
process.env.GS2_URL = target.origin
const { base, room, harness, reset, quick, waitState, teacher, submit, read, btn, delay,
  choose, depart, follow, walk, press } = await import('./driver.mjs')
const { free, send, editorReady, ed, pick, part, inspectTV } = await import('./classroom.mjs')
const { enterBattle } = await import('./battle.mjs')
const cases = { edit, notice, quest, battle, finish, edge }
const keys = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(cases)
assert.ok(keys.every(k => Object.hasOwn(cases, k)))
const health = await (await fetch(base + '/api/health')).json()
assert.ok(health.app === 'gs2-town' && health.port === Number(new URL(base).port) && !health.dev && room === 'test2')
const h = await harness('recall')
const { state, shot } = h
const report = {
  room, base, health, chrome: h.browser.version(), headless: true,
  sizes: { teacher: [1366, 768], student: [1366, 768], tv: [1920, 1080] },
  notes: '전용 test2 가상 학급. 관찰값만 읽고 모든 상태 변경은 실제 버튼과 키보드로 보냈습니다.',
  runs: {}, errors: h.errors, warnings: h.warnings,
}
let t, p, v, run, key, packets, duplicate
const mark = (ok, text, result) => {
  run.checks.push({ text, ok: !!ok, result })
  assert.ok(ok, text)
  console.log('✓', text, result == null ? '' : JSON.stringify(result).slice(0, 260))
}
async function page(as, params = '') {
  const [width, height] = report.sizes[as]
  const tab = await h.open(as, params, { viewport: { width, height } })
  assert.equal(new URL(tab.url()).searchParams.get('room'), room)
  await tab.route('**/api/event?*', async route => {
    const url = new URL(route.request().url())
    if (url.origin !== base || url.searchParams.get('room') !== room) return route.abort()
    await route.continue()
  })
  return tab
}
async function tv() {
  if (v && !v.isClosed()) await v.close()
  v = await page('tv')
  packets = await inspectTV(v)
  return v
}
async function scene(name, ms = 100) {
  const tabs = { teacher: t, student: p, tv: v }
  const stamp = key + '-' + name
  const pages = Object.entries(tabs).filter(([, tab]) => tab && !tab.isClosed())
  await Promise.all(pages.map(([role, tab]) => shot(tab, stamp + '-' + role, ms)))
  run.scenes.push({ stamp, roles: pages.map(([k]) => k) })
}
const textIn = (page, selector, text, timeout = 5000) =>
  page.locator(selector).getByText(text, { exact: false }).first().waitFor({ timeout })
const mode = async label => v.locator('#v-mode').filter({ hasText: label }).waitFor({ timeout: 5500 })
const lessonState = s => s.zone === 'class' && s.mode === 'lesson' && !s.hero.sit && !s.activity && !s.trial && s.unlocked
async function cleanClass(linger = 300) {
  const end = await waitState(p, lessonState, 13500)
  await mode('수업 중')
  const frames = []
  const until = Date.now() + linger
  do {
    const q = await read(p)
    frames.push(q.hero.hp)
    assert.ok(lessonState(q) && q.hero.hp === 100 && !q.hero.armed)
    await delay(75)
  } while (Date.now() < until)
  const arrived = await waitState(p, s => lessonState(s) && s.prompt === '내 책상')
  const st = await state()
  const me = st.pupils.find(person => person.id === 's01')
  mark(me.zone === 'class' && !me.activity && !me.sit && st.mode === 'lesson' && arrived.at === st.seats.indexOf('s01'),
    '수업 전환 후 내 책상 옆에서 HP 100, 미완료 활동과 장비 해제',
    { samples: frames.length, minHp: Math.min(...frames), maxHp: Math.max(...frames), seat: end.at + 1, zone: end.zone })
  return arrived
}
async function reopen() {
  await free(t, 10)
  await mode('자유 활동')
  const start = await waitState(p, s => s.mode === 'free' && s.unlocked)
  await p.keyboard.down('Space')
  let walked
  try {
    walked = await waitState(p, s => Math.hypot(s.hero.x - start.hero.x, s.hero.z - start.hero.z) > .18, 2000)
  } finally { await p.keyboard.up('Space') }
  mark(walked.zone === 'class' && walked.hero.hp === 100, '자유 활동 재개 뒤 키보드 이동 확인')
}
async function recall() {
  const began = Date.now()
  await teacher(t, 'recall')
  const [s] = await Promise.all([
    waitState(p, q => q.mode === 'recall'),
    mode('교실 복귀'),
    p.locator('#s-recall').waitFor(),
    t.locator('#t-call[data-do=keep]').waitFor(),
  ])
  const elapsed = Date.now() - began
  const pub = await state('tv')
  mark(pub.mode === 'recall' && pub.returnAt > pub.serverTime, '교사·학생·TV가 같은 복귀 상태 수신',
    { elapsed, remainingMs: pub.returnAt - pub.serverTime, zone: s.zone, active: s.activity })
  return pub.returnAt
}
async function forceLesson() {
  await teacher(t, 'lesson')
  await submit(t)
}
async function go(target) {
  await choose(p, target)
  await depart(p)
  if (target === 'battle') return enterBattle(p)
  return follow(p, 91000)
}
async function edit() {
  await btn(p, 'first')
  await btn(p, 'setup')
  await editorReady(p)
  await part(p, 'hair').click()
  await pick(p, 2).click()
  await ed(p, 'next').click()
  await part(p, 'bag').click()
  await pick(p, 1).click()
  const message = '고른 모습은 그대로 두고, 교실에서 만나요.'
  const before = Date.now()
  await send(t, message)
  await textIn(p, '#s-broadcast', message)
  const elapsed = Date.now() - before
  await tv()
  await textIn(v, '#v-bottom', message)
  mark((await state()).count === 0 && (await read(p)).editor, '첫 등교 설정 중 방송 수신, 나중에 연 TV에도 같은 방송', { elapsed })
  await scene('draft')
  const deadline = await recall()
  await scene('draft-recall')
  await tv()
  await Promise.all([textIn(v, '#v-bottom', message), mode('교실 복귀')])
  const reopened = await state('tv')
  mark(reopened.returnAt === deadline && reopened.count === 0 && await pick(p, 1).getAttribute('aria-pressed') === 'true',
    '방송 중 TV 닫고 다시 열어도 복귀 시각과 학생 초안 유지')
  await scene('reopened')
  await waitState(p, s => s.editor && !s.playing && s.mode === 'lesson', 13000)
  await mode('수업 중')
  const inLesson = await state()
  mark(!inLesson.pupils[0].look && !inLesson.count && await pick(p, 1).getAttribute('aria-pressed') === 'true',
    '정리 종료 후 첫 등교 초안 유지, 저장하기 전에는 접속·외형 미확정', { deltaMs: Date.now() - deadline })
  await scene('draft-lesson')
  await ed(p, 'next').click()
  await p.getByRole('button', { name: '교실 둘러보기' }).click()
  const joined = await cleanClass()
  mark(joined.look.hair === 2 && joined.look.bag === 1 && joined.look.skin === 1,
    '외형과 착장을 적용하면 수업 중인 교실로 등교', joined.look)
  await scene('joined')
  await p.keyboard.press('m')
  const locked = p.locator('#s-panel [data-pick="go:battle"]')
  await locked.waitFor()
  mark(await locked.isDisabled(), '수업 시간 신규 전투 시작 불가')
  await p.keyboard.press('Escape')
  await teacher(t, 'clear')
  await p.locator('#s-broadcast').waitFor({ state: 'hidden' })
  await v.locator('#v-bottom').waitFor({ state: 'hidden' })
  await reopen()
  const token = '가상메모_복귀화면검수_2471'
  await t.locator('[data-do=seat][data-val=s01]').click()
  await t.locator('[name=memo]').fill(token)
  await submit(t)
  await t.locator('#t-dialog').waitFor({ state: 'hidden' })
  const privateState = await state()
  await waitState(p, q => q.rev >= privateState.rev)
  await v.reload()
  await mode('자유 활동')
  mark(privateState.pupils[0].note === token && packets.length > 2 &&
    !packets.join('').includes(token) && !JSON.stringify(await state('tv')).includes(token) &&
    !JSON.stringify(await state('student')).includes(token) && !(await v.locator('body').innerText()).includes(token),
    '교사 메모 시험 문구가 학생·TV 상태와 실제 TV 수신 데이터·화면에 노출되지 않음')
  const initial = await state()
  duplicate = await page('student')
  await btn(duplicate, 'continue')
  await duplicate.locator('[data-pick="retry-join"]').waitFor()
  const rejected = await read(duplicate)
  mark(rejected.paused && !rejected.playing && (await read(p)).unlocked,
    '같은 학생의 두 번째 창은 안내만 표시되고 기존 창에서 조작 유지')
  await shot(duplicate, 'edit-duplicate-blocked')
  const twice = await state()
  mark(initial.count === 5 && twice.count === initial.count && twice.logs.filter(x => x.kind === 'presence').length === 1,
    '같은 학생 창 두 개를 열어도 등교 인원과 접속 기록 유지', { count: twice.count })
  await duplicate.close()
  await p.keyboard.press('p')
  await btn(p, 'face')
  await editorReady(p)
  const next = (joined.look.eyes + 1) % 3
  await part(p, 'eyes').click()
  await pick(p, next).click()
  await recall()
  await teacher(t, 'keep')
  await waitState(p, s => s.editor && s.mode === 'free')
  mark(await pick(p, next).getAttribute('aria-pressed') === 'true', '복귀 취소 뒤 재편집 선택 유지')
  await recall()
  await scene('reedit')
  await waitState(p, s => s.editor && s.mode === 'lesson', 13500)
  await mode('수업 중')
  const st = await state()
  mark(st.count === 5 && st.pupils[0].look.eyes === joined.look.eyes && await pick(p, next).getAttribute('aria-pressed') === 'true',
    '재편집 중 수업 전환 후 초안은 남고 저장된 모습과 접속 수는 유지')
  await scene('reedit-lesson')
  await ed(p, 'next').click()
  await p.locator('#toast').filter({hasText:'자유 활동 때 모습을 바꿀 수 있어요.'}).waitFor()
  const applied = await cleanClass()
  mark(applied.look.eyes === joined.look.eyes && applied.look.hair === 2 && applied.look.bag === 1, '수업 전환 후 기존 모습 유지')
  await reopen()
  await t.locator('#t-layout').selectOption('single')
  await waitState(p, s => s.prompt === '내 책상')
  await scene('single', 470)
  // 기존 창만 실제 조작권을 가진다. 닫은 뒤 같은 학생으로 24명 표시를 켠다.
  await p.close()
  const end = Date.now()+9000
  while ((await state()).pupils[0].online && Date.now()<end) await delay(90)
  mark(!(await state()).pupils[0].online, '첫 창 종료 후 가상 학급에서 조작권 반납')
  p = await page('student', 'crowd=1')
  await quick(p)
  await waitState(p, s => s.prompt === '내 책상')
  await p.keyboard.press('e')
  await btn(p, 'sit')
  const seated = await waitState(p, s => s.hero.sit && s.peers.length === 23)
  await shot(p, 'edit-single24-student', 500)
  const present = await state()
  mark(seated.peers.length === 23 && present.pupils[0].sit && present.count === initial.count &&
    seated.look.hair === 2 && seated.look.eyes === joined.look.eyes && seated.look.skin === 1,
    '같은 학생이 개별 24석에서 외형을 유지하고 앉아도 실제 등교 인원은 처음과 동일')
  await recall()
  await forceLesson()
  await waitState(p, lessonState)
  await cleanClass()
  await shot(p, 'edit-single24-return', 100)
}
async function notice() {
  const sizes = [[1366, 768], [1024, 768], [768, 1024]]
  run.measurements = []
  await btn(p, 'first')
  await btn(p, 'setup')
  await editorReady(p)
  await part(p, 'hair').click()
  await pick(p, 2).click()
  const message = '고른 모습은 그대로 두고, 교실에서 만나요.'
  const long = '지금 고른 머리와 옷은 그대로 남아요. 안내를 확인하고 하던 일을 정리한 뒤에 우리 반 교실로 모여 주세요.'
  await tv()
  const capture = async (step, message) => {
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await delay(320)
      await textIn(p, '#s-broadcast', message)
      await p.locator('#s-recall').waitFor()
      const result = await p.evaluate(() => {
        const box = el => {
          const { x, y, width, height } = el.getBoundingClientRect()
          return { x, y, width, height }
        }
        const visible = el => el.getBoundingClientRect().width > 0 && el.getBoundingClientRect().height > 0
        const messages = [...document.querySelectorAll('#s-broadcast,#s-recall')].filter(visible)
        const collisions = []
        for (const button of [...document.querySelectorAll('.gsav button')].filter(visible)) {
          const b = box(button)
          for (const el of messages) {
            const a = box(el)
            const x = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x)
            const y = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
            if (x > 1 && y > 1) collisions.push({ element: el.id, button: button.innerText, x, y })
          }
        }
        const overflow = [...document.querySelectorAll('.gsav button,#s-broadcast,#s-recall,#s-broadcast span')].filter(visible)
          .filter(el => el.clientWidth && (el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2))
          .map(el => el.innerText)
        return { boxes: messages.map(box), collisions, overflow }
      })
      const file = 'notice-' + step + '-' + width + 'x' + height
      await shot(p, file, 0)
      run.measurements.push({ file, width, height, ...result })
      console.log(file, JSON.stringify(result))
    }
  }
  await send(t, message)
  await recall()
  await capture('face', message)
  await teacher(t, 'keep')
  await waitState(p, q => q.editor && q.mode === 'free')
  await p.setViewportSize({ width: 1366, height: 768 })
  await ed(p, 'next').click()
  await part(p, 'bag').click()
  await pick(p, 1).click()
  await ed(p, 'front').click()
  await send(t, long)
  await recall()
  await capture('outfit', long)
  await forceLesson()
  await waitState(p, s => s.mode === 'lesson' && s.editor)
  await ed(p, 'next').click()
  await p.getByRole('button', { name: '교실 둘러보기' }).click()
  const after = await cleanClass()
  mark(after.look.hair === 2 && after.look.bag === 1, '화면 회전과 복귀 이후 미저장 외형과 차림 적용')
  mark(run.measurements.every(m => !m.collisions.length && m.boxes.length === 2),
    '세 화면 크기에서 편집 버튼과 방송·복귀 안내가 겹치지 않음')
  mark(run.measurements.every(m => !m.overflow.length), '편집 버튼과 두 안내 영역에 텍스트 넘침이 없음')
}
async function quest() {
  await go('quest')
  const begin = async () => {
    await p.keyboard.press('e')
    return waitState(p, s => s.unlocked && s.activity==='quest' && s.trial)
  }
  const trial = await begin()
  if(trial.trial.phase==='approach'){
    await walk(p, trial.trial.target, .24, 6500)
    await p.keyboard.press('e')
  }
  await waitState(p, s => s.trial?.phase === 'direction')
  await press(p, 'w', 140)
  await p.keyboard.press('e')
  await waitState(p, s => s.trial?.phase === 'crossing')
  await scene('crossing')
  const deadline = await recall()
  await scene('recall')
  await p.locator('#s-recall [data-pick=home]').click()
  await p.locator('[data-pick=return]').waitFor()
  await scene('confirmation')
  await btn(p, 'close')
  const resumed = await waitState(p, q => q.mode === 'recall' && q.activity === 'quest' && q.unlocked)
  mark(!!resumed.trial && !resumed.bag.includes('quest'), '귀환 확인에서 계속하기를 선택하면 진행 중 모험을 유지')
  const end = await cleanClass(1200)
  const after = await state()
  mark(!end.bag.length && !after.doing.quest && !after.logs.some(e => e.kind === 'quest' && e.text.includes('완료')),
    '정리 시간 종료 시 미완주 모험은 보상·패널티 없이 종료', { lateMs: end.mode === 'lesson' ? after.logs.find(e => e.kind === 'mode').ts - deadline : null })
  await scene('lesson')
  await reopen()
}
const toggle = () => t.locator('[data-do=toggle][data-val=battle]').click()
const signal = () => waitState(p, s => s.field.foes.enemies.some(e => e.phase === 'signal' && e.age < .39), 11000)
async function battle() {
  await go('battle')
  await signal()
  await shot(p, 'battle-before-stop', 0)
  await toggle()
  const stop = await waitState(p, s => !s.activity && !s.trial && s.unlocked && !s.hero.armed)
  const data = await state()
  const allowed = ['quest', 'explore', 'life']
  mark(!data.enabled.battle && allowed.every(k => data.enabled[k]) && stop.hero.hp === 100 && stop.zone === 'town',
    '교사가 전투만 닫으면 현재 전투를 종료하고 다른 활동·동네 위치는 유지', data.enabled)
  await p.keyboard.press('m')
  await p.locator('[data-pick="go:battle"]').waitFor()
  const blocked = await p.locator('[data-pick="go:battle"]').isDisabled()
  const other = await Promise.all(allowed.map(a => p.locator('[data-pick="go:' + a + '"]').isEnabled()))
  mark(blocked && other.every(Boolean), '학생 지도에서 전투만 비활성화')
  await scene('blocked', 420)
  await toggle()
  await p.locator('[data-pick="go:battle"]:enabled').waitFor()
  await btn(p, 'go:battle')
  await waitState(p, q => q.unlocked && q.nav === 'battle')
  await enterBattle(p)
  const live = await signal()
  const attack = live.field.foes.enemies.find(e => e.phase === 'signal')
  mark(live.hero.hp === 100 && !live.activity, '재개 후 새 전투에서 공격 예고 확인', { age: attack.age, id: attack.id })
  await shot(p, 'battle-signal', 0)
  const deadline = await recall()
  const during = await read(p)
  mark(!during.activity && !during.field.foes.combat, '복귀 명령을 받으면 전투를 정리해요.',
    { enemyPhases: during.field.foes.enemies.map(e => e.phase), hp: during.hero.hp })
  await scene('recall', 0)
  await teacher(t, 'lesson')
  await t.locator('#t-submit').waitFor()
  const latest = await read(p)
  await submit(t)
  const end = await cleanClass(2450)
  const after = await state()
  mark(!end.bag.length && !after.doing.battle && Date.now() - 2450 < deadline,
    '추가 공격 예고 중 바로 수업 시작, 교실에서 이전 공격 영향·잔류 보상 없음',
    { hpBefore: latest.hero.hp, hpAfter: end.hero.hp, attacks: latest.field.foes.attacks })
  await scene('lesson')
  await reopen()
}
async function finish() {
  const goal = await go('explore')
  if (!goal.point) {
    const q = await waitState(p, s => s.trail)
    await walk(p, q.trail, 1.36, 8100)
  }
  const location = await waitState(p, s => !!s.point)
  await scene('point')
  // 촬영 동작이 진행되는 동안 선생님이 복귀 버튼을 누른다. 앱의 시계·요청은 그대로 둔다.
  await p.keyboard.press('e')
  await waitState(p, s => s.activity === 'explore' && s.hero.action === 'tool', 1800)
  const deadline = await recall()
  const done = await waitState(p, s => s.bag.includes('explore') && s.unlocked && !s.activity && s.mode === 'recall', 6000)
  const s = await state()
  const began = s.logs.find(e => e.kind === 'explore' && e.text.includes('시작'))
  const called = s.logs.find(e => e.text.includes('10초 정리'))
  const won = s.logs.find(e => e.kind === 'explore' && e.text.includes('완료'))
  mark(!!began && !!won && !!called && began.ts <= called.ts && called.ts < won.ts &&
    won.ts < deadline && done.photos.includes(location.point), '복귀 정리 중에 촬영을 마치면 동네 엽서를 보관',
    { location: location.point, start: began?.ts, recall: called?.ts, finish: won?.ts, deadline })
  await scene('award')
  // 학생이 10초 정리의 마지막 1초에 필드에서 내 자리로 귀환한다.
  await delay(Math.max(0, deadline - Date.now() - 830))
  const left = deadline - Date.now()
  await p.locator('#s-recall [data-pick=home]').click({timeout:1200})
  await waitState(p, q => q.zone === 'class' && q.unlocked)
  const arrived = await state()
  const manual = arrived.logs.find(e => e.text === '내 자리로 귀환')
  mark(!!manual && manual.ts < deadline && deadline - manual.ts < 1100, '정리 완료 직전 마지막 1초에 직접 귀환',
    { inputLeftMs: left, serverLeftMs: manual ? deadline - manual.ts : null })
  await scene('late-home', 0)
  const lesson = await cleanClass(640)
  mark(lesson.bag.length === 1 && lesson.bag[0] === 'explore' && lesson.photos.includes(location.point),
    '귀환 완료와 수업 전환이 이어져도 획득한 엽서 한 점을 보존')
  await scene('lesson')
  await p.keyboard.press('e')
  await btn(p, 'put:explore:' + location.point)
  await waitState(p, q => q.display === 'explore')
  const prior = await state('tv')
  const before = prior.seats.find(s => s.id === 's01')
  mark(!prior.shares.length && !before.photo && !before.display, '개인 책상에 놓은 엽서는 공유 전까지 TV에서 제외')
  await free(t, 10)
  await mode('자유 활동')
  const share = p.locator('#s-panel [data-pick=share]')
  await share.waitFor()
  const rect = await share.boundingBox()
  const started = Date.now()
  await p.mouse.dblclick(rect.x + rect.width / 2, rect.y + rect.height / 2, { delay: 18 })
  await waitState(p, q => q.shares === 1)
  await v.locator('#v-exhibits figure img').first().waitFor()
  const took = Date.now() - started
  await t.locator('#t-feed').getByText('반 전시에 공유', { exact: false }).first().waitFor()
  const shared = await state('tv')
  const own = shared.seats.find(s => s.id === 's01')
  const logs = (await state()).logs.filter(record => record.kind === 'share')
  mark(await share.isDisabled() && shared.shares.length === 1 && logs.length === 1 &&
    own.display === 'explore' && own.photo?.length > 800 && own.photo === shared.shares[0].photo,
    '공유 버튼을 빠르게 두 번 눌러도 공개 엽서와 기록은 한 건', { photoChars: own.photo?.length, elapsedMs: took })
  await scene('shared', 420)
  await tv()
  await v.locator('#v-exhibits figure img').first().waitFor()
  const rejoined = await state('tv')
  mark(rejoined.shares.length === 1 && rejoined.shares[0].photo === own.photo, 'TV 창을 닫고 다시 열어도 한 점만 표시')
  await scene('reopened')
}
async function edge() {
  await follow(p, 11000)
  await p.keyboard.press('e')
  await waitState(p, q => q.zone === 'hall' && q.unlocked)
  await scene('hall')
  // 브라우저에서 수동 귀환 요청 한 건만 잠시 보류한다. 실제 본문을 그대로 보내며 응답도 바꾸지 않는다.
  let resume, observed
  const waiting = new Promise(done => { resume = done })
  const sent = new Promise(done => { observed = done })
  await p.route('**/api/event?*', async route => {
    const request = route.request()
    if (request.postDataJSON().type !== 'home') return route.fallback()
    if (new URL(request.url()).searchParams.get('room') !== room) return route.abort()
    observed(true)
    await Promise.race([waiting, delay(2800)])
    await route.continue()
  })
  let issued
  try {
    await p.keyboard.press('Home')
    assert.ok(await Promise.race([sent, delay(1800).then(() => false)]))
    issued = Date.now()
    await recall()
    const pending = await read(p)
    mark(pending.zone === 'hall' && pending.busy && pending.mode === 'recall', '수동 귀환이 완료되기 직전에 복귀 방송 수신')
    await scene('pending', 30)
  } finally { resume() }
  const home = await waitState(p, q => q.zone === 'class' && q.mode === 'recall' && q.unlocked)
  mark(home.hero.hp === 100 && !home.activity, '응답이 늦은 귀환 뒤에도 학생 입력이 복구됨', { latencyWindowMs: Date.now() - issued })
  await scene('returned')
  await forceLesson()
  await cleanClass(550)
  await scene('lesson')
  await reopen()
  run.beforeReset = (await state()).logs
  await reset(t)
  const initial = await waitState(p, q => !q.playing && !q.editor && q.mode === 'free')
  const clean = await state()
  await mode('오늘의 교실')
  mark(clean.epoch !== run.epoch && !clean.logs.length && !clean.count && !clean.shares.length && !initial.bag.length,
    '해당 가상 시험 방만 초기화한 뒤 세 창 모두 시작 화면으로 복원')
  run.resetEpoch = clean.epoch
  await scene('reset')
}
async function execute() {
  t = await page('teacher')
  await reset(t)
  p = await page('student')
  if (key !== 'edit' && key !== 'notice') {
    await quick(p)
    await tv()
    await mode('자유 활동')
  }
  const initial = await state()
  run.epoch = initial.epoch
  run.startRevision = initial.rev
  await cases[key]()
  const end = await state()
  mark(end.epoch === (run.resetEpoch || initial.epoch), '정식 서버와 분리 시험 방 유지')
  run.count = end.count
  run.logs = end.logs.map(({ ts, text, kind, student, zone }) => ({ ts, text, kind, student, zone }))
  run.tvPackets = packets?.length || 0
  run.endRevision = end.rev
  mark(!h.errors.length, '브라우저 오류 없음')
}
try {
  const assets = await (await fetch(base + '/')).text()
  report.bundle = assets.match(/src="(\/assets\/[^"]+\.js)"/)?.[1]
  for (key of keys) {
    console.log('검수 시작', key)
    const start = Date.now()
    run = report.runs[key] = { checks: [], scenes: [] }
    const eventIndex = h.calls.length
    try {
      await execute()
      run.ok = true
    } catch (error) {
      run.ok = false
      run.failure = error.stack
      console.error(error.stack)
      process.exitCode = 1
      await scene('failure', 0).catch(() => {})
      if (p && !p.isClosed()) {
        const q = await read(p).catch(() => null)
        if (q) run.last = { ...q, path: q.path?.length, meadow: undefined }
      }
    } finally {
      run.events = h.calls.slice(eventIndex)
      run.elapsedMs = Date.now() - start
      await h.save(key, run)
      await Promise.all([duplicate, p, t, v].filter(a => a && !a.isClosed()).map(a => a.close().catch(() => {})))
      t = p = v = duplicate = undefined
    }
  }
} finally {
  report.checks = Object.values(report.runs).flatMap(r => r.checks).length
  report.passed = Object.values(report.runs).filter(r => r.ok).length
  const output = keys.length === Object.keys(cases).length ? 'results' : 'batch-' + keys.join('-')
  await h.save(output, report)
  await h.close()
}
