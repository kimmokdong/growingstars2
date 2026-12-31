import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4,
  Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RingGeometry, Vector3,
  type Texture,
} from 'three'
import { art, group, Parts, release, text } from './craft.ts'
import { CHAIR, DESK, WING_OFFSET, displayPoint, local, seatsFor, type Layout, type SchoolData, type Seat, type Visitor } from './layout.ts'
import { souvenir } from './objects.ts'
import { glow, seed } from './surfaces.ts'
import { keepInView } from './visibility.ts'
import { deskTheme } from './deskLooks.ts'
import { deskOptions, initialDeskStyle, sameDeskStyle, type DeskStyle } from '../field/shared/deskStyle.ts'

const ink = 0x4b6966, silver = 0x9aa6a2, foot = 0x514c49

export type SchoolFinish = 'maple' | 'lagoon' | 'walnut'

export function grain() {
  return art(384, 240, ctx => {
    const rng = seed(29)
    ctx.fillStyle = '#fffdfa'
    ctx.fillRect(0, 0, 384, 240)
    for (let i = 0; i < 310; i++) {
      const x = -.94 * 384 + rng() * 590, y = rng() * 241
      const a = rng() * 2.1, length = rng() * 191 + 175
      ctx.strokeStyle = i % 3 ? '#b195831c' : '#d89f7f24'
      ctx.lineWidth = i % 7 ? .81 : 1.97
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.bezierCurveTo(x + 20, y + a, x + .646 * length, y - a, x + length, y + .99)
      ctx.stroke()
    }
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 219, 20, 21)
    ctx.strokeStyle = '#fffefa'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.roundRect(.8, .8, 382.4, 238.4, 11)
    ctx.stroke()
  })
}

export function desk(finish: SchoolFinish = 'maple', lite = false, distant = false) {
  const b = new Parts(lite?'play':'full')
  const mint = finish === 'lagoon', dark = finish === 'walnut'
  const shade = mint ? 0x2b8b80 : dark ? 0x684335 : 0xbc7952
  const frame = mint ? 0x3a8276 : dark ? 0x535b64 : ink
  b.slab(mint ? 0xffebc0 : dark ? 0xbb774e : 0xf7ca8d, shade,
    [0, DESK.top - .028, 0], [DESK.w, .056, DESK.d], mint ? .069 : .031)
  b.slab(mint ? 0xbbeadd : dark ? 0x915234 : 0xba7a53, frame, [0, .668, 0], [.81, .023, .506], mint ? .061 : .031)
  b.box(dark ? 0x956449 : 0x85918d, [0, .542, .015], [.661, .024, .392])
  if (mint) {
    for (let i = 0; i < 3; i++) b.rod(frame, [-.337, .579 + .041 * i, .201], [.337, .579 + .041 * i, .201], .008)
    for (let i = 0; i < 7; i++) b.rod(frame, [-.307 + .102 * i, .541, .199], [-.307 + .102 * i, .668, .199], .007)
  } else {
    b.box(frame, [0, .607, .2], [.657, .137, .021])
    if(lite)b.face(0x668e87,[-.3055,.5485,.2175],[.3055,.5485,.2175],[.3055,.6515,.2175],[-.3055,.6515,.2175])
    else b.box(dark ? 0x8f5437 : 0x668e87, [0, .6, .213], [.611, .103, .009])
    if (dark) for (const side of [-1, 1]) b.post(0xeeb060, [side * .227, .609, .222], .017, .013, 8, [Math.PI / 2, 0, 0])
  }
  for (const side of [-1, 1]) {
    const x = .338 * side
    b.box(mint ? 0xd0f4e5 : dark ? frame : silver, [x, .596, 0], [.025, .123, .41])
    for (const end of [-1, 1]) {
      if (mint) b.rod(0x77c5ab, [x, .53, .166 * end], [x, .356, .032], .021)
      else if (dark) b.box(frame, [x, .298, end * .177], [.044, .542, .045])
      else b.rod(silver, [x, .61, .167 * end], [x, distant?0:.024, .191 * end], .023)
      if(distant)continue
      if(lite)b.rod(foot,[x,0,.191*end],[x,.054,.191*end],.029)
      else b.post(foot, [x, .027, .191 * end], .029, .054, 6)
    }
    if (mint) {
      b.rod(frame, [x, .445, .029], [x, .045, .007], .036, 8)
      b.post(0x9fd9c8, [x, .334, .026], .041, .052)
    }
    if (dark) {
      for (const dir of [-1, 1]) b.rod(frame, [x, .096, .177 * dir], [x, .464, -.177 * dir], .013)
      b.post(0xeeb060, [x, .28, 0], .031, .045, 8, [0, 0, Math.PI / 2])
    }
    b.box(frame, [x, mint ? .042 : .065, 0], [mint ? .063 : .043, .038, .38])
    if(!distant)b.box(frame, [x, .53, 0], [.041, .039, .429])
  }
  const geometry = b.geometry()
  const { position, normal } = geometry.attributes
  const uv = new Float32Array(position.count * 2)
  for (let i = 0; i < position.count; i++) {
    const lid = position.getY(i) > DESK.top - .0001 && normal.getY(i) > .89
    uv[2 * i] = lid ? position.getX(i) / DESK.w + .5 : .021
    uv[2 * i + 1] = lid ? .5 - position.getZ(i) / DESK.d : .021
  }
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  return geometry
}

