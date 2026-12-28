import * as T from 'three'
import type {Game,Trial,Drive} from '../game'
import type {Intent} from '../controls'
import {place} from '../navigation'
import {byId} from '../data'
import type {Avatar} from '../avatar'
import {distance,difference,heading,type Place} from './life'
import {disposeAll,tau,clamp} from './art'
import {type paperTrouble,telegraph,StarWave,Ribbon,alertWidth,type Phase} from './fx'
import {paperRange,paperReach} from './paper-field'

type Enemy=Place&{
 idx:number;hp:number;max:number;yaw:number;phase:Phase;age:number;length:number;hit:number;spent:boolean;contact:boolean;travel:number
 model:ReturnType<typeof paperTrouble>;warning:ReturnType<typeof telegraph>;bar:HTMLDivElement;inner:HTMLElement;slide:number;slideYaw:number
}
const meadow=place('battle')
// 학생의 이동은 동네의 보행 판정을 그대로 쓴다. 구깃이만 잔디 주변에 머문다.
const tellTime=.85
const spellRadius=2.78
function capAt(p:Place){
 const d=distance(p,meadow)
 if(d>paperReach){p.x=meadow.x+(p.x-meadow.x)*paperReach/d;p.z=meadow.z+(p.z-meadow.z)*paperReach/d}
}
const positionAfter=(p:Place,yaw:number,d:number)=>({x:p.x+Math.sin(yaw)*d,z:p.z+Math.cos(yaw)*d})
const align=(p:Place,input:Drive,prev:number)=>input.speed>.27?Math.atan2(input.x,input.z):prev
const closestPoint=(a:Place,b:Place,q:Place)=>{
 const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz
 const u=l<1e-6?0:clamp(((q.x-a.x)*dx+(q.z-a.z)*dz)/l)
 return distance(q,{x:a.x+u*dx,z:a.z+u*dz})
}
export class Battle implements Trial{
 private enemies:Enemy[]=[]
 private root=new T.Group()
 private ribbon=new Ribbon()
 private spell=new StarWave()
 private widget=document.createElement('section')
 private status:HTMLElement
 private actionLabel:HTMLElement
 private moveAngle=0
 private hitstop=0
 private invincible=0
 private dodgeCd=0
 private queuedDodge?:number
 private lastCombo=-2
 private comboBuffer=false
 private dodgeContact=false
 private strikeChecked=false
 private victims=new Set<number>()
 private time=0
 private phaseStart=0
 private opening=true
 private pop=0
 victory?:number
 private lossTime=-1
 private restarted=0
 private pressed=0
 private performed=0
 private kicks=0
 private hits=0
 private misses=0
 private dodges=0
 private evades=0
 private damage=0
 private lastHit=-4
 private attacks=0
 private blink=0
 private dodging=false
 private dashStart={x:0,z:0}
 lock=false
 speed=3.66
 cooldown=0
 action=''
 hint=''
 constructor(readonly game:Game){
  const {stage,hero}=game
  stage.scene.add(this.root)
  this.root.name='숲 가장자리의 방해꾼'
  this.root.add(this.ribbon.root,this.spell.root)
  const field=game.paper.take()
  this.phaseStart=field.time
  for(const {idx,x,z,yaw,model} of field.actors){
   this.root.add(model.root)
   const bar=document.createElement('div');bar.className='paper-bar';bar.innerHTML='<span><i></i></span><b></b>'
   byId('s-hud').append(bar)
   this.enemies.push({idx,x,z,yaw,hp:75,max:75,phase:'watch',age:0,length:0,hit:0,spent:false,contact:false,travel:0,model,warning:telegraph(this.root),bar,inner:bar.querySelector('i')!,slide:0,slideYaw:0})
  }
  this.widget.className='trial-widget battle-cue'
  this.widget.innerHTML='<div class="encounter"><strong>종이 방해꾼</strong><span></span></div><div class="battle-cue-text"></div>'
  this.status=this.widget.querySelector('span')!
  this.actionLabel=this.widget.querySelector('.battle-cue-text')!
  byId('s-hud').append(this.widget)
  hero.armed=true
  this.reset()
 }
 get data(){
  return {enemies:this.enemies.map(({idx,x,z,hp,yaw,phase,length,age,travel,contact})=>({idx,x,z,hp,yaw,phase,length,age,travel,contact})),
   elapsed:this.time,skill:this.cooldown,dodge:this.dodgeCd,hits:this.hits,misses:this.misses,evades:this.evades,dodges:this.dodges,damage:this.damage,
   attacks:this.attacks,inputs:this.pressed,combos:this.kicks,skills:this.performed,retries:this.restarted,losing:this.lossTime>0,won:this.victory!==undefined,victory:this.victory}
 }
 private reset(){
   const h=this.game.hero
   h.stop();h.armed=true;h.hp=100
   this.ribbon.clear();this.spell.root.visible=false
   this.lastCombo=-10;this.lossTime=-1;this.victory=undefined;this.cooldown=this.dodgeCd=this.hitstop=this.invincible=0
   this.queuedDodge=undefined
   this.lock=this.comboBuffer=this.dodging=this.dodgeContact=false
   this.victims.clear()
   for(const enemy of this.enemies){
    enemy.hp=enemy.max;enemy.slide=enemy.hit=enemy.length=enemy.travel=0
    enemy.contact=enemy.spent=false
    this.change(enemy,'watch')
    this.renderEnemy(enemy)
   }
   this.hint='화살표를 보고 방향키와 회피로 피한 뒤 빈틈을 노려요.'
   this.updateHUD()
 }
 ground=(x:number,z:number)=>{
   if(this.game.hero.action==='dodge')return true
   for(const e of this.enemies){
     if(e.phase==='rush'||e.hp<=0)continue
     const d=Math.hypot(e.x-x,e.z-z)
     if(d<.83&&d<distance(this.game.hero,e))return false
   }
   return true
 }
 private push(yaw:number,d:number){
   this.game.stage.move(Math.sin(yaw)*d,Math.cos(yaw)*d,this.ground)
 }
 private open(p:Place){
   return this.game.stage.town?.walkable(p.x,p.z,.42)??this.game.stage.can(p.x,p.z)
 }
 private move(e:Enemy,yaw:number,amount:number){
   const p=positionAfter(e,yaw,amount)
   capAt(p)
   if(this.open(p))Object.assign(e,p)
 }
 private change(e:Enemy,phase:Phase){
   e.phase=phase;e.age=0
   if(phase==='signal'){
    const h=this.game.hero
    e.yaw=heading(e,h)
    // 예고 시점에 실제 지형을 따라 달릴 수 있는 길이를 한 번만 확정한다.
    // 같은 선분을 그림과 판정에서 함께 써서 나무를 지나치거나 예고보다 멀리 뛰지 않는다.
    const length=Math.min(5.26,distance(h,e)+1.06),steps=Math.ceil(length/.085)
    e.length=0
    for(let i=1;i<=steps;i++){
      const p=positionAfter(e,e.yaw,length*i/steps)
      if(distance(meadow,p)>paperReach||!this.open(p))break
      e.length=length*i/steps
    }
    if(e.length<.34){
      e.phase='rest';e.warning.root.visible=false
      return
    }
    e.warning.show(e,e.yaw,e.length)
    e.contact=false;e.spent=false;e.travel=0;e.slide=0
    this.game.fx.play('signal')
   }else e.warning.root.visible=false
   if(phase==='defeated'){
    this.game.stage.sparks.burst(e,.69,'paper',28)
    this.game.stage.sparks.burst(e,.54,'gold',11,.88)
    this.game.float('잘했어요!',e,'#fff6aa',1.12)
   }
 }
 private swing(input:Drive,second:boolean){
   const h=this.game.hero
   this.attacks++
   let direction=align(h,input,h.yaw)
   const entering=this.opening&&this.time<.38
   let nearest:Enemy|undefined,best=Infinity
   for(const e of this.enemies){
    if(e.hp<=0)continue
    const d=distance(e,h),face=heading(h,e)
    const diff=Math.abs(difference(face,direction))
    if(!entering&&(d>1.99||diff>.881))continue
    const cost=entering?d:d+diff*.4
    if(cost<best){nearest=e;best=cost}
   }
   if(nearest)direction=heading(h,nearest)
   this.opening=false
   h.dir=h.yaw=direction
   h.play('attack',second?.448:.401,second?1:0)
   this.lastCombo=second?-10:this.time
   if(second)this.kicks++
   this.strikeChecked=false;this.lock=true
   this.game.fx.play('swing')
 }
 key(action:Intent,input:Drive){
  const h=this.game.hero
  if(this.victory!==undefined||this.lossTime>=0||h.action==='hurt')return
  if(this.opening&&action==='interact')action='attack'
  if(action==='skill'||action==='dodge')this.opening=false
  if(action==='attack'){
    this.pressed++
    if(h.live){
     if(h.action==='attack'&&!h.combo&&h.phase>=.13)this.comboBuffer=true
     return
    }
    this.swing(input,this.time-this.lastCombo<.815)
  }else if(action==='skill'&&this.cooldown<=.001&&!h.live){
    this.performed++
    h.play('skill',.818);this.lock=true;this.cooldown=5.2;this.victims.clear()
    this.comboBuffer=false;this.lastCombo=-10
    this.game.fx.play('magic')
    this.game.stage.sparks.burst(h,.54,'blue',26)
  }else if(action==='dodge'&&this.dodgeCd<=.001&&(!h.live||h.action==='attack')){
    const yaw=align(h,input,h.yaw)
    // 첫 공격의 전진 중 스틱과 회피를 함께 누를 수 있다. 손을 떼어도 그때의 방향으로 한 번만 피한다.
    if(h.action==='attack'&&(!this.strikeChecked||h.phase<=.5))this.queuedDodge??=yaw
    else this.evade(yaw)
  }
 }
 private evade(yaw:number){
    const h=this.game.hero
    this.queuedDodge=undefined
    this.moveAngle=yaw
    this.dashStart={x:h.x,z:h.z};this.dodging=true;this.dodges++
    h.yaw=h.dir=this.moveAngle
    h.play('dodge',.358);this.lock=true;this.dodgeCd=.81;this.invincible=.348
    this.dodgeContact=false;this.comboBuffer=false;this.lastCombo=-10
    this.game.stage.sparks.burst(h,.1,'dust',9,.48)
    this.game.fx.play('dodge')
 }
 private harm(e:Enemy,amount:number,force=.22){
  if(e.hp<=0)return
  const g=this.game
  this.hits++
  e.hp=Math.max(0,e.hp-amount);e.hit=1
  if(e.phase!=='signal'&&e.phase!=='rush'){e.slide=force;e.slideYaw=heading(g.hero,e)}
  g.stage.sparks.burst(e,.55,'hit',15,.72)
  g.stage.bounce(amount>25?.076:.048)
  g.fx.play('impact')
  // 마지막 타격에는 같은 위치에서 숫자 대신 '잘했어요!'를 표시한다.
  if(e.hp>0)g.float(String(amount),e,amount>=28?'#ffe068':'#fffdeb',1.015)
  this.hitstop=Math.max(this.hitstop,amount>=28?.065:.041)
  if(e.hp===0)this.change(e,'defeated')
 }
 private checkHit(){
   const h=this.game.hero
   let n=0
   for(const enemy of this.enemies){
    const d=distance(enemy,h)
    if(enemy.hp===0||d>1.535||d>.49&&Math.abs(difference(h.yaw,heading(h,enemy)))>1.083)continue
    this.harm(enemy,h.combo?32:23,h.combo?.36:.12);n++
   }
   if(!n){
    this.misses++
    this.game.float('빗나감',h,'#e8ecfb',1.25)
  }else if(h.combo&&this.enemies.some(e=>e.hp>0))this.game.float('두 번째 타격!',h,'#fff5a9',1.42)
 }
 private pupilHit(e:Enemy){
   const g=this.game,h=g.hero
   if(this.invincible>0||e.contact||h.hp===0)return
   e.contact=true
   h.hp=Math.max(0,h.hp-19);this.damage+=19;this.lastHit=this.time
   g.stage.bounce(.1);g.fx.play('hit');g.float('−19',h,'#ffb297')
   g.stage.sparks.burst(h,.63,'paper',12,.78)
   this.queuedDodge=undefined
   this.comboBuffer=false;this.dodging=false;this.hitstop=.073;this.invincible=1.11
   if(h.action!=='skill'||h.hp===0){
     h.play('hurt',.27);this.moveAngle=e.yaw
     this.spell.root.visible=false
   }
   this.blink=.253
   if(h.hp===0){
    this.lossTime=.001;this.lock=true
    this.game.float('다시 준비해요',h,'#fff')
    for(const q of this.enemies)q.warning.root.visible=false
   }
 }
 private chargeContact(e:Enemy,old:Place){
  const h=this.game.hero
  if(e.contact||e.spent)return
  const touches=closestPoint(old,e,h)<alertWidth
  const dodge=this.dodging&&this.invincible>0&&(closestPoint(old,e,this.dashStart)<alertWidth||touches)
  if(dodge){
    e.spent=true
    if(!this.dodgeContact){
      this.dodgeContact=true;this.evades++;this.game.fx.play('catch')
      this.game.float('회피 성공!',h,'#a4fff6')
      this.game.stage.sparks.burst(h,.68,'blue',15,.64)
    }
   }else if(touches)this.pupilHit(e)
 }
 private enemy(e:Enemy,dt:number){
  const h=this.game.hero
  e.age+=dt;e.hit=Math.max(0,e.hit-dt*6.7)
  if(e.slide>.001){
    const shift=e.slide*(1-Math.exp(-dt*17))
    this.move(e,e.slideYaw,shift);e.slide-=shift
  }
  const dist=distance(e,h)
  switch(e.phase){
   case 'watch':
    e.yaw+=difference(heading(e,h),e.yaw)*Math.min(1,dt*9)
    if(e.age>=.93+e.idx*.94)this.change(e,'approach')
    break
   case 'approach':{
    const yaw=heading(e,h)
    e.yaw+=difference(yaw,e.yaw)*Math.min(1,dt*8)
    const d=distance(e,h)
    const pace=1.76+e.idx*.13
    if(d>1.09)this.move(e,e.yaw,pace*dt)
    else if(d<.96)this.move(e,e.yaw,-dt*1.37)
    for(const b of this.enemies)if(b!==e&&b.hp>0&&distance(b,e)<.87){
      this.move(e,heading(b,e),dt*1.28)
    }
    const busy=this.enemies.some(q=>q!==e&&(q.phase==='signal'||q.phase==='rush'&&q.age<.38))
    if(d<3.48&&e.age>.46&&!busy)this.change(e,'signal')
    break
   }
   case 'signal':{
    e.warning.tick(e.age/tellTime)
    if(e.age>=tellTime){this.game.fx.play('swing');this.change(e,'rush')}
    break
   }
   case 'rush':{
    const old={x:e.x,z:e.z}
    const step=Math.min(dt*7.79,e.length-e.travel)
    Object.assign(e,positionAfter(e,e.yaw,step))
    e.travel+=step
    this.chargeContact(e,old)
    if(e.travel>=e.length-.00001)this.change(e,'rest')
    break
   }
   case 'rest':
    if(dist<.95){
     this.move(e,heading(h,e),Math.min(.95-dist,dt*5))
    }
    if(e.age>1.53+.12*e.idx)this.change(e,'approach')
    break
  }
 }
 private renderEnemy(e:Enemy){
   const root=e.model.root
   root.visible=e.phase!=='defeated'||e.age<.4
   root.position.set(e.x,0,e.z);root.rotation.y=e.yaw
   const beat=clamp(e.age/(e.phase==='signal'?tellTime:e.phase==='rush'?e.length/7.79:e.phase==='rest'?1.53:.38))
   e.model.pose({phase:e.phase,beat,time:this.phaseStart+this.time+e.idx*2.892,hit:e.hit,hp:e.hp,speed:1})
 }
 private hero(dt:number,input:Drive){
   const h=this.game.hero
   if(!h.live&&this.comboBuffer){this.comboBuffer=false;this.swing(input,true)}
   this.lock=h.live
   if(h.action==='dodge'){
    const slide=(1-Math.cos(tau*h.phase))*.5
    this.push(this.moveAngle,(.29+slide*1.43)*dt*5.029)
   }else{
    this.dodging=false
    if(h.action==='attack'){
     if(h.phase<.368)this.push(h.yaw,dt*1.064)
     if(!this.strikeChecked&&h.phase>=.367){
        this.strikeChecked=true;this.checkHit()
     }
     if(h.phase>.5&&this.queuedDodge!==undefined)this.evade(this.queuedDodge)
    }else if(h.action==='skill'){
     const r=this.spell.tick(h,h.phase,spellRadius)
     if(h.phase>.12&&h.phase<.73)for(const e of this.enemies){
       if(e.hp<=0||this.victims.has(e.idx)||distance(h,e)>r+.115)continue
       this.victims.add(e.idx);this.harm(e,35,.55)
     }
    }else if(h.action==='hurt'){
     // 스스로 걷거나 회피해 떠날 수는 있지만, 피격 때문에 전투가 취소되지는 않는다.
     if(distance(positionAfter(h,this.moveAngle,dt*1.54),meadow)<paperRange-.01)this.push(this.moveAngle,dt*1.54)
    }
   }
   if(h.action!=='skill')this.spell.root.visible=false
 }
 tick(dt:number,input:Drive){
   if(this.victory===0)return
   const h=this.game.hero
   this.blink=Math.max(0,this.blink-dt)
   if(this.blink>0)byId('s-flash').style.opacity=String(this.blink*2.45)
   else byId('s-flash').style.opacity='0'
   if(this.hitstop>0){
     this.hitstop-=dt
     if(h.live)h.elapsed=Math.max(0,h.elapsed-dt)
     this.lock=true;return
   }
   this.time+=dt
   this.invincible=Math.max(0,this.invincible-dt)
   this.dodgeCd=Math.max(0,this.dodgeCd-dt);this.cooldown=Math.max(0,this.cooldown-dt)
   if(this.lossTime>=0){
    this.lossTime+=dt;this.lock=true
    if(this.lossTime>1.87){this.restarted++;this.reset();this.game.fx.play('open')}
   }else if(this.victory!==undefined){
    this.lock=true;this.victory=Math.max(0,this.victory-dt)
    // 조작은 끝났지만 마지막 비법 궤적과 걷기 동작은 자연스럽게 가라앉힌다.
    h.gait(dt,0)
    if(h.action==='skill')this.spell.tick(h,h.phase,spellRadius)
    else this.spell.root.visible=false
    for(const e of this.enemies)e.age+=dt
   }else{
    this.hero(dt,input)
    for(const e of this.enemies)this.enemy(e,dt)
    if(this.enemies.every(e=>!e.hp)){
     // 마지막 타격과 같은 프레임에 기록한다. 남은 시간은 종이가 흩어지는 연출에만 쓴다.
     this.lock=true;this.victory=.53
     void this.game.finish({item:'battle'})
    }
   }
   for(const e of this.enemies)this.renderEnemy(e)
   this.updateHUD()
 }
 private updateHUD(){
   const defeated=this.enemies.filter(e=>!e.hp).length,pre=this.enemies.some(e=>e.phase==='signal'),opening=this.enemies.some(e=>e.phase==='rest')
   const say=this.lossTime>=0?'여기서 다시 준비해요':this.victory!==undefined?'모두 정리했어요!':this.game.hero.action==='skill'?'비법 · 별빛 소용돌이':pre?'돌진 예고 · 옆으로 피해요':opening?'빈틈이에요! 가까이서 두 번 공격':'가까이 다가가 공격해요'
   this.widget.dataset.alert=String(pre)
   if(this.actionLabel.textContent!==say)this.actionLabel.textContent=say
   this.status.textContent=defeated+' / '+this.enemies.length
   this.hint=this.victory===undefined&&this.time<4.3?'공격을 이어 누르면 두 번 베어요. 화살표 밖으로 회피해요.':''
   if(this.lossTime>0)this.hint='가방에 넣은 기념품은 그대로 있어요.'
   const b=byId('s-dodge').querySelector('i')!
   b.hidden=this.dodgeCd<=0
   if(!b.hidden)b.textContent=this.dodgeCd.toFixed(1)
 }
 after=(avatar:Avatar)=>{
   const h=this.game.hero
   const use=h.action==='attack'&&h.phase>=.183&&h.phase<.609||h.action==='skill'&&h.phase>.104&&h.phase<.88
   this.ribbon.sample(this.time,h,use?avatar.tip:undefined,this.game.stage.currentLook?.weapon===1,h.action==='skill')
   for(const e of this.enemies){
     const p=this.game.stage.screen(e.x,1.397,e.z)
     e.bar.hidden=!e.hp||!p.inside
     e.inner.style.width=(100*e.hp/e.max)+'%'
     e.bar.style.transform='translate(-50%,-100%) translate('+Math.round(p.x)+'px,'+Math.round(p.y)+'px)'
   }
 }
 dispose(){
  this.game.paper.release(this.enemies,this.victory!==undefined,this.phaseStart+this.time)
  this.widget.remove();for(const e of this.enemies)e.bar.remove()
  byId('s-flash').style.opacity='0'
  disposeAll(this.root)
 }
}
