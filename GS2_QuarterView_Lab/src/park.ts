import { Group } from 'three'
import { ParkMesh } from './parkMesh.ts'
import {
  BENCH, BRIDGE_HALF, CROSS_X, CROSS_Z, GATE_Z, PATH_WIDTH, RIVER,
  SCHOOL_Z, bridgeY, finishBuild, type Scenery, type Style,
} from './world.ts'

const HALF_PATH = PATH_WIDTH / 2
const EDGE = 25
const WALL_START = -3.8
const WALL_END = 13.5
const GATE_SPAN = 1.05
const LAMPS = [[-2.63, 5.93], [5.95, -4.05]] as const

// 위치로 색을 고른다. 화풍을 바꿔도 줄눈과 판재 위치, 작은 돌 무늬가 흔들리지 않는다.
function swatch(list: number[], x: number, z: number) {
  const n = Math.sin(x * 243.6 + z * 437.1) * 8437.13
  return list[Math.floor((n - Math.floor(n)) * list.length)]
}

function place(park: Scenery, mesh: ParkMesh, name: string, hide = false, casts = true) {
  const unit = mesh.finish(name, casts)
  park.root.add(unit)
  if (hide) park.occluders.push(unit)
}

function paths(park: Scenery, style: Style) {
  const surface = new ParkMesh()
  const stones = style === 'B'
    ? [0xffc89b, 0xffbf93, 0xffbe94, 0xffc79b, 0xffc297, 0xfabb94]
    : style === 'A'
      ? [0xffd4a2, 0xffcd97, 0xffd3a0, 0xffcc98]
      : [0xdba788, 0xe9b798, 0xe8b396, 0xe4b69c, 0xe9bb98, 0xe9bb9c]
  const mortar = style === 'A' ? 0xeab594 : style === 'B' ? 0xe4a486 : 0xb38e79
  const gap = style === 'C' ? .005 : .006
  const gutter = style === 'A' ? 0xffdfb4 : style === 'B' ? 0xffcfaa : 0xe4bfa6
  const inset = HALF_PATH - .094
  function strip(start: number, end: number, vertical: boolean) {
    function slab(x0: number, x1: number, z0: number, z1: number, y: number, c: number) {
      if (vertical) {
        const a = CROSS_X + z0, b = CROSS_X + z1
        surface.quad(c, [a, y, x1], [b, y, x1], [b, y, x0], [a, y, x0])
      } else {
        const a = CROSS_Z + z0, b = CROSS_Z + z1
        surface.quad(c, [x0, y, b], [x1, y, b], [x1, y, a], [x0, y, a])
      }
    }

    slab(start, end, -HALF_PATH, HALF_PATH, .007, mortar)
    const n = Math.round((end - start) / (2 * inset / 3))
    const step = (end - start) / n
    const row = inset * 2 / 3
    for (let i = 0; i < n; i++) {
      const x = start + i * step
      for (let k = 0; k < 3; k++) {
        const z = -inset + k * row
        const along = (k + i) % 2 === 0
        const w = along ? step : step / 2
        const d = along ? row / 2 : row
        for (let h = 0; h < 2; h++) {
          const u = x + (along ? 0 : w * h), v = z + (along ? d * h : 0)
          const color = swatch(stones, u, v)
          slab(u + gap, u + w - gap, v + gap, v + d - gap, .012, color)
        }
      }
      for (const dir of [-1, 1]) {
        if (!vertical && Math.abs(x + step / 2 - CROSS_X) < HALF_PATH) {
          const lo = dir > 0 ? inset : -HALF_PATH, hi = dir > 0 ? HALF_PATH : -inset
          slab(x + gap, x + step - gap, lo + gap, hi, .012, stones[1])
          continue
        }
        const lo = dir > 0 ? inset : -HALF_PATH, hi = dir > 0 ? HALF_PATH : -inset
        slab(x + gap, x + step - gap, lo + gap, hi - gap, .014, gutter)
      }
    }
  }
  strip(-EDGE, RIVER - BRIDGE_HALF, false)
  strip(RIVER + BRIDGE_HALF, EDGE, false)
  strip(GATE_Z, CROSS_Z - HALF_PATH, true)
  strip(CROSS_Z + HALF_PATH, EDGE, true)
  place(park, surface, '살구빛 산책로', false, false)
}

