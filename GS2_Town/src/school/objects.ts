import { Group } from 'three'
import { createBug } from '../field/bugs/model.ts'
import { isSpecies, species } from '../field/shared/bugs.ts'
import {wildModel} from '../field/wildModel.ts'
import { allFish as fishBook, type FishInfo } from '../river/species.ts'
import { art, panel, Parts, tau, text, type V } from './craft.ts'

export const souvenirLabels: Record<string, string> = {
  life: '곤충 장식', explore: '동네 엽서', quest: '완주 배지', battle: '방해꾼 모형', fish: '물결 유리병',
  plant: '작은 화분', books: '문고본', star: '별 트로피',
}

export function plant(p: Parts, x: number, y: number, z: number, s: number, pot = 0xe59658, seed = 0) {
  p.post(pot, [x, y + .113 * s, z], .144 * s, .226 * s, 10)
  p.post(0xffdba5, [x, y + .214 * s, z], .158 * s, .053 * s, 10)
  p.post(0x623e2d, [x, y + .242 * s, z], .126 * s, .013 * s)
  for (let k = 0; k < 7; k++) {
    const a = 2.39 * k + seed, m = .045 + .019 * k
    const l = Math.cos(a) * m, r = Math.sin(a) * m, h = .51 - .02 * k
    const tip: V = [x + l * s, y + h * s, z + r * s]
    p.rod(0x407e54, [x, y + .235 * s, z], tip, .009 * s, 4)
    p.orb([0x9ac560, 0x5aa578, 0x79b45b, 0x348970][k % 4], tip, [.085 * s, .126 * s, .052 * s], [1.1 * Math.sin(a), a, -1.08 * Math.cos(a)])
  }
}

function star(p: Parts, x: number, y: number, z: number, r: number, face: number, edge: number) {
  const rim = (i: number, front: boolean): V => {
    const a = Math.PI * i / 5, radius = i % 2 ? .51 * r : r
    return [x + Math.sin(a) * radius, y + Math.cos(a) * radius, z + (front ? 1 : -1) * r * .14]
  }
  for (let i = 0; i < 10; i++) {
    const a = rim(i, true), b = rim(i + 1, true), c = rim(i, false), d = rim(i + 1, false)
    p.face(face, [x, y, z + r * .45], b, a)
    p.face(face, [x, y, z - r * .43], c, d)
    p.face(edge, a, b, d, c)
  }
}

function frame(root: Group, p: Parts, photo?: string, accent?: number) {
  p.slab(0xc08552, 0x865a45, [0, .015, 0], [.22, .027, .105], .009)
  p.box(accent ?? 0xe1a068, [0, .106, 0], [.288, .195, .023])
  p.box(0xfffae8, [0, .108, .013], [.278, .181, .01])
  const map = art(256, 144, ctx => {
    ctx.fillStyle = '#83d2e8'
    ctx.fillRect(0, 0, 256, 144)
    ctx.fillStyle = '#ffd766'
    ctx.beginPath()
    ctx.arc(200, 34, 19, 0, tau)
    ctx.fill()
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ['#43887f', '#6aac8b', '#7eba77', '#a3cc64'][i]
      ctx.beginPath()
      ctx.arc(20 + 73 * i, 156 + i * 5, 95, Math.PI, tau)
      ctx.fill()
    }
    text(ctx, '우리 동네', 126, 106, 26, '#ffffff')
  })
  const picture = panel(root, '풍경 인화면', [0, .119, .019], [.246, .138], map)
  // 촬영 결과는 세션에 들어온 로컬 이미지로만 반영한다. 외부 주소는 읽지 않는다.
  if (map && typeof Image !== 'undefined' && photo && /^data:image\/(jpeg|webp|png);base64,/.test(photo)) {
    const image = new Image()
    map.addEventListener('dispose', () => { image.onload = null })
    image.onload = () => {
      if (!root.children.includes(picture)) return
      const canvas = map.image as HTMLCanvasElement
      const k = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight)
      const w = image.naturalWidth * k, h = image.naturalHeight * k
      canvas.getContext('2d')?.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
      map.needsUpdate = true
      root.userData.onPhotoReady?.()
    }
    image.src = photo
  }
}

