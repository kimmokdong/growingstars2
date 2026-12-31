import { AQUARIUM } from '../field/shared/discovery.ts'
import { TERRARIUM, terrariumSpot } from '../field/shared/terrarium.ts'
import type { DeskStyle } from '../field/shared/deskStyle.ts'
export { TERRARIUM, terrariumSpot }

export type Layout = 'pairs' | 'groups' | 'single' | 'u'
export type SchoolZone = 'class' | 'hall' | 'lab' | 'gym'
export type Point = { x: number; z: number }
export type StudentSeat = {
  id: string
  name: string
  display: string | null
  online: boolean
  photo?: string
  detail?: string
  decor?: DeskStyle
  seated?: boolean
}
export type SchoolData = {
  gardenStage?: number
  season?: 'spring' | 'summer' | 'autumn' | 'winter'
  seats: StudentSeat[]
  layout: Layout
  shares: { item: string; photo?: string; owner?: string; arena?: string; fish?: string; variant?: string }[]
  board: string
  me: string
}
export type SchoolSpot = Point & {
  kind: 'desk' | 'board' | 'shelf' | 'door' | 'yard' | 'mirror' | 'terrarium' | 'aquarium'
  index?: number
  label: string
  range: number
  spawn?: Point
  to?: SchoolZone
}
export type Seat = Point & { yaw: number; stand: Point; chair: Point }
export type Visitor = Point & { seated?: boolean; seatedIndex?: number }
export type Box = Point & { w: number; d: number }

// 칠판과 창가를 고정하고 오른쪽과 뒤편으로 증축한다.
export const ROOM = { x: 1, z: 1.5, w: 12.9, d: 14.4 }
export const LAB = { x: 0, z: 0, w: 14, d: 13.8 }
export const GYM = { x: 0, z: 0, w: 26, d: 42 }
// 특별실을 90도 돌려 출구가 복도를 향하게 한다. 실내의 +X가 복도의 -Z다.
const partition = .2
const labCenter = ROOM.z + ROOM.d / 2 + partition + LAB.w / 2
const gymCenter = labCenter + LAB.w / 2 + partition + GYM.w / 2
const gymExit = 4
export const HALL_START = -7.4, HALL_END = gymCenter - gymExit + 2.5
export const HALL = { x: .7, z: (HALL_START + HALL_END) / 2, w: 5.5, d: HALL_END - HALL_START }
export const HALL_BAYS = Math.round(HALL.d / 3.5)
export const WING_OFFSET = ROOM.x + ROOM.w / 2 - (HALL.x - HALL.w / 2)
export const SPECIAL_WIDTH = 2.42
export const STAGE = { front: -16.41, halfWidth: 9.58, height: 1.13, steps: 6, tread: .391 }

export function stageHeight(x: number, z: number) {
  if (z > STAGE.front) return 0
  if (Math.abs(x) <= STAGE.halfWidth) return STAGE.height
  const step = 1 + Math.floor((STAGE.front - z) / STAGE.tread)
  return STAGE.height * Math.min(1, step / STAGE.steps)
}
export const specialDoors = [
  { to: 'lab', index: 3, label: '컴퓨터실', z: labCenter, exitX: 0, exitZ: LAB.d / 2 },
  { to: 'gym', index: 4, label: '실내체육관', z: gymCenter - gymExit, exitX: gymExit, exitZ: GYM.d / 2 },
] as const
export const schoolAreas = { class: ROOM, hall: HALL, lab: LAB, gym: GYM }
export const labTables = [-3.38, -1.03, 1.32, 3.67].flatMap(z =>
  [-3.08, 3.08].map(x => ({ x, z, w: 4.44, d: .82 })))
export const labStations = labTables.flatMap(({ x, z }) =>
  [-1.48, 0, 1.48].map(dx => ({ x: x + dx, z })))
