import { BUSH, CROSS_Z, DISCOVERY, FLOWERS, HALF_RIVER, RIVER, type Action, type Obstacle, type Point } from './world.ts'
import { actor, classRoutes, clamp, direction, dist, friends, Physics, turn, walker, yawTo } from './motion.ts'

export type Command = 'attack' | 'dodge' | 'whirl' | 'star' | 'use'
type EventType = 'hit' | 'spark' | 'ouch' | 'drop' | 'collect' | 'splash' | 'evade' | 'discover' | 'poof' | 'dash' | 'slash' | 'spin' | 'shoot' | 'bite' | 'cast' | 'level' | 'steps' | 'ready' | 'landing' | 'picked' | 'slide'
export type GameEvent = Point & { kind: EventType; at: number; life: number; id: number; text: string; yaw: number }
export type Projectile = Point & { yaw: number; age: number }
type State = 'float' | 'warn' | 'rush' | 'rest' | 'return' | 'down'
export type Enemy = Point & {
  home: Point; state: State; clock: number; hp: number; yaw: number; range: number
  flinch: number; cd: number; struck: boolean; variant: number; blink: number
}
export const RULES = {
  attack: { time: .4, cd: .345, cost: 0 },
  dodge: { time: .32, cd: .88, cost: 0 },
  whirl: { time: .62, cd: 3.2, cost: 14 },
  star: { time: .46, cd: 2.3, cost: 9 },
  use: { time: 0, cd: 0, cost: 0 }
}
export const WARN_TIME = .96
export const RUSH_TIME = .32
export const FOE_HP = 65
export const START_HP = 84
export const START_FOCUS = 36
export const SPEED = 3.18
export const STEP = 1 / 120
export const REACH = 1.69
const active = (pos:Point) => pos.x>.35 && pos.x<5.23 && pos.z<-.45 && pos.z>-4.82 && dist(pos,BUSH)>1.41
export const FISH_TARGET = 1.52
const DURATION: Partial<Record<Action,number>> = {
  attack: RULES.attack.time, dodge: RULES.dodge.time, whirl: RULES.whirl.time,
  star: RULES.star.time, gather: .69, cast: .48, catch: .65, hurt: .24
}
const enemy = (x: number, z: number, variant: number): Enemy => ({
  x, z, home: { x, z }, hp: FOE_HP, yaw: -.08, state: 'float', clock: 0, cd: 0,
  range: 0, flinch: 0, blink: 0, struck: false, variant
})
type CatchPhase = 'none' | 'casting' | 'waiting' | 'bite' | 'caught'
type Resource = 'berries' | 'flowers' | 'river' | 'none'
export class Simulation {
  physics: Physics
  routes: Point[]
  hero = actor('hero',0,0,3.3)
  enemies = [enemy(1.29,-2.72,0), enemy(3.72,-2.97,1)]
  shots: Projectile[] = []
  events: GameEvent[] = []
  id = 0
  hp = START_HP
  focus = START_FOCUS
  level = 12
  xp = 78
  time = 0
  ticks = 0
  freeze = 0
  actTime = 0
  invincible = 0
  strikeTimer = 0
  command: { kind: Command; expiry: number } | null = null
  cd: Record<Command,number> = { attack: 0, dodge: 0, whirl: 0, star: 0, use: 0 }
  fishing: CatchPhase = 'none'
  wait = 0
  bob = { x: 0, z: 0 }
  resource: Resource = 'none'
  berries = 0
  flowers = 0
  fish = 0
  defeated = 0
  berryTimer = 0
  flowerTimer = 0
  discovered = false
  notice = ''
  noticeTime = 0
  crowd = false
  lastHit = -100
  gait = 0
  motion = 0
  revival = 0
  hitCount = 0
  dodged = 0
  usedMagic = false

  constructor(obstacles: Obstacle[]) {
    this.physics = new Physics(obstacles)
    this.routes = classRoutes(this.physics)
  }

  actors() {
    const group = [this.hero, ...friends(this.time)]
    if (this.crowd) this.routes.forEach((p,i) => group.push(walker(p,i,this.time)))
    return group
  }

