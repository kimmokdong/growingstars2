// 독립 학생 창 4개 + TV + 교사: 초대 → 참가 → 동결 → 1초 구출 → 일시정지 → 재접속 → 종료 → 복귀
import { start, wait, Pad } from './lib.mjs'
const [,, cwd, out, arena = 'lawn'] = process.argv; process.chdir(cwd)
const g = await start(cwd, out); const ids = ['s01', 's06', 's07', 's08'], names = {}; const D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
try {
  const ps = []; for (const id of ids) ps.push(await g.open('student', id)); await Promise.all(ps.map(g.enter)); const P = Object.fromEntries(ids.map((id, i) => [id, ps[i]]))
  const tv = await g.open('tv'), t = await g.open('teacher'); const home = {}
  await Promise.all(ids.map((id, i) => g.move(P[id], id, 60 + i, 34 + i, 0).then(s => home[id] = { x: s.hero.x, z: s.hero.z }))); await P.s07.keyboard.press('2'); await wait(400)
  for (const a of ['lawn', 'sky']) { const c = await g.teach('tag-check', { arena: a }); console.log('경기장 검사', a, JSON.stringify(c.result ?? c).slice(0, 260)) }
  console.log('개설', JSON.stringify(await g.teach('tag-open', { arena, minutes: 3 })).slice(0, 200)); await wait(900); await g.shot(P.s01, '1-invite'); await g.shot(tv, '1-tv-invite')
  for (const id of ids) { await P[id].locator('[data-pick="tag-join"]:visible').first().click(); await wait(200) }
  await Promise.all(ids.map(id => g.until(P[id], s => s.zone === 'tag' && s.unlocked, 15000, '입장'))); await wait(700); await g.shot(P.s01, '2-warm')
  console.log('시작', JSON.stringify(await g.teach('tag-start')).slice(0, 160)); await wait(900); await g.shot(P.s01, '3-count'); await wait(2700)
  const tg = async id => (await g.read(P[id])).tag, pos = async id => (await g.read(P[id])).hero
  let st = await tg('s01'); const seeker = st.players.find(p => p.role === 'seeker').id, runners = ids.filter(i => i !== seeker); console.log('단계', st.phase, '술래', seeker, '남은', st.left); await g.shot(P[seeker], '4-seeker'); await g.shot(P[runners[0]], '4-runner'); await g.shot(tv, '4-tv')
  const pads = Object.fromEntries(ids.map(id => [id, Object.assign(new Pad(P[id]), { inside: [12, 61.5, 56, 79.5] })])), victim = runners[0], helper = runners[1]
  P[seeker].on('response', async r => { const q = r.url().includes('/api/field') ? r.request().postData() ?? '' : ''; if (q.includes('tag-touch')) { const a = await pos(seeker); console.log('  터치 응답', (await r.text().catch(() => '')).slice(0, 90), '술래', a.x.toFixed(2), a.z.toFixed(2)) } })
  // 술래가 실제로 뛰어가 터치한다
  const heap = async l => console.log('메모리', l, (await Promise.all([...ps, tv].map(p => p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6))))).join(' '), 'MB fps', (await Promise.all(ps.map(async p => { const f = (await g.read(p)).stats.frames; return Math.round(f.slice(-5).reduce((a, b) => a + b, 0) / 5) }))).join(' '))
  await heap('시작'); const chase = async (who, target, reach = 1.3, ms = 25000) => { const end = Date.now() + ms; while (Date.now() < end) { const a = await pos(who), b = await pos(target); const d = D(a, b); if (d < reach) return true; await pads[who].path(a, b.x, b.z); await wait(40) } return false }
  const touch = async (target) => { for (let i = 0; i < 6; i++) { await chase(seeker, target, 1.15); await pads[seeker].stop(); await P[seeker].keyboard.press('j'); await wait(250); const s = (await tg(target)).state; if (s === 'ice') return true; await wait(600) } return false }
  console.log('터치', await touch(victim)); await g.shot(P[victim], '5-ice'); await g.shot(P[seeker], '5-seeker'); await g.shot(tv, '5-tv')
  const v0 = await pos(victim); await pads[victim].dir(1, 0); await wait(700); await pads[victim].stop(); const v1 = await pos(victim); console.log('얼음 이동', D(v0, v1).toFixed(2)); await P[victim].keyboard.press('e'); await wait(300); await g.shot(P[helper], '6-call')
  // 술래는 멀리 비켜 주고, 친구가 1초 눌러 구출. 먼저 0.5초만 눌러 취소되는지 본다
  await pads[seeker].goto(g, v1.x + (v1.x > 34 ? -14 : 14), v1.z, 1.5, 9000); await pads[helper].goto(g, v1.x + .9, v1.z, .5, 20000); await wait(200)
  await P[helper].keyboard.down('e'); await wait(450); await P[helper].keyboard.up('e'); await wait(500); console.log('짧게 누름 →', (await tg(victim)).state)
  await P[helper].keyboard.down('e'); await wait(600); await g.shot(P[helper], '7-rescue'); await g.shot(tv, '7-tv'); await wait(700); await P[helper].keyboard.up('e'); await wait(150); const after = await tg(victim); console.log('구출 →', after.state, '보호', after.guardUntil > Date.now()); await g.shot(P[victim], '8-guard'); await g.shot(tv, '8-tv')
  await heap('중간')
  // 일시 정지
  await g.teach('tag-pause'); await wait(400); const L1 = (await tg('s01')).left; await wait(1500); const L2 = (await tg('s01')).left; await g.shot(P.s01, '9-paused'); await g.teach('tag-resume'); await wait(500); console.log('정지 중 시계', L1, L2, '재개 뒤', (await tg('s01')).left)
  // 재접속
  const r = runners[2]; const b4 = await tg(r), p4 = await pos(r); await P[r].reload(); await P[r].waitForFunction(() => !!window.__gs2); await wait(700); await g.shot(P[r], '10-return'); await g.enter(P[r]).catch(e => console.log('재입장', e.message.slice(0, 80))); await wait(500); const a4 = await g.read(P[r]); console.log('재접속', a4.zone, a4.tag?.role, a4.tag?.phase, '자리 차이', D(a4.hero, p4).toFixed(2), '이전 역할', b4.role)
  // 모두 얼려서 술래 승
  for (const x of runners) { await wait(300); const guard = (await tg(x)).guardUntil; if (guard > Date.now()) await wait(guard - Date.now() + 100); const ok = await touch(x), a = await pos(seeker), b = await pos(x); console.log('얼림', x, ok, '술래', a.x.toFixed(2), a.z.toFixed(2), '대상', b.x.toFixed(2), b.z.toFixed(2)) }
  await heap('끝'); await wait(900); const fin = await g.state(); console.log('결과', JSON.stringify(fin.field.tag).slice(0, 300)); await g.shot(P.s01, '11-result'); await g.shot(tv, '11-tv')
  await Promise.all(ids.map(id => g.until(P[id], s => s.zone !== 'tag' && s.unlocked, 15000, '복귀'))); await wait(500)
  for (const id of ids) { const s = await g.read(P[id]); console.log('복귀', id, s.zone, D(s.hero, home[id]).toFixed(2), 'm', (await g.state('student', id)).me.field.tool) } await g.shot(P.s07, '12-back'); await wait(2500); await g.shot(tv, '12-tv')
} catch (e) { console.log('실패', e.stack.slice(0, 700)) } finally { await g.close() }
