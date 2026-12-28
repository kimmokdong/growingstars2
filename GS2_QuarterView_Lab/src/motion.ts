import { BRIDGE_HALF, CROSS_Z, FISHER, FLOWERS, HALF_RIVER, LIMITS, RIVER, type Obstacle, type Point, type Pose, type Role } from './world.ts'

export const TAU = Math.PI * 2
export const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n))
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z)
export const yawTo = (a: Point, b: Point) => Math.atan2(b.x - a.x, b.z - a.z)
export const turn = (a: number, b: number) => Math.atan2(Math.sin(b - a), Math.cos(b - a))
export const direction = (yaw: number) => ({ x: Math.sin(yaw), z: Math.cos(yaw) })
export function fromScreen(right: number, down: number) {
  return { x: (right + down) * Math.SQRT1_2, z: (down - right) * Math.SQRT1_2 }
}
export function controls(right: number, down: number) {
  const length = Math.max(1, Math.hypot(right, down))
  return fromScreen(right / length, down / length)
}

export function intersects(x: number, z: number, o: Obstacle, radius: number) {
  if ('r' in o) return (o.x - x) ** 2 + (o.z - z) ** 2 < (radius + o.r) ** 2
  const dx = Math.max(0, Math.abs(x - o.x) - o.w / 2)
  const dz = Math.max(0, Math.abs(z - o.z) - o.d / 2)
  return dx * dx + dz * dz < radius * radius
}

export class Physics {
  obstacles: Obstacle[]
  constructor(obstacles: Obstacle[]) { this.obstacles = obstacles }

  open(x: number, z: number, radius = .2) {
    if (x < LIMITS.left || x > LIMITS.right || z < LIMITS.top || z > LIMITS.bottom) return false
    // 양쪽 진입로에서만 상판으로 들어간다. 강변에서는 반지름만큼 여유를 둔다.
    const dx = Math.abs(x - RIVER), dz = Math.abs(z - CROSS_Z)
    if (dx <= BRIDGE_HALF && dz > .69 - radius && dz < .79 + radius) return false
    if (dx < HALF_RIVER + radius && dz > .69 - radius) return false
    for (const o of this.obstacles) if (intersects(x, z, o, radius)) return false
    return true
  }

  move(p: Point, dx: number, dz: number, radius = .2) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / .065))
    const sx = dx / n, sz = dz / n
    for (let i = 0; i < n; i++) {
      if (this.open(p.x + sx, p.z, radius)) p.x += sx
      if (this.open(p.x, p.z + sz, radius)) p.z += sz
    }
  }
}

export type Actor = Point & Pose & { yaw: number; role: Role }
export const FRIENDS: Role[] = ['hero', 'pink', 'blue', 'mint', 'violet']
export function actor(role: Role, x = 0, z = 0, yaw = 0): Actor {
  return { role, x, z, yaw, action: 'idle', time: 0, phase: 0, move: 0, combo: 0 }
}

// 왕복할 때도 발 순서가 뒤집히지 않도록 사인 곡선 위의 누적 거리를 구한다.
function traveled(angle: number) {
  const turns = Math.floor((angle + Math.PI / 2) / Math.PI)
  return 2 * turns + Math.sin(angle) * (turns % 2 ? -1 : 1)
}
export function friends(t: number): Actor[] {
  const a = t * .52 + .12, b = t * .8 + .14
  const pink = actor('pink', RIVER + 1.88 * Math.sin(a), CROSS_Z - .09,
    Math.PI / 2 + Math.PI * (.5 - .5 * clamp(Math.cos(a) * 5, -1, 1)))
  const violet = actor('violet', -.68 + .34 * Math.sin(b), -5.37 + 1.03 * Math.sin(b),
    .42 + Math.PI * (.5 - .5 * clamp(Math.cos(b) * 5, -1, 1)))
  const blue = actor('blue', FISHER.x, FISHER.z, 1.88)
  const mint = actor('mint', FLOWERS.x - .51, FLOWERS.z + .17, 1.95)
  return [
    { ...pink, time: t, action: 'walk', move: Math.abs(Math.cos(a)), phase: (.13 + 1.88 * traveled(a) / 1.05) % 1 },
    { ...blue, time: t, action: 'fish', phase: t * .35 % 1 },
    { ...mint, time: t, action: 'gather', phase: (.48 + t * .28) % 1 },
    { ...violet, time: t, action: 'walk', move: Math.abs(Math.cos(b)), phase: (.52 + 1.13 * traveled(b) / 1.05) % 1 }
  ]
}

// 19명이 같은 장소를 가리지 않도록 화면 평면에서 간격을 잡고, 걷는 원의 전체가 평지인지 검사한다.
export function classRoutes(physics: Physics) {
  const seeds = [
    [-.32,-3.51], [1.03,-3.28], [2.18,-2.68], [-1.3,-1.92], [.38,-1.84],
    [1.64,-1.35], [-2.82,.03], [-1.55,.37], [1.62,.2], [3.03,.8],
    [-3.24,1.96], [-1.95,1.92], [-.49,1.89], [1.04,1.95], [2.49,2.05],
    [5.56,-.49], [-5.22,2.24], [1.87,-4.3], [-3.98,-.22], [4.55,-.68], [-4.93,2.04]
  ]
  const result: Point[] = []
  for (const [u,v] of seeds) {
    const p = fromScreen(u,v)
    if (Math.abs(p.x - RIVER) < BRIDGE_HALF + .34 || !physics.open(p.x,p.z,.55)) continue
    if (result.some(q => dist(p,q) < 1.17)) continue
    result.push(p)
    if (result.length === 19) return result
  }
  for (let u = -4.9; u < 5.7; u += 1) for (let v = -5.15; v < 2.3; v += .9) {
    const p = fromScreen(u,v)
    if (u < -3.38 && v < -3.14) continue
    if (!physics.open(p.x,p.z,.55) || Math.hypot(u,v) < 1.28 || Math.abs(p.x - RIVER) < BRIDGE_HALF + .34) continue
    if (result.some(q => dist(p,q) < 1.07)) continue
    result.push(p)
    if (result.length === 19) return result
  }
  return result
}
export function walker(p: Point, i: number, t: number): Actor {
  const rate = 1.24 + (i % 4) * .19
  const a = i * 2.4 + t * rate, d = i % 2 ? 1 : -1
  return {
    ...actor('extra',p.x + .36 * Math.sin(a), p.z + d * .36 * Math.cos(a), Math.atan2(Math.cos(a), -d * Math.sin(a))),
    time: t + i * .17, action: 'walk', phase: (.37 * i + t * rate * .36 / 1.05) % 1, move: .63
  }
}
