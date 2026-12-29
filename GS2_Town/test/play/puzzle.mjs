// 퍼즐 네 구간을 실제 키 입력만으로 완주. 사용: puzzle.mjs 폴더 출력 left|right
import { start, wait } from './lib.mjs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
export async function solvePuzzle(g, way='left'){
  const p = await g.open('student', 's01'); await g.enter(p); const Z = async () => (await g.read(p)).puzzle
  await p.keyboard.press('m'); await wait(500); await g.shot(p, '0-map'); await p.locator('[data-pick="paths"]:visible').first().click()
  await g.until(p, s => s.zone === 'puzzle' && s.puzzle, 15000, '입장'); await wait(1400); await g.shot(p, '1-s1')
  // 격자 이동: w=+z, d=+x. 한 칸씩 걸어 칸이 바뀔 때까지
  const go = async (x, z) => { const end = Date.now() + 9000; let v, on = ''; const hold = async k => { if (k === on) return; if (on) await p.keyboard.up(on); on = k; if (k) await p.keyboard.down(k) }
    do { v = await Z(); if (!v) break; const dx = x - v.cell.x, dz = z - v.cell.z; if (!dx && !dz) break; await hold(dx ? (dx > 0 ? 'd' : 'a') : dz > 0 ? 'w' : 's'); await wait(25) } while (Date.now() < end); await hold(''); if (v && (v.cell.x !== x || v.cell.z !== z)) console.log('못 감', x, z, JSON.stringify(v.cell), v.height); return v }
  const put = async (key, x, z, across) => { await p.keyboard.press(key); await wait(180); let v = await Z(); let n = 0
    if (across !== undefined && !!v.cursor.across !== across) { await p.keyboard.press('r'); await wait(120) }
    while (n++ < 20 && (v = await Z()).cursor && (v.cursor.x !== x || v.cursor.z !== z)) { const dx = x - v.cursor.x, dz = z - v.cursor.z; await p.keyboard.press(dx ? (dx > 0 ? 'ArrowRight' : 'ArrowLeft') : dz > 0 ? 'ArrowUp' : 'ArrowDown', { delay: 60 }); await wait(90) }
    await p.keyboard.press('j'); await wait(900); v = await Z(); return v }
  const t0 = Date.now()
  // 1구간: 먼저 물에 빠져 보고, 잘못 놓아 이유를 본 뒤 맞게 놓는다
  await go(-1, 2); await p.keyboard.down('w'); await wait(1300); await p.keyboard.up('w'); await g.shot(p, '2-fall'); await wait(900); console.log('빠진 뒤', JSON.stringify(await Z()))
  await p.keyboard.press('1'); await wait(250); await g.shot(p, '3-cursor'); await p.keyboard.press('j'); await wait(200); await g.shot(p, '4-why'); await p.keyboard.press('Escape')
  await go(1, 1); await go(1, 2); let v = await put('1', 1, 4, false); console.log('자', JSON.stringify(v.placed)); await g.shot(p, '5-ruler'); await go(1, 7); await go(0, 7); await wait(1200)
  v = await Z(); console.log('구간', v.section); await g.shot(p, '6-s2'); await go(0, 1); v = await put('2', 0, 2); console.log('연필', JSON.stringify(v.placed)); await go(0, 2); await g.shot(p, '7-pencil'); await go(0, 4); await wait(1200)
  v = await Z(); console.log('구간', v.section); await g.shot(p, '8-s3'); await go(0, 1); v = await put('3', 0, 2); console.log('지우개', JSON.stringify(v.placed)); await g.shot(p, '9-erase'); await go(0, 6); await wait(1200)
  v = await Z(); console.log('구간', v.section); await g.shot(p, '10-s4')
  if (way === 'left') { await go(-1, 1); await put('3', -1, 2); await go(-1, 3); await put('1', -1, 5, false); await go(-1, 8) } else { await go(1, 1); await put('2', 1, 2); await go(1, 3); await put('1', 1, 5, false); await go(1, 8) }
  await g.shot(p, '11-mid'); await go(0, 9); await wait(700); await g.shot(p, '12-bell'); await g.until(p, s => s.zone !== 'puzzle', 9000, '완료'); await wait(900); await g.shot(p, '13-card')
  const s = await g.read(p); console.log('완료 뒤', s.zone, '걸린 시간', ((Date.now() - t0) / 1000).toFixed(1), JSON.stringify((await g.state('student')).me.field.puzzle).slice(0, 400))
  assert.equal(s.zone,'class')
  assert.ok((await g.state('student')).me.field.puzzle.record?.seconds>0)
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  const [,,cwd,out,way]=process.argv
  process.chdir(cwd)
  const g=await start(cwd,out)
  try{await solvePuzzle(g,way)}finally{await g.close()}
}
