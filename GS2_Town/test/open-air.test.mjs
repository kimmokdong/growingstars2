// node --test test/open-air.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {coachStep,railLines,railPeriod,trainLength,trainTravel,railBed,crossings} from '../src/town/railMotion.ts'
import {fleet,deck} from '../src/field/shared/traffic.ts'
import {joinedLoop,nearby,stereo,treeSounds,vehicleSound} from '../src/town/ambience.ts'
import {skyAt} from '../src/town/daylight.ts'
import {handFree} from '../src/town/cityUmbrella.ts'

async function localMap(){
 const fetch=globalThis.fetch
 globalThis.location={search:'?room=stars'}
 globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(readFileSync(new URL('../public'+path,import.meta.url),'utf8'))})
 try{
  const {getData}=await import('../src/town/map.ts')
  return await getData()
 }finally{
  globalThis.fetch=fetch
  delete globalThis.location
 }
}
const data=await localMap()
const lines=railLines(data.features)
const {contact}=await import('../src/town/footfalls.ts')
const {inside,banks,TAU}=await import('../src/town/map.ts')
const {swimSites,minnow}=await import('../src/town/swimming.ts')
const {deckHeight,railLanes,laneZ}=await import('../src/town/railDeck.ts')

test('호수의 섬과 양쪽 둑을 넘어가지 않고 소리천 낚싯찌 앞을 비워 둔다',()=>{
 const all=swimSites(data)
 const waters=data.features.filter(f=>f.layer==='lake'||f.layer==='water').map(f=>{
  const pairs=banks(f)
  return {...f,xy:f.layer==='lake'?f.xy:pairs.map(p=>p[0]).concat(pairs.map(p=>p[1]).reverse())}
 })
 assert.ok(all.length>30)
 for(const [j,site] of all.entries()){
  const pools=waters.filter(({bounds:[a,b,c,d]})=>site.x>a-14&&site.z>b-14&&site.x<c+14&&site.z<d+14)
  const wet=(x,z)=>pools.some(m=>inside(m.xy,x,z)&&!m.holes?.some(h=>inside(h,x,z)))
  for(let i=0;i<4+j%3;i++)for(let angle=0;angle<TAU;angle+=TAU/64){
   const q=minnow(site,angle,i)
   assert.ok(Number.isFinite(q.yaw))
   for(const dx of [-.36,.36])for(const dz of [-.36,.36]){
    assert.ok(wet(q.x+dx*site.scale,q.z+dz*site.scale),'물고기 무리 '+j)
   }
   assert.ok(Math.hypot(q.x-590.5,q.z+133)>1.48)
  }
 }
})

test('비가 올 때 기본 연필과 이동은 우산을 유지하고 활동 도구와 인사는 손을 비운다',()=>{
 const p={action:'idle',tool:'weapon'}
 for(const action of ['idle','walk','run'])assert.ok(handFree({...p,action}))
 for(const k of ['fishing','greeting','photo','armed'])assert.ok(!handFree({...p,[k]:true}))
 for(const tool of ['net','rod','camera'])assert.ok(!handFree({...p,tool}))
 for(const action of ['sit','jump','wave'])assert.ok(!handFree({...p,action}))
})

test('환경음은 거리 경계에서 사라지며 화면을 돌리면 좌우가 바뀐다',()=>{
 const side={x:0,z:1}
 assert.equal(nearby(0,19),1)
 assert.equal(nearby(9.5,19),.5)
 assert.equal(nearby(19,19),0)
 assert.equal(nearby(40,19),0)
 assert.equal(stereo(0,2,side),0)
 assert.ok(stereo(2,1,side)>0)
 assert.equal(stereo(2,1,side),-stereo(2,1,{x:0,z:-1}))
 assert.ok(Math.abs(stereo(1700,50,side))<.8)
})