  hint(): Resource {
    const p = this.hero
    if (dist(BUSH,p) < 1.33 && !this.berryTimer) return 'berries'
    if (dist(FLOWERS,p) < 1.12 && !this.flowerTimer) return 'flowers'
    const dx = Math.abs(p.x - RIVER)
    if (dx <= HALF_RIVER + 1.16 && dx >= HALF_RIVER && Math.abs(p.z - CROSS_Z) > 1.29) return 'river'
    return 'none'
  }

  event(kind: EventType, p: Point, life: number, text = '', yaw = 0) {
    this.events.push({ kind, x: p.x, z: p.z, at: this.time, life, text, id: ++this.id, yaw })
  }
  tell(text: string, duration = 1.65) {
    this.notice = text
    this.noticeTime = duration
  }
  gain(amount: number) {
    this.xp += amount
    if (this.xp >= 100) {
      this.xp -= 100
      this.level++
      this.hp = 100
      this.focus = 50
      this.event('level', this.hero, 1.4, '레벨 업!')
    }
  }
  act(action: Action, yaw?: number) {
    this.hero.action = action
    this.hero.phase = 0
    this.actTime = 0
    if (yaw !== undefined) this.hero.yaw = yaw
  }
  submit(kind: Command) {
    // 다시 누른 한 번만 예약한다. 키를 계속 누르고 있어도 연속 공격하지 않는다.
    this.command = { kind, expiry: this.time + .16 }
  }
  interact() {
    const p = this.hero
    if (this.fishing === 'bite') {
      this.fishing = 'caught'
      this.act('catch')
      this.fish++
      this.gain(12)
      this.tell('은빛 피라미를 낚았어요!  +12 XP', 2)
      this.event('landing',this.bob,1.08)
      this.event('splash',this.bob,.7)
      this.event('collect',p,.94)
    } else if (this.fishing === 'waiting') {
      this.fishing = 'none'
      this.act('idle')
      this.tell('조금 빨랐어요. 찌가 움직일 때 다시 눌러요.')
    } else if (this.fishing === 'none') {
      const near = this.hint()
      if (near === 'river') {
        this.fishing = 'casting'
        this.wait = 0
        this.bob.x = RIVER + Math.sign(p.x - RIVER) * .02
        this.bob.z = p.z + .16 * Math.sign(p.z - CROSS_Z)
        this.act('cast',yawTo(p,this.bob))
        this.event('cast',p,.48)
      } else if (near !== 'none') {
        this.resource = near
        this.act('gather',yawTo(p,near === 'berries' ? BUSH : FLOWERS))
      } else {
        this.tell('빨간 열매나 꽃, 물가에 가까이 가세요.')
      }
    }
  }
  attempt(input: Point, moving: boolean) {
    if (!this.command) return
    const p = this.hero, { kind, expiry } = this.command
    if (expiry < this.time) { this.command = null; return }
    const canCancel = kind === 'dodge' && (['attack','star','whirl','gather','cast'].includes(p.action))
    if (DURATION[p.action] && !canCancel) return
    if (this.cd[kind] > 0) return
    this.command = null
    if (kind === 'use') return this.interact()
    if (RULES[kind].cost > this.focus) {
      this.tell('비법 기운이 부족해요. 연필로 공격해 보세요.')
      return
    }
    this.fishing = 'none'
    this.focus -= RULES[kind].cost
    if (RULES[kind].cost) this.usedMagic = true
    this.cd[kind] = RULES[kind].cd
    let yaw = moving ? Math.atan2(input.x,input.z) : p.yaw
    if (kind === 'attack' || kind === 'star') {
      // 입력한 방향의 좁은 부채꼴 안에서 발동 순간에만 조준을 돕는다.
      let best = Infinity, aimed: Enemy | undefined
      for (const m of this.enemies) {
        const angle = turn(yaw,yawTo(p,m))
        const d = dist(p,m)
        if (!m.hp || d > (kind === 'star' ? 6.3 : 2.02) || Math.abs(angle) > .79) continue
        const score = d * .22 + Math.abs(angle)
        if (score < best) { best = score; aimed = m }
      }
      if (aimed) yaw = yawTo(p,aimed)
    }
    if (kind === 'attack') {
      p.combo = this.strikeTimer > 0 ? (p.combo + 1) % 3 : 0
      this.strikeTimer = .95
    }
    if (kind === 'dodge') {
      this.invincible = Math.max(this.invincible,.31)
      this.event('slide',p,.42,'',yaw)
    }
    if (kind === 'whirl') this.event('spin',p,.7,'',yaw)
    this.act(kind,yaw)
  }

