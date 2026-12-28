import { TERRARIUM, terrariumSpot } from '../field/shared/terrarium.ts'
export { TERRARIUM, terrariumSpot }

export type Layout = 'pairs' | 'groups' | 'single' | 'u'
export type SchoolZone = 'class' | 'hall'
export type Point = { x: number; z: number }
export type StudentSeat = {
  id: string
  name: string
  display: string | null
  online: boolean
  photo?: string
  detail?: string
  seated?: boolean
}
export type SchoolData = {
  season?: 'spring' | 'summer' | 'autumn' | 'winter'
  seats: StudentSeat[]
  layout: Layout
  shares: { item: string; photo?: string; owner?: string; arena?: string; fish?: string; kind?: number; variant?: string }[]
  board: string
  me: string
}
export type SchoolSpot = Point & {
  kind: 'desk' | 'board' | 'shelf' | 'door' | 'yard' | 'mirror' | 'terrarium'
  index?: number
  label: string
  range: number
  spawn?: Point
}
export type Seat = Point & { yaw: number; stand: Point; chair: Point }
export type Visitor = Point & { seated?: boolean; seatedIndex?: number }
export type Box = Point & { w: number; d: number }

export const ROOM = { x: 0, z: 0, w: 10.9, d: 11.4 }
export const HALL = { x: .25, z: -.5, w: 4.6, d: 13.8 }
export const DOORS = [-3.75, 3.9]
export const DESK = { w: .835, d: .534, top: .735 }
export const CHAIR = { pushed: .61, pulled: .985, height: .42, back: .825 }
export const PODIUM = { x: 1.74, z: -4.51, w: 1.32, d: .63 }
export const SHELF = { x: -5.115, z: 3.765, w: .565, d: 2.48 }
export const MIRROR = { x: -4.18, z: -5.5, w: .965, d: .325 }
export const CUBBIES = { x: -.17, z: 5.438, w: 8.96, d: .47 }
export const BOARD = { x: -.57, z: -5.53, w: 4.66, d: .27 }
export const HALL_BENCH = { x: 2.17, z: 2.57, w: .53, d: 2.17 }
export const HALL_SHOES = { x: -1.73, z: -.07, w: .545, d: 4.28 }

const { PI, sin, cos } = Math
// 앉은 학생의 시선이 로컬 +Z이다. 의자와 전시품도 같은 좌표계를 쓴다.
export function local(p: Point & { yaw: number }, x: number, z: number): Point {
  const c = cos(p.yaw), s = sin(p.yaw)
  return { x: p.x + c * x + s * z, z: p.z - s * x + c * z }
}

export function displayPoint(seat: Seat) {
  return { ...local(seat, -.243, .088), y: DESK.top + .135 }
}

function seat(x: number, z: number, yaw: number, side: number, offset = .686, depth = .63): Seat {
  const base = { x, z, yaw }
  return {
    ...base,
    stand: local(base, side * offset, -depth),
    chair: local(base, 0, -CHAIR.pushed),
  }
}

// 인덱스는 학생 번호가 아니라 좌석 번호다. 자리 교환은 seats의 순서만 바꾼다.
export function seatsFor(layout: Layout): Seat[] {
  return Array.from({ length: 24 }, (_, i) => {
    const col = i % 6, row = Math.floor(i / 6)
    const side = col % 2 ? -1 : 1
    if (layout === 'u') {
      // 왼쪽 유리장 앞 통로와 뒤쪽 모서리의 책상 간격을 함께 확보한다.
      if (i < 8) return seat(-3.04, -4.15 + .95 * i, PI / 2, -1, .45)
      if (i < 16) return seat((i - 11.5) * .95 + .025, 3.65, PI, 1, .45)
      return seat(3.47, 2.5 - .95 * (i - 16), -PI / 2, -1, .45)
    }
    const pair = (Math.floor(col / 2) - 1) * 3.175 - side * .429
    if (layout === 'groups') {
      const facing = row % 2 ? 1 : -1
      return seat(pair, (row < 2 ? -1.93 : 2.015) + facing * .279, row % 2 ? PI : 0, side * facing, i === 18 ? .516 : .686)
    }
    const x = layout === 'single' ? (col - 2.5) * 1.444 : pair
    // 전시대 바로 앞자리는 책상에 조금 더 가깝게 서서 자기 책상을 먼저 선택한다.
    return i === 18 ? seat(x, 2.84, PI, side, .492, .532) : seat(x, -3.1 + row * 1.98, PI, side)
  })
}

