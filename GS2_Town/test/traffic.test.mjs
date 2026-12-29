import test from 'node:test'
import assert from 'node:assert/strict'
import {lanes,fleet,gap,light,roadTime,stripes,trafficRoad,period,wakeReason,halt,release} from '../src/field/shared/traffic.ts'
import {SchoolTraffic,sendMovement} from '../server/traffic.mjs'

test('전체 지도 · 여섯 주기 양방향 신호, 정차선과 횡단보도, 차로별 속도',()=>{
 const seen=new Set(),avg={local:[],wide:[],divided:[],ramp:[]}
 for(let t=0;t<period*6;t+=250){
  const cars=fleet(t),s=light(t)
  for(const c of cars){
   seen.add(c.line)
   if(c.speed)assert.equal(lanes[c.line].main?'main':'side',s.phase)
   if(t%period===5000||t%period===15750)if(c.speed)avg[lanes[c.line].tag].push(c.speed)
   if(t%period===25000)for(const {a,b,width} of stripes){
    if(Math.abs(a[0]-c.x)>28||Math.abs(a[1]-c.z)>28)continue
    for(let j=0;j<=10;j++){
     const {side,ahead}=gap(c,{x:a[0]+(b[0]-a[0])*j/10,z:a[1]+(b[1]-a[1])*j/10})
     assert.ok(side>1.1||Math.abs(ahead)>width/2+2.34)
    }
   }
  }
 }
 const mean=a=>a.reduce((s,x)=>s+x,0)/a.length
 assert.equal(seen.size,lanes.length)
 assert.ok(lanes.length>=140&&stripes.length>=70)
 assert.ok(mean(avg.divided)>mean(avg.wide)&&mean(avg.wide)>1.25*mean(avg.local))
 assert.ok(trafficRoad(67,-9)&&trafficRoad(73,-188))
 assert.ok(!trafficRoad(40,-96)&&!trafficRoad(81,-96)&&!trafficRoad(100,-52))
 assert.ok(!trafficRoad(580,-243))
})
test('같은 큰길에서 한 차선만 제동하고 녹색 구간에 이어 출발한다',()=>{
 const line=lanes.findIndex(l=>l.tag==='wide'&&l.main&&l.slots.length>=10)
 const brakes={[line]:halt(4400,line,'brake')}
 const local=(time,b)=>fleet(time,b).filter(c=>c.line===line)
 const held=local(4400,brakes)
 assert.ok(held.length)
 assert.deepEqual(held,local(6100,brakes))
 const rest=c=>c.line!==line
 const others=fleet(6100,brakes).filter(rest)
 assert.deepEqual(others,fleet(6100).filter(rest))
 for(const i of [1,2,3])assert.ok(others.some(c=>c.line===line+i&&c.speed>0))
 brakes[line]=release(6100,line,brakes[line])
 assert.ok(local(7000,brakes).every(c=>!c.speed))
 assert.ok(local(27000,brakes).every(c=>!c.speed))
 assert.ok(local(37000,brakes).some(c=>c.speed>0))
})
test('제동과 출발, 느린 횡단 보호, 중복 귀환 방지',()=>{
 const sim=new SchoolTraffic(0)
 const p={id:'s03',zone:'town',online:true,position:{x:66,z:-9},warp:0}
 const room={s:{pupils:[p]},field:{world:{onRoad:()=>true}},home(a,msg){
  assert.equal(a,p);assert.equal(msg,wakeReason);p.zone='class';p.warp++;p.position=null
 },changed(){}}
 sim.tick(room,2000)
 sim.tick(room,10300)
 assert.equal(sim.clock.lanes[0].hold,'clear')
 assert.equal(roadTime(sim.clock,11300),32400)
 p.position=null
 sim.tick(room,11300)
 assert.equal(sim.clock.lanes[0].hold,'')
 const car=fleet(36000,sim.clock.lanes,{x:66,z:-52},5).find(c=>!c.line)
 p.position={x:car.x+4*car.dx,z:car.z+4*car.dz}
 sim.tick(room,14900)
 assert.equal(sim.clock.lanes[0].hold,'brake')
 assert.ok(!sim.clock.lanes[1])
 p.position=null
 sim.tick(room,15400)
 assert.equal(sim.clock.lanes[0].hold,'')
 p.position=fleet(36700,sim.clock.lanes,{x:66,z:-52},6).find(c=>!c.line)
 sim.tick(room,15600)
 sim.tick(room,15650)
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
