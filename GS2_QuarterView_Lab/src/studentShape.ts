import {
  Bone, BufferGeometry, Color, Float32BufferAttribute, Group, Matrix4, MeshLambertMaterial,
  Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3
} from 'three'
import type { Style } from './world.ts'

export type XYZ = [number, number, number]
type Row = [y: number, rx: number, rz: number, z?: number, x?: number, light?: number]
const tau = Math.PI * 2
const materials = new Map<Style, MeshLambertMaterial>()

// 캐릭터에 한정한 조명. 추가 렌더 패스 없이 A는 부드러운 하이라이트,
// B는 청록빛 3단계 셀 명암, C는 얇은 가장자리 반사광을 적용한다.
function studentMaterial(style: Style) {
  const existing = materials.get(style)
  if (existing) return existing
  const mat = new MeshLambertMaterial({vertexColors:true})
  mat.customProgramCacheKey = () => 'gs2-student-' + style
  mat.onBeforeCompile = shader => {
    // 관절마다 로컬 좌표를 사용하므로 가중치가 있는 한 본만 읽는다.
    shader.vertexShader = shader.vertexShader
      .replace('#include <skinbase_vertex>', `
        mat4 jointMatrix = bindMatrixInverse * getBoneMatrix(skinIndex.x);
      `)
      .replace('#include <skinnormal_vertex>', `
        mat3 axes = mat3(jointMatrix);
        vec3 lengthsSq = vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
        objectNormal = axes * (objectNormal / max(lengthsSq,vec3(1e-8)));
      `)
      .replace('#include <skinning_vertex>', `
        transformed = (jointMatrix * vec4(transformed,1.0)).xyz;
      `)
    const finish = style==='A' ? `
      float spot = pow(max(0.,dot(normal,vec3(-.39,.48,.785))),11.);
      outgoingLight = outgoingLight*.85 + diffuseColor.rgb*.27 + vec3(.094,.087,.078)*spot;
      outgoingLight += vec3(.044,.039,.038)*rim*rim;
    ` : style==='B' ? `
      vec3 tone = vec3(.45,.59,.78)
        + vec3(.41,.29,.15)*smoothstep(.12,.18,light)
        + vec3(.41,.33,.14)*smoothstep(.64,.69,light);
      outgoingLight = mix(outgoingLight,diffuseColor.rgb*tone,.72);
      outgoingLight += vec3(.024,.037,.059)*smoothstep(.83,.88,light);
      outgoingLight *= mix(.62,1.,smoothstep(.04,.32,normal.z));
    ` : `
      float broad = smoothstep(-.37,.72,light);
      outgoingLight = mix(outgoingLight,diffuseColor.rgb*mix(vec3(.47,.51,.63),vec3(1.18,1.12,1.14),broad),.58);
      outgoingLight += vec3(.059,.079,.118)*rim*rim*smoothstep(-.72,.34,normal.y);
      outgoingLight *= mix(.57,1.,smoothstep(.11,.272,normal.z));
    `
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `
      float light = dot(normal,vec3(-.537,.528,.658));
      float rim = 1.0-clamp(normal.z,0.,1.);
      ${finish}
      #include <opaque_fragment>
    `)
  }
  materials.set(style,mat)
  return mat
}

const colors = new Map<string, Color>()
const shade = (c: string) => {
  let col = colors.get(c)
  if (!col) { col = new Color(c); colors.set(c, col) }
  return col
}

export function tone(c: string, factor: number) {
  return '#' + shade(c).clone().multiplyScalar(factor).getHexString()
}