export function chair(finish: SchoolFinish = 'maple', lite = false, distant = false) {
  const b = new Parts(lite?'play':'full')
  const mint = finish === 'lagoon', dark = finish === 'walnut'
  const seat = mint ? 0x98d9bf : dark ? 0xb87548 : 0xe7b077
  const edge = mint ? 0x519887 : dark ? 0x76432e : 0x9e644c
  const frame = dark ? 0x535b64 : mint ? 0x428479 : ink
  b.slab(seat, edge, [0, CHAIR.height - .023, .008], [.425, .046, .4], mint ? .078 : .043, undefined, !distant)
  b.slab(seat, edge, [0, .374, .004], [.393, .047, .365])
  for (const side of [-1, 1]) {
    const x = .164 * side
    for (const end of [-1, 1]) {
      b.rod(frame, [x, .36, end * .139], [x * 1.12, distant?.0005:.018, end * .183], .018)
      if(distant)continue
      if(lite)b.rod(foot,[x*1.12,.0005,end*.183],[x*1.12,.0455,end*.183],.024)
      else b.post(foot, [x * 1.12, .023, end * .183], .024, .045, 5)
    }
    b.rod(frame, [x, .344, -.146], [x, .787, -.268], .021)
    if (mint) b.rod(frame, [x * 1.12, .027, -.184], [x * 1.12, .027, .184], .022, 8)
    else if(!distant)b.rod(dark ? frame : silver, [x, .138, -.161], [x, .138, .161], .014, 5)
  }
  if (mint) {
    b.slab(seat, edge, [0, .648, -.245], [.418, .115, .053], .018)
    for (const side of [-1, 1]) b.slab(seat, edge, [side * .138, .739, -.254], [.141, .103, .051], .023)
    b.slab(seat, edge, [0, .789, -.266], [.414, .065, .053], .014)
  } else if (dark) {
    for (let k = 0; k < 3; k++) {
      const y = .631 + k * .079, z = -.243 - .013 * k
      b.box(seat, [0, y, z], [.414, .064, .044], [-.132, 0, 0])
      for (const dir of [-1, 1]) b.post(0xeeb060, [dir * .168, y, z + .025], .012, .01, 8, [Math.PI / 2, 0, 0])
    }
  } else {
    b.box(0xc28c56, [0, .725, -.256], [.414, .19, .041], [-.148, 0, 0])
    b.box(0xe8b577, [0, .727, -.235], [.403, .18, .013], [-.148, 0, 0])
  }
  b.slab(mint || dark ? seat : 0xf1c38a, mint || dark ? edge : 0xf1c38a, [0, .811, -.267], [.415, .027, .054], .012)
  return b.geometry()
}

