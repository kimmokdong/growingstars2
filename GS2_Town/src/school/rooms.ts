import { type Group, type Vector3 } from 'three'
import { art, group, panel, Parts, sign, text, type V } from './craft.ts'
import { campus } from './campus.ts'
import { BOARD, CUBBIES, DOORS, HALL, HALL_BENCH, HALL_SHOES, MIRROR, PODIUM, ROOM, SHELF, seatsFor, local, type Layout, type SchoolZone } from './layout.ts'
import { plant } from './objects.ts'
import { floor, timetable } from './surfaces.ts'
import { artwork, curtain, glass } from './works.ts'
import { keepInView } from './visibility.ts'

const cream = 0xffefce, pine = 0xc78b5c, wood = 0xeba864, oak = 0x975e44, aqua = 0x529a87
const white = 0xfff8e6, ink = 0x305459, navy = 0x233b46, gold = 0xffce52
const colors = [0x418485, 0xf68c68, 0xe1a44e, 0x80b9b5, 0x859bcc, 0xa1c45b, 0xffd677]
const right = Math.PI / 2
const down: V = [-right, 0, 0]

function front(root: Group, walls: Parts, p: Parts) {
  walls.box(cream, [0, 1.555, -5.774], [11.035, 3.11, .15], 'plaster')
  walls.box(0xa4c4ae, [0, .45, -5.664], [10.93, .9, .08], 'plaster')
  walls.box(0xb5835e, [0, .91, -5.612], [10.93, .07, .093], 'wood')
  walls.box(0x7a5a49, [0, .07, -5.602], [10.92, .14, .105], 'wood')
  walls.box(white, [0, 3.085, -5.68], [11, .12, .276], 'metal')
  chalkFrame(p)
  wallClock(p)
  timetableFrame(root, p)
  monitor(root, p)
  teachersDesk(root, p)
  plant(p, 4.72, 0, -5.33, 1.7, 0xbe6347)
  mirror(root, p)
}

export function chalkFrame(p: Parts) {
  const { x, z } = BOARD
  p.box(oak, [x, 1.651, z], [4.705, 1.642, .215], 'wood')
  p.box(0xc7b199, [x, 1.651, z + .097], [4.61, 1.565, .061], 'metal')
  p.box(0x3b6961, [x, 1.651, z + .125], [4.506, 1.474, .035])
  p.box(0xf2dabb, [x, .876, z + .19], [4.709, .052, .205])
  for (let i = 0; i < 5; i++) p.rod(i % 2 ? white : gold, [i * .15 - 2, .917, z + .223], [i * .15 - 1.9, .917, z + .223], .013, 6)
  p.box(0xffe395, [.987, .953, z + .194], [.257, .083, .102])
  p.box(0x3e614a, [.987, .91, z + .194], [.26, .022, .102])
}

export function wallClock(p: Parts) {
  const { x, z } = BOARD
  p.post(ink, [x, 2.794, z + .068], .251, .092, 24, [right, 0, 0])
  p.post(white, [x, 2.794, z + .139], .21, .026, 24, [right, 0, 0])
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI / 6
    p.box(ink, [x + .18 * Math.sin(angle), 2.794 + .18 * Math.cos(angle), z + .154],
      [.009, i % 3 ? .018 : .034, .008], [0, 0, -angle])
  }
  p.rod(ink, [x, 2.794, z + .162], [x - .128, 2.895, z + .162], .011)
  p.rod(ink, [x, 2.794, z + .162], [x - .083, 2.75, z + .162], .014)
  p.post(0xe6674a, [x, 2.794, z + .178], .022, .027, 10, [right, 0, 0])
}

export function timetableFrame(root: Group, p: Parts) {
  p.box(oak, [2.572, 1.61, -5.56], [1.157, 1.375, .134], 'wood')
  timetable(root, 2.572, -5.48)
}