// 상판과 난간은 동일한 포물선을 따라가고, 각각의 널빤지는 양 끝의 높이를 따로 계산한다.
function bridge(park: Scenery, style: Style) {
  const deck = new ParkMesh([RIVER, 0, CROSS_Z])
  const toy = style === 'A'
  const weathered = style === 'C'
  const timber = toy ? 0xd2724c : weathered ? 0x98543c : 0xc66048
  const trim = toy ? 0xffaa69 : weathered ? 0xd79265 : 0xf79775
  const dark = weathered ? 0x643d34 : 0x994d3a
  const stain = toy ? [0xfa9968, 0xffa675, 0xf69467] :
    weathered ? [0xba734d, 0xc7825e, 0xc68259, 0xb46f50] :
    [0xe98968, 0xe69772, 0xe78665, 0xf69e79, 0xeb926c]
  const h = (u: number) => bridgeY(RIVER + u)
  const count = 16
  const dx = BRIDGE_HALF * 2 / count
  function beam(part: ParkMesh, u: number, v: number, z: number, w: number,
    height: number, depth: number, top: number, side: number, end = false) {
    const a = z - w / 2, b = z + w / 2
    const l = h(u) + height, r = h(v) + height
    part.quad(top, [u, l, b], [v, r, b], [v, r, a], [u, l, a])
    part.quad(side, [u, l - depth, b], [v, r - depth, b], [v, r, b], [u, l, b])
    part.quad(side, [v, r - depth, a], [u, l - depth, a], [u, l, a], [v, r, a])
    part.quad(dark, [u, l - depth, a], [v, r - depth, a], [v, r - depth, b], [u, l - depth, b])
    if (end) {
      part.quad(side, [v, r - depth, b], [v, r - depth, a], [v, r, a], [v, r, b])
      part.quad(side, [u, l - depth, a], [u, l - depth, b], [u, l, b], [u, l, a])
    }
  }
  for (let i = 0; i < count; i++) {
    const u = i * dx - BRIDGE_HALF, v = u + dx
    beam(deck, u, v, 0, 1.49, -.008, .079, dark, dark)
    // 첫째와 마지막 판은 보도블록에 살짝 걸쳐서 경계에 틈이 나지 않도록 한다.
    const left = i === 0 ? u - .003 : u + .0055
    const right = i === count - 1 ? v + .003 : v - .0055
    beam(deck, left, right, 0, 1.53, .001, .068, stain[(i * 7) % stain.length], timber, true)
    if (weathered) {
      // 나뭇결은 판재를 따라 길게 흐르되, 끝에서 끊기게 한다.
      const x = u + .045 + .08 * (i % 4) / 3
      beam(deck, x, x + .006, Math.sin(i) * .3, .43 + (i % 4) * .13, .002, .001, 0xa66645, 0xa66645)
    }
    for (const sign of [-1, 1]) {
      beam(deck, u, v, sign * .723, .111, -.055, .126, trim, timber)
      const center = (u + v) / 2
      deck.post(dark, [center, h(center) + .003, .597 * sign], .014, .014, .009, 6)
    }
  }
  place(park, deck, '별내천 아치교 · 상판')

  for (const sign of [-1, 1]) {
    const railing = new ParkMesh([RIVER, 0, CROSS_Z])
    const z = .721 * sign
    for (let i = 0; i < count; i++) {
      const u = i * dx - BRIDGE_HALF, v = u + dx
      if (toy) {
        railing.rod(trim, [u, h(u) + .49, z], [v, h(v) + .49, z], .065, 10)
      } else {
        beam(railing, u, v, z, .12, .55, .095, trim, timber)
        beam(railing, u, v, z, .124, .551, .013, trim, trim)
      }
      if (weathered) beam(railing, u, v, z, .07, .156, .035, trim, dark)
    }
    for (let i = 0; i <= 6; i++) {
      const x = (i / 3 - 1) * (BRIDGE_HALF - .065)
      const tall = i === 0 || i === 6
      const height = tall ? .635 : .46, width = tall ? .156 : .082
      railing.block(i === 3 ? timber : dark, [x, h(x) + height / 2 - .012, z],
        [width, height + .045, width], undefined, toy ? .026 : 0)
      if (!tall) continue
      railing.block(timber, [x, h(x) + .28, z], [.164, .64, .164], undefined, toy ? .027 : .009)
      railing.block(trim, [x, h(x) + .61, z], [.186, .032, .186], undefined, .008)
      if (toy) railing.ball(0xffc473, [x, h(x) + .688, z], [.097, .089, .097], true)
      else railing.block(trim, [x, h(x) + .666, z], [.141, .094, .141], undefined, .018)
    }
    place(park, railing, sign > 0 ? '별내천 아치교 · 앞 난간' : '별내천 아치교 · 뒷 난간', true)
  }
}

