// 24명 얼음땡: 실제 학생 창 2개 + 규약대로 움직이는 가상 학생 22명 + TV + 교사
import { start, wait, Pad } from './lib.mjs'
const [,, cwd, out] = process.argv; process.chdir(cwd); process.env.GS2_LOAD = '1'; const g = await start(cwd, out, { room: 'class24' }); const { world } = await import('file:///' + cwd + '/server/world.mjs')
const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), real = ['s01', 's06'], all = Array.from({ length: 24 }, (_, i) => 's' + String(i + 1).padStart(2, '0'))
let epoch, seq = 0; const ackMs = [], touches = [], rescues = []; let over = false
class Bot {
  constructor(id) { this.id = id; this.q = `?as=student&room=class24&who=${id}&pane=bot-${id}` }
  async open() { this.ctl = new AbortController(); const r = await fetch(g.base + '/api/stream' + this.q, { signal: this.ctl.signal }); let buf = ''; const dec = new TextDecoder(); (async () => { for await (const b of r.body) { buf += dec.decode(b, { stream: true }); let e; while ((e = buf.indexOf('\n\n')) >= 0) { const t = buf.slice(0, e); buf = buf.slice(e + 2); const d = t.split('\n').find(l => l.startsWith('data: ')); if (!d) continue; const v = JSON.parse(d.slice(6)); if (t.includes('event: state')) this.view = v; else if (t.includes('event: field') && v.tag) this.tag = v.tag } } })().catch(() => {}); while (!this.view) await wait(30); epoch ??= this.view.epoch }
  post(path, body) { return fetch(g.base + '/api/' + path + this.q + '&receipt=1', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ epoch, ...body }) }) }
  act(type, data = {}) { return this.post('field', { id: 'bot-' + this.id + '-' + ++seq, type, data }).then(r => r.json()) }
}
const bots = all.filter(id => !real.includes(id)).map(id => new Bot(id))
const pageOf = {}; for (const id of real) { pageOf[id] = await g.open('student', id); await g.enter(pageOf[id]) }
const tv = await g.open('tv'), t = await g.open('teacher')
try {
  for (const b of bots) { await b.open(); await b.post('event', { id: 'join-' + b.id + '-1', type: 'join', data: {} }) }
  await wait(500); await t.locator('body').click().catch(() => {})
  for (let i = 0; i < 24; i++) await g.teach('qa-move', { who: all[i], x: 58 + i % 6 * 1.2, z: 30 + Math.floor(i / 6) * 1.2, yaw: 0 })
  console.log('개설', JSON.stringify(await g.teach('tag-open', { arena: 'lawn', minutes: 1 })).slice(0, 260)); await wait(500)
  for (const id of real) await pageOf[id].locator('[data-pick="tag-join"]:visible').first().click()
  const joined = await Promise.all(bots.map(b => b.act('tag-join'))); console.log('가상 참가 실패', joined.filter(r => !r.ok).length, joined.find(r => !r.ok)?.reason ?? ''); await wait(1500)
  const st0 = await g.state(); console.log('참가 인원', st0.field.tag.joined, '구역', JSON.stringify(Object.entries(st0.pupils.reduce((a, p) => (a[p.zone] = (a[p.zone] ?? 0) + 1, a), {}))))
  await g.shot(tv, 'warm-tv'); console.log('시작', JSON.stringify(await g.teach('tag-start')).slice(0, 120))
  const run = async b => { let p = { ...b.view.me.position }, way = [], goal = 0, last = 0, away = Math.random() * 9
    while (!over) { const t0 = Date.now(), tag = b.tag; p = b.at ?? p
      if (tag && b.view.field.tag.phase === 'play' && b.view.me.zone === 'tag') { const me = tag.players.find(v => v.id === b.id), pos = id => { const v = tag.players.find(v => v.id === id); return v && Number.isFinite(v.x) ? v : ids[id] }
        if (me && me.state !== 'ice') { let to
          if (me.role === 'seeker') { const c = tag.players.filter(v => v.role !== 'seeker' && v.state !== 'ice' && !(v.guard > Date.now()) && pos(v.id)).sort((x, y) => D(pos(x.id), p) - D(pos(y.id), p))[0]; if (c) { to = pos(c.id); if (D(to, p) < 1.25 && t0 - last > 700) { last = t0; b.yaw = Math.atan2(to.x - p.x, to.z - p.z); const r = await b.act('tag-touch', { x: p.x, z: p.z, yaw: b.yaw }); touches.push(r) } } }
          else { const ice = tag.players.filter(v => v.state === 'ice' && pos(v.id)).sort((x, y) => D(pos(x.id), p) - D(pos(y.id), p))[0]; if (ice && D(pos(ice.id), p) < 9 && away < 5) { to = pos(ice.id); if (D(to, p) < 1.2) { const r = await b.act('tag-rescue', { on: true, to: ice.id }); rescues.push(r); await wait(180); continue } } }
          if (!to) { if (t0 > goal || !way.length) { goal = t0 + 2500; const q = { x: 13 + Math.random() * 42, z: 62.5 + Math.random() * 16 }; if (world.walkable(q.x, q.z, .3)) way = world.route(p, q) ?? [] } while (way.length && D(way[0], p) < .4) way.shift(); to = way[0] }
          else if (!world.clear(p, to, .24)) to = (world.route(p, to) ?? [])[0]
          if (to) { const d = D(to, p), s = Math.min(d, .46), n = { x: p.x + (to.x - p.x) / (d || 1) * s, z: p.z + (to.z - p.z) / (d || 1) * s }; if (world.walkable(n.x, n.z, .22)) p = n; else way = []; b.yaw = Math.atan2(to.x - p.x, to.z - p.z) || 0 } } }
      b.at = p; ids[b.id] = p; const s0 = performance.now(); await b.post('position', { zone: b.view.me.zone, x: p.x, z: p.z, yaw: b.yaw ?? 0, move: true, warp: b.view.me.warp }).then(r => r.arrayBuffer()).catch(() => {}); ackMs.push(performance.now() - s0); await wait(Math.max(5, 100 - (Date.now() - t0))) } }
  const ids = {}; for (const b of bots) { b.at = { x: b.view.me.position.x, z: b.view.me.position.z } }
  const jobs = bots.map(run); const heroes = (async () => { while (!over) { for (const id of real) { const h = (await g.read(pageOf[id])).hero; ids[id] = { x: h.x, z: h.z } } await wait(80) } })()
  const human = (async () => { const pads = real.map(id => Object.assign(new Pad(pageOf[id]), { inside: [12, 61.5, 56, 79.5] })); while (!over) for (let i = 0; i < 2; i++) { const s = await g.read(pageOf[real[i]]); if (s.tag?.phase !== 'play' || !s.tag.players) { await wait(100); continue } const me = s.tag.players.find(v => v.id === real[i]); if (me?.role === 'seeker') { const c = s.tag.players.filter(v => v.role !== 'seeker' && v.state !== 'ice' && ids[v.id]).sort((a, b) => D(ids[a.id], s.hero) - D(ids[b.id], s.hero))[0]; if (c) { if (D(ids[c.id], s.hero) < 1.3) await pageOf[real[i]].keyboard.press('j'); else await pads[i].path(s.hero, ids[c.id].x, ids[c.id].z) } } else await pads[i].path(s.hero, 14 + (Date.now() / 700 + i * 17) % 40, 63 + (Date.now() / 1100 + i * 7) % 15); await wait(90) } for (const p of pads) await p.stop?.() })()
  await wait(9000); const measure = (p, ms) => p.evaluate(ms => new Promise(res => { const f = []; let b, l; const k = t => { b ??= t; if (l) f.push(t - l); l = t; if (t - b < ms) return requestAnimationFrame(k); f.sort((x, y) => x - y); const s = window.__gs2?.read().stats; res({ fps: +(1000 * f.length / (t - b)).toFixed(1), p95: +f[Math.floor(f.length * .95)].toFixed(1), max: +f.at(-1).toFixed(1), calls: s?.calls, tri: s?.triangles }) }; requestAnimationFrame(k) }), ms)
  const [m1, m2, m3] = await Promise.all([measure(pageOf.s01, 30000), measure(pageOf.s06, 30000), (async () => { await wait(8000); await g.shot(pageOf.s01, 'play-1'); await g.shot(tv, 'play-tv'); await g.shot(t, 'play-t') })()]); console.log('30초 화면', JSON.stringify(m1), JSON.stringify(m2))
  ackMs.sort((a, b) => a - b); console.log('위치 응답 ms 중앙/95/99', [.5, .95, .99].map(q => ackMs[Math.floor(q * ackMs.length)].toFixed(1)).join(' '), '터치', touches.filter(r => r.ok).length + '/' + touches.length, '구출 요청', rescues.filter(r => r.ok).length + '/' + rescues.length, touches.find(r => !r.ok)?.reason ?? '')
  const mid = await g.state(); console.log('중간', mid.field.tag.phase, JSON.stringify({ rescues: mid.field.tag.rescues, joined: mid.field.tag.joined }))
  for (let i = 0; i < 60; i++) { const s = await g.state(); if (s.field.tag.phase === 'result') { console.log('결과', JSON.stringify(s.field.tag).slice(0, 260)); await wait(500); await g.shot(tv, 'end-tv'); break } await wait(1000) }
  over = true; await Promise.all([...jobs, heroes, human]); await wait(8000); const end = await g.state(); console.log('복귀 구역', JSON.stringify(Object.entries(end.pupils.reduce((a, p) => (a[p.zone] = (a[p.zone] ?? 0) + 1, a), {}))), '단계', end.field.tag.phase)
} catch (e) { console.log('실패', e.stack.slice(0, 600)) } finally { over = true; for (const b of bots) b.ctl?.abort(); await g.close() }
