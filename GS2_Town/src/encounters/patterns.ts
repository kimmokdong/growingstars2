import type { Kind } from '../creatures/index.ts'

export type Point = { x: number; z: number }
export type Pattern = 'leap' | 'ink' | 'tail' | 'charge' | 'pincer' | 'pages' | 'wing' | 'whorl' | 'eye'
export type Region =
  | { shape: 'disk'; origin: Point; inner: number; radius: number }
  | { shape: 'fan'; origin: Point; yaw: number; half: number; radius: number }
  | { shape: 'lane'; origin: Point; end: Point; radius: number }
export type Shot = { at: number; speed: number; yaw: number; length: number; lane: Extract<Region, {shape:'lane'}> }
export type Plan = {
  pattern: Pattern; yaw: number; start: Point; end: Point; tell: number; rush: number; impact: number
  rest: number; damage: number; regions: Region[]; shots: Shot[]
}
export const radius = 5
export const tau = Math.PI * 2
export const point = (p: Point) => ({ x: p.x, z: p.z })
export const distance = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.z - a.z)
export const heading = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
export const turn = (to: number, from: number) => Math.atan2(Math.sin(to - from), Math.cos(to - from))
export const along = (p: Point, yaw: number, d: number) => ({ x: p.x + d * Math.sin(yaw), z: p.z + d * Math.cos(yaw) })
export const clamp = (x: number, lower = 0, upper = 1) => Math.max(lower, Math.min(upper, x))
export const lerp = (a: Point, b: Point, u: number) => ({ x: a.x + (b.x - a.x) * u, z: a.z + (b.z - a.z) * u })
export const within = (p: Point, c: Point, r: number) => distance(c, p) <= r ? point(p) : along(c, heading(c, p), r)

export const names: Record<Kind, string> = {
  eraser: '통통 지우개', ink: '잉크 달팽이', ruler: '줄자 도마뱀', clip: '클립 집게', owl: '책장 올빼미',
}
export const guides: Record<Pattern, string> = {
  leap: '착지할 원 밖으로 나가요', ink: '잉크 줄 사이로 피해요', tail: '꼬리 반대편으로 돌아가요',
  charge: '돌진하는 길 옆으로 피해요', pincer: '집게가 닫히기 전에 물러나요',
  pages: '종이 사이로 비켜서요', wing: '날개 뒤로 돌아가요', whorl: '넓은 틈으로 빠져나가요', eye: '고리 안쪽으로 모여요',
}
type Member = { kind: Kind; hp: number; x: number; z: number }
export const lineups: Record<string, Member[]> = {
  arena1: [
    { kind: 'eraser', hp: 355, x: -2.55, z: .54 },
    { kind: 'eraser', hp: 355, x: .42, z: -2.66 },
  ],
  arena2: [
    { kind: 'ink', hp: 371, x: -2.67, z: .29 },
    { kind: 'ruler', hp: 405, x: .32, z: -2.60 },
  ],
  arena3: [
    { kind: 'clip', hp: 496, x: -2.37, z: .08 },
    { kind: 'eraser', hp: 365, x: .46, z: -2.83 },
  ],
  arena4: [{ kind: 'owl', hp: 1150, x: -.80, z: -.80 }],
  arena5: [
    { kind: 'eraser', hp: 214, x: -2.48, z: .32 },
    { kind: 'ink', hp: 194, x: .36, z: -2.66 },
    { kind: 'clip', hp: 255, x: -2.37, z: .08 },
    { kind: 'ruler', hp: 226, x: .39, z: -2.67 },
  ],
}