export function notebook(lite = false, distant = false) {
  const b = new Parts(lite?'play':'full')
  b.box(0xfaf7ea, [.042, .744, -.08], [.271, .015, .186])
  if(lite){
    b.top(0xa1beb3,[.042,.7535,-.08],.006,.184)
    if(distant){
      b.rod(0xe5942e,[.08,.76,-.148],[.165,.76,-.009],.008)
      return b.geometry()
    }
    b.top(0xf39366,[-.019,.753,-.018],.085,.009)
    b.top(0x7abac1,[.137,.7535,.014],.029,.042)
    for(let i=0;i<4;i++)b.top(0x9cbbc4,[-.021,.75275,-.143+i*.031],.086,.004)
    b.rod(0xe5942e,[.087,.76,-.137],[.156,.76,-.025],.008)
    b.face(0xf4c885,[.152,.76,-.022],[.165,.76,-.009],[.16,.76,-.028])
    b.rod(0xe99a9c,[.08,.76,-.148],[.088,.76,-.136],.008)
    return b.geometry()
  }
  b.box(0xa1beb3, [.042, .752, -.08], [.006, .003, .184])
  b.box(0xf39366, [-.019, .752, -.018], [.085, .002, .009])
  b.box(0x7abac1, [.137, .751, .014], [.029, .005, .042])
  for (let i = 0; i < 4; i++) {
    b.box(0x9cbbc4, [-.021, .752, -.143 + i * .031], [.086, .0015, .004])
  }
  b.rod(0xe5942e, [.087, .76, -.137], [.156, .76, -.025], .008, 6)
  b.rod(0xf4c885, [.156, .76, -.025], [.162, .76, -.015], .005, 6)
  b.rod(0x493f36, [.162, .76, -.015], [.165, .76, -.009], .0028, 5)
  b.rod(0xe99a9c, [.08, .76, -.148], [.088, .76, -.136], .008, 6)
  return b.geometry()
}

function furniture(parent: Group, name: string, geometry: BufferGeometry, focus: Vector3 | null, count: number, casts = true, map: Texture | null = null) {
  const material = new MeshLambertMaterial({ vertexColors: true, map })
  if (casts) material.shadowSide = DoubleSide
  const out = new InstancedMesh(geometry, material, count)
  if (focus) keepInView(out, focus)
  out.name = name
  out.castShadow = casts
  out.receiveShadow = true
  out.frustumCulled = !focus
  parent.add(out)
  return out
}

// 복도에서는 교실과 같은 가구와 배치를 사용하되 이름표와 개인 전시는 만들지 않는다.
export function distantDesks(root: Group, layout: Layout, count: number) {
  const row = group(root, '문 너머 책상', [-WING_OFFSET, -.011, 0])
  const desks = furniture(row, '개인 책상', desk('maple',true,true), null, count, true, grain())
  const chairs = furniture(row, '개인 의자', chair('maple',true,true), null, count, true)
  const books = furniture(row, '펼친 공책', notebook(true,true), null, count, false)
  const mat = new Matrix4(), kit = new Parts('door')
  for (const [i, seat] of seatsFor(layout, count).entries()) {
    const c = local(seat, 0, -CHAIR.pulled)
    mat.makeRotationY(seat.yaw)
    desks.setMatrixAt(i, mat.setPosition(seat.x, 0, seat.z))
    books.setMatrixAt(i, mat.setPosition(seat.x, .004, seat.z))
    chairs.setMatrixAt(i, mat.setPosition(c.x, 0, c.z))
    pencilCase(kit, seat, [0xf68c68, 0x418485, 0xe1a44e, 0x859bcc, 0xa1c45b][i % 5])
  }
  kit.mesh(row, '필통', false)
  return row
}