test('승용차와 큰 차는 하나만 들리고 시선·속도·거리에 따라 방향과 세기가 달라진다',()=>{
 const p={x:0,z:0},view={x:0,z:1}
 const car={x:5,z:0,model:1,speed:8,dx:-1,dz:0}
 const sound=(cars,last)=>vehicleSound(cars,p,view,last)
 const s=sound([car])
 assert.equal(s.name,'motor')
 assert.equal(sound([{...car,model:0}]).name,'motor')
 for(const model of [2,3,4,5])assert.equal(sound([{...car,model}]).name,'road')
 assert.ok(s.gain>0&&s.side>0)
 assert.equal(s.side,-vehicleSound([car],p,{x:0,z:-1}).side)
 assert.ok(s.pitch>sound([{...car,dx:1}]).pitch)
 for(const cars of [[],[{...car,speed:0}],[{...car,x:20}]])assert.equal(sound(cars).gain,0)
 const van={...car,model:5,x:-4.9}
 assert.equal(sound([car,van]).name,'road')
 assert.equal(sound([car,van],'motor').name,'motor')
 assert.equal(sound([van,{...car,x:13}],'motor').name,'road')
})

test('서로 다른 재생 장치의 샘플 주파수에서도 무음 여백을 넘겨 환경음이 이어진다',()=>{
 for(const rate of [32000,44100,48000]){
  const y=Float32Array.from({length:rate*2},(_,i)=>Math.sin(.0073*i))
  const input=y.slice()
  const loop=joinedLoop(y,rate)
  assert.ok(loop.length>rate&&loop.length<y.length)
  assert.deepEqual(input,y)
  assert.ok(loop.every(Number.isFinite))
  assert.ok(Math.abs(loop[0]-loop.at(-1))<.01)
  assert.throws(()=>joinedLoop(y.subarray(0,24),rate),/길이/)
 }
})

test('양 끝에 0.8초씩 녹음 여백이 남아도 환경음 한 주기 안에 무음이 들어가지 않는다',()=>{
 for(const rate of [32000,44100,48000]){
  const n=Math.floor(rate*.8)
  const y=new Float32Array(4*rate)
  for(let i=0;i<y.length;i++)y[i]=Math.sin(.17*i)*(i>=n&&i<y.length-n?.026:.0002)
  const loop=joinedLoop(y,rate)
  assert.ok(loop.length>1.8*rate&&loop.length<2*rate)
  const block=rate*.04
  for(let i=0;i+block<loop.length;i+=block){
   const power=loop.subarray(i,i+block).reduce((v,s)=>v+s*s,0)/block
   assert.ok(power>.003**2)
  }
  assert.throws(()=>joinedLoop(new Float32Array(2*rate),rate),/길이/)
 }
})

test('바람은 나무와 계절을 따르고 새는 날이 어둡거나 비와 눈이 올 때 조용해진다',()=>{
 const grove={x:0,z:0,cover:1,time:0},noon=Date.UTC(2026,3,1,3)
 const sky=skyAt(noon,'맑음','spring')
 assert.deepEqual(treeSounds({...grove,cover:0},sky),{leaves:0,birds:0})
 const day=treeSounds(grove,sky)
 assert.ok(day.leaves>0&&day.birds>0)
 assert.ok(treeSounds({...grove,time:Math.PI/.71/2},sky).leaves>day.leaves)
 assert.ok(treeSounds({...grove,cover:.5},sky).birds<day.birds)
 for(const changes of [skyAt(noon,'눈','winter'),skyAt(noon,'소나기','summer'),skyAt(noon+36000000,'맑음','spring')]){
  const {leaves,birds}=treeSounds(grove,changes)
  assert.ok(leaves>0&&leaves<day.leaves)
  assert.equal(birds,0)
 }
})

test('정지·순간이동·프레임 중단에는 발자국이 생기지 않고 지지발이 바뀔 때 한 번만 남는다',()=>{
 const gait={x:0,z:0,time:-1,side:0}
 assert.equal(contact(gait,1,3,0,-1),false)
 assert.equal(contact(gait,1,3,.016,1),false)
 assert.equal(contact(gait,1.042,3,.032,-1),true)
 assert.equal(contact(gait,1.08,3,.048,-1),false)
 assert.equal(contact(gait,1.119,3,.064,0),false)
 assert.equal(contact(gait,1.15,3,.08,1),true)
 assert.equal(contact(gait,59,6,.096,-1),false)
 assert.equal(contact(gait,59.3,6,2,1),false)
})