// 선택한 작품은 다른 자리로 옮겨도 고유한 무늬를 유지한다. 전부 받침과 한 메시로 굽는다.
const brass = 0xffc73a, navy = 0x282440, ivory = 0xfff4dc, green = 0x12887d, scarlet = 0xee5040
const front: V = [Math.PI / 2, 0, 0]

function tinyEyes(p: Parts, gap: number, y: number, z: number, radius: number, x = 0) {
  for (const s of [-1, 1]) {
    const cx = x + s * gap
    p.post(navy, [cx, y, z], radius, .005, 10, front)
    p.gem(0xfffcf1, [cx - radius * .26, y + radius * .286, z + .0032], [radius * .336, radius * .35, .0019])
  }
}

// 유색 유리의 수면 한 줄만 구부리고 나머지는 불투명 면으로 이어 저렴하게 반짝임을 표현한다.
function waveGlass(p: Parts, fish: FishInfo) {
  const palette = (hex: string) => Number.parseInt(hex.slice(1), 16)
  const back = palette(fish.back), fin = palette(fish.fin), hue = palette(fish.hue)
  const belly = palette(fish.belly), spot = palette(fish.spot)
  const sunny = fish.id === 'sunny', loach = fish.id === 'loach'
  const water = {
    silver: [0x28508c, 0x3068a4, 0x367db7, 0x468bc5, 0x53aed8],
    sunny: [0x1f7c9f, 0x2087a8, 0x2492ae, 0x31a5be, 0x35b9c6],
    loach: [0x175671, 0x246d7a, 0x268583, 0x429c91, 0x64b7a4],
    koi: [0x2b4383, 0x364b92, 0x405ca3, 0x536db7, 0x7b9ad7],
  }[fish.waterway ? 'silver' : fish.id as 'silver'|'sunny'|'loach'|'koi']
  const rows = [
    [.043, .034, water[0]], [.051, .059, water[1]], [.069, .077, water[2]],
    [.101, .098, water[3]], [.137, .105, water[4]], [.18, .095, 0x9ff5eb],
    [.185, .093, 0x7cd8e8], [.21, .075, 0x99dfeb], [.233, .043, 0xa7e6ec],
  ]
  const glass = (j: number, i: number): V => {
    const [h, r] = rows[j], a = i * tau / 16
    return [r * Math.sin(a), h + (j === 5 || j === 6 ? .006 * Math.sin(3 * a) : 0), r * Math.cos(a)]
  }
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < 16; i++) {
    p.face(rows[j][2], glass(j, i), glass(j, i + 1), glass(j + 1, i + 1), glass(j + 1, i))
  }
  p.post(0x74bdc9, [0, .234, 0], .044, .024, 14)
  p.post(0xcbf5ef, [0, .247, 0], .052, .014, 14)
  p.post(0xb46837, [0, .262, 0], .037, .018, 14)
  p.post(0xf0b56c, [0, .273, 0], .04, .013, 14)
  p.post(back, [0, .231, 0], .051, .013, 14)
  p.gem(brass, [0, .228, .053], [.008, .011, .005])
  const surface = (x: number, y: number) => Math.sqrt(Math.max(.001, .105 ** 2 - x * x - (y - .137) ** 2))
  const dot = (c: number, x: number, y: number, rx: number, ry = rx, dz = .006) =>
    p.orb(c, [x, y, surface(x, y) + dz], [rx, ry, .005], [0, x * 10, 0])
  p.orb(0xffffea, [-.056, .194, .067], [.007, .023, .009], [-.66, 0, -.55])
  dot(0xffffef, -.032, .215, .006, .006, .001)
  dot(0xc6fff4, -.061, .166, .006, .006, .002)
  dot(0xebfff7, -.049, .179, .004, .004, .002)
  // 3차원 병의 곡률 위에 몸통·지느러미·수염을 양각으로 새긴다.
  const ry = fish.depth * .127, len = loach ? .057 : .049
  const at = (u: number, v: number): V => {
    const x = -.011 + u * len
    const y = .147 + v * ry + (loach ? .004 * Math.cos(u * 4.5) : .003 * u)
    return [x, y, surface(x, y) + .003]
  }
  const stripes = [-1, -.538, .512, 1], colors = [belly, hue, back]
  const body = (i: number, j: number) => {
    const u = i / 5 - 1, r = Math.sqrt(Math.max(0, 1 - u * u)) * (1 - u * .191) + .034
    return at(u, r * stripes[j])
  }
  const edge = (c: number, a: V, b: V) =>
    p.face(c, a, [a[0], a[1], a[2] - .012], [b[0], b[1], b[2] - .012], b)
  for (let i = 0; i < 10; i++) for (let j = 0; j < 3; j++) {
    const a = body(i, j), b = body(i + 1, j), c = body(i + 1, j + 1), d = body(i, j + 1)
    p.face(colors[j], a, b, c, d)
    if (!i) edge(colors[j], d, a)
    if (i === 9) edge(colors[j], b, c)
    if (!j) edge(belly, a, b)
    if (j === 2) edge(back, c, d)
  }
  const lift = sunny ? .754 : .958
  p.face(fin, at(.791, .137), at(1.122, -.095), at(1.29, .37), at(.99, .26))
  for (const s of [-1, 1]) {
    const z = at(1.251, s * lift * .462)
    p.orb(fin, z, [.022, ry * .374, .006], [0, .591, s * .492])
  }
  if (loach) {
    for (let i = 0; i < 4; i++) {
      const [x, y] = at(-.262 + i * .262, .022)
      dot(spot, x, y, .004, .003)
    }
    for (const h of [-.773, .34]) p.rod(spot, at(-.91, -.136), at(-1.199, h), .0015, 4)
  } else if (fish.id === 'koi') {
    for (const [u, v, r] of [[-.308, .26, .011], [.122, -.13, .008], [.527, .34, .006]]) {
      const [x, y] = at(u, v)
      dot(spot, x, y, r, r * .891)
    }
    const [x, y, z] = at(1.26, .081)
    star(p, x, y, z + .009, .008, 0xffe256, 0xdb8321)
  } else if (sunny) {
    dot(spot, -.022, .15, .011)
    dot(0xf28542, -.034, .142, .006)
  } else {
    for (let i = 0; i < 5; i++) dot(spot, -.024 + i * .012, .144 + i * .0014, .0038)
  }
  const [x, y] = at(-.642, .163)
  dot(navy, x, y, .0068, .0068, .008)
  dot(0xffffed, x - .0017, y + .0018, .002, .002, .01)
}

