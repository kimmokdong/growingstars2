import {
  BufferGeometry, Color, DodecahedronGeometry, Float32BufferAttribute, IcosahedronGeometry,
  Mesh, MeshLambertMaterial, SphereGeometry,
} from 'three'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import type { Style } from './world'

export type V = [number, number, number]
export const TAU = 2 * Math.PI
export const { sin, cos, abs, floor, min, max } = Math

// 장식끼리 난수 소비량에 영향을 주지 않게 장면·수목·기능별 시드를 분리한다.
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

const palette = new Map<number, Color>()
export function tint(hex: number) {
  let c = palette.get(hex)
  if (!c) { c = new Color(hex); palette.set(hex, c) }
  return c
}

// 면의 명암 경계를 유지한 채 UV에만 차이가 있는 정점을 합친다.
function shape(geometry:BufferGeometry) {
  geometry.deleteAttribute('uv')
  return mergeVertices(geometry)
}

const shapes = {
  pebble: shape(new DodecahedronGeometry(1, 0)),
  jewel: shape(new IcosahedronGeometry(1, 0)),
  crown: shape(new IcosahedronGeometry(1, 1)),
  round: shape(new SphereGeometry(1, 9, 6)),
  marble: shape(new SphereGeometry(1, 7, 4)),
  petal: shape(new SphereGeometry(1, 5, 3)),
}
export type Shape = keyof typeof shapes

// 같은 패치의 줄기, 나뭇잎, 꽃을 정점 색으로 구워 한 번에 그린다.
export class Brush {
  private p: number[] = []
  private n: number[] = []
  private c: number[] = []
  private i: number[] = []
  readonly style: Style
  constructor(style: Style) { this.style=style }

  finish(material: MeshLambertMaterial, name: string) {
    const geom = new BufferGeometry()
    geom.setAttribute('position', new Float32BufferAttribute(this.p, 3))
    geom.setAttribute('normal', new Float32BufferAttribute(this.n, 3))
    geom.setAttribute('color', new Float32BufferAttribute(this.c, 3))
    geom.setIndex(this.i)
    geom.computeBoundingSphere()
    const mesh = new Mesh(geom, material)
    mesh.name = name
    mesh.castShadow = true
    mesh.receiveShadow = true
    return mesh
  }

