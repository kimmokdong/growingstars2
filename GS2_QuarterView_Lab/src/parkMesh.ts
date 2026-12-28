import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DodecahedronGeometry,
  Euler, Float32BufferAttribute, Matrix3, Matrix4, Mesh, MeshLambertMaterial,
  Quaternion, SphereGeometry, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// 로딩 시 한 번만 소품을 변환해서 합친다. 색마다 재질을 추가하지 않고 꼭짓점에 기록한다.
const cube = new BoxGeometry()
const faceted = new DodecahedronGeometry(1, 0)
const soft = new SphereGeometry(1, 8, 5)
const paint = new MeshLambertMaterial({ vertexColors: true })
const up = new Vector3(0, 1, 0)
const cylinders = new Map<string, BufferGeometry>()
const roundBoxes = new Map<string, BufferGeometry>()

function cylinder(sides: number, taper: number) {
  const key = `${sides}/${taper}`
  if (!cylinders.has(key)) cylinders.set(key, new CylinderGeometry(taper, 1, 1, sides))
  return cylinders.get(key)!
}

export type V3 = [number, number, number]

export class ParkMesh {
  private positions: number[] = []
  private normals: number[] = []
  private colors: number[] = []
  private indices: number[] = []
  private t = new Matrix4()
  private n = new Matrix3()
  private v = new Vector3()
  private c = new Color()
  private q = new Quaternion()
  private scale = new Vector3()
  private angle = new Euler()
  private origin: V3
  constructor(origin: V3 = [0, 0, 0]) { this.origin = origin }

  private add(geometry: BufferGeometry, color: number, p: V3, size: V3, rot?: V3 | Quaternion, brightness = 1) {
    const { position, normal } = geometry.attributes
    const offset = this.positions.length / 3
    this.c.setHex(color).multiplyScalar(brightness)
    const quat = rot instanceof Quaternion ? rot :
      rot ? this.q.setFromEuler(this.angle.set(...rot)) : this.q.identity()
    this.t.compose(this.v.fromArray(p), quat, this.scale.fromArray(size))
    this.n.getNormalMatrix(this.t)
    for (let i = 0; i < position.count; i++) {
      this.v.fromBufferAttribute(position, i).applyMatrix4(this.t)
      this.positions.push(this.v.x, this.v.y, this.v.z)
      this.v.fromBufferAttribute(normal, i).applyNormalMatrix(this.n)
      this.normals.push(this.v.x, this.v.y, this.v.z)
      this.colors.push(this.c.r, this.c.g, this.c.b)
    }
    if (geometry.index) {
      const indices = geometry.index.array
      for (let i = 0; i < indices.length; i++) this.indices.push(offset + indices[i])
    } else {
      for (let i = 0; i < position.count; i++) this.indices.push(offset + i)
    }
  }

  block(color: number, p: V3, size: V3, rot?: V3, radius = 0) {
    if (radius === 0) return this.add(cube, color, p, size, rot)
    const key = `${size.join('/')}/${radius}`
    if (!roundBoxes.has(key)) roundBoxes.set(key, new RoundedBoxGeometry(...size, 1, radius))
    this.add(roundBoxes.get(key)!, color, p, [1, 1, 1], rot)
  }

  post(color: number, p: V3, base: number, top: number, height: number, sides = 8, rot?: V3) {
    this.add(cylinder(sides, top / base), color, p, [base, height, base], rot)
  }

  // 등갓의 유리만 밝힌다. 별도 광원이나 추가 그림자 패스는 만들지 않는다.
  lantern(round: boolean) {
    if (round) this.add(soft, 0xffdc92, [0, 1.81, 0], [.205, .246, .205], undefined, 1.94)
    else this.add(cylinder(4, .247 / .175), 0xffd88a, [0, 1.8, 0], [.175, .36, .175], [0, Math.PI / 4, 0], 2.32)
  }

  rod(color: number, a: V3, b: V3, radius: number, sides = 7) {
    const mid = new Vector3(...a)
    const v = new Vector3(...b).sub(mid)
    const rotation = this.q.setFromUnitVectors(up, this.v.copy(v).normalize())
    this.add(cylinder(sides, 1), color, mid.addScaledVector(v, .5).toArray(), [radius, v.length(), radius], rotation)
  }

  ball(color: number, p: V3, size: V3, smooth = false, rot?: V3) {
    this.add(smooth ? soft : faceted, color, p, size, rot)
  }

  // 낮은 보도블록과 벽돌의 앞면은 경계선을 실제 폭으로 남기고 꼭 필요한 면만 만든다.
  quad(color: number, a: V3, b: V3, c: V3, d: V3) {
    const i = this.positions.length / 3
    this.positions.push(...a, ...b, ...c, ...d)
    this.c.setHex(color)
    const normal = this.v.fromArray(b).sub(this.scale.fromArray(a))
    normal.cross(this.scale.set(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize()
    for (let j = 0; j < 4; j++) {
      this.colors.push(this.c.r, this.c.g, this.c.b)
      this.normals.push(normal.x, normal.y, normal.z)
    }
    this.indices.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }

  finish(name: string, casts = true) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setIndex(this.indices)
    geometry.computeBoundingBox()
    geometry.computeBoundingSphere()
    const mesh = new Mesh(geometry, paint)
    mesh.name = name
    mesh.position.set(...this.origin)
    mesh.castShadow = casts
    mesh.receiveShadow = true
    return mesh
  }
}