// 전시판의 지름은 28.4cm다. 캐릭터별 특징이 다른 실루엣을 이 안에 축약한다.
function eraserPrize(p: Parts) {
  const rose = 0xffaba0
  for (const s of [-1, 1]) {
    p.orb(ivory, [s * .033, .062, .013], [.029, .018, .038])
    p.orb(ivory, [s * .068, .098, .016], [.021, .019, .024])
    const a: V = [s * .029, .19, -.012], b: V = [s * .052, .256, -.012]
    p.rod(ivory, a, b, .018, 8)
    p.orb(rose, [s * .043, .23, .004], [.009, .021, .004], [0, 0, -s * .32])
    p.rod(scarlet, [s * .048, .248, -.012], b, .019, 8)
    p.orb(rose, b, [.0185, .019, .018])
  }
  p.slab(green, green, [0, .094, 0], [.126, .053, .099], .016)
  p.slab(0x85efcd, 0x85efcd, [0, .114, 0], [.128, .006, .1], .017)
  p.post(navy, [0, .092, .05], .017, .004, 10, front)
  star(p, 0, .092, .054, .013, brass, 0xe18636)
  p.slab(ivory, ivory, [0, .15, 0], [.145, .072, .116], .02)
  p.slab(scarlet, scarlet, [0, .186, 0], [.149, .007, .118], .021)
  p.slab(rose, rose, [0, .2, 0], [.145, .021, .116], .02)
  p.slab(rose, rose, [0, .212, 0], [.132, .006, .107], .018)
  tinyEyes(p, .028, .159, .059, .012)
  for (const s of [-1, 1]) {
    p.orb(0xfd8b7b, [s * .046, .141, .058], [.009, .005, .003])
    p.rod(navy, [s * .023, .175, .059], [s * .034, .177, .059], .002, 4)
  }
  p.gem(0x843640, [0, .144, .059], [.007, .005, .005])
  p.box(0x843640, [0, .135, .059], [.011, .011, .004])
  p.box(0xfffcf3, [0, .137, .061], [.008, .006, .002])
  p.orb(ivory, [0, .087, -.052], [.019, .018, .018])
}

