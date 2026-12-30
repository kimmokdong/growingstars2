// 학급 저장과 분리해 이 브라우저에만 음량을 기억한다. 0과 '끄기' 모두 즉시 음소거한다.
export const preferenceKey='gs2.audio.v1'
export type Channel='music'|'effects'
export type Levels={music:number;effects:number;musicMuted:boolean;effectsMuted:boolean}
const defaults:Levels={music:45,effects:70,musicMuted:false,effectsMuted:false}
const percent=(n:number)=>Math.max(0,Math.min(100,Math.round(n)))
export function levelsFrom(value:string|null):Levels{
 let v:Partial<Levels>={}
 try{v=JSON.parse(value||'{}')??{}}catch{}
 return {
  music:Number.isFinite(v.music)?percent(v.music!):defaults.music,
  effects:Number.isFinite(v.effects)?percent(v.effects!):defaults.effects,
  musicMuted:v.musicMuted===true,effectsMuted:v.effectsMuted===true
 }
}
export function audible(v:Levels,key:Channel){return !v[`${key}Muted`]&&v[key]>0}
export function adjust(v:Levels,key:Channel,level?:number){
 if(level===undefined){
  v[`${key}Muted`]=audible(v,key)
  if(!v[key])v[key]=defaults[key]
 }else if(Number.isFinite(level)){
  v[key]=percent(level)
  v[`${key}Muted`]=false
 }
}
export const songs={class:'01-class',walk:'02-walk',nature:'03-nature',play:'04-play'}
export type Song=keyof typeof songs
export type Scene={
 free:boolean;outside:boolean;activity?:string;playingTag:boolean;fighting:boolean
 rhythm:boolean;observing:boolean;panel:string
}
export function sceneMusic(s:Scene):Song|null{
 if(!s.free||s.rhythm)return null
 if(s.activity==='battle'||s.activity==='quest'||s.playingTag||s.fighting)return 'play'
 if(s.observing||s.activity==='life'||s.activity==='fish'||s.panel==='school-plot'||s.panel==='flora'||s.panel==='bug'||s.panel==='specimen')return 'nature'
 return s.outside?'walk':'class'
}

// 이름은 동작 단위로 관리한다. 자주 연속해서 나는 발소리와 릴은 번갈아 쓴다.
const clips={
 select:'01-select',page:'02-page',bag:'03-bag',stamp:'04-stamp',star:'05-star',notice:'06-notice',hello:'07-hello',
 door:'08-door',hardstep:'09-hardstep',dirt:'10-dirt',arrival:'11-arrival',camera:'12-camera',dig:'13-dig',pickup:'14-pickup',sort:'15-sort',
 seed:'16-seed',water:'17-water',leaf:'18-leaf',net:'19-net',cast:'20-cast',splash:'21-splash',bite:'22-bite',reel:'23-reel',
 swing:'24-swing',impact:'25-impact',hurt:'26-hurt',dodge:'27-dodge',magic:'28-magic',pencil:'29-pencil',block:'30-block',ice:'31-ice',rescue:'32-rescue'
}
export type Clip=keyof typeof clips
export type Cue=Clip|'waterLong'|'signal'|'beat'|'open'
export const variants:Partial<Record<Clip,number>>={dirt:4,hardstep:4,reel:3,water:2}
export const clipNames=Object.keys(clips) as Clip[]
export const clipFile=(name:Clip,i=0)=>'/sound/sfx/'+clips[name]+(i?'-'+(i+1):'')+'.mp3'
export const songFile=(name:Song)=>'/sound/bgm/'+songs[name]+'.mp3'
const trim:Partial<Record<Clip,number>>={
 hardstep:.15,dirt:.18,select:.33,page:.39,bag:.52,reel:.38,door:.44,
 swing:.57,impact:.74,magic:.65,notice:.69,hello:.46,water:.45,star:.58,arrival:.54
}
const cooldown:Partial<Record<Clip,number>>={
 hardstep:95,dirt:95,select:80,hello:480,notice:900,star:450,arrival:600,door:580,impact:58
}
type Track={name:Song;src:AudioBufferSourceNode;gain:GainNode;since:number}
type Output={ctx:AudioContext;effects:GainNode;music:GainNode}
type Request={name:Song;abort:AbortController}

