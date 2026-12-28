import * as T from 'three'
import { Painted, mesh, ring, flat } from '../activities/art'
import { Ribbon, StarWave } from '../activities/fx'
import { clamp, heading, distance, tau, type Point, type Plan } from './patterns'

export type Missile = Point & { id: number; yaw: number; speed: number; radius: number; t: number; paper: boolean }

function dart(p: Painted) {
  const a = [0,0,.31], b = [0,.024,-.19]
  // 중심을 접은 뒤 양쪽 끝만 들어 올린 종이비행기.
  for (const d of [-1,1]) {
    const c = [.075*d,.082,-.176], edge = [d*.237,.077,-.215]
    const triangle = (x: number[], y: number[], z: number[], color: string) => {
      const g = new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute([...x,...y,...z],3))
      g.computeVertexNormals()
      p.add(g,color)
    }
    triangle(a,b,c,'#9b8fcb')
    triangle(c,edge,a,'#fffdf1')
    triangle([.12*d,.075,-.166],[.19*d,.075,-.187],[.078*d,.054,-.061],'#d0924f')
    triangle(a,b,[0,-.082,-.19],'#6c5ca9')
    p.oval('#fff4be',.088*d,-.015,-.27,.021,.017,.089)
  }
}
function drop(p: Painted) {
  p.oval('#473b93',0,0,0,.16,.148,.176,0,0,12)
  p.oval('#6953ca',0,.029,.014,.158,.128,.17,0,0,12)
  p.oval('#b1a6ff',0,.101,.052,.103,.061,.08)
  p.oval('#fffdec',.056,.156,.038,.044,.017,.038)
  p.rod('#5749b2',0,.009,-.189,.091,.237,0,-Math.PI/2,.007)
  p.oval('#9487eb',0,0,-.368,.047,.041,.058)
  p.oval('#dbdaff',-.04,0,-.508,.023,.022,.022)
}
export class Projectiles {
  private body: T.InstancedMesh
  private shadow: T.InstancedMesh
  private temp = new T.Object3D()
  constructor(root: T.Group, paper: boolean) {
    const model = new Painted()
    if (paper) dart(model)
    else drop(model)
    const proto = model.build(new T.Group(), true)
    this.body = new T.InstancedMesh(proto.geometry,proto.material,16)
    const g = new T.RingGeometry(.62,1,24).rotateX(-Math.PI/2)
    this.shadow = new T.InstancedMesh(g,flat('#972a40',.85),16)
    this.shadow.renderOrder = 5
    this.body.frustumCulled = this.shadow.frustumCulled = false
    this.body.count = this.shadow.count = 0
    root.add(this.body,this.shadow)
  }
  draw(shots: Missile[]) {
    this.body.count = this.shadow.count = shots.length
    for (const [i, s] of shots.entries()) {
      const q = this.temp, u = Math.min(s.t/.24,1)
      const h = (s.paper ? .96 : .66) * (1-u) + .394*u + Math.sin(u*Math.PI)*.099
      q.position.set(s.x,h,s.z)
      q.scale.setScalar(1)
      q.rotation.set(0,s.yaw,s.paper ? Math.sin(s.t*11+s.id)*.44 : s.t*5,'YXZ')
      q.updateMatrix()
      this.body.setMatrixAt(i,q.matrix)
      q.rotation.set(0,0,0)
      q.scale.setScalar(s.radius)
      q.position.y = .085
      q.updateMatrix()
      this.shadow.setMatrixAt(i,q.matrix)
    }
    if (shots.length) this.body.instanceMatrix.needsUpdate = this.shadow.instanceMatrix.needsUpdate = true
  }
  dispose() { this.body.dispose(); this.shadow.dispose() }
}

