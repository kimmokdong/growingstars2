import * as T from 'three'
import { gardenParts } from './garden'
import { parkParts } from './park'
import { createStudent } from './student'
import { FRIENDS, clamp, type Actor } from './motion'
import { finishBuild, groundY, type Obstacle, type Point, type Scenery, type Student, type Style } from './world'
import type { Simulation } from './simulation'

const theta = Math.PI / 4, phi = Math.PI * 48 / 180
export const EYE = new T.Vector3(Math.sin(theta)*Math.cos(phi),Math.sin(phi),Math.cos(theta)*Math.cos(phi))
export const BASE_SPAN = 8.5
export const FEET = .61
const direction = EYE.clone().multiplyScalar(30)
const target = new T.Vector3(), pt = new T.Vector3(), tmp = new T.Object3D()
const ray = new T.Raycaster()
const hits: T.Intersection[] = []
const samples = [[0,1.32],[.17,1.03],[-.17,1.03],[0,.76],[0,.38],[0,.13]]
type Cover = { root: T.Object3D; box: T.Box3; faded: boolean; originals: Map<T.Mesh,T.Material | T.Material[]>; ghost: Map<T.Mesh,T.Material | T.Material[]> }
interface SetDesign {
  park: Scenery
  garden: Scenery
  root: T.Group
  pupils: Student[]
  covers: Cover[]
  obstacles: Obstacle[]
}
function ghostOf(source: T.Material) {
  const m = source.clone()
  m.transparent = true
  m.opacity = .18
  m.depthWrite = false
  m.forceSinglePass = true
  return m
}

function coverObject(root: T.Object3D): Cover {
  return { root, box: new T.Box3().setFromObject(root), faded: false, originals: new Map(), ghost: new Map() }
}
function fade(c: Cover, state: boolean) {
  if (state === c.faded) return
  if (!c.originals.size) {
    c.root.traverse(o=>{
      if (o instanceof T.Mesh) {
        c.originals.set(o,o.material)
        c.ghost.set(o,Array.isArray(o.material) ? o.material.map(ghostOf) : ghostOf(o.material))
      }
    })
  }
  for (const [mesh,m] of (state ? c.ghost : c.originals)) mesh.material = m
  c.faded = state
}

// 여러 높이에서 카메라 쪽으로 쏜 광선으로 실제로 겹친 나무나 담만 찾는다.
function obstructs(c: Cover, p: Point, y: number) {
  for (const [delta,h] of samples) {
    pt.set(p.x + delta * Math.SQRT1_2,y+h,p.z - delta * Math.SQRT1_2)
    ray.set(pt,EYE)
    if (!ray.ray.intersectsBox(c.box)) continue
    hits.length = 0
    ray.intersectObject(c.root,true,hits)
    if (hits.length) return true
  }
  return false
}

