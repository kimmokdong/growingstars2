import test from 'node:test'
import assert from 'node:assert/strict'
import {lanes,fleet,gap,light,roadTime,stripes,trafficRoad,period,wakeReason,halt,release,
 heads,signals,crossingSignal,signalAt} from '../src/field/shared/traffic.ts'
import {SchoolTraffic,sendMovement} from '../server/traffic.mjs'

test('같은 사거리와 분리 차도는 연동하고, 다른 교차로와 독립 횡단보도는 시각을 나눈다',()=>{
 const group=id=>crossingSignal(stripes.find(q=>q.id===id))
 assert.equal(group('X7'),group('X19'))
 assert.equal(group('X7'),group('X47'))
 assert.equal(group('D392318173'),group('D553809797'))
 for(const id of ['P70','P71','P72','P73','P74'])assert.equal(group(id),group('P69'))
 const junction=heads.flatMap(([x,z],i)=>Math.hypot(x-74,z+188)<25?[signals.heads[i]]:[])
 assert.deepEqual(junction,Array(4).fill(group('X7')))
 assert.equal(signals.heads.length,heads.length)
 assert.equal(signals.stripes.length,stripes.length)
 assert.equal(new Set(signals.nodes.map(p=>p[2])).size,signals.nodes.length)
 assert.ok(signals.nodes.length>50)
 for(const q of stripes){
  const id=crossingSignal(q),offset=signals.nodes[id][2]
  for(const p of [q.a,q.b])assert.equal(signalAt(...p),id)
  assert.equal(light(offset-1,id).t,period-1)
  assert.equal(light(offset+8500,id).amber,true)
  assert.equal(light(offset+21600,id).seconds,9)
  assert.equal(light(offset+27600,id).flash,true)
  assert.equal(light(offset+30600,id).walk,false)
 }
})