export function monitor(root: Group, p: Parts) {
  p.box(0x21323b, [4.27, 1.864, -5.49], [1.793, 1.14, .185], 'metal')
  const tv = art(512, 288, ctx => {
    const g = ctx.createLinearGradient(0, 0, 450, 330)
    g.addColorStop(0, '#173937')
    g.addColorStop(1, '#346b77')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 512, 288)
    text(ctx, 'GROWING', 250, 99, 65, '#eafcd8')
    text(ctx, 'STARS  2', 256, 189, 78, '#ffdc62')
    ctx.fillStyle = '#ffffff13'
    ctx.beginPath()
    ctx.moveTo(236, 0)
    ctx.lineTo(430, 0)
    ctx.lineTo(100, 288)
    ctx.lineTo(-86, 288)
    ctx.fill()
  })
  panel(root, '교실 TV', [4.27, 1.865, -5.39], [1.69, 1.03], tv)
  p.box(0x152935, [4.27, 1.273, -5.443], [.326, .043, .087])
  p.post(0x93f6cb, [4.317, 1.274, -5.389], .01, .027, 6, [right, 0, 0])
}

export function teachersDesk(root: Group, p: Parts) {
  const { x: a, z: b } = PODIUM
  p.box(0xb1794b, [a, .412, b], [1.245, .817, .558], 'wood')
  p.box(0xe3af76, [a, .466, b + .28], [1.159, .637, .028], 'wood')
  p.box(oak, [a, .067, b], [1.286, .118, .601], 'wood')
  p.slab(0xf5c285, 0xa76c44, [a, .85, b], [1.342, .072, .664], .04, 'wood')
  p.box(ink, [a - .233, .914, b], [.485, .045, .302], 'metal')
  p.box(navy, [a - .233, 1.084, b + .139], [.482, .339, .033], [-.28, 0, 0])
  p.box(0xb3ccba, [a - .233, 1.087, b + .161], [.086, .059, .016], [-.28, 0, 0])
  for (let i = 0; i < 3; i++) p.box(colors[i], [a + .314, .905 + i * .044, b], [.34, .041, .236], [0, i * .15, 0])
  sign(root, '교탁', [a, .528, b + .304], .49, .205)
}

export function mirror(root: Group, p: Parts) {
  const m = MIRROR
  p.slab(oak, pine, [m.x, .069, m.z], [.985, .138, .364])
  p.box(oak, [m.x, 1.027, m.z], [.926, 1.907, .133], 'wood')
  p.box(0xfbba72, [m.x, 1.03, m.z + .073], [.875, 1.827, .044], 'wood')
  const glass = art(224, 448, ctx => {
    const g = ctx.createLinearGradient(0, 0, 104, 447)
    g.addColorStop(0, '#b8e4dc')
    g.addColorStop(.58, '#86bbc5')
    g.addColorStop(1, '#aecfc8')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 224, 448)
    ctx.fillStyle = '#f3fffe85'
    ctx.rotate(.673)
    ctx.fillRect(214, -449, 61, 1201)
    ctx.fillRect(292, -448, 17, 1201)
  })
  panel(root, '전신 거울', [m.x, 1.035, m.z + .103], [.769, 1.74], glass)
  p.box(oak, [m.x, 2.158, m.z + .041], [.725, .283, .05], 'wood')
  for (const side of [-1, 1]) p.box(oak, [m.x + side * .25, 1.991, m.z], [.049, .198, .068], 'wood')
  sign(root, '거울', [m.x, 2.158, m.z + .072], .681, .246)
}