function inkPrize(p: Parts) {
  const cyan = 0x77e3f5, grape = 0x6253b8
  p.orb(0x3babc3, [0, .074, .006], [.09, .032, .134])
  p.orb(0x4e50a9, [0, .105, .009], [.08, .041, .112])
  p.slab(0x5b9bce, 0x5950b8, [0, .151, -.037], [.167, .086, .146], .036)
  p.slab(cyan, cyan, [0, .187, -.037], [.169, .006, .148], .037)
  p.slab(0x68bbde, 0x68bbde, [0, .203, -.037], [.167, .026, .146], .036)
  p.slab(cyan, cyan, [0, .22, -.037], [.145, .012, .121], .029)
  p.post(0x38608b, [0, .233, -.037], .053, .019, 12)
  p.post(brass, [0, .237, -.037], .054, .006, 12)
  p.post(0xce8a4e, [0, .253, -.037], .039, .026, 10)
  p.post(0xffc584, [0, .267, -.037], .041, .006, 10)
  p.orb(0x8b78d9, [0, .141, .077], [.075, .058, .05])
  for (const s of [-1, 1]) {
    p.rod(grape, [s * .03, .17, .079], [s * .049, .221, .078], .005)
    p.orb(cyan, [s * .049, .221, .078], [.013, .014, .012])
    p.post(ivory, [s * .083, .157, -.037], .039, .008, 12, [0, 0, Math.PI / 2])
    const curl = (i: number): V => {
      const a = i * .706, r = .003 + i * .00189
      return [s * .087, .157 + r * Math.cos(a), -.037 + s * r * Math.sin(a)]
    }
    for (let i = 0; i < 14; i++) p.rod(grape, curl(i), curl(i + 1), .0027, 4)
    p.orb(0xff95a7, [s * .042, .135, .112], [.01, .004, .004])
  }
  tinyEyes(p, .027, .15, .121, .012)
  p.post(cyan, [0, .128, .126], .019, .013, 12, front)
  p.post(navy, [0, .128, .134], .012, .004, 10, front)
}

function clipPrize(p: Parts) {
  const steel = 0xcee6f4, orange = 0xfd783b
  function handle(x: number, y: number, z: number, w: number) {
    for (const s of [-1, 1]) p.rod(steel, [x + s * w, y, z], [x + s * w * .62, y + w * 1.18, z - .014], .004)
    p.rod(steel, [x - w * .62, y + w * 1.18, z - .014], [x + w * .62, y + w * 1.18, z - .014], .004)
  }
  p.slab(navy, navy, [0, .115, 0], [.145, .04, .12], .026)
  p.slab(orange, scarlet, [0, .164, 0], [.153, .072, .124], .028)
  p.slab(orange, orange, [0, .207, 0], [.133, .016, .106], .022)
  handle(0, .206, -.013, .039)
  p.orb(ivory, [0, .134, .059], [.047, .021, .012])
  p.orb(navy, [0, .136, .072], [.014, .008, .003])
  tinyEyes(p, .027, .168, .064, .014)
  for (const s of [-1, 1]) {
    p.rod(navy, [s * .017, .186, .063], [s * .038, .193, .063], .003, 4)
    for (const k of [-1, 0, 1]) {
      p.rod(navy, [s * .045, .107, .036 * k], [s * .061, .053, .036 * k], .01)
      p.gem(orange, [s * .056, .079, .036 * k], [.015, .015, .014])
      p.gem(scarlet, [s * .061, .055, .036 * k], [.016, .014, .019])
    }
    p.rod(navy, [s * .067, .147, .024], [s * .106, .183, .052], .019)
    p.slab(navy, navy, [s * .105, .184, .057], [.061, .056, .063], .009)
    p.post(brass, [s * .135, .184, .066], .011, .007, 8, [0, 0, Math.PI / 2])
    handle(s * .105, .206, .051, .022)
    for (const d of [-1, 1]) {
      const tilt: V = [-d * .25, 0, s * .124]
      p.box(d > 0 ? scarlet : orange, [s * .105, .184 + d * .027, .093], [.057, .023, .058], tilt)
      p.box(navy, [s * .105, .184 + d * .019, .112], [.058, .007, .021], tilt)
    }
  }
}

