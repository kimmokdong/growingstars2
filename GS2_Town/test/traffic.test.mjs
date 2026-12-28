import test from 'node:test'
import assert from 'node:assert/strict'
import {fleet,gap,light,roadTime,stripes,trafficRoad,period,wakeReason} from '../src/field/shared/traffic.ts'
import {SchoolTraffic,sendMovement} from '../server/traffic.mjs'

test('교통 시범 · 6개 차종 한 바퀴, 차량과 보행 신호 충돌 없음',()=>{
 for(let t=0;t<period*6;t+=100){
  const cars=fleet(t),s=light(t)
  assert.equal(cars.length,28)
  for(const c of cars){
   if(c.speed)assert.equal(c.line?'side':'main',s.phase)
   if(s.walk)for(const {a,b,width} of stripes){
    for(let j=0;j<=10;j++){
     const {side,ahead}=gap(c,{x:a[0]+(b[0]-a[0])*j/10,z:a[1]+(b[1]-a[1])*j/10})
     assert.ok(side>1.1||Math.abs(ahead)>width/2+2.34)
    }
   }
   for(const other of cars){
    if(c===other)continue
    const {side,ahead}=gap(c,other)
    assert.ok(side>1.95||Math.abs(ahead)>4.6)
   }
  }
 }
 assert.ok(trafficRoad(67,-9)&&trafficRoad(73,-188))
 assert.ok(!trafficRoad(40,-96)&&!trafficRoad(81,-96)&&!trafficRoad(100,-52))
})
test('교통 시범 · 제동과 출발, 느린 횡단 보호, 중복 귀환 방지',()=>{
 const sim=new SchoolTraffic(0)
 const p={id:'s03',zone:'town',online:true,position:{x:66,z:-9},warp:0}
 const room={s:{pupils:[p]},field:{world:{onRoad:()=>true}},home(a,msg){
  assert.equal(a,p);assert.equal(msg,wakeReason);p.zone='class';p.warp++;p.position=null
 },changed(){}}
 sim.tick(room,2000)
 sim.tick(room,10300)
 assert.equal(sim.clock.hold,'clear')
 assert.equal(roadTime(sim.clock,11300),31400)
 p.position=null
 sim.tick(room,11300)
 assert.equal(sim.clock.hold,'')
 assert.equal(roadTime(sim.clock,11900),32000)
 const car=fleet(4000).find(c=>!c.line&&c.slot===5)
 p.position={x:car.x+4*car.dx,z:car.z+4*car.dz}
 sim.tick(room,15900)
 assert.equal(sim.clock.hold,'brake')
 p.position=null
 sim.tick(room,16400)
 assert.equal(sim.clock.hold,'')
 p.position=car
 sim.tick(room,16400)
 sim.tick(room,16450)
 assert.equal(p.zone,'class')
 assert.equal(p.warp,1)
 assert.ok(p.sit)
})
test('야외 위치 중계 · 30/80/150m와 멈춤, 재진입, 실내 구분',()=>{
 const cache=new Map(),from={x:0,z:0,zone:'yard'}
 const send=(x,now,move=true,zone='town')=>sendMovement(cache,'s03',from,{x,z:0,zone,move},now)
 for(const [x,t,ok] of [[29,0,true],[29,50,true],[31,100,true],[31,300,false],[31,350,true],[81,400,true],
  [81,1399,false],[81,1400,true],[151,1500,true],[160,6500,false],[140,6501,true]]){
  assert.equal(send(x,t),ok)
 }
 assert.ok(send(140,6502,false))
 assert.ok(send(140,6503,true,'hall'))
})
