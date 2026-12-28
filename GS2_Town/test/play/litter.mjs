import { start, wait } from './lib.mjs'
const [,, cwd, out] = process.argv; process.chdir(cwd)
const g = await start(cwd, out)
try {
  const a = await g.open('student', 's01'), b = await g.open('student', 's06'), tv = await g.open('tv')
  await Promise.all([g.enter(a), g.enter(b)])
  const st = async (w = 's01') => (await g.state('student', w))
  let s = await st(); console.log('보이는 쓰레기', s.field.litter.visible.length, JSON.stringify(s.field.litter.visible.slice(0, 3)), '합계', s.field.litter.total)
  // 가장 가까운 것부터 6개를 실제로 E로 줍기
  const list = s.field.litter.visible.slice().sort((p, q) => Math.hypot(p.x - 60, p.z - 30) - Math.hypot(q.x - 60, q.z - 30)).slice(0, 7)
  const first = list[0]; await Promise.all([g.move(a, 's01', first.x + .9, first.z, -1.57), g.move(b, 's06', first.x - .9, first.z, 1.57)]); await wait(900)
  console.log('안내', (await g.read(a)).prompt, '/', (await g.read(b)).prompt); await g.shot(a, '1-near')
  await Promise.all([a.keyboard.press('e'), b.keyboard.press('e')]); await wait(200); await g.shot(a, '2-pick'); await wait(700); await g.shot(b, '3-other')
  console.log('동시 줍기 가방', (await st()).me.field.litter.bag.length, (await st('s06')).me.field.litter.bag.length, '합계', (await st()).field.litter.total)
  for (const l of list.slice(1, 6)) { await g.move(a, 's01', l.x + .8, l.z, -1.57); await wait(200); const p = (await g.read(a)).prompt; await a.keyboard.press('e'); await wait(650); if (!/줍기/.test(p)) console.log('안내가 다름', p) }
  s = await st(); console.log('가방', s.me.field.litter.bag.map(v => v.kind).join(','), '합계', s.field.litter.total)
  const bin = s.field.litter.bins[0]; console.log('분리함', JSON.stringify(bin))
  await g.move(a, 's01', bin.center[0] + 1.5, bin.center[1], -1.57); await wait(700); console.log('안내', (await g.read(a)).prompt); await g.shot(a, '4-bin')
  await a.keyboard.press('e'); await wait(500); await g.shot(a, '5-sort')
  const order = ['paper', 'pet', 'can', 'wrap', 'cup'], bag = s.me.field.litter.bag; const t0 = Date.now()
  // 첫 물건은 일부러 틀리고 이유를 본 뒤 맞힌다
  const wrong = (order.indexOf(bag[0].kind) + 1) % 5 + 1; await a.keyboard.press(String(wrong)); await a.keyboard.press('j'); await wait(130); await g.shot(a, '6-fly'); await wait(700); await g.shot(a, '7-wrong'); console.log('오답 문구', await a.locator('#s-sort strong').textContent(), '합계', (await st()).field.litter.total)
  for (const [i, v] of bag.entries()) { await a.keyboard.press(String(order.indexOf(v.kind) + 1)); await a.keyboard.press('j'); if (i === bag.length - 1) { await wait(420); await g.shot(a, '8-last'); await wait(250) } else await wait(480) }
  s = await st(); console.log('배출 뒤 합계', s.field.litter.total, '가방', s.me.field.litter.bag.length, '걸린 시간', Date.now() - t0); await g.shot(tv, '9-tv'); await wait(1000); await g.shot(a, '10-after')
} catch (e) { console.log('실패', e.message.slice(0, 600)) } finally { await g.close() }