export const DOORS = [-3.75, 3.9]
export const DESK = { w: .835, d: .534, top: .735 }
export const CHAIR = { pushed: .61, pulled: .985, height: .42, back: .825 }
export const PODIUM = { x: 1.74, z: -4.51, w: 1.32, d: .63 }
export const SHELF = { x: -5.115, z: 3.765, w: .565, d: 2.48 }
export { AQUARIUM }
// ㄷ자에서 의자를 모두 빼도 지나갈 수 있는 창가 통로 중앙이다.
const tankAisle = -4.56
export const MIRROR = { x: -4.18, z: -5.5, w: .965, d: .325 }
export const CUBBIES = { x: 1.35, z: 8.438, w: 8.96, d: .47 }
export const BOARD = { x: -.57, z: -5.53, w: 4.66, d: .27 }
export const HALL_BENCH = { x: 3.07, z: 2.57, w: .53, d: 2.17 }
export const EXTRA_BENCHES = [21.5, 29.7].map(z => ({ ...HALL_BENCH, z }))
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
export function seatsFor(layout: Layout, count = 24): Seat[] {
  const wing = count === 26 ? 9 : 8
  return Array.from({ length: count }, (_, i) => {
    const col = i % 6, row = Math.floor(i / 6)
    const side = col % 2 ? -1 : 1
    if (layout === 'u') {
      // 왼쪽 유리장 앞 통로와 뒤쪽 모서리의 책상 간격을 함께 확보한다.
      if (i < wing) return seat(-3.04, -4.15 + .95 * i, PI / 2, -1, .45)
      if (i < wing + 8) return seat((i - wing - 3.5) * .95 + .025, wing === 9 ? 4.8 : 3.65, PI, 1, .45)
      return seat(3.47, (wing === 9 ? 3.45 : 2.5) - .95 * (i - wing - 8), -PI / 2, -1, .45)
    }
    const pair = .8 + (Math.floor(col / 2) - 1) * 3.52 - side * .429
    if (i >= 24) {
      const x = layout === 'single' ? .8 - side * .795 : .8 - side * .429
      return seat(x, 6.35, PI, side)
    }
    if (layout === 'groups') {
      const facing = row % 2 ? 1 : -1
      return seat(pair, (row < 2 ? -1.65 : 3.04) + facing * .279, row % 2 ? PI : 0, side * facing, i === 18 ? .516 : .686)
    }
    const x = layout === 'single' ? .8 + (col - 2.5) * 1.59 : pair
    return seat(x, -2.89 + row * 2.29, PI, side)
  })
}

export function seatGrid(layout: Layout, count: number, i: number, paired = false) {
  if (layout !== 'u') return count === 26 && i >= 24 ? 'grid-column:' + (i - (paired ? 20 : 21)) : ''
  const wing = count === 26 ? 9 : 8
  const col = i < wing ? 1 : i < wing + 8 ? i - wing + 1 : 8
  const row = i < wing ? i + 1 : i < wing + 8 ? wing + 1 : count - i
  return 'grid-column:' + col + ';grid-row:' + row
}

export function doorSpot(zone: SchoolZone, i: number): SchoolSpot {
  const z = DOORS[i]
  const room = zone === 'class'
  return {
    kind: 'door', index: i, to: room ? 'hall' : 'class', x: room ? 7.195 : -1.797, z,
    range: 1.26, label: room ? '복도로' : '우리 교실로',
    spawn: { x: room ? 6.83 : -1.13, z },
  }
}