function streetFurniture(park: Scenery, style: Style) {
  const toy = style === 'A', worn = style === 'C'
  const iron = toy ? 0x405478 : worn ? 0x4f5158 : 0x393950
  const trim = toy ? 0x607d9c : worn ? 0x7a6e67 : 0x66637a
  const bronze = toy ? 0xffc163 : worn ? 0xce9256 : 0xecac63
  const turn = Math.PI / 4
  for (const [x, z] of LAMPS) {
    const lamp = new ParkMesh([x, 0, z])
    lamp.post(iron, [0, .045, 0], .181, .174, .09)
    lamp.post(trim, [0, .095, 0], .17, .144, .035)
    lamp.post(iron, [0, .295, 0], .13, .099, .38)
    lamp.post(trim, [0, .492, 0], .108, .085, .042)
    lamp.post(iron, [0, 1.03, 0], .068, .057, 1.075)
    lamp.post(trim, [0, 1.536, 0], .063, .128, .085)
    lamp.post(iron, [0, 1.601, 0], .157, .196, .062, 4, [0, turn, 0])
    lamp.lantern(toy)
    if (!toy) {
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        lamp.rod(iron, [a * .115, 1.61, b * .115], [a * .18, 1.99, b * .18], .022, 6)
      }
    }
    lamp.post(iron, [0, 1.985, 0], .301, .31, .046, toy ? 10 : 4, [0, turn, 0])
    lamp.post(trim, [0, 2.087, 0], .312, .069, .163, toy ? 10 : 4, [0, turn, 0])
    lamp.post(iron, [0, 2.175, 0], .085, .076, .083)
    lamp.ball(toy ? bronze : trim, [0, 2.223, 0], [.071, .047, .071], toy)
    if (toy || worn) lamp.post(bronze, [0, .538, 0], .076, .075, .041)
    place(park, lamp, x < 0 ? '물가 가로등' : '벤치 옆 가로등', true)
    park.obstacles.push({ x, z, r: .177 })
  }

  const { x, z, d } = BENCH
  const bench = new ParkMesh([x, 0, z])
  const wood = toy ? [0xffb569, 0xffc87f] : worn ? [0xb97a4f, 0xd59861] : [0xf2a65c, 0xfab66e]
  for (const side of [-1, 1]) {
    const end = side * d * .431
    bench.block(iron, [0, .313, end], [.518, .069, .087])
    bench.block(iron, [-.194, .164, end], [.082, .328, .087], [0, 0, -.036])
    bench.block(iron, [.243, .39, end], [.093, .782, .096], [0, 0, -.085])
    bench.block(trim, [.278, .785, end], [.093, .015, .098], [0, 0, -.085])
    if (toy || worn) {
      bench.rod(trim, [-.205, .32, end], [-.205, .54, end], .027)
      bench.rod(trim, [-.22, .54, end], [.21, .54, end], .028)
    }
    for (let i = 0; i < 3; i++) {
      bench.post(0xc18650, [-.187 + i * .156, .414, end], .011, .01, .008, 6)
    }
  }
  for (let i = 0; i < 3; i++) {
    bench.block(wood[i % 2], [-.187 + i * .156, .377, 0], [.143, .074, d], undefined, toy ? .024 : .008)
  }
  for (let i = 0; i < 2; i++) {
    bench.block(wood[(i + 1) % 2], [.177 + i * .013, .522 + i * .168, 0],
      [.079, .14, d], [0, 0, -.085], toy ? .024 : .009)
  }
  if (worn) {
    for (let i = 0; i < 7; i++) {
      const u = -.254 + i * .068, v = Math.sin(i) * .575
      bench.block(0xbf8251, [u, .415, v], [.005, .002, .27 + .105 * (i % 3)])
    }
  }
  place(park, bench, '나무 벤치', true)
  park.obstacles.push({ ...BENCH })
}