function owlPrize(p: Parts) {
  const body = 0x304270
  p.orb(body, [0, .119, 0], [.067, .069, .055])
  p.orb(0xffe5ba, [0, .101, .036], [.046, .046, .027])
  for (const s of [-1, 1]) {
    p.orb(brass, [s * .027, .056, .024], [.022, .011, .024])
    p.box(green, [s * .086, .142, -.015], [.09, .085, .018], [0, 0, -s * .431])
    star(p, s * .086, .142, -.025, .019, brass, 0xcb8e2c)
    p.box(0xffdc87, [s * .086, .143, -.003], [.083, .078, .013], [0, 0, -s * .431])
    p.box(ivory, [s * .081, .149, .007], [.074, .068, .01], [0, 0, -s * .314])
    for (let i = 0; i < 3; i++) {
      p.box(i ? 0xbb8842 : green, [s * (.087 - .003 * i), .163 - i * .012, .014], [.04, .003, .003], [0, 0, -s * .314])
    }
  }
  p.post(0x087777, [0, .143, .004], .069, .026, 12)
  star(p, 0, .142, .074, .016, brass, 0xe28c2e)
  p.orb(body, [0, .195, .004], [.084, .058, .063])
  p.slab(green, 0x087777, [0, .252, .004], [.09, .023, .067], .01)
  p.slab(ivory, ivory, [0, .253, .008], [.091, .01, .068], .01)
  for (const s of [-1, 1]) {
    p.gem(navy, [s * .061, .235, 0], [.016, .038, .018], [0, 0, -s * .521])
    p.orb(ivory, [s * .027, .191, .045], [.039, .039, .023])
    p.post(brass, [s * .027, .193, .068], .027, .006, 12, front)
    p.post(0xd48127, [s * .027, .193, .071], .022, .004, 12, front)
    p.rod(ivory, [s * .006, .219, .064], [s * .061, .239, .04], .007, 6)
  }
  tinyEyes(p, .027, .194, .074, .017)
  p.gem(brass, [0, .176, .073], [.013, .017, .016])
}

function rulerPrize(p: Parts) {
  const mint = 0x5cca8b, lime = 0xcef080, pine = 0x19775f
  p.orb(pine, [-.004, .103, -.016], [.064, .044, .087])
  p.orb(mint, [-.004, .12, -.016], [.061, .045, .083])
  for (const s of [-1, 1]) for (const k of [-1, 1]) {
    p.rod(pine, [s * .037, .11, k * .041], [s * .051, .056, k * .041], .016)
    p.orb(mint, [s * .051, .059, k * .041], [.025, .014, .024])
  }
  p.orb(mint, [-.031, .168, .043], [.083, .063, .069])
  p.orb(lime, [-.031, .149, .086], [.068, .037, .049])
  for (const s of [-1, 1]) {
    p.orb(pine, [-.031 + s * .041, .196, .073], [.037, .039, .034])
    p.post(ivory, [-.031 + s * .041, .196, .106], .024, .009, 12, front)
    p.gem(pine, [-.031 + s * .013, .157, .133], [.004, .003, .003])
    p.rod(pine, [-.031, .14, .133], [-.031 + s * .018, .144, .128], .0018, 5)
  }
  tinyEyes(p, .041, .196, .111, .017, -.031)
  for (let i = 0; i < 3; i++) p.orb(i % 2 ? 0xff8e2d : brass, [-.031, .223 - i * .009, .023 - i * .021], [.012, .021, .016])
  p.post(navy, [.08, .152, -.036], .061, .078, 14, front)
  p.post(brass, [.08, .152, -.036], .063, .021, 14, front)
  for (let i = 0; i < 14; i++) {
    const a = (i + .5) * tau / 14
    p.box(navy, [.08 + .0613 * Math.sin(a), .152 + .0613 * Math.cos(a), -.032], [.004, .002, i % 2 ? .006 : .011], [0, 0, -a])
  }
  p.post(green, [.08, .152, .004], .051, .007, 14, front)
  p.post(brass, [.08, .152, .008], .042, .005, 14, front)
  p.post(pine, [.08, .152, .011], .036, .004, 14, front)
  star(p, .08, .152, .015, .027, brass, 0xe28728)
  p.box(0xd0e7f1, [.135, .117, -.036], [.012, .031, .039], [0, 0, .249])
}

