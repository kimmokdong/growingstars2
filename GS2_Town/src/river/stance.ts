import * as T from 'three'
import type {Game} from '../game'
import type {Landmark} from '../town'
import {clamp} from '../activities/art'
import {difference} from '../activities/life'

const smooth=(v:number)=>{const t=clamp(v);return t*t*(3-2*t)}

/** 데크 중심선에서 한쪽으로 치우친 자리도 보존한다.
 * 부두 끝은 x+1.02, 난간은 z±3.06이다. 낚싯줄과 물고기가 걸리지 않는 안쪽으로만 걷는다. */
export class Stance{
 readonly from:{x:number;z:number}
 readonly to:{x:number;z:number}
 readonly distance:number
 readonly duration:number
 private readonly walk:number
 private readonly heading:number
 private readonly initial:{span:number;az:number;el:number}
 private readonly reduced:boolean
 private seconds=0
 private invalid=false
 queued=false
 open=0
 extend=0
 constructor(private g:Game,private deck:Landmark){
   const {hero:h,stage}=g
   this.from={x:h.x,z:h.z}
   this.to={
     x:clamp(h.x,deck.x-.30,deck.x+.29),
     z:clamp(h.z,deck.z-.78,deck.z+.78)
   }
   this.distance=Math.hypot(this.to.x-h.x,this.to.z-h.z)
   // 가속과 감속을 포함해 초당 약 1.86m. 걷는 동안 기존 보폭과 발소리를 그대로 쓴다.
   this.walk=this.distance>.008?Math.max(.14,this.distance/(1.86*.835)):0
   this.heading=this.walk?Math.atan2(this.to.x-h.x,this.to.z-h.z):deck.face??Math.PI/2
   this.reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
   this.duration=this.walk+(this.reduced?.18:.492)
   const c=stage.camera,dir=new T.Vector3(0,0,1).applyQuaternion(c.quaternion)
   this.initial={span:c.top-c.bottom,az:Math.atan2(dir.x,dir.z),el:Math.asin(clamp(dir.y,-1,1))}
   stage.frameAnchor={x:h.x,z:h.z,height:.79,width:0,az:this.initial.az,el:this.initial.el}
 }
 get ready(){return this.seconds>=this.duration&&!this.invalid}
 get blocked(){return this.invalid}
 get state(){
   return {from:this.from,to:this.to,meters:this.distance,duration:this.duration,elapsed:this.seconds,
     opened:this.open,extended:this.extend,queued:this.queued,ready:this.ready,blocked:this.invalid,
     span:this.g.stage.camera.top-this.g.stage.camera.bottom}
 }
 span(display:number){
   return T.MathUtils.lerp(this.initial.span,5.05-.78*display,this.open)
 }
 frame(display:number){
   const {stage,hero:h}=this.g
   const a=stage.frameAnchor!
   const f=this.open
   a.x=h.x+(this.deck.x+2.38+(h.x-this.deck.x-.128)*.42-1.12*display-h.x)*f
   a.z=h.z
   a.height=T.MathUtils.lerp(.79,.48+.43*display,f)
   a.az=this.initial.az+difference(.41+.19*display,this.initial.az)*f
   a.el=T.MathUtils.lerp(this.initial.el,.64-.116*display,f)
   a.width=(6.98-1.61*display)*f
 }
 private stop(){
   // 재접속 당시 사용할 수 있는 데크 위치가 없다면 캐릭터를 옮기지 않고 산책으로 복귀한다.
   this.invalid=true
   void this.g.cancel()
 }
 step(dt:number){
   if(this.invalid||this.ready)return
   const {hero:h,stage}=this.g,d=this.deck
   if(Math.hypot(h.x-d.x,h.z-d.z)>d.radius+.065||!stage.can(h.x,h.z)){
     this.stop()
     return
   }
   this.seconds=Math.min(this.duration,this.seconds+dt)
   const t=this.seconds
   const n=this.walk?clamp(t/this.walk):1
   const ramp=.165
   const delta=Math.min(n,1-n)
   const travel=(delta<ramp?delta*delta/(2*ramp):delta-ramp*.5)/(1-ramp)
   const q=n<.5?travel:1-travel
   const face=d.face??Math.PI/2
   const turn=smooth((t-this.walk+.08)/.19)
   h.yaw=turn>=1?face:this.heading+difference(face,this.heading)*turn
   if(this.walk&&t-dt<this.walk){
     const x=T.MathUtils.lerp(this.from.x,this.to.x,q),z=T.MathUtils.lerp(this.from.z,this.to.z,q)
     stage.move(x-h.x,z-h.z,(u,v)=>Math.hypot(u-d.x,v-d.z)<=d.radius+.065)
     if(Math.hypot(x-h.x,z-h.z)>.04){this.stop();return}
   }
   const lift=t-this.walk
   this.open=smooth(t/this.duration)
   this.extend=smooth(lift/(this.duration-this.walk))
   if(lift>=0&&!h.fishing){
     h.play('tool',86400)
     h.fishing={cast:0,flick:0,pull:0,reel:0,power:0,dip:0}
   }
   if(h.fishing)h.fishing.cast=(this.reduced?.1:.495)*(1-this.extend)
   this.frame(0)
 }
}
