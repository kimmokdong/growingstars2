import assert from 'node:assert/strict'
import test from 'node:test'
import { Matrix4, Raycaster, Vector3 } from 'three'
import { createGarden } from '../src/garden.ts'
import { createPark } from '../src/park.ts'
import { Simulation } from '../src/simulation.ts'
import { routeInput, WindowSample } from '../src/performance.ts'
import { BENCH, BUSH, RIVER, CROSS_Z, CROSS_X, GATE_Z, WATER, BRIDGE_HALF, HALF_RIVER, bridgeY } from '../src/world.ts'
import { dist } from '../src/motion.ts'

const parks=['A','B','C'].map(style=>{
  const park=createPark(style)
  const garden=createGarden(style)
  park.root.updateMatrixWorld(true)
  garden.root.updateMatrixWorld(true)
  return {style,park,garden,obstacles:[...park.obstacles,...garden.obstacles]}
})
test('세 화풍의 충돌체 일치, 실제 나무·벤치·교문과 열린 통로',()=>{
  for (const {style,obstacles} of parks) {
    assert.deepEqual(obstacles,parks[1].obstacles)
    const {physics}=new Simulation(obstacles)
    for(const {x,z} of [BENCH,BUSH,{x:-8.22,z:-1.42},{x:5.95,z:-4.05},{x:CROSS_X+1.34,z:GATE_Z}])assert.equal(physics.open(x,z),false,style+' 좌표 '+x+' '+z)
    for(let i=0;i<=50;i++)assert.ok(physics.open(CROSS_X,GATE_Z+(i-25)/25))
  }
})
test('세 화풍의 상판을 801지점에서 아래로 광선 검사, 접지 높이 오차 1cm 이내',()=>{
  const ray=new Raycaster()
  for (const {park} of parks){
    const deck=park.root.getObjectByName('별내천 아치교 · 상판')
    let maxError=0
    for (let i=0;i<=800;i++){
      const x=RIVER+BRIDGE_HALF*(i/400-1)*.99999
      ray.set(new Vector3(x,3,CROSS_Z),new Vector3(0,-1,0))
      const first=ray.intersectObject(deck)[0]
      assert.ok(first)
      maxError=Math.max(maxError,Math.abs(first.point.y-bridgeY(x)))
    }
    assert.ok(maxError<.01,maxError+'m')
  }
})
test('60초간 24인 보행에서 강과 장애물 진입이 없고 모두 기본 화면 안에 있음',()=>{
  const s=new Simulation(parks[1].obstacles)
  s.crowd=true
  for(let i=0;i<3600;i++){
    s.time=i/60
    const actors=s.actors()
    assert.equal(actors.length,24)
    for(const a of actors){
      assert.ok(s.physics.open(a.x,a.z,.18),a.role+' 충돌')
      const x=(a.x-a.z)*Math.SQRT1_2, y=(a.x+a.z)*Math.SQRT1_2
      assert.ok(Math.abs(x)<7.55)
      assert.ok(y> -5.55 && y<4.45)
    }
  }
})
test('물고기 아홉 마리의 수심과 캐스팅, 채집물과 물고기 시각 복원',()=>{
  const mat=new Matrix4()
  for (const {garden} of parks) {
    const fish=garden.root.getObjectByName('수면 아래를 헤엄치는 피라미')
    const fruit=garden.root.getObjectByName('채집할 열매 세 개')
    const stem=garden.root.getObjectByName('채집할 들꽃')
    const initial=fish.instanceMatrix.array.slice()
    assert.equal(fish.count,9)
    for (let n=0;n<501;n++){
      garden.update(n/10,true,false,true)
      assert.ok(!fruit.visible && !stem.visible)
      for (let i=0;i<fish.count;i++){
        fish.getMatrixAt(i,mat)
        assert.ok(Math.abs(mat.elements[12]-RIVER)<HALF_RIVER)
        assert.ok(mat.elements[13]<WATER)
      }
    }
    garden.update(0,false,false,false)
    assert.ok(fruit.visible && stem.visible)
    assert.deepEqual(fish.instanceMatrix.array,initial)
  }
})
test('전투 바깥으로 밀려나지 않으며 생활 구역 진입 뒤에는 원래 자리로 복귀',()=>{
  for(let n=0;n<8;n++){
    const s=new Simulation(parks[1].obstacles)
    const m=s.enemies[0]
    m.x=.38; m.z=-2.9
    for (let i=0;i<5;i++)s.damage(m,1,n*Math.PI/4)
    assert.ok(m.x>.35)
    for(let i=0;i<720;i++)s.tick({x:0,z:0})
    assert.ok(dist(m,m.home)<.025)
  }
})
test('기기 비교 경로 네 바퀴는 정확히 같은 출발점, 준비 구간 제외 및 P95 계산',()=>{
  const s=new Simulation(parks[1].obstacles)
  for(let i=0;i<2640;i++)s.tick(routeInput(i))
  assert.ok(Math.hypot(s.hero.x,s.hero.z)<.00001)
  assert.ok(!s.enemies.some(e=>e.state!=='float'))
  const trial=new WindowSample()
  const frame={width:1280,height:720,calls:80,triangles:74000,style:'B',visible:5}
  trial.observe(0,frame,0,0)
  assert.equal(trial.observe(5500,frame,0,0),'restart')
  let last
  for (let n=1;n<=1100;n++)last=trial.observe(5500+n*20,frame,n*3,0)
  assert.equal(last.frameCount,1100)
  assert.equal(last.fps,50)
  assert.equal(last.p95Ms,20)
  assert.equal(last.durationMs,22000)
})
