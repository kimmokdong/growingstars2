import * as T from 'three'
import {riseAt} from '../town/terrain.ts'
import type { Avatar } from '../avatar'
import type { Intent } from '../controls'
import type { Game, Trial, Drive } from '../game'
import { disposeAll } from '../activities/art'
import { Effects } from './effects'
import { Opponents, progress, vulnerable, type Foe } from './opponents'
import { along, contains, distance, guides, heading, lineups, names, point, turn } from './patterns'
import type { Point, Plan, Region } from './patterns'
import { Readout } from './readout'
import './challenge.css'

const fresh = () => ({ elapsed:0, inputs:0, attacks:0, hits:0, misses:0, combos:0, skills:0, dodges:0, evades:0, damage:0 })
const spellRadius = 2.91

class Challenge implements Trial {
  // 시야가 학생을 따라가며 주변 방해꾼과 예고까지 조금 넓게 담는다.
  span?:number
  speed=3.69
  cooldown=0
  lock=false
  hint=''
  action=''
  private reduced=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  private root=new T.Group()
  private group:Opponents
  private effects:Effects
  private readout:Readout
  private ruler:boolean
  private previousSwing=-2
  private nextSwing=false
  private checked=false
  private hitstop=0
  private flash=0
  private immunity=0
  private dodgeCd=0
  private queuedDodge?:number
  private dodgeStart:Point={x:0,z:0}
  private dodgeSuccess=false
  private boost=0
  private aim=0
  private victims=new Set<number>()
  private lastCue=-3
  private lastAction=-3
  private bonusUntil=0
  private bonusText=''
  private time=0
  private failed=-1
  victory?:number
  private intermission=-1
  private retries=0
  private disposed=false
  private stats=fresh()
  constructor(private game:Game, private id:string, private center:Point) {
    this.ruler=game.stage.currentLook?.weapon===1
    this.root.name='학용품 도전 · '+id
    this.root.position.y=riseAt(center.x,center.z)
    this.effects=new Effects(this.ruler,this.reduced)
    this.root.add(this.effects.root)
    this.group=new Opponents(game,center,id,this.root,this.effects,(e,p,r)=>this.contact(e,p,r),this.reduced)
    this.readout=new Readout(this.group.all.map(e=>e.kind))
    game.stage.scene.add(this.root)
    this.reset()
  }
  private reset() {
    const h=this.game.hero
    h.stop(); h.armed=true; h.hp=100
    this.stats=fresh()
    this.effects.clear()
    this.group.reset(this.retries)
    this.cooldown=this.dodgeCd=this.flash=this.hitstop=this.immunity=this.boost=this.time=this.bonusUntil=0
    this.previousSwing=this.lastCue=this.lastAction=-3
    this.victory=undefined
    this.failed=this.intermission=-1
    this.queuedDodge=undefined
    this.nextSwing=this.lock=this.checked=this.dodgeSuccess=false
    this.victims.clear()
    this.updateHUD()
  }
  get data() {
    const e=this.group.danger, p=e?.plan
    const threat=e&&p ? {
      idx:e.idx, pattern:p.pattern, regions:p.regions,
      timeLeft:e.phase==='signal'?Math.max(0,e.duration-e.age):0,
      impactIn:Math.max(0,(e.phase==='signal'?e.duration-e.age:-e.age)+p.rush*(p.shots[0]?.at??(p.pattern==='charge'?0:p.impact))),
      shots:p.shots, repeat:e.repeat,
    }:null
    const enemies=this.group.all.map(e=>({
      idx:e.idx,kind:e.kind,tier:e.tier,x:e.x,y:e.y,z:e.z,yaw:e.yaw,hp:e.hp,max:e.max,
      phase:e.phase,age:e.age,duration:e.duration,progress:progress(e),pattern:e.plan?.pattern,
      length:e.plan?distance(e.plan.start,e.plan.end):0,travel:e.travel,contact:e.contact,
      active:this.group.ready(e),vulnerable:this.group.ready(e)&&vulnerable(e),
    }))
    const shots=this.group.shots.map(({x,z,yaw,speed,radius})=>({x,z,yaw,speed,radius}))
    return {arena:this.id,center:this.center,wave:this.group.wave,enemies,threat,shots,...this.stats,
      skill:this.cooldown,dodge:this.dodgeCd,immune:this.immunity,bonus:this.boost,retries:this.retries,
      losing:this.failed>=0,won:this.victory!==undefined,victory:this.victory,flawless:this.stats.damage===0,intermission:this.intermission>=0}
  }
  ground=(x:number,z:number)=>!this.group.blocks(x,z)
  private push(yaw:number, d:number) {
    this.game.stage.move(Math.sin(yaw)*d,Math.cos(yaw)*d,this.ground)
  }
  private swing(input:Drive,second:boolean) {
    const h=this.game.hero
    let dir=input.speed>.27?Math.atan2(input.x,input.z):h.yaw
    let best=Infinity, target:Foe|undefined
    for (const e of this.group.all) {
      if (!this.group.ready(e)||!vulnerable(e)) continue
      const d=distance(h,e), diff=Math.abs(turn(heading(h,e),dir))
      if (d>2.07 || (this.stats.attacks>0||input.speed>.27)&&diff>.881) continue
      const cost=d+diff*.31
      if (cost<best) { best=cost; target=e }
    }
    // 종이 방해꾼과 같은 전방 범위에서만 살짝 보정한다. 연속 공격의 두 번째 방향도 직접 고른다.
    if (target) dir=heading(h,target)
    h.dir=h.yaw=dir
    h.play('attack',second?.481:.395,second?1:0)
    this.previousSwing=second?-3:this.time
    this.stats.attacks++
    if (second) this.stats.combos++
    this.checked=false
    this.lock=true
    this.game.fx.play('swing')
  }
  private dodgeYaw(input:Drive) {
    const h=this.game.hero
    if (input.speed>.24) return Math.atan2(input.x,input.z)
    const target=this.group.danger
    const plan=target?.plan
    if (!target||!plan) return h.yaw
    const dir=plan.pattern==='eye'?heading(h,target):plan.yaw+Math.PI*.5
    let best=-Infinity, chosen=dir
    for (let i=0;i<12;i++) {
      const yaw=dir+i*Math.PI/6, end=along(h,yaw,1.76)
      if (distance(this.center,end)>7.64||!this.game.stage.can(end.x,end.z)) continue
      const danger=plan.regions.some(r=>contains(r,end))
      const score=(danger?0:8)+Math.cos(turn(yaw,dir))-.13*distance(this.center,end)
      if (score>best) { best=score; chosen=yaw }
    }
    return chosen
  }
  key(action:Intent,input:Drive) {
    const h=this.game.hero
    if (this.disposed || this.failed>=0 || this.intermission>=0 || this.victory!==undefined) return
    if (h.action==='hurt') return
    if (action==='attack') {
      this.stats.inputs++
      if (h.live) {
        if (h.action==='attack' && !h.combo) this.nextSwing=true
        return
      }
      this.swing(input,this.time-this.previousSwing<.87)
      this.lastAction=this.time
    } else if (action==='dodge' && this.dodgeCd<=0 && (!h.live || h.action==='attack' || h.action==='skill'&&h.phase>.71)) {
      const yaw=this.dodgeYaw(input)
      // 첫 타격 판정이 끝나는 순간까지 한 번의 회피 입력과 방향만 보관한다.
      if(h.action==='attack'&&(!this.checked||h.phase<=.36))this.queuedDodge??=yaw
      else this.evade(yaw)
    } else if (action==='skill' && this.cooldown<=0 && (!h.live||h.action==='attack'&&h.phase>.61)) {
      this.stats.skills++
      this.cooldown=5.45
      this.nextSwing=false
      this.previousSwing=-3
      this.lastAction=this.time
      this.victims.clear()
      h.play('skill',.843)
      this.game.fx.play('magic')
      this.game.stage.sparks.burst(h,.54,'blue',24)
      this.lock=true
    }
  }
  private evade(yaw:number){
    const h=this.game.hero
    this.queuedDodge=undefined
    this.aim=yaw
    this.dodgeStart=point(h)
    h.dir=h.yaw=this.aim
    h.play('dodge',.364)
    this.dodgeSuccess=this.nextSwing=false
    this.previousSwing=-3; this.dodgeCd=.78; this.immunity=Math.max(this.immunity,.392)
    this.stats.dodges++; this.lock=true
    this.game.fx.play('dodge')
    this.game.stage.sparks.burst(h,.15,'dust',10,.58)
  }
  private strike(e:Foe, amount:number, force:number, magic=false) {
    const g=this.game, height=e.kind==='owl'?.96:.59
    const value=Math.min(e.hp,amount)
    this.stats.hits++
    this.group.hurt(e,value,force)
    g.stage.sparks.burst(e,height,magic?'blue':this.ruler?'paper':'hit',magic?18:13,magic?.96:.72)
    g.stage.bounce(this.reduced?0:magic?.065:value>16?.054:.031)
    g.fx.play('impact')
    if (!this.group.cleared) this.readout.damage(g,e.x,e.height,e.z,value,magic?'#a5fffc':value>16?'#ffe06b':'#fffee3')
    this.hitstop=Math.max(this.hitstop,magic?.048:value>16?.058:.036)
  }
  private checkHit() {
    const h=this.game.hero
    let count=0
    let near:Foe|undefined
    const boosted=this.boost>0
    for (const e of this.group.all) {
      if (!this.group.ready(e)) continue
      const d=distance(h,e)
      if (d>(h.combo?1.75:1.65)+(e.kind==='owl'?.19:0)) continue
      near=e
      if (!vulnerable(e)) continue
      if (d>.51 && Math.abs(turn(heading(h,e),h.yaw))>(h.combo?1.24:1.04)) continue
      const extra=(boosted?7:0)+(e.phase==='rest'?3:0)
      this.strike(e,(h.combo?19:12)+extra,h.combo?.23:.074)
      count++
    }
    if (count) {
      this.boost=0
      if (boosted||h.combo) {
        this.bonusText=boosted?'회피 후 반격 성공!':'연속 타격!'
        this.bonusUntil=this.time+.74
      }
    } else {
      this.stats.misses++
      if (this.time-this.lastCue>1.78) {
        this.lastCue=this.time
        this.bonusText=!near?'조금 더 가까이 다가가요':near.y>=.72?'착지한 뒤 공격해요':'먼저 상대 쪽으로 돌아서요'
        this.bonusUntil=this.time+1.12
      }
    }
  }
  private contact(e:Foe,p:Plan,region:Region) {
    const g=this.game,h=g.hero
    if (!h.hp||!this.group.ready(e)) return false
    const touching=contains(region,h)
    if (h.action==='dodge'&&this.immunity>0 && (touching||contains(region,this.dodgeStart))) {
      if (!this.dodgeSuccess) {
        this.dodgeSuccess=true
        this.stats.evades++
        this.boost=2.18
        this.cooldown=Math.max(0,this.cooldown-.96)
        g.float('회피 성공!',h,'#b8ffef')
        g.fx.play('catch')
        g.stage.sparks.burst(h,.52,'blue',12,.78)
      }
      return true
    }
    if (!touching) return false
    if (this.immunity>0) return true
    const amount=Math.min(h.hp,p.damage)
    h.hp-=amount
    this.stats.damage+=amount
    this.immunity=1.10
    this.queuedDodge=undefined
    this.hitstop=.062
    this.flash=this.reduced?0:.226
    this.nextSwing=false
    this.previousSwing=-3
    g.stage.bounce(this.reduced?0:.079)
    g.fx.play('hit')
    this.readout.damage(g,h.x,1.47,h.z,-amount,'#ffbfa1')
    g.stage.sparks.burst(h,.63,'paper',11,.7)
    if (h.action!=='skill'||!h.hp) {
      h.play('hurt',.254)
      this.aim=heading(e,h)
    }
    if (!h.hp) {
      this.failed=0
      this.lock=true
      g.float('잠깐 쉬어요',h,'#fff')
    }
    return true
  }
  private pupil(dt:number,input:Drive) {
    const h=this.game.hero
    if (this.nextSwing&&!h.live) { this.nextSwing=false; this.swing(input,true) }
    this.lock=h.live
    const u=h.phase
    switch (h.action) {
      case 'attack':
        if (u<.365) this.push(h.yaw,1.28*dt)
        this.effects.swipe(h,h.yaw,u,h.combo)
        if (!this.checked && u>=.365) { this.checked=true; this.checkHit() }
        if (this.checked&&this.queuedDodge!==undefined) this.evade(this.queuedDodge)
        break
      case 'dodge':
        this.push(this.aim,(.29+1.47*Math.sin(Math.PI*u)**2)*dt*4.91)
        this.effects.blink(this.dodgeStart,h,u)
        break
      case 'skill': {
        const r=this.effects.spell(h,u,spellRadius)
        if (u>.115 && u<.792) for (const e of this.group.all) {
          if (!this.group.ready(e)||!vulnerable(e)||this.victims.has(e.idx)||distance(h,e)>r) continue
          this.victims.add(e.idx)
          this.strike(e,39,.46,true)
        }
        break
      }
      case 'hurt': this.push(this.aim,dt*1.46); break
    }
  }
  private endWave() {
    this.lock=true
    this.queuedDodge=undefined
    this.group.clearWarnings()
    this.readout.clearDamage()
    this.nextSwing=false
    if (this.group.more) {
      this.intermission=0
      const h=this.game.hero, heal=Math.min(20,100-h.hp)
      h.hp+=heal
      this.cooldown=0
      this.game.float(heal?'체력 +'+heal:'준비 완료!',h,'#b8ffe2')
      this.game.fx.play('catch')
    } else {
      // 마지막 무리를 쓰러뜨린 시점에 즉시 한 번 기록한다. 연출 중 교실로 복귀해도 기록은 남는다.
      this.victory=.83
      this.game.float(!this.stats.damage?'한 번도 안 맞았어요!':'도전 성공!',this.game.hero,'#fff4a3',2.02)
      this.game.stage.sparks.burst(this.game.hero,.85,'gold',26,1.06)
      void this.game.finish({item:'battle',arena:this.id,flawless:!this.stats.damage,
        seconds:Math.max(1,Math.round(this.stats.elapsed)),dodges:this.stats.dodges,retries:this.retries})
    }
  }
  tick(dt:number,input:Drive) {
    if (this.disposed || dt<=0 || this.victory===0) return
    const h=this.game.hero
    this.flash=Math.max(0,this.flash-dt)
    if (this.failed<0&&this.victory===undefined) this.stats.elapsed+=dt
    if (this.hitstop>0) {
      this.hitstop-=dt
      if (h.live) h.elapsed=Math.max(0,h.elapsed-dt)
      this.lock=true
      return
    }
    this.time+=dt
    this.boost=Math.max(0,this.boost-dt)
    this.dodgeCd=Math.max(0,this.dodgeCd-dt)
    this.cooldown=Math.max(0,this.cooldown-dt)
    this.immunity=Math.max(0,this.immunity-dt)
    this.effects.animate(dt)
    if (this.failed>=0) {
      this.lock=true; this.failed+=dt
      if (this.failed>2.1) {
        this.retries++
        this.reset()
        this.game.fx.play('open')
      }
    } else if (this.intermission>=0) {
      this.lock=true; this.intermission+=dt
      if (this.intermission>1.28) {
        this.intermission=-1
        this.group.advanceWave()
        this.game.fx.play('open')
      }
    } else if (this.victory!==undefined) {
      this.lock=true; this.victory=Math.max(0,this.victory-dt)
      h.gait(dt,0)
      if (h.action==='skill') this.effects.spell(h,h.phase,spellRadius)
      else if (h.action==='attack') this.effects.swipe(h,h.yaw,h.phase,h.combo)
    } else {
      this.pupil(dt,input)
      if (this.group.cleared) this.endWave()
      else {
        this.group.tick(dt)
        if (this.failed>=0) { this.group.clearWarnings(); this.effects.clear() }
      }
    }
    if (this.disposed) return
    this.group.draw(this.time,this.victory!==undefined||this.intermission>=0?dt:0)
    this.updateHUD()
  }
  private updateHUD() {
    const e=this.group.danger
    const roster=this.group.all
    const title=names[(e??roster.find(q=>this.group.ready(q))??roster[0]).kind]
    const opening=roster.some(q=>q.phase==='rest'&&q.hp>0)
    const status=this.id==='arena4' ? roster[0].tier+'장 / 3장' :
      (this.id==='arena5' ? this.group.wave+'차  ·  ':'')+this.group.defeated+' / '+roster.length
    let cue='다가가서 공격을 두 번 눌러요', alert=-1
    if (this.failed>=0) cue='금방 다시 시작해요'
    else if (this.intermission>=0) cue='두 번째 친구들이 와요!'
    else if (this.victory!==undefined) cue=this.stats.damage?'모두 정리했어요!':'한 번도 맞지 않고 성공!'
    else if (e?.plan) {
      cue=e.repeat?'두 번째 돌진! 옆으로 피해요':guides[e.plan.pattern]
      alert=e.phase==='signal'?progress(e):1
    } else if (this.boost>0) cue='지금 공격하면 반격 성공!'
    else if (this.game.hero.action==='skill') cue='비법 · 별빛 소용돌이'
    else if (opening) cue='빈틈이에요! 두 번 공격해요'
    this.hint=''
    if (this.failed>=0) this.hint='잠시 뒤 다시 도전해요. 모은 기념품은 그대로예요.'
    else if (this.victory===undefined&&this.intermission<0) {
      if (this.bonusUntil>this.time) this.hint=this.bonusText
      else if (this.time<4.7) this.hint='위험한 곳에서 벗어난 뒤 공격해요. 방향과 회피를 함께 눌러요.'
      else if (this.retries && this.time<7) this.hint='다시 도전하면 받는 피해가 줄어요.'
      else if (!this.stats.skills&&this.time>7.3&&this.time<12) this.hint='여럿이 가까이 오면 비법으로 함께 맞힐 수 있어요.'
      else if (this.time-this.lastAction>6 && this.time>9) this.hint='먼저 친구 쪽으로 몸을 돌린 뒤 가까이서 공격해요.'
    }
    this.readout.update(title,status,cue,alert,this.flash*2.21,this.dodgeCd,this.boost>0)
  }
  after=(avatar:Avatar)=>{
    if (this.disposed) return
    const h=this.game.hero, u=h.phase
    this.group.pupil.update(h,this.game.stage.camera,avatar.tip)
    const use=h.action==='attack'&&u>.181&&u<.626||h.action==='skill'&&u>.104&&u<.86
    this.effects.ribbon.sample(this.time,h,use?avatar.tip:undefined,this.ruler,h.action==='skill')
    for (const e of this.group.all) {
      this.readout.place(this.game,e.idx,e.x,e.height+e.y,e.z,this.group.ready(e)?e.hp/e.max:0,e.phase==='signal')
    }
  }
  dispose() {
    if (this.disposed) return
    this.disposed=true
    if(this.victory===undefined)this.game.roaming.release(this.id,this.group.all)
    this.readout.dispose()
    this.group.dispose()
    disposeAll(this.root)
  }
}
export function encounter(game:Game,id:string,center:{x:number,z:number}):Trial {
  if (!Object.hasOwn(lineups,id)) throw new Error('등록되지 않은 도전 장소입니다.')
  return new Challenge(game,id,point(center))
}
