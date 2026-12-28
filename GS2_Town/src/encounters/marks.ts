import * as T from 'three'
import { mesh } from '../activities/art'
import { along, clamp, distance, heading, tau, type Plan, type Point, type Region } from './patterns'

type Brush = CanvasRenderingContext2D
// 노면 위의 예고만 그린다. 바깥으로 회피해도 보이는 범위와 판정이 일치한다.
const size = 17
const walk = (ctx: Brush, points: Point[]) => {
  ctx.beginPath()
  for (const [i, p] of points.entries()) i ? ctx.lineTo(p.x, p.z) : ctx.moveTo(p.x, p.z)
}
function sheet(root: T.Group, center: Point, side: number, y: number) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = side
  const brush = canvas.getContext('2d')!
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  tex.generateMipmaps = false
  tex.minFilter = T.LinearFilter
  const material = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  const obj = mesh(root, new T.PlaneGeometry(size, size).rotateX(-Math.PI / 2), material, center.x, y, center.z)
  const scale = side / size
  brush.setTransform(scale, 0, 0, scale, side / 2, side / 2)
  brush.lineJoin = 'round'
  brush.lineCap = 'round'
  return { brush, obj, tex }
}
function circle(c: Brush, p: Point, rad: number) {
  c.beginPath()
  c.arc(p.x, p.z, rad, 0, tau)
}
function outline(c: Brush, color: string, width: number) {
  c.strokeStyle = color
  c.lineWidth = width
  c.stroke()
}
function arrow(c: Brush, p: Point, angle: number, scale: number) {
  c.save()
  c.translate(p.x, p.z)
  c.rotate(-angle)
  c.scale(scale, scale)
  walk(c, [{x:-.31,z:-.12},{x:0,z:.078},{x:.31,z:-.12}])
  outline(c, '#a33a27b5', .161)
  outline(c, '#fff5c8', .094)
  c.restore()
}
// 본체의 +Z축과 캔버스의 +Y축이 일치한다. 장판의 선과 화살표는 실제 판정 구조를 그대로 따른다.
function shape(c: Brush, region: Region) {
  const p = region.origin
  c.beginPath()
  if (region.shape === 'lane') {
    const end = region.end
    const a = Math.atan2(end.z - p.z, end.x - p.x)
    c.arc(p.x, p.z, region.radius, a + Math.PI / 2, a + Math.PI * 1.5)
    c.arc(end.x, end.z, region.radius, a - Math.PI / 2, a + Math.PI / 2)
  } else if (region.shape === 'disk') {
    c.arc(p.x, p.z, region.radius, 0, tau)
    if (region.inner) {
      c.moveTo(p.x + region.inner, p.z)
      c.arc(p.x, p.z, region.inner, 0, tau, true)
    }
  } else {
    const a = Math.PI / 2 - region.yaw
    c.moveTo(p.x, p.z)
    c.arc(p.x, p.z, region.radius, a - region.half, a + region.half)
  }
  c.closePath()
}

function paint(c: Brush, region: Region) {
  const p = region.origin
  shape(c, region)
  c.fillStyle = '#ee5034ab'
  c.fill()
  // 굵은 선은 전부 위험 영역 안에 놓인다.
  c.save()
  c.clip()
  outline(c, '#962719', .16)
  outline(c, '#ffedac', .075)
  c.restore()
  c.save()
  if (region.shape === 'lane') {
    const len = distance(p, region.end), a = heading(p, region.end)
    const wide = region.radius > .4
    for (let z = .68; z < len + .05; z += wide ? .91 : .81) arrow(c, along(p, a, z), a, wide ? 1.32 : .66)
  } else if (region.shape === 'disk') {
    const rad = region.inner || region.radius
    if (region.inner) {
      circle(c, p, rad - .07)
      outline(c, '#ecffda', .07)
      c.fillStyle = '#94ffca3a'
      c.fill()
    } else {
      circle(c, p, rad * .46)
      outline(c, '#ffebac', .044)
    }
    const n = region.inner ? 12 : 4
    for (let i = 0; i < n; i++) arrow(c, along(p, tau * i / n, rad + (region.inner ? .41 : -.38)), tau * i / n + Math.PI, .96)
  } else {
    const a = Math.PI / 2 - region.yaw
    for (const d of [.48, .77]) {
      c.beginPath()
      c.arc(p.x, p.z, region.radius * d, a - region.half + .04, a + region.half - .04)
      c.setLineDash([.16,.1])
      outline(c, '#fff3bcac', .048)
    }
    c.setLineDash([])
    for (const f of [-.64,0,.64]) {
      const yaw = region.yaw + region.half * f
      arrow(c, along(p, yaw, region.radius * .856), yaw, .87)
    }
  }
  c.restore()
}
export class Warning {
  private floor: ReturnType<typeof sheet>
  private current?: Plan
  constructor(root: T.Group, private center: Point, private reduced: boolean) {
    this.floor = sheet(root, center, 864, .075)
    this.floor.obj.renderOrder = 4
    this.floor.obj.visible = false
  }
  show(plan: Plan) {
    const { brush: c, tex, obj } = this.floor
    this.current = plan
    c.clearRect(-size/2, -size/2, size, size)
    c.save()
    c.translate(-this.center.x, -this.center.z)
    for (const region of plan.regions) paint(c, region)
    c.restore()
    tex.needsUpdate = true
    obj.visible = true
    obj.material.opacity = .86
  }
  update(plan: Plan, progress: number, moving: boolean) {
    if (this.current !== plan) return
    const alpha = .85 + clamp(progress) * .13
    this.floor.obj.material.opacity = moving ? (plan.shots.length ? .59 : .89) :
      (this.reduced ? alpha : alpha - .09 * Math.sin(progress * tau * 1.2))
  }
  hide(plan?: Plan) {
    if (plan && this.current !== plan) return
    this.floor.obj.visible = false
    this.current = undefined
  }
}
