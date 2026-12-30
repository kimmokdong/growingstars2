import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Matrix4, Vector3 } from 'three'
import { createSchool, displayPoint, seatsFor, souvenir } from '../src/school/index.ts'
import { activitySpots, CHAIR, collision, DESK, local, stageHeight, STAGE, HALL, ROOM, schoolAreas, specialDoors, DOORS } from '../src/school/layout.ts'
import { tvData } from '../src/school/tv.ts'
import { release } from '../src/school/craft.ts'
import { schoolAssets } from '../src/school/catalog.ts'
import { selectedWorks, showSlots } from '../src/school/showcase.ts'

const layouts = ['pairs', 'groups', 'single', 'u']
const types = ['life', 'explore', 'quest', 'battle']
const distance = (p, q) => Math.hypot(p.x - q.x, p.z - q.z)
const close = (a, b, note) => assert.ok(Math.abs(a - b) < .00001, note || (a + ' ≠ ' + b))
const fixture = layout => ({
  layout, board: '교실 뒤 전시대를 살펴보세요.', me: 's01', shares: [],
  seats: Array.from({ length: 24 }, (_, i) => ({
    id: 's' + String(i + 1).padStart(2, '0'), name: (i + 1) + '번', online: i < 5, display: types[i] || null,
  })),
})

// 5cm 간격, 가로세로 네 방향으로만 실제 충돌 함수를 통과할 수 있는 경로를 찾는다.
function reachable(walkable, start, radius = .22, centerZ = 0) {
  const unit = 20, side = 861, mid = (side - 1) / 2
  const key = ({ x, z }) => (Math.round((z - centerZ) * unit) + mid) * side + Math.round(x * unit) + mid
  const visited = new Uint8Array(side * side), queue = new Uint32Array(side * side)
  let head = 0, end = 1
  assert.ok(walkable(start.x, start.z, radius))
  queue[0] = key(start)
  visited[queue[0]] = 1
  const deltas = [1, -1, side, -side]
  while (head < end) {
    const q = queue[head++]
    for (const d of deltas) {
      const p = q + d
      if (visited[p]) continue
      const x = (p % side - mid) / unit, z = (Math.floor(p / side) - mid) / unit + centerZ
      if (walkable(x, z, radius)) {
        visited[p] = 1
        queue[end++] = p
      } else visited[p] = 2
    }
  }
  return {
    point: p => visited[key(p)] === 1,
    interact: target => {
      for (let i = 0; i < end; i++) {
        const p = queue[i]
        const x = (p % side - mid) / unit, z = (Math.floor(p / side) - mid) / unit + centerZ
        if (Math.hypot(target.x - x, target.z - z) < target.range * .8) return true
      }
      return false
    },
  }
}

for (const layout of layouts) {
  test('교실 ' + layout + ' 배치에서 24석, 양쪽 문, 칠판, 거울, 전시대까지 걸을 수 있다', () => {
    const plan = seatsFor(layout)
    assert.equal(plan.length, 24)
    assert.equal(new Set(plan.map(p => p.x + '/' + p.z)).size, 24)
    const spots = activitySpots('class', plan, fixture(layout))
    assert.equal(spots.filter(s => s.kind === 'desk').length, 24)
    for (const [i, p] of plan.entries()) {
      const nearest = spots.filter(s => distance(s, p.stand) < s.range).sort((a, b) => distance(a, p.stand) - distance(b, p.stand))
      assert.equal(nearest[0]?.kind, 'desk', (i + 1) + '번 자리에서 책상 먼저 선택')
      assert.equal(nearest[0].index, i)
      if (nearest.length > 1) assert.ok(distance(nearest[0], p.stand) + .01 < distance(nearest[1], p.stand))
      close(distance(p, p.chair), CHAIR.pushed)
      close(distance(local(p, 0, -CHAIR.pushed), p.chair), 0)
      assert.ok(distance(p, displayPoint(p)) < DESK.w / 2)
    }
    for (const pattern of ['빈 자리', '모두 착석', '홀수 착석', '짝수 착석']) {
      const occupied = plan.map((_, i) => pattern === '모두 착석' ||
        (pattern === '홀수 착석' && i % 2 === 0) || (pattern === '짝수 착석' && i % 2 === 1))
      const walk = collision('class', plan, occupied)
      const route = reachable(walk, spots[0].spawn)
      for (const spot of spots.filter(s => s.kind !== 'desk')) {
        if (spot.spawn) assert.ok(route.point(spot.spawn), pattern + ' · ' + spot.label)
        assert.ok(route.interact(spot), pattern + ' · ' + spot.label)
      }
      for (const [i, p] of plan.entries()) {
        assert.ok(route.point(p.stand) && walk(p.stand.x, p.stand.z, .22), pattern + ' · ' + (i + 1) + '번')
        assert.equal(walk(p.x, p.z), false)
        if (!occupied[i]) {
          const gap = local(p, 0, -.522)
          assert.ok(walk(gap.x, gap.z, .22), '책상과 의자 사이')
        }
      }
    }
  })
}