  tri(a: V, b: V, c: V, hex: number, l0=1, l1=l0, l2=l0) {
    const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2]
    const vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2]
    const nx=uy*vz-uz*vy, ny=uz*vx-ux*vz, nz=ux*vy-uy*vx
    const inv=1/(Math.sqrt(nx*nx+ny*ny+nz*nz)||1)
    const m=tint(hex)
    const k=this.p.length/3
    this.p.push(...a,...b,...c)
    for (let j=0; j<3; ++j) this.n.push(nx*inv,ny*inv,nz*inv)
    this.c.push(m.r*l0,m.g*l0,m.b*l0, m.r*l1,m.g*l1,m.b*l1, m.r*l2,m.g*l2,m.b*l2)
    this.i.push(k,k+1,k+2)
  }

  // 3차원 덩어리는 화풍에 따라 부드러운 타원체 또는 각진 다면체가 된다.
  ball(x:number,y:number,z:number, rx:number,ry:number,rz:number, hex:number,
       shape: Shape = this.style==='A' ? 'marble' : 'pebble', yaw=0, tilt=0, shade=.18) {
    const g=shapes[shape], pos=g.attributes.position, nor=g.attributes.normal
    const cc=cos(yaw), ss=sin(yaw), ct=cos(tilt), st=sin(tilt)
    const k=this.p.length/3, m=tint(hex)
    for (let j=0; j<pos.count; j++) {
      const xx=pos.getX(j)*rx, yy=pos.getY(j)*ry, zz=pos.getZ(j)*rz
      const dx=xx*ct-yy*st, dy=xx*st+yy*ct
      this.p.push(x+cc*dx+ss*zz,y+dy,z-ss*dx+cc*zz)
      const nx=nor.getX(j)/rx, ny=nor.getY(j)/ry, nz=nor.getZ(j)/rz
      const inv=1/Math.sqrt(nx*nx+ny*ny+nz*nz)
      const u=nx*ct-ny*st, v=nx*st+ny*ct
      this.n.push((u*cc+nz*ss)*inv,v*inv,(-u*ss+nz*cc)*inv)
      const gain=1-shade*(.42-pos.getY(j))
      this.c.push(m.r*gain,m.g*gain,m.b*gain)
    }
    if (g.index) { for (const id of g.index.array) this.i.push(k+id) }
    else { for (let j=0; j<pos.count; j++) this.i.push(k+j) }
  }

  // 기울어진 원뿔대. 양 끝은 대개 다른 가지나 수관 안에 잠긴다.
  stem(a:V,b:V,r0:number,r1:number, hex:number, sides=6) {
    const x=b[0]-a[0], y=b[1]-a[1], z=b[2]-a[2]
    const h=Math.sqrt(x*x+z*z), len=Math.sqrt(x*x+y*y+z*z)
    const ux=h ? -z/h : 1, uz=h ? x/h : 0
    const vx=y*uz/len, vy=(z*ux-x*uz)/len, vz=-y*ux/len
    let lower:V=[a[0]+ux*r0,a[1],a[2]+uz*r0]
    let upper:V=[b[0]+ux*r1,b[1],b[2]+uz*r1]
    for(let i=1;i<=sides;i++){
      const q=i*TAU/sides, dx=ux*cos(q)+vx*sin(q), dy=vy*sin(q), dz=uz*cos(q)+vz*sin(q)
      const l:V=[a[0]+dx*r0,a[1]+dy*r0,a[2]+dz*r0]
      const u:V=[b[0]+dx*r1,b[1]+dy*r1,b[2]+dz*r1]
      this.tri(lower,l,upper,hex,.79,.79,1)
      if(r1>0) this.tri(l,u,upper,hex,.79,1,1)
      lower=l; upper=u
    }
  }

  // 밑부분에서부터 넓게 벌어지고 끝만 뾰족하게 휘는 풀잎과 갈대.
  blade(at:V, angle:number, height:number, reach:number, width:number, hex:number) {
    const [x,y,z]=at, ax=cos(angle), az=sin(angle)
    const edge=(t:number,side:number):V=>{
      const w=width*side, r=reach*t*t
      return [x+ax*r-az*w, y+t*height, z+az*r+ax*w]
    }
    const a=edge(0,-.73), b=edge(0,.73), c=edge(.49,-1), d=edge(.49,1)
    const e=edge(.77,-.62), f=edge(.77,.62), tip=edge(1,0)
    this.tri(a,b,c,hex,.33,.41,.79)
    this.tri(b,d,c,hex,.41,1,.79)
    this.tri(c,d,e,hex,.79,1,.94)
    this.tri(d,f,e,hex,1,1.19,.94)
    this.tri(e,f,tip,hex,.94,1.19,1.3)
  }

  // 가운데 능선이 있는 잎. 옆으로 휘는 정도와 폭을 바꿔 수관과 관목에 쓴다.
  leaf(at:V, angle:number, rise:number, reach:number, width:number, hex:number, bend=.18, shade=.44) {
    const [x,y,z]=at, ax=cos(angle), az=sin(angle)
    const tip:V=[x+ax*reach,y+rise,z+az*reach]
    const dx=x+ax*(reach*.46-bend*rise), dz=z+az*(reach*.46-bend*rise), dy=y+rise*.54+bend*reach
    const l:V=[dx+az*width,dy,dz-ax*width]
    const r:V=[dx-az*width,dy,dz+ax*width]
    const m:V=[dx-ax*width*.23,dy+width*.39,dz-az*width*.23]
    this.tri(at,m,l,hex,shade,1.09,.92)
    this.tri(at,r,m,hex,shade,.81,1.03)
    this.tri(l,m,tip,hex,.92,1.09,1.28)
    this.tri(m,r,tip,hex,1.03,.81,1.18)
  }
}
