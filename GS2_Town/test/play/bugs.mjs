// A가 세 곤충을 다른 방식으로 잡고, 교실에서 이름을 지어 기증 → B가 관찰·먹이 → TV
import { start, wait, Pad } from './lib.mjs'
const [,, cwd, out] = process.argv; process.chdir(cwd)
const g = await start(cwd, out), D = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
try {
  const a = await g.open('student', 's01'), b = await g.open('student', 's06'), tv = await g.open('tv'); await g.enter(a); await g.enter(b)
  const pad = new Pad(a); let shift = false; const slow = async on => { if (on !== shift) { shift = on; await a.keyboard[on ? 'down' : 'up']('Shift') } }
  const hunt = async (species, x, z, sneak = true) => {
    await g.move(a, 's01', x, z, 0); if ((await g.read(a)).tool !== 'net') await a.keyboard.press('2'); await wait(500); const t0 = Date.now(), n0 = (await g.read(a)).box.length; let tries = 0, says = new Set(), modes = new Set(), snapped = false
    while (Date.now() - t0 < 60000) {
      const s = await g.read(a), h = s.hero, list = s.bugs.filter(v => v.species === species); if (s.box.length > n0) { await pad.stop(); await slow(false); const c = s.box.at(-1); console.log(species, '포획', ((Date.now() - t0) / 1000).toFixed(1) + '초', '휘두름', tries, c.mm + 'mm', '무늬', c.pattern, '모습', [...modes].join('/'), '이유', [...says].join(' | ')); return c }
      const say = await a.evaluate(() => document.querySelector('#s-say,.s-say,[class*=toast]')?.textContent?.trim()); if (say) says.add(say)
      const v = list.sort((p, q) => D(p, h) - D(q, h))[0]; if (!v) { await wait(100); continue } modes.add(v.mode)
      if (list.some(w => w.hit)) { await pad.stop(); await a.keyboard.press('j'); tries++; await wait(150); await g.shot(a, species + '-swing'); await wait(700); continue }
      const at = species === 'butterfly' && v.mode === 'fly' ? v.to : v, d = D(at, h); await slow(sneak && d < 4.5)
      let gx, gz; if (v.tree) { gx = v.tree.x + Math.sin(v.yaw) * 1.5; gz = v.tree.z + Math.cos(v.yaw) * 1.5 } else { const u = Math.max(d, .01); gx = at.x - (at.x - h.x) / u * 1.05; gz = at.z - (at.z - h.z) / u * 1.05 }
      if (!snapped && d < 3) { snapped = true; await g.shot(a, species + '-near') }
      if (Math.hypot(gx - h.x, gz - h.z) > .22) await pad.path(h, gx, gz); else { const turn = Math.abs(Math.atan2(Math.sin(Math.atan2(at.x - h.x, at.z - h.z) - h.yaw), Math.cos(Math.atan2(at.x - h.x, at.z - h.z) - h.yaw))); if (turn > .3) { await pad.dir(at.x - h.x, at.z - h.z); await wait(50) } await pad.stop() }
      await wait(35)
    }
    await pad.stop(); await slow(false); await g.shot(a, species + '-fail'); console.log(species, '60초 안에 실패 휘두름', tries, [...modes].join('/'), [...says].join(' | '))
  }
  await hunt('butterfly', 60, 34); await wait(1200); await g.shot(a, 'butterfly-card'); await a.keyboard.press('r'); await wait(500); await g.shot(a, 'butterfly-reward'); await a.keyboard.press('Escape'); await wait(400)
  await hunt('hopper', 58, 43, false); await wait(900); await g.shot(a, 'hopper-card')
  await hunt('stag', 62, 19.5); await wait(900); await g.shot(a, 'stag-card')
  console.log('곤충통', JSON.stringify((await g.read(a)).box))
  // 가방 확인
  await a.keyboard.press('b'); await wait(700); await g.shot(a, 'bag'); await a.keyboard.press('Escape'); await wait(300)
  // 교실 유리장에서 기증
  await g.move(a, 's01', -4.45, -.45, -Math.PI / 2, 'class'); await g.move(b, 's06', -4.45, -.1, -Math.PI / 2, 'class'); await wait(500); console.log('안내', (await g.read(a)).prompt); await a.keyboard.press('e'); await wait(900); await g.shot(a, 'tank-empty')
  await a.locator('[data-pick="gift"]:visible').click(); await wait(400); await a.locator('.s-gift button:visible').first().click(); await wait(400); const input = a.locator('.s-gift input'); await g.shot(a, 'gift')
  for (const [name, note] of [['', '빈 이름'], ['12345', '숫자 다섯'], ['별이★', '특수문자']]) { await input.fill(name); await input.press('Enter'); await wait(200); console.log(note, '→', await a.evaluate(() => document.querySelector('.s-gift [role=status],.s-gift output,.s-gift p[aria-live]')?.textContent)) }
  await input.fill('나풀이'); await input.press('Enter'); await wait(1500); await g.shot(a, 'gifted'); console.log('유리장', JSON.stringify((await g.state()).field.terrarium).slice(0, 260), '남은 통', (await g.read(a)).box.length); await g.shot(tv, 'tv-arrival')
  await b.keyboard.press('e'); await wait(1500); await g.shot(b, 'b-watch'); await b.locator('[data-pick="food:flowers"]:visible').click().catch(e => console.log('먹이 버튼', e.message.slice(0, 80))); await wait(3200); await b.locator('[data-pick="follow"]:visible').click().catch(() => {}); await wait(2600); await g.shot(b, 'b-feed'); await wait(500); console.log('B 도감', JSON.stringify((await g.state('student', 's06')).me.field.bugs.book))
  await g.teach('program', { value: 'terrarium' }).then(r => console.log('편성', JSON.stringify(r).slice(0, 120))); await wait(3000); await g.shot(tv, 'tv-tank')
} catch (e) { console.log('실패', e.stack.slice(0, 700)) } finally { await g.close() }