test('현관과 교실 앞뒤 문은 모두 연결되고 시작점이 통로에 있다', () => {
  const hall = createSchool('hall', fixture('pairs'))
  assert.deepEqual(hall.spots.map(s => s.to ?? s.kind), ['class', 'class', 'yard', 'lab', 'gym'])
  const network = reachable(hall.walkable, hall.spots[0].spawn, .22, HALL.z)
  for (const s of hall.spots) {
    assert.ok(network.point(s.spawn))
    assert.ok(network.interact(s))
    assert.ok(distance(s, s.spawn) < s.range)
  }
  assert.equal(hall.walkable(.25, -7.8), false)
  assert.equal(hall.walkable(Number.NaN, 0), false)
  hall.dispose()
  assert.equal(hall.root.children.length, 0)
})

test('복도에서 보이는 세 방은 실제 크기이며 모든 문이 같은 지점에서 맞닿는다', () => {
  const hall = createSchool('hall', fixture('pairs'))
  hall.root.updateMatrixWorld(true)
  const wall = HALL.x - HALL.w / 2
  const classroom = hall.root.getObjectByName('문 너머 우리 반')
  const checkFloor = (name, area) => {
    const plane = hall.root.getObjectByName(name)
    const size = plane.geometry.parameters
    close(size.width, area.w)
    close(size.height, area.d)
    for (const scale of plane.getWorldScale(new Vector3()).toArray()) close(scale, 1)
    return new Box3().setFromObject(plane)
  }
  const floor = checkFloor('햇살 드는 참나무 마루', ROOM)
  close(floor.max.x, wall)
  let end = floor.max.z
  for (const z of DOORS) {
    const point = classroom.localToWorld(new Vector3(ROOM.x + ROOM.w / 2, 0, z))
    close(point.x, wall)
    close(point.z, z)
  }
  for (const door of specialDoors) {
    const room = hall.root.getObjectByName('문 너머 ' + door.label)
    const floor = checkFloor(door.to === 'lab' ? '컴퓨터실 이중 바닥' : '단풍나무 마루 · 농구와 배드민턴 코트', schoolAreas[door.to])
    assert.ok(floor.min.z > end)
    end = floor.max.z
    close(floor.max.x, wall)
    const point = room.localToWorld(new Vector3(door.exitX, 0, door.exitZ))
    close(point.x, wall)
    close(point.z, hall.spots.find(s => s.to === door.to).z)
  }
  assert.equal(hall.root.getObjectByName('개인 책상').count, 24)
  assert.equal(hall.root.getObjectByName('개인 의자').count, 24)
  assert.equal(hall.root.getObjectByName('학생용 컴퓨터 24대').count, 24)
  const rim = name => hall.root.getObjectByName(name).getWorldPosition(new Vector3())
  close(rim('무대 쪽 골대').distanceTo(rim('입구 쪽 골대')), 28)
  hall.dispose()
})

for (const zone of ['lab','gym']) test(zone + ' 출입구와 실내 통로 및 설비 충돌', () => {
  const room = createSchool(zone, fixture('pairs'))
  const exit = room.spots[0]
  assert.equal(exit.to, 'hall')
  const walk = reachable(room.walkable,exit.spawn)
  if (zone === 'lab') {
    assert.equal(room.root.getObjectByName('학생용 컴퓨터 24대').count,24)
    assert.equal(room.root.getObjectByName('컴퓨터실 회전의자 24개').count,24)
    for (const z of [-3.38,-1.03,1.32,3.67]) for (const x of [-4.56,-3.08,-1.6,1.6,3.08,4.56]) {
      assert.ok(walk.point({x,z:z+1.52}))
      assert.ok(!room.walkable(x,z) && !room.walkable(x,z+.76))
    }
  } else {
    for (const x of [-8,0,8]) for (const z of [-13,1,15]) assert.ok(walk.point({x,z}))
    for (const [x,z] of [[0,17.6],[0,-15.4],[4,STAGE.front],[-11,0],[12,-10]]) assert.ok(!room.walkable(x,z))
    for (const x of [-11,11]) for (let i=0;i<6;i++) {
      const z=STAGE.front-(i+.5)*STAGE.tread
      assert.ok(walk.point({x,z}))
      close(stageHeight(x,z),(i+1)*STAGE.height/6)
    }
    assert.ok(walk.point({x:0,z:-18}))
    close(stageHeight(0,-18),STAGE.height)
  }
  room.dispose()
  assert.equal(room.root.children.length,0)
})

