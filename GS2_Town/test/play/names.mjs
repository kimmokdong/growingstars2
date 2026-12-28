// 교사가 기증 곤충의 이름을 바꾸거나 숨기면 학생 유리장과 TV에서 어떻게 보이는지
import { start, wait } from './lib.mjs'
const [,, cwd, out] = process.argv; process.chdir(cwd); const g = await start(cwd, out)
try {
  const b = await g.open('student', 's06'); await g.enter(b); const tv = await g.open('tv'), t = await g.open('teacher')
  await g.teach('qa-eval', { code: "const p=room.pupil('s06');p.field.bugs.box.push({id:'qa-bug-0001',species:'butterfly',mm:41,pattern:0,habit:0,place:'꽃밭',at:Date.now()});room.field.modules.bugs.changed?.();true" })
  await g.move(b, 's06', -4.45, -.1, -Math.PI / 2, 'class'); await b.keyboard.press('e'); await wait(800); await b.locator('[data-pick="gift"]:visible').click(); await wait(300); await b.locator('.s-gift button:visible').first().click(); await wait(300); await b.locator('.s-gift input').fill('나풀이'); await b.locator('.s-gift input').press('Enter'); await wait(1500)
  const seen = async l => { const st = await g.state('tv'), sv = await g.state('student', 's06'); console.log(l, 'TV자료', JSON.stringify(st.field.terrarium).includes('나풀이'), JSON.stringify(st.field.terrarium).includes('봄빛이'), '학생자료', JSON.stringify(sv.field.terrarium).includes('나풀이'), JSON.stringify(sv.field.terrarium).includes('봄빛이')) }
  await seen('기증 직후')
  await t.getByRole('button', { name: /동네 활동/ }).first().click(); await wait(400); await t.getByRole('tab', { name: /곤충/ }).or(t.getByRole('button', { name: /^곤충/ })).first().click(); await wait(400); await g.shot(t, 'n1-list')
  await t.locator('[data-edit="hide"]').first().click(); await wait(900); await seen('숨긴 뒤'); await g.shot(t, 'n2-hidden')
  await t.locator('[data-edit="show"]').first().click(); await wait(600); const row = t.locator('[data-edit="name"]').first(); await t.locator('input:visible').last().fill('봄빛이'); await row.click(); await wait(900); await seen('바꾼 뒤')
  await t.locator('input:visible').last().fill('바보'); await row.click(); await wait(900); await seen('나쁜 이름 시도'); await g.shot(t, 'n3-renamed')
  await g.teach('program', { program: 'terrarium' }).catch(() => {}); await wait(1500); await g.shot(tv, 'n4-tv')
} catch (e) { console.log('실패', e.stack.slice(0, 500)) } finally { await g.close() }