export function doorSpot(zone: SchoolZone, i: number): SchoolSpot {
  const z = DOORS[i]
  const room = zone === 'class'
  return {
    kind: 'door', index: i, x: room ? 5.195 : -1.797, z,
    range: 1.26, label: room ? '복도로' : '우리 교실로',
    spawn: { x: room ? 5.055 : -1.13, z },
  }
}

export function activitySpots(zone: SchoolZone, plan: Seat[], data: SchoolData): SchoolSpot[] {
  const doors = DOORS.map((_, i) => doorSpot(zone, i))
  if (zone === 'hall') return [...doors, {
    kind: 'yard', x: .25, z: -7.07, range: 1.38, label: '운동장으로', spawn: { x: .25, z: -6.23 },
  }]
  return [
    ...doors,
    { kind: 'board', x: BOARD.x, z: -5.28, range: 1.64, label: '오늘의 칠판' },
    { kind: 'shelf', x: -4.74, z: SHELF.z, range: 1.4, label: '우리 반 전시' },
    terrariumSpot,
    { kind: 'mirror', x: MIRROR.x, z: -5.205, range: 1.22, label: '거울 보기' },
    ...plan.map(({ x, z }, index): SchoolSpot => {
      const s = data.seats[index]
      return { kind: 'desk', x, z, index, label: s?.id === data.me ? '내 책상' : (s?.name || String(index + 1) + '번') + ' 책상', range: 1.065 }
    }),
  ]
}

function overlaps(b: Box, x: number, z: number, radius: number) {
  const dx = Math.max(0, Math.abs(b.x - x) - b.w / 2)
  const dz = Math.max(0, Math.abs(b.z - z) - b.d / 2)
  return dx * dx + dz * dz < radius * radius
}

const solids = {
  class: [PODIUM, SHELF, MIRROR, CUBBIES, BOARD, TERRARIUM,
    { x: -5.12, z: -1.59, w: .5, d: .51 },
    { x: -5.126, z: .69, w: .52, d: .57 },
    { x: 4.72, z: -5.33, w: .59, d: .59 }],
  hall: [HALL_BENCH, HALL_SHOES,
    { x: -1.61, z: -6.75, w: .62, d: .68 },
    { x: 2.09, z: -6.71, w: .6, d: .65 },
    { x: 2.14, z: -2.91, w: .54, d: .54 }],
}

// 한 번 배치한 뒤 입력 프레임에는 평면 좌표만 검사한다. 앉을 때 의자만 앞쪽으로 당긴다.
export function collision(zone: SchoolZone, plan: Seat[], occupied: boolean[]) {
  const area = zone === 'class' ? ROOM : HALL
  const objects = [...solids[zone]]
  if (zone === 'class') for (const p of plan) {
    const sideways = Math.abs(sin(p.yaw)) > .5
    objects.push({ x: p.x, z: p.z, w: sideways ? DESK.d : DESK.w, d: sideways ? DESK.w : DESK.d })
  }
  const chairs = zone === 'hall' ? [] : plan.map(p => {
    const sideways = Math.abs(sin(p.yaw)) > .5
    const dims = { w: sideways ? .477 : .425, d: sideways ? .425 : .477 }
    return [CHAIR.pulled, CHAIR.pushed].map(z => ({ ...local(p, 0, -z - .028), ...dims }))
  })
  return (x: number, z: number, radius = .19) => {
    if (!Number.isFinite(x + z) || Math.abs(x - area.x) > area.w / 2 - radius - .06 ||
        Math.abs(z - area.z) > area.d / 2 - radius - .06) return false
    for (const b of objects) if (overlaps(b, x, z, radius)) return false
    for (let i = 0; i < chairs.length; i++) {
      if (overlaps(chairs[i][occupied[i] ? 1 : 0], x, z, radius)) return false
    }
    return true
  }
}