test('자리 교환, 착석과 이탈, 개인 전시, 공동 선반의 변경을 독립적으로 반영한다', () => {
  const data = fixture('pairs')
  const scene = createSchool('class', data)
  const get = name => scene.root.getObjectByName(name)
  assert.equal(get('개인 책상').count, 24)
  assert.equal(get('개인 의자').count, 24)
  assert.equal(get('24개 개인 이름표').geometry.index.count, 24 * 6)
  const news = get('오늘의 학급 소식'), shelf = get('우리 반 공동 전시')
  assert.equal(shelf.children.length, 0)
  const chair = i => {
    const matrix = new Matrix4()
    get('개인 의자').getMatrixAt(i, matrix)
    return new Vector3().setFromMatrixPosition(matrix)
  }
  const here = seatsFor('pairs')[0]
  close(distance(chair(0), here), CHAIR.pulled)
  scene.tick(1.1, { ...here.chair, seated: true, seatedIndex: 0 })
  close(distance(chair(0), here.chair), 0)
  scene.tick(2, { ...here.stand, seated: false })
  close(distance(chair(0), here), CHAIR.pulled)
  const spots = scene.spots
  ;[data.seats[0], data.seats[5]] = [data.seats[5], data.seats[0]]
  scene.update(data)
  assert.equal(scene.spots, spots)
  assert.equal(spots.find(s => s.label === '내 책상').index, 5)
  close(distance(get('s01 · 곤충 장식').position, displayPoint(seatsFor('pairs')[5])), 0)
  assert.equal(get('오늘의 학급 소식'), news)
  assert.equal(get('우리 반 공동 전시'), shelf)
  data.shares = types.map(item => ({ item }))
  data.seats[5].display = null
  scene.update(data)
  assert.equal(get('s01 · 곤충 장식'), undefined)
  assert.equal(get('우리 반 공동 전시').children.length, 4)
  data.layout = 'groups'
  data.board = '이번에는 모둠 활동!'
  data.seats[5].seated = true
  scene.update(data)
  assert.notEqual(get('오늘의 학급 소식'), news)
  close(distance(chair(5), seatsFor('groups')[5].chair), 0)
  assert.equal(scene.update(data), false)
  scene.dispose()
  scene.dispose()
  assert.equal(scene.root.children.length, 0)
  assert.equal(scene.spots.length, 0)
})

test('공개 교실에는 교사 메모와 개인 사진 전시를 넣지 않는다', () => {
  const data = fixture('pairs')
  data.note = '교사만 읽을 내용'
  data.seats[2].photo = '비공개 사진'
  data.seats[2].details = '개인 이력'
  data.shares.push({ item: 'explore', photo: '공개 사진', owner: '개인 이름' })
  const visible = tvData(data)
  assert.equal(visible.me, '')
  assert.equal(visible.seats[2].display, null)
  assert.doesNotMatch(JSON.stringify(visible), /비공개|교사만|개인 이력|개인 이름/)
  assert.deepEqual(visible.shares, [{ item: 'explore', photo: '공개 사진' }])
  assert.equal(data.seats[2].photo, '비공개 사진')
  const shared = tvData({ ...data, me: '' })
  assert.equal(shared.seats[2].display, data.seats[2].display)
  assert.equal(shared.seats[2].photo, undefined)
  assert.doesNotMatch(JSON.stringify(shared), /비공개|교사만|개인 이력|개인 이름/)
  data.seats[1].photo = '허용된 엽서'
  const withPhoto = tvData({ ...data, me: '' })
  assert.equal(withPhoto.seats[1].photo, '허용된 엽서')
  const scene = createSchool('class', withPhoto)
  const ids = scene.root.getObjectByName('24개 개인 이름표')
  assert.equal(ids.material.depthWrite, false)
  assert.equal(ids.material.depthTest, false)
  assert.ok(ids.renderOrder > 0)
  scene.dispose()
})

