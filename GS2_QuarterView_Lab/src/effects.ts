import * as T from 'three'
import { Brush } from './gardenMesh'
import { Crumple } from './foe'
import { TAU, clamp, direction } from './motion'
import { DISCOVERY, FISHER, RIVER, WATER, groundY, type Point, type Style } from './world'
import type { GameEvent, Simulation } from './simulation'
import type { Stage } from './stage'

const v = new T.Vector3(), w = new T.Vector3()
const tmp = new T.Object3D()
function ink(color: number, opacity=1) {
  return new T.MeshBasicMaterial({color,opacity,transparent:true,side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
}
function ring(size: number, width: number, color: number, opacity=1, arc=TAU) {
  const r = new T.Mesh(new T.RingGeometry(size-width,size,64,1,0,arc).rotateX(-Math.PI/2),ink(color,opacity))
  return r
}
function starShape(radius: number, inner: number) {
  const shape = new T.Shape()
  for (let i=0;i<10;i++) {
    const a = i*Math.PI/5, d = i%2 ? inner : radius
    if (i===0) shape.moveTo(Math.sin(a)*d,Math.cos(a)*d)
    else shape.lineTo(Math.sin(a)*d,Math.cos(a)*d)
  }
  shape.closePath()
  return shape
}
function star(color: number) {
  return new T.Mesh(new T.ExtrudeGeometry(starShape(.25,.124),{depth:.044,bevelThickness:.021,bevelSize:.018,bevelSegments:1}).center(),new T.MeshLambertMaterial({ color,emissive:0xffad14,emissiveIntensity:.42 }))
}

function minnow() {
  const b=new Brush('B')
  b.ball(.026,0,0,.227,.107,.079,0x8cdfff,'round')
  b.ball(.017,.047,-.005,.2,.079,.066,0x168fc1,'round')
  b.ball(.045,-.044,.006,.19,.064,.076,0xfff7de,'round')
  b.tri([-.11,.075,0],[-.06,.188,0],[.076,.097,0],0x38b3e7)
  b.tri([-.142,.005,0],[-.309,.134,0],[-.262,0,0],0x2aaddb)
  b.tri([-.142,.005,0],[-.262,0,0],[-.309,-.126,0],0x138acb)
  for(const d of [-1,1]){
    b.tri([.018,.003,.086*d],[-.103,-.09,.114*d],[-.1,.003,.078*d],0xffb637)
    b.ball(.164,.021,.061*d,.039,.039,.014,0xf5ffff,'round')
    b.ball(.173,.02,.073*d,.023,.026,.008,0x0a344d,'round')
    b.ball(.179,.029,.08*d,.007,.008,.003,0xffffff,'jewel')
    for(let i=0;i<4;i++)b.ball(-.09+i*.052,.047,.071*d,.012,.02,.006,0xaafaff,'jewel')
  }
  const fish=b.finish(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide,emissive:0x051522}),'은빛 피라미')
  fish.castShadow=false
  return fish
}
function slipstream() {
  const geom=new T.BufferGeometry()
  const pos:number[]=[],rgb:number[]=[]
  for (const [x,y,z,width] of [[-.23,.26,.01,.065],[.18,.47,.14,.048],[.105,.13,0,.057],[-.122,.61,.31,.039],[.27,.19,.18,.04]]) {
    for (const [w,depth] of [[0,z],[-width,.81],[width,.81],[width,.81],[-width,.81],[0,1]]) {
      pos.push(x+w,y+w*.26,depth)
      rgb.push(depth===z?.07:.79,depth===z?.54:1,1)
    }
  }
  geom.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geom.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  const mat=ink(0xffffff)
  mat.vertexColors=true
  return new T.Mesh(geom,mat)
}