// 전시대에 같은 종류가 반복돼도 원래 실루엣은 남기고 날개, 테두리, 리본 등의 색을 달리한다.
const details = [0xe46b64, 0x4585ca, 0x41a979, 0xed9652, 0x8f6bcd, 0x3fa8a9, 0xce608d, 0xc78c38, 0x4190b4, 0x64a34e, 0xb16376]
export function souvenir(item: string, photo?: string, variant = 0, featured?: string, lite = false): Group {
  const root = new Group()
  root.name = souvenirLabels[item] || '별 장식'
  const accent = variant > 0 && !(item === 'battle' && featured === 'battle') ? details[(variant - 1) % details.length] : undefined
  const fish = item === 'fish' && featured ? fishBook.find(f => f.id === featured) : undefined
  const p = new Parts(lite?'play':'full')
  if(lite&&item!=='explore'&&item!=='books'){
    // 책상 위의 작은 모형. 전시실과 내 책상에서는 아래의 원래 조형을 사용한다.
    deskSouvenir(p,item,featured,fish)
  }else if (item === 'plant') {
    plant(p, 0, 0, 0, .435, 0xffa55c)
  } else if (item === 'books') {
    for (let i = 0; i < 3; i++) {
      const y = i * .041, a = i * .16
      p.box([0x408aa5, 0xe47152, 0xffcc53][i], [0, y + .02, 0], [.211, .039, .153], [0, a, 0])
      p.box(0xfff4d8, [.003, y + .02, .006], [.209, .026, .157], [0, a, 0])
    }
    if(lite){
      p.top(0xc76846,[.011,.1242,.003],.118,.053)
      p.top(0xfff6dc,[.011,.1258,.003],.103,.037)
      p.top(0x507b71,[.011,.127,.003],.063,.007)
    }else{
      p.box(0xc76846, [.011, .1232, .003], [.118, .002, .053], [0, .32, 0])
      p.box(0xfff6dc, [.011, .1248, .003], [.103, .002, .037], [0, .32, 0])
      p.box(0x507b71, [.011, .126, .003], [.063, .002, .007], [0, .32, 0])
    }
  } else if (item === 'explore') frame(root, p, photo, accent)
  else {
    p.post(0x865134, [0, .014, 0], .097, .028, 12)
    p.post(0xffcf61, [0, .032, 0], .093, .014, 12)
    p.post(item === 'life' ? 0x388c8a : item === 'battle' ? 0x6b397d : 0xc87738, [0, .041, 0], .081, .007, 12)
    p.post(0xffd778, [0, .045, 0], .068, .004, 12)
    if (item === 'life' && isSpecies(featured)) {
      const model = createBug(featured, species[featured].mm)
      p.rod(0xd59d4d, [0,.045,0], [0,.145,0], .007)
      model.root.position.y = .15
      model.root.rotation.set(.68, Math.PI, 0)
      model.root.scale.setScalar(.55)
      model.pose({t:0,mode:'rest'})
      root.add(model.root)
    } else if (item === 'life') {
      p.rod(0xc28c44, [0, .025, 0], [0, .153, 0], .007)
      for (const side of [-1, 1]) {
        const a = [-.18, side * .36, side * -.838] as V
        p.orb(0x304f79, [side * .072, .191, -.006], [.057, .092, .019], a)
        p.orb(accent ?? 0x45c6ee, [side * .066, .192, .006], [.042, .07, .018], a)
        p.orb(0x325087, [side * .059, .119, 0], [.052, .044, .015], [0, side * .43, side * -.22])
        p.orb(accent ?? 0x599eee, [side * .057, .12, .011], [.036, .03, .012])
        p.orb(0xffc85b, [side * .063, .115, .022], [.014, .012, .005])
        for (const [u, v, w] of [[.059, .232, .011], [.092, .221, .002], [.108, .192, -.002]]) {
          p.gem(0xfffddb, [u * side, v, w + .012], [.009, .01, .006])
        }
        p.rod(0x344563, [0, .192, .023], [side * .025, .257, .014], .003, 4)
        p.orb(0xffef87, [side * .03, .259, .014], [.009, .009, .009])
      }
      p.orb(0x213d62, [0, .152, .025], [.016, .064, .017])
    } else if (fish) {
      if (fish.waterway) {
        const model = wildModel(fish.id,fish.name,.183,true)
        model.root.position.y=.17
        model.root.rotation.y=1.2
        root.add(model.root)
        p.rod(0xd59d4d, [0,.045,0], [0,.17,0], .007)
      } else waveGlass(p, fish)
    } else if (item === 'fish') {
      // 유리 표면의 반짝임과 물결·금붕어를 불투명한 한 묶음으로 굽는다.
      p.orb(0x95e6ee, [0, .14, 0], [.104, .105, .104])
      p.post(0x74bdc9, [0, .23, 0], .042, .04, 14)
      p.post(0xcbf5ef, [0, .247, 0], .052, .014, 14)
      p.post(0xb46837, [0, .262, 0], .037, .018, 14)
      p.post(0xf0b56c, [0, .273, 0], .04, .013, 14)
      p.orb(0x218eaa, [0, .12, 0], [.102, .077, .102])
      p.orb(0x34baca, [0, .14, 0], [.105, .052, .105], [0, 0, .13])
      p.orb(0xfbfde1, [-.056, .194, .066], [.009, .021, .009], [-.66, 0, -.55])
      p.orb(0xffffef, [-.032, .217, .065], [.006, .006, .006])
      p.orb(0xff962e, [-.007, .13, .097], [.047, .028, .014], [0, 0, .17])
      p.orb(0xffedb6, [-.011, .12, .104], [.034, .015, .006])
      p.orb(0x344248, [-.031, .136, .11], [.006, .006, .004])
      for (const side of [-1, 1]) {
        p.gem(0xff722c, [.047, .14 + side * .012, .09], [.022, .012, .008], [0, .4, side * .7])
        p.orb(0xbaf6ee, [-.058 + side * .008, .158 + side * .012, .084], [.006, .006, .004])
      }
    } else if (item === 'battle' && featured === 'arena1') eraserPrize(p)
    else if (item === 'battle' && featured === 'arena2') inkPrize(p)
    else if (item === 'battle' && featured === 'arena3') clipPrize(p)
    else if (item === 'battle' && featured === 'arena4') owlPrize(p)
    else if (item === 'battle' && featured === 'arena5') rulerPrize(p)
    else if (item === 'battle') {
      p.post(0x885192, [0, .073, 0], .016, .08)
      p.gem(accent ?? 0x8c4ead, [0, .151, 0], [.113, .108, .11], [.2, .4, .1])
      for (const side of [-1, 1]) {
        p.gem(0xbd75df, [side * .112, .121, .012], [.043, .04, .046])
        p.orb(0x3f2058, [side * .039, .162, .086], [.039, .023, .013], [0, 0, side * .45])
        p.orb(0xffdf34, [side * .039, .161, .096], [.029, .014, .011], [0, 0, side * .45])
        p.gem(0xfff6c4, [side * .051, .168, .106], [.007, .006, .004])
        p.gem(0xc78fe2, [side * .066, .226, -.012], [.036, .046, .037], [.1, 0, -side * .5])
      }
    } else {
      p.post(0xde9e39, [0, .081, 0], .014, .094)
      if (item === 'quest') {
        for (const side of [-1, 1]) p.box(accent ?? 0xd54e47, [side * .062, .091, -.011], [.049, .106, .014], [0, 0, side * .349])
        p.post(0xe59624, [0, .166, 0], .099, .025, 14, [Math.PI / 2, 0, 0])
        p.post(0xffd868, [0, .166, .014], .093, .012, 18, [Math.PI / 2, 0, 0])
        p.post(accent ?? 0x25968e, [0, .166, .022], .081, .01, 18, [Math.PI / 2, 0, 0])
        star(p, 0, .166, .036, .064, 0xffe55f, 0xffb231)
        for (let j = 0; j < 10; j++) {
          const a = j * tau / 10
          p.gem(0xfff6b1, [Math.sin(a) * .072, .166 + Math.cos(a) * .072, .028], [.005, .005, .003])
        }
      } else star(p, 0, .163, 0, .118, 0xffdd51, 0xf9992c)
    }
  }
  p.mesh(root, root.name + ' · 조형', false)
  return root
}