function windows(walls: Parts, p: Parts) {
  walls.box(0xedd1af, [-5.533, .428, 0], [.167, .856, 11.4], 'plaster')
  walls.box(0x91654f, [-5.429, .085, 0], [.075, .17, 11.4], 'wood')
  walls.box(pine, [-5.427, .852, 0], [.288, .087, 11.4], 'rail')
  walls.box(cream, [-5.52, 2.91, 0], [.137, .41, 11.4], 'plaster')
  walls.box(white, [-5.477, 3.122, 0], [.251, .103, 11.41], 'metal')
  walls.box(cream, [-5.52, 1.8, -5.155], [.137, 1.93, 1.09], 'plaster')
  walls.box(cream, [-5.52, 1.8, 4.155], [.137, 1.93, 3.09], 'plaster')
  for (let i = 0; i < 3; i++) windowFrame(walls, p, -3.42 + 2.405 * i)
  plant(p, -5.12, 0, -1.59, 1.41)
  plant(p, -5.126, 0, .69, 1.53, 0x889f78)
  for (const z of [-3.326, -1.617, .549, 1.685]) plant(p, -5.37, .896, z, .627, 0x468e85, z)
}

export function windowFrame(walls: Parts, p: Parts, z: number) {
  for (const y of [.929, 2.221, 2.691]) walls.box(white, [-5.431, y, z], [.129, .083, 2.38], 'metal')
  for (const a of [-1.166, -.395, .395, 1.166]) walls.box(white, [-5.432, 1.796, z + a], [.122, 1.80, .072], 'metal')
  for (const y of [.989, 2.168]) walls.box(0x94aca6, [-5.458, y, z], [.061, .028, 2.36], 'metal')
  walls.box(0xf9d6ad, [-5.335, .841, z], [.102, .051, 2.38], 'rail')
  for (const a of [-.405, .392]) {
    walls.box(0x648782, [-5.355, 1.477, z + a], [.027, .171, .04], 'metal')
    walls.box(0xf8d5a4, [-5.339, 1.47, z + a], [.027, .09, .057], 'metal')
  }
  curtain(p, z - 1.132)
}

export function bookcase(root: Group, p: Parts) {
  const { x, z, w, d } = SHELF
  p.box(pine, [x - .263, .627, z], [.057, 1.224, d], 'wood')
  for (const h of [.067, .66, 1.15]) p.box(wood, [x, h, z], [w, .091, d], 'wood')
  for (const sign of [-1, 1]) p.box(oak, [x, .628, z + sign * 1.214], [w, 1.238, .068], 'wood')
  for (let i = 0; i < 29; i++) {
    const height = .229 + .122 * Math.abs(Math.sin(i * 9.59))
    p.box(colors[(i * 3) % colors.length], [x, .122 + height / 2, z - 1.123 + i * .079],
      [.411, height, .069])
    p.box(0xffdfad, [x + .206, .165 + (i % 3) * .017, z - 1.123 + i * .079], [.008, .022, .056])
  }
  for (let i = 0; i < 4; i++) {
    const a = z + (i - 1.5) * .564
    p.slab(0xf5d7a9, [0x4b958b, 0xd67f5e, 0xd0a051, 0x668fbe][i], [x + .019, .832, a], [.41, .252, .521], .029)
    p.box(0xf8f2d8, [x + .226, .835, a], [.009, .086, .179])
    p.box(ink, [x + .23, .834, a], [.011, .028, .099])
    p.box(0xf6e9cc, [x, .978, a], [.348, .037, .416])
  }
  p.box(oak, [x - .25, 1.837, z], [.057, .455, 2.229], 'wood')
  for (const side of [-1, 1]) p.box(oak, [x - .253, 1.393, z + side * 1.023], [.059, .556, .072], 'wood')
  p.box(oak, [x + .262, .386, z], [.037, .266, 1.014], 'wood')
  sign(root, '우리 반 전시', [x - .214, 1.837, z], 2.19, .414, '#176a5e', '#fff3a1', [0, right, 0])
  sign(root, '학급문고', [x + .288, .386, z], .972, .232, '#fff7d9', '#405a4f', [0, right, 0])
}