test('원격 착석과 이탈만 바뀌면 책상과 전시를 새로 만들지 않고 의자만 이동한다', () => {
  const data = fixture('single')
  const scene = createSchool('class', data)
  const get = name => scene.root.getObjectByName(name)
  const initial = [get('학급 개인 소유물'), get('24개 개인 이름표'), get('우리 반 공동 전시')]
  const spot = seatsFor('single')[2]
  for (let i = 0; i < 24; i++) {
    data.seats[2].seated = i % 2 === 0
    assert.ok(scene.update(data))
    const transform = new Matrix4()
    get('개인 의자').getMatrixAt(2, transform)
    close(distance(new Vector3().setFromMatrixPosition(transform), spot), i % 2 === 0 ? CHAIR.pushed : CHAIR.pulled)
    for (const original of initial) assert.equal(get(original.name), original)
  }
  assert.equal(scene.update(data), false)
  scene.dispose()
})

test('종류별 기념품은 책상 위에 올라가고 서로 구별할 수 있는 입체다', () => {
  const names = new Set()
  for (const item of types) {
    const obj = souvenir(item)
    const box = new Box3().setFromObject(obj)
    const size = box.getSize(new Vector3())
    assert.ok(Math.abs(box.min.y) <= .005)
    assert.ok(size.x < .32 && size.y < .31 && size.z < .33)
    assert.ok(size.x > .15 && size.y > .17 && size.z > .07)
    names.add(obj.name)
    release(obj)
  }
  assert.equal(names.size, types.length)
})

const schoolAsset = id => schoolAssets.find(a => a.id === 'school-' + id).create()
const close3 = (point, expected, note) => close(point.distanceTo(new Vector3(...expected)), 0, note)

test('카탈로그의 실제 형상, 재질, 축, 크기, 소켓과 개별 해제 상태가 모델마다 일치한다', () => {
  assert.ok(schoolAssets.length >= 40)
  assert.equal(schoolAssets.length, new Set(schoolAssets.map(a => a.id)).size)
  for (const asset of schoolAssets) {
    const model = asset.create()
    const fresh = asset.create()
    const data = model.userData.school
    assert.equal(data.id, asset.id)
    assert.equal(data.name, asset.name)
    assert.match(data.source, /src\/school\/[a-z]+\.ts$/)
    assert.deepEqual([data.units, data.up, data.forward], ['m', '+Y', '+Z'])
    for (const field of ['pivot', 'license', 'collision', 'lod', 'usage', 'validation', 'notes']) assert.ok(data[field])
    const bbox = new Box3().setFromObject(model, true)
    close3(bbox.getSize(new Vector3()), data.size, asset.id + ' 크기')
    assert.ok(data.size.every(n => Number.isFinite(n) && n > 0))
    assert.ok(Math.abs(bbox.min.y) < .005, asset.id + ' 바닥')
    const names = new Set()
    for (const s of data.sockets) {
      assert.ok(!names.has(s.name))
      names.add(s.name)
      const anchor = model.getObjectByName(s.name)
      close3(anchor.getWorldPosition(new Vector3()), s.xyz, asset.id + ' ' + s.name)
      assert.ok(bbox.clone().expandByScalar(.005).containsPoint(anchor.getWorldPosition(new Vector3())) ||
        s.name === 'chair' || s.name === 'display')
    }
    let triangles = 0
    const sources = new Set()
    model.traverse(mesh => {
      if (!mesh.isMesh) return
      const g = mesh.geometry
      sources.add(g)
      sources.add(mesh.material)
      const count = g.getAttribute('position').count
      assert.ok(count > 0)
      for (const attribute of Object.values(g.attributes)) {
        assert.equal(attribute.count, count)
        assert.ok(attribute.array.every(Number.isFinite), asset.id + ' 유한 좌표')
      }
      if (g.index) assert.ok(g.index.array.every(i => i >= 0 && i < count))
      const total = g.index?.count ?? count
      assert.equal(total % 3, 0)
      triangles += total / 3
    })
    assert.ok(triangles > 0 && triangles < 15000, asset.id + ' 삼각형 ' + triangles)
    release(model)
    fresh.traverse(mesh => {
      if (mesh.isMesh) assert.ok(!sources.has(mesh.geometry) && !sources.has(mesh.material))
    })
    assert.ok(!new Box3().setFromObject(fresh).isEmpty())
    release(fresh)
  }
})

