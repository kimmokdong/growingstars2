import {
  BoxGeometry, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide,
  Euler, Float32BufferAttribute, Group, IcosahedronGeometry, Matrix3, Matrix4, Mesh,
  MeshBasicMaterial, MeshLambertMaterial, Object3D, OctahedronGeometry, PlaneGeometry, Quaternion,
  SphereGeometry, SRGBColorSpace, Vector3, type Material, type Texture,
} from 'three'
import { coat, paintFinishes, type Finish } from './finishes.ts'

export type V = [number, number, number]
export const tau = Math.PI * 2
const box = new BoxGeometry()
const oval = new SphereGeometry(1, 8, 5)
const canopy = new SphereGeometry(1, 7, 4)
const small = new IcosahedronGeometry(1, 0)
const bead = new SphereGeometry(1, 5, 3)
const tiny = new OctahedronGeometry(1)
const tube = new CylinderGeometry(1, 1, 1, 4, 1, true)
const thinTube = new CylinderGeometry(1, 1, 1, 3, 1, true)
const up = new Vector3(0, 1, 0)
const tubes = new Map<number, BufferGeometry>()
function cylinder(sides: number) {
  if (!tubes.has(sides)) tubes.set(sides, new CylinderGeometry(1, 1, 1, sides))
  return tubes.get(sides)!
}

// 같은 공간의 정적 부품은 꼭짓점 색으로 묶는다. 학생 책상과 의자는 완성된 형상 하나씩만 복제한다.
export class Parts {
  readonly detail: 'full' | 'play' | 'door' | 'overhead'
  constructor(detail: Parts['detail'] = 'full') { this.detail = detail }

  private pos: number[] = []
  private col: number[] = []
  private nrm: number[] = []
  private idx: number[] = []
  private uv: number[] = []
  private transform = new Matrix4()
  private normal = new Matrix3()
  private v = new Vector3()
  private rgb = new Color()
  private q = new Quaternion()
  private scale = new Vector3()
  private rot = new Euler()

  get count() { return this.pos.length / 3 }

  private shape(geometry: BufferGeometry, tint: number, center: V, size: V, rotation?: V | Quaternion, gain = 1) {
    const { position, normal } = geometry.attributes
    const first = this.pos.length / 3
    this.rgb.setHex(tint).multiplyScalar(gain)
    const quaternion = rotation instanceof Quaternion ? rotation : rotation ?
      this.q.setFromEuler(this.rot.set(...rotation)) : this.q.identity()
    this.transform.compose(this.v.fromArray(center), quaternion, this.scale.fromArray(size))
    this.normal.getNormalMatrix(this.transform)
    for (let i = 0; i < position.count; i++) {
      this.v.fromBufferAttribute(position, i).applyMatrix4(this.transform)
      this.pos.push(this.v.x, this.v.y, this.v.z)
      this.v.fromBufferAttribute(normal, i).applyNormalMatrix(this.normal)
      this.nrm.push(this.v.x, this.v.y, this.v.z)
      this.col.push(this.rgb.r, this.rgb.g, this.rgb.b)
    }
    if (geometry.index) {
      const values = geometry.index.array
      for (let i = 0; i < values.length; i++) this.idx.push(first + values[i])
    } else {
      for (let i = 0; i < position.count; i++) this.idx.push(first + i)
    }
  }