test('역 중앙을 기준으로 양방향 각각 네 칸이 감속·9초 정차·가속한다',()=>{
 assert.equal(lines.length,2)
 assert.equal(trainLength,4)
 const station=data.features.find(f=>f.kind==='train_station')
 for(const line of lines){
  assert.ok(Math.abs(line.byZ(-542).s)<1e-6)
  for(let j=0;j<trainLength;j++){
   const center=coachStep*(j-(trainLength-1)/2)
   for(const tip of [-5.5,0,5.5]){
    const {x,z}=line.at(center+tip)
    assert.ok(inside(station.xy,x,z))
   }
  }
 }
 for(let m=-450;m<=450;m++)assert.ok(Math.abs(trainTravel(m*.01))===0)
 for(let i=-3000;i<3000;i++){
  const t=i*.01,prev=trainTravel(t-.01),here=trainTravel(t),next=trainTravel(t+.01)
  assert.ok(next-here>=0&&next-here<.1441)
  assert.ok(Math.abs(next-2*here+prev)<.000165)
  assert.ok(Math.abs(trainTravel(-t)+here)<1e-8)
 }
})

test('접속 시각과 화면 진입 방향에 따라 편성이 바뀌지 않고 분 경계에서도 이어진다',()=>{
 for(const line of lines){
  const trains=(now,s=0,reach=1900)=>{
   const out=[]
   line.services(now,s,reach,d=>out.push(d))
   return out
  }
  for(const time of [0,1000,18925,27000,30000,59800,59999]){
   const t=Date.UTC(2026,11,25)+time
   const current=trains(t),future=trains(t+10)
   assert.deepEqual(trains(t+railPeriod*1000),current)
   for(const s of current){
    assert.deepEqual(trains(t,s,12),[s])
    assert.ok(future.some(u=>Math.abs(u-s)<.145&&(u-s)*line.dir>=0))
   }
  }
 }
})

test('복선 사이에 여유가 있고 차도와 보행교 밑면 아래로 열차가 통과한다',()=>{
 const roof=2.431,half=1.15
 for(let z=-1830;z<=501;z+=.25){
  const [left,right]=lines.map(l=>l.frame(l.byZ(z).s))
  assert.ok(Number.isFinite(left.x+left.y+left.yaw+right.x+right.y+right.pitch))
  assert.ok((left.x-right.x)*Math.cos(left.yaw)>2*half+1.17)
 }
 for(const line of lines){
  for(let z=-251;z< -235;z+=.08){
   const center=line.byZ(z).x
   for(const x of [center-half,center,center+half]){
    assert.ok(deck(x)-.541>roof+.1)
    for(const lane of railLanes)assert.ok(deckHeight(x,laneZ(lane,x))-.44>roof+.1)
   }
  }
  for(const [z,w] of crossings)for(let q=z-w;q<=z+w;q+=.2){
   const p=line.frame(line.byZ(q).s)
   assert.ok(p.y+roof+Math.abs(Math.sin(p.pitch)*coachStep/2)<0)
   assert.ok(railBed(q)<-roof)
  }
 }
})

test('제동등은 주행 중 감속과 정차에 반응한다',()=>{
 let driving=0,stopped=0,slowing=0
 for(let t=0;t<20000;t+=500){
  const current=fleet(t,{}, {x:60,z:5},160),next=fleet(t+50,{}, {x:60,z:5},161)
  for(const car of current){
   const later=next.find(o=>o.line===car.line&&o.slot===car.slot&&o.model===car.model)
   if(car.speed===0){stopped++;assert.ok(car.braking)}
   else if(later&&later.speed<car.speed-.01&&car.braking)slowing++
   else if(later&&later.speed>=car.speed&&car.speed>.01&& !car.braking)driving++
  }
 }
 assert.ok(stopped&&slowing&&driving)
})