test('전체 지도 · 여섯 주기 양방향 신호, 정차선과 횡단보도, 차로별 속도',()=>{
 const seen=new Set(),moving=new Set(),avg={local:[],wide:[],divided:[],ramp:[]}
 for(let t=0;t<period*6;t+=250){
  const cars=fleet(t),walking=stripes.filter(q=>light(t,crossingSignal(q)).walk)
  let previous
  for(const c of cars){
   if(previous?.line===c.line){
    assert.ok(Math.hypot(previous.x-c.x,previous.z-c.z)>4.8,`차선 ${c.line} 구간 ${c.slot}의 차량 간격`)
   }
   previous=c
   seen.add(c.line)
   if(c.speed){
    const line=lanes[c.line],s=light(t,signals.slots[c.line][c.slot])
    moving.add(c.line+':'+c.slot)
    assert.equal(line.main?'main':'side',s.phase)
    if(Math.abs(s.t-(line.main?5000:15800))<=125)avg[line.tag].push(c.speed)
   }
   for(const {a,b,width} of walking){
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
 assert.equal(moving.size,lanes.reduce((n,l)=>n+l.slots.length-1,0))
 assert.ok(lanes.length>=140&&stripes.length>=70)
 assert.ok(mean(avg.divided)>mean(avg.wide)&&mean(avg.wide)>1.25*mean(avg.local))
 assert.ok(trafficRoad(67,-9)&&trafficRoad(73,-188))
 assert.ok(!trafficRoad(40,-96)&&!trafficRoad(81,-96)&&!trafficRoad(100,-52))
 assert.ok(!trafficRoad(580,-243))
})
test('같은 큰길에서 한 차선만 제동하고 녹색 구간에 이어 출발한다',()=>{
 const line=lanes.findIndex(l=>l.tag==='wide'&&l.main&&l.slots.length>=10)
 const shift=Math.min(...signals.slots[line].map(id=>signals.nodes[id][2]))
 const brakes={[line]:halt(shift+4400,line,'brake')}
 const local=(time,b)=>fleet(shift+time,b).filter(c=>c.line===line)
 const held=local(4400,brakes)
 assert.ok(held.length)
 assert.deepEqual(held,local(6100,brakes))
 const rest=c=>c.line!==line
 const others=fleet(shift+6100,brakes).filter(rest)
 assert.deepEqual(others,fleet(shift+6100).filter(rest))
 for(const i of [1,2,3])assert.ok(others.some(c=>c.line===line+i&&c.speed>0))
 brakes[line]=release(shift+6100,line,brakes[line])
 assert.ok(local(7000,brakes).every(c=>!c.speed))
 assert.ok(local(27000,brakes).every(c=>!c.speed))
 assert.ok(local(37000,brakes).some(c=>c.speed>0))
})
test('서버가 교문은 빨간불이고 북쪽 담장은 초록불일 때 북쪽의 느린 보행자를 보호한다',()=>{
 const sim=new SchoolTraffic(0)
 sim.clock.elapsed=0
 const p={id:'s02',zone:'town',online:true,position:{x:66,z:-32},warp:0}
 const room={s:{pupils:[p]},field:{world:{onRoad:()=>true}}}
 const gate=signalAt(66,-9),north=signalAt(66,-32),offset=signals.nodes[north][2]
 const now=offset+26000
 assert.equal(light(now,gate).walk,false)
 assert.equal(light(now,north).walk,true)
 sim.tick(room,now)
 assert.equal(sim.crossing.get(p.id),'X2')
 sim.tick(room,offset+31400)
 assert.equal(sim.clock.lanes[0].hold,'clear')
})

test('학생 화면의 차량등·보행등·안내·자동 대기가 각 교차로의 시각과 일치한다',async()=>{
 const {createServer}=await import('vite')
 const {Group,Matrix4,MeshBasicMaterial}=await import('three')
 const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true}})
 try{
  const {streetTraffic}=await vite.ssrLoadModule('/src/town/traffic.ts')
  const art={root:new Group(),material:()=>new MeshBasicMaterial(),animators:[],inspection:true,range:90,
   walk:{solid:{road:{contains:trafficRoad}}}}
  const api=streetTraffic(art),sim=new SchoolTraffic(0)
  let now=0
  sim.clock.elapsed=0
  api.sample=()=>({now,clock:sim.clock})
  const draw=()=>art.animators[0](0,{x:66,z:-32})
  // 인스턴스의 실제 위치를 읽어 켜진 전구와 사람 모양을 대조한다.
  const [red,amber,green,stop,walk,posts,arms]=art.root.children[0].children.slice(-7)
  const m=new Matrix4(),shift=new Matrix4()
  const contains=(mesh,matrix)=>{
   const a=mesh.instanceMatrix.array,x=matrix.elements[12],z=matrix.elements[14]
   for(let i=0;i<mesh.count*16;i+=16)if(Math.hypot(a[i+12]-x,a[i+14]-z)<.005)return true
   return false
  }
  for(now=0;now<period;now+=500){
   draw()
   assert.equal(arms.count,heads.length)
   assert.equal(posts.count,stripes.length*2)
   assert.equal(red.count+amber.count+green.count,heads.length*2)
   for(const [i,[x,z,yaw,main]] of heads.entries()){
    const s=light(now,signals.heads[i])
    const color=s.phase===(main?'main':'side')?s.amber?1:2:0
    m.makeRotationY(yaw).setPosition(x,0,z)
    shift.makeTranslation(2.15+(color-1)*.44,0,0).premultiply(m)
    assert.ok(contains([red,amber,green][color],shift))
   }
   for(let i=0;i<posts.count;i++){
    posts.getMatrixAt(i,m)
    shift.makeTranslation(0,0,.188).premultiply(m)
    const s=light(now,signals.stripes[i>>1])
    assert.equal(contains(stop,shift),!s.walk)
    assert.equal(contains(walk,shift),s.walk&&(!s.flash||s.t%500<340))
   }
  }
  now=signals.nodes[signalAt(66,-32)][2]+26000
  draw()
  assert.equal(api.state.walk,true)
  assert.equal(api.wait(62.5,-32,65,-32),false)
  assert.equal(api.wait(62.5,-9,65,-9),true)
  assert.match(api.tip(62.5,-32),/초록불.*5초/)
  assert.match(api.tip(62.5,-9),/빨간불/)
 }finally{await vite.close()}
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
