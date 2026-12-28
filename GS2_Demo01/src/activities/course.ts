import * as T from 'three'
import type {Game,Drive,Trial} from '../game'
import type {Intent} from '../controls'
import type {Avatar} from '../avatar'
import type {Point} from '../town'
import {place} from '../navigation'
import {distance} from './life'
import {clamp,disposeAll,ring,tau} from './art'
import {boardCourse,rulerSegment,circularPad,eraser,stain,cursor,signal,bridge,ink,beats} from './course-art'
import {byId} from '../data'
const yard=place('quest')
const k=Math.SQRT1_2
const loc=(p:Point)=>({x:((p.x-yard.x)-(p.z-yard.z))*k,z:((p.x-yard.x)+(p.z-yard.z))*k})
const world=(p:Point)=>({x:yard.x+(p.x+p.z)*k,z:yard.z+(p.z-p.x)*k})
const forward=Math.PI*1.25
const dirs=['↑','→','↓','←']
const steps=[0,1,0,3,0]
const beatsNeeded=[2,3,3]
const stepNames=['접이식 자','지우개','별빛 신호']
const keyDir=(v:Drive)=>v.speed>.3?(Math.round(Math.atan2((v.x-v.z)*k,-(v.x+v.z)*k)*2/Math.PI)+4)%4:-1
type Phase='approach'|'direction'|'opening'|'crossing'|'findInk'|'scrub'|'waitBeat'|'lighting'|'retry'|'won'
export class Course implements Trial{
 root=new T.Group()
 private pads:ReturnType<typeof circularPad>[]
 private rulers:T.Group[]
 private stains:ReturnType<typeof stain>[]
 private signals:ReturnType<typeof signal>[]
 private rubber:T.Group
 private pointer:T.Group
 private padLight:T.Mesh<T.RingGeometry,T.MeshBasicMaterial>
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
 private graceTime=0
 private prevPhase:Phase='approach'
 private lastNode:Point=bridge[0]
 private effectPos:Point=bridge[0]
 private previousStage=''
 private code=''
 private pivot=0
 private mode=0
 private notch=0
 span=9.87
 lock=false
 speed=1.32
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
   onBeat:this.onBeat,at:this.marker,retries:this.retries,seconds:this.elapsed,rhythm:this.rhythm,needed:beatsNeeded[this.index]
 }}
 get onBeat(){return this.lastBeat!==this.cycle&&Math.abs(this.marker-.5)<.118}
 constructor(readonly g:Game){
  const {stage}=g
  stage.frameAnchor=yard
  stage.scene.add(this.root)
  this.root.position.set(yard.x,.145,yard.z);this.root.rotation.y=Math.PI*.25
  this.root.name='학용품 모험'
  boardCourse(this.root)
  this.pads=bridge.map((p,i)=>circularPad(this.root,p,i?'#53c1b1':'#edb144',i===1||i===2))
  this.rulers=bridge.slice(0,-1).map((p,i)=>rulerSegment(this.root,p,bridge[i+1]))
  this.stains=ink.map((_,i)=>stain(this.root,i))
  this.signals=beats.map(p=>signal(this.root,p))
  this.rubber=eraser(this.root)
  this.pointer=cursor(this.root);this.padLight=ring(this.root,.516,.043,'#fff597',0,.247,0,.94)
  const me=g.hero
  me.place(world({x:-2.66,z:3.27}),forward);me.y=.09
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
  this.phase=p;this.age=0;this.aim=-1
  this.lock=['direction','opening','scrub','lighting','won','retry'].includes(p)
 }
 private showSuccess(p:Point){
  this.g.stage.sparks.burst(world(p),.35,'gold',17,.72)
  this.g.fx.play('catch')
 }
 private fail(reason:string){
  this.retries++
  this.g.fx.play('signal');this.g.stage.bounce(.044)
  this.g.float(reason,this.g.hero,'#ffe9cf')
  this.g.hero.play('hurt',.31)
  this.prevPhase=this.phase;this.transition('retry')
 }
 private resetCheckpoint(){
  if(this.prevPhase==='waitBeat'){
   this.g.hero.place(world(this.lastNode),Math.PI*.25)
   this.transition('waitBeat')
  }else{
    this.g.hero.place(world(bridge[this.index]),forward)
    this.transition(this.prevPhase==='direction'?'direction':'crossing')
  }
  this.g.hero.y=.167
 }
 private startInk(){
  this.mode=1;this.index=0
  this.lastNode=bridge.at(-1)!;this.transition('findInk')
  this.g.float('첫 신호!',this.g.hero,'#aaffdf')
 }
 private startBeats(){
  this.mode=2;this.index=0
  this.lastNode={x:2.77,z:-2.9}
  this.transition('waitBeat');this.g.float('두 번째 신호!',this.g.hero,'#c3f4ff')
 }
 ground=(x:number,z:number)=>{
   const a=loc({x,z})
   if(Math.abs(a.x)>3.56||Math.abs(a.z)>3.5)return false
   if(this.mode===0){
    if(this.phase==='approach')return a.z>=1.62&&a.x<=-1.3
    if(this.phase==='crossing')return a.x<1.06
   }
   if(this.mode===1)return a.z< -1.7&&a.x<.868
   if(this.mode===2)return a.z< -1.65||a.x>2.03&&a.x<3.51
   return true
 }
 key(intent:Intent,input:Drive){
  if(intent!=='interact'||this.done||this.cooldown>0)return
  const h=this.g.hero
  const d=distance(loc(h),this.target)
  if(this.phase==='approach'){
    if(d>.575){this.g.say('별이 그려진 첫 발판 위로 이동해요.');return}
    h.place(world(this.target),forward);h.y=.175
    this.aim=-1;this.transition('direction')
    this.g.fx.play('open')
  }else if(this.phase==='direction'){
    const next=keyDir(input)
    if(next!==-1)this.aim=next
    if(this.aim<0){this.g.say('먼저 화살표나 스틱으로 자의 방향을 정해요.');return}
    if(this.aim!==steps[this.index])return this.fail('방향을 다시 골라요')
    this.transition('opening')
    h.pointAt(world(bridge[this.index+1]));h.play('tool',1.035)
    this.rulers[this.index].visible=true
    this.g.fx.play('open')
  }else if(this.phase==='crossing'){
    if(d>.5){this.g.say('자 위로 걸어서 다음 별에 도착해요.');return}
    this.g.hero.place(world(this.target),forward);h.y=.18
    this.showSuccess(this.target)
    this.index++
    if(this.index===steps.length)this.startInk()
    else this.transition('direction')
  }else if(this.phase==='findInk'){
    if(d>.37){this.g.say('노란 표시 앞에 서서 지우개를 들어요.');return}
    h.place(world(this.target),Math.PI*.75)
    h.y=.094;h.play('tool',.64)
    this.rubber.visible=true;this.wipes=0;this.pressed=keyDir(input)
    this.transition('scrub')
    this.g.fx.play('open')
  }else if(this.phase==='scrub'){
    this.g.say('왼쪽과 오른쪽으로 번갈아 문질러요.')
  }else if(this.phase==='waitBeat'){
    if(d>.54){this.g.say('다음 신호 발판 위로 걸어가요.');return}
    if(this.lastBeat===this.cycle)return
    if(!this.onBeat)return this.fail('다음 박자에 도전!')
    this.lastBeat=this.cycle
    this.g.hero.place(world(this.target),Math.PI*.25)
    h.play('tool',.64);h.y=.18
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
   this.g.fx.play('swing')
   const debris=world({x:1.27,z:this.target.z})
   this.g.stage.sparks.burst(debris,.7,'blue',9,.5)
   const o=this.stains[this.index].o
   o.scale.y=1-this.wipes*.187;o.scale.z=1-this.wipes*.124
   if(this.wipes===5){
    this.showSuccess(this.target);o.visible=false
    this.rubber.visible=false;this.stains[this.index].spot.visible=false
    this.index++;this.wipes=0
    if(this.index===3)this.startBeats()
    else this.transition('findInk')
   }
 }
 private checkBridge(){
  const h=this.g.hero,p=loc(h),a=bridge[this.index],b=bridge[this.index+1]
  const delta=Math.hypot(p.x-clamp(p.x,Math.min(a.x,b.x),Math.max(a.x,b.x)),p.z-clamp(p.z,Math.min(a.z,b.z),Math.max(a.z,b.z)))
  if(delta>.49)this.fail('발판으로 돌아가요')
  if(this.age>.38&&distance(p,b)<.22)this.action='다음 발판'
 }
 tick(dt:number,drive:Drive){
  if(this.done)return
  this.age+=dt;this.elapsed+=dt
  this.cooldown=Math.max(0,this.cooldown-dt)
  const h=this.g.hero,dir=keyDir(drive)
  if(this.phase==='retry'){
    if(this.age>=.73)this.resetCheckpoint()
  }else if(this.phase==='direction'){
    if(dir!==-1&&dir!==this.aim){this.g.fx.play('tap');this.aim=dir}
    if(this.aim>=0)h.yaw=forward+this.aim*(-Math.PI/2)
  }else if(this.phase==='opening'){
    const p=clamp((this.age-.11)/1.32)
    this.rulers[this.index].scale.z=Math.max(.002,p*p*(3-2*p))
    if(p===1){
     this.g.fx.play('signal');this.transition('crossing')
    }
  }else if(this.phase==='crossing')this.checkBridge()
  else if(this.phase==='scrub')this.scrub(dir)
  else if(this.phase==='lighting'&&this.age>.83){
   this.lastNode=this.target
   if(this.index===2){
    this.transition('won');this.done=true
    this.g.float('세 신호 완성!',this.g.hero)
    void this.g.finish({item:'quest'});return
   }
   this.index++;this.rhythm=0;this.lastBeat=-1;this.transition('waitBeat')
  }
  h.y=.145+((!this.mode&&this.phase!=='approach'||this.mode===2&&beats.some(b=>distance(b,loc(h))<.46))?.189:.089)
  const cur=this.target
  this.pointer.position.set(cur.x,.66+.09*Math.sin(this.elapsed*3.1),cur.z)
  this.pointer.rotation.y=this.elapsed*2
  this.pointer.visible=distance(cur,loc(h))>.49
  this.padLight.position.set(cur.x,.253,cur.z)
  this.padLight.scale.setScalar((this.mode===1?.54:1.03)+.065*Math.sin(this.elapsed*5))
  this.padLight.visible=true
  this.pads.forEach((p,i)=>{
    const lit=this.mode>0||i<=this.index
    p.inner.material.color.set(lit?0x16724c:0x4f597f)
    p.rim.material.color.set(lit?0x80ecc4:i===this.index+1?0xffbe37:0x93b7b6)
    p.o.position.y=i>0&&i<steps.length?.143:.11
  })
  this.stains.forEach((p,i)=>{
    p.spot.visible=this.mode===1&&i>=this.index
    p.o.position.y=.089+.034*Math.sin(this.elapsed*3+i*2.1)
  })
  this.signals.forEach((b,i)=>{
    const active=this.mode===2&&i===this.index
    const cleared=this.mode===2&&(i<this.index||active&&this.phase==='lighting')
    b.track.material.color.set(cleared?0x179669:active?0x20568b:0x778c8d)
    b.pad.inner.material.color.set(cleared?0x2bb77e:active?0xef9742:0x929c9a)
    b.needle.visible=b.arc.visible=active&&!cleared
    if(active){
     const time=this.elapsed/(3.69-i*.18)+.136
     this.cycle=Math.floor(time)
     this.marker=(time%1)
     const angle=this.marker*tau-Math.PI
     b.needle.position.set(.638*Math.sin(angle),.154,-.638*Math.cos(angle))
     b.needle.material.color.set(this.onBeat?0xa4ff72:0xff6642)
     if(!this.cue&&this.onBeat&&this.phase==='waitBeat'&&distance(cur,loc(h))<.55)this.g.fx.play('tap')
     this.cue=this.onBeat
    }
  })
  this.updateHUD()
 }
 private updateHUD(){
   const p=loc(this.g.hero),d=distance(p,this.target)
   let clue='',btn=''
   if(this.phase==='approach'){clue='첫 번째 별 위로 걸어가요';btn='접이식 자 꺼내기'}
   if(this.phase==='direction'){clue='다음 별 쪽으로 방향 선택　'+(this.aim===-1?'↑ → ↓ ←':dirs[this.aim]);btn='자 펼치기'}
   if(this.phase==='opening'){clue='접이식 자가 펼쳐져요'}
   if(this.phase==='crossing'){clue='자 위로 걸어서 다음 별로 이동해요';btn=this.index===steps.length-1?'첫 신호 켜기':'발판 연결'}
   if(this.phase==='findInk'){clue='빛나는 얼룩 앞에 서요';btn='지우개 들기'}
   if(this.phase==='scrub'){clue='스틱이나 방향키로 문질러요　'+(this.wipes%2?'오른쪽 →':'← 왼쪽')+'　'+this.wipes+'/5'}
   if(this.phase==='waitBeat'){clue=d>.54?'세 개의 신호 발판을 차례로 밟아요':this.onBeat?'지금 눌러요!':this.lastBeat===this.cycle?'다음 박자를 기다려요':'별이 노란 칸 안에 들어오면 눌러요';btn='신호 켜기'}
   if(this.phase==='lighting'){clue='신호를 켰어요!'}
   if(this.phase==='retry'){clue='직전 발판에서 다시 시작해요'}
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
   if(!this.rubber.visible)return
   avatar.tip.getWorldPosition(this.hand)
   this.root.worldToLocal(this.hand)
   this.rubber.position.copy(this.hand)
   this.rubber.position.x+=.105
   this.rubber.position.z+=.086*Math.sin(this.age*14)
   this.rubber.rotation.x=this.age*.62
 }
 dispose(){
   this.ui.remove();disposeAll(this.root)
   this.g.stage.frameAnchor=undefined
   this.g.hero.y=0
 }
}