// 모든 선형 판정은 시작점과 끝점을 포함하는 둥근 통로다. 프레임이 느려도 지나온 구간까지 검사한다.
export function separation(p: Point, a: Point, b: Point) {
  const x = b.x - a.x, z = b.z - a.z
  const u = clamp(((p.x - a.x) * x + (p.z - a.z) * z) / (x * x + z * z || 1))
  return Math.hypot(p.x - a.x - u * x, p.z - a.z - u * z)
}
export function contains(r: Region, p: Point) {
  if (r.shape === 'lane') return separation(p, r.origin, r.end) <= r.radius
  const d = distance(r.origin, p)
  if (d > r.radius) return false
  if (r.shape === 'disk') return d >= r.inner
  return d < 1e-8 || Math.abs(turn(heading(r.origin, p), r.yaw)) <= r.half
}
function reach(p: Point, yaw: number, c: Point, r: number) {
  const dx = p.x - c.x, dz = p.z - c.z
  const proj = dx * Math.sin(yaw) + dz * Math.cos(yaw)
  return Math.max(0, Math.sqrt(Math.max(0, proj * proj + r * r - dx * dx - dz * dz)) - proj)
}
export function nextPattern(kind: Kind, cycle: number, tier: number): Pattern {
  if (kind === 'eraser') return 'leap'
  if (kind === 'ink') return 'ink'
  if (kind === 'ruler') return 'tail'
  if (kind === 'clip') return cycle % 2 ? 'pincer' : 'charge'
  const chapter: Pattern[] = tier === 1 ? ['pages', 'wing'] :
    tier === 2 ? ['whorl', 'wing', 'pages'] : ['eye', 'whorl', 'wing', 'pages']
  return chapter[cycle % chapter.length]
}

// 예고가 켜지는 시점에만 좌표를 복사한다. 이 구조 하나를 바닥 그림·투사체·명중 검사에 공유한다.
export function prepare(pattern: Pattern, foe: Point, hero: Point, center: Point, tier = 1, repeat = false): Plan {
  const start = point(foe), yaw = heading(foe, hero)
  const p: Plan = { pattern, start, end: start, yaw, tell: 1.05, rush: .67, impact: .58, rest: 1.47, damage: 13, regions: [], shots: [] }
  const fan = (r: number, half: number) => p.regions.push({ shape: 'fan', origin: start, radius: r, yaw, half })
  const add = (angle: number, at: number, speed: number, width: number) => {
    const mouth = pattern === 'ink' ? along(start, yaw, .60) : along(start, angle, .52)
    const origin = within(mouth, center, radius - .18)
    const length = reach(origin, angle, center, radius - .12)
    const lane = { shape: 'lane' as const, origin, end: along(origin, angle, length), radius: width }
    p.regions.push(lane)
    p.shots.push({ at, speed, yaw: angle, length, lane })
  }
  switch (pattern) {
    case 'leap':
      p.end = within(hero, center, radius - .48)
      p.regions.push({ shape: 'disk', origin: p.end, inner: 0, radius: 1.39 })
      p.tell = .98; p.rush = .67; p.impact = .945; p.rest = 1.81; p.damage = 8
      break
    case 'ink':
      p.tell = 1.15; p.rush = .94; p.damage = 8
      add(yaw, .10, 3.83, .34)
      add(yaw - .48, .50, 3.83, .34)
      add(yaw + .48, .90, 3.83, .34)
      break
    case 'tail':
      fan(2.10, 1.31); p.rush = .61; p.impact = .635; p.damage = 11
      break
    case 'charge': {
      const length = Math.min(reach(start, yaw, center, radius - .56), distance(start, hero) + 1.45, 5.6)
      p.end = along(start, yaw, length)
      p.regions.push({ shape: 'lane', origin: start, end: p.end, radius: .69 })
      p.tell = repeat ? .82 : 1.10; p.rush = Math.max(.40, length / 7.78); p.rest = 1.88; p.damage = 10
      break
    }
    case 'pincer':
      fan(1.82, .87); p.tell = .96; p.impact = .87; p.damage = 12
      break
    case 'pages':
      p.rush = 1.04; p.tell = 1.27; p.damage = 10
      for (const n of [0, -1, 1, -2, 2]) add(yaw + n * .49, .1 + .4 * Math.abs(n), 4.06, .30)
      break
    case 'wing':
      fan(3.32, 1.64); p.tell = 1.27; p.rush = .75; p.impact = .57; p.damage = 12
      break
    case 'whorl': {
      p.rush = 1.16; p.tell = 1.38; p.damage = 10
      // 세 차례 펼쳐지는 나선 부채. 좌우에 빠져나갈 통로를 남긴다.
      const count = tier > 2 ? 12 : 10
      for (let i = 0; i < count; i++) {
        if (i === 1 || i === count / 2 + 1) continue
        add(yaw + i * tau / count, .1 + (i % 3) * .4, 3.82, .295)
      }
      break
    }
    case 'eye':
      p.regions.push({ shape: 'disk', origin: start, radius: radius + distance(start, center), inner: 1.98 })
      p.tell = 1.82; p.impact = .53; p.rest = 1.96; p.damage = 12
      break
  }
  p.shots.sort((a,b) => a.at - b.at)
  return p
}