export function labels(parent: Group, seats: Seat[], data: SchoolData, p: Parts) {
  const tv = data.me === ''
  const rows = Math.ceil(seats.length / 4)
  const atlas = art(1024, rows * 88, ctx => {
    data.seats.forEach(({ id, name, online }, i) => {
      const left = i % 4 * 256, top = Math.floor(i / 4) * 88
      const me = id === data.me
      ctx.fillStyle = me ? '#ffcc4b' : tv && online ? '#156753' : '#fff9ec'
      ctx.fillRect(left, top, 256, 88)
      if (tv) {
        const idNumber = /^\d{4}$/.test(name) ? name : id.match(/\d+$/)?.[0] ?? String(i + 1)
        ctx.save()
        ctx.translate(left + 128, top + 47)
        ctx.scale(idNumber.length === 4 ? 1 : 1.85, 1)
        text(ctx, idNumber, 0, 0, 78, online ? '#fffbe8' : '#224d48', 122)
        ctx.restore()
        return
      }
      ctx.fillStyle = me ? '#d57b18' : online ? '#168a6e' : '#cbae91'
      ctx.fillRect(left + 6, top + 5, 16, 78)
      text(ctx, name || String(i + 1) + '번', left + 138, top + 45, 49, '#173d37', 201)
    })
  })
  const positions: number[] = [], uvs: number[] = [], indices: number[] = []
  seats.forEach((seat, i) => {
    // 모둠 앞줄은 마주 보는 두 번호판이 정면에서 겹치지 않도록 자기 쪽으로 물린다.
    const near = data.layout === 'groups' && seat.yaw === 0
    const here = local(seat, tv ? .128 : .104, tv ? near ? -.109 : .064 : .166)
    const yaw = tv ? .39 : Math.abs(Math.sin(seat.yaw)) > .5 ? Math.PI / 2 : 0
    if (!tv) {
      const at = { ...here, yaw }
      const back = local(at, 0, -.064)
      const face = local(at, 0, -.0035)
      if (yaw === 0) p.box(0xe3ba87, [face.x, .78, face.z], [.365, .125, .004], [-.847, 0, 0])
      else p.box(0xe3ba87, [face.x, .78, face.z], [.004, .125, .365], [0, 0, .847])
      if (yaw === 0) p.box(0xd6a574, [back.x, .778, back.z], [.359, .088, .009], [.37, 0, 0])
      else p.box(0xd6a574, [back.x, .778, back.z], [.009, .088, .359], [0, 0, -.37])
      const left = local(at, -.18, .043), right = local(at, .18, .043)
      p.rod(0xce8c57, [left.x, .74, left.z], [right.x, .74, right.z], .006, 5)
    }
    for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
      const { x, z } = local({ ...here, yaw }, (u - .5) * (tv ? .475 : .368), (.5 - v) * (tv ? .145 : .094))
      positions.push(x, (tv ? .773 : .741) + v * (tv ? .278 : .083), z)
      uvs.push((i % 4 + .013 + .974 * u) / 4, 1 - (Math.floor(i / 4) + .969 - .938 * v) / rows)
    }
    const off = i * 4
    indices.push(off, off + 1, off + 2, off, off + 2, off + 3)
  })
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
  g.setIndex(indices)
  const plates = new Mesh(g, new MeshBasicMaterial({ map: atlas }))
  plates.name = seats.length + '개 개인 이름표'
  if (tv) {
    // 공용 TV의 좌석 번호는 바로 앞줄 학생의 머리 뒤로 가려지지 않아야 한다.
    plates.material.depthWrite = plates.material.depthTest = false
    plates.renderOrder = 37
  }
  parent.add(plates)
}

export function deskMat(kit: Parts, x: number, z: number, tint: number) {
  if(kit.detail!=='full'){
    kit.disc(0xb67c49,[x,.743,z],.142,10)
    kit.disc(tint,[x,.746,z],.135,10)
    return
  }
  kit.post(0xb67c49, [x, .739, z], .142, .008, 14)
  kit.post(tint, [x, .744, z], .135, .004, 14)
}

export function pencilCase(kit: Parts, seat: Seat, tint: number) {
  const pencil = local(seat, .281, -.048)
  kit.slab(tint, 0x526375, [pencil.x, .759, pencil.z],
    Math.abs(Math.sin(seat.yaw)) > .5 ? [.237, .048, .099] : [.099, .048, .237], .021)
  if(kit.detail==='door')return
  const start = local(seat, .281, -.152), end = local(seat, .281, .052)
  if(kit.detail==='play'){
    const cross=Math.abs(Math.sin(seat.yaw))>.5
    kit.top(0xffe4bb,[pencil.x,.787,pencil.z],cross?.204:.008,cross?.008:.204)
    kit.top(0xffb946,[(start.x+pencil.x)/2,.791,(start.z+pencil.z)/2],cross?.104:.012,cross?.012:.104)
    kit.disc(0xfff1ac,[start.x,.791,start.z],.014,5)
    return
  }
  kit.rod(0xffe4bb, [start.x, .783, start.z], [end.x, .783, end.z], .004, 4)
  kit.rod(0xffb946, [start.x, .785, start.z], [pencil.x, .785, pencil.z], .006, 4)
  kit.post(0xfff1ac, [start.x, .787, start.z], .014, .007, 6)
}