export class Effects{
 readonly levels:Levels
 private output?:Output
 private hidden=false
 private current?:Track
 private fading?:Track
 private request?:Request
 private waiting:Song|null=null
 private switchAt=0
 private readonly offsets=new Map<Song,number>()
 private readonly buffers=new Map<string,Promise<AudioBuffer|undefined>>()
 private readonly retry=new Map<string,number>()
 private readonly voices=new Set<AudioScheduledSourceNode>()
 private readonly last=new Map<Clip,number>()
 private readonly next=new Map<Clip,number>()
 private duckUntil=0
 private quiet=false
 private generation=0
 private warmed=false
 constructor(){
  let saved=null
  try{saved=localStorage.getItem(preferenceKey)}catch{}
  this.levels=levelsFrom(saved)
  const wake=()=>this.unlock()
  window.addEventListener('pointerdown',wake,true)
  window.addEventListener('keydown',wake,true)
  window.addEventListener('click',wake,true)
  const hide=()=>{this.hidden=true;this.silence();this.volume()}
  const show=()=>{this.hidden=false;this.volume()}
  document.addEventListener('visibilitychange',()=>document.hidden?hide():show())
  window.addEventListener('pagehide',hide)
  window.addEventListener('pageshow',show)
 }
 get bus(){
  const bus=this.output
  return bus&&bus.ctx.state==='running'&&!this.hidden&&!document.hidden&&audible(this.levels,'effects')?bus.effects:undefined
 }
 private unlock(){
  if(!window.AudioContext||this.hidden||document.hidden)return
  if(!audible(this.levels,'music')&&!audible(this.levels,'effects'))return
  try{
   if(!this.output){
    const ctx=new AudioContext()
    const effects=ctx.createGain(),music=ctx.createGain()
    effects.connect(ctx.destination);music.connect(ctx.destination)
    this.output={ctx,effects,music}
    this.volume()
   }
   const ctx=this.output.ctx
   if(ctx.state!=='running')void ctx.resume().catch(()=>{})
   if(!this.warmed&&audible(this.levels,'effects')){
    this.warmed=true
    for(const key of ['select','page','bag','door','hello','notice','hardstep'] as const)void this.buffer(ctx,clipFile(key))
   }
  }catch{/* 오디오 장치를 사용할 수 없어도 수업은 계속한다. */}
 }
 change(key:Channel,level?:number){
  adjust(this.levels,key,level)
  try{localStorage.setItem(preferenceKey,JSON.stringify(this.levels))}catch{}
  this.unlock()
  if(!audible(this.levels,key)){
   if(key==='music')this.stopMusic()
   else this.stopEffects()
  }
  this.volume()
 }
 private volume(){
  const out=this.output
  if(!out)return
  const t=out.ctx.currentTime,v=this.levels
  const factor=this.quiet?.45:this.duckUntil>t?.36:1
  for(const key of ['music','effects'] as const){
   const enabled=!this.hidden&&audible(v,key)
   const gain=out[key].gain
   if(!enabled){
    // 직전 슬라이더의 변화까지 지운다. 재생 중인 소리가 없어도 즉시 0으로 맞춘다.
    gain.cancelScheduledValues(0)
    gain.value=0
   }else{
    gain.cancelScheduledValues(t)
    gain.setTargetAtTime(v[key]/100*(key==='music'?.50*factor:1),t,.023)
   }
  }
 }
 private stopEffects(){
  this.generation++
  for(const node of this.voices)node.stop()
  this.voices.clear();this.last.clear()
 }
 private stopMusic(){
  this.request?.abort.abort();this.request=undefined
  this.waiting=null
  if(this.current)this.retire(this.current,0)
  this.fading?.src.stop()
  this.current=this.fading=undefined
 }
 private silence(){this.stopMusic();this.stopEffects()}
 private retire(track:Track,seconds:number){
  const {src,gain,name,since}=track
  const t=src.context.currentTime
  this.offsets.set(name,(t-since+seconds)%src.buffer!.duration)
  gain.gain.cancelScheduledValues(t)
  gain.gain.setValueAtTime(gain.gain.value,t)
  if(seconds)gain.gain.linearRampToValueAtTime(0,t+seconds)
  else gain.gain.value=0
  src.stop(t+seconds)
 }
 // 현재 필요한 한 곡만 디코딩한다. 전환 중에는 직전 곡만 잠시 더 남긴다.
 private async startMusic(out:Output,pending:Request){
  const {ctx,music}=out,{name,abort}=pending,path=songFile(name)
  try{
   const response=await fetch(path,{signal:abort.signal})
   if(!response.ok)throw Error(String(response.status))
   const buffer=await ctx.decodeAudioData(await response.arrayBuffer())
   if(this.request!==pending||this.hidden||document.hidden||!audible(this.levels,'music'))return
   const src=ctx.createBufferSource(),gain=ctx.createGain(),t=ctx.currentTime
   src.buffer=buffer;src.loop=true
   const offset=(this.offsets.get(name)??0)%buffer.duration
   src.connect(gain).connect(music)
   const track:Track={name,src,gain,since:t-offset}
   src.onended=()=>{
    src.disconnect();gain.disconnect()
    if(this.fading===track)this.fading=undefined
    if(this.current===track)this.current=undefined
   }
   const fade=this.current?1.65:.48
   gain.gain.setValueAtTime(0,t);gain.gain.linearRampToValueAtTime(1,t+fade)
   src.start(t,offset)
   this.fading?.src.stop()
   this.fading=this.current
   if(this.fading)this.retire(this.fading,fade)
   this.current=track
  }catch{
   if(!abort.signal.aborted){
    this.retry.set(path,performance.now()+30000)
    if(this.request===pending)this.stopMusic()
   }
  }finally{if(this.request===pending)this.request=undefined}
 }
 score(name:Song|null,quiet=false){
  const out=this.output
  if(!out)return
  if(this.quiet!==quiet||this.duckUntil&&this.duckUntil<=out.ctx.currentTime){
   this.quiet=quiet
   if(this.duckUntil<=out.ctx.currentTime)this.duckUntil=0
   this.volume()
  }
  if(!name||!audible(this.levels,'music')||document.hidden||this.hidden){
   if(this.current||this.fading||this.request||this.waiting)this.stopMusic()
   return
  }
  if(out.ctx.state!=='running')return
  const now=performance.now()
  if(this.waiting!==name){
   this.request?.abort.abort();this.request=undefined
   this.waiting=name;this.switchAt=now+(this.current?550:0)
  }
  if(this.current?.name===name||this.request||now<this.switchAt||now<(this.retry.get(songFile(name))??0))return
  this.request={name,abort:new AbortController()}
  void this.startMusic(out,this.request)
 }
 private buffer(ctx:BaseAudioContext,path:string){
  if(performance.now()<(this.retry.get(path)??0))return
  let pending=this.buffers.get(path)
  if(!pending){
   pending=fetch(path).then(async response=>{
    if(!response.ok)throw Error(String(response.status))
    return ctx.decodeAudioData(await response.arrayBuffer())
   }).catch(()=>{
    this.retry.set(path,performance.now()+30000);this.buffers.delete(path)
    return undefined
   })
   this.buffers.set(path,pending)
  }
  return pending
 }
 private watch(node:AudioScheduledSourceNode,gain:GainNode){
  this.voices.add(node)
  node.onended=()=>{this.voices.delete(node);node.disconnect();gain.disconnect()}
 }
 // 탐지기의 거리에 따른 음높이와 박자 코스의 즉시 신호는 합성으로 유지한다.
 private tone(bus:GainNode,name:'signal'|'open'|'beat',level?:number){
  const ctx=bus.context,t=ctx.currentTime
  const a=name==='signal'?level===undefined?605:370+level*900:name==='beat'?705:245
  const b=name==='signal'?a*.83:name==='beat'?830:630
  const length=name==='signal'?(level===undefined?.18:.105):name==='beat'?.083:.155
  const osc=ctx.createOscillator(),gain=ctx.createGain()
  osc.type=name==='open'?'triangle':'sine'
  osc.frequency.setValueAtTime(a,t);osc.frequency.exponentialRampToValueAtTime(b,t+length)
  gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime(level===undefined?.09:.05,t+.007)
  gain.gain.exponentialRampToValueAtTime(.0001,t+length)
  osc.connect(gain).connect(bus);this.watch(osc,gain);osc.start(t);osc.stop(t+length+.01)
 }
 play(cue:Cue,level?:number){
  const bus=this.bus
  if(!bus)return
  if(cue==='signal'||cue==='beat'||cue==='open')return this.tone(bus,cue,level)
  const name=cue==='waterLong'?'water':cue
  const at=performance.now(),generation=this.generation
  if(at-(this.last.get(name)??-Infinity)<(cooldown[name]??45))return
  this.last.set(name,at)
  const i=cue==='waterLong'?1:this.next.get(name)??0
  if(variants[name]&&name!=='water')this.next.set(name,(i+1)%variants[name]!)
  const ctx=bus.context
  const request=this.buffer(ctx,clipFile(name,i))
  if(!request)return
  void request.then(buffer=>{
   if(generation!==this.generation||this.bus!==bus||this.last.get(name)!==at)return
   if(performance.now()-at>(name==='notice'||name==='star'?900:350))return
   if(!buffer){this.tone(bus,name==='notice'||name==='bite'?'signal':'beat');return}
   if(name==='notice'||name==='bite'){this.duckUntil=ctx.currentTime+buffer.duration+.17;this.volume()}
   const src=ctx.createBufferSource(),gain=ctx.createGain()
   src.buffer=buffer;gain.gain.value=trim[name]??.56
   src.connect(gain).connect(bus);this.watch(src,gain);src.start()
  })
 }
}
