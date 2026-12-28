import { Group } from 'three'
import { group, Parts, sign, type V } from './craft.ts'
import { SHELF, type SchoolData } from './layout.ts'
import { souvenir } from './objects.ts'

type Submission = SchoolData['shares'][number] & { owner?: string }

// 학생 식별자는 중복 필터에만 쓰고, 3D 장면이나 TV의 이름표에 복사하지 않는다.
// 서버가 소유자 정보를 생략한 공개 목록은 이미 정리된 순서대로 사용한다.
export function selectedWorks(rows: Submission[], capacity: 4 | 8 | 12 = 12) {
  const slots: Submission[] = [], seen = new Map<string, number>()
  for (const { owner, item, photo, fish, kind, arena, variant } of rows) {
    const work = { item, photo: item === 'explore' ? photo : undefined, ...(fish ? { fish } : {}),
      ...(arena ? { arena } : {}), ...(kind !== undefined ? { kind } : {}), ...(variant ? { variant } : {}) }
    const key = owner ? JSON.stringify([owner, item]) : undefined
    const previous = key ? seen.get(key) : undefined
    if (previous !== undefined) slots[previous] = work
    else {
      if (key) seen.set(key, slots.length)
      slots.push(work)
    }
  }
  return slots.slice(-capacity)
}

const front = 1.196, lift = .122, edge = .283
export function showSlots(count: number, top = front) {
  const cols = count <= 8 ? 4 : 6
  return Array.from({ length: count }, (_, i) => {
    const rear = count > 4 && i < cols
    const x = (i % cols - (cols - 1) / 2) * (cols === 4 ? .531 : .376)
    return { name: 'display-' + (i + 1),
      xyz: [x, rear ? top + lift : top, rear ? -.112 : count > 4 ? .149 : .065] as V }
  })
}

// 7분할 숫자판. 확대하지 않아도 같은 모형의 자리 번호를 따로 확인할 수 있다.
// 여러 번호를 하나의 정적 메시로 묶어 텍스처와 그리기 호출을 늘리지 않는다.
function numberTag(p: Parts, n: number, x: number, y: number, z: number) {
  const glyphs = ['abcdef', 'bc', 'abdeg', 'abcdg', 'bcfg', 'acdfg', 'acdefg', 'abc', 'abcdefg', 'abcdfg']
  p.box(0xfbe4b5, [x, y, z], [.118, .085, .013])
  p.box([0x1e726d, 0x9e5742, 0x394f78, 0x785383][(n - 1) % 4], [x, y, z + .006], [.105, .074, .011])
  const digits = String(n)
  for (let i = 0; i < digits.length; i++) {
    const center = x + (i - (digits.length - 1) / 2) * .041
    for (const segment of glyphs[Number(digits[i])]) {
      const side = 'bc'.includes(segment) ? 1 : 'ef'.includes(segment) ? -1 : 0
      const h = segment === 'a' ? .025 : segment === 'd' ? -.025 : segment === 'g' ? 0 : 'bf'.includes(segment) ? .0125 : -.0125
      p.box(0xfff8de, [center + side * .014, y + h, z + .013], side ? [.007, .024, .006] : [.03, .007, .006])
    }
  }
}

function place(root: Group, works: Submission[], top: number, redraw?: () => void, sample?: Parts) {
  const p = sample ?? new Parts()
  const slots = showSlots(works.length, top)
  const double = works.length > 4
  const tagged = sample || double || new Set(works.map(s => s.item)).size < works.length
  const variants = new Map<string, number>()
  if (double) {
    p.box(0xce8651, [0, top + lift / 2, -.114], [2.31, lift - .012, .256], 'wood')
    p.box(0xffd090, [0, top + lift - .012, -.114], [2.33, .024, .276], 'wood')
  }
  for (const [i, { item, photo, fish, kind, arena, variant:bug }] of works.entries()) {
    const slot = slots[i]
    const holder = group(root, slot.name, slot.xyz)
    const variant = variants.get(item) ?? 0
    const model = souvenir(item, photo, variant, bug ?? fish ?? arena ?? kind?.toString())
    variants.set(item, variant + 1)
    model.userData.onPhotoReady = redraw
    model.rotation.y = sample ? -.132 : -.351
    model.scale.setScalar(double ? 1.013 : 1.13)
    holder.add(model)
    // 쿼터뷰에서 앞쪽 작품의 몸통 뒤로 번호가 가려지지 않도록 단의 왼쪽에 붙인다.
    const rear = slot.xyz[2] < 0
    const offset = rear ? (works.length > 8 ? -.107 : -.17) : -.096
    if (tagged) numberTag(p, i + 1, slot.xyz[0] + offset, slot.xyz[1] - .046, rear ? .025 : edge + .007)
  }
  if (!sample && p.count) p.mesh(root, '단풍나무 받침과 자리 번호', false)
}

export function exhibition(parent: Group, data: SchoolData, redraw?: () => void) {
  const shelf = group(parent, '우리 반 공동 전시', [SHELF.x, 0, SHELF.z])
  shelf.rotation.y = Math.PI / 2
  place(shelf, selectedWorks(data.shares), front, redraw)
  return shelf
}

export const exhibitTop = .971
// 전시물 자체를 바꿔 끼울 수 있는 교체 견본. 본편 실내에는 고정 배치하지 않는다.
export function displayCabinet(root: Group, p: Parts, count: 4 | 8) {
  const mint = 0x378478, dark = 0x205b55, trim = 0xedb975
  for (const side of [-1, 1]) {
    p.box(dark, [side * 1.059, .069, 0], [.139, .138, .469], 'metal')
    p.box(mint, [side * 1.173, .52, 0], [.074, .832, .558], 'wood')
    p.box(mint, [side * 1.12, 1.295, -.236], [.061, .716, .058], 'metal')
  }
  p.box(0xecce99, [0, .534, -.249], [2.31, .758, .05], 'wood')
  p.box(dark, [0, .156, 0], [2.29, .087, .513], 'metal')
  p.box(trim, [0, .524, 0], [2.297, .041, .493], 'wood')
  p.slab(trim, 0xb77644, [0, exhibitTop - .041, 0], [2.45, .082, .575], .038, 'wood')
  // 아래 두 단에는 관찰 기록용 색 파일과 학급 도감이 들어간다.
  for (let k = 0; k < 4; k++) {
    const x = (k - 1.5) * .55
    const swatch = [0x57aa96, 0xe09665, 0x598eb8, 0xaa80c0][k]
    p.slab(swatch, swatch, [x, .324, .011], [.496, .251, .441], .032)
    p.box(0xfbf2da, [x, .331, .235], [.187, .083, .015])
    p.box(dark, [x, .332, .241], [.112, .027, .017])
    for (let j = 0; j < 5; j++) {
      const h = .231 + Math.abs(Math.sin(k * 8 + j * 5)) * .085
      const dx = x + (j - 2) * .098
      p.box(j % 2 ? 0xffe4ad : swatch, [dx, .545 + h / 2, .036], [.089, h, .378])
      p.box(0xfff8ec, [dx, .609, .225], [.06, .021, .014])
    }
  }
  p.box(dark, [0, 1.67, -.235], [2.337, .284, .067], 'wood')
  sign(root, '오늘의 발견', [0, 1.671, -.194], 2.259, .235, '#1c7166', '#fff2a4')
  const works = ['life', 'explore', 'quest', 'battle', 'battle', 'quest', 'life', 'explore']
  place(root, works.slice(0, count).map(item => ({ item })), exhibitTop, undefined, p)
}