function fence(park: Scenery, style: Style) {
  const toy = style === 'A', worn = style === 'C'
  const iron = toy ? 0x28897d : worn ? 0x427367 : 0x196453
  const lightIron = toy ? 0x63ad91 : worn ? 0x5f887d : 0x338570
  const ledge = toy ? 0xffdfa8 : worn ? 0xe3c395 : 0xffdcb7
  const bricks = toy ? [0xffcd98, 0xffd6a2, 0xffdba6] : worn
    ? [0xe9b389, 0xeac59e, 0xe0b395, 0xf1c697, 0xe2ab89]
    : [0xffc291, 0xffc79d, 0xffce9f, 0xffceaa]
  const red = toy ? 0xf5885a : worn ? 0xbc6649 : 0xe5654e
  const pierWidth = .444
  const pierOffset = GATE_SPAN + .086 + pierWidth / 2
  const first = CROSS_X + pierOffset + pierWidth / 2
  const last = CROSS_X - pierOffset - pierWidth / 2

  for (const sign of [-1, 1]) {
    const x = CROSS_X + sign * pierOffset
    const pier = new ParkMesh([x, 0, GATE_Z])
    pier.block(0xdb9d78, [0, .59, 0], [.424, 1.18, .424])
    for (let row = 0; row < 5; row++) {
      pier.block(row % 2 ? bricks[2] : ledge, [0, .118 + row * .236, 0],
        [pierWidth, .228, pierWidth], undefined, toy ? .021 : .007)
    }
    pier.block(red, [0, 1.232, 0], [.54, .132, .54], undefined, toy ? .042 : .015)
    pier.block(toy ? 0xffbb61 : 0xf68c67, [0, 1.302, 0], [.472, .025, .472], undefined, .007)
    pier.post(0xf0c297, [0, 1.348, 0], .137, .115, .082)
    pier.ball(toy ? 0xffcf62 : 0xffead2, [0, 1.474, 0], [.167, .168, .167], !worn)
    const gateX = (GATE_SPAN + .04 - pierOffset) * sign
    for (let i = 0; i < 6; i++) {
      const big = i === 0 || i === 5
      const w = big ? .074 : .043
      pier.block(iron, [gateX, .553, -.184 * i], [w, .997, w], undefined, toy && big ? .021 : 0)
    }
    for (const y of [.095, .572, 1.04]) {
      pier.block(y > .8 ? lightIron : iron, [gateX, y, -.46], [.073, .072, .994])
    }
    for (const y of [.17, .89]) {
      pier.post(worn ? 0xc59661 : iron, [gateX + sign * .036, y, 0], .049, .049, .129)
    }
    place(park, pier, sign < 0 ? '정문 · 서쪽' : '정문 · 동쪽', true)
    park.obstacles.push({ x, z: GATE_Z, w: pierWidth, d: pierWidth },
      { x: x + gateX, z: GATE_Z - .46, w: .08, d: .994 })
  }

  // 담장 전체가 한 번에 사라지지 않도록 가려지는 구간을 나눈다.
  function segment(start: number, end: number) {
    const length = end - start, middle = (start + end) / 2
    const wall = new ParkMesh([middle, 0, GATE_Z])
    const left = -length / 2, right = length / 2
    wall.block(worn ? 0xbb896c : 0xeab290, [0, .222, 0], [length, .444, .23])
    for (let row = 0; row < 3; row++) {
      const brick = length / Math.round(length / .34)
      for (let u = left - (row % 2) * brick / 2; u < right - .01; u += brick) {
        const a = Math.max(u, left), b = Math.min(u + brick, right)
        wall.block(swatch(bricks, middle + a, row), [(a + b) / 2, .075 + row * .148, 0], [b - a - .008, .14, .249])
      }
    }
    wall.block(ledge, [0, .473, 0], [length, .071, .285], undefined, toy ? .022 : 0)
    const uprights = Math.round(length / (worn ? .149 : .18))
    for (let i = 0; i < uprights; i++) {
      const u = left + (i + .5) * length / uprights
      wall.block(iron, [u, .758, 0], toy ? [.063, .51, .061] : [.043, .51, .042])
    }
    for (const y of [.537, 1.023]) wall.block(lightIron, [0, y, 0], [length, .056, .064])
    wall.block(iron, [left + .042, .766, 0], [.084, .664, .087])
    wall.block(lightIron, [left + .042, 1.091, 0], [.105, .032, .11])
    park.obstacles.push({ x: middle, z: GATE_Z, w: length, d: .27 })

    const western = middle < CROSS_X
    const clusters = Math.ceil(length / (western ? .53 : .75))
    for (let i = 0; i < clusters; i++) {
      const x = left + (i + .5) * length / clusters, seed = x + middle
      const z = western ? -.533 : -.592
      const sunLeaf = toy ? 0xb8da5e : worn ? 0x9fb253 : 0xb2d442
      const midLeaf = toy ? 0x89c758 : worn ? 0x7d9b52 : 0x8ab738
      const darkLeaf = toy ? 0x5aaa59 : worn ? 0x577a4d : 0x558b36
      wall.ball(darkLeaf, [x, .344, z], [.529, .414, .42], toy, [.45, seed, 0])
      wall.ball(midLeaf, [x, .608 + Math.sin(seed * 3) * .074, z + .016], [.462, .466, .418], toy, [.46, seed + 2, .03])
      wall.ball(sunLeaf, [x - .137, .79, z], [.307, .358, .33], toy, [.25, seed, .68])
      if (western) {
        wall.ball(i % 2 ? midLeaf : darkLeaf, [x + .044, .748, z + .126], [.288, .316, .245], toy, [.09, seed, .8])
        wall.ball(sunLeaf, [x + .064, .834, z + .172], [.178, .211, .207], toy, [.46, seed, .68])
      }
      if (worn) {
        for (let n = 0; n < 6; n++) {
          const u = x + Math.cos(n) * .36, v = z + Math.sin(n) * .28
          wall.ball(n % 2 ? midLeaf : sunLeaf, [u, .814, v], [.166, .192, .12], false, [n, seed, .68])
        }
      }
    }
    place(park, wall, '벽돌 담장 ' + middle.toFixed(2), true)
    park.obstacles.push({ x: middle, z: GATE_Z - (western ? .533 : .592), w: length, d: .812 })
  }
  segment(WALL_START, last)
  const parts = Math.ceil((WALL_END - first) / 2.72)
  for (let i = 0; i < parts; i++) {
    segment(first + i * (WALL_END - first) / parts, first + (i + 1) * (WALL_END - first) / parts)
  }
}

