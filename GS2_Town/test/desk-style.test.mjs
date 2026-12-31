import test from 'node:test'
import assert from 'node:assert/strict'
import { Classroom } from '../server/session.mjs'
import { deskOptions, initialDeskStyle, validDeskStyle } from '../src/field/shared/deskStyle.ts'
import { cardIds } from '../src/field/shared/lakeCards.ts'
import { changeDeskStyle, deskEditorHTML, deskSummary } from '../src/deskEditor.ts'
import { createSchool } from '../src/school/model.ts'
import { DESK, seatsFor } from '../src/school/layout.ts'
import { tvData } from '../src/school/tv.ts'

const base = initialDeskStyle('s01')
const basic = { mat: 'peach', plant: 'daisy', charm: 'bunny' }
const special = { mat: 'dusk', plant: 'berry', charm: 'star' }

test('책상 선택지는 첫 등교부터 27가지, 2단계 48가지, 3단계 64가지 조합을 제공한다', () => {
  for (const [level, count] of [[1, 27], [2, 48], [3, 64]]) {
    let unlocked = 0
    for (const mat of Object.keys(deskOptions.mat))
      for (const plant of Object.keys(deskOptions.plant))
        for (const charm of Object.keys(deskOptions.charm))
          if (validDeskStyle({ mat, plant, charm }, level)) unlocked++
    assert.equal(unlocked, count)
  }
  for (const bad of [null, [], 'mint', {}, { ...base, charm: 1 }, { ...base, mat: 'constructor' },
    { ...base, plant: 'unknown' }, { ...base, level: 2 }, { mat: 'mint', plant: 'none' }])
    assert.equal(validDeskStyle(bad, 3), false)
  assert.equal(validDeskStyle(special, NaN), false)
})

test('같은 장소 세 장으로 한 곳을 완성하고 1, 3, 6곳에서만 산책 기념품이 열린다', () => {
  const collected = cardIds.map(id => ({ id, day:'2026-05-01', season:'spring', light:'day' }))
  const partial = collected.filter(c => !c.id.endsWith('-2'))
  const final = collected.filter(c => c.id.endsWith('-2')).reverse()
  for (let n = 0; n <= 6; n++) {
    const cards = [...partial, ...final.slice(0, n)]
    const s = { persistent: true, me: { id: 's01', decor: base, journal: { level: 1, cards } } }
    const html = deskEditorHTML(s)
    for (const [charm, required] of [['whale', 1], ['mill', 3], ['mail', 6]]) {
      assert.equal(validDeskStyle({ ...base, charm }, 1, cards), n >= required)
      assert.equal(changeDeskStyle(s, base, 'charm', charm).charm, n >= required ? charm : base.charm)
      assert.ok(html.includes('data-pick="decor:charm:' + charm + '"'))
      assert.equal(new RegExp('data-pick="decor:charm:' + charm + '"[^>]+disabled').test(html), n < required)
    }
  }
})

test('꾸미기 화면은 잠금과 선택을 표시하고 임시 선택을 학생 데이터와 분리한다', () => {
  const s = { me: { id: 's01', decor: base, journal: { level: 1 } } }
  const html = deskEditorHTML(s)
  assert.equal(html.match(/aria-pressed="true"/g).length, 3)
  assert.match(html, /data-pick="decor:charm:star"[^>]+disabled/)
  assert.match(html, /data-pick="decor:save"[^>]+disabled/)
  const style = changeDeskStyle(s, undefined, 'charm', 'duck')
  assert.equal(style.charm, 'duck')
  assert.equal(changeDeskStyle(s, style, 'charm', 'star'), style)
  assert.equal(s.me.decor.charm, 'none')
  assert.doesNotMatch(deskEditorHTML(s, style), /data-pick="decor:save"[^>]+disabled/)
  assert.match(deskSummary(s.me.id, style), /오리/)
  assert.doesNotMatch(deskSummary(s.me.id, style), /button|data-pick|Lv\./)
})

