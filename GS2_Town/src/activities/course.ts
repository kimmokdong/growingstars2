import * as T from 'three'
import type {Game,Drive,Trial} from '../game'
import type {Intent} from '../controls'
import type {Avatar} from '../avatar'
import type {Point} from '../town'
import {distance} from './life'
import {clamp,tau} from './art'
import {bridge,ink,beats,beatRadius} from './course-art'
import {bridgeGap,localCourse as loc,onGrass as world,type CourseField} from './course-field'
import {byId} from '../data'
const k=Math.SQRT1_2
const forward=Math.PI*1.25
const dirs=['↑','→','↓','←']
const steps=[0,1,0,3,0]
const beatsNeeded=[2,3,3]
const stepNames=['접이식 자','지우개','별빛 신호']
const keyDir=(v:Drive)=>v.speed>.3?(Math.round(Math.atan2((v.x-v.z)*k,-(v.x+v.z)*k)*2/Math.PI)+4)%4:-1
type Phase='approach'|'direction'|'opening'|'crossing'|'findInk'|'scrub'|'waitBeat'|'lighting'|'retry'|'returning'|'won'
export class Course implements Trial{
 private readonly field:ReturnType<CourseField['begin']>
 private ui:HTMLElement
 private fill:HTMLElement
 private pulse:HTMLElement
 private stepLabel:HTMLElement
 private instruction:HTMLElement
 private hand=new T.Vector3()
 private index=0
 private wipes=0
 private phase:Phase='approach'
 private age=0
 private elapsed=0
 private retries=0
 private aim=-1
 private pressed=-1
 cooldown=0
 private done=false
 private cue=false
 private rhythm=0
 private lastBeat=-1
 private cycle=0
 private marker=.5
 private held=0
 private offPath=0
 private miss?:{x:number,z:number,gap:number}
 private prevPhase:Phase='approach'
 private code=''
 private mode=0
 get rhythmStage(){return this.mode===2}
 span=8.35
 lock=false
 speed=1.65
 hint=''
 action=''
 get target(){
   if(!this.mode)return bridge[this.index+(this.phase==='crossing'?1:0)]
   return this.mode===1?ink[this.index]:beats[this.index]
 }
 get data(){return {
   phase:this.phase,index:this.index,stage:this.mode,
   target:world(this.target),local:loc(this.g.hero),age:this.age,
   direction:this.aim,answer:steps[this.index],wipes:this.wipes,pressed:this.pressed,
   onBeat:this.onBeat,at:this.marker,retries:this.retries,miss:this.miss,cooldown:this.cooldown,seconds:this.elapsed,rhythm:this.rhythm,needed:beatsNeeded[this.index],span:this.span
 }}
 get onBeat(){return this.phase==='waitBeat'&&this.lastBeat!==this.cycle&&Math.abs(this.marker-.5)<beatRadius}
 constructor(readonly g:Game){
  const {stage}=g
  this.field=g.courseField.begin()
  this.span=Math.max(8.35,Math.min(13.7,14.4/stage.aspect))
  if(distance(loc(g.hero),bridge[0])<=.58)this.transition('direction')
  this.ui=document.createElement('section');this.ui.className='trial-widget school-course'
  this.ui.innerHTML=`<div class="course-stages">${stepNames.map((s,i)=>`<span>${i+1} ${s}</span>`).join('')}</div>
   <div class="course-tip"></div><div class="course-gauge" hidden><div></div><i></i></div>`
  byId('s-hud').appendChild(this.ui)
  this.fill=this.ui.querySelector('.course-gauge')!
  this.pulse=this.fill.querySelector('i')!
  this.instruction=this.ui.querySelector('.course-tip')!
  this.stepLabel=this.ui.querySelector('.course-stages')!
  this.updateHUD()
 }
 private transition(p:Phase){
  this.phase=p;this.age=0;this.aim=-1;this.held=this.offPath=0
  this.lock=['direction','opening','scrub','lighting','won','retry'].includes(p)
 }
 private showSuccess(p:Point){
  this.g.stage.sparks.burst(world(p),.35,'gold',17,.72)
  this.g.fx.play('star')
 }
 private fail(reason:string){
  this.retries++
  this.g.fx.play('signal');this.g.stage.bounce(.044)
  this.g.float(reason,this.g.hero,'#ffe9cf')
  this.g.hero.play('hurt',.31)
  this.prevPhase=this.phase;this.transition('retry')
 }
 private resetCheckpoint(){
  // 실패 위치를 유지한다. 발판을 벗어났을 때만 출발점까지 직접 걸어 돌아간다.
  this.transition(this.prevPhase==='crossing'?'returning':this.prevPhase)
 }
 private startInk(){
  this.mode=1;this.index=0
  this.transition('findInk')
  this.g.float('첫 신호!',this.g.hero,'#aaffdf')
 }
 private startBeats(){
  this.mode=2;this.index=0
  this.transition('waitBeat');this.g.float('두 번째 신호!',this.g.hero,'#c3f4ff')
 }
 key(intent:Intent,input:Drive){
  if(intent!=='interact'||this.done||this.cooldown>0)return
  const h=this.g.hero
  const d=distance(loc(h),this.target)
  if(this.phase==='approach'){
    if(d>.58){this.g.say('반짝이는 발판 위로 걸어가요.');return}
    h.yaw=forward;this.transition('direction')
    this.g.fx.play('open')
  }else if(this.phase==='returning'){
    if(d>.58){this.g.say('방금 출발한 발판을 다시 밟아요.');return}
    this.transition('crossing')
    h.pointAt(world(this.target))
    this.g.fx.play('open')
  }else if(this.phase==='direction'){
    const next=keyDir(input)
    if(next!==-1)this.aim=next
    if(this.aim<0){this.g.say('먼저 화살표나 스틱으로 자의 방향을 정해요.');return}
    if(this.aim!==steps[this.index])return this.fail('방향을 다시 골라요')
    this.transition('opening')
    h.pointAt(world(bridge[this.index+1]));h.play('tool',1.035)
    this.g.fx.play('open')
  }else if(this.phase==='crossing'){
    if(d>.565){this.g.say('자 위로 걸어서 다음 별에 도착해요.');return}
    h.yaw=forward
    this.showSuccess(this.target)
    this.index++
    if(this.index===steps.length)this.startInk()
    else this.transition('direction')
  }else if(this.phase==='findInk'){
    if(d>.401){this.g.say('노란 표시 앞에 서서 지우개를 들어요.');return}
    h.yaw=Math.PI*.75
    h.play('tool',.64)
    this.field.rubber.visible=true;this.pressed=keyDir(input)
    this.transition('scrub')
    this.g.fx.play('open')
  }else if(this.phase==='scrub'){
    this.g.say('왼쪽과 오른쪽으로 번갈아 문질러요.')
  }else if(this.phase==='waitBeat'){
    if(d>.54){this.g.say('다음 신호 발판 위로 걸어가요.');return}
    if(this.lastBeat===this.cycle)return
    if(!this.onBeat)return this.fail('다음 박자에 도전!')
    this.lastBeat=this.cycle
    h.yaw=Math.PI*.25
    h.play('tool',.64)
    this.showSuccess(this.target)
    this.rhythm++
    if(this.rhythm>=beatsNeeded[this.index])this.transition('lighting')
    else this.g.float('좋아요! '+this.rhythm+' / '+beatsNeeded[this.index],h,'#aaffdd')
  }
  this.updateHUD()
 }
 private scrub(dir:number){
   if(dir<0){this.pressed=-1;return}
   if(this.pressed===dir)return
   this.pressed=dir
   const correct=this.wipes%2?1:3
   if(dir!==correct||this.cooldown>0)return
   this.wipes++
   this.cooldown=.235
   this.g.hero.play('tool',.39)
   this.g.fx.play('pencil')
   const debris=world({x:1.27,z:this.target.z})
   this.g.stage.sparks.burst(debris,.22,'blue',9,.5)
 }
 private advanceStroke(){
   const o=this.field.stains[this.index].o
   const progress=clamp(1-this.cooldown/.235)
   const amount=this.wipes===0?0:this.wipes-1+progress*progress*(3-2*progress)
   o.scale.set(1-amount*.164,1-amount*.143,1-amount*.12)
   if(this.wipes<5||this.cooldown>0)return
   this.showSuccess(this.target);o.visible=false
   this.field.rubber.visible=false;this.field.stains[this.index].spot.visible=false
   this.index++;this.wipes=0;this.pressed=-1
   if(this.index===3)this.startBeats()
   else this.transition('findInk')
 }
 private checkBridge(dt:number){
  const h=this.g.hero,p=loc(h),a=bridge[this.index],b=bridge[this.index+1]
  const gap=bridgeGap(p,a,b)
  // 끝을 살짝 넘어간 뒤 되돌아오는 실수를 허용한다. 자에서 완전히 벗어나면 다시 걷는다.
  this.offPath=gap>.615?this.offPath+dt:0
  if(this.offPath>.15||gap>.836){
   this.miss={...p,gap}
   this.fail('자에서 내려왔어요')
  }
 }
 tick(dt:number,drive:Drive){
  if(this.done)return
  this.age+=dt;this.elapsed+=dt
  this.speed=drive.slow?1.06:1.65
  this.cooldown=Math.max(0,this.cooldown-dt)
  const h=this.g.hero,dir=keyDir(drive),here=loc(h)
  const {pointer,padLight,rulers,pads,stains,signals,rubber}=this.field
  const far=distance(here,this.target)
  const a=this.g.stage.aspect
  const zoom=Math.max(7.61,Math.min(11.84,5.74/a))
  const start=Math.max(8.35,Math.min(13.7,14.4/a))
  const finishing=this.phase==='lighting'&&this.index===beats.length-1
  const framing=finishing?start:zoom+(start-zoom)*clamp((far-2.9)/2.1)
  this.span+=(framing-this.span)*(1-Math.exp(-dt*4))
  if(this.phase==='retry'){
    if(this.age>=.68)this.resetCheckpoint()
  }else if(this.phase==='direction'){
    // 방향을 짧게 고른다. 길게 누르면 고정이 풀려 어느 방향으로든 걸어 나갈 수 있다.
    if(dir!==-1&&dir!==this.aim){this.g.fx.play('select');this.aim=dir;this.held=0}
    this.held=dir<0?0:this.held+dt
    this.lock=this.held<.365
    if(this.aim>=0)h.yaw=forward+this.aim*(-Math.PI/2)
    if(far>.603)this.transition('approach')
  }else if(this.phase==='opening'){
    const p=clamp((this.age-.076)/1.11)
    rulers[this.index].setOpen(p*p*(3-2*p))
    if(p===1){
     this.g.fx.play('block');this.transition('crossing')
    }
  }else if(this.phase==='crossing')this.checkBridge(dt)
  else if(this.phase==='scrub'){
    this.held=dir===this.pressed&&dir>=0?this.held+dt:0
    this.lock=dir!==0&&dir!==2&&this.held<.389
    if(far>.46&&this.wipes<5){
     rubber.visible=false;this.transition('findInk')
    }else{
     if(this.wipes<5)this.scrub(dir)
     this.advanceStroke()
    }
  }else if(this.phase==='lighting'&&this.age>.83){
   if(this.index===2){
    this.transition('won');this.done=true
    this.g.float('세 신호 완성!',this.g.hero)
    void this.g.finish({item:'quest'});return
   }
   this.index++;this.rhythm=0;this.lastBeat=-1;this.transition('waitBeat')
  }
  const cur=this.target
  const t=this.elapsed,aiming=this.phase==='direction'
  const point=aiming?bridge[this.index+1]:cur
  pointer.position.set(point.x,.485+.073*Math.sin(t*3.1),point.z)
  pointer.rotation.set(-.416,.398*Math.sin(t*2.13),0)
  pointer.visible=distance(point,here)>.57&&this.phase!=='opening'
  padLight.position.set(cur.x,.124,cur.z)
  padLight.scale.setScalar((this.mode===1?.482:1.0)+.044*Math.sin(t*5))
  padLight.visible=this.phase!=='lighting'
  pads.forEach((p,i)=>{
    const lit=this.mode>0||i<=this.index
    p.paint(lit?0x20634b:0x425b58,lit?0x73c996:i===this.index+1?0xffba40:0x91b7a6)
  })
  stains.forEach((p,i)=>{
    p.spot.visible=this.mode===1&&i>=this.index
    p.spot.material.color.set(i===this.index?0xffd84d:0xfffae6)
  })
  signals.forEach((b,i)=>{
    const active=this.mode===2&&i===this.index
    const cleared=this.mode===2&&(i<this.index||active&&this.phase==='lighting')
    b.pad.paint(cleared?0x207453:active?0x234b75:0x536a68,cleared?0x79e896:active?0xffb732:0x8eafa5)
    b.needle.visible=b.arc.visible=!cleared
    b.needle.scale.setScalar(active?1:.755)
    if(active&&!cleared){
     const time=this.elapsed/(3.69-i*.18)+.136
     this.cycle=Math.floor(time)
     this.marker=(time%1)
     const angle=this.marker*tau-Math.PI
     // 정답 구간은 학생의 몸에 가려지지 않는 화면 앞쪽에 둔다.
     b.needle.position.set(.638*Math.sin(angle),.111,.638*Math.cos(angle))
     b.needle.material.color.set(this.onBeat?0xfffbbe:0xff6b48)
     b.arc.material.color.set(this.onBeat?0x1db966:0xffbf40)
     if(!this.cue&&this.onBeat&&this.phase==='waitBeat'&&distance(cur,loc(h))<.55)this.g.fx.play('beat')
     this.cue=this.onBeat
    }else if(!cleared){
     const angle=t*(1.12+i*.136)+i*2.06
     b.needle.position.set(.638*Math.sin(angle),.111,.638*Math.cos(angle))
     b.needle.material.color.set(0xfff9dd)
    }
  })
  this.updateHUD()
 }
 private updateHUD(){
   const p=loc(this.g.hero),d=distance(p,this.target)
   let clue='',btn=''
   if(this.phase==='approach'){clue=this.index?'빛나는 발판으로 돌아가요':'첫 번째 별 위로 걸어가요';btn='접이식 자 꺼내기'}
   if(this.phase==='returning'){clue='빛나는 발판으로 돌아와 다시 건너요';btn='다시 건너기'}
   if(this.phase==='direction'){clue='다음 별 쪽으로 방향 선택　'+(this.aim===-1?'↑ → ↓ ←':dirs[this.aim]);btn='자 펼치기'}
   if(this.phase==='opening'){clue='접이식 자가 펼쳐져요'}
   if(this.phase==='crossing'){clue='자 위로 걸어서 다음 별로 이동해요';btn=this.index===steps.length-1?'첫 신호 켜기':'발판 연결'}
   if(this.phase==='findInk'){clue='빛나는 얼룩 앞에 서요';btn='지우개 들기'}
   if(this.phase==='scrub'){clue=this.wipes===5?'깨끗해졌어요!':'스틱이나 방향키로 문질러요　'+(this.wipes%2?'오른쪽 →':'← 왼쪽')+'　'+this.wipes+'/5'}
   if(this.phase==='waitBeat'){clue=d>.54?'세 개의 신호 발판을 차례로 밟아요':this.onBeat?'지금 눌러요!':this.lastBeat===this.cycle?'다음 박자를 기다려요':'별이 노란 칸 안에 들어오면 눌러요';btn='신호 켜기'}
   if(this.phase==='lighting'){clue='신호를 켰어요!'}
   if(this.phase==='retry'){clue=this.prevPhase==='crossing'?'자에서 내려왔어요':this.prevPhase==='direction'?'다음 별의 방향을 다시 골라요':'다음 박자에 다시 도전해요'}
   this.action=btn
   this.hint=clue
   const status=this.mode===0?'접이식 자':this.mode===1?'잉크 지우기':'별빛 신호'
   const text=status+'　'+(this.index+1)+' / '+(this.mode?3:steps.length)+(this.mode===2?'　'+'★'.repeat(this.rhythm)+'☆'.repeat(beatsNeeded[this.index]-this.rhythm):'')
   if(text!==this.code){
     this.code=text
     for(let i=0;i<3;i++)this.stepLabel.children[i].className=i<this.mode?'pass':i===this.mode?'now':''
     this.instruction.textContent=text
   }
   this.fill.hidden=this.phase!=='waitBeat'||d>.54
   if(!this.fill.hidden){
     this.pulse.style.left=(this.marker*100).toFixed(2)+'%'
     this.fill.classList.toggle('ready',this.onBeat)
   }
 }
 after=(avatar:Avatar)=>{
   const {rubber}=this.field
   if(!rubber.visible)return
   const grip=avatar.tip.parent??avatar.tip
   grip.getWorldPosition(this.hand)
   this.g.courseField.root.worldToLocal(this.hand)
   const sweep=Math.cos(Math.PI*clamp(this.cooldown/.235))
   const x=1.255+.212*(this.wipes%2?-sweep:sweep)
   rubber.position.set(x,.178-.009*this.wipes,this.target.z+.017*Math.sin(this.age*12))
   rubber.contact(this.hand)
 }
 dispose(){
   this.ui.remove()
   this.g.courseField.end(this.done)
   this.g.hero.y=0
 }
}
