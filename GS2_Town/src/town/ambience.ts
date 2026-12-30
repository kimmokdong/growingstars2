import type {TownArt} from './art'
import type {Point} from './map'
import type {Car} from '../field/shared/traffic.ts'
import type {Sky} from './daylight'
import type {lawnDetails} from './lawnDetails'

// 이 프로젝트용으로 만든 환경음만 쓴다. 각 파일은 처음 그 소리가 들릴 때 불러온다.
const clips={
 rain:new URL('./audio/rain.mp3',import.meta.url).href,
 brook:new URL('./audio/brook.mp3',import.meta.url).href,
 leaves:new URL('./audio/leaves.mp3',import.meta.url).href,
 sparrow:new URL('./audio/sparrow.mp3',import.meta.url).href,
 steps:new URL('./audio/steps.mp3',import.meta.url).href,
 road:new URL('./audio/road.mp3',import.meta.url).href,
 motor:new URL('./audio/motor.mp3',import.meta.url).href,
 rail:new URL('./audio/rail.mp3',import.meta.url).href
}
type Clip=keyof typeof clips
type Voice={source:AudioBufferSourceNode;volume:GainNode;pan:StereoPannerNode}
type Train=Point&{rate:number;distance:number}

export function joinedLoop(samples:Float32Array,rate:number){
 // MP3 패딩보다 긴 녹음 여백도 있다. 양 끝의 실제 소리를 찾은 뒤 그 안에서만 교차한다.
 const block=Math.ceil(rate*.02)
 const quiet=(i:number)=>{
  let power=0
  for(let j=i;j<i+block;j++)power+=samples[j]*samples[j]
  return power<block*.002**2
 }
 let skip=Math.ceil(rate*.052),end=samples.length-skip
 while(end-skip>block&&quiet(skip))skip+=block
 while(end-skip>block&&quiet(end-block))end-=block
 const length=end-skip
 if(length<rate*.4)throw Error('환경음 길이가 짧습니다.')
 const fade=Math.min(Math.floor(rate*.54),Math.floor(length*.24))
 const out=samples.slice(skip+fade,end),edge=out.length-fade
 for(let i=0;i<fade;i++){
  const f=Math.PI*.5*i/fade
  out[edge+i]=out[edge+i]*Math.cos(f)+samples[skip+i]*Math.sin(f)
 }
 return out
}