function deskSouvenir(p:Parts,item:string,featured?:string,fish?:FishInfo){
  if(item==='plant'){
    p.post(0xffa55c,[0,.052,0],.067,.104)
    p.disc(0x623e2d,[0,.107,0],.056,6)
    for(let i=0;i<6;i++){
      const a=i*2.39
      p.bud([0x9ac560,0x5aa578,0x79b45b,0x348970][i%4],[.046*Math.sin(a),.178, .046*Math.cos(a)],
        [.038,.069,.028],[.76*Math.cos(a),a,-.76*Math.sin(a)])
    }
    return
  }
  p.post(0x865134,[0,.018,0],.097,.036,6)
  p.disc(0xffcf61,[0,.038,0],.095,8)
  p.rod(0xde9e39,[0,.036,0],[0,.155,0],.01)
  if(item==='fish'){
    const hue=fish?parseInt(fish.hue.slice(1),16):0xff962e
    if(!fish?.waterway){
      p.orb(0x75cfdc,[0,.139,0],[.107,.104,.107])
      p.post(0xf0b56c,[0,.25,0],.046,.05,5)
    }
    const z=fish?.waterway?0:.097
    p.bud(hue,[-.008,.15,z],[.065,.032,.022])
    p.bud(fish?parseInt(fish.fin.slice(1),16):0xff722c,[.056,.15,z],[.024,.032,.012])
  }else if(item==='life'){
    const motion=isSpecies(featured)?species[featured].motion:'fly'
    const fly=motion==='fly',color=fly?(featured==='butterfly'?0xfff5d6:0x45c6ee):motion==='jump'?0x87b345:0x594237
    p.orb(fly?0x213d62:color,[0,.156,0],[fly?.018:.053,.074,.029],[.68,0,0])
    for(const s of [-1,1]){
      if(fly){
        p.bud(color,[s*.067,.192,0],[.061,.088,.024],[0,s*.36,-s*.838])
        p.bud(0x599eee,[s*.059,.119,0],[.052,.044,.015])
      }else for(let j=0;j<3;j++)p.rod(color,[0,.134+j*.022,0],[s*.079,.1+j*.037,.029],.005)
    }
  }else if(item==='battle'){
    // 받침을 뺀 56개 안에 각 전투 기념품의 가장 큰 색면과 윤곽을 남긴다.
    if(featured==='arena1'){
      p.box(green,[0,.094,0],[.126,.053,.099])
      p.box(ivory,[0,.15,0],[.145,.072,.116])
      p.box(0xffaba0,[0,.199,0],[.145,.028,.116])
      for(const s of [-1,1])p.rod(scarlet,[s*.04,.21,0],[s*.053,.266,-.012],.017)
    }else if(featured==='arena2'){
      p.bud(0x4e50a9,[0,.085,0],[.09,.04,.134])
      p.box(0x68bbde,[0,.164,-.037],[.167,.115,.146])
      p.post(0xce8a4e,[0,.244,-.037],.046,.05)
      p.orb(0x8b78d9,[0,.141,.077],[.075,.058,.05])
    }else if(featured==='arena3'){
      p.box(navy,[0,.115,0],[.145,.04,.12])
      p.box(0xfd783b,[0,.172,0],[.153,.088,.124])
      for(const s of [-1,1])p.box(scarlet,[s*.105,.184,.057],[.061,.072,.093])
      p.bud(0xcee6f4,[0,.231,-.013],[.039,.025,.009])
    }else if(featured==='arena4'){
      p.bud(0x304270,[0,.119,0],[.067,.069,.055])
      p.orb(0x304270,[0,.195,.004],[.084,.058,.063])
      for(const s of [-1,1])p.box(ivory,[s*.086,.143,0],[.087,.081,.021],[0,0,-s*.431])
      p.bud(green,[0,.253,0],[.059,.016,.047])
    }else if(featured==='arena5'){
      p.bud(0x19775f,[0,.103,-.016],[.064,.044,.087])
      p.orb(0x5cca8b,[-.031,.168,.043],[.083,.063,.069])
      p.bud(0xcef080,[-.031,.149,.086],[.068,.037,.049])
      p.post(brass,[.08,.152,-.036],.061,.078,6,front)
    }else{
      p.orb(0x8c4ead,[0,.151,0],[.109,.106,.101])
      for(const s of [-1,1]){
        p.bud(0xbd75df,[s*.107,.138,0],[.045,.048,.043])
        p.bud(0xffdf34,[s*.036,.168,.092],[.023,.014,.012])
      }
    }
  }else{
    if(item==='quest')p.post(0xe59624,[0,.166,0],.099,.028,6,[Math.PI/2,0,0])
    star(p,0,.163,item==='quest'?.035:0,item==='quest'?.064:.118,0xffdd51,0xf9992c)
  }
}
