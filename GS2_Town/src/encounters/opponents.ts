import * as T from 'three'
import { makeCreature, type Creature, type Kind, type Phase } from '../creatures'
import { groundShade, mesh } from '../activities/art'
import type { Game } from '../game'
import type { FieldFoe } from '../roaming'
import { along, clamp, distance, heading, lerp, lineups, nextPattern, point, prepare, radius, turn, within } from './patterns'
import type { Pattern, Plan, Point, Region, Shot } from './patterns'
import { Warning } from './marks'
import { seePupil,StudentView } from './sight'
import { type Effects, Projectiles, type Missile } from './effects'

export type Foe = Point & {
  idx:number; kind:Kind; max:number; hp:number; tier:number; model:Creature
  shade:T.Mesh<T.PlaneGeometry,T.MeshBasicMaterial>; height:number; y:number; speed:number; yaw:number
  phase:Phase; age:number; duration:number; cycle:number; plan?:Plan; repeat:boolean; fired:number
  contact:boolean; travel:number; hit:number; push:number; pushYaw:number
}
type Flight = Missile & { owner:Foe; shot:Shot; plan:Plan }
const warned = (e:Foe) => e.phase==='signal'||e.phase==='rush'
const bounds = (e:Foe) => e.kind==='owl' ? 1.10 : e.kind==='clip' ? .93 : .80
const chart: Record<Pattern,{range:number;speed:number}> = {
  leap:{range:2.68,speed:1.45}, ink:{range:3.05,speed:1.17}, tail:{range:1.34,speed:2.08},
  charge:{range:2.64,speed:1.90}, pincer:{range:1.28,speed:2.06}, pages:{range:2.86,speed:1.56},
  wing:{range:1.82,speed:2.09}, whorl:{range:.13,speed:2.56}, eye:{range:.13,speed:2.56},
}
const step = (e:Foe,phase:Phase,duration:number) => { e.phase=phase; e.age=0; e.duration=duration; e.speed=0 }
export const progress = (e:Foe) => clamp(e.age/e.duration)
export const next = (e:Foe) => nextPattern(e.kind,e.cycle,e.tier)
export const vulnerable = (e:Foe) => e.hp>0 && e.y < .72

