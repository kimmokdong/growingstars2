// 실제 키보드로 싸우는 봇. 예고를 보면 옆으로 구르고 빈틈에 때린다. 사용: fight.mjs 폴더 출력 paper|clip 학생수
import { start, wait, Pad } from './lib.mjs'
const [,, cwd, out, kind = 'paper', n = '1'] = process.argv; process.chdir(cwd)
const g = await start(cwd, out); const ids = ['s01', 's06', 's07', 's08'].slice(0, +n)
const log = []; let shots = 0
async function fight(p, id, until) {
  const pad = new Pad(p); let last = 0, dodged = ''
  while (Date.now() < until) {
    const s = await g.read(p), f = s.field.foes; if (!f) { await wait(100); continue }
    if (id === 's01') log.push({ t: Date.now(), hp: f.hp, foes: f.enemies.map(e => [e.id, e.phase, e.hp, +e.x.toFixed(1), +e.z.toFixed(1), e.target]) })
    const live = f.enemies.filter(e => e.phase !== 'defeated' && e.hp > 0), mine = live.filter(e => e.kind === kind); if (!mine.length) { await pad.stop(); await wait(80); if (globalThis.end) break; continue }
    const e = mine.sort((a, b) => Math.hypot(a.x - s.hero.x, a.z - s.hero.z) - Math.hypot(b.x - s.hero.x, b.z - s.hero.z))[0], d = Math.hypot(e.x - s.hero.x, e.z - s.hero.z)
    // 나를 향한 예고: 마지막 0.25초에 옆으로 회피
    const danger = live.find(v => ['signal', 'rush', 'shock'].includes(v.phase) && v.plan && Math.hypot(v.x - s.hero.x, v.z - s.hero.z) < 7)
    if (danger) { const pl = danger.plan, circle = pl.rim, left = pl.warning / 1000 - danger.age
      if (circle) { if (Math.hypot(pl.start.x - s.hero.x, pl.start.z - s.hero.z) < 3.6) { await pad.dir(s.hero.x - pl.start.x + .01, s.hero.z - pl.start.z); if (left < .3 && dodged !== danger.id + pl.at && f.dodge <= 0) { dodged = danger.id + pl.at; await p.keyboard.press('k') } await wait(30); continue } }
      else { const a = pl.yaw + Math.PI / 2, side = Math.sign((s.hero.x - pl.start.x) * Math.sin(a) + (s.hero.z - pl.start.z) * Math.cos(a)) || 1, off = Math.abs((s.hero.x - pl.start.x) * Math.sin(a) + (s.hero.z - pl.start.z) * Math.cos(a)), fwd = (s.hero.x - pl.start.x) * Math.sin(pl.yaw) + (s.hero.z - pl.start.z) * Math.cos(pl.yaw)
        if (off < 1.2 && fwd > -.5 && fwd < pl.length + 1) { await pad.dir(Math.sin(a) * side, Math.cos(a) * side); if (left < .22 && dodged !== danger.id + pl.at && f.dodge <= 0) { dodged = danger.id + pl.at; await p.keyboard.press('k'); if (id === 's01' && shots < 14) await g.shot(p, 'dodge' + shots++) } await wait(25); continue } } }
    if (d > 1.7) { await pad.dir(e.x - s.hero.x, e.z - s.hero.z); if (d < 3.3 && f.pierce <= 0 && e.phase === 'rest') { await wait(60); await p.keyboard.press('i'); if (id === 's01' && shots < 14) { await wait(120); await g.shot(p, 'pierce' + shots++) } await wait(300) } await wait(35); continue }
    await pad.dir(e.x - s.hero.x, e.z - s.hero.z); await wait(35); await pad.stop()
    if (f.skill <= 0 && e.phase === 'rest') { await p.keyboard.press('u'); if (id === 's01' && shots < 14) { await wait(300); await g.shot(p, 'skill' + shots++) } await wait(520) } else { await p.keyboard.press('j'); if (id === 's01' && shots < 14 && Math.random() < .25) { await wait(150); await g.shot(p, 'hit' + shots++) } await wait(400) }
  }
  await pad.stop()
}
try {
  const ps = await Promise.all(ids.map(id => g.open('student', id))); await Promise.all(ps.map(g.enter))
  await Promise.all(ps.map((p, i) => g.move(p, ids[i], -8 + i * 1.6, 59.2, 0))); await wait(1200); await g.shot(ps[0], '0-arrive')
  await g.teach('qa-eval', { code: `const op=room.position.bind(room);room.position=(w,v,n)=>{const r=op(w,v,n);if(r)room.posAt=Date.now();else room.posBad=[...(room.posBad??[]),{v,warp:room.pupil(w).warp,tool:room.pupil(w).field.tool,zone:room.pupil(w).zone,t:Date.now(),walk:field.world.walkable(v.x,v.z,.2)}].slice(-40);return r};const o=field.modules.foes.act.hit;const st=room.constructor;field.modules.foes.act.hit=(p,data,now)=>{const pos={...p.position};pos.age=now-(room.posAt??now);const r=o(p,data,now);if(r.ok===false)room.qalog=[...(room.qalog??[]),{reason:r.reason,move:data.move,foes:data.foes,yaw:data.yaw,pos,foesAt:r.enemies.filter(e=>data.foes.includes(e.id)).map(e=>({x:e.x,z:e.z,phase:e.phase,hp:e.hp,clear:field.world.clear(pos,e,.12),w1:field.world.walkable(pos.x,pos.z,.12),d:Math.hypot(e.x-pos.x,e.z-pos.z),yawTo:Math.atan2(e.x-pos.x,e.z-pos.z),spawnSame:data.spawn?.[e.id]===e.spawn}))}];return r}` })
  const why = {}; ps[0].on('response', async r => { if (r.url().includes('/api/field') && r.request().method() === 'POST') { const b = r.request().postDataJSON(), j = await r.json().catch(() => ({})); if (b.type === 'hit') { const k = b.data.move + ' ' + (j.ok ? '인정 ' + (j.hits?.length ?? 0) : j.reason); why[k] = (why[k] ?? 0) + 1 } } }); globalThis.why = why
  const s0 = (await g.read(ps[0])).field.foes; console.log('적', JSON.stringify(s0.enemies.map(e => [e.id, e.kind, e.hp, e.phase, +e.x.toFixed(1), +e.z.toFixed(1)])))
  const t0 = Date.now(), first = +(process.env.WINS ?? 1); let won
  let lagMax = 0, diffMax = 0, onlineBad = 0; globalThis.stat = () => ({ lagMax, diffMax, onlineBad })
  const watch = (async () => { while (Date.now() - t0 < +(process.env.LIMIT ?? 110000)) { const q0 = Date.now(), S = await g.state('student', 's01'), f = S.me.field.foes; lagMax = Math.max(lagMax, Date.now() - q0); if (!S.me.online || S.me.zone !== 'town') onlineBad++; const c = (await g.read(ps[0])).field.foes?.enemies ?? []; for (const e of c) { const v = S.field.foes.enemies.find(q => q.id === e.id); diffMax = Math.max(diffMax, Math.hypot(v.x - e.x, v.z - e.z)) } if ((f?.wins?.[kind] ?? 0) >= first) { won = Date.now() - t0; globalThis.end = true; return } await wait(150) } globalThis.end = true })()
  await Promise.all([watch, ...ps.map((p, i) => fight(p, ids[i], t0 + 2000 + +(process.env.LIMIT ?? 110000)))]); await wait(250); await g.shot(ps[0], 'end0'); await wait(900); await g.shot(ps[0], 'end1')
  const end = await Promise.all(ps.map(g.read)); console.log(won ? '승리 ' + (won / 1000).toFixed(1) + '초' : '시간 안에 못 이김')
  for (const [i, s] of end.entries()) { const { enemies, ...f } = s.field.foes; console.log(ids[i], JSON.stringify(f)) }
  await g.teach('qa-eval', { code: `room.log(null,'QA'+JSON.stringify({log:(room.qalog??[]).slice(0,14),bad:(room.posBad??[]).slice(0,6),n:(room.posBad??[]).length}),'notice')` })
  const t = await g.state(); const l = (t.logs ?? []).map(v => v.text ?? v.message ?? JSON.stringify(v)).find(v => v.includes('QA')); const qa = l ? JSON.parse(l.slice(l.indexOf('QA') + 2)) : { log: [], bad: [] }, list = qa.log; console.log('거절된 위치', qa.n, JSON.stringify(qa.bad).slice(0, 1500))
  console.log('거절', list.length); for (const r of list.slice(0, 12)) console.log(r.reason, r.move, '서버위치', r.pos.x.toFixed(2), r.pos.z.toFixed(2), '위치나이', r.pos.age, 'yaw', r.yaw.toFixed(2), JSON.stringify(r.foesAt.map(e => ({ d: +e.d.toFixed(2), yawTo: +e.yawTo.toFixed(2), phase: e.phase, clear: e.clear, w: e.w1, spawn: e.spawnSame }))))
  console.log('연결', JSON.stringify(globalThis.stat()), '서버 판정', JSON.stringify(why)); let prev = ''; for (const l of log) { const k = l.foes.map(f => f[2]).join(','); if (k !== prev) { prev = k; console.log(((l.t - log[0].t) / 1000).toFixed(1), k, '내 체력', l.hp) } }
  const phases = {}; for (const l of log) for (const f of l.foes) phases[f[1]] = (phases[f[1]] ?? 0) + 1; console.log('상태 분포', phases, '최저 체력', Math.min(...log.map(l => l.hp)), 'fps', JSON.stringify(end[0].stats))
} catch (e) { console.log('실패', e.stack.slice(0, 700)) } finally { await g.close() }