export function activitySpots(zone: SchoolZone, plan: Seat[], data: SchoolData): SchoolSpot[] {
  if (zone === 'lab' || zone === 'gym') {
    const { index, exitX: x, exitZ } = specialDoors.find(d => d.to === zone)!
    return [{ kind: 'door', index, to: 'hall', label: '복도로', range: 1.65, x, z: exitZ - .3, spawn: { x, z: exitZ - 1.14 } }]
  }
  const doors = DOORS.map((_, i) => doorSpot(zone, i))
  if (zone === 'hall') return [...doors, {
    kind: 'yard', x: .25, z: -7.07, range: 1.38, label: '운동장으로', spawn: { x: .25, z: -6.23 },
  }, ...specialDoors.map(({ to, label, z, index }): SchoolSpot => ({
    kind: 'door', to, index, x: -1.77, z, range: 1.45, label: label + (to === 'gym' ? '으로' : '로'), spawn: { x: -1.03, z },
  }))]
  return [
    ...doors,
    { kind: 'board', x: BOARD.x, z: -5.28, range: 1.64, label: '오늘의 칠판' },
    { kind: 'shelf', x: -4.74, z: SHELF.z, range: 1.4, label: '우리 반 전시' },
    { ...terrariumSpot, spawn: {x:tankAisle,z:TERRARIUM.z} },
    { kind: 'aquarium', x: AQUARIUM.x, z: AQUARIUM.z, range: .95, label: '우리 반 수족관', spawn: {x:tankAisle,z:AQUARIUM.z} },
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
  class: [PODIUM, SHELF, MIRROR, CUBBIES, BOARD, TERRARIUM, AQUARIUM,
    { x: 6.28, z: -5.12, w: 1.65, d: .93 },
    { x: -5.04, z: 6.9, w: .72, d: 2.83 },
    { x: -3.95, z: 8.17, w: 1.27, d: .78 },
    { x: -3.38, z: 6.65, w: 1.25, d: .77 },
    { x: 6.62, z: 8.15, w: 1.32, d: .95 },
    { x: -5.12, z: -1.59, w: .5, d: .51 },
    { x: -5.126, z: .69, w: .52, d: .57 },
    { x: 4.72, z: -5.33, w: .59, d: .59 }],
  hall: [HALL_BENCH, ...EXTRA_BENCHES, HALL_SHOES,
    { x: -1.69, z: 6.88, w: .66, d: 3.17 },
    { x: -1.72, z: 12.27, w: .61, d: 1.45 },
    { x: 3, z: 10.1, w: .61, d: 2.28 },
    { x: 3, z: 15.9, w: .72, d: .76 },
    { x: 3, z: 25.6, w: .72, d: .76 },
    { x: 3, z: HALL_END - .6, w: .72, d: .76 },
    { x: -1.61, z: -6.75, w: .62, d: .68 },
    { x: 2.09, z: -6.71, w: .6, d: .65 },
    { x: 3.04, z: -2.91, w: .54, d: .54 }],
  lab: [...labTables, ...labStations.map(({ x,z }) => ({ x, z: z + .77, w: .57, d: .64 })),
    { x: 0, z: -5.51, w: 2.76, d: .95 }, { x: -5.35, z: -6.49, w: 2.85, d: .79 },
    { x: 5.55, z: -6.36, w: 2.6, d: .98 }, { x: -6.55, z: 5.85, w: .77, d: .93 }],
  gym: [
    { x: 0, z: STAGE.front, w: STAGE.halfWidth * 2, d: .12 },
    { x: 0, z: -20.58, w: 26, d: .84 },
    { x: -4.86, z: -17.62, w: 1.21, d: .75 },
    ...[-1,1].flatMap(s => [
      { x: s*STAGE.halfWidth, z: STAGE.front-1.18, w: .17, d: 2.44 },
      { x: s*7.78, z: -17.89, w: 3.65, d: 1.02 },
      { x: s*12.81, z: 0, w: .42, d: 42 },
      ...[-13.69,13.74].map(z => ({ x: s*12.68, z, w: .68, d: 2.56 })),
    ]),
    { x: -11.34, z: 0, w: 3.32, d: 24.7 },
    { x: 12.1, z: -9, w: 1.75, d: 6.7 },
    { x: 12.32, z: 6.5, w: 1.3, d: 9 },
    { x: 0, z: -15.41, w: 1.36, d: 1.93 },
    { x: 0, z: 17.57, w: 1.36, d: 2.2 },
  ],
}

// 한 번 배치한 뒤 입력 프레임에는 평면 좌표만 검사한다. 앉을 때 의자만 앞쪽으로 당긴다.
export function collision(zone: SchoolZone, plan: Seat[], occupied: boolean[]) {
  const area = schoolAreas[zone]
  const objects = [...solids[zone]]
  if (zone === 'class') for (const p of plan) {
    const sideways = Math.abs(sin(p.yaw)) > .5
    objects.push({ x: p.x, z: p.z, w: sideways ? DESK.d : DESK.w, d: sideways ? DESK.w : DESK.d })
  }
  const chairs = zone !== 'class' ? [] : plan.map(p => {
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