test('세 책상과 의자의 기준점이 같고 모든 기념품과 문구가 상판 경계 안에 들어온다', () => {
  for (const family of ['maple', 'lagoon', 'walnut']) {
    const desk = schoolAsset('desk-' + family)
    const chair = schoolAsset('chair-' + family)
    const top = new Box3().setFromObject(desk, true)
    close3(top.getSize(new Vector3()), [DESK.w, DESK.top, DESK.d])
    close3(desk.getObjectByName('chair').position, [0, 0, -CHAIR.pushed])
    close3(chair.getObjectByName('seat').position, [0, CHAIR.height, 0])
    close3(chair.getObjectByName('bag').position, [0, CHAIR.back, -.267])
    const back = new Box3().setFromObject(chair, true)
    assert.ok(Math.abs(back.max.y - CHAIR.back) < .001)
    for (const obj of ['mat', 'case', 'nameplate', 'notebook', ...types.map(kind => 'gift-' + kind)]) {
      const gift = schoolAsset(obj)
      const socket = desk.getObjectByName(obj.startsWith('gift-') ? 'display' : obj)
      socket.add(gift)
      const bounds = new Box3().setFromObject(gift, true)
      assert.ok(Math.abs(bounds.min.y - socket.position.y) < .003)
      assert.ok(bounds.min.x > top.min.x && bounds.max.x < top.max.x, obj + ' 좌우')
      assert.ok(bounds.min.z > top.min.z && bounds.max.z < top.max.z, obj + ' 앞뒤')
      release(gift)
    }
    release(desk)
    release(chair)
  }
})

test('한 학생이 종류별로 한 점씩 공유한다. 다른 학생의 같은 종류는 유지한다', () => {
  const photos = [
    { owner: 's01', item: 'explore', photo: '지난 풍경' },
    ...types.slice(1).map(item => ({ owner: 's01', item, photo: '새 풍경' })),
    { owner: 's01', item: 'life' }, { owner: 's02', item: 'life' },
  ]
  const shared = selectedWorks(photos)
  assert.equal(shared.length, 5)
  assert.equal(shared.filter(work => work.item === 'life').length, 2)
  assert.deepEqual(shared[0], { item: 'explore', photo: '새 풍경' })
  assert.doesNotMatch(JSON.stringify(shared), /owner|지난 풍경/)
  assert.equal(selectedWorks(photos, 4).length, 4)
  assert.equal(selectedWorks(photos.map(({item}) => ({item}))).length, photos.length)
  const data = fixture('pairs')
  data.shares = photos
  const scene = createSchool('class', data)
  const shelf = () => scene.root.getObjectByName('우리 반 공동 전시')
  const displays = () => shelf().children.filter(holder => holder.name.startsWith('display-'))
  assert.equal(displays().length, 5)
  data.shares.at(-1).owner = 's01'
  assert.ok(scene.update(data))
  assert.equal(displays().length, 4)
  assert.equal(shelf().getObjectByName('단풍나무 받침과 자리 번호'), undefined)
  data.shares = Array.from({ length: 8 }, () => ({ item: 'life' }))
  scene.update(data)
  assert.equal(displays().length, 8)
  assert.equal(new Set(displays().map(d => d.position.y)).size, 2)
  const colors = new Set()
  for (const holder of displays()) {
    const mesh = holder.getObjectByName('곤충 장식 · 조형')
    assert.ok(mesh.isMesh)
    colors.add(mesh.geometry.getAttribute('color').array.join(','))
  }
  assert.equal(colors.size, 8)
  scene.dispose()
})

test('전시 가구는 한 칸에 작품 한 점씩 실제 모델을 독립적으로 바꿔 끼운다', () => {
  for (const n of [4, 8]) {
    const stand = schoolAsset('exhibit-' + n)
    const anchors = showSlots(n).map(slot => stand.getObjectByName(slot.name))
    const boxes = []
    for (const holder of anchors) {
      assert.equal(holder.children.length, 1)
      const box = new Box3().setFromObject(holder, true)
      assert.ok(Math.abs(box.min.y - holder.position.y) < .003)
      for (const other of boxes) assert.equal(box.intersectsBox(other), false)
      boxes.push(box)
    }
    release(anchors[0].children[0])
    anchors[0].add(souvenir('battle'))
    assert.equal(anchors[0].children[0].name, '방해꾼 모형')
    assert.equal(anchors[1].children[0].name, '동네 엽서')
    release(stand)
  }
})