function school(park: Scenery, style: Style) {
  const toy = style === 'A', worn = style === 'C'
  const peach = toy ? 0xffcf8e : worn ? 0xe2b48d : 0xffc597
  const frames = toy ? 0xfff1c8 : worn ? 0xffe2bb : 0xffead0
  const rose = toy ? 0xf6806a : worn ? 0xc97460 : 0xff8360
  const redEdge = toy ? 0xe46056 : worn ? 0xb65a40 : 0xdb6548
  const glass = toy ? 0x3999b8 : worn ? 0x457d8e : 0x217493
  const teal = toy ? 0x79dfda : worn ? 0x589fac : 0x4daaba
  const steel = toy ? 0x405576 : worn ? 0x544e51 : 0x3e4559
  const width = WALL_END - WALL_START
  const center = (WALL_START + WALL_END) / 2
  const courtyard = new ParkMesh()
  const tiles = worn ? [0xcbb7ab, 0xd3bbab, 0xd0b9a9] : [0xe7cfc0, 0xf0d7c9, 0xefd4c5]
  courtyard.block(0xc6a79c, [center, .002, (GATE_Z + SCHOOL_Z) / 2], [width, .014, GATE_Z - SCHOOL_Z])
  const tile = (GATE_Z - SCHOOL_Z) / 4
  for (let i = 0; i < 4; i++) {
    for (let x = WALL_START; x < WALL_END - .01; x += tile) {
      const a = x + .007, b = Math.min(x + tile, WALL_END) - .007
      const near = GATE_Z - i * tile - .007, far = near - tile + .014
      courtyard.quad(swatch(tiles, x, near), [a, .012, near], [b, .012, near], [b, .012, far], [a, .012, far])
    }
  }
  place(park, courtyard, '교문 안뜰', false, false)

  const building = new ParkMesh([CROSS_X, 0, SCHOOL_Z])
  const centerX = center - CROSS_X
  const left = WALL_START - CROSS_X
  const right = WALL_END - CROSS_X
  const canopy = new ParkMesh([CROSS_X, 0, SCHOOL_Z])
  building.block(peach, [centerX, 2.15, -2.45], [width, 4.3, 4.9])
  building.block(rose, [centerX, 2.115, -.004], [width + .03, .335, .192])
  building.block(rose, [centerX, 4.13, 0], [width + .03, .327, .213])
  building.block(frames, [centerX, .124, .055], [width, .248, .074])
  building.block(redEdge, [centerX, 4.36, -2.392], [width + .22, .136, 5.21])
  building.block(rose, [centerX, 4.458, -2.392], [width + .287, .091, 5.27])

  // 현관 가까이에서 보이는 옥상은 모서리 두겁돌과 얇은 이음선으로 나눈다.
  const roofBand=toy?0xffb88a:worn?0xe6a27a:0xffab7d
  const roofLine=toy?0xec7966:worn?0xbc705a:0xee795e
  for (const z of [.177,-4.95]) {
    building.block(redEdge,[centerX,4.557,z],[width+.28,.12,.134])
    building.block(roofBand,[centerX,4.633,z],[width+.32,.034,.167])
  }
  for(const x of [left-.07,right+.07]) {
    building.block(redEdge,[x,4.557,-2.392],[.126,.12,5.04])
    building.block(roofBand,[x,4.634,-2.392],[.166,.036,5.11])
  }
  for(let x=left+.32;x<right;x+=.68) {
    building.block(roofLine,[x,4.509,-2.395],[.031,.018,5])
  }
  // 창문과 같은 청록 계열의 작은 채광창.
  for(const offset of [1.05,5.04,9.03,13.02]) {
    const x=left+offset
    if(x+.83>=right)continue
    building.block(redEdge,[x,4.562,-2.61],[1.65,.124,1.08])
    building.block(frames,[x,4.68,-2.61],[1.57,.134,1.01])
    building.block(glass,[x,4.754,-2.61],[1.41,.018,.87])
    for(let n=0;n<3;n++) {
      const u=x+(n-1)*.47
      building.block(teal,[u,4.765,-2.68],[.44,.02,.66])
      building.block(0xade4dd,[u-.043,4.778,-2.64],[.052,.012,.49],[0,.52,0])
    }
    for(const d of [-1,1])building.block(frames,[x+d*.23,4.776,-2.61],[.048,.039,.92])
  }

  for (const side of [-1, 1]) {
    // 입구의 기둥과 실제 통과 폭을 일치시킨다.
    const x = side * .899, z = .824
    canopy.post(frames, [x, .816, z], .085, .083, 1.632, toy ? 12 : 4, [0, Math.PI / 4, 0])
    canopy.block(frames, [x, .075, z], [.175, .15, .175], undefined, toy ? .03 : 0)
    canopy.block(peach, [x, 1.578, z], [.173, .147, .176])
    park.obstacles.push({ x: CROSS_X + x, z: SCHOOL_Z + z, w: .175, d: .175 })
    building.block(rose, [side * 1.078, 2.04, .092], [.231, 4.082, .32])
    building.block(peach, [side * 1.078, .085, .1], [.252, .17, .35])
    building.block(steel, [side * .411, .817, .097], [.824, 1.634, .111])
    building.block(glass, [side * .419, .832, .153], [.75, 1.524, .01])
    building.block(teal, [side * .419, 1.217, .163], [.75, .615, .011])
    building.block(0xffbf60, [side * .092, .61, .198], [.029, .266, .063], undefined, .01)
  }
  canopy.block(0xcaaf9c, [0, 1.617, .529], [2.08, .097, 1.05], undefined, toy ? .045 : 0)
  canopy.block(frames, [0, 1.721, .529], [2.176, .132, 1.094], undefined, toy ? .052 : .009)
  canopy.block(worn ? 0xd2b7a5 : 0xecd3c7, [0, 1.791, .529], [2.104, .021, 1.041], undefined, toy ? .008 : 0)
  place(park, canopy, '학교 현관 차양', true)

  // 복층 교실 유리창과 틀, 반사광이 서로 다른 높이에 놓인다.
  function windowBay(x: number, floor: number, w: number) {
    const y = .996 + 2.052 * floor
    building.block(frames, [x, y, .058], [w + .113, 1.201, .119])
    building.block(glass, [x, y, .124], [w, 1.085, .018])
    building.block(teal, [x, y - .117, .138], [w, .812, .017])
    building.block(0x79c2c5, [x, y + .225, .152], [w, .039, .012])
    building.block(frames, [x, y + .313, .159], [w, .047, .035])
    building.block(frames, [x, y, .161], [.043, 1.088, .039])
    building.block(frames, [x, y - .585, .142], [w + .172, .068, .159])
    if (worn) {
      building.block(0x96c5bf, [x + w * .18, y + .038, .154], [.054, .48, .01], [0, 0, -.56])
      building.block(0x96c5bf, [x + w * .23, y + .051, .154], [.018, .408, .01], [0, 0, -.56])
    }
  }
  for (const side of [-1, 1]) {
    const span = (side > 0 ? right : -left) - 1.14
    const n = Math.round(span / 1.58)
    const step = span / n
    for (let i = 0; i < n; i++) {
      const x = side * (1.14 + (i + .5) * step)
      for (let j = 0; j < 2; j++) windowBay(x, j, step - .337)
    }
  }

  // 학교 시계의 표시 시각은 오전 8시 50분으로 고정한다.
  building.post(redEdge, [0, 3.071, .165], .573, .582, .178, 24, [Math.PI / 2, 0, 0])
  building.post(frames, [0, 3.071, .263], .481, .481, .049, 24, [Math.PI / 2, 0, 0])
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6
    building.block(steel, [.403 * Math.sin(a), 3.071 + .403 * Math.cos(a), .297], [.024, .076, .022], [0, 0, -a])
  }
  building.rod(steel, [0, 3.071, .308], [-.266, 3.225, .308], .019)
  building.rod(steel, [0, 3.071, .311], [-.211, 3.053, .311], .024)
  building.ball(rose, [0, 3.071, .318], [.051, .051, .03])
  place(park, building, '학교 본관')
  park.obstacles.push({ x: center, z: SCHOOL_Z - 2.356, w: width, d: 5.092 })
}

export function createPark(style: Style): Scenery {
  return finishBuild(parkParts(style))
}

export function* parkParts(style: Style): Generator<void,Scenery> {
  const park: Scenery = { root: new Group(), occluders: [], obstacles: [], update() {} }
  park.root.name = '그로잉스타즈 산책길 ' + style
  paths(park, style)
  yield
  bridge(park, style)
  yield
  streetFurniture(park, style)
  yield
  fence(park, style)
  yield
  school(park, style)
  return park
}