  box(c: number, p: V, size: V, rot?: V | Finish, gain = 1) {
    const first = this.pos.length
    this.shape(box, c, p, size, Array.isArray(rot) ? rot : undefined, gain)
    if (rot != null && !Array.isArray(rot)) coat(this.uv, this.pos, this.nrm, this.col, first, p, size, rot)
  }
  // 평평한 인쇄 무늬와 얇은 판은 위쪽 한 장으로 그린다.
  top(c: number, [x,y,z]: V, w: number, d: number) {
    const a=w/2, b=d/2
    this.face(c,[x-a,y,z+b],[x+a,y,z+b],[x+a,y,z-b],[x-a,y,z-b])
  }
  disc(c: number, [x,y,z]: V, r: number, sides: number) {
    const at=(i:number):V=>[x+r*Math.sin(tau*i/sides),y,z+r*Math.cos(tau*i/sides)]
    for(let i=1;i<sides-1;i++)this.face(c,at(0),at(i),at(i+1))
  }
  post(c: number, p: V, r: number, h: number, sides = 8, rot?: V) {
    this.shape(cylinder(this.detail==='full'?sides:Math.min(sides,r>.1?8:4)), c, p, [r, h, r], rot)
  }
  orb(c: number, p: V, scale: V, rot?: V) {
    this.shape(this.detail==='full'?oval:bead, c, p, scale, rot)
  }
  bud(c: number, p: V, scale: V, rot?: V) {
    this.shape(tiny,c,p,scale,rot)
  }
  // 수관의 아래쪽에는 주변 잎에 가려진 그늘을 구워 넣는다.
  foliage(c: number, p: V, scale: V, rot?: V) {
    const start = this.pos.length
    this.shape(canopy, c, p, scale, rot)
    for (let i = start; i < this.pos.length; i += 3) {
      const h = (this.pos[i + 1] - p[1]) / scale[1]
      const brightness = Math.max(.24, .753 + h * .34)
      this.col[i] *= brightness * brightness
      this.col[i + 1] *= brightness
      this.col[i + 2] *= .92 + h * .11
    }
  }
  gem(c: number, p: V, scale: V, rot?: V) {
    this.shape(small, c, p, scale, rot)
  }
  rod(c: number, a: V, b: V, radius: number, sides = 6) {
    const mid = new Vector3(...a)
    const diff = new Vector3(...b).sub(mid)
    const rotation = this.q.setFromUnitVectors(up, this.v.copy(diff).normalize())
    // 원경의 가는 지지대는 끝이 다른 부품 안에 묻힌다.
    const body=this.detail==='full'?cylinder(sides):radius<.02?thinTube:tube
    this.shape(body, c, mid.addScaledVector(diff, .5).toArray(), [radius, diff.length(), radius], rotation)
  }
  face(c: number, a: V, b: V, d: V, e?: V) {
    const start = this.pos.length / 3
    this.pos.push(...a, ...b, ...d)
    if (e) this.pos.push(...e)
    this.rgb.setHex(c)
    const normal = this.v.fromArray(b).sub(this.scale.fromArray(a))
    normal.cross(this.scale.set(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize()
    for (let j = 0; j < (e ? 4 : 3); j++) {
      this.col.push(this.rgb.r, this.rgb.g, this.rgb.b)
      this.nrm.push(normal.x, normal.y, normal.z)
    }
    this.idx.push(start, start + 1, start + 2)
    if (e) this.idx.push(start, start + 2, start + 3)
  }

  // 가벼운 8각 상판. 위아래 둘레를 따로 칠해 합판 단면을 만든다.
  slab(c: number, edge: number, p: V, size: V, bevel = .035, pattern?: Finish, rounded = bevel >= .055) {
    const first = this.pos.length
    const [x, y, z] = p, w = size[0] / 2, d = size[2] / 2, h = size[1] / 2
    const cut = Math.min(w, d, bevel)
    const ring = this.detail!=='full' && !rounded ? [[-w,d],[w,d],[w,-d],[-w,-d]] :
      [[-w + cut, d], [w - cut, d], [w, d - cut], [w, -d + cut],
      [w - cut, -d], [-w + cut, -d], [-w, -d + cut], [-w, d - cut]]
    for (let i = 0; i < ring.length; i++) {
      const [a, b] = ring[i], [u, v] = ring[(i + 1) % ring.length]
      this.face(c, [x, y + h, z], [x + a, y + h, z + b], [x + u, y + h, z + v])
      this.face(edge, [x + a, y - h, z + b], [x + u, y - h, z + v], [x + u, y + h, z + v], [x + a, y + h, z + b])
      if(this.detail==='full')this.face(edge, [x, y - h, z], [x + u, y - h, z + v], [x + a, y - h, z + b])
    }
    if (pattern != null) coat(this.uv, this.pos, this.nrm, this.col, first, p, size, pattern)
  }

  geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.nrm, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3))
    if (this.uv.length) {
      const coords = new Float32Array(this.pos.length / 3 * 2)
      for (let i = 0; i < coords.length; i++) coords[i] = this.uv[i] ?? (i % 2 ? .005 : .995)
      g.setAttribute('uv', new Float32BufferAttribute(coords, 2))
    }
    if(this.detail==='full'||this.detail==='overhead')g.setIndex(this.idx)
    else {
      // 회전하는 가구에는 밑면만 생략한다. 복도에서 고정된 교실은 동쪽·남쪽에서만 보인다.
      const indices:number[]=[]
      for(let i=0;i<this.idx.length;i+=3){
        const j=this.idx[i]*3
        const flat=(axis:number)=>this.nrm[j+axis]<-.9999&&this.nrm[this.idx[i+1]*3+axis]<-.9999&&this.nrm[this.idx[i+2]*3+axis]<-.9999
        if(flat(1)||this.detail==='door'&&(flat(0)||flat(2)))continue
        indices.push(this.idx[i],this.idx[i+1],this.idx[i+2])
      }
      g.setIndex(indices)
    }
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
  mesh(parent: Object3D, name: string, cast = true, receive = true) {
    const material = new MeshLambertMaterial({ vertexColors: true, map: this.uv.length ? finishes() : null })
    // 얇은 판과 열린 파이프는 뒷면만으로 그림자를 채울 수 없다.
    if (cast && this.detail !== 'full') material.shadowSide = DoubleSide
    const mesh = new Mesh(this.geometry(), material)
    mesh.name = name
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    parent.add(mesh)
    return mesh
  }
}