/** 한 번에 한 가지 위험만 펼친다. 두 번째 친구는 다음 차례를 기다리며 접근할 수 있다. */
export class Opponents {
  readonly pupil=new StudentView()
  readonly all:Foe[]
  readonly shots:Flight[]=[]
  readonly warning:Warning
  private projectiles?:Projectiles
  private turnWait=0
  private previous=-1
  wave=1
  private arrivals:FieldFoe[]=[]
  private assist=0
  private volley=0
  constructor(private game:Game, private center:Point, private arena:string, root:T.Group, private fx:Effects,
    private contact:(foe:Foe, plan:Plan, zone:Region)=>boolean, reduced:boolean) {
    this.warning = new Warning(root,center,reduced)
    this.arrivals=game.roaming.take(arena)
    this.all = lineups[arena].map(({kind,hp},idx) => {
      const model = this.arrivals[idx]?.body??makeCreature(kind,idx)
      seePupil(model.root,this.pupil)
      root.add(model.root)
      const shade=mesh(root,new T.PlaneGeometry(1.42,1.15).rotateX(-Math.PI/2),groundShade(),0,.09,0)
      shade.renderOrder=5
      const height = { eraser:1.50, ink:1.54, ruler:1.36, clip:1.42, owl:2.17 }[kind]
      return {idx,kind,max:hp,hp,tier:1,model,shade,height,y:0,speed:0,yaw:0,x:0,z:0,
        phase:'watch',age:0,duration:1,cycle:0,repeat:false,fired:0,contact:false,travel:0,hit:0,push:0,pushYaw:0}
    })
    if (this.all.some(e=>e.kind==='ink'||e.kind==='owl')) this.projectiles = new Projectiles(root,arena==='arena4')
  }
  get attacking() { return this.all.find(warned) }
  get danger() { return this.attacking ?? this.shots[0]?.owner }
  get defeated() { return this.all.filter(e=>e.hp===0).length }
  get more() { return this.arena==='arena5' && this.wave===1 }
  get cleared() { return this.all.every(e=>e.hp<=0 || e.idx>=2&&this.more) }
  ready(e:Foe) { return e.hp>0 && (e.idx<2 || this.wave===2) }
  blocks(x:number,z:number) {
    const h = this.game.hero
    if (h.action==='dodge') return false
    for (const e of this.all) {
      if (!this.ready(e) || e.phase==='rush' && (e.plan?.pattern==='leap'||e.plan?.pattern==='charge')) continue
      const d=Math.hypot(x-e.x,z-e.z)
      if (d<bounds(e) && d<distance(e,h)) return true
    }
    return false
  }
  reset(retries:number) {
    this.clearWarnings()
    this.wave=1
    this.previous=-1
    this.turnWait=0
    this.assist=Math.min(retries,3)
    for (const e of this.all) {
      const {x,z}=lineups[this.arena][e.idx]
      const start=this.arrivals[e.idx]
      if(!retries){
        e.x=start?.x??(this.center.x+x)
        e.z=start?.z??(this.center.z+z)
      }else if(e.hp<=0){
        e.x=this.center.x+x;e.z=this.center.z+z
      }
      e.hp=e.max; e.plan=undefined; e.tier=1
      e.y=e.push=e.hit=e.travel=e.cycle=0
      e.contact=e.repeat=false
      e.yaw=!retries&&start?start.yaw:heading(e,this.game.hero)
      step(e,'watch',.91+(e.idx%2)*.65)
    }
    this.arrivals=[]
    this.draw(this.game.stage.time)
  }
  advanceWave() {
    this.wave=2
    const h=this.game.hero
    for (const e of this.all) if (e.idx>=2) {
      const a=heading(this.center,h)+Math.PI+(e.idx===2?-.81:.81)
      Object.assign(e,along(this.center,a,2.87))
      e.yaw=heading(e,h)
      this.game.stage.sparks.burst(e,.5,'gold',13,.74)
    }
  }
  clearWarnings() {
    this.warning.hide()
    this.shots.length=0
    this.projectiles?.draw(this.shots)
  }
  hurt(e:Foe, amount:number, force:number) {
    e.hp=Math.max(0,e.hp-amount)
    e.hit=1
    if (!warned(e)) { e.push=force; e.pushYaw=heading(this.game.hero,e) }
    if (!e.hp) {
      if (this.danger===e) this.clearWarnings()
      step(e,'defeat',.57)
      this.game.stage.sparks.burst(e,.69,'paper',19)
      this.game.stage.sparks.burst(e,.54,'gold',12,.87)
      return
    }
    if (e.kind==='owl') {
      const tier = e.hp/e.max<=.33 ? 3 : e.hp/e.max<=.667 ? 2 : 1
      if (tier!==e.tier) {
        e.cycle=0
        e.tier=tier
        this.game.float(tier===2?'두 번째 장!':'마지막 장!',e,'#fff5a9',2.36)
        this.game.stage.sparks.burst(e,.8,'paper',24)
      }
    }
  }
  private warn(e:Foe,repeat=false) {
    const pattern=repeat?'charge':next(e)
    if (!repeat) e.cycle++
    const p=prepare(pattern,e,this.game.hero,this.center,e.tier,repeat)
    p.tell+=this.assist*.086
    p.damage=Math.round(p.damage*(1-this.assist*.12))
    e.plan=p; e.yaw=p.yaw; e.push=e.travel=e.fired=0; e.contact=false; e.repeat=repeat
    step(e,'signal',p.tell)
    this.previous=e.idx
    this.warning.show(p)
    this.game.fx.play('signal')
  }
  private approach(e:Foe,dt:number) {
    const h=this.game.hero, pattern=next(e), tuning=chart[pattern]
    const target = pattern==='eye'||pattern==='whorl' ? this.center : h
    const d=distance(e,target)
    const a=heading(e,target)
    const before=point(e)
    e.yaw+=turn(heading(e,h),e.yaw)*Math.min(1,dt*9)
    if (d>tuning.range) Object.assign(e,along(e,a,Math.min(d-tuning.range,dt*tuning.speed)))
    else if (target===h&&d<bounds(e)) Object.assign(e,along(e,a,-dt*1.63))
    for (const other of this.all) {
      if (other===e||!this.ready(other)||distance(e,other)>1.24) continue
      Object.assign(e,along(e,heading(other,e),dt*1.45))
    }
    Object.assign(e,within(e,this.center,radius-(e.kind==='owl'?.88:.55)))
    e.speed=distance(e,before)/dt
  }
  private schedule() {
    if (this.danger||this.turnWait>0) return
    let chosen:Foe|undefined
    for (const e of this.all) {
      if (!this.ready(e)||e.phase!=='approach'||e.age<.38) continue
      const pattern=next(e)
      const target = pattern==='eye'||pattern==='whorl' ? this.center : this.game.hero
      if (distance(e,target)>chart[pattern].range+.42 && e.age<3.88) continue
      if (!chosen||chosen.idx===this.previous||e.age>chosen.age+1.8) chosen=e
    }
    if (chosen) this.warn(chosen)
  }
  private release(e:Foe,p:Plan,u:number) {
    while (e.fired<p.shots.length && p.shots[e.fired].at<=u) {
      const shot=p.shots[e.fired++]
      this.shots.push({...point(shot.lane.origin),owner:e,plan:p,shot,yaw:shot.yaw,radius:shot.lane.radius,
        speed:shot.speed,t:0,paper:e.kind==='owl',id:++this.volley})
      this.game.stage.sparks.burst(shot.lane.origin,e.kind==='owl'?.96:.66,e.kind==='owl'?'paper':'blue',4,.49)
    }
  }
  private advanceShots(dt:number) {
    let n=0
    for (const f of this.shots) {
      const prior=point(f)
      f.t+=dt
      const traveled=Math.min(f.t*f.speed,f.shot.length)
      Object.assign(f,along(f.shot.lane.origin,f.yaw,traveled))
      if (this.contact(f.owner,f.plan,{shape:'lane',origin:prior,end:point(f),radius:f.radius})) continue
      if (traveled>=f.shot.length) {
        this.game.stage.sparks.burst(f,.24,f.paper?'paper':'blue',4,.46)
        continue
      }
      this.shots[n++]=f
    }
    this.shots.length=n
    this.projectiles?.draw(this.shots)
  }
  private rush(e:Foe,p:Plan,u:number,previous:number) {
    if (p.pattern==='leap') {
      const k=clamp(u/p.impact)
      e.y=Math.sin(k*Math.PI)*1.32
      Object.assign(e,lerp(p.start,p.end,k))
      e.travel=distance(e,p.start)
    } else if (p.pattern==='charge') {
      const prior=point(e)
      Object.assign(e,lerp(p.start,p.end,u))
      e.travel=distance(e,p.start)
      if (!e.contact) e.contact=this.contact(e,p,{shape:'lane',origin:prior,end:point(e),radius:p.regions[0].radius})
    } else if (p.shots.length) this.release(e,p,u)
    else this.fx.sweep(p,u)
    if (previous<p.impact && u>=p.impact && !p.shots.length && p.pattern!=='charge') {
      e.contact=this.contact(e,p,p.regions[0])
      if (p.pattern==='leap' || p.pattern==='eye') {
        this.fx.burst(e,p.pattern==='leap'?1.39:2.02)
        this.game.stage.sparks.burst(e,.13,p.pattern==='leap'?'dust':'paper',21,1.22)
        this.game.stage.bounce(.037)
      }
    }
    if (u<1 || !this.game.hero.hp) return
    if (p.pattern==='charge'&&!e.repeat) { this.warn(e,true); return }
    if (!p.shots.length) this.warning.hide(p)
    step(e,'rest',p.rest)
    this.turnWait=.63
  }
  tick(dt:number) {
    this.turnWait=Math.max(0,this.turnWait-dt)
    for (const e of this.all) {
      if (!this.ready(e) && e.phase!=='defeat') continue
      const old=progress(e)
      e.age+=dt
      e.hit=Math.max(0,e.hit-dt*6.2)
      if (e.phase==='defeat') continue
      if (e.push>.001) {
        const d=e.push*(1-Math.exp(-dt*18))
        Object.assign(e,within(along(e,e.pushYaw,d),this.center,radius-.61))
        e.push-=d
      }
      const u=progress(e)
      if (e.phase==='watch') {
        e.yaw=heading(e,this.game.hero)
        if (u>=1) step(e,'approach',3.88)
      } else if (e.phase==='approach') this.approach(e,dt)
      else if (e.phase==='signal') {
        this.warning.update(e.plan!,u,false)
        if (u>=1) {
          step(e,'rush',e.plan!.rush)
          this.game.fx.play('swing')
        }
      } else if (e.phase==='rush') {
        this.warning.update(e.plan!,u,true)
        this.rush(e,e.plan!,u,old)
      } else if (e.phase==='rest') {
        const h=this.game.hero,d=distance(e,h)
        if (d<bounds(e)+.075) {
          const yaw=d<.001 ? heading(e,this.center) : heading(h,e)
          const stepAway=along(e,yaw,Math.min(dt*4.2,bounds(e)+.075-d))
          Object.assign(e,within(stepAway,this.center,radius-.50))
        }
        if (u>=1) step(e,'approach',3.88)
      }
    }
    if (this.shots.length) this.advanceShots(dt)
    if (!this.danger) this.warning.hide()
    if (this.game.hero.hp) this.schedule()
  }
  draw(time:number,fade=0) {
    for (const e of this.all) {
      if (e.phase==='defeat') e.age+=fade
      const {root}=e.model
      root.visible=this.ready(e)||e.phase==='defeat'&&progress(e)<1
      e.shade.visible=root.visible&&e.hp>0
      if (!root.visible) continue
      root.position.set(e.x,e.y,e.z)
      root.rotation.y=e.yaw
      e.shade.position.set(e.x,.09,e.z)
      e.shade.scale.setScalar((e.kind==='owl'?1.46:1)*(1-e.y*.137))
      e.model.pose({time:this.game.stage.time,phase:e.phase,hit:e.hit,speed:e.speed,progress:progress(e)})
    }
  }
  dispose() {
    this.projectiles?.dispose()
    for (const e of this.all) {
      e.model.root.removeFromParent()
      e.model.dispose()
    }
  }
}