class FishingLine {
  group = new T.Group()
  bobber = new T.Group()
  wave = [ring(1,.055,0xbbffff),ring(1,.04,0xedffff)]
  coords = new T.BufferAttribute(new Float32Array(13*3),3)
  target = new T.Vector3()
  constructor() {
    const geom = new T.BufferGeometry()
    geom.setAttribute('position',this.coords)
    const line = new T.Line(geom,new T.LineBasicMaterial({color:0xfff8d9,transparent:true,opacity:.94,depthWrite:false}))
    line.frustumCulled = false
    this.group.add(line,this.bobber,...this.wave)
    const red = new T.MeshLambertMaterial({color:0xff3025,emissive:0x480d00})
    const white = new T.MeshLambertMaterial({color:0xfffae2,emissive:0x353530})
    const lower = new T.Mesh(new T.SphereGeometry(.075,12,7),red)
    const upper = new T.Mesh(new T.SphereGeometry(.074,12,7,0,TAU,0,Math.PI/2),white)
    upper.position.y=.008
    const stem = new T.Mesh(new T.CylinderGeometry(.013,.021,.121,8),red)
    stem.position.y=.111
    this.bobber.add(lower,upper,stem)
  }
  update(t:number,tip:T.Object3D,point:Point,bite:boolean,amount=1) {
    const bob = Math.sin(t*(bite?23:4.6))*(bite?.077:.009)
    const lift = Math.sin(amount*Math.PI)*.39
    tip.getWorldPosition(v)
    this.target.set(point.x,WATER+.031+bob,point.z)
    w.lerpVectors(v,this.target,amount)
    w.y += lift
    this.bobber.position.copy(w)
    this.bobber.rotation.z = bite ? Math.sin(t*23)*.44 : Math.cos(t*4.61)*.074
    this.coords.needsUpdate = true
    for (let i=0;i<=12;i++) {
      const p=i/12
      this.coords.setXYZ(i,v.x+(w.x-v.x)*p,v.y+(w.y+.147-v.y)*p - Math.sin(Math.PI*p)*.1*amount,v.z+(w.z-v.z)*p)
    }
    this.wave.forEach((r,i)=>{
      const k = ((t*(bite?2.6:.86)+i*.5)%1)
      r.visible = amount>=.999
      r.position.set(point.x,WATER+.024,point.z)
      r.scale.setScalar(.076+(bite?.38:.277)*k)
      r.material.opacity = .93*(1-k)
    })
  }
}