export function lockers(p: Parts) {
  const b = CUBBIES
  p.box(pine, [b.x, .438, b.z], [b.w, .871, b.d], 'wood')
  p.box(wood, [b.x, .89, b.z], [b.w + .037, .045, b.d + .045], 'wood')
  for (let i = 0; i < 24; i++) {
    const x = b.x + (i % 12 - 5.5) * b.w / 12, h = .23 + Math.floor(i / 12) * .423
    for (const side of [-1, 1]) {
      const doorZ = b.z + side * .243
      p.box([0xebc596, 0xd8deb0, 0xe8b591, 0xc6d7bf][i % 4],
        [x, h, doorZ], [b.w / 12 - .033, .395, .029], i)
      p.box(ink, [x + side * .246, h, doorZ + side * .025], [.086, .065, .032], 'metal')
    }
  }
}

function doors(root: Group, zone: SchoolZone, walls: Parts, p: Parts) {
  const room = zone === 'class'
  const x = room ? ROOM.w / 2 : HALL.x - HALL.w / 2
  const ends = room ? [-5.7, 5.7] : [-7.4, 6.4]
  const high = room ? .266 : 2.736
  const cuts = [ends[0], DOORS[0] - .817, DOORS[0] + .817, DOORS[1] - .817, DOORS[1] + .817, ends[1]]
  for (let i = 0; i < cuts.length; i += 2) {
    const a = cuts[i], b = cuts[i + 1], z = (a + b) / 2
    walls.box(cream, [x, high / 2, z], [.156, high, b - a], 'plaster')
    walls.box(oak, [x, .074, z], [.18, .148, b - a], 'rail')
    walls.box(wood, [x, high, z], [.198, .054, b - a], 'wood')
    if (!room) {
      walls.box(0xb6cdbc, [x + .079, .461, z], [.023, .821, b - a], 'plaster')
      walls.box(pine, [x + .09, .915, z], [.066, .065, b - a], 'rail')
    }
  }
  for (const z of DOORS) classroomDoor(root, p, x, z, room)
}

export function classroomDoor(root: Group, p: Parts, x: number, z: number, room: boolean) {
  const top = room ? .73 : 2.41
  for (const side of [-1, 1]) {
    p.box(aqua, [x, top / 2, z + side * .814], [.21, top, .104], 'metal')
    p.box(gold, [x, top + .034, z + side * .814], [.23, .068, .129])
  }
  p.box(0xb38d63, [x, .009, z], [.33, .018, 1.592], 'wood')
  if (!room) {
    p.box(aqua, [x, top, z], [.217, .14, 1.713], 'metal')
    p.box(cream, [x, 2.659, z], [.147, .362, 1.664], 'plaster')
    sign(root, '6학년  2반', [x + .125, 2.636, z], 1.383, .288, '#176d5a', '#fffbdd', [0, right, 0])
  }
  const at = x + (room ? -1 : 1) * .664
  p.slab(0x91c6b1, 0x639889, [at, .008, z], [.93, .015, 1.37], .074, 'mat')
  sign(root, room ? '복도  →' : '←  교실', [at, .018, z], .793, .288, '#397e6f', '#fffdde', down)
}

export function shoeRack(root: Group, p: Parts) {
  const { x, z, w, d } = HALL_SHOES
  p.box(pine, [x - .213, .55, z], [.081, 1.085, d], 'wood')
  p.box(0x84543e, [x, .057, z], [w - .021, .11, d - .051], 'rail')
  for (let i = 0; i < 4; i++) p.box(0xeac185, [x + .026, .126 + i * .323, z], [w + .113, .058, d], 'wood')
  for (let i = -4; i <= 4; i++) {
    p.box(0xd39056, [x + .059, .566, z + i * .529], [w + .055, .96, .039], 'wood')
    if (i === 4) continue
    for (let j = 0; j < 3; j++) {
      const h = .155 + j * .323, a = z + (i + .5) * .529
      p.box(0x995433, [x - .165, h + .132, a], [.042, .271, .497], 'tray')
      if ((i + j) % 3 === 0) continue
      shoePair(p, x + .173, h, a, colors[(i + 4 + j) % colors.length])
    }
  }
  p.box(oak, [x - .161, 1.379, z], [.058, .395, 2.312], 'wood')
  for (const side of [-1, 1]) p.box(oak, [x - .161, 1.161, z + side * .99], [.058, .123, .067], 'wood')
  sign(root, '실내화는 나란히', [x - .124, 1.379, z], 2.265, .351, '#ffecb4', '#386156', [0, right, 0])
}

