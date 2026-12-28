import test from 'node:test'
import assert from 'node:assert/strict'
import { Simulation, STEP, FOE_HP, SPEED, START_HP } from '../src/simulation.ts'
import { controls, dist, Physics, yawTo } from '../src/motion.ts'
import { BUSH, DISCOVERY, CROSS_Z, HALF_RIVER, RIVER, bridgeY } from '../src/world.ts'

const rest = {x:0,z:0}
function play(s, seconds, movement = rest) {
  for (let i = 0; i < Math.round(seconds / STEP); i++) s.tick(movement)
}
const approx = (a,b) => assert.ok(Math.abs(a-b)<.0001, a+' vs '+b)
function warp(s,x,z) { Object.assign(s.hero,{x,z}) }
function use(s,kind = 'use') { s.submit(kind); s.tick(rest) }

test('화면축 네 방향과 대각선 모두 같은 빠르기',()=>{
  for (let r=-1; r<=1; r++) for(let d=-1; d<=1; d++) if(r||d) {
    const s = new Simulation([])
    play(s,.2,controls(r,d))
    const p = s.hero
    approx(Math.hypot(p.x,p.z),.2*SPEED)
    approx((p.x-p.z)*Math.SQRT1_2, .2*SPEED*r/Math.hypot(r,d))
    approx((p.x+p.z)*Math.SQRT1_2, .2*SPEED*d/Math.hypot(r,d))
  }
})
test('강으로 회피해도 통과 불가, 다리 위에서는 두 방향 모두 통과',()=>{
  const physics = new Physics([])
  const p = {x:0,z:2}
  physics.move(p,-10,0)
  assert.ok(p.x >= RIVER+HALF_RIVER+.2)
  p.z=CROSS_Z
  physics.move(p,RIVER-p.x,0)
  approx(p.x,RIVER)
  approx(bridgeY(p.x),.392)
  physics.move(p,0,5)
  assert.ok(p.z<=CROSS_Z+.49)
  physics.move(p,-4,0)
  assert.ok(p.x<-8)
  physics.move(p,9,0)
  assert.ok(p.x>-.2)
})
test('근접 공격은 입력 때에만 한 번, 단독 비법과 별 투사체도 적중',()=>{
  for(const kind of ['attack','whirl','star']) {
    const s=new Simulation([BUSH]), m=s.enemies[0]
    warp(s,m.x-.8,m.z+.4)
    s.hero.yaw=yawTo(s.hero,m)
    play(s,.2)
    assert.equal(m.hp,FOE_HP)
    use(s,kind)
    play(s,.8)
    assert.equal(s.hitCount,kind==='whirl'?3:1)
    assert.ok(m.hp<FOE_HP)
    const hp=m.hp
    play(s,1)
    assert.equal(m.hp,hp)
  }
})
test('두 방해꾼 모두 예고를 거쳐 피해를 주며 회피 중에는 무적',()=>{
  for(const i of [0,1]) for(const evade of [true,false]){
    const s=new Simulation([BUSH]),m=s.enemies[i]
    s.enemies=[m]
    warp(s,m.x-.85,m.z)
    play(s,.3)
    assert.equal(m.state,'warn')
    assert.ok(m.range>.7)
    play(s,.64)
    if(evade){s.hero.yaw=yawTo(s.hero,m);use(s,'dodge')}
    play(s,.68)
    assert.equal(s.hp,evade?START_HP:START_HP-13)
    if(evade) assert.equal(s.dodged,1)
  }
})
test('열매 세 개 수확, 재사용 방지, 생활 구역에서 안전',()=>{
  const s=new Simulation([BUSH])
  warp(s,BUSH.x-.77,BUSH.z)
  use(s)
  play(s,.8)
  assert.equal(s.berries,3)
  assert.equal(s.hint(),'none')
  play(s,5)
  assert.equal(s.hp,100)
  assert.equal(s.enemies[1].state,'float')
  play(s,21)
  assert.equal(s.hint(),'berries')
})
test('낚시 성공, 조기 회수와 시간 초과, 이동 취소',()=>{
  for(const mode of ['success','early','miss','walk']) {
    const s=new Simulation([])
    warp(s,-3.45,2.78)
    use(s)
    play(s,.6)
    assert.equal(s.fishing,'waiting')
    assert.ok(Math.abs(s.bob.x-RIVER)<.1)
    if(mode==='early') use(s)
    if(mode==='walk') play(s,.1,controls(0,1))
    if(mode==='success'){
      play(s,1.7)
      assert.equal(s.fishing,'bite')
      use(s)
    }
    play(s,3)
    assert.equal(s.fish,mode==='success'?1:0)
    assert.equal(s.fishing,'none')
  }
})
test('발견 보상은 1회만, 인원 수는 5명과 24명',()=>{
  const s=new Simulation([BUSH])
  assert.equal(s.actors().length,5)
  s.crowd=true
  assert.equal(s.actors().length,24)
  warp(s,DISCOVERY.x,DISCOVERY.z)
  play(s,3)
  assert.ok(s.discovered)
  const xp=s.xp
  warp(s,0,0)
  play(s,.1)
  warp(s,DISCOVERY.x,DISCOVERY.z)
  play(s,.1)
  assert.equal(s.xp,xp)
  assert.ok(dist(s.hero,DISCOVERY)<.01)
})