function personal(parent: Group, seats: Seat[], data: SchoolData, detail: boolean, redraw?: () => void) {
  const kit = new Parts(detail?'full':'play')
  seats.forEach((seat, i) => {
    const person = data.seats[i]
    if (!person) return
    const pos = displayPoint(seat)
    if (person.display) {
      const obj = souvenir(person.display, person.photo, 0, person.detail, !detail)
      obj.name = person.id + ' · ' + obj.name
      obj.position.set(pos.x, .746, pos.z)
      obj.rotation.y = .63
      obj.userData.onPhotoReady = redraw
      parent.add(obj)
    }
    if (person.online) {
      const marker = local(seat, -.042, .166)
      if(detail)kit.orb(0x27b88b, [marker.x, .751, marker.z], [.023, .022, .023])
      else kit.bud(0x27b88b,[marker.x,.751,marker.z],[.023,.022,.023])
    }
  })
  labels(parent, seats, data, kit)
  kit.mesh(parent, '이름표와 출석 표시', false)
}

function stationery(p: Parts, seat: Seat, style: DeskStyle) {
  const colors = deskOptions.mat[style.mat]
  const point = displayPoint(seat)
  deskTheme(p, seat, style)
  deskMat(p, point.x, point.z, colors.edge)
  pencilCase(p, seat, colors.accent)
}