export function shoePair(p: Parts, x: number, y: number, z: number, tint: number) {
  for (const side of [-1, 1]) {
    const center = z + side * .093
    p.slab(0xfaf3e7, 0xd7d9c9, [x, y + .02, center], [.319, .04, .134], .043)
    p.orb(tint, [x + .051, y + .061, center], [.106, .065, .066], [0, 0, -.187])
    p.box(0x446867, [x - .064, y + .042, center], [.096, .006, .08])
    p.box(white, [x + .051, y + .119, center], [.035, .007, .059])
  }
}

export function bench(p: Parts) {
  const b = HALL_BENCH
  for (const dir of [-1, 1]) p.box(ink, [b.x, .208, b.z + dir * .885], [.394, .416, .092], 'metal')
  for (let i = 0; i < 3; i++) p.slab(0xf5c488, pine, [b.x + (i - 1) * .168, .437, b.z], [.155, .071, b.d], .021, 'wood')
  p.box(ink, [b.x, .237, b.z], [.053, .063, 1.766], 'metal')
  for (const end of [-1, 1]) for (let i = -1; i <= 1; i++) {
    p.post(0x8f6645, [b.x + i * .168, .474, b.z + end * .885], .018, .005, 6)
  }
}

function hallway(root: Group, walls: Parts, p: Parts) {
  shoeRack(root, p)
  artwork(root, -1.898, 2.093, HALL_SHOES.z, 3.545, true)
  bench(p)
  walls.box(pine, [2.546, .171, -.518], [.153, .337, 13.807], 'rail')
  for (let i = 0; i <= 4; i++) {
    walls.box(aqua, [2.552, .421, -7.35 + i * 3.42], [.156, .886, .157], 'metal')
    walls.box(white, [2.552, .858, -7.35 + i * 3.42], [.179, .083, .178], 'metal')
  }
  entrance(root, p)
  plant(p, -1.61, 0, -6.75, 1.67, 0xf39656)
  plant(p, 2.09, 0, -6.71, 1.71, 0xf39656)
  plant(p, 2.14, 0, -2.91, 1.41, 0x62978f)
}

export function entrance(root: Group, p: Parts) {
  for (const side of [-1, 1]) {
    const dx = .25 + side * 1.112
    p.box(aqua, [dx, 1.16, -7.31], [.176, 2.32, .177], 'metal')
    p.box(cream, [.25 + side * 1.746, .57, -7.33], [1.106, 1.145, .166], 'plaster')
    p.box(white, [.25 + side * 1.746, 1.152, -7.31], [1.109, .073, .224], 'metal')
  }
  p.box(aqua, [.25, 2.315, -7.32], [4.524, .153, .201], 'metal')
  p.box(ink, [.25, 2.582, -7.259], [1.78, .485, .093], 'metal')
  sign(root, '운동장', [.25, 2.582, -7.203], 1.738, .441)
  sign(root, '↑  운동장', [.25, .019, -6.491], 1.328, .398, '#16745b', '#fff2a2', down)
}