function silence({source,volume}:Pick<Voice,'source'|'volume'>){
 const t=source.context.currentTime
 volume.gain.cancelScheduledValues(t)
 volume.gain.setTargetAtTime(0,t,.024)
 source.stop(t+.16)
}
const clamp=(v:number)=>Math.max(0,Math.min(1,v))
export function nearby(d:number,r:number){
 const x=clamp(1-d/r)
 return x*x*(3-2*x)
}
export function stereo(dx:number,dz:number,view:Point){
 return .79*(dx*view.z-dz*view.x)/Math.sqrt(20+dx*dx+dz*dz)
}
// 고정된 좌우 이동 대신 게임 속 차와 시선으로 방향을 정한다. 비슷한 크기의 두 차가 교차할 때는 음색을 유지한다.
type Engine='motor'|'road'
export function vehicleSound(cars:readonly Car[],p:Point,view:Point,previous?:Engine){
 let gain=0,side=0,pitch=1,rank=0,name:Engine='road'
 for(const c of cars){
  const dx=c.x-p.x,dz=c.z-p.z,d=Math.hypot(dx,dz)
  const g=nearby(d,19)*clamp((c.speed-.38)/6)
  const engine=c.model===0||c.model===1?'motor':'road' // 소형차와 승용차
  const priority=g*(engine===previous?1.12:1)
  if(priority<=rank)continue
  const closing=-(dx*c.dx+dz*c.dz)/(d||1)
  pitch=.841+clamp(c.speed/13)*.24+.073*closing
  side=stereo(dx,dz,view);gain=g;rank=priority;name=engine
 }
 return {name,gain,side,pitch}
}
type Grove=ReturnType<typeof lawnDetails>
export function treeSounds({x,z,cover,time}:Grove,sky:Sky){
 // pilotWind의 잎이 크게 흔들리는 바람과 같은 위상. 나무 없는 곳에선 들리지 않는다.
 const swell=Math.sin(.71*time-.061*x+.13*z)
 const leaves=cover*(.107+.036*swell)*(sky.snow||sky.season==='winter'?.22:sky.rain?.35:1-.42*sky.dark)
 const birds=sky.rain||sky.snow||sky.dark>.54?0:.044*cover*(1-sky.dark)*(sky.season==='winter'?.45:1)
 return {leaves,birds}
}
export function townAmbience(art:TownArt,grove:Grove,street?:{cars:Car[]},train?:Train){
 const buffers=new Map<Clip,AudioBuffer>(),pending=new Set<Clip>(),voices=new Map<Clip,Voice>()
 const feet=new Set<Pick<Voice,'source'|'volume'>>()
 const backoff=new Map<Clip,number>()
 let last=-1,retired=false
 function stop(){
  for(const voice of voices.values())silence(voice)
  for(const voice of feet)silence(voice)
  voices.clear();feet.clear()
  last=-1
 }
 function hide(){if(document.hidden)stop()}
 document.addEventListener('visibilitychange',hide)
 window.addEventListener('pagehide',stop)
 art.disposeCallbacks.push(()=>{
  retired=true;stop();buffers.clear()
  document.removeEventListener('visibilitychange',hide)
  window.removeEventListener('pagehide',stop)
 })
 async function load(ctx:BaseAudioContext,name:Clip){
  if(pending.has(name)||performance.now()<(backoff.get(name)??0))return
  pending.add(name)
  try{
   const response=await fetch(clips[name])
   if(!response.ok)throw Error(String(response.status))
   const raw=await ctx.decodeAudioData(await response.arrayBuffer())
   if(retired)return
   if(name==='sparrow'||name==='steps'){buffers.set(name,raw);return}
   const loop=joinedLoop(raw.getChannelData(0),raw.sampleRate)
   const buffer=ctx.createBuffer(1,loop.length,raw.sampleRate)
   buffer.getChannelData(0).set(loop)
   buffers.set(name,buffer)
  }catch{
   // 소리 파일 누락이나 디코더 오류가 학급 입장·이동에 영향을 주지 않는다.
   backoff.set(name,performance.now()+60000)
  }finally{pending.delete(name)}
 }
 // 0.36초씩 앞 세 구간은 얕은 빗물, 뒤 세 구간은 눈을 밟는 소리다.
 let variant=0
 function step(bus:GainNode|undefined,snow:boolean){
  const buffer=buffers.get('steps')
  if(!bus||!buffer||last<0||retired||document.hidden)return false
  const ctx=bus.context
  const source=ctx.createBufferSource(),volume=ctx.createGain(),note={source,volume}
  variant=(variant+1+Math.floor(Math.random()*2))%3
  source.buffer=buffer
  source.playbackRate.value=(snow?.84:.91)+Math.random()*.15
  volume.gain.value=snow?.075:.09
  source.connect(volume).connect(bus)
  source.onended=()=>{feet.delete(note);source.disconnect();volume.disconnect()}
  feet.add(note)
  source.start(ctx.currentTime,(variant+(snow?3:0))*.36,.34)
  return true
 }
 function play(bus:GainNode,name:Exclude<Clip,'steps'>,gain:number,side=0,speed=1){
  const ctx=bus.context
  let voice=voices.get(name)
  if(gain<.001){
   if(voice){silence(voice);voices.delete(name)}
   return
  }
  const buffer=buffers.get(name)
  if(!buffer){void load(ctx,name);return}
  const t=ctx.currentTime
  if(!voice){
   const source=ctx.createBufferSource(),volume=ctx.createGain(),pan=ctx.createStereoPanner()
   volume.gain.value=0
   pan.pan.value=side;source.playbackRate.value=speed
   source.loop=name!=='sparrow';source.buffer=buffer
   source.connect(volume).connect(pan).connect(bus)
   source.onended=()=>{
    if(voices.get(name)?.source===source)voices.delete(name)
    source.disconnect();volume.disconnect();pan.disconnect()
   }
   if(source.loop)source.start(t,Math.random()*buffer.duration)
   else if(Math.random()<.5)source.start(t,.32,1.16)
   else source.start(t,1.52,2.52)
   voices.set(name,voice={source,volume,pan})
  }
  voice.volume.gain.setTargetAtTime(gain,t,.132)
  voice.pan.pan.setTargetAtTime(side,t,.103)
  voice.source.playbackRate.setTargetAtTime(speed,t,.22)
 }
 let x0=Infinity,z0=Infinity,bank=0,nextCall=-1,birdPitch=1
 function update(bus:GainNode|undefined,p:Point,view:Point){
  if(!bus||document.hidden||retired||!art.sun){
   if(last!==-1)stop()
   return
  }
  const ctx=bus.context
  if(ctx.currentTime-last<.074)return
  last=ctx.currentTime
  const {x,z}=p
  if(Math.abs(x0-x)+Math.abs(z0-z)>.67){
   x0=x;z0=z
   const water=art.walk.solid.water
   bank=water.contains(x,z,1.7)?1:water.contains(x,z,4.2)?.76:water.contains(x,z,7.75)?.47:water.contains(x,z,12.6)?.19:0
  }
  const rain=art.sun.sky.rain
  if((rain||art.sun.sky.snow)&&!buffers.has('steps'))void load(ctx,'steps')
  const under=rain&&art.sun.roofs.contains(x,z)
  play(bus,'rain',rain?under?.043:.091:0)
  play(bus,'brook',bank*(rain?.052:.1))
  const {leaves,birds}=treeSounds(grove,art.sun.sky)
  const branch=stereo(grove.x-x,grove.z-z,view)
  play(bus,'leaves',leaves,.39*branch)
  // 새는 짧게 한 번씩만 운다. 나무에서 멀어지거나 날씨가 바뀌면 남은 소리도 거둔다.
  if(nextCall<0)nextCall=last+2.6
  if(voices.has('sparrow'))play(bus,'sparrow',birds,branch,birdPitch)
  else if(birds>.009&&last>=nextCall){
   birdPitch=.91+Math.random()*.19
   play(bus,'sparrow',birds,branch,birdPitch)
   if(voices.has('sparrow'))nextCall=last+18+Math.random()*31
  }
  if(street){
   const current=voices.has('motor')?'motor':voices.has('road')?'road':undefined
   const car=vehicleSound(street.cars,p,view,current)
   const level=car.gain*(rain?.103:.08)
   // 새 음색을 불러오는 동안은 기존 소리로 이어 가고, 두 차종을 함께 반복하지 않는다.
   let engine=car.name
   if(level>=.001&&!buffers.has(engine)){
    void load(ctx,engine)
    if(current)engine=current
    else if(backoff.has(engine))engine=engine==='motor'?'road':'motor'
   }
   if(current&&current!==engine)play(bus,current,0)
   play(bus,engine,level,car.side,car.pitch)
  }
  const rail=train?nearby(train.distance,34)*train.rate:0
  play(bus,'rail',rail*.177,train?stereo(train.x-x,train.z-z,view):0,.67+.34*(train?.rate??0))
 }
 return {update,stop,step}
}
