import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Color, Vector3 } from 'three'
import { fishBook } from '../src/river/species.ts'
import { release } from '../src/school/craft.ts'
import { souvenir, souvenirLabels } from '../src/school/objects.ts'
import { classic, species } from '../src/field/shared/bugs.ts'

const chosen = [
  ...fishBook.map(f => ['fish', f.id, ...[f.hue, f.belly, f.back, f.fin, f.spot].map(c => new Color(c).getHex())]),
  ['battle', 'battle', 0x8c4ead], ['battle', 'arena1', 0x12887d], ['battle', 'arena2', 0x77e3f5],
  ['battle', 'arena3', 0xee5040], ['battle', 'arena4', 0x304270], ['battle', 'arena5', 0x5cca8b],
]

function shape(item, featured, variant = 0) {
  const root = souvenir(item, undefined, variant, featured)
  const { index, attributes } = root.children[0].geometry
  const data = [index.array, attributes.position.array, attributes.normal.array, attributes.color.array]
  release(root)
  return data
}

test('책상 전시용 물고기와 방해꾼 10종이 원점에 접지하고 30cm 이내에 들어간다', () => {
  for (const [item, id, ...colors] of chosen) {
    const root = souvenir(item, undefined, 0, id)
    const box = new Box3().setFromObject(root)
    const size = box.getSize(new Vector3())
    assert.equal(root.name, souvenirLabels[item])
    assert.ok(Math.abs(box.min.y) < 1e-6, id)
    assert.ok(size.y > .20 && size.x > .15 && size.z > .10, id)
    assert.ok(Math.max(size.x, size.y, size.z) <= .30, id)
    assert.equal(root.children.length, 1, id)
    const [{ geometry, material }] = root.children
    assert.ok(material.vertexColors && !material.map && !material.transparent, id)
    assert.equal(geometry.groups.length, 0, id)
    const { index, attributes: { position, color, normal } } = geometry
    assert.ok(index.count % 3 === 0 && index.count / 3 <= 2000, id)
    assert.ok(index.array.every(i => i < position.count), id)
    for (const attr of [position, color, normal]) {
      assert.equal(attr.count, position.count, id)
      assert.ok(attr.array.every(Number.isFinite), id)
    }
    const palette = new Set(), sample = new Color()
    for (let i = 0; i < color.count; i++) palette.add(sample.fromBufferAttribute(color, i).getHex())
    for (const c of colors) assert.ok(palette.has(c), id + ' #' + c.toString(16))
    let freed = 0
    for (const r of [geometry, material]) r.addEventListener('dispose', () => freed++)
    release(root)
    assert.equal(freed, 2, id)
  }
})

test('채집한 곤충의 등과 무늬가 책상 앞에서 보이고 열두 모형이 30cm 안에 놓인다', () => {
  for (const id of classic) for (const i of species[id].patterns.keys()) {
    const root = souvenir('life', undefined, 0, id + '-' + i)
    const bug = root.getObjectByName(species[id].name)
    assert.ok(bug)
    const box = new Box3().setFromObject(root, true)
    const size = box.getSize(new Vector3())
    assert.ok(Math.abs(box.min.y) < 1e-6 && Math.max(size.x, size.y, size.z) <= .30, id)
    const back = new Vector3(0, 1, 0).applyQuaternion(bug.quaternion)
    assert.ok(back.z > .55 && back.y > .65, id)
    release(root)
  }
  assert.deepEqual(shape('life', '0'), shape('life'))
  assert.deepEqual(shape('life', '1'), shape('life'))
})

test('선택한 작품의 색과 조형이 좌석 번호를 바꿔도 동일하며 작품은 서로 구분된다', () => {
  const all = []
  for (const [item, id] of chosen) {
    const own = shape(item, id)
    assert.deepEqual(own, shape(item, id, 6), id)
    for (const prev of all) {
      assert.notDeepEqual(own[1], prev[1], id)
      assert.notDeepEqual(own[3], prev[3], id)
    }
    all.push(own)
  }
})

test('선택 전 도감과 이전 저장 데이터는 원형 및 자리별 배색을 그대로 쓴다', () => {
  for (const item of ['life', 'fish', 'battle', 'quest', 'books', 'plant', 'star']) {
    for (const v of [0, 5]) {
      const original = shape(item, undefined, v)
      assert.deepEqual(shape(item, 'unknown', v), original)
      assert.deepEqual(shape(item, '', v), original)
    }
  }
  assert.notDeepEqual(shape('life'), shape('life', undefined, 5))
  assert.notDeepEqual(shape('battle'), shape('battle', undefined, 5))
  assert.deepEqual(shape('battle', 'battle', 5), shape('battle'))
})