  damage(m: Enemy, amount: number, yaw: number, stun = true) {
    if (!m.hp) return
    m.hp = Math.max(0,m.hp - amount)
    m.flinch = stun ? .23 : .12
    m.blink = .095
    this.hitCount++
    this.event('hit',m,.68,String(amount),yaw)
    this.freeze = Math.max(this.freeze,amount >= 25 ? .067 : .036)
    if (stun && m.state !== 'rush') {
      const d = direction(yaw)
      const x=m.x+d.x*.13, z=m.z+d.z*.13
      if (active({x,z}) && this.physics.open(x,z,.27)) { m.x=x; m.z=z }
      if (m.state === 'warn') { m.state = 'rest'; m.clock = .4 }
    }
    if (!m.hp) {
      m.state = 'down'
      m.clock = 24
      this.defeated++
      this.gain(14)
      this.focus = Math.min(50,this.focus + 6)
      this.event('poof',m,.92,'+14 XP')
      this.tell('종이 뭉치 정리 완료!')
    }
  }
  strike() {
    const p = this.hero
    this.event('slash',p,.27,'',p.yaw)
    let landed = false
    for (const m of this.enemies) {
      if (!m.hp || dist(p,m) > REACH || Math.abs(turn(p.yaw,yawTo(p,m))) > 1.2) continue
      this.damage(m,[19,22,30][p.combo],p.yaw,p.combo === 2)
      landed = true
    }
    if (landed) this.focus = Math.min(50,this.focus + 4)
  }

