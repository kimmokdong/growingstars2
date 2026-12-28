import { Group } from 'three'
import { group, Parts, tau, type V } from './craft.ts'

// 수변 생활 확장용. 카탈로그가 열린 경우에만 읽으며 시연 동네와 충돌 지도는 그대로 둔다.
const ink = 0x234957, white = 0xfff7d8, mint = 0x48ab99, jade = 0x207776
const brass = 0xf3b04a, coral = 0xeb5540, silver = 0xb0d0ce

function ring(p: Parts, color: number, center: V, radius: number, thick: number, plane: 'xy' | 'yz') {
  const [x, y, z] = center
  const spot = (i: number): V => {
    const a = tau * i / 8, r = Math.cos(a) * radius
    return [x + (plane === 'xy' ? r : 0), y + Math.sin(a) * radius, z + (plane === 'yz' ? r : 0)]
  }
  for (let i = 0; i < 8; i++) p.rod(color, spot(i), spot(i + 1), thick, 5)
}

export function float(p: Parts, at: V = [0, 0, 0], scale = 1) {
  const [x, y, z] = at
  const spot = (v: number): V => [x, y + v * scale, z]
  const band = (c: number, dy: number, radius: number, h: number, n = 10) =>
    p.post(c, spot(dy), radius * scale, h * scale, n)
  ring(p, ink, spot(.011), .0085 * scale, .0025 * scale, 'xy')
  band(ink, .04, .0045, .041)
  p.orb(coral, spot(.09), [.034 * scale, .058 * scale, .034 * scale])
  p.orb(white, spot(.074), [.035 * scale, .037 * scale, .035 * scale])
  band(ink, .089, .0346, .006)
  band(brass, .093, .0346, .004)
  band(ink, .169, .005, .071)
  band(0xa9d950, .164, .0057, .017)
  band(0xffde51, .187, .0062, .019)
  band(coral, .21, .0066, .018)
  p.orb(coral, spot(.224), [.009 * scale, .012 * scale, .009 * scale])
}

export const handGrip: V = [.064, .215, 0]
export const lineGuide: V = [.699, 1.539, 0]
export function fishingRod(p: Parts) {
  const onGrip = (d: number): V => [.304762 * d, .005 + d, 0]
  p.rod(ink, onGrip(0), onGrip(.387), .022, 10)
  p.rod(0xb77639, onGrip(.014), onGrip(.327), .026, 10)
  for (let i = 0; i < 7; i++) {
    const h = .019 + i * .044
    p.rod(i % 2 ? 0xe8b772 : 0xe0a467, onGrip(h), onGrip(h + .039), .0265, 10)
  }
  for (const h of [.01, .098, .315, .365]) p.rod(brass, onGrip(h), onGrip(h + .014), .027)
  p.rod(ink, onGrip(.332), [.185, .316, 0], .014)
  const spindle = (height: number, radius: number, depth: number, color: number) =>
    p.post(color, [.178, .318, height], radius, depth, 12, [Math.PI / 2, 0, 0])
  spindle(0, .064, .07, mint)
  for (const side of [-1, 1]) {
    spindle(side * .038, .072, .013, ink)
    spindle(side * .046, .058, .009, brass)
    spindle(side * .053, .039, .008, jade)
    spindle(side * .061, .016, .014, silver)
  }
  p.rod(ink, [.178, .318, .07], [.214, .338, .073], .009)
  p.rod(ink, [.214, .338, .071], [.214, .338, .116], .012)
  const points: V[] = [onGrip(.365), [.19, .611, 0], [.28, .86, 0], [.384, 1.113, 0], [.515, 1.357, 0], [.688, 1.554, 0]]
  let prev: V = [.227, .346, 0]
  for (let i = 0; i < 5; i++) {
    const a = points[i], b = points[i + 1], r = .016 - i * .00235
    p.rod(i % 2 ? jade : 0x2f6a71, a, b, r)
    const wrap: V = [b[0] * .903 + a[0] * .097, b[1] * .903 + a[1] * .097, 0]
    p.rod(i % 2 ? coral : brass, wrap, b, r + .0025, 8)
    const eye: V = i === 4 ? lineGuide : [b[0] + .032 - .0028 * i, b[1] - .015, 0]
    p.rod(silver, wrap, eye, .004)
    ring(p, brass, eye, .015 - i * .0014, .0036, 'yz')
    p.rod(0x8bb9bb, prev, eye, .0017, 4)
    prev = eye
  }
  p.rod(0x8bb9bb, lineGuide, [lineGuide[0], .964, 0], .0017, 4)
  float(p, [lineGuide[0], .773, 0], .838)
}

