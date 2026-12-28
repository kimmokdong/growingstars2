import {Stage,crowd,sceneKey} from './stage'
import {Navigator,indoorRoute,nearestSpot,outside,place,explorePlaces,type Travel} from './navigation'
import {distance,heading} from './activities/life'
import {FieldSigns,Garden} from './activities/garden'
import {Effects,type Controls,type Intent} from './controls'
import {toast,who,activities,items,query,type Item,type Student,type Zone} from './data'
import type {Link} from './sync'
import type {SchoolSpot} from './school'
import type {Point,Landmark} from './town'
import type {Avatar} from './avatar'
export type Drive=ReturnType<Controls['read']>
export type Prize={item:Item;point?:string;photo?:string;kind?:0|1;fresh?:boolean}
export type Prompt={text:string;icon:string;spot?:SchoolSpot;place?:Landmark;item?:Item;id?:string}
export type GameUI={
 prompt:(p:Prompt|null)=>void
 room:(p:SchoolSpot)=>void
 frame:()=>void
 result:(r:Prize)=>void
 intro:(item:Item,location:string)=>void
 clear:()=>void
 sound:(s:string,x:number,y:number,z:number,color?:string)=>void
}
export interface Trial{
 span?:number
 hint:string
 action:string
 lock?:boolean
 speed?:number
 cooldown?:number
 data:Record<string,unknown>
 key:(intent:Intent,input:Drive)=>void
 tick:(dt:number,drive:Drive)=>void
 ground?:(x:number,z:number)=>boolean
 after?:(avatar:Avatar)=>void
 dispose:()=>void
}
export const fields:Partial<Record<Item,(g:Game)=>Trial>>={}
export class Game{
 nav=new Navigator()
 garden:Garden
 signs:FieldSigns
 busy=false
 playing=false
 private finishing=false
 private sentAt=0
 private sent=''
 private updateAt=0
 private portal=0
 private motion=0
 private clipTimer=0
 private afterTimer=0
 private request=0
 private lastWalk=0
 private current=''
 private announced=''
 private focus=''
 private stepCount=0
 private tooFar=0
 private visibilityWake=0
 private lastFrame=0
 private lastHud=0
 private isWalking=false
 private lookTimer=0
 private drive:Drive={x:0,z:0,speed:0,slow:false,follow:false}
 private award?:Prize
 controls!:Controls
 trial?:Trial
 prompt:Prompt|null=null
 paused=false
 editor=false
 progress=''
 onStarted=0
 constructor(readonly link:Link<Student>,readonly stage:Stage,readonly fx:Effects,readonly ui:GameUI){
  this.garden=new Garden(stage,fx,msg=>this.say(msg), (kind,photo)=>void this.finish({item:'life',kind,photo}))
  this.signs=new FieldSigns(stage)
  link.onMove=p=>{if(p.id!==this.me.id)this.stage.remotes.set(p.id,p)}
  link.onReopen=()=>{
   if(this.playing&&!this.me.online)void this.join()
   this.sent=''
  }
  window.addEventListener('focus',()=>{this.lastFrame=0;this.sent=''})
  document.addEventListener('visibilitychange',()=>{this.lastFrame=0;this.sent=''})
  if(query.has('qa')){
   Object.defineProperty(window,'__gs2',{value:{read:()=>this.inspect()},configurable:true})
  }
 }
 get s(){return this.link.state}
 get me(){return this.s.me}
 get zone(){return this.me.zone}
 get outdoors(){return this.stage.active==='town'}
 get hero(){return this.stage.hero}
 get active(){return this.me.activity?.item}
 get unlocked(){return this.playing&&!this.busy&&!this.paused&&!this.editor&&!this.finishing}
 inspect(){
  const h=this.hero,nav=this.nav,p=this.prompt
  return {playing:this.playing,zone:this.zone,mode:this.s.mode,at:this.stage.at,
   hero:{x:h.x,z:h.z,yaw:h.yaw,action:h.action,phase:h.phase,move:h.move,speed:h.speed,hp:h.hp,step:h.step,combo:h.combo,armed:h.armed,sit:this.me.sit},
   peers:[...this.stage.peers].map(([id,q])=>({id,x:q.avatar.root.position.x,z:q.avatar.root.position.z,yaw:q.avatar.root.rotation.y})),
   unlocked:this.unlocked,busy:this.busy,paused:this.paused,editor:this.editor,rev:this.s.rev,
   stats:this.stage.stats,prompt:p?.text,point:p?.place?.id,spot:p?.spot,nav:nav.option,path:nav.path.map(p=>({x:p.x,z:p.z})),goal:nav.target,trail:nav.clue,
   activity:this.active,meadow:this.active==='life'?this.garden.meadow.bugs:undefined,trial:this.trial?.data,bag:this.me.bag,photos:Object.keys(this.me.photos),shares:this.s.shares.length,display:this.me.display,look:this.me.look,role:this.me.role,checked:this.me.checked}
 }
 async join(look=this.stage.currentLook!,first=false){
  if(this.busy)return false
  this.busy=true
  try{
   if(!await this.link.send('join',{look}))return false
   if(first&&(this.me.zone!=='class'||this.me.sit))await this.link.send('home')
   if(outside(this.zone))await this.stage.readyTown()
   if(!this.me.online)return false
   this.stage.sync(this.s)
   this.stage.begin(this.zone,this.me.position)
   this.playing=true;this.current=''
   if(this.active)this.beginTrial()
   this.nav.set(this.s.mode==='free'?'life':'board')
   this.announce('등교했어요')
   this.fx.play('open')
   this.controls.clear()
   return true
  }catch(e){console.error(e);toast('교실을 다시 열어 주세요.');return false}
  finally{this.busy=false}
 }
 private announce(text:string){
   this.announced=text;this.onStarted=this.stage.time
 }
 get welcome(){return this.stage.time-this.onStarted<4.2?this.announced:''}
 sync(s:Student,old?:Student){
  const fresh=!!old&&s.epoch!==old.epoch
  if(fresh){
   this.playing=false;this.controls.clear();this.busy=this.paused=this.finishing=false
   this.endTrial()
   this.request++;this.sent='';this.stage.remotes.clear()
   this.nav.set('life');this.stage.sync(s);this.stage.title()
   return
  }
  const seatChange=this.stage.sync(s)
  if(!this.playing||!old)return
  const landed=old.me.returnNo!==s.me.returnNo
  const moved=sceneKey(old.me.zone)!==sceneKey(s.me.zone)
  const was=old.me.activity
  if(s.me.activity?.id!==was?.id){
   this.endTrial()
   if(s.me.activity)this.beginTrial()
   else if(was&&!this.finishing){
    if(!s.enabled[was.item])toast(activities[was.item]+'을 선생님이 닫았어요.')
    this.controls.clear()
   }
  }
  if(landed||moved||seatChange){
    this.controls.clear();this.nav.reset();this.nav.chosen='';this.sent=''
    if(!this.editor&&(landed||seatChange&&s.me.zone==='class'))this.ui.clear()
    if(landed){
     this.busy=false;this.finishing=false;this.award=undefined;this.request++
     this.stage.enter('class',-1)
     this.nav.set(s.mode==='lesson'?'board':'life')
     this.announce(s.mode==='lesson'?'수업 준비':'내 책상')
     this.fx.play('open')
    }else if(moved){
     if(outside(s.me.zone)&&!this.stage.town){
      this.busy=true
      this.stage.readyTown().then(()=>{
       if(outside(this.zone)){this.stage.enter(this.zone,this.portal);this.followRemote()}
       this.busy=false
      }).catch(()=>void this.link.send('home'))
     }else this.stage.enter(s.me.zone,this.portal)
     this.fx.play('open')
     if(this.nav.option==='entrance'&&s.me.zone==='class')this.nav.set('desk')
     this.portal=s.me.zone==='hall'?2:0
    }else if(this.zone==='class'){
     this.announce('새 자리 · '+(this.stage.at+1)+'번')
     toast('내 자리와 전시품을 옮겼어요.')
    }
    this.prompt=null
  }
  if(old.mode!==s.mode){
    if(s.mode==='free'&&this.nav.option==='board')this.nav.set('life')
    if(s.mode==='recall'){this.fx.play('alert');this.controls.clear()}
    this.nav.reset()
  }
  if(!this.active&&s.me.zone==='class'&&old.me.sit!==s.me.sit)this.nav.reset()
  if(this.nav.option in s.enabled&&!s.enabled[this.nav.option as Item]&&!this.active)this.nav.set('none')
 }
 private followRemote(){
  if(this.me.position)this.hero.place(this.me.position,this.me.position.yaw)
 }
 private beginTrial(){
  const act=this.me.activity
  if(!act||this.current===act.id)return
  this.current=act.id;this.onStarted=this.stage.time;this.controls.clear()
  this.hero.stop();this.nav.reset()
  if(act.item==='life')this.garden.open()
  else if(fields[act.item])this.trial=fields[act.item]!(this)
 }
 private endTrial(){
  this.trial?.dispose();this.trial=undefined
  this.garden.closeNet()
  this.current='';this.hero.armed=false;this.hero.stop();this.hero.y=0;this.hero.hp=100
  this.stage.sparks.clear()
  this.progress='';this.tooFar=0;this.lookTimer=0
 }
 async enterActivity(item:Item,point?:string){
  if(this.busy||this.active||!this.outdoors)return
  if(this.zone!=='town'){toast('교문 밖에서 시작할 수 있어요.');return}
  this.busy=true;this.controls.clear()
  try{
   if(!await this.link.send('start',{item})||this.active!==item)return
   this.ui.clear()
   this.fx.play('open')
   if(item==='explore'&&point)this.photograph(point)
  }finally{this.busy=false}
 }
 private photograph(id:string){
  const p=place(id)
  if(distance(p,this.hero)>p.radius||this.finishing||this.lookTimer>0)return
  this.hero.pointAt(p.photo??p)
  this.hero.play('tool',.56);this.lookTimer=.31;this.focus=id
 }
 async finish(prize:Prize){
   if(this.finishing||this.active!==prize.item||!this.me.activity)return
   const run=this.me.activity.id,v=++this.request
   this.finishing=true;this.controls.clear()
   const fresh=!this.me.bag.includes(prize.item)
   const ok=await this.link.send('finish',{run,...(prize.item==='explore'?{point:prize.point,photo:prize.photo}:{})})
   if(v!==this.request)return
   if(!ok||!this.me.bag.includes(prize.item)||this.me.activity){
     this.finishing=false
     if(this.me.activity?.id===run&&prize.item==='life')this.garden.open()
     return
   }
   this.hero.play('happy',.88)
   this.stage.sparks.burst(this.hero,.88,'gold',36)
   this.fx.play('catch')
   this.nav.set(prize.item==='explore'?'explore':'entrance')
   this.award={...prize,fresh}
   this.afterTimer=.82
 }
 async cancel(home=false){
  if(this.busy)return
  this.controls.clear();this.busy=true;this.request++
  try{
    const run=this.me.activity?.id
    if(home)await this.link.send('home')
    else{
     if(run)await this.link.send('cancel',{run})
     this.ui.clear()
    }
  }finally{this.busy=false}
 }
 async portalTo(zone:Zone,index=0){
   if(this.busy||this.active)return
   if(this.s.mode!=='free'&&(zone==='yard'&&this.zone==='hall'||zone==='hall'&&this.zone==='class')){
    toast('지금은 교실에서 수업을 준비해요.');return
   }
   this.controls.clear();this.busy=true
   const id=++this.request
   try{
     const last=this.zone
     this.portal=index
     if(zone==='yard'){
      this.progress='동네를 불러오고 있어요.'
      await this.stage.readyTown()
     }
     if(this.request!==id||this.zone!==last)return
     await this.link.send('zone',{zone})
   }catch(e){console.error(e);toast('동네를 여는 중에 문제가 생겼어요. 다시 시도해 주세요.')}
   finally{this.progress='';this.busy=false}
 }
 private crossing=false
 private crossingCheck(){
  if(this.active||this.crossing||!this.stage.town||!this.outdoors||this.busy)return
  const yard=this.stage.town.inYard(this.hero)
  const newZone=yard?'yard':'town'
  if(newZone===this.zone)return
  if(!yard&&this.s.mode!=='free')return
  this.crossing=true
  void this.link.send('zone',{zone:newZone},true).finally(()=>{this.crossing=false})
 }
 say(msg:string){toast(msg,1700)}
 float(msg:string,p:Point=this.hero,color='#fff6a0',y=1.64){this.ui.sound(msg,p.x,y,p.z,color)}
 choose(target:Travel){
  this.nav.set(target)
  this.ui.clear();this.controls.clear()
  if(target==='desk'&&this.me.sit)return
  if(this.me.sit)void this.link.send('sit',{value:false})
  this.fx.play('tap')
 }
 private target(){
  if(this.active||this.me.sit||this.busy||this.finishing){this.nav.reset();return}
  const st=this.stage
  if(st.active==='town'&&st.town){
   const d=this.nav.outdoor(this.hero,this.s,st.town)
   this.nav.update(st.time,this.hero,d,st.town.route)
  }else if(st.school){
   const d=this.nav.indoor(st.active as Zone,st.school.spots,this.hero,st.currentSeat.stand,this.s)
   this.nav.update(st.time,this.hero,d,(from,to)=>indoorRoute(st.school!,from,to))
  }
 }
 private context():Prompt|null{
  if(this.busy||this.finishing)return null
  const h=this.hero,st=this.stage
  if(st.active!=='town'){
    // 24번은 뒷문, 19번은 전시대와 가깝다. 내 의자 옆에 정확히 선 동안만 내 책상을 우선한다.
    const besideMe=st.active==='class'&&distance(h,st.currentSeat.stand)<.225
    const spot=this.me.sit||besideMe?st.school?.spots.find(p=>p.kind==='desk'&&p.index===st.at):nearestSpot(st.school?.spots??[],h,h.yaw,st.at)
    if(!spot)return null
    const text=spot.kind==='desk'&&spot.index===st.at?'내 책상':spot.label
    return {spot,text,icon:({desk:'desk',shelf:'album',mirror:'student',door:'door',yard:'sun',board:'board'})[spot.kind]}
  }
  const photo=explorePlaces.find(q=>distance(q,h)<=q.radius)
  if(this.active==='life')return {text:this.garden.prompt,icon:'leaf',item:'life'}
  if(this.trial)return this.trial.action?{text:this.trial.action,icon:'star',item:this.active}:null
  if(this.active==='explore')return photo?{text:'풍경 기록',icon:'camera',place:photo,item:'explore'}:null
  if(distance(place('entrance'),h)<1.65)return {text:'현관으로',icon:'door',id:'entrance'}
  if(this.zone!=='town'||this.s.mode!=='free')return null
  for(const act of ['life','quest','battle'] as Item[]){
   const mark=place(act)
   if(distance(mark,h)<(act==='life'?4.02:2.82)&&this.s.enabled[act])return {text:activities[act],icon:act==='life'?'leaf':act==='quest'?'badge':'shield',place:mark,item:act}
  }
  if(photo&&this.s.enabled.explore)return {text:this.me.photos[photo.id]?'다시 촬영':'풍경 기록',icon:'camera',place:photo,item:'explore'}
  return null
 }
 intent(action:Intent){
   if(!this.unlocked)return
   if(this.trial){this.trial.key(action,this.controls.read());return}
   if(action!=='interact')return
   const p=this.context()
   if(!p)return
   const o=p.spot
   if(o){
    if(o.kind==='door'){void this.portalTo(this.zone==='class'?'hall':'class',o.index);return}
    if(o.kind==='yard'){void this.portalTo('yard');return}
    this.ui.room(o);return
   }
   if(p.id==='entrance'){void this.portalTo('hall',2);return}
   if(this.active==='life'){this.garden.tryCatch();return}
   if(p.item==='explore'&&p.place){
    if(this.active==='explore')this.photograph(p.place.id)
    else void this.enterActivity('explore',p.place.id)
    return
   }
   if(p.item==='life'){void this.enterActivity('life');return}
   if(p.item)this.ui.intro(p.item,p.place?.name??'')
 }
 private walk(dt:number,input:Drive){
  const h=this.hero,start={x:h.x,z:h.z}
  this.trial?.tick(dt,input)
  let moving=input.speed>0,dx=input.x,dz=input.z
  const locked=this.garden.locked||this.trial?.lock||this.finishing||this.lookTimer>0
  const goal=input.follow&&!moving&&!locked?this.nav.path[0]:undefined
  let speed=input.speed
  if(goal){
    const d=distance(h,goal)||1
    dx=(goal.x-h.x)/d;dz=(goal.z-h.z)/d;moving=true;speed=1
  }
  if(!locked&&moving&&!this.me.sit){
   h.yaw=Math.atan2(dx,dz)
   const max=this.trial?.speed??(input.slow?1.38:this.active==='life'?1.88:this.outdoors?5.32:3.15)
   const amount=Math.min(goal?distance(h,goal):Infinity,max*speed*dt)
   this.stage.move(dx*amount,dz*amount,this.trial?.ground)
   if(goal){this.nav.advance(h);this.nav.step(dt,distance(h,start))}
  }
  const delta=distance(h,start)
  h.gait(dt,delta)
  if(Math.floor(h.step*2)!==this.lastWalk&&delta>0&&!h.live&&!this.me.sit){this.lastWalk=Math.floor(h.step*2);this.fx.play('step')}
 }
 private transmit(){
   if(!this.playing||this.busy)return
   const h=this.hero,t=this.stage.time
   if(t-this.sentAt<.092)return
   const move=h.speed>.1,other=this.s.seats.some(p=>p.online&&!p.simulation&&p.id!==who)
   const key=[this.zone,h.x.toFixed(2),h.z.toFixed(2),h.yaw.toFixed(2),move].join(',')
   if(this.sent===key&&(!other||t-this.sentAt<1.25))return
   this.sentAt=t;this.sent=key
   this.link.position({x:h.x,z:h.z,yaw:h.yaw,move,zone:this.zone})
 }
 loop=()=>{
   requestAnimationFrame(this.loop)
   const now=performance.now()
   if(this.editor||document.hidden||this.stage.forceStop){this.lastFrame=0;return}
   const dt=this.lastFrame?Math.min(.071,(now-this.lastFrame)*.001):1/60;this.lastFrame=now
   const stage=this.stage,h=this.hero
   stage.time+=dt
   if(this.playing){
    if(!this.paused&&!this.busy){
     h.update(dt)
     if(this.finishing&&this.award){
       if((this.afterTimer-=dt)<=0){
        const prize=this.award;this.award=undefined;this.finishing=false;this.ui.result(prize)
       }
     }
     if(this.unlocked){
      this.target()
      const drive=this.controls.read();this.drive=drive
      this.walk(dt,drive)
      this.crossingCheck()
      if(this.active==='life'&&distance(h,place('life'))>7.4&&!this.garden.locked){void this.cancel();toast('꽃밭을 벗어나 관찰을 마쳤어요.')}
      if(this.lookTimer>0&&(this.lookTimer-=dt)<=0){
       this.fx.play('shutter')
       const photo=stage.snapshot(this.focus)
       void this.finish({item:'explore',point:this.focus,photo})
      }
      this.garden.tick(dt)
      this.signs.tick(stage)
     }
     this.transmit()
    }
    this.prompt=this.context()
    this.ui.prompt(this.prompt)
   }
   stage.draw(this.paused?0:dt,this.nav,this.trial?.span,()=>this.trial?.after?.(stage.avatar))
   if(this.playing)this.ui.frame()
 }
}
