import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { registerHooks, stripTypeScriptTypes } from 'node:module'
import { BufferAttribute, BufferGeometry, DoubleSide, Group, Vector3 } from 'three'

// 브라우저와 같은 차량 장식을 켠다. Paint의 생성자 매개변수 속성만 Node의 변환 모드가 필요하다.
const hooks = registerHooks({
  load(url, context, next) {
    if (!url.endsWith('/town/paint.ts')) return next(url, context)
    const source = stripTypeScriptTypes(readFileSync(new URL(url), 'utf8'), {mode:'transform'})
    return {format:'module', source, shortCircuit:true}
  },
})
globalThis.location = {search:'?room=stars'}
const {gardenModel} = await import('../src/town/environmentArt.ts')
const {detailPilot} = await import('../src/town/map.ts')
const {Paint} = await import('../src/town/paint.ts')
const {drawVehicle} = await import('../src/town/pilotParking.ts')
const {pigeon} = await import('../src/town/cityBirds.ts')
const {classGarden} = await import('../src/town/classGarden.ts')
const {softenStone} = await import('../src/town/rockGarden.ts')
hooks.deregister()
delete globalThis.location
const {createAvatar, defaultLook} = await import('../src/avatar/index.ts')
const {cards} = await import('../src/avatar/options.ts')
const {deskOptions} = await import('../src/field/shared/deskStyle.ts')
const {createSchool} = await import('../src/school/model.ts')