  updateAction(dt: number, input: Point, moving: boolean) {
    const p = this.hero, action = p.action, duration = DURATION[action]
    const start = this.actTime
    this.actTime += dt
    const crosses = (when: number) => start < when && this.actTime >= when
    const wasX = p.x, wasZ = p.z
    if (duration) {
      p.phase = clamp(this.actTime / duration)
      if (action === 'dodge') {
        const d = direction(p.yaw)
        const delta = 1.72 * ((1 - start / duration) ** 2 - (1 - p.phase) ** 2)
        this.physics.move(p,d.x * delta,d.z * delta)
      } else if (action === 'attack') {
        if (crosses(.15)) this.strike()
        if (p.phase > .2 && p.phase < .46) {
          const d = direction(p.yaw)
          this.physics.move(p,d.x * dt * 1.84,d.z * dt * 1.84)
        }
      } else if (action === 'star' && crosses(.175)) {
        const d = direction(p.yaw)
        this.shots.push({ x: p.x + d.x * .38, z: p.z + d.z * .38, yaw: p.yaw, age: 0 })
        this.event('shoot',p,.3,'',p.yaw)
      } else if (action === 'whirl' && (crosses(.14) || crosses(.37) || crosses(.54))) {
        for (const m of this.enemies) if (dist(m,p) <= 2.02) this.damage(m,15,yawTo(p,m),true)
      } else if (action === 'gather' && crosses(.46)) {
        const berry = this.resource === 'berries'
        if (berry) {
          this.berryTimer = 25
          this.berries += 3
          this.hp = Math.min(100,this.hp + 16)
        } else {
          this.flowerTimer = 24
          this.flowers++
          this.focus = Math.min(50,this.focus + 12)
        }
        this.event('collect',berry ? BUSH : FLOWERS,1)
        this.event('picked',berry ? BUSH : FLOWERS,.72,berry?'산딸기 ×3':'들꽃 ×1')
        this.gain(8)
        this.tell(berry ? '산딸기로 체력 회복  +8 XP' : '들꽃으로 비법 기운 회복  +8 XP',2)
      }
      if (['attack','star','whirl'].includes(action)) {
        const speed = dt * SPEED * (action === 'whirl' ? .72 : .42)
        this.physics.move(p,input.x * speed,input.z * speed)
      }
      if (this.actTime >= duration) {
        if (action === 'cast') {
          this.act('fish')
          this.fishing = 'waiting'
          this.wait = FISH_TARGET + this.fish % 3 * .32
          this.event('splash',this.bob,.45)
        } else {
          if (action === 'catch') this.fishing = 'none'
          this.act('idle')
        }
      }
    } else if (this.fishing !== 'none' && !moving) {
      p.phase = this.actTime * .5 % 1
      this.wait -= dt
      if (this.wait <= 0) {
        if (this.fishing === 'waiting') {
          this.fishing = 'bite'
          this.wait = 1.21
          this.event('bite',this.bob,.88)
        } else if (this.fishing === 'bite') {
          this.tell('물고기가 달아났어요. 다시 던져 보세요.')
          this.fishing = 'none'
          this.act('idle')
          this.event('splash',this.bob,.45)
        }
      }
    } else {
      if (moving) {
        this.fishing = 'none'
        const target = Math.atan2(input.x,input.z)
        p.yaw += turn(p.yaw,target) * (1 - Math.exp(-dt * 28))
        this.physics.move(p,input.x * dt * SPEED,input.z * dt * SPEED)
      }
      const moved = Math.hypot(p.x - wasX,p.z - wasZ)
      this.motion += (moved / (SPEED * dt) - this.motion) * (1 - Math.exp(-dt * 21))
      p.move = clamp(this.motion)
      p.action = p.move < .05 ? 'idle' : p.move < .6 ? 'walk' : 'run'
      const before = Math.floor(this.gait * 2)
      this.gait += moved / (p.action === 'walk' ? 1.05 : 1.65)
      p.phase = this.gait % 1
      if (Math.floor(this.gait * 2) !== before) this.event('steps',p,.27,'',p.yaw)
    }
    if (duration || this.fishing !== 'none') p.move = clamp(Math.hypot(p.x - wasX,p.z - wasZ) / SPEED / dt)
  }

