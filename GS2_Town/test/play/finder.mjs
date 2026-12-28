// 신호 세기·변화만 보고 보물을 찾는다(정답은 채점용으로만 읽음)
import { start, wait, Pad } from './lib.mjs'
const [,, cwd, out, n = '3'] = process.argv; process.chdir(cwd); const g = await start(cwd, out), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
try {
  const p = await g.open('student', 's01'), q = await g.open('student', 's06'); await g.enter(p); await g.enter(q); const pad = new Pad(p)
  await g.move(p, 's01', 60, 34); await g.move(q, 's06', 61, 35); await p.keyboard.press('3'); await wait(700); await g.shot(p, '1-start')
  for (let k = 0; k < +n; k++) {
    const t0 = Date.now(), desk = (await g.state()).desk.finder, goal = desk?.pupils.find(v => v.id === 's01')?.target, spot = desk?.digs.find(d => d.id === goal || d.place === goal); const from = (await g.read(p)).hero
    let ang = Math.random() * 6.28, best = -1, walked = 0, last = from, digs = 0, shot = false, turns = 0
    while (Date.now() - t0 < 100000) {
      const s = await g.read(p), f = s.field.finder; walked += D(s.hero, last); last = s.hero
      if (f.level > .75 && !shot) { shot = true; await g.shot(p, `${k}-hot`) }
      if (f.band === 5) { await pad.stop(); await p.keyboard.press('e'); digs++; await wait(500); if (digs === 1) await g.shot(p, `${k}-dig`); await wait(1700); const card = await p.locator('#s-field-card:visible').count(); if (card && digs) { await g.shot(p, `${k}-card`); console.log('찾음', goal, ((Date.now() - t0) / 1000).toFixed(0) + '초', '걸음', walked.toFixed(0) + 'm', '직선', spot ? D(from, spot).toFixed(0) + 'm' : '?', '파기', digs, '방향 전환', turns, (await p.locator('#s-field-card').innerText()).replace(/\n/g, ' / ').slice(0, 110)); break } }
      // 0.7초 걸어 보고 약해지면 방향을 튼다
      const l0 = f.level; const h = s.hero; await pad.path(h, h.x + Math.sin(ang) * 4, h.z + Math.cos(ang) * 4); await wait(f.level > .9 ? 110 : f.level > .8 ? 220 : 600); if (f.level > .85) await pad.stop(); await wait(f.level > .85 ? 260 : 0); const s2 = await g.read(p)
      if (D(s2.hero, h) < .35) { ang += 1.9; turns++ } else if (s2.field.finder.level < l0 - .001) { ang += f.level > .85 ? 1.65 : 2.1; turns++ } else if (s2.field.finder.level === l0) ang += .25
    }
    await pad.stop(); if (Date.now() - t0 >= 100000) { const s = await g.read(p); console.log('100초 안에 못 찾음', goal, '남은 거리', spot ? D(s.hero, spot).toFixed(1) : '?', JSON.stringify(s.field.finder)); await g.shot(p, `${k}-miss`) } await wait(1500)
  }
  console.log('교사 화면 자료', JSON.stringify((await g.state()).desk.finder.pupils.find(v => v.id === 's01')))
} catch (e) { console.log('실패', e.stack.slice(0, 500)) } finally { await g.close() }
