import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { seatsFor } from '../src/school/layout.ts'

// node test/one.mjs seating          네 배치 96석 교환·착석·복귀
// node test/one.mjs seating --walk   네 배치 12석 도보 이동·길 찾기
// 전용 시험 서버에서만 조작한다. 사용자가 연 교실의 좌석과 수업은 건드리지 않는다.
const walking = process.argv.includes('--walk')
assert.ok(process.env.GS2_URL && new URL(process.env.GS2_URL).hostname === '127.0.0.1', 'node test/one.mjs seating 명령으로 실행하세요.')
process.env.GS2_ROOM = 'test2'
process.env.GS2_EVIDENCE ??= fileURLToPath(new URL(walking ? '../evidence/seating/walk/' : '../evidence/seating/', import.meta.url))
const { base, room, harness, reset, quick, teacher, submit, btn, read, waitState, choose } = await import('./driver.mjs')
const health = await (await fetch(base + '/api/health', { redirect: 'error' })).json()
assert.ok(health.app === 'gs2-town' && !health.dev && health.port === Number(new URL(base).port) && room === 'test2')
const h = await harness('seating')
const layouts = ['pairs', 'single', 'u', 'groups']
const order = walking ? [24, 19, 8] : [24, 19, ...Array.from({ length: 23 }, (_, n) => n + 1).filter(n => n !== 19)]
const result = {
  health, base, room, browser: h.browser.version(), viewport: [1366, 768], start: new Date(),
  notes: walking ? '교환한 자리에서 멀어진 뒤 지도의 내 책상을 고르고 Space로 따라 걸어 E키로 확인합니다.' :
    '같은 학생의 자리를 교사 화면에서 매번 교환한 후 학생의 좌표, 안내, E키 책상 패널, 착석과 내 자리 복귀를 확인합니다.',
  rows: [], errors: h.errors, warnings: h.warnings, images: [],
}
let t, p, epoch
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const snap = async (page, name) => {
  await h.shot(page, name, 180)
  result.images.push(name + '.png')
}
const open = async name => {
  const page = await h.open(name)
  assert.equal(new URL(page.url()).searchParams.get('room'), room)
  page.setDefaultTimeout(3200)
  await page.route('**/api/event?*', route => {
    const url = new URL(route.request().url())
    return url.origin === base && url.searchParams.get('room') === room ? route.continue() : route.abort()
  })
  return page
}
async function exchange(row, to) {
  const before = await h.state()
  assert.equal(before.epoch, epoch)
  assert.equal(before.layout, row.layout)
  const from = before.seats.indexOf('s01'), other = before.seats[to]
  assert.notEqual(from, to)
  row.exchange = { from: from + 1, to: to + 1, other }
  await teacher(t, 'swap')
  const byId = id => t.locator('#t-seats [data-val="' + id + '"]')
  await byId('s01').click()
  await byId(other).click()
  const form = t.locator('#t-dialog')
  assert.equal(await form.locator('[name=from]').inputValue(), String(from))
  assert.equal(await form.locator('[name=to]').inputValue(), String(to))
  await submit(t)
  await form.waitFor({ state: 'hidden' })
  const after = await h.state()
  const expected = [...before.seats]
  expected[from] = other
  expected[to] = 's01'
  assert.deepEqual(after.seats, expected)
  assert.equal(after.epoch, epoch)
  assert.equal(after.layout, row.layout)
  assert.equal(Number(await byId('s01').locator('em').textContent()), to + 1)
  assert.equal(Number(await byId(other).locator('em').textContent()), from + 1)
  row.rev = after.rev
}
async function checkPosition(row, seat, when, seated = false, newerThan = -1) {
  const index = row.seat - 1
  const s = await waitState(p, q => q.unlocked && q.zone === 'class' && q.at === index &&
    q.rev >= row.rev && q.rev > newerThan && q.hero.sit === seated && q.prompt && q.spot, 2600)
  const pos = seated ? seat.chair : seat.stand
  const hint = p.locator('#s-interact')
  await hint.waitFor()
  row[when] = { rev: s.rev, x: s.hero.x, z: s.hero.z, yaw: s.hero.yaw, error: dist(pos, s.hero),
    seated, prompt: s.prompt, button: await hint.locator('b').innerText(), spot: s.spot }
  assert.ok(row[when].error < (when === 'walkedBack' ? .225 : .001), when + '의 실제 위치 불일치')
  assert.equal(s.prompt, '내 책상')
  assert.equal(row[when].button, '내 책상')
  assert.equal(s.spot.kind, 'desk')
  assert.equal(s.spot.index, index)
  assert.ok(dist(seat, s.spot) < .001)
  if (seated) assert.ok(Math.cos(s.hero.yaw - seat.yaw) > .999)
  return s
}
async function openDesk(row, key, seated = false) {
  await p.keyboard.press('e')
  const title = p.locator('#s-panel-title')
  await title.waitFor({ timeout: 1800 })
  row[key] = { title: (await title.innerText()).trim() }
  assert.equal(row[key].title, '내 책상')
  const sit = p.locator('#s-panel [data-pick=sit]')
  row[key].action = (await sit.innerText()).trim()
  assert.equal(row[key].action, seated ? '일어나기' : '앉기')
  assert.ok(await sit.isEnabled())
}
async function walkBack(row, name, seat) {
  if (row.seat === 24) await snap(p, name + '-student')
  // 가장 먼 쪽 안내를 골라 의자·책상 사이를 걸어 나간 후, 복귀 명령 없이 지도에서 돌아온다.
  const away = seat.stand.z > 0 ? 'board' : 'shelf'
  await choose(p, away)
  const outbound = await waitState(p, s => s.goal?.key === away && s.path.length, 2500)
  const start = Date.now()
  await p.keyboard.down('Space')
  try {
    await waitState(p, s => dist(s.hero, seat.stand) > 1.35, 4200)
  } finally {
    await p.keyboard.up('Space')
  }
  const gone = await read(p)
  row.walk = { direction: away, path: outbound.path, x: gone.hero.x, z: gone.hero.z,
    distance: dist(gone.hero, seat.stand), outwardMs: Date.now() - start }
  assert.ok(row.walk.distance > 1.3 && gone.zone === 'class')
  await choose(p, 'desk')
  const goal = await waitState(p, s => s.goal?.key === 'desk' && s.path.length > 0, 2600)
  row.walk.goal = goal.goal
  row.walk.returnPath = goal.path
  assert.equal(goal.goal.label, '내 책상')
  assert.ok(dist(goal.goal, seat.stand) < .001)
  await snap(p, name + '-route')
  const back = Date.now()
  await p.keyboard.down('Space')
  try {
    await waitState(p, s => !s.path.length && dist(s.hero, seat.stand) < .225, 4200)
  } finally {
    await p.keyboard.up('Space')
  }
  row.walk.returnMs = Date.now() - back
  await checkPosition(row, seat, 'walkedBack')
  await snap(p, name + '-returned')
  await openDesk(row, 'walkedPanel')
  if (row.seat === 24) await snap(p, name + '-panel')
  await p.keyboard.press('Escape')
  await waitState(p, q => q.unlocked)
}
async function verify(layout, n) {
  const seat = seatsFor(layout)[n - 1]
  const row = { layout, seat: n, expected: seat }
  const start = Date.now(), name = layout + '-' + String(n).padStart(2, '0')
  result.rows.push(row)
  try {
    await exchange(row, n - 1)
    await checkPosition(row, seat, 'arrival')
    if (walking) {
      await walkBack(row, name, seat)
      row.ok = true
      return
    }
    if (n === 19 || n === 24) {
      await Promise.all([snap(t, name + '-teacher'), snap(p, name + '-student')])
    }
    await openDesk(row, 'panel')
    if (n === 19 || n === 24) await snap(p, name + '-panel')
    await btn(p, 'sit')
    const seated = await checkPosition(row, seat, 'sitting', true)
    if (n === 24) await snap(p, name + '-chair')
    await openDesk(row, 'seatedPanel', true)
    await btn(p, 'sit')
    const up = await checkPosition(row, seat, 'standing', false, seated.rev)
    await p.keyboard.press('Home')
    await checkPosition(row, seat, 'returned', false, up.rev)
    await openDesk(row, 'returnedPanel')
    await p.keyboard.press('Escape')
    await waitState(p, s => s.unlocked && s.at === n - 1, 1600)
    row.ok = true
  } catch (err) {
    row.ok = false
    row.failure = String(err)
    row.actual = await read(p).catch(() => null)
    console.error('실패', name, row.failure, row.actual?.prompt, row.actual?.spot)
    await Promise.all([snap(p, name + '-failure'), snap(t, name + '-failure-teacher')]).catch(() => {})
    if (row.actual?.paused) await p.keyboard.press('Escape')
    if (row.actual?.hero.sit) await p.keyboard.press('Home')
    if (await t.locator('#t-dialog').isVisible()) await t.keyboard.press('Escape')
    if (await t.locator('#t-swapinfo').isVisible()) await teacher(t, 'swap')
    if (result.rows.filter(r => !r.ok).length >= 3) throw err
  } finally {
    row.ms = Date.now() - start
    if (n === 19 || n === 24 || result.rows.length % 6 === 0) {
      console.log('진행', result.rows.length, name, row.ok, row.ms + 'ms')
      await h.save('results', result)
    }
  }
}
try {
  const first = await h.state()
  assert.equal(first.count, 0, '다른 학생이 있는 방에서는 시작하지 않습니다.')
  t = await open('teacher')
  await reset(t)
  epoch = (await h.state()).epoch
  assert.notEqual(first.epoch, epoch)
  p = await open('student')
  await quick(p)
  await waitState(p, s => s.prompt === '내 책상')
  for (const layout of layouts) {
    await t.locator('#t-layout').selectOption(layout)
    await t.locator('#t-seats[data-layout="' + layout + '"]').waitFor()
    for (const n of order) await verify(layout, n)
  }
  result.swaps = h.calls.filter(c => c.type === 'swap').length
  result.home = h.calls.filter(c => c.type === 'home').length
  result.passed = result.rows.filter(r => r.ok).length
  result.unique = new Set(result.rows.map(r => r.layout + '-' + r.seat)).size
  const total = layouts.length * order.length
  assert.equal(result.swaps, total)
  assert.equal(result.unique, total)
  assert.equal(result.home, walking ? 0 : total)
  assert.equal(result.passed, total)
  assert.equal(h.errors.length, 0)
  console.log('검증 성공', result.passed, '자리 교환', result.swaps, '복귀', result.home)
} catch (e) {
  result.failure = e.stack
  throw e
} finally {
  try {
    if (epoch && (await h.state()).epoch === epoch) {
      await reset(t)
      const end = await h.state()
      result.reset = end.epoch !== epoch && !end.count && !end.logs.length
      assert.ok(result.reset)
    }
  } finally {
    result.end = new Date()
    await h.save('results', result)
    await h.close()
  }
}