// 방향은 햇빛과 같지만, 움직이는 물체의 깊이 맵은 만들지 않는다.
// 캐릭터와 종이 뭉치가 땅에서 떨어져 보이지 않도록 작은 고정 도장을 한 번 그린다.
function shadowTexture(kind: 'feet' | 'pupil' | 'paper') {
  const el = document.createElement('canvas')
  el.width = el.height = 96
  const ctx = el.getContext('2d')!
  const g = ctx.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,'rgba(255,255,255,.90)')
  g.addColorStop(.58,'rgba(255,255,255,.84)')
  g.addColorStop(.83,'rgba(255,255,255,.60)')
  g.addColorStop(1,'rgba(255,255,255,0)')
  if(kind==='feet') {
    ctx.fillStyle = g
    ctx.fillRect(0,0,96,96)
  } else {
    ctx.fillStyle='#fff'
    ctx.strokeStyle='#fff'
    const oval=(x:number,z:number,rx:number,rz:number)=>{
      ctx.beginPath()
      ctx.ellipse(x,z,rx,rz,0,0,Math.PI*2)
      ctx.fill()
    }
    if(kind==='pupil') {
      oval(48,23,24,18)
      oval(48,46,23,19)
      oval(32,45,13,10)
      oval(64,43,11,9)
      ctx.lineCap='round'
      ctx.lineWidth=14
      ctx.beginPath()
      ctx.moveTo(40,55); ctx.lineTo(35,74)
      ctx.moveTo(54,54); ctx.lineTo(60,71)
      ctx.stroke()
    } else {
      for (const [x,y,r] of [[48,48,32],[11,52,10],[85,48,10]]) {
        ctx.beginPath()
        for(let i=0;i<9;i++) {
          const a=i*Math.PI*2/9, d=r*(.94+.088*Math.cos(i*2.24))
          ctx.lineTo(x+d*Math.cos(a),y+d*1.33*Math.sin(a))
        }
        ctx.closePath()
        ctx.fill()
      }
    }
  }
  return new T.CanvasTexture(el)
}
function stamps(shape:'feet'|'pupil'|'paper',opacity:number) {
  const mesh = new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({
    map:shadowTexture(shape), transparent:true,color:0x112f3d,opacity,depthWrite:false
  }),26)
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return mesh
}
export class Stage {
  renderer: T.WebGLRenderer
  scene = new T.Scene()
  camera = new T.OrthographicCamera(-1,1,1,-1,.1,78)
  sun = new T.DirectionalLight(0xffefd6,2.05)
  hemi = new T.HemisphereLight(0xf5faff,0xd5e3fc,1.85)
  focus = new T.Vector3(0,.012,0)
  width = 1280
  height = 720
  zoom = 1
  span = BASE_SPAN
  density = 1
  style: Style = 'B'
  designs = new Map<Style,SetDesign>()
  private preparing = new Map<Style,Generator<void,SetDesign>>()
  visibleCount = 0
  faded: string[] = []
  low = false
  shadows = stamps('feet',.26)
  students = stamps('pupil',.31)
  papers = stamps('paper',.31)
  get design() { return this.designs.get(this.style)! }

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
    this.renderer.setClearColor(0xb4d64d)
    this.renderer.outputColorSpace = T.SRGBColorSpace
    this.sun.position.set(-4.75,14,6.9)
    this.sun.target.position.set(-1.2,0,0)
    const shadow = this.sun.shadow
    this.sun.castShadow = true
    shadow.mapSize.set(1536,1536)
    Object.assign(shadow.camera,{left:-15.5,right:15.5,bottom:-15.5,top:15.5,near:.1,far:38})
    shadow.camera.updateProjectionMatrix()
    shadow.bias = -.00032
    shadow.normalBias = .016
    shadow.radius = .88
    shadow.intensity = .99
    this.scene.add(this.sun,this.sun.target,this.hemi,this.shadows,this.students,this.papers)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.renderer.shadowMap.autoUpdate = false
    // 3D 본 패스뿐 아니라 그림자 생성에 들어간 호출과 삼각형도 집계한다.
    this.renderer.info.autoReset = false
    this.change('B')
    this.resize()
    this.frameCamera()
  }
  private *artParts(style: Style): Generator<void,SetDesign> {
    const garden = yield* gardenParts(style)
    yield
    const park = yield* parkParts(style)
    yield
    const root = new T.Group()
    root.add(park.root,garden.root)
    root.updateMatrixWorld(true)
    const covers = [...park.occluders,...garden.occluders].map(coverObject)
    const design = {root,park,garden,covers,pupils:[] as Student[],obstacles:[...park.obstacles,...garden.obstacles]}
    for(let n=1;n<=5;n++){
      yield
      this.fillStudents(style,n,design)
    }
    this.designs.set(style,design)
    this.preparing.delete(style)
    return design
  }
  private pieces(style:Style) {
    let pending=this.preparing.get(style)
    if(!pending){
      pending=this.artParts(style)
      this.preparing.set(style,pending)
    }
    return pending
  }
  // 조립 중인 장면은 렌더러에 넣지 않는다. 키를 먼저 눌러도 같은 작업을 그대로 이어간다.
  prepare(style:Style,ms:number) {
    if(this.designs.has(style))return true
    const parts=this.pieces(style)
    const end=performance.now()+ms
    do {
      if(parts.next().done)return true
    }while(performance.now()<end)
    return false
  }
  fillStudents(style: Style, count: number,design=this.designs.get(style)!) {
    while(design.pupils.length < count) {
      const i = design.pupils.length
      const pupil = createStudent(style,FRIENDS[i] ?? 'extra',i)
      pupil.root.traverse(o => { o.castShadow = false })
      design.root.add(pupil.root)
      design.pupils.push(pupil)
    }
  }
  change(style: Style) {
    if (this.design) this.scene.remove(this.design.root)
    const d = this.designs.get(style) ?? finishBuild(this.pieces(style))
    this.style = style
    this.scene.add(d.root)
    this.hemi.color.set(style === 'A' ? 0xfff8f5 : style === 'B' ? 0xe6faff : 0xe8f4ff)
    this.hemi.groundColor.set(style === 'A' ? 0xffdfd5 : style === 'B' ? 0xb5cfee : 0xc6cec9)
    this.hemi.intensity = style === 'C' ? 1.92 : 1.85
    this.sun.color.set(style === 'C' ? 0xfff0cf : 0xffefd9)
    this.sun.intensity = style === 'C' ? 1.82 : 2.05
    this.renderer.shadowMap.needsUpdate = true
  }
  resize() {
    this.width = innerWidth
    this.height = innerHeight
    const aspect = this.width / this.height
    this.span = Math.max(BASE_SPAN,Math.min(14.2,13.87 / aspect)) / this.zoom
    this.density = Math.min(1.5,devicePixelRatio || 1,Math.sqrt(2304000/(this.width*this.height))) * (this.low ? .75 : 1)
    this.renderer.setPixelRatio(this.density)
    this.renderer.setSize(this.width,this.height,false)
    this.camera.left = -aspect * this.span / 2
    this.camera.right = -this.camera.left
    this.camera.top = this.span * FEET
    this.camera.bottom = this.span * (FEET - 1)
    this.camera.updateProjectionMatrix()
  }
  magnify(delta:number) {
    this.zoom = Math.round(clamp(this.zoom + delta,.8,1.65)*100)/100
    this.resize()
  }
  follow(p: Point,dt: number,snap = false) {
    target.set(p.x,groundY(p.x,p.z),p.z)
    this.focus.lerp(target,snap?1:1-Math.exp(-dt*14))
  }
  frameCamera() {
    this.camera.position.copy(this.focus).add(direction)
    this.camera.lookAt(this.focus)
    this.camera.updateMatrixWorld()
  }
  project(x:number,y:number,z:number) {
    pt.set(x,y,z).project(this.camera)
    return { x: (pt.x + 1) * this.width * .5, y: (1 - pt.y) * this.height * .5 }
  }
  contact(mesh:T.InstancedMesh,x:number,y:number,z:number,w:number,d:number,angle=0,slope=0) {
    tmp.position.set(x,y,z)
    tmp.rotation.set(0,angle,slope,'ZXY')
    tmp.scale.set(w,1,d)
    tmp.updateMatrix()
    mesh.setMatrixAt(mesh.count++,tmp.matrix)
  }
  place(s: Simulation, actors: Actor[]) {
    this.frameCamera()
    const d = this.design
    const h = groundY(s.hero.x,s.hero.z)
    this.faded.length = 0
    for (const c of d.covers) {
      const covered = obstructs(c,s.hero,h)
      fade(c,covered)
      if (covered) this.faded.push(c.root.name)
    }
    d.garden.update(s.time,!!s.berryTimer,s.discovered,!!s.flowerTimer)
    d.park.update(s.time,!!s.berryTimer,s.discovered)
    this.fillStudents(this.style,actors.length)
    this.shadows.count=this.students.count=this.papers.count=0
    this.visibleCount = 0
    d.pupils.forEach((student,i)=>{
      const a = actors[i]
      if (!a) { student.root.visible = false; return }
      const y = groundY(a.x,a.z)
      pt.set(a.x,y+.73,a.z).project(this.camera)
      student.root.visible = Math.abs(pt.x)<1.22 && Math.abs(pt.y)<1.38
      if (!student.root.visible) return
      if (Math.abs(pt.x)<1 && Math.abs(pt.y)<1) this.visibleCount++
      student.root.position.set(a.x,y,a.z)
      student.root.rotation.y = a.yaw
      student.pose(a)
      const slope = Math.atan((groundY(a.x+.02,a.z)-groundY(a.x-.02,a.z)) * 25)
      this.contact(this.shadows,a.x,y+.016,a.z,.55,.39,0,slope)
      const length=a.action==='gather' || a.action==='dodge'?.81:1.14
      const dx=length*.126
      this.contact(this.students,a.x+dx,y+.019+Math.tan(slope)*dx,a.z-.245*length,
        this.style==='A'?1.04:this.style==='B'?.92:.81,length,-.47,slope)
    })
    for (const m of s.enemies) if (m.hp>0) this.contact(this.papers,m.x+.15,.023,m.z-.29,1.04,.74,.76)
    for (const pool of [this.shadows,this.students,this.papers]) pool.instanceMatrix.needsUpdate = true
  }
  render() {
    this.renderer.info.reset()
    this.renderer.render(this.scene,this.camera)
  }
}
