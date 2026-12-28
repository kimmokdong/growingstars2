import { start, wait } from './lib.mjs'
const [,, cwd, out] = process.argv; process.chdir(cwd); const g = await start(cwd, out)
try {
  const b = await g.open('student', 's06'); await g.enter(b)
  console.log(JSON.stringify(await g.teach('qa-eval', { code: "const p=room.pupil('s06');p.field.bugs.box.push({id:'qa-bug-0001',species:'butterfly',mm:41,pattern:0,habit:0,place:'꽃밭',at:Date.now()});room.field.modules.bugs.changed?.();true" })).slice(0, 200))
  await g.move(b, 's06', -4.45, -.1, -Math.PI / 2, 'class'); let n = 0
  b.on('response', async r => { const q = r.request().postData() ?? ''; if (r.url().includes('/api/field') && q.includes('observe')) { n++; if (n < 12) console.log(n, Date.now() % 100000, (await r.text()).slice(0, 120)) } })
  await b.keyboard.press('e'); await wait(800); await b.locator('[data-pick="gift"]:visible').click(); await wait(300); await b.locator('.s-gift button:visible').first().click(); await wait(300); await b.locator('.s-gift input').fill('나풀이'); await b.locator('.s-gift input').press('Enter'); await wait(1500)
  await b.keyboard.press('e'); await wait(900); await b.locator('[data-pick="food:flowers"]:visible').click(); await wait(400); await b.keyboard.press('f'); await wait(700); await g.shot(b,'obs1'); await wait(9000); console.log('상태', JSON.stringify((await g.state()).field.terrarium.feed), await b.evaluate(() => [...document.querySelectorAll('dialog')].map(d => d.className + ':' + d.querySelector('[data-pick=follow]')?.getAttribute('aria-pressed') + ':' + d.querySelector('[role=status]')?.textContent).join())); await g.shot(b, 'obs'); console.log(JSON.stringify((await g.state('student', 's06')).me.field.bugs.book), n)
} catch (e) { console.log('실패', e.stack.slice(0, 500)) } finally { await g.close() }