// 3371f27에서 기본 24명을 순서대로 생성해 기록. 현재 숨긴 도구도 포함한 전체 인덱스 수를 센다.
const original = [
  19028,17680,17240,16724,18400,16108,15688,17092,19120,14800,16196,16436,
  18328,16756,16020,15552,20012,16108,15688,17092,18828,15092,16196,16436,
]
const studio = [
  49748,46554,47476,43596,47804,45078,42860,44132,50046,40594,43738,44304,
  48506,43834,44716,42180,51752,45078,42860,44132,49722,40918,43738,44304,
]
const perMesh = m => (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3
function total(root) {
  let n = 0
  root.traverse(m => { if (m.isMesh) n += perMesh(m) * (m.isInstancedMesh ? m.count : 1) })
  return n
}
function within(label, n, limit) {
  assert.ok(n > 0 && n <= limit, `${label} 삼각형 ${n}개 (상한 ${limit})`)
}
function triangles(look, options) {
  const avatar = createAvatar(look, options)
  try { return total(avatar.root) }
  finally { avatar.dispose() }
}

test('학생 24명의 시작·꾸미기 모델 유지와 플레이 평균 예산', () => {
  const counts = options => original.map((_, i) => triangles(defaultLook(i), options))
  assert.deepEqual(counts({}), original)
  assert.deepEqual(counts({studio:true}), studio)
  const lite = counts({lite:true})
  within('평균', lite.reduce((a,b) => a + b) / lite.length, 3200)
  within('기본 외형 최대', Math.max(...lite), 4300)
})

test('플레이 학생은 가장 복잡한 조합에서도 도구 포함 4,300개 이내', () => {
  // 서로 단면을 공유하는 하의·신발과 머리·상의는 각각 교차해 검사한다.
  const groups = [['face'], ['eyes'], ['brows'], ['mouth'], ['nose'], ['bag'], ['weapon'], ['bottom','shoes'], ['hair','top']]
  for (const type of cards.type.keys()) {
    let look = {...defaultLook(), type}
    for (const keys of groups) {
      let choices = [look], max = 0
      for (const key of keys) choices = choices.flatMap(c => cards[key].map((_, n) => ({...c, [key]:n})))
      for (const choice of choices) {
        const n = triangles(choice, {lite:true})
        within(JSON.stringify(choice), n, 4300)
        if (n > max) { max = n; look = choice }
      }
    }
  }
})

test('플레이 학생의 동작별 손끝·잠자리채 위치가 기본 모델과 일치한다', () => {
  const look = defaultLook(), a = createAvatar(look), b = createAvatar(look, {lite:true})
  try {
    const poses = [
      ...['idle','walk','run','sit','attack','skill','pierce','dodge','gather','dig','pick'].map(action => ({action})),
      ...['weapon','net','lens','finder'].map(tool => ({tool})),
      ...['wave','thanks','cheer'].map(greeting => ({greeting})),
      {expression:'joy'}, {fishing:{cast:.2,flick:.3,pull:.6,reel:1,power:.4,dip:.1}},
    ]
    for (const pose of poses) for (const phase of [.1,.45,.85]) {
      const p = {action:'idle', phase, time:2, move:1, combo:0, ...pose}
      a.pose(p); b.pose(p)
      for (const name of ['tip','net']) {
        const pos = avatar => avatar[name].getWorldPosition(new Vector3())
        assert.ok(pos(a).distanceTo(pos(b)) < 1e-6, JSON.stringify(p))
      }
    }
  } finally { a.dispose(); b.dispose() }
})

function classroom() {
  return {layout:'pairs', me:'s01', board:'', shares:[], seats:Array.from({length:24}, (_, i) => ({
    id:'s' + String(i + 1).padStart(2,'0'), name:'학생', online:true, display:'books',
  }))}
}

test('밑면을 덜어낸 가구도 그림자 안쪽을 채운다', () => {
  for (const zone of ['class','hall','lab','gym']) {
    const room = createSchool(zone, classroom())
    try {
      const expected = {
        class:['개인 책상'], hall:['개인 책상','개인 의자'],
        lab:['학생용 컴퓨터 24대','컴퓨터실 회전의자 24개'], gym:['계단식 관람석 · 체육 교구'],
      }
      const check = () => {
        for (const name of expected[zone]) {
          const mesh = room.root.getObjectByName(name)
          assert.ok(mesh.castShadow, zone + ' ' + name)
          assert.equal(mesh.material.shadowSide, DoubleSide, zone + ' ' + name)
        }
      }
      check()
      if (zone === 'class') {
        room.root.userData.setDeskDetail(true)
        assert.equal(room.root.getObjectByName('개인 책상').material.shadowSide, null)
        room.root.userData.setDeskDetail(false)
        check()
      }
    } finally { room.dispose() }
  }
})

test('교실 24석·모든 책상 꾸미기와 소유물 예산, 확대 전후 자리와 인스턴스 유지', () => {
  const data = classroom(), room = createSchool('class', data)
  const by = name => room.root.getObjectByName(name)
  try {
    const furniture = ['개인 책상','개인 의자','펼친 공책'].map(by)
    const matrices = furniture.map(m => m.instanceMatrix.array.slice())
    const check = () => furniture.forEach((m, i) => {
      assert.equal(m.count, 24)
      assert.equal(by(m.name), m)
      assert.deepEqual(m.instanceMatrix.array, matrices[i])
      within(m.name, perMesh(m), [170,180,40][i])
    })
    check()
    within('다른 23석 매트와 필통', total(by('개인 매트와 필통')), 23 * 170)
    for (const mat in deskOptions.mat) for (const plant in deskOptions.plant) for (const charm in deskOptions.charm) {
      room.previewDesk({mat, plant, charm})
      within([mat,plant,charm].join('/'), total(by('내 책상 꾸미기')), 170)
    }
    room.previewDesk()
    const displays = ['plant','books','explore','battle','life','fish','star','quest'].map(id => [id])
    displays.push(['life','stag'], ['life','hopper'], ['life','butterfly'], ['fish','koi'])
    for (let i = 1; i <= 5; i++) displays.push(['battle','arena' + i])
    for (const [display, detail] of displays) {
      room.update({...data, seats:data.seats.map(s => ({...s, display, detail}))})
      within('소유물 ' + (detail ?? display), total(by('학급 개인 소유물')), 3000)
    }
    room.root.userData.setDeskDetail(true)
    assert.deepEqual(furniture.map(perMesh), [364,384,188])
    assert.deepEqual(furniture.map(m => m.instanceMatrix.array), matrices)
    assert.equal(total(by('내 책상 꾸미기')), 528)
    assert.equal(total(by('개인 매트와 필통')), 23 * 528)
    room.root.userData.setDeskDetail(false)
    check()
  } finally { room.dispose() }
})

for (const [zone, limit] of [['class',7000], ['hall',12000], ['lab',9000]]) {
  test(zone + ' 창밖 관목과 화단, 복도 원경·컴퓨터실 가구 예산', () => {
    const room = createSchool(zone, classroom())
    const count = name => total(room.root.getObjectByName(name))
    try {
      within(zone, count('창밖 화단 · 겹잎 관목') + count('현관과 창가의 학교 화단'), limit)
      if (zone === 'hall') within('문 너머 교실', count('문 너머 우리 반') + count('문 너머 책상'), 12000)
      if (zone === 'lab') {
        within('컴퓨터 한 대', (count('학생용 컴퓨터 24대') + count('학생용 모니터 화면')) / 24, 420)
        within('회전의자 한 개', count('컴퓨터실 회전의자 24개') / 24, 220)
      }
    } finally { room.dispose() }
  })
}

function measure(geometry) {
  try { return perMesh({geometry}) }
  finally { geometry.dispose() }
}

test('산책로의 장미·그늘·소나무·조경석·거치대·화분·가판대와 차량', () => {
  const limits = {arch:4000, shade:1900, pine:1500, stone:800, bike:800, pots:700,
    bed:800, market:800, rose:700, car:1300, van:1300, truck:1300}
  for (const [kind, limit] of Object.entries(limits)) within(kind, measure(gardenModel(kind)), limit)
})

test('교통과 주차장이 공유하는 여섯 차종의 플레이용 모델', () => {
  assert.equal(detailPilot, true)
  for (const type of ['compact','sedan','suv','van','truck','shuttle']) {
    const paint = new Paint()
    drawVehicle(paint, 0, 0, [type, 0xfff3df, 0])
    const geometry = paint.build()
    geometry.computeBoundingBox()
    const {min,max} = geometry.boundingBox
    assert.ok(Math.abs(min.y) < 1e-6 && max.y > 1.4, type)
    within(type, measure(geometry), type === 'shuttle' ? 1400 : 1300)
  }
})

test('학급 정원은 개화·물주기·저녁 조명까지 합산하고 방문 곤충은 제외한다', () => {
  for (const season of ['spring','summer','autumn','winter']) {
    const garden = classGarden(new Group(), season)
    try {
      garden.update(1, 2400, 'evening', 3, true, true, true)
      let count = 0
      garden.root.traverseVisible(m => { if (m.isMesh) count += perMesh(m) })
      within(season, count, 2000)
    } finally { garden.dispose() }
  }
})

test('비둘기 몸과 머리 합계', () => {
  const [body,head,feet] = pigeon()
  feet.dispose()
  within('비둘기', measure(body) + measure(head), 420)
})

test('한빛마을 GLB 바위의 법선을 이은 뒤 실제 면 수', () => {
  for (const name of ['slate','granite','split','river']) {
    const file = readFileSync(new URL('../public/nature/gs2-' + name + '.glb', import.meta.url))
    const end = 20 + file.readUInt32LE(12)
    const glb = JSON.parse(file.toString('utf8', 20, end))
    const [primitive] = glb.meshes[0].primitives
    assert.equal(primitive.indices, undefined)
    const geometry = new BufferGeometry()
    // 원본의 비인덱스 삼각형에서 위치와 법선만 읽는다. 텍스처 디코더가 필요 없다.
    for (const key of ['POSITION','NORMAL']) {
      const a = glb.accessors[primitive.attributes[key]], view = glb.bufferViews[a.bufferView]
      assert.equal(a.componentType, 5126)
      assert.equal(view.byteStride ?? 12, 12)
      const offset = file.byteOffset + end + 8 + (view.byteOffset ?? 0) + (a.byteOffset ?? 0)
      geometry.setAttribute(key.toLowerCase(), new BufferAttribute(new Float32Array(file.buffer, offset, a.count * 3), 3))
    }
    softenStone(geometry)
    within(name, measure(geometry), name === 'slate' ? 700 : 600)
  }
})
