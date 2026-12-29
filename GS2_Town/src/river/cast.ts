import {hook} from './species.ts'
import {type Shoal} from '../field/shared/outings.ts'
import type {RodMotion} from '../avatar/angling.ts'

export const pools=[
 {name:'잔물결',x:2.72,z:.28},{name:'얕은 여울',x:3.43,z:-.85},
 {name:'돌 틈',x:4.22,z:.61},{name:'깊은 물',x:5.14,z:-.49}
]
// 모든 미끼로 네 곳에서 낚을 수 있다. 빠른 입질과 큰 개체에는 각각 손맛이 달라진다.
export const baits=[
 {name:'떡밥',hint:'입질과 당기는 힘이 보통이에요.',wait:1,window:1,tension:1},
 {name:'지렁이',hint:'빨리 물지만 금방 달아나요.',wait:.65,window:.79,tension:1},
 {name:'옥수수',hint:'큰 물고기가 자주 물고 힘을 더 써요.',wait:1.2,window:1,tension:1.2}
]
export type Phase='aim'|'cast'|'wait'|'bite'|'reel'|'watch'|'release'|'again'|'done'
type Signal='flick'|'drop'|'bite'|'resist'|'rest'|'snap'|'hook'|'land'|'release'|'swim'|'done'
const cap=(v:number)=>Math.max(0,Math.min(1,v))
const smooth=(a:number,b:number,x:number)=>{const v=cap((x-a)/(b-a));return v*v*(3-2*v)}
const pi=Math.PI
export class Cast{
 shoal?:Shoal
 waterway=''
 book:Record<string,{count:number}>={}
 phase:Phase='aim'
 age=0
 time=0
 slot=0
 baitIndex=0
 wait=0
 window=0
 length=0
 tension=0
 reeled=0
 resist=false
 pulling=false
 shake=0
 crank=0
 tries=0
 pulses=0
 misses=0
 message=''
 private held=0
 private dart=0
 private direct=false
 private snapped=false
 private notify:(name:Signal)=>void
 private random:()=>number
 private axis=0
 constructor(notify:(name:Signal)=>void,rng=Math.random){this.notify=notify;this.random=rng}
 get pool(){return pools[this.slot]}
 get bait(){return baits[this.baitIndex]}
 chooseBait(i:number){
  if(this.phase!=='aim'||!Number.isInteger(i)||!baits[i])return
  this.baitIndex=i
  this.direct=true
 }
 get species(){return hook(this.waterway,this.shoal,this.slot,this.baitIndex,this.book)!}
 get action(){
   switch(this.phase){
     case 'aim':return '던지기'
     case 'wait':case 'bite':return '낚아채기'
     case 'reel':return this.resist?'손 떼기':'감기 · 꾹'
     case 'watch':return '놓아주기'
     case 'again':return '다시 도전'
     default:return ''
   }
 }
 get hint(){
  switch(this.phase){
    case 'aim':return this.bait.name+' · '+this.bait.hint+' E 또는 던지기를 눌러요.'
    case 'cast':return '찌가 물 위에 닿으면 기다려요.'
    case 'wait':return '찌가 쏙 들어가고 느낌표가 뜰 때까지 기다려요.'
    case 'bite':return '지금 낚아채요!'
    case 'reel':return this.resist?'물고기가 힘을 써요. 감기에서 손을 떼요.':this.tension>.76?'줄이 팽팽해요. 잠깐 손을 떼요.':'감기를 꾹 누르다가 주황색이 되면 손을 떼요.'
    case 'watch':return this.species.note
    case 'again':return this.message
    case 'release':return '물속으로 돌아가는 모습을 지켜보세요.'
    default:return ''
  }
 }
 private goto(phase:Phase){this.age=0;this.phase=phase}
 select(i:number){
  if(this.phase!=='aim'||i<0||i>=pools.length)return
  this.slot=i;this.direct=true
 }
 private retry(m:string){
   this.message=m
   this.misses++
   this.pulling=this.resist=false
   this.goto('again')
   this.notify('snap')
 }
 press(){
  if(this.phase==='aim'){
   this.tries++
   this.wait=(1.68+this.random()*1.45)*this.bait.wait
   this.window=Math.max(1.12,(1.76-.41*this.slot/3)*this.bait.window)+Math.min(.46,this.misses*.16)
   const [from,to]=this.species.range
   const size=this.random()
   this.length=Math.min(to,Math.floor(from+(to-from+1)*(this.baitIndex===2?Math.max(size,this.random()):size)))
   this.snapped=false;this.goto('cast')
  }else if(this.phase==='wait'&&this.age>.28)this.retry('조금 일렀어요. 다음엔 느낌표가 뜨고 낚아채요.')
  else if(this.phase==='bite'){
   this.reeled=.04;this.tension=.12;this.resist=false;this.pulling=false;this.shake=0
   this.dart=1.49;this.held=0;this.pulses=0;this.crank=0
   this.goto('reel');this.notify('hook')
  }else if(this.phase==='watch'&&this.age>.72){this.goto('release');this.notify('release')}
  else if(this.phase==='again'&&this.age>.29){this.tension=this.reeled=0;this.direct=true;this.goto('aim')}
 }
 tick(dt:number,hold:boolean,side=0){
   this.age+=dt;this.time+=dt
   const axis=Math.abs(side)>.5?Math.sign(side):0
   if(this.phase==='aim'){
     if(axis&&axis!==this.axis)this.select((this.slot+axis+pools.length)%pools.length)
     if(!this.direct)this.slot=Math.floor(this.age/1.56)%pools.length
   }else if(this.phase==='cast'){
     if(this.age>=.295&&this.age-dt<.295)this.notify('flick')
     if(this.age>=.95){this.goto('wait');this.notify('drop')}
   }else if(this.phase==='wait'&&this.age>=this.wait){
     this.goto('bite');this.notify('bite')
   }else if(this.phase==='bite'&&this.age>=this.window){
     this.retry('물고기가 빠져나갔어요. 다음에는 느낌표가 보이면 바로 눌러요.')
   }else if(this.phase==='reel'){
     const rate=this.species.rate
     this.dart-=dt
     if(this.dart<=0){
       this.resist=!this.resist
       if(this.resist)this.pulses++
       this.dart=this.resist?.92+.098*this.slot+this.random()*.14:1.41+.21*this.random()
       this.notify(this.resist?'resist':'rest')
     }
     this.pulling=hold
     this.shake+=((this.resist?1:0)-this.shake)*(1-Math.exp(-dt*12))
     if(hold){
      this.crank+=dt*(this.resist?3.92:9.64)
      this.tension+=dt*(this.resist?.92:.218)*rate*this.bait.tension
      this.reeled+=dt*(this.resist?.017:.312/rate)
      this.held=0
     }else{
      this.tension=Math.max(.039,this.tension-dt*(this.resist?.81:.58))
      this.reeled=Math.max(.024,this.reeled-dt*(this.resist?.026:.012))
      this.held+=dt
     }
     if(this.tension>=1)this.retry('줄이 너무 팽팽했어요. 주황색일 때는 감기에서 손을 떼요.')
     else if(this.held>8.5)this.retry('줄이 너무 풀렸어요. 초록색일 때 꾹 눌러서 감아요.')
     else if(this.reeled>=1){
       this.reeled=1;this.resist=this.pulling=false;this.goto('watch');this.notify('land')
     }
   }else if(this.phase==='release'){
     if(!this.snapped&&this.age>=1.13){this.snapped=true;this.notify('swim')}
     if(this.age>=2.08){this.goto('done');this.notify('done')}
   }
   this.axis=axis
 }
 motion(out:RodMotion){
   const p=this.phase,t=this.age
   out.cast=p==='cast'?smooth(0,.227,t)*(1-smooth(.235,.442,t)):0
   out.flick=p==='cast'?smooth(.257,.438,t)*(1-smooth(.474,.895,t)):0
   out.pull=p==='reel'?.84*smooth(0,.12,t)*(1-smooth(.14,.55,t))+this.shake*.24+.39*this.tension
     :p==='watch'?.32+.66*smooth(0,.31,t)-.14*smooth(.49,.97,t):p==='release'?.84*(1-smooth(.23,.85,t)):0
   out.reel=this.crank
   out.power=p==='reel'?this.shake:0
   out.dip=p==='watch'?0:Math.sin(2.85*this.time)*.32
   if(p==='reel')out.dip+=this.shake*Math.sin(this.time*4*pi)
 }
}