export function group(parent: Object3D, name: string, at?: V) {
  const o = new Group()
  o.name = name
  if (at) o.position.set(...at)
  parent.add(o)
  return o
}

// 칠판 글씨·시간표·나뭇결 등은 기하에 붙이는 자체 생성 질감이다.
export type Brush = CanvasRenderingContext2D
let swatch: CanvasTexture | null = null
function finishes() {
  swatch ??= art(1024, 1024, paintFinishes)
  return swatch?.clone() ?? null
}
export function art(w: number, h: number, paint: (ctx: Brush) => void): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  paint(ctx)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function text(ctx: Brush, label: string, x: number, y: number, size: number, color: string, width?: number, align: CanvasTextAlign = 'center') {
  ctx.textAlign = align
  ctx.textBaseline = 'middle'
  ctx.font = `700 ${size}px "Jua", "Malgun Gothic", sans-serif`
  ctx.fillStyle = color
  ctx.fillText(label, x, y, width)
}

export function panel(parent: Object3D, name: string, center: V, size: [number, number],
  map: Texture | null, rot: V = [0, 0, 0], lit = false, transparent = false) {
  const options = { map, side: DoubleSide, transparent, depthWrite: !transparent }
  const m = lit ? new MeshLambertMaterial(options) : new MeshBasicMaterial(options)
  const mesh = new Mesh(new PlaneGeometry(...size), m)
  mesh.position.set(...center)
  mesh.rotation.set(...rot, 'YXZ')
  mesh.name = name
  mesh.receiveShadow = lit
  parent.add(mesh)
  return mesh
}

export function sign(parent: Object3D, label: string, position: V, w: number, h: number,
  background = '#16745b', foreground = '#fffdf5', rot: V = [0, 0, 0]) {
  const width = Math.round(128 * w / h)
  return panel(parent, label, position, [w, h], art(width, 128, ctx => {
    ctx.fillStyle = background
    ctx.fillRect(0, 0, width, 128)
    text(ctx, label, width / 2, 67, 78, foreground, width - 36)
  }), rot)
}

export function release(root: Object3D) {
  const resources = new Set<{dispose(): void}>()
  root.traverse(o => {
    const mesh = o as Mesh
    if (!mesh.isMesh) return
    resources.add(mesh.geometry)
    const mats: Material[] = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const mat of mats) {
      resources.add(mat)
      const map = (mat as MeshBasicMaterial).map
      if (map) resources.add(map)
    }
    if ('isInstancedMesh' in mesh && 'dispose' in mesh) resources.add(mesh as unknown as {dispose(): void})
  })
  for (const item of resources) item.dispose()
  root.removeFromParent()
  root.clear()
}