// 걸어갈 때는 경첩을 접고, 바닥에 두면 안쪽의 미끼를 보여준다.
function lid(parent: Group) {
  const hinge = group(parent, 'lid', [0, .15, -.132])
  hinge.rotation.x = -.263
  const p = new Parts()
  p.box(jade, [0, .13, -.021], [.443, .285, .031], 'metal')
  p.box(mint, [0, .13, -.008], [.418, .259, .014])
  p.box(ink, [0, .13, -.002], [.366, .198, .008])
  p.box(white, [0, .13, .002], [.352, .18, .007])
  for (const side of [-1, 1]) {
    p.box(jade, [side * .216, .131, .007], [.014, .277, .041])
    p.box(jade, [0, .131 + side * .133, .007], [.436, .011, .041])
    const z = side > 0 ? .007 : -.038
    p.orb(side > 0 ? mint : white, [-.017 * side, .13, z], [.085, .046, .012])
    p.face(side > 0 ? jade : brass, [.057 * side, .13, z], [.108 * side, .086, z], [.108 * side, .174, z])
    p.orb(ink, [-.061 * side, .143, z + side * .011], [.009, .008, .006])
  }
  p.mesh(hinge, '물고기 문양과 뚜껑')
}

export function baitBox(root: Group, p: Parts) {
  p.slab(mint, jade, [0, .042, .004], [.446, .084, .286], .019)
  p.slab(white, 0xffd483, [0, .087, .004], [.436, .013, .274], .017)
  lid(root)
  p.rod(ink, [-.202, .15, -.132], [.202, .15, -.132], .014, 8)
  for (const side of [-1, 1]) {
    p.box(ink, [side * .177, .11, -.13], [.044, .079, .017])
    p.box(brass, [side * .146, .095, .149], [.047, .1, .022])
    p.box(ink, [side * .146, .066, .161], [.024, .009, .006])
    p.box(white, [side * .205, .108, .008], [.014, .049, .254])
  }
  for (const z of [-.105, .009, .129]) p.box(white, [0, .108, z], [.409, .045, .008])
  p.box(white, [-.016, .107, .01], [.01, .047, .236])
  for (let i = 0; i < 2; i++) {
    const h = -.059 + i * .119
    for (let j = 0; j < 3; j++) {
      const x = -.158 + j * .046
      p.orb([coral, brass, mint][(j + i) % 3], [x, .11, h], [.016, .018, .036], [0, .225, 0])
      p.orb(white, [x + .006, .124, h + .014], [.007, .004, .01])
    }
    for (const side of [-1, 1]) {
      const x = .092 + side * .046
      p.post(ink, [x, .1, h], .041, .011)
      p.post(i ? 0xf19d48 : 0x58aea0, [x, .119, h], .035, .028)
      p.post(white, [x, .135, h], .04, .009)
      p.post(i ? 0xffbd5f : 0x73bdae, [x, .142, h], .023, .008)
    }
  }
  p.rod(ink, [-.062, .061, .145], [-.062, .061, .198], .009)
  p.rod(ink, [.062, .061, .145], [.062, .061, .198], .009)
  p.rod(brass, [-.069, .061, .198], [.069, .061, .198], .012, 8)
}

export function foldingBucket(p: Parts) {
  // 텅 빈 속도 보이도록 바깥 주름과 안쪽 벽을 한 단면에서 각각 만든다.
  const outline = [
    [.122, .011, ink], [.128, .03, 0x94dac6], [.141, .071, 0x46a493],
    [.134, .082, mint], [.151, .126, jade], [.144, .138, 0x96dfce],
    [.158, .183, mint], [.152, .195, ink], [.167, .226, jade],
    [.172, .233, white], [.172, .253, 0xffdf8b], [.15, .253, jade],
    [.109, .012, ink],
  ]
  const rim = (i: number, j: number): V => {
    const [r, y] = outline[i], a = tau * j / 16
    return [r * Math.cos(a), y, r * Math.sin(a)]
  }
  for (let i = 0; i < outline.length - 1; i++) for (let j = 0; j < 16; j++) {
    p.face(outline[i][2], rim(i, j), rim(i + 1, j), rim(i + 1, j + 1), rim(i, j + 1))
  }
  p.post(0x337d77, [0, .009, 0], .123, .018, 16)
  for (const side of [-1, 1]) {
    p.post(ink, [.169 * side, .224, 0], .024, .035, 10, [0, 0, Math.PI / 2])
    p.post(brass, [.186 * side, .224, 0], .014, .012, 10, [0, 0, Math.PI / 2])
  }
  const arc = (i: number): V => {
    const a = i * tau / 24
    return [.179 * Math.cos(a), .226 + .182 * Math.sin(a), -.052 * Math.sin(a)]
  }
  for (let i = 0; i < 12; i++) p.rod(ink, arc(i), arc(i + 1), .006)
  p.rod(brass, [-.076, .397, -.05], [.076, .397, -.05], .017, 8)
  for (const side of [-1, 1]) p.rod(coral, [.067 * side, .397, -.05], [.073 * side, .397, -.05], .018)
}