// 모든 조각을 관절 로컬 좌표에 조립한다. 한 학생의 색과 관절 정보를 한 번에 GPU로 보낸다.
export class Tailor {
  readonly root = new Group()
  private positions: number[] = []
  private rgb: number[] = []
  private joints: number[] = []
  private triangles: number[] = []
  private weights: number[] = []
  private bones: Bone[] = []
  private active = 0
  readonly low: boolean
  readonly style: Style
  constructor(style: Style, low: boolean) {
    this.style = style
    this.low = low
  }
  joint(name: string, parent?: Bone, x = 0, y = 0, z = 0) {
    const b = new Bone()
    b.name = name
    b.position.set(x, y, z)
    if (parent) parent.add(b)
    this.bones.push(b)
    this.active = this.bones.length - 1
    return b
  }
  at(b: Bone) { this.active = this.bones.indexOf(b) }

  private vertex(x: number, y: number, z: number, c: string, light = 1) {
    const col = shade(c)
    const count = this.positions.length / 3
    this.positions.push(x, y, z)
    this.rgb.push(col.r * light, col.g * light, col.b * light)
    this.joints.push(this.active, 0, 0, 0)
    this.weights.push(1, 0, 0, 0)
    return count
  }
  private face(a: number, b: number, c: number, flat: boolean) {
    if (!flat) {
      this.triangles.push(a, b, c)
      return
    }
    for (const p of [a, b, c]) {
      this.triangles.push(this.positions.length / 3)
      const i = p * 3
      this.positions.push(this.positions[i], this.positions[i + 1], this.positions[i + 2])
      this.rgb.push(this.rgb[i], this.rgb[i + 1], this.rgb[i + 2])
      this.joints.push(this.active, 0, 0, 0)
      this.weights.push(1, 0, 0, 0)
    }
  }
  private close(start: number, n: number, rows: number, flat: boolean, cap: boolean) {
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      for (let i = 1; i < rows; i++) {
        const t = start + (i - 1) * n
        this.face(t + j, t + k, t + j + n, flat)
        this.face(t + k, t + k + n, t + j + n, flat)
      }
      if (cap && j > 0 && j < n - 1) {
        const last = start + (rows - 1) * n
        this.face(start, start + k, start + j, flat)
        this.face(last, last + j, last + k, flat)
      }
    }
  }

  // y축을 따라 움직이는 단면. power<1은 신발 밑창과 가방처럼 각이 둥근 모서리다.
  rows(c: string, data: Row[], n = this.low ? 6 : 10, power = 1, flat = false) {
    if (this.low) n = Math.min(n, n>=9?8:6)
    const start = this.positions.length / 3
    for (const [y, rx, rz, z = 0, x = 0, light = 1] of data) {
      for (let j = 0; j < n; j++) {
        const angle = (j + .5) * tau / n
        const u = Math.sin(angle), v = Math.cos(angle)
        const dx = power === 1 ? u : Math.sign(u) * Math.abs(u) ** power
        const dz = power === 1 ? v : Math.sign(v) * Math.abs(v) ** power
        this.vertex(x + rx * dx, y, z + rz * dz, c, light)
      }
    }
    this.close(start, n, data.length, flat, true)
  }

  oval(c: string, p: XYZ, rad: XYZ, n = this.low ? 5 : 8, steps = this.low ? 3 : 5, flat = false) {
    const [x,y,z] = p, [rx,ry,rz] = rad
    const rows: Row[] = []
    for (let i = 0; i < steps; i++) {
      const a = Math.PI * ((i + .3) / (steps - .4) - .5)
      rows.push([y + ry * Math.sin(a), rx * Math.cos(a), rz * Math.cos(a), z, x, .94 + Math.sin(a) * .07])
    }
    this.rows(c, rows, n, 1, flat)
  }

  link(c: string, a: XYZ, b: XYZ, r: number, end = r, n = 6, flat = false) {
    if (this.low) n = Math.min(n,4)
    const dir = new Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]).normalize()
    const side = Math.abs(dir.y) < .95 ? new Vector3(0,1,0) : new Vector3(1,0,0)
    const right = new Vector3().crossVectors(dir, side).normalize()
    side.crossVectors(right, dir)
    const start = this.positions.length / 3
    for (const p of [a,b]) {
      const radius = p === a ? r : end
      for (let j = 0; j < n; j++) {
        const t = tau * j / n
        const u = radius * Math.cos(t), v = radius * Math.sin(t)
        this.vertex(p[0]+u*side.x+v*right.x,p[1]+u*side.y+v*right.y,p[2]+u*side.z+v*right.z,c)
      }
    }
    this.close(start,n,2,flat,true)
  }

  // 굵기가 변하고 휘는 머리카락과 천 주름. 앞쪽으로 둥글게 솟은 가운데 능선을 낸다.
  lock(c: string, pts: XYZ[], widths: number[], depth: number, axis: XYZ, flat = this.style === 'B') {
    const start = this.positions.length / 3
    const cross = new Vector3(...axis).normalize()
    const n = this.low ? 4 : flat ? 5 : 8
    for (let i = 0; i < pts.length; i++) {
      const at = pts[i], a = pts[Math.max(0,i-1)], b = pts[Math.min(pts.length-1,i+1)]
      const d = new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      const right = new Vector3().crossVectors(d,cross).normalize()
      const normal = new Vector3().crossVectors(right,d)
      for (let j = 0; j < n; j++) {
        const u = Math.cos(tau*j/n) * widths[i] * depth
        const v = Math.sin(tau*j/n) * widths[i]
        this.vertex(at[0]+right.x*v+normal.x*u,at[1]+right.y*v+normal.y*u,at[2]+right.z*v+normal.z*u,c,1.12-.23*i/(pts.length-1))
      }
    }
    this.close(start,n,pts.length,flat,true)
  }

  star(c: string, x: number, y: number, z: number, size: number, side: 1|-1) {
    const center = this.vertex(x,y,z+side*size*.19,c,1.28)
    for (let j = 0; j < 10; j++) {
      const t = j * Math.PI / 5
      const r = size * (j%2 === 0 ? 1 : .49)
      this.vertex(x-side*r*Math.sin(t),y+r*Math.cos(t),z,c)
    }
    for (let j = 0; j < 10; j++) this.face(center,center+1+j,center+1+(j+1)%10,true)
  }

  finish() {
    const geo = new BufferGeometry()
    // 평면 법선을 얻으려고 삼각형 단위로 복제한 단면의 원본은 GPU에 보낼 필요가 없다.
    const offsets = new Int32Array(this.positions.length/3).fill(-1)
    let count = 0
    for (const i of this.triangles) offsets[i]=0
    for (let i=0;i<offsets.length;i++) if (offsets[i]===0) {
      offsets[i] = count
      for (let j=0;j<3;j++) {
        this.positions[count*3+j] = this.positions[i*3+j]
        this.rgb[count*3+j] = this.rgb[i*3+j]
      }
      this.joints[count*4] = this.joints[i*4]
      count++
    }
    this.positions.length = this.rgb.length = count*3
    this.joints.length = this.weights.length = count*4
    for (let i=0;i<this.triangles.length;i++) this.triangles[i] = offsets[this.triangles[i]]
    geo.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    geo.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    geo.setAttribute('skinIndex',new Uint16BufferAttribute(this.joints,4))
    geo.setAttribute('skinWeight',new Float32BufferAttribute(this.weights,4))
    geo.setIndex(this.triangles)
    geo.computeVertexNormals()
    const mat = studentMaterial(this.style)
    const mesh = new SkinnedMesh(geo,mat)
    mesh.name = '학생 · ' + this.style
    mesh.castShadow = true
    mesh.receiveShadow = false
    mesh.add(this.bones[0])
    // 정점이 이미 관절 기준이므로 역 바인드 행렬은 항등이다.
    mesh.bind(new Skeleton(this.bones,this.bones.map(()=>new Matrix4())),new Matrix4())
    mesh.boundingSphere = new Sphere(new Vector3(0,.77,0),1.88)
    this.root.add(mesh)
    return this.root
  }
}