test('모이기 중 제한과 개인 성장 조건을 확인하고 옮긴 책상의 꾸미기만 친구에게 보여 준다', () => {
  const room = new Classroom()
  let seq = 0
  const send = (type, data = {}, as = 'student') => room.command(as, 's01', { id: 'style-' + seq++, type, data, epoch: room.s.epoch })
  send('join')
  send('decorate', { decor: basic })
  assert.throws(() => send('decorate', { decor: special }))
  send('swap', { a:'s01', b:'s06', from:0, to:5 }, 'teacher')
  room.pupil('s01').journal.xp = 20
  send('decorate', { decor: special })
  send('recall', {}, 'teacher')
  assert.throws(() => send('decorate', { decor: basic }))
  room.disconnect('s01')
  const friend = room.snapshot('student', 's06').seats[5]
  assert.equal(friend.id, 's01')
  assert.equal(friend.online, false)
  assert.deepEqual(friend.decor, special)
  assert.equal(friend.journal, undefined)
  assert.equal(room.snapshot('tv').seats[5].decor, undefined)
  assert.equal(room.snapshot('teacher').pupils[0].decor, undefined)
})

const classroom = () => ({
  me: 's01', layout: 'pairs', shares: [], board: '오늘의 교실',
  seats: Array.from({length:24}, (_, i) => ({
    id: 's'+String(i+1).padStart(2,'0'), name: '친구 ' + i, online: false,
    display: i ? null : 'life', decor: { ...basic },
  })),
})

test('미리보기는 내 책상 장식 한 묶음만 교체하며 취소 시 원래 형태로 돌아간다', () => {
  const data = classroom(), scene = createSchool('class', data)
  const get = name => scene.root.getObjectByName(name)
  const mine = () => get('내 책상 꾸미기')
  const rest = [get('개인 매트와 필통'), get('24개 개인 이름표'), get('s01 · 곤충 장식')]
  const previous = mine().geometry.attributes.position.array
  let removed = false
  mine().geometry.addEventListener('dispose', () => { removed = true })
  scene.previewDesk(special)
  assert.ok(removed)
  assert.notDeepEqual(mine().geometry.attributes.position.array, previous)
  scene.previewDesk(undefined)
  assert.deepEqual(mine().geometry.attributes.position.array, previous)
  for (const o of rest) assert.equal(get(o.name), o)
  assert.equal(scene.update(data), false)
  data.seats[0].decor.plant = 'sprout'
  assert.equal(scene.update(data), true)
  assert.equal(scene.update(structuredClone(data)), false)
  assert.equal(get('24개 개인 이름표'), rest[1])
  scene.dispose()
})

test('자리 교환과 방향 전환을 해도 3D 소품은 책상 상판 안에만 놓인다', () => {
  const data = classroom(), scene = createSchool('class', data)
  for (const [layout, index] of [['pairs',0], ['groups',2], ['single',18], ['u',1], ['u',23]]) {
    const last = data.seats.findIndex(s => s.id === data.me)
    ;[data.seats[last], data.seats[index]] = [data.seats[index], data.seats[last]]
    data.layout = layout
    scene.update(data)
    const seat = seatsFor(layout)[index]
    for (const style of [basic, special, ...['duck','whale','mill','mail'].map(charm=>({mat:'sky',plant:'sprout',charm}))]) {
      scene.previewDesk(style)
      const mesh = scene.root.getObjectByName('내 책상 꾸미기')
      const positions = mesh.geometry.attributes.position
      const c = Math.cos(seat.yaw), s = Math.sin(seat.yaw)
      for (let i = 0; i < positions.count; i++) {
        const x = positions.getX(i) - seat.x, z = positions.getZ(i) - seat.z
        assert.ok(Math.abs(x*c-z*s) < DESK.w/2, layout + ' 가로 경계')
        assert.ok(Math.abs(x*s+z*c) < DESK.d/2, layout + ' 세로 경계')
        assert.ok(positions.getY(i) >= DESK.top-.00001)
      }
      assert.ok(mesh.geometry.index.count / 3 < 2600)
    }
  }
  scene.dispose()
})

test('창가 정원은 학급 단계에 맞춰 자라며 TV에는 개인 꾸미기가 전달되지 않는다', () => {
  const data = classroom(), scene = createSchool('class', data)
  const garden = () => scene.root.getObjectByName('우리 반 창가 정원')
  assert.equal(garden(), undefined)
  let triangles = 0
  for (const gardenStage of [1, 2, 3]) {
    data.gardenStage = gardenStage
    assert.ok(scene.update(data))
    assert.ok(garden().geometry.index.count > triangles)
    triangles = garden().geometry.index.count
    const tv = tvData(data)
    assert.equal(tv.gardenStage, gardenStage)
    assert.ok(tv.seats.every(s => !s.decor))
  }
  data.gardenStage = 0
  scene.update(data)
  assert.equal(garden(), undefined)
  scene.dispose()
})