  updateShots(dt: number) {
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i], d = direction(s.yaw)
      s.age += dt
      s.x += d.x * dt * 8.6
      s.z += d.z * dt * 8.6
      const m = this.enemies.find(m => m.hp && dist(m,s) <= .59)
      if (m) this.damage(m,35,s.yaw)
      if (m || s.age > .78 || !this.physics.open(s.x,s.z,.04)) {
        this.event('spark',s,.4)
        this.shots.splice(i,1)
      }
    }
  }

  updateEnemy(m: Enemy, dt: number) {
    const p = this.hero
    m.blink = Math.max(0, m.blink - dt)
    m.flinch = Math.max(0, m.flinch - dt)
    m.clock -= dt
    m.cd -= dt
    if (m.state === 'down') {
      if (m.clock <= 0 && dist(p,m.home) > 2) Object.assign(m,enemy(m.home.x,m.home.z,m.variant))
      return
    }
    const near = dist(m,p)
    const engaged = active(p) && dist(m.home,p) < 3.62 && near < 2.88 && !this.revival
    const move = (yaw: number, stride: number) => {
      const dir = direction(yaw), x = m.x + dir.x * stride, z = m.z + dir.z * stride
      if (!active({x,z}) || !this.physics.open(x,z,.27)) return false
      m.x = x; m.z = z
      return true
    }
    if (m.state === 'rush') {
      const ok = move(m.yaw,m.range * dt / RUSH_TIME)
      if (!m.struck && near < .6 && active(p)) {
        m.struck = true
        if (p.action === 'dodge' && this.invincible > 0) {
          this.dodged++
          this.event('evade',p,.72,'회피!')
          this.focus = Math.min(50,this.focus + 5)
        } else if (this.invincible <= 0) {
          this.hp = Math.max(0,this.hp - 13)
          this.event('ouch',p,.72,'−13',m.yaw)
          this.lastHit = this.time
          this.invincible = 1.05
          this.freeze = .063
          this.fishing = 'none'
          this.act('hurt')
          this.command = null
          const d = direction(m.yaw)
          this.physics.move(p,d.x * .25,d.z * .25)
          if (this.hp === 0) {
            this.revival = 1.35
            this.tell('잠깐 쉬었다가 공원에서 다시 출발해요.',2)
          }
        }
      }
      if (!ok || m.clock <= 0) {
        m.state = 'rest'
        m.clock = .91
        if (!m.struck) this.event('drop',m,.52,'빗나감')
      }
    } else if (m.state === 'warn') {
      if (m.clock <= 0) {
        m.state = 'rush'
        m.clock = RUSH_TIME
        this.event('dash',m,.28,'',m.yaw)
      }
    } else if (m.state === 'rest') {
      if (m.clock <= 0) { m.state = 'return'; m.cd = .32 }
    } else if (m.flinch <= 0 && engaged && m.cd <= 0) {
      m.yaw = yawTo(m,p)
      if (near > 2.48) move(m.yaw,dt * .92)
      else {
        m.state = 'warn'
        m.clock = WARN_TIME
        m.struck = false
        const dir = direction(m.yaw)
        m.range = 0
        for (let r = .04; r <= Math.min(3.25,near + .85); r += .04) {
          const x = m.x + dir.x * r, z = m.z + dir.z * r
          if (!active({x,z}) || !this.physics.open(x,z,.27)) break
          m.range = r
        }
        this.event('ready',m,.25)
      }
    } else if (m.flinch <= 0 && !engaged) {
      if (dist(m,m.home) > .018) {
        m.state = 'return'
        const target = yawTo(m,m.home)
        m.yaw += turn(m.yaw,target) * (1 - Math.exp(-dt * 10))
        // 미리 확인한 전투 구역 안에서만 복귀한다.
        if (!move(target,dt * 1.66)) {
          const side = m.x > BUSH.x ? 1 : -1
          move(-side * .46 + Math.PI,dt * 1.66)
        }
      } else {
        m.state = 'float'
        m.yaw += turn(m.yaw,-.08) * (1 - Math.exp(-dt * 6))
      }
    }
  }
  tick(input: Point, dt = STEP) {
    this.ticks++
    if (this.freeze > 0) { this.freeze -= dt; return }
    this.time += dt
    this.hero.time = this.time
    this.events = this.events.filter(e => this.time - e.at < e.life)
    this.invincible = Math.max(0,this.invincible - dt)
    this.strikeTimer -= dt
    this.noticeTime -= dt
    this.berryTimer = Math.max(0,this.berryTimer - dt)
    this.flowerTimer = Math.max(0,this.flowerTimer - dt)
    for (const key of Object.keys(this.cd) as Command[]) this.cd[key] = Math.max(0,this.cd[key] - dt)
    if (this.usedMagic) this.focus = Math.min(50,this.focus + dt * 1.9)
    if (this.revival > 0) {
      this.revival = Math.max(0,this.revival - dt)
      if (!this.revival) {
        this.hero = actor('hero',0,0,3.3)
        this.hp = 100
        this.invincible = 2
        this.act('idle')
        this.command = null
      }
    } else {
      const moving = Math.hypot(input.x,input.z) > .05
      this.attempt(input,moving)
      this.updateAction(dt,input,moving)
    }
    this.updateShots(dt)
    for (const m of this.enemies) this.updateEnemy(m,dt)
    if (!this.discovered && dist(this.hero,DISCOVERY) < 1) {
      this.discovered = true
      this.gain(15)
      this.tell('발견!  별빛 쉼터  +15 XP',2.6)
      this.event('discover',DISCOVERY,1.2)
    }
  }
}
