import {test} from 'node:test'
import assert from 'node:assert/strict'
import {along,contains,distance,heading,lerp,lineups,nextPattern,prepare,radius,separation,tau} from '../src/encounters/patterns.ts'

const patterns=['leap','ink','tail','charge','pincer','pages','wing','whorl','eye']
const center={x:561,z:-187}
const want=(a,b)=>assert.ok(Math.abs(a-b)<1e-6, a+' ≠ '+b)
test('도전 5곳과 방해꾼 5종, 연속 돌진·책장 올빼미 3단계 진행',()=>{
  assert.deepEqual(Object.keys(lineups),['arena1','arena2','arena3','arena4','arena5'])
  assert.deepEqual(new Set(Object.values(lineups).flat().map(m=>m.kind)),new Set(['eraser','ink','clip','ruler','owl']))
  assert.deepEqual([0,1,2,3].map(i=>nextPattern('clip',i,1)),['charge','pincer','charge','pincer'])
  assert.deepEqual([1,2,3].map(tier=>nextPattern('owl',0,tier)),['pages','whorl','eye'])
  for (const mob of Object.values(lineups).flat()) assert.ok(mob.hp>0&&Math.hypot(mob.x,mob.z)<radius)
  assert.ok(prepare('charge',center,along(center,1,2),center,1,true).tell>=.8)
})
for(const pattern of patterns)test('예고 고정과 판정 경계 · '+pattern,()=>{
  for(let i=0;i<24;i++){
    const yaw=tau*i/24
    const foe=along(center,yaw+.19,1.93), h=along(center,yaw+1.43,2.71)
    const plan=prepare(pattern,foe,h,center,3)
    const locked=JSON.stringify(plan)
    h.x+=10;h.z+=10;foe.x-=5;foe.z+=5
    assert.equal(JSON.stringify(plan),locked)
    assert.ok(plan.tell>=.9 && plan.rush>=.36 && plan.rest>=1.4)
    for(const r of plan.regions){
      if(r.shape==='lane'){
        const mid=lerp(r.origin,r.end,.57)
        const side=heading(r.origin,r.end)+Math.PI/2
        assert.ok(contains(r,mid))
        assert.ok(contains(r,along(mid,side,r.radius-.001)))
        assert.ok(!contains(r,along(mid,side,r.radius+.001)))
        assert.ok(distance(r.end,center)<radius)
        assert.ok(distance(r.origin,center)<radius)
      } else if(r.shape==='disk'){
        assert.equal(contains(r,r.origin),!r.inner)
        assert.ok(contains(r,along(r.origin,yaw,r.radius-.001)))
        assert.ok(!contains(r,along(r.origin,yaw,r.radius+.001)))
        if(r.inner){
          assert.ok(!contains(r,along(r.origin,yaw,r.inner-.001)))
          assert.ok(contains(r,along(r.origin,yaw,r.inner+.001)))
        }
      }else {
        assert.ok(contains(r,along(r.origin,r.yaw,r.radius-.001)))
        assert.ok(!contains(r,along(r.origin,r.yaw,r.radius+.001)))
        for(const d of [-1,1]){
          assert.ok(contains(r,along(r.origin,r.yaw+d*(r.half-.001),r.radius*.87)))
          assert.ok(!contains(r,along(r.origin,r.yaw+d*(r.half+.001),r.radius*.87)))
        }
      }
    }
    const shots=plan.shots
    if(['ink','pages','whorl'].includes(pattern)) {
      assert.equal(shots.length,plan.regions.length)
      assert.deepEqual([...new Set(shots.map(s=>Math.round(s.at*10)))],[1,5,9])
      for(const s of shots){
        assert.ok(plan.regions.includes(s.lane))
        const end=along(s.lane.origin,s.yaw,s.length)
        want(distance(s.lane.end,end),0)
        for(let j=0;j<=120;j++) assert.ok(contains(s.lane,along(s.lane.origin,s.yaw,s.length*j/120)))
      }
    }
  }
})
test('저프레임에서 중간을 통과하는 판정도 원래 예고선 안에 있다',()=>{
  const a=along(center,.64,2.85), b=along(center,.64+Math.PI,2.4)
  const full={shape:'lane',origin:a,end:b,radius:.69}
  for (const steps of [1,4,12,60]){
    for (let i=0;i<steps;i++){
      const origin=lerp(a,b,i/steps), end=lerp(a,b,(i+1)/steps)
      const mid=lerp(origin,end,.5)
      want(separation(mid,origin,end),0)
      for(let j=0;j<16;j++){
        const p=along(mid,tau*j/16,.688)
        assert.ok(contains({...full,origin,end},p)&&contains(full,p))
      }
    }
  }
})
test('0.4초 뒤 이동을 시작해도 각 패턴의 예고 범위에서 벗어날 방향이 있다',()=>{
  for (const pattern of patterns) for (let j=0;j<16;j++){
    const angle=j*tau/16
    const hero=along(center,angle,j%2?4.7:1.52)
    const foe=pattern==='eye'||pattern==='whorl'?center:along(center,angle+1,2.36)
    const plan=prepare(pattern,foe,hero,center,3)
    let escaped=false
    const budget=3.69*(plan.tell-.4)
    for(let n=0;n<32;n++) for(let k=0;k<=16;k++){
      const p=along(hero,n*tau/32,k*budget/16)
      if(distance(p,center)>radius-.17||distance(p,foe)<.8)continue
      if (!plan.regions.some(r=>contains(r,p))) escaped=true
    }
    assert.ok(escaped,pattern+' · '+j)
  }
})