// 두 출입문의 z좌표가 일치한다. 문 반대편은 실제 방 크기와 배치를 유지하고 잔디테일만 덜어낸다.
function connectedWing(root: Group, zone: SchoolZone) {
  const hall = zone === 'class', offset = hall ? 7.5 : -7.5
  const area = group(root, hall ? '문 밖의 복도' : '문 너머 우리 반', [offset, -.011, 0])
  floor(area, hall ? 'hall' : 'class', true)
  const p = new Parts()
  if (hall) {
    p.box(0xd99063, [2.546, .153, -.518], [.143, .306, 13.81], 'wood')
    p.box(0xffefcd, [2.546, .303, -.518], [.173, .065, 13.81], 'metal')
    for (const z of [-7.35, -3.93, -.51, 2.91, 6.33]) p.box(aqua, [2.55, .399, z], [.178, .798, .18], 'metal')
    bench(p)
    for (const z of DOORS) p.slab(0x91c6b1, 0x639889, [-1.386, .008, z], [.93, .015, 1.37], .074, 'mat')
    plant(p, 2.14, 0, -2.91, 1.41, 0x62978f)
    for (const z of [-7.34, 6.38]) p.box(0xc1c8ad, [-.043, .112, z], [4.142, .224, .094], 'plaster')
  } else {
    p.box(cream, [0, 1.51, -5.774], [11.035, 3.02, .15], 'plaster')
    p.box(0xa4c4ae, [0, .45, -5.664], [10.93, .9, .08], 'plaster')
    p.box(oak, [0, .91, -5.612], [10.93, .07, .093], 'wood')
    p.box(0x397965, [BOARD.x, 1.651, BOARD.z], [4.705, 1.642, .215])
    p.box(0x263a3b, [4.27, 1.864, -5.49], [1.793, 1.14, .185])
    p.box(0x487778, [4.27, 1.864, -5.388], [1.67, 1.034, .031])
    p.box(0xe6b57f, [PODIUM.x, .445, PODIUM.z], [1.33, .89, .661])
    p.box(wood, [CUBBIES.x, .447, CUBBIES.z], [CUBBIES.w, .894, .52], 'wood')
    plant(p, 4.72, 0, -5.33, 1.7, 0xbe6347)
    for (const z of DOORS) p.slab(0x91c6b1, 0x639889, [4.786, .008, z], [.93, .015, 1.37], .074, 'mat')
  }
  p.mesh(area, hall ? '복도 난간' : '우리 반 교실 안쪽', false)
}

export function distantDesks(root: Group, layout: Layout) {
  const p = new Parts()
  for (const seat of seatsFor(layout)) {
    const rot: V = [0, seat.yaw, 0]
    p.box(0xe9b77d, [seat.x, .696, seat.z], [.834, .059, .53], rot)
    const chair = local(seat, 0, -.927), back = local(seat, 0, -1.171)
    p.box(0xe1ad7a, [chair.x, .391, chair.z], [.42, .045, .395], rot)
    p.box(0xd19765, [back.x, .73, back.z], [.42, .172, .043], rot)
    for (const d of [-1, 1]) {
      const leg = local(seat, .326 * d, 0)
      p.box(0x8a968c, [leg.x, .325, leg.z], [.032, .65, .284], rot)
      const h = local(seat, .155 * d, -1.132)
      p.box(ink, [h.x, .335, h.z], [.032, .67, .032], rot)
    }
  }
  const mesh = p.mesh(root, '문 너머 책상', false)
  mesh.position.x = -7.5
  return mesh
}

// 첫 등교 후 복도를 미리 지을 때는 묶음 사이에서 브라우저에 제어를 돌려준다.
export function* interior(root: Group, zone: SchoolZone, focus: Vector3, redraw?: () => void) {
  floor(root, zone)
  yield
  connectedWing(root, zone)
  yield
  const ready = campus(root, zone, redraw)
  yield
  const walls = new Parts(), p = new Parts()
  doors(root, zone, walls, p)
  if (zone === 'class') {
    glass(root)
    windows(walls, p)
    front(root, walls, p)
    bookcase(root, p)
    artwork(root, -5.341, 2.498, 4.124, 2.454, false)
    lockers(p)
  } else hallway(root, walls, p)
  yield
  keepInView(walls.mesh(root, '창틀과 실내 벽', false), focus)
  keepInView(p.mesh(root, zone === 'class' ? '우리 교실' : '복도와 현관'), focus)
  return ready
}