export function setupDesks(parent: Group, occupied: boolean[], focus: Vector3, redraw?: () => void) {
  const count = occupied.length
  const root = group(parent, '우리 반 ' + count + '석')
  let detail=false
  const desks = furniture(root, '개인 책상', desk('maple',true), focus, count, true, grain())
  const chairs = furniture(root, '개인 의자', chair('maple',true), focus, count, false)
  const books = furniture(root, '펼친 공책', notebook(true), focus, count, false)
  // 그림자를 생략하는 기기에서도 가구 다리가 바닥에 닿는 위치가 보이도록 한다.
  const film = art(192, 192, ctx => {
    glow(ctx, 96, 96, 96, 94, '#653c214f')
    for (const side of [-1, 1]) for (const end of [-1, 1]) {
      glow(ctx, 96 + side * 51, 96 + end * 42, 15, 18, '#47281472')
    }
  })
  const contact = new InstancedMesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ map: film, depthWrite: false, transparent: true }), count * 2)
  contact.name = '책상과 의자 발밑'
  contact.frustumCulled = false
  root.add(contact)
  const chairSize = new Matrix4().makeScale(.693, 1, .834), deskSize = new Matrix4().makeScale(1.27, 1, .875)
  let decor: Group | undefined
  let seats: Seat[] = [], data: SchoolData
  // 미리보기를 바꿔도 다른 자리와 이름표·사진 텍스처는 다시 만들지 않는다.
  let own: Mesh | undefined, classmates: Mesh | undefined, draft: DeskStyle | undefined
  function paintMine() {
    if (own) { release(own); own = undefined }
    const i = data.seats.findIndex(s => s.id === data.me)
    if (i < 0) return
    const parts = new Parts(detail?'full':'play')
    stationery(parts, seats[i], draft ?? data.seats[i].decor ?? initialDeskStyle(data.me))
    own = parts.mesh(root, '내 책상 꾸미기', false)
    keepInView(own, focus)
  }
  function preview(style?: DeskStyle) {
    if (sameDeskStyle(style, draft)) return
    draft = style
    paintMine()
  }
  function styles(plan: Seat[], next: SchoolData) {
    data = next
    seats = plan
    paintMine()
    if (classmates) release(classmates)
    const parts = new Parts(detail?'full':'play')
    seats.forEach((seat, i) => {
      const student = data.seats[i]
      if (!student || student.id === data.me) return
      stationery(parts, seat, student.decor ?? initialDeskStyle(student.id))
    })
    classmates = parts.mesh(root, '개인 매트와 필통', false)
    keepInView(classmates, focus)
  }
  const mat = new Matrix4(), temp = new Color()
  const marker = new Mesh(new RingGeometry(.335, .362, 48), new MeshBasicMaterial({
    color: 0x10c39a, transparent: true, opacity: .95, depthWrite: false,
  }))
  marker.rotation.x = -Math.PI / 2
  marker.name = '내 자리 안내'
  root.add(marker)
  let start = -1
  let seatingKey = ''
  const previous: boolean[] = []
  function seatChairs(hero?: Visitor) {
    let changed = false
    for (let i = 0; i < seats.length; i++) {
      const s = data.seats[i]
      const sitting = !!s?.seated || !!(hero?.seated && (hero.seatedIndex === i || hero.seatedIndex == null && s?.id === data.me))
      occupied[i] = sitting
      if (previous[i] === sitting) continue
      const p = seats[i]
      const c = sitting ? p.chair : local(p, 0, -CHAIR.pulled)
      chairs.setMatrixAt(i, mat.makeRotationY(p.yaw).setPosition(c.x, 0, c.z))
      contact.setMatrixAt(count + i, mat.multiply(chairSize).setPosition(c.x, .003, c.z))
      previous[i] = sitting
      changed = true
    }
    if (changed) chairs.instanceMatrix.needsUpdate = contact.instanceMatrix.needsUpdate = true
  }
  function update(plan: Seat[], next: SchoolData, seatsOnly = false) {
    data = next
    seats = plan
    // 착석과 이탈만 바뀌었다면 사진과 이름표를 포함한 전체 책상을 다시 그릴 이유가 없다.
    if (seatsOnly) { seatChairs(); return }
    const mine = data.seats.findIndex(s => s.id === data.me)
    const key = data.layout + '/' + mine
    if (key !== seatingKey) {
      start = -1
      seatingKey = key
    }
    if (mine >= 0) {
      const s = plan[mine].stand
      marker.position.set(s.x, .015, s.z)
    }
    marker.visible = mine >= 0
    refreshPersonal()
    for (let i = 0; i < seats.length; i++) {
      const p = seats[i]
      mat.makeRotationY(p.yaw).setPosition(p.x, 0, p.z)
      desks.setMatrixAt(i, mat)
      desks.setColorAt(i, temp.setHex(i === mine ? 0xfff6ce : 0xffffff))
      books.setMatrixAt(i, mat.setPosition(p.x, .004, p.z))
      contact.setMatrixAt(i, mat.multiply(deskSize).setPosition(p.x, .003, p.z))
    }
    desks.instanceMatrix.needsUpdate = books.instanceMatrix.needsUpdate = true
    if (desks.instanceColor) desks.instanceColor.needsUpdate = true
    previous.length = 0
    seatChairs()
  }
  function refreshPersonal(){
    if (decor) release(decor)
    decor = group(root, '학급 개인 소유물')
    personal(decor, seats, data, detail, redraw)
    keepInView(decor, focus)
  }
  // 모든 자리의 행렬, 착석 상태와 가림 처리를 유지하고 형상만 교체한다.
  parent.userData.setDeskDetail=(close:boolean)=>{
    if(detail===close)return
    detail=close
    const swap=(mesh:typeof desks, geometry:BufferGeometry)=>{
      mesh.geometry.dispose()
      mesh.geometry=geometry
      mesh.material.shadowSide=mesh.castShadow&&!detail?DoubleSide:null
      mesh.boundingBox=mesh.boundingSphere=null
    }
    swap(desks,desk('maple',!detail))
    swap(chairs,chair('maple',!detail))
    swap(books,notebook(!detail))
    styles(seats,data)
    refreshPersonal()
  }
  function tick(t: number, hero: Visitor) {
    seatChairs(hero)
    if (start < 0 || t < start) start = t
    const age = t - start
    if (marker.visible) {
      marker.material.opacity = Math.max(0, Math.min(1, 3.2 - age)) * (.71 + Math.cos(age * 5) * .21)
      marker.scale.setScalar(.965 + Math.sin(age * 5) * .085)
    }
  }
  return { update, tick, styles, preview }
}