function ribbon(start:number,end:number,inner:number,outer:number,rise:number,color:number) {
  const coords:number[]=[], indices:number[]=[]
  for(let i=0;i<=56;i++) {
    const p=i/56,a=start+(end-start)*p
    const thickness = (outer-inner)*Math.pow(Math.sin(p*Math.PI),.66)
    for (const r of [outer-thickness,outer]) coords.push(Math.sin(a)*r,p*rise,Math.cos(a)*r)
    const j=2*i
    if(i) indices.push(j-2,j-1,j,j,j-1,j+1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(coords,3))
  g.setIndex(indices)
  return new T.Mesh(g,ink(color))
}

class Discovery {
  group = new T.Group()
  medal = star(0xffec37)
  halo = ring(.63,.037,0xfff6b1)
  rays = ring(.73,.017,0xffe24e)
  constructor() {
    const block = new T.Mesh(new T.CylinderGeometry(.418,.52,.16,10),new T.MeshLambertMaterial({color:0x4c8291}))
    block.position.y=.086
    const top = new T.Mesh(new T.CylinderGeometry(.421,.425,.048,10),new T.MeshLambertMaterial({color:0x81f0cb}))
    top.position.y=.177
    const crown = new T.Mesh(new T.TorusGeometry(.33,.032,8,10),new T.MeshLambertMaterial({color:0xffc850}))
    crown.rotation.x=Math.PI/2
    crown.position.y=.205
    this.group.position.set(DISCOVERY.x,.025,DISCOVERY.z)
    this.group.add(this.medal,this.halo,this.rays,block,top,crown)
  }
  update(t:number,found:boolean) {
    this.medal.position.y = found?.222:.91+.113*Math.sin(t*3)
    this.medal.rotation.set(found?-Math.PI/2:-.77,.77+(found?0:.67*Math.sin(t*2.24)),found?0:.14*Math.sin(t*3),'YXZ')
    this.medal.scale.setScalar(found?.81:1.36)
    this.rays.scale.setScalar(1+(t%1)*.39)
    this.rays.material.opacity = 1-t%1
    this.rays.visible=!found
    this.halo.material.opacity=found?.24:.82
  }
}

type Particles = T.InstancedMesh<T.BufferGeometry,T.MeshBasicMaterial>
function particles(geom:T.BufferGeometry): Particles {
  const m = new T.InstancedMesh(geom,new T.MeshBasicMaterial(),440)
  m.frustumCulled = false
  m.instanceMatrix.setUsage(T.DynamicDrawUsage)
  m.setColorAt(0,new T.Color(0xffffff))
  return m
}
const color = new T.Color()
function particle(pool: Particles,x:number,y:number,z:number,sz:number,hex:number,angle=0,length=1) {
  if (pool.count >= 440 || sz<=.0001) return
  tmp.position.set(x,y,z)
  tmp.rotation.set(-.77,.785,angle,'YXZ')
  tmp.scale.set(sz,sz*length,sz)
  tmp.updateMatrix()
  pool.setMatrixAt(pool.count,tmp.matrix)
  pool.setColorAt(pool.count++,color.setHex(hex))
}
function emit(pool: Particles, e:GameEvent, t:number) {
  const p = clamp((t-e.at)/e.life)
  const hit = e.kind==='hit' || e.kind==='ouch'
  const splash = e.kind==='splash' || e.kind==='bite'
  const paper = e.kind==='poof'
  const dust = e.kind==='steps'
  const dash = e.kind==='dash' || e.kind==='slide'
  const isMagic = e.kind==='spark' || e.kind==='shoot' || e.kind==='level' || e.kind==='collect' || e.kind==='discover'
  if (!hit && !splash && !paper && !dust && !dash && !isMagic) return
  const n = hit?16:splash?13:paper?29:dust?2:dash?12:21
  const d = direction(e.yaw)
  const palette = paper ? [0xf9edff,0xb475e3,0x774898] : splash ? [0xc1ffff,0xffffff,0x5cecff] :
    dash ? [0xecffff,0x82ebff,0xaaf4fd] : dust ? [0xffeac1,0xfff4d5] : e.kind==='ouch' ? [0xfa4a4c,0xffcf86,0xffecb0] : [0xfffa8d,0xffffff,0xffb319]

  for(let i=0;i<n;i++){
    const a = i * 2.399 + e.id * .43
    const k = clamp(p * (1.07 + i%5 * .145))
    const r = (1-(1-k)**3) * (.64 + .36*Math.cos(i*27)) * (dust?.23:splash?.46:dash?.26:hit?.78:1.13)
    let x=e.x+Math.sin(a)*r, z=e.z+Math.cos(a)*r
    if(dash) { x+=d.x*k*1.72; z+=d.z*k*1.72 }
    const rise = 4*k*(1-k)
    const y = splash?WATER+.035+rise*(.09+.24*Math.abs(Math.cos(a))):dust?.064+k*.156:
      dash?.07+Math.abs(Math.cos(a))*.55:hit?.55+Math.sin(a*1.47)*r+.23*rise:
      paper?.63+(i%7)*.15*rise-k*.49:.134+1.89*k*Math.abs(Math.cos(i))
    const size = (dust?.028:paper?.082:splash?.03:dash?.036:hit?.052:.07)*(1-k)
    particle(pool,x,y,z,size,palette[i%palette.length],hit?a:dash?Math.PI*.5+e.yaw:2*a+k*7,hit?3.3:paper?1.5:dash?5:1.45)
  }
}

export class Effects {
  root = new T.Group()
  foes = new Map<Style,Crumple[]>()
  circle = ring(.424,.044,0x9bffdf,.97,TAU*.79)
  glow = ring(.459,.108,0x84fddc,.32,TAU*.79)
  line = new FishingLine()
  prize = minnow()
  speed = slipstream()
  friendLine = new FishingLine()
  discovery = new Discovery()
  sparks = particles(new T.OctahedronGeometry(1))
  confetti = particles(new T.BoxGeometry(1,1,.23))
  gold = star(0xffed0a)
  orbit = ring(.375,.026,0xfffba4,.87,TAU*.73)
  wind = [
    ribbon(-1.33,1.43,.97,1.4,.36,0x6bfff4),
    ribbon(-1.39,1.48,1.27,1.41,.37,0xffffff),
    ribbon(-1.16,1.12,1.43,1.47,.33,0x51ffd9)
  ]
  spin = Array.from({length:6},(_,i)=>ribbon(-1.6,3.1,.81,.98,.52,i%3===0?0xf6ffff:i%3===1?0x2af7ff:0x10c8da))
  active: Crumple[] = []
  constructor(stage: Stage) {
    this.root.add(this.discovery.group,this.glow,this.circle,this.line.group,this.friendLine.group,
      this.sparks,this.confetti,this.gold,this.orbit,this.prize,this.speed,...this.wind,...this.spin)
    stage.scene.add(this.root)
    this.circle.renderOrder = 6
    this.glow.renderOrder = 5
  }
  switchStyle(style: Style) {
    const hidden = this.active
    if (!this.foes.has(style)) this.foes.set(style,[new Crumple(style,0),new Crumple(style,1)])
    this.active = this.foes.get(style)!
    for(const m of hidden) this.root.remove(m.root,m.lane)
    for(const m of this.active) this.root.add(m.root,m.lane)
  }
  draw(stage: Stage,s: Simulation) {
    const t = s.time, p = s.hero, h = groundY(p.x,p.z)
    const students = stage.design.pupils
    if (this.active!==this.foes.get(stage.style)) this.switchStyle(stage.style)
    this.sparks.count = this.confetti.count = 0
    this.discovery.update(t,s.discovered)
    s.enemies.forEach((m,i)=>this.active[i].pose(m,t))
    const slope = Math.atan((groundY(p.x+.025,p.z)-groundY(p.x-.025,p.z)) * 20)
    for (const r of [this.circle,this.glow]) {
      r.position.set(p.x,h+.028,p.z)
      r.rotation.set(0,2.95,slope,'ZXY')
      r.scale.setScalar(1+.032*Math.sin(t*4))
      r.material.color.setHex(t-s.lastHit < .41 ? 0xff6854 : 0x87ffdb)
    }
    this.friendLine.group.visible = students[2].root.visible
    if(this.friendLine.group.visible) this.friendLine.update(t,students[2].rodTip,{x:RIVER+.13,z:FISHER.z-.32},false)
    this.line.group.visible = s.fishing!=='none'
    if (this.line.group.visible) {
      const amount = p.action==='cast' ? clamp((p.phase-.44)/.56) : p.action==='catch'?clamp(1-p.phase*1.46):1
      this.line.update(t,students[0].rodTip,s.bob,s.fishing==='bite',amount)
    }
    const landing=s.events.find(e=>e.kind==='landing')
    this.prize.visible=!!landing
    if(landing) {
      const k=clamp((t-landing.at)/landing.life)
      const wave=Math.sin(Math.PI*k)
      const u=1-(1-k)**2
      this.prize.position.set(landing.x+u*(p.x-landing.x)-.33*wave,
        WATER+.19+1.14*u+1.61*wave,landing.z+u*(p.z-landing.z)+.33*wave)
      this.prize.rotation.set(-.71+.11*Math.sin(t*21),.78+.26*Math.sin(t*15),.81-k*1.35+.14*Math.cos(t*26),'YXZ')
      this.prize.scale.setScalar(1.31*clamp((1-k)*5))
      const a=this.prize.position
      for(let i=0;i<5;i++){
        const q=TAU*i/5+t*3
        particle(this.sparks,a.x+.41*Math.cos(q),a.y+.26*Math.sin(q),a.z-.23*Math.cos(q),.036*wave,0xfaffcb,q,1.8)
      }
    }
    const slide=s.events.find(e=>e.kind==='slide')
    this.speed.visible=!!slide
    if(slide) {
      const k=clamp((t-slide.at)/slide.life)
      const len=Math.hypot(p.x-slide.x,p.z-slide.z)
      this.speed.rotation.y=Math.atan2(p.x-slide.x,p.z-slide.z)
      this.speed.position.set(slide.x,groundY(slide.x,slide.z),slide.z)
      this.speed.scale.z=len
      this.speed.material.opacity=(1-k)*.94
    }
    this.gold.visible = this.orbit.visible = !!s.shots.length
    for(const shot of s.shots) {
      const d = direction(shot.yaw)
      this.gold.position.set(shot.x,.812,shot.z)
      this.gold.rotation.set(-.79,.785,t*10,'YXZ')
      this.orbit.position.copy(this.gold.position)
      this.orbit.rotation.set(.81,.785,t*9,'YXZ')
      for (let i=1;i<=13;i++){
        const k=i/13, r=k*1.1, a=t*13+k*7
        particle(this.sparks,shot.x-d.x*r+Math.sin(a)*.12,.81+Math.cos(a)*.14,shot.z-d.z*r,.089*(1-k),i%2?0xfff681:0xffab0b,a,2)
      }
    }
    const slash = s.events.find(e=>e.kind==='slash')
    for (const [i,mesh] of this.wind.entries()) {
      mesh.visible = !!slash
      if (slash) {
        const k=clamp((t-slash.at)/slash.life)
        mesh.position.set(p.x,h+.52,p.z)
        mesh.rotation.set(-.14,p.yaw+(k-.41)*(p.combo===1?-1.4:1.4),p.combo===2?1.09:-.21,'YXZ')
        mesh.scale.setScalar(.83+.28*k)
        mesh.material.opacity=(1-k*k)*(i===0?.56:1)
        mesh.material.color.setHex(i===0?0xffce40:i===1?0xffffe3:0xffe047)
      }
    }
    const whirl = s.events.find(e=>e.kind==='spin')
    for(const [i,mesh] of this.spin.entries()){
      mesh.visible = !!whirl
      if(whirl){
        const k=clamp((t-whirl.at)/whirl.life)
        const rise=Math.sin(Math.PI*k)
        const scale = (.83+.187*i)*(.71+.37*rise)
        mesh.position.set(p.x,h+.06+i*.123,p.z)
        mesh.scale.set(scale,.61,scale)
        mesh.rotation.y=t*17+i*2.22
        mesh.material.opacity=.85*rise
        const a=mesh.rotation.y+3.1
        particle(this.sparks,p.x+Math.sin(a)*scale,h+.41+i*.123,p.z+Math.cos(a)*scale,.074*rise,0xcafffa,a,1.82)
      }
    }
    for(const e of s.events) emit(e.kind==='poof'?this.confetti:this.sparks,e,t)
    for(const pool of [this.sparks,this.confetti]) {
      pool.visible = !!pool.count
      pool.instanceMatrix.needsUpdate = true
      pool.instanceColor!.needsUpdate = true
    }
  }
}
