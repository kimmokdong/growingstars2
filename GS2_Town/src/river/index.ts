import * as T from 'three'
import {byId} from '../data'
import type {Avatar} from '../avatar'
import type {Game,Trial,Drive} from '../game'
import type {Intent} from '../controls'
import {baitArt,supplySticker} from '../student-art.ts'
import {place} from '../navigation'
import {Painted,clamp,ring,disk,disposeAll} from '../activities/art'
import {fishingDeck,brookDeck,WATER_LEVEL as water} from '../town/map'
import {baits,Cast,pools} from './cast'
import {shoalHint} from '../field/shared/outings.ts'
import {fishBook,fishName,waters} from './species.ts'
import {makeFish} from './fish'
import {line3,makeRod,makeFloat,Ripples} from './tackle'
import {Stance} from './stance'
import './river.css'

const river=place('water')
const tau=Math.PI*2
const curve=(v:number)=>{const n=clamp(v);return n*n*(3-2*n)}
const names={aim:'던질 곳 고르기',cast:'찌가 날아가요',wait:'입질 기다리기',bite:'지금이에요!',reel:'줄 감기',watch:'물고기 관찰',release:'다시 소리천으로',again:'다시 해봐요',done:'관찰 완료'}
export class Fishing implements Trial{
 readonly lock=true
 private root=new T.Group()
 private game:Game
 private stance:Stance
 private fish?:ReturnType<typeof makeFish>
 private cast:Cast
 private rod=makeRod()
 private float=makeFloat()
 private thread=line3(this.root)
 private ripples=new Ripples(this.root)
 private tip=new T.Vector3()
 private end=new T.Vector3()
 private sea=new T.Vector3()
 private landing=new T.Vector3()
 private start=new T.Vector3()
 private flying=false
 private shadow=new T.Group()
 private pick=new T.Group()
 private gauge=document.createElement('section')
 private cue=document.createElement('div')
 private status:HTMLElement
 private locations:HTMLButtonElement[]
 private baitButtons:HTMLButtonElement[]
 private water:HTMLSelectElement
 private baitTray:HTMLElement
 private dial:HTMLElement
 private main:HTMLElement
 private load:HTMLElement
 private bar:HTMLElement
 private tension:HTMLElement
 private last=''
 private wiggle=0
 private click=0
 private lost=false
 private display=0
 get data(){
   const c=this.cast
   return {phase:this.stance.ready?c.phase:'prepare',entry:this.stance.state,slot:c.slot,age:c.age,fish:c.species.id,length:c.length,tries:c.tries,misses:c.misses,
    bait:c.bait.name,reeled:c.reeled,tension:c.tension,resist:c.resist,held:c.pulling,pulses:c.pulses,window:c.window,wait:c.wait,
    tip:this.tip.toArray(),bobber:this.float.position.toArray(),show:this.fish?.root.visible??false}
 }
 get span(){return this.stance.span(this.display)}
 get action(){return this.stance.blocked?'산책으로':this.cast.action}
 get hint(){
   if(this.stance.blocked)return '안전한 데크 위에서 다시 시작해요.'
   const {shoal,phase}=this.cast
   if(this.cast.waterway&&phase==='aim')return '도감 어군 · 포인트와 미끼를 바꾸면 다른 물고기를 만나요.'
   if(shoal&&phase==='aim')return '어군 단서 · '+shoalHint(shoal)
   if(this.stance.ready)return this.cast.hint
   return this.stance.queued?'준비가 끝나면 바로 던져요.':'물가를 향해 낚싯대를 펼쳐요.'
 }
 private deck:typeof river
 constructor(g:Game){
  const deck=this.deck=fishingDeck(g.hero,river)
  const site=deck===brookDeck?'한빛 실개천':'소리천'
  this.game=g
  this.stance=new Stance(g,deck)
  this.cast=new Cast(signal=>{
   const c=this.cast
   switch(signal){
    case 'flick':g.fx.play('cast');this.flying=false;break
    case 'drop':g.fx.play('splash');this.ripples.splash(this.sea,.88);this.wiggle=.31;break
    case 'bite':g.fx.play('bite');this.ripples.splash(this.sea,.73);break
    case 'hook':g.fx.play('reel');this.ripples.splash(this.sea,.93);break
    case 'resist':g.fx.play('signal');this.ripples.splash(this.sea,1.05);break
    case 'rest':g.fx.play('select');break
    case 'snap':g.fx.play('hurt');this.ripples.splash(this.sea,.75);break
    case 'land':
     g.fx.play('star')
     this.fish=makeFish(c.species)
     this.root.add(this.fish.root)
     this.landing.copy(this.sea)
     this.ripples.splash(this.sea,1.17)
     break
    case 'release':g.fx.play('reel');break
    case 'swim':g.fx.play('splash');this.ripples.splash(this.landing,1.27);break
    case 'done':void this.save();break
   }
  })
  this.cast.shoal=g.me.activity?.shoal
  this.cast.book=g.me.catchBook
  this.root.name=site+' · 체험 낚시'
  g.stage.scene.add(this.root)
  this.root.add(this.rod.root,this.float,this.pick,this.shadow)
  disk(this.pick,.39,'#b6fff5',0,.003,0,.18)
  ring(this.pick,.383,.029,'#ffffc0',0,.008,0,.95)
  ring(this.pick,.315,.009,'#ffffff',0,.011,0,.93)
  // 수면 바로 아래 드리운 실루엣과 꼬리의 움직임으로 입질 방향을 보여준다.
  const sh=new Painted()
  sh.oval('#186c71',0,0,0,.089,.005,.255)
    .oval('#186c71',0,0,-.215,.067,.005,.066)
  for(const i of [-1,1]){
    sh.oval('#186c71',.091*i,0,-.009,.064,.004,.027,0,.47*i)
    sh.oval('#186c71',.036*i,0,-.274,.036,.006,.096,0,-.446*i)
  }
  const ghost=sh.build(this.shadow,true)
  ghost.material.transparent=true;ghost.material.opacity=.42;ghost.material.depthWrite=false
  this.root.visible=this.pick.visible=this.shadow.visible=false
  this.gauge.hidden=true
  this.gauge.className='trial-widget river-gauge'
  this.gauge.innerHTML=`<header>${supplySticker('rod')}<b></b><span>${site}</span></header>
   <label class="river-water"><span>도감 물길</span><select aria-label="낚시 물길"></select></label>
   <nav>${pools.map((p,i)=>`<button type="button" data-pool="${i}">${p.name}</button>`).join('')}</nav>
   <div class="river-baits" role="group" aria-label="미끼 고르기"><span>미끼</span>${baits.map((b,i)=>`<button type="button" data-bait="${i}" title="${b.hint}"><kbd>${i+1}</kbd>${supplySticker(baitArt[i])}${b.name}</button>`).join('')}</div>
   <section class="river-gauges">
    <div><span>감은 줄</span><div><i></i></div><b></b></div>
    <div><span>팽팽함</span><div><i></i></div><b></b></div>
   </section>`
  this.cue.className='river-cue'
  this.cue.hidden=true
  byId('s-hud').append(this.gauge,this.cue)
  const water=this.water=this.gauge.querySelector('select')!
  for(const group of [{id:'',title:'동네 낚시',fish:fishBook},...waters]){
   const caught=group.fish.filter(f=>g.me.catchBook[f.id]?.count).length
   water.add(new Option(group.title+'　'+caught+' / '+group.fish.length,group.id))
  }
  water.onchange=()=>{
   const c=this.cast
   if(c.phase!=='aim'||!g.unlocked){water.value=c.waterway;return}
   c.waterway=water.value
   c.select(c.shoal?.pool??0);c.chooseBait(c.shoal?.bait??0)
   g.fx.play('select');water.blur();this.update()
  }
  this.locations=Array.from(this.gauge.querySelectorAll<HTMLButtonElement>('[data-pool]'))
  this.baitTray=this.gauge.querySelector('.river-baits')!
  this.baitButtons=Array.from(this.baitTray.querySelectorAll('button'))
  this.baitButtons.forEach((b,i)=>b.onclick=()=>{
    if(g.unlocked){this.cast.chooseBait(i);g.fx.play('select');b.blur()}
  })
  this.locations.forEach((b,i)=>b.onclick=()=>{
    if(g.unlocked){this.cast.select(i);g.fx.play('select');b.blur()}
  })
  this.dial=this.gauge.querySelector('nav')!
  this.status=this.gauge.querySelector('header b')!
  this.main=this.gauge.querySelector('section')!
  this.load=this.gauge.querySelector('header span')!
  this.bar=this.main.querySelector('i')!
  this.tension=this.main.querySelector('div:nth-child(2)>div>i')!
  this.update()
 }
 private async save(){
   if(this.lost)return
   const c=this.cast
   await this.game.finish({item:'fish',fish:c.species.id,length:c.length,pool:c.slot,bait:c.baitIndex,waterway:c.waterway})
   if(!this.lost&&this.game.active==='fish'&&c.phase==='done'){
    c.phase='watch';c.age=1.22
   }
 }
 key(k:Intent){
    if(this.cast.phase==='aim'&&(k==='tool1'||k==='tool2'||k==='tool3')){
     this.cast.chooseBait(Number(k[4])-1)
     this.game.fx.play('select')
     return
    }
    if(k!=='interact')return
    if(this.stance.blocked){void this.game.cancel();return}
    if(this.stance.ready)this.cast.press()
    else this.stance.queued=true
 }
 private update(){
   const c=this.cast,phase=c.phase
   const a=phase==='aim',r=phase==='reel',view=phase==='watch'
   const state=[phase,c.resist,c.slot,c.baitIndex,c.waterway].join()
   if(state!==this.last){
     this.last=state
     this.gauge.dataset.phase=phase
     this.gauge.dataset.fight=String(c.resist)
     this.status.textContent=view?c.species.name:r?c.resist?'힘겨루기 · 손 떼기':'지금 감아요':phase==='release'&&this.deck===brookDeck?'다시 실개천으로':names[phase]
     this.load.textContent=view?c.length+' cm':a&&!c.shoal?'←  →':c.pool.name+' · '+c.bait.name
     this.water.parentElement!.hidden=!a
     if(a&&c.waterway){
      this.status.textContent=fishName(c.species.id)
      this.load.textContent=c.book[c.species.id]?'낚은 물고기':'첫 만남 도전'
     }
     this.dial.hidden=!a
     this.baitTray.hidden=!a
     this.baitButtons.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===c.baitIndex)))
     this.main.hidden=!r
     this.locations.forEach((btn,i)=>btn.setAttribute('aria-pressed',String(i===c.slot)))
     this.cue.hidden=phase!=='bite'&&!c.resist
     this.cue.textContent=c.resist?'그만!':'!'
   }
   if(r){
     this.bar.style.width=(c.reeled*100)+'%'
     this.tension.style.width=(c.tension*100)+'%'
     const pct=Math.round(c.reeled*100)+'%',dur=Math.round(c.tension*100)+'%'
     const e=this.main.querySelectorAll('b')
     if(e[0].textContent!==pct)e[0].textContent=pct
     if(e[1].textContent!==dur)e[1].textContent=dur
   }
 }
 tick(dt:number,drive:Drive){
   const c=this.cast,g=this.game
   if(!this.stance.ready){
     this.stance.step(dt)
     this.root.visible=!!g.hero.fishing
     this.rod.extend(this.stance.extend)
     if(!this.stance.ready)return
     this.gauge.hidden=false
     if(this.stance.queued){this.stance.queued=false;c.press()}
   }
   c.tick(dt,g.controls.holding(),(drive.x-drive.z)*drive.speed)
   c.motion(g.hero.fishing!)
   const p=c.phase,t=c.age,at=c.pool
   const pulling=p==='reel',waiting=p==='wait'||p==='bite',view=p==='watch'||p==='release'
   if(pulling&&c.pulling&&(this.click-=dt)<=0){g.fx.play('reel');this.click=.25}
   const show=p==='watch'?1:p==='release'?1-curve(t/.92):0
   this.display+=(show-this.display)*(1-Math.exp(-dt*6.34))
   this.stance.frame(this.display)
   // 물 가장자리의 X축은 고정하고 물결과 물고기만 현재 서 있는 줄에 맞춘다.
   const deck=this.deck,lane=g.hero.z,x=deck.x+at.x,z=lane+at.z
   this.sea.set(x,water+.029,z)
   if(pulling){
     this.sea.x+=(deck.x+1.29-x)*c.reeled+.13*c.shake*Math.sin(t*13)
     this.sea.z+=(lane-z)*c.reeled+(.21+c.shake*.34)*Math.sin(t*3.64)
   }
   const aim=p==='aim'
   this.pick.visible=aim
   this.pick.position.copy(this.sea);this.pick.scale.setScalar(1+.072*Math.sin(c.time*6.4))
   this.shadow.visible=aim||waiting||pulling
   if(this.shadow.visible){
     const approach=waiting?clamp(1-t/c.wait):aim?.63:.05
     const dir=1.46+Math.sin(c.time*1.93)*1.16
     const theta=pulling?1.24+Math.sin(t*8)*.59:dir+Math.PI
     this.shadow.rotation.y=theta+.16*Math.sin(c.time*(pulling?16:7.7))
     this.shadow.position.copy(this.sea)
     this.shadow.position.x+=Math.sin(dir)*approach
     this.shadow.position.z+=Math.cos(dir)*approach
     this.shadow.position.y-=.012
     this.shadow.scale.setScalar(.81+.106*c.slot)
   }
   if((waiting||pulling||aim)&&(this.wiggle-=dt)<=0){
     this.wiggle=pulling?c.resist?.14:.29:aim?1.16:.68
     this.ripples.ring(this.sea,pulling?c.resist?.76:.41:aim?.86:.4)
   }
   if(view&&this.fish){
     const f=this.fish,root=f.root,watch=p==='watch'
     const release=watch?0:curve(t/1.16)
     const fly=watch?curve(t/.68):1
     const h=1.075+Math.sin(c.time*3.63)*.048
     const scale=(.838+c.slot*.057)*(.61+.61*fly-.5*release)
     root.scale.setScalar(scale)
     root.visible=watch||t<1.21
     root.position.set(deck.x+1.30+.74*fly+.884*release,
       T.MathUtils.lerp(water+.04,h,fly)-f.pivot*scale+.46*Math.sin(fly*Math.PI)-(h-water+.21)*release+.51*Math.sin(release*Math.PI),
       lane+.16*fly-.2*release)
     root.rotation.set(-.69+.39*fly+.84*release+.077*Math.sin(c.time*6),-1.008+.14*Math.cos(c.time*2.33)+release*Math.PI,.13-.25*fly)
     f.swim(c.time,watch?.37:.95)
     this.landing.set(deck.x+2.924,water,lane-.04)
   }
   this.ripples.tick(dt)
   this.rod.bend(pulling?.24+c.tension*1.8+c.shake*.37:g.hero.fishing!.flick*.61,c.crank,pulling?Math.sin(t*10)*c.shake:0)
   this.update()
 }
 after(a:Avatar){
   if(!this.root.visible)return
   const c=this.cast,t=c.age,p=c.phase,r=this.rod.root,point=this.float.position
   a.tip.getWorldPosition(r.position);a.tip.getWorldQuaternion(r.quaternion)
   this.rod.tip.getWorldPosition(this.tip)
   const casting=p==='cast',aim=p==='aim',idle=aim||casting&&t<.402
   this.thread.cord.visible=this.float.visible=idle||casting||p==='wait'||p==='bite'||p==='reel'
   if(idle){
    point.copy(this.tip);point.y-=.344+.183*this.stance.extend;point.z+=.076*Math.sin(c.time*4.2);point.x-=.09
    this.start.copy(point);this.flying=false
   }else if(casting){
    if(!this.flying){this.flying=true;if(!this.start.length())this.start.copy(this.tip)}
    const flight=clamp((t-.402)/.548)
    point.lerpVectors(this.start,this.sea,flight)
    point.y+=.975*4*flight*(1-flight)
   }else{
    point.copy(this.sea)
    point.y+=Math.sin(c.time*8.15)*.032+(p==='bite'?-.083+.042*Math.sin(t*23):p==='reel'?.061*Math.cos(t*16)*c.shake:0)
   }
   this.float.rotation.z=idle?.19*Math.cos(c.time*4.2):casting?Math.cos(t*5)*.87:p==='reel'?.41*c.shake:.093*Math.sin(c.time*6.6)
   this.end.copy(point);this.end.y+=.155
   if(this.fish&&(p==='watch'||p==='release'&&t<.38)){
     this.thread.cord.visible=true
     this.fish.mouth.getWorldPosition(this.end)
     if(p==='release')this.end.lerp(this.tip,curve(t/.38))
   }
   if(this.thread.cord.visible)this.thread.update(this.tip,this.end,idle?.016:casting?.176:p==='wait'?.178:.023,.027*Math.sin(c.time*3.11))
   if(!this.cue.hidden){
     const a=this.game.stage.screen(point.x,point.y+.4,point.z)
     this.cue.style.left=a.x+'px';this.cue.style.top=a.y+'px'
   }
 }
 dispose(){
   this.lost=true
   this.game.hero.fishing=undefined;this.game.stage.frameAnchor=undefined
   this.ripples.dispose();this.gauge.remove();this.cue.remove()
   disposeAll(this.root)
 }
}