function blade(parent: T.Group, color: string, arc: number, second = false) {
  const coords: number[] = [], rgba: number[] = [], index: number[] = []
  const c = new T.Color(color), white = new T.Color('#fffde3')
  for (let i=0; i<=36; i++) {
    const u = i/36, yaw = (u-.5)*arc, edge = Math.pow(Math.sin(u*Math.PI),.68)
    const y = (second ? .32 : -.24)*(u-.5)
    const side = Math.sin(yaw), front = Math.cos(yaw)
    for (const [j,width] of [.27,.056,0].entries()) {
      const r = 1 - edge*width, tint = j === 2 ? white : c
      coords.push(side*r,y + width*.41*edge,front*r)
      rgba.push(tint.r,tint.g,tint.b,edge*(j === 0 ? .05 : .99))
      if (i<36 && j<2) {
        const k = i*3 + j
        index.push(k,k+1,k+3,k+3,k+1,k+4)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  g.setIndex(index)
  const m = new T.MeshBasicMaterial({ vertexColors:true, transparent:true, side:T.DoubleSide, depthWrite:false })
  const o = mesh(parent,g,m)
  o.visible = false
  o.renderOrder = 9
  return o
}
// 마지막 장의 바깥 고리만 휘감는 종이 바람. 종이의 말린 끝과 가는 꼬리를 한 형상에 담는다.
function paperStorm(root:T.Group) {
  const coords:number[]=[], rgba:number[]=[], index:number[]=[]
  const vertex=(a:number,r:number,y:number,c:T.Color,alpha:number)=>{
    coords.push(Math.sin(a)*r,y,Math.cos(a)*r)
    rgba.push(c.r,c.g,c.b,alpha)
  }
  const cream=new T.Color('#fffeee'),fog=new T.Color('#efdcff'),gold=new T.Color('#ffd267')
  for (let i=0;i<18;i++) {
    const angle=tau*(i%6)/6+Math.floor(i/6)*.352
    const base=3.04+Math.floor(i/6)*.675+Math.sin(i*2.61)*.105
    const h=.27+(i<6?.28:.72)*(.5+.5*Math.cos(i*2.35))
    const width=(.128+.033*(i%3))/base
    for (let k=0;k<=4;k++) {
      const u=k/4, a=angle+(u-.5)*width*2
      const y=h+u*u*.16, j=coords.length/3
      vertex(a,base-.096,y,cream,.98)
      vertex(a,base+.096,y+.064,cream,.98)
      if (k<4) index.push(j,j+1,j+2,j+2,j+1,j+3)
    }
    for (let k=0;k<=12;k++) {
      const u=k/12, a=angle-width-.58*(1-u)
      const y=h*(.32+u*.68), j=coords.length/3
      const c=i%4?fog:gold
      vertex(a,base+.133*(1-u)-.049*u,y,c,0)
      vertex(a,base+.133*(1-u)+.013*u,y+.048*u,c,.87*u)
      if (k<12) index.push(j,j+1,j+2,j+2,j+1,j+3)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  g.setIndex(index)
  const m=new T.MeshBasicMaterial({vertexColors:true,transparent:true,side:T.DoubleSide,depthWrite:false})
  m.forceSinglePass=true
  const o=mesh(root,g,m)
  o.renderOrder=8
  return o
}
function constellation(root: T.Group, ruler: boolean) {
  const p = new Painted()
  for (let i=0; i<7; i++) {
    const yaw = i*tau/7, rad = i%2 ? .92 : .79, h = i%2 ? .42 : .97
    const x = Math.sin(yaw)*rad, z = Math.cos(yaw)*rad
    const star = new T.Shape()
    for (let k=0; k<10; k++) {
      const a=k*tau/10, r = k%2 ? .041 : .087
      const sx = Math.sin(a)*r, sy = Math.cos(a)*r
      if (!k) star.moveTo(sx,sy)
      else star.lineTo(sx,sy)
    }
    star.closePath()
    p.add(new T.ExtrudeGeometry(star,{depth:.016,bevelEnabled:false}),i%2 ? '#fffcc5' : '#ffca21',x,h,z,-.72,yaw,.25)
    for (let k=0; k<4; k++) {
      const t = yaw + .076 + k*.087
      const size = (.023-k*.003)
      if (ruler) p.box(k%2 ? '#46cfe0' : '#fffcec',Math.sin(t)*rad,h,Math.cos(t)*rad,size,.064-.007*k,size,t)
      else p.oval(k%2 ? '#ffcb4b' : '#fffad2',Math.sin(t)*rad,h,Math.cos(t)*rad,size,.034-.006*k,size)
    }
  }
  return p.build(root,true)
}

// 발밑 발광과 붓질은 바닥의 주황색 예고와 구별된다. 무기의 끝은 실제 손목에 붙은 본에서 읽는다.
export class Effects {
  readonly root = new T.Group()
  readonly ribbon = new Ribbon()
  private star = new StarWave()
  private stars: ReturnType<typeof constellation>
  private slash: ReturnType<typeof blade>[]
  private dash = new T.Group()
  private shock = ring(this.root,1,.062,'#fff4a1',0,.136,0,.92)
  private attack = blade(this.root,'#ff714f',2.08)
  private clawL = blade(this.root,'#ffac45',.78)
  private clawR = blade(this.root,'#ffac45',.78,true)
  private shockAge = 0
  private shockRange = 0
  private storm?: ReturnType<typeof paperStorm>
  constructor(ruler: boolean, private reduced: boolean) {
    const color = ruler ? '#339bff' : '#ff8e17'
    this.slash = [blade(this.root,color,1.92),blade(this.root,ruler ? '#5ceaff' : '#ffba32',2.42,true)]
    this.stars = constellation(this.root,ruler)
    this.root.add(this.ribbon.root,this.star.root,this.dash)
    for (let i=0; i<3; i++) ring(this.dash,1,.096,i===2 ? '#fff9bd':'#90fff5',0,.105,0,.72)
    this.clear()
  }
  clear() {
    if (this.storm) this.storm.visible=false
    this.ribbon.clear()
    this.star.root.visible = this.stars.visible = this.shock.visible = this.dash.visible = false
    for (const q of [...this.slash,this.attack,this.clawL,this.clawR]) q.visible = false
    this.shockAge = 0
  }
  burst(pos: Point, radius: number) {
    this.shockAge = .3
    this.shockRange = radius
    this.shock.position.set(pos.x,.102,pos.z)
  }
  animate(dt: number) {
    if (this.storm) this.storm.visible=false
    this.shockAge = Math.max(0,this.shockAge-dt)
    this.shock.visible = this.shockAge > 0
    if (this.shock.visible) {
      const f = this.shockAge/.30
      this.shock.scale.setScalar(this.shockRange*(1-.86*f*f))
      this.shock.material.opacity = f
    }
    this.attack.visible = this.clawL.visible = this.clawR.visible = false
    this.star.root.visible = this.stars.visible = this.dash.visible = false
    for (const q of this.slash) q.visible = false
  }
  swipe(at: Point, yaw: number, u: number, combo: number) {
    const o = this.slash[combo], k = clamp((u-.185)/.482)
    o.visible = k>0 && k<1
    if (!o.visible) return
    o.material.opacity = Math.sin(k*Math.PI)*(this.reduced ? .52 : 1)
    o.position.set(at.x,.72,at.z)
    o.rotation.y = yaw+(k-.48)*(combo ? -1.38 : 1.29)
    o.scale.setScalar((combo ? 1.57 : 1.44)*(.83+.17*Math.sin(k*Math.PI)))
  }
  blink(a: Point, b: Point, u: number) {
    this.dash.visible = true
    const yaw = heading(a,b), d = distance(a,b)
    this.dash.position.set(a.x,0,a.z)
    this.dash.rotation.y = yaw
    for (const [i, child] of this.dash.children.entries()) {
      const ring = child as T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
      ring.position.z = d*i*.34
      ring.scale.set(.26+i*.05,.24+i*.03,1)
      ring.material.opacity = clamp(1-u)*(.32+.21*i)
    }
  }
  spell(at: Point, u: number, radius: number) {
    const r = this.star.tick(at,u,radius)
    const s = this.stars
    s.visible = u > .08 && u < .94
    s.position.set(at.x,.18,at.z)
    s.rotation.y = (this.reduced ? -.62 : -tau*.845)*u
    const k = clamp((.94-u)/.24)
    s.scale.set(r*(.68+.32*k),.3+1.03*k,r*(.68+.32*k))
    return r
  }
  sweep(plan: Plan, u: number) {
    const zone = plan.regions[0]
    if (plan.pattern==='eye') {
      const o = this.storm ??= paperStorm(this.root)
      o.visible=true
      o.position.set(plan.start.x,0,plan.start.z)
      o.rotation.y=this.reduced?.23*u:u*3.22
      o.material.opacity=Math.sin(u*Math.PI)*(this.reduced?.48:1)
      o.scale.y=.46+.54*Math.sin(u*Math.PI)
      return
    }
    if (zone.shape !== 'fan') return
    const pincers = plan.pattern === 'pincer'
    const k = clamp(pincers ? (u-.24)/.70 : (u-.34)/.56)
    if (!k || k === 1) return
    const height = plan.pattern === 'wing' ? .96 : .53
    const at = plan.start
    const draw = (q: ReturnType<typeof blade>, offset: number) => {
      q.visible = true
      q.position.set(at.x,height,at.z)
      q.material.opacity = Math.sin(k*Math.PI)
      q.rotation.y = plan.yaw+offset
      q.scale.setScalar(zone.radius*.94)
    }
    if (pincers) {
      draw(this.clawL,-zone.half*(1-k))
      draw(this.clawR,zone.half*(1-k))
    } else draw(this.attack,(k-.5)*zone.half*1.46)
  }
}
