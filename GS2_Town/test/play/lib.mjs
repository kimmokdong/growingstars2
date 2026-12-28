import { pathToFileURL } from 'node:url'
// 격리 서버 + 독립 창. 사용: const {open,shot,read,close,base}=await start(작업폴더,출력폴더)
import { createRequire } from 'node:module'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
export const wait = ms => new Promise(r => setTimeout(r, ms))
export async function start(cwd, out, { room = 'test', headless = true, size = { width: 1280, height: 720 } } = {}) {
  mkdirSync(out, { recursive: true })
  const { chromium } = createRequire(cwd + '/package.json')('playwright')
  const srv = spawn(process.execPath, [fileURLToPath(new URL('server.mjs',import.meta.url))], { cwd, env: { ...process.env, GS2_PORT: '0', GS2_FIELD_FILE: out + '/field-edits.json' }, windowsHide: true })
  let info = '', err = ''; srv.stdout.on('data', b => info += b); srv.stderr.on('data', b => err += b)
  for (let i = 0; i < 150 && !/127\.0\.0\.1:\d+/.test(info); i++) await wait(100)
  const base = info.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]; if (!base) { srv.kill(); throw Error('서버 시작 실패 ' + err) }
  const browser = await chromium.launch({ channel: 'chrome', headless, args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--mute-audio', '--enable-logging', '--v=0', '--enable-precise-memory-info'] })
  const errors = []
  // 학생마다 별도 컨텍스트(저장소 분리)로 연다
  const open = async (name, who, params = '', view = size) => {
    const c = await browser.newContext({ viewport: view }), p = await c.newPage(); p.tag = who || name
    p.setDefaultTimeout(9000)
    p.on('crash', () => console.log('탭 꺼짐', p.tag, new Date().toLocaleTimeString()))
    p.on('pageerror', e => errors.push(p.tag + ' ' + e.stack.slice(0, 600)))
    p.on('console', m => m.type() === 'error' && errors.push(p.tag + ' ' + m.text().slice(0, 300)))
    await p.goto(`${base}/${name}?qa=1&room=${room}${who ? '&who=' + who : ''}${params}`, { waitUntil: 'domcontentloaded' })
    if (name === 'student') await p.waitForFunction(() => !!window.__gs2, {}, { timeout: 25000 })
    return p
  }
  const read = p => p.evaluate(() => window.__gs2.read())
  const until = async (p, fn, ms = 8000, label = '') => { const end = Date.now() + ms; let s; do { s = await read(p); if (fn(s)) return s; await wait(60) } while (Date.now() < end); throw Error('대기 초과 ' + label + ' ' + String(fn)) }
  const shot = (p, n) => p.screenshot({ path: out + '/' + n + '.png' })
  const state = (as = 'teacher', who = 's01') => fetch(`${base}/api/state?as=${as}&room=${room}&who=${who}`).then(r => r.json())
  let seq = 0
  const teach = async (type, data = {}) => { const { epoch } = await state(); return fetch(`${base}/api/event?as=teacher&room=${room}&receipt=1`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ epoch, id: 'qa-' + Date.now() + '-' + ++seq, type, data }) }).then(r => r.json()) }
  const move = async (p, who, x, z, yaw = 0, zone = 'town') => { await teach('qa-move', { who, x, z, yaw, zone }); return until(p, s => s.unlocked && s.zone === zone && Math.hypot(s.hero.x - x, s.hero.z - z) < 1.5, 40000, '이동') }
  const enter = async p => { await p.locator('[data-pick="continue"]:visible').first().click(); return until(p, s => s.playing && s.unlocked, 20000, '등교') }
  const close = async () => { await browser.close(); srv.kill(); if (err) console.log('서버 오류', err.slice(0, 1500)); console.log('브라우저 오류', errors.length, errors.slice(0, 5)) }
  return { teach, move, enter, open, read, until, shot, state, close, base, errors, room, browser }
}
// 화면 기준 방향키로 움직이는 조종기. d=(+x,-z), w=(-x,-z)
export class Pad {
  constructor(p) { this.p = p; this.on = new Set() }
  async dir(dx, dz) {
    const want = new Set(), n = Math.hypot(dx, dz)
    if (n > 1e-4) { const r = (dx - dz) / n / Math.SQRT2, u = -(dx + dz) / n / Math.SQRT2; if (r > .38) want.add('d'); if (r < -.38) want.add('a'); if (u > .38) want.add('w'); if (u < -.38) want.add('s') }
    for (const k of [...this.on]) if (!want.has(k)) { this.on.delete(k); await this.p.keyboard.up(k) }
    for (const k of want) if (!this.on.has(k)) { this.on.add(k); await this.p.keyboard.down(k) }
  }
  // 막히면 잠깐 옆으로 돌아간다
  // 게임과 같은 길찾기로 다음 지점을 고른다
  async path(hero, x, z) {
    if (this.inside) { const i = this.inside; const c = (v, a, b) => Math.min(b, Math.max(a, v)); x = c(x, i[0] + .4, i[2] - .4); z = c(z, i[1] + .4, i[3] - .4) }
    this.world ??= (await import(pathToFileURL(process.cwd() + '/server/world.mjs').href)).world
    if (this.world.clear({ x: hero.x, z: hero.z }, { x, z }, .24)) return this.toward(hero, x, z)
    if (this.inside) { const n = this.grid(hero, x, z); return this.toward(hero, n.x, n.z) }
    if (!(this.planned > Date.now() - 350)) { this.planned = Date.now(); this.way = (this.world.route({ x: hero.x, z: hero.z }, { x, z }) ?? []).filter(p => !this.inside || p.x > this.inside[0] && p.z > this.inside[1] && p.x < this.inside[2] && p.z < this.inside[3]) }
    while (this.way.length && Math.hypot(this.way[0].x - hero.x, this.way[0].z - hero.z) < .35) this.way.shift()
    const n = this.way[0] ?? { x, z }; return this.toward(hero, n.x, n.z)
  }
  // 경기장 안에서만 도는 격자 길찾기(0.4m)
  grid(hero, x, z) {
    const s = .4, [a, b, c, d] = this.inside, ok = (i, j) => { const u = i * s, v = j * s; return u > a + .1 && u < c - .1 && v > b + .1 && v < d - .1 && this.world.walkable(u, v, .24) }, key = (i, j) => i * 1000 + j
    const near = (px, pz) => { for (let r = 0; r < 6; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) { const u = Math.round(px / s) + i, v = Math.round(pz / s) + j; if (ok(u, v)) return [u, v] } return [Math.round(px / s), Math.round(pz / s)] }
    const from = near(hero.x, hero.z), goal = near(x, z), prev = new Map([[key(...goal), null]]), q = [goal]
    for (let k = 0; k < q.length; k++) { const [i, j] = q[k]; if (i === from[0] && j === from[1]) break; for (const [u, v] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1], [i + 1, j + 1], [i - 1, j - 1], [i + 1, j - 1], [i - 1, j + 1]]) if (!prev.has(key(u, v)) && ok(u, v)) { prev.set(key(u, v), [i, j]); q.push([u, v]) } }
    let p = from; for (let n = 0; n < 3; n++) p = prev.get(key(...p)) ?? p
    return p === from ? { x, z } : { x: p[0] * s, z: p[1] * s }
  }
  async toward(hero, x, z) {
    const now = Date.now(); this.trail = (this.trail ?? []).filter(v => now - v.t < 700); this.trail.push({ t: now, x: hero.x, z: hero.z }); const old = this.trail[0]
    if (!(this.side > now) && now - old.t > 500 && Math.hypot(hero.x - old.x, hero.z - old.z) < .5) { this.side = now + 650; this.sign = -(this.sign ?? 1); this.trail = [] }
    let dx = x - hero.x, dz = z - hero.z; if (this.side > now) [dx, dz] = [dx * .3 - dz * this.sign, dz * .3 + dx * this.sign]
    await this.dir(dx, dz)
  }
  stop() { return this.dir(0, 0) }
  async goto(g, x, z, near = .4, ms = 20000, slow = false) {
    const end = Date.now() + ms; if (slow) await this.p.keyboard.down('Shift'); let s
    do { s = await g.read(this.p); const dx = x - s.hero.x, dz = z - s.hero.z; if (Math.hypot(dx, dz) < near) break; await this.path(s.hero, x, z); await wait(40) } while (Date.now() < end)
    await this.stop(); if (slow) await this.p.keyboard.up('Shift'); return s
  }
}
