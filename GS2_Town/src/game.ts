import {sceneMusic} from './sound.ts'
import {Stage,crowd,sceneKey} from './stage'
import {Navigator,indoorRoute,nearestSpot,place,explorePlaces,badges,stops,forActivity,closedGoal,type Travel} from './navigation'
import {closedPlace} from './districtGuide'
import {distance,heading} from './activities/life'
import {Roaming} from './roaming'
import {CourseField,courseStart} from './activities/course-field'
import {fishingDeck,starsRoom} from './town/map'
import {atSchoolDoor} from './town/pilotSchoolPlan.ts'
import {deckKey} from './field/shared/outings.ts'
import {screenSide} from './town/compass'
import {wakeReason} from './field/shared/traffic'
import {nearestCrossing} from './town/crossings'
import {Effects,type Controls,type Intent} from './controls'
import {atPlotSite} from './field/shared/plotSites.ts'
import {toast,who,activities,items,query,type Item,type Student,type Zone,type FieldAction} from './data'
import type {Link} from './sync'
import {sameZone} from './field/shared/people.ts'
import type {SchoolSpot} from './school'
import type {Point,Landmark} from './town'
import type {Avatar} from './avatar'
import {FieldPlay,type FieldModule} from './field'
import {started} from './field/motion'
const fieldZones=new Set<string>(['tag','puzzle'])
export type Drive=ReturnType<Controls['read']>
export type Prize={item:Item;point?:string;photo?:string;fresh?:boolean;arena?:string;flawless?:boolean;seconds?:number;dodges?:number;retries?:number;fish?:string;length?:number;pool?:number;bait?:number;waterway?:string}
export type Prompt={text:string;icon:string;spot?:SchoolSpot;place?:Landmark;item?:Item;id?:string;module?:FieldModule;point?:Point}
export type GameUI={
 plot?:()=>void
 prompt:(p:Prompt|null)=>void
 room:(p:SchoolSpot)=>void
 flora?:()=>void
 frame:()=>void
 result:(r:Prize)=>void
 
 shuttle:(from:string)=>void
 lake?:(site:string)=>void
 see?:(id:string)=>void
 clear:()=>void
 sound:(s:string,x:number,y:number,z:number,color?:string)=>void
}
export interface Trial{
 rhythmStage?:boolean
 victory?:number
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
 readonly field:FieldPlay
 private action?:FieldAction
 courseField:CourseField
 private curb?:NonNullable<ReturnType<typeof nearestCrossing>>
 private curbUntil=0
 private curbCheck=0
 private crossingPoint?:Point
 private routeCheck?:Stage['routeClosed']
 private leaving=false
 get roadTip(){
   const traffic=this.stage.town?.traffic
   if(traffic&&this.outdoors){
    const message=traffic.tip(this.hero.x,this.hero.z)
    if(message)return message
   }
   if(this.crossingPoint)return '흰 띠를 따라 반대편 보도까지 걸어요.'
   if(!this.curb||this.stage.time>this.curbUntil)return ''
   const {from}=this.curb,dx=from[0]-this.hero.x,dz=from[1]-this.hero.z
   const side=screenSide(dx,dz,this.stage.viewDirection)
   return '횡단보도까지 '+side+' '+Math.ceil(Math.hypot(dx,dz))+' m'
 }
 roaming:Roaming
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
 galleryGoal=''
 private stepCount=0
 private tooFar=0
 private visibilityWake=0
 private lastFrame=0
 private loadingFrame=0
 private lastHud=0
 private isWalking=false
 private lookTimer=0
 private drive:Drive={x:0,z:0,speed:0,slow:false,follow:false}
 private award?:Prize
 private retry?:{run:string;prize:Prize}
 get retrying(){return !!this.retry}
 get sending(){return this.finishing}
 controls!:Controls
 trial?:Trial
 prompt:Prompt|null=null
 paused=false
 editor=false
 observing=false
 soundPanel=''
 progress=''
 onStarted=0
 constructor(readonly link:Link<Student>,readonly stage:Stage,readonly fx:Effects,readonly ui:GameUI){
  this.courseField=new CourseField(stage)
  this.roaming=new Roaming(stage)
  if(link.state.layoutRev!==undefined)stage.loadGround(link.fieldLayout())
  this.field=new FieldPlay(this)
  stage.serverNow=()=>link.now()
  stage.trafficClock=()=>link.traffic
  this.hero.onPlay=()=>{
   this.action=started(this.hero.action,link.now(),this.hero.combo)
   if(this.action)this.transmit(true)
  }
  link.onMove=p=>{
   if(p.id===this.me.id||!sameZone(p.zone,this.zone))return
   const old=this.stage.remotes.get(p.id)
   if(old?.zone===p.zone&&old.act&&(!p.act||p.act.at<old.act.at))p.act=old.act
   this.stage.remotes.set(p.id,p)
  }
  link.onGesture=g=>{
    if(this.playing&&this.me.online&&!this.active&&this.zone===g.zone&&this.s.epoch===g.epoch&&this.s.mode==='free'&&link.now()-g.ts<2400){
     this.stage.greet(g.id,g.kind)
     const friend=this.stage.remotes.get(g.id)
     if(g.id===this.me.id||friend&&distance(friend,this.hero)<7)this.fx.play('hello')
    }
  }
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
  return {playing:this.playing,zone:this.zone,mode:this.s.mode,at:this.stage.at,northUp:this.stage.viewDirection.az===0,
   puzzle:this.field.modules.puzzle.inspect(),
   tag:this.field.modules.tag.inspect(),
   transfers:this.stage.transfers,townProgress:this.stage.townProgress,retrying:this.retrying,season:this.s.season,station:this.galleryGoal,lens:this.stage.galleryFocus?.id,feature:this.me.featured,origin:this.me.galleryFrom,
   greetings:[...this.stage.greetings].map(([id,g])=>({id,kind:g.kind,answer:g.answer})),
    field:{courseStart,neighborhood:this.field.modules.neighborhood.inspect?.(),foes:this.field.modules.foes.inspect?.(),finder:this.field.modules.finder.inspect?.(),roaming:this.roaming.data,crossing:this.crossingPoint,road:this.roadTip,anchor:!!this.stage.frameAnchor,
     litter:{visible:this.s.field?.litter?.visible??[],bag:this.me.field?.litter?.bag??[],total:this.s.field?.litter?.total??0}},
    hero:{x:h.x,z:h.z,yaw:h.yaw,action:h.action,phase:h.phase,move:h.move,speed:h.speed,hp:h.hp,step:h.step,combo:h.combo,armed:h.armed,sit:this.me.sit},
   peers:[...this.stage.peers].map(([id,q])=>({id,x:q.avatar.root.position.x,z:q.avatar.root.position.z,yaw:q.avatar.root.rotation.y})),
   unlocked:this.unlocked,busy:this.busy,paused:this.paused,editor:this.editor,rev:this.s.rev,
   stats:this.stage.stats,prompt:p?.text,point:p?.place?.id,spot:p?.spot,nav:nav.option,path:nav.path.map(p=>({x:p.x,z:p.z})),goal:nav.target,trail:nav.clue,
   bugs:this.field.modules.bugs.inspect?.(),box:this.me.field?.bugs?.box??[],terrarium:this.s.field?.terrarium,tool:this.field.tool,
   activity:this.active,site:this.me.activity?.site,from:nav.busFrom?.id,to:nav.busTo?.id,onFoot:nav.onFoot,catchBook:this.me.catchBook,battleLog:this.me.battleLog,trial:this.trial?.data,bag:this.me.bag,photos:Object.keys(this.me.photos),shares:this.s.shares.length,display:this.me.display,look:this.me.look,role:this.me.role,checked:this.me.checked}
 }
 async join(look=this.stage.currentLook!,first=false){
  if(this.busy)return false
  this.busy=true
  try{
   if(!await this.link.send('join',{look}))return false
   if(first&&this.me.zone!=='tag'&&(this.me.zone!=='class'||this.me.sit))await this.link.send('home')
   if(sceneKey(this.zone)==='town')await this.stage.readyTown()
   if(!this.me.online)return false
   this.stage.sync(this.s)
   this.stage.begin(this.zone,this.me.position)
   this.playing=true;this.current=''
   this.field.refresh()
   if(this.active)this.beginTrial()
   this.nav.set(this.zone==='gallery'?'none':this.s.mode==='free'?'life':'board')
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
 stopPlaying(s:Student){
  this.playing=false;this.controls.clear();this.busy=this.paused=this.finishing=false
  this.endTrial()
  this.field.clear();this.field.refresh()
  this.roaming.dispose();this.clearCrossing()
  this.award=undefined;this.retry=undefined;this.prompt=null;this.galleryGoal='';this.stage.greetings.clear()
  this.request++;this.sent='';this.stage.remotes.clear()
  this.nav.set('life');this.stage.sync(s);this.stage.title()
 }
 sync(s:Student,old?:Student){
  this.field.sync(s,old)
  const fresh=!!old&&s.epoch!==old.epoch
  if(old&&s.layoutRev!==undefined&&(fresh||old.layoutRev!==s.layoutRev))this.stage.loadGround(this.link.fieldLayout())
  if(fresh){this.stopPlaying(s);return}
  const seatChange=this.stage.sync(s)
  if(!this.playing||!old)return
  const landed=old.me.returnNo!==s.me.returnNo
  if((old.closedDistricts?.join(',')??'')!==(s.closedDistricts?.join(',')??'')){
    const closed=this.nav.districtsChanged(s)
    this.clearCrossing()
    this.prompt=null
    if(closed&&!landed)this.say(closed.name+' 구역이 닫혀 길 안내를 멈췄어요.')
  }
  const warped=old.me.warp!==s.me.warp
  const moved=sceneKey(old.me.zone)!==sceneKey(s.me.zone)||warped&&s.me.zone!==old.me.zone
  // 새로 들어온 친구가 정지 중인 학생을 임시 위치에서 보는 시간을 줄인다.
  if(!moved&&s.seats.some((p,i)=>p.online&&!p.simulation&&p.id!==s.me.id&&p.zone&&sameZone(p.zone,s.me.zone)&&
    (!old.seats[i]?.online||old.seats[i]?.zone!==p.zone)))this.sent=''
  const was=old.me.activity
  if(this.trial?.victory!==undefined&&(landed||moved||!s.enabled.battle))this.endTrial()
  if(s.me.activity?.id!==was?.id){
   const late=this.retry
   this.retry=undefined
   // 먼저 기록된 승리와 연출을 분리한다. 교실 복귀 시 전투 잔상도 지운다.
   const keepEffect=!landed&&!moved&&!s.me.activity&&was?.item==='battle'&&s.enabled.battle&&this.finishing&&!!this.trial?.victory&&s.me.completedRun===was.id
   if(!keepEffect)this.endTrial()
   if(late&&s.me.completedRun===late.run&&!landed&&!moved)this.prepareReward(late.prize)
   if(s.me.activity)this.beginTrial()
   else if(was&&!this.finishing){
    if(!s.enabled[was.item])toast(activities[was.item]+'을 선생님이 닫았어요.')
    if(!this.leaving)this.controls.clear()
   }
  }
  if(landed||moved||seatChange||warped){
   this.clearCrossing()
    this.controls.clear();this.nav.reset();this.nav.chosen='';this.sent=''
    if(landed||moved&&(s.me.zone==='gallery'||old.me.zone==='gallery')){
      this.galleryGoal='';this.nav.set('none');this.ui.clear()
    }
    if(!this.editor&&(landed||seatChange&&s.me.zone==='class'))this.ui.clear()
    if(landed){
     this.busy=false;this.finishing=false;this.award=undefined;this.retry=undefined;this.request++
     this.stage.enter('class',-1)
     if(s.me.latest===wakeReason){
      this.stage.wakeAt=this.stage.time
      const veil=document.createElement('div')
      veil.style.cssText='position:fixed;inset:0;background:#163a42;pointer-events:none;z-index:250'
      document.body.append(veil)
      veil.animate([{opacity:1},{opacity:1,offset:.28},{opacity:0}],{duration:1250,fill:'forwards'}).finished.then(()=>veil.remove())
      window.setTimeout(()=>toast('교실에서 눈을 떴어요. 횡단보도에서 초록불과 차가 멈춘 걸 확인해요.',5200),860)
     }
     this.nav.set(s.mode==='lesson'?'board':'life')
     this.announce(s.mode==='lesson'?'수업 준비':'내 책상')
     this.fx.play('open')
    }else if(moved){
     if(sceneKey(s.me.zone)==='town'&&!this.stage.town){
      this.busy=true
      this.stage.readyTown().then(()=>{
       if(sceneKey(this.zone)==='town'){this.stage.enter(this.zone,this.portal);this.followRemote()}
       this.busy=false
      }).catch(()=>void this.link.send('home'))
     }else this.stage.enter(s.me.zone,this.portal)
     this.fx.play(!warped&&(s.me.zone==='hall'||old.me.zone==='hall')?'door':'open')
     if(this.nav.option==='entrance'&&s.me.zone==='class')this.nav.set('desk')
     if(s.me.zone==='gym'||s.me.zone==='lab')this.nav.set('none')
     this.portal=s.me.zone==='hall'?2:0
    }else if(this.zone==='class'&&!warped){
     this.announce('새 자리 · '+(this.stage.at+1)+'번')
     toast('내 자리와 전시품을 옮겼어요.')
    }
    if(warped&&!landed){
      this.request++
      this.busy=sceneKey(s.me.zone)==='town'&&!this.stage.town
      this.finishing=false;this.retry=undefined;this.award=undefined
      this.hero.stop()
      this.stage.refocus()
      this.followRemote()
      this.sentAt=0
    }
    if((warped||landed)&&(s.me.latest.includes('옮겼어요')||s.me.latest.includes('구역이 닫혀'))&&(s.me.latest!==old.me.latest||s.layoutRev!==old.layoutRev))toast(s.me.latest)
    this.prompt=null
  }
  if(old.mode!==s.mode){
    this.clearCrossing()
    if(s.mode==='free'&&this.nav.option==='board')this.nav.set('life')
    if(s.mode==='recall'){
      this.fx.play('notice');this.controls.clear()
      if(this.zone==='gallery'){this.ui.clear();this.galleryGoal='exit'}
    }
    this.nav.reset()
  }
  if(!this.active&&s.me.zone==='class'&&old.me.sit!==s.me.sit)this.nav.reset()
  const type=forActivity(this.nav.option)
  if(type&&!s.enabled[type]&&!this.active)this.nav.set('none')
 }
 private followRemote(){
  if(this.me.position)this.hero.place(this.me.position,this.me.position.yaw)
 }
 private beginTrial(){
  const act=this.me.activity
  if(!act||act.site==='paths'||this.current===act.id)return
  this.current=act.id;this.onStarted=this.stage.time;this.clearCrossing()
  if(act.item!=='battle')this.controls.clear()
  this.hero.stop();this.nav.reset()
  if(fields[act.item])this.trial=fields[act.item]!(this)
 }
 private endTrial(){
  this.trial?.dispose();this.trial=undefined
  this.current='';this.hero.armed=false;this.hero.stop();this.hero.y=0;this.hero.hp=100
  this.stage.sparks.clear()
  this.progress='';this.tooFar=0;this.lookTimer=0
 }
 async enterActivity(item:Item,point?:string,first?:Intent){
  if(this.busy||this.active||!this.outdoors||item==='life')return
  if(this.zone!=='town'){toast('교문 밖에서 시작할 수 있어요.');return}
  const drive=this.controls.read(this.stage.viewDirection)
  this.busy=true
  if(item!=='battle')this.controls.clear()
  try{
   if(this.s.persistent&&(item==='fish'||item==='battle')){
    const {x,z,yaw}=this.hero
    await this.link.position({x,z,yaw,zone:'town',move:false,tool:this.field.tool})
   }
   if(!await this.link.send('start',{item,site:point})||this.active!==item||point&&point!==this.me.activity?.site)return
   if(this.paused)this.ui.clear()
   if(item==='battle'&&this.trial)this.trial.key(first??'attack',drive)
   else this.fx.play('open')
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
   this.finishing=true;this.retry=undefined
   const fresh=!this.me.bag.includes(prize.item)
   const {item,photo,point,arena,seconds,flawless,retries,dodges,fish,length}=prize
   const recorded=item==='explore'?{point,photo}:item==='fish'?{fish,length,pool:prize.pool,bait:prize.bait,waterway:prize.waterway}:arena?{arena,seconds,flawless,dodges,retries}:{}
   // 응답보다 먼저 상태가 도착할 수 있다. 같은 활동을 다시 보내도 기록은 1건이다.
   for(const delay of [0,350,1000]){
    if(delay)await new Promise(resolve=>setTimeout(resolve,delay))
    if(v!==this.request)return
    if(this.me.activity?.id!==run||this.me.completedRun===run)break
    if(await this.link.send('finish',{run,...recorded},true,run+'-end'))break
   }
   if(v!==this.request)return
   if(this.me.completedRun!==run){
    this.finishing=false
    if(this.me.activity?.id===run){
     this.retry={run,prize:{...prize,fresh}}
     toast('연결을 확인하고 활동 기록을 다시 보내 주세요.')
    }else if(this.trial?.victory!==undefined)this.endTrial()
    return
   }
   this.prepareReward({...prize,fresh})
 }
 private prepareReward(prize:Prize){
   if(prize.arena)this.roaming.cooldown(prize.arena,this.stage.time)
   // 길 안내를 직접 고른 아이만 다음 풍경을 찾는다. 채집 후에도 현장에 머문다.
   if(forActivity(this.nav.option)===prize.item)this.nav.set(prize.item==='explore'?'explore':'none')
   this.finishing=true;this.award=prize
   this.afterTimer=-1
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
   if(this.s.mode!=='free'&&(zone==='gallery'||zone==='gym'||zone==='lab'||zone==='yard'&&this.zone==='hall'||zone==='hall'&&this.zone==='class')){
    toast('지금은 교실에서 수업을 준비해요.');return
   }
   this.controls.clear();this.busy=true
   const id=++this.request
   try{
     const last=this.zone
     this.portal=index
     if(zone==='yard'||zone==='town'&&!this.stage.town){
      if(!this.stage.town)this.progress='동네를 준비하고 있어요'
      await this.stage.readyTown()
     }
     if(this.request!==id||this.zone!==last)return
     await this.link.send('zone',{zone})
   }catch(e){console.error(e);toast('동네를 여는 중에 문제가 생겼어요. 다시 시도해 주세요.')}
   finally{this.progress='';this.busy=false}
 }
 private crossing=false
 private trafficFollow=false
 private crossingCheck(){
  if(this.active||this.crossing||!this.stage.town||!this.outdoors||this.busy||fieldZones.has(this.zone))return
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
  const closed=closedGoal(this.s,target)
  if(closed){this.say(closed.name+' 구역은 지금 닫혀 있어요.');return}
  this.clearCrossing()
  // 같은 장소라도 목적지를 다시 고르면 Tab으로 고정해 둔 이전 행동을 해제한다.
  this.field.targets.clear()
  if(this.zone==='gallery'){
    this.galleryGoal=this.stage.gallery?.spots.some(p=>p.id===target)?target:'exit'
    this.nav.set('none')
  }else this.nav.set(target)
  this.ui.clear();this.controls.clear()
  if(target==='desk'&&this.me.sit)return
  if(this.me.sit)void this.link.send('sit',{value:false})
  this.fx.play('select')
 }
 ride(from:string,id:string){
   const here=stops.find(p=>p.id===from),there=stops.find(p=>p.id===id)
   if(!here||!there||here===there||this.busy||this.active||this.s.mode!=='free'||this.zone!=='town'||distance(here,this.hero)>here.radius)return
   if(closedPlace(this.s,here)||closedPlace(this.s,there)){toast('지금은 닫힌 정류장이에요.');return}
   if(!this.stage.can(there.x,there.z)){toast('도착할 정류장을 다시 확인해 주세요.');return}
   const route=this.nav.busTo?.id===id?this.nav.option:'none'
   this.ui.clear();this.controls.clear();this.nav.set(route)
   this.hero.stop();this.stage.arrive(there,there.face??Math.PI*.25)
   this.stage.refocus();this.stage.sparks.clear();this.sent='';this.sentAt=0
   this.prompt=null;this.announce(there.name+' 정류장')
   this.fx.play('arrival')
   this.stage.town?.tick(this.stage.time,this.hero,this.stage.viewDirection)
   this.transmit()
 }
 private clearCrossing(){
   this.curb=undefined;this.crossingPoint=undefined;this.curbUntil=0;this.curbCheck=0
 }
 private openCrossing(near:ReturnType<typeof nearestCrossing>){
   const closed=this.stage.routeClosed
   if(!near||!closed)return near
   if(!closed(...near.from,.2)&&!closed(...near.to,.2))return near
 }
 private curbHint(start:Point,dx:number,dz:number,dt:number){
   const town=this.stage.town,t=this.stage.time
   if(!town||this.active||this.zone!=='town'||this.s.mode!=='free'||this.crossingPoint||t<this.curbCheck)return
   this.curbCheck=t+.16
   if(!town.roadAt(start.x+dx*(.48+dt),start.z+dz*(.48+dt)))return
   const near=this.openCrossing(nearestCrossing(start.x,start.z,town.crossings))
   if(!near)return
   this.curb=near;this.curbUntil=t+3.6
 }
 private async leaveField(){
   if(this.busy||this.finishing||this.leaving||!this.me.activity||this.retry)return
   const run=this.me.activity.id
   this.leaving=true
   this.nav.set('none')
   try{
     if(await this.link.send('cancel',{run})&&!this.active&&this.outdoors&&this.s.mode==='free')this.say('활동 장소에서 멀어져 산책을 이어가요.')
   }finally{this.leaving=false}
 }
 private target(){
  if(this.active||this.me.sit||this.busy||this.finishing){this.nav.reset();return}
  if(fieldZones.has(this.zone)){this.nav.reset();return}
  const st=this.stage
  if(st.active==='town'&&st.town){
   if(this.routeCheck!==st.routeClosed){
     const bin=this.nav.target?.key==='litter'?this.nav.target:null
     this.nav.reset();this.routeCheck=st.routeClosed
     this.nav.target=bin
   }
   if(this.crossingPoint&&distance(this.hero,this.crossingPoint)<.46){
     this.clearCrossing();this.nav.reset();this.fx.play('arrival')
   }
   const bin=this.nav.target?.key==='litter'?this.nav.target:null
   const d=this.crossingPoint?{...this.crossingPoint,label:'횡단보도 건너기',key:'cross',range:.4}:bin??this.nav.outdoor(this.hero,this.s,st.town)
   if(d?.key==='quest')Object.assign(d,courseStart,{range:.43})
   this.nav.update(st.time,this.hero,d,(a,b)=>st.town!.route(a,b,st.routeClosed))
   if(this.crossingPoint&&!this.nav.path.length){
     this.clearCrossing();this.nav.reset();this.say('길이 막혀 있어요. 보도 안쪽에서 다시 안내를 받아요.')
   }else if(st.routeClosed&&d&&!this.nav.path.length&&distance(this.hero,d)>d.range){
     const walk=this.nav.onFoot
     this.nav.set(walk?this.nav.option:'none')
     this.say(walk?'걸어서 이어지는 길이 없어요. 셔틀로 안내할게요.':'지금은 열린 길이 없어요. 지도에서 다른 목적지를 골라요.')
   }
  }else if(st.gallery){
   const spot=st.gallery.spots.find(p=>p.id===this.galleryGoal)
   const dest=spot?{...spot.stand,key:spot.id,label:spot.label,range:.162}:null
   this.nav.update(st.time,this.hero,dest,(a,b)=>indoorRoute(st.gallery!,a,b))
  }else if(st.school){
   const d=this.nav.indoor(st.active as Zone,st.school.spots,this.hero,st.currentSeat.stand,this.s)
   this.nav.update(st.time,this.hero,d,(from,to)=>indoorRoute(st.school!,from,to))
  }
 }
 private context(step=0):Prompt|null{
  if(this.busy||this.finishing)return null
  const h=this.hero,st=this.stage
  if(this.retry)return {text:'기록 다시 보내기',icon:'revert'}
  if(fieldZones.has(this.zone))return this.field.target([],step)
  if(st.gallery){
    const list=st.gallery.spots.filter(p=>distance(p,h)<p.range)
    const focus=list.find(p=>p.id===this.galleryGoal)??list.sort((a,b)=>distance(a,h)-distance(b,h))[0]
    if(!focus)return null
    return focus.id==='exit'?{text:this.s.mode!=='free'?'내 자리로':this.me.galleryFrom==='town'?'도서관 앞으로':'교실로',icon:'door',id:'leave'}:
      {text:focus.label,icon:'album',id:'see:'+focus.id}
  }
  if(st.active!=='town'){
    // 24번은 뒷문, 19번은 전시대와 가깝다. 내 의자 옆에 정확히 선 동안만 내 책상을 우선한다.
    const besideMe=st.active==='class'&&distance(h,st.currentSeat.stand)<.225
    const spot=this.me.sit||besideMe?st.school?.spots.find(p=>p.kind==='desk'&&p.index===st.at):nearestSpot(st.school?.spots??[],h,h.yaw,st.at)
    if(!spot)return null
    const text=spot.kind==='desk'&&spot.index===st.at?'내 책상':spot.label
    return {spot,text,icon:({desk:'desk',shelf:'album',mirror:'student',door:'door',yard:'sun',board:'board',terrarium:'flower',aquarium:'fish'})[spot.kind]}
  }
  const photo=explorePlaces.find(q=>distance(q,h)<=q.radius&&!closedPlace(this.s,q))
  if(this.trial)return this.trial.action?{text:this.trial.action,icon:this.active==='fish'?'fish':'star',item:this.active}:null
  if(this.active==='explore')return photo?{text:'풍경 기록',icon:'camera',place:photo,item:'explore'}:null
  const choices:Prompt[]=[]
  const door=place('entrance')
  if(starsRoom?atSchoolDoor(h):distance(door,h)<door.radius)choices.push({text:'현관으로',icon:'door',id:'entrance',point:door})
  if(this.zone==='yard'&&this.s.mode==='free'&&this.s.persistent&&this.s.enabled.life&&!this.active){
   const site=atPlotSite(h)
   if(site&&!closedPlace(this.s,site))return {text:site.name,icon:'leaf',id:'school-plot'}
  }
  if(this.zone!=='town'||this.s.mode!=='free')return choices[0]??null
  if(this.s.enabled.quest&&distance(courseStart,h)<=1.32)choices.push({text:'첫 발판 밟기',icon:'badge',place:place('quest'),point:courseStart,item:'quest'})
  if(this.s.enabled.battle){
    const arena=badges.find(p=>distance(h,p)<5.85&&!closedPlace(this.s,p))
    if(arena&&this.roaming.near(h,6))choices.push({text:'방해꾼 전투',icon:'shield',place:arena,item:'battle'})
  }
  const bus=stops.find(p=>distance(h,p)<=p.radius&&!closedPlace(this.s,p))
  if(bus)choices.push({text:'셔틀 타기',icon:'bus',place:bus,id:'bus'})
  const deck=fishingDeck(h,place('water'))
  if(deck&&distance(h,deck)<=deck.radius&&this.s.enabled.fish&&!closedPlace(this.s,deck)&&
   !(this.me.field?.outings?.until?.[deckKey(deck)]>this.link.now()))choices.push({text:deck.name==='한빛 실개천'?'실개천 낚시':'낚시하기',icon:'fish',place:deck,item:'fish'})
  if(this.curb&&this.curbUntil>st.time&&!this.crossingPoint){
   const [x,z]=this.curb.from
   choices.push({text:'횡단보도 안내',id:'crosswalk',icon:'walk',point:{x,z}})
  }
  if(photo?.id==='P9'&&this.me.photos.P9)choices.push({text:'도서관 앞',icon:'album',id:'library',place:photo})
  else if(photo&&this.s.enabled.explore)choices.push({text:this.me.photos[photo.id]?'다시 촬영':'풍경 기록',icon:'camera',place:photo,item:'explore'})
  return this.field.target(choices,step)
 }
 intent(action:Intent){
   if(!this.unlocked)return
   if(this.retry){if(action==='interact')void this.finish(this.retry.prize);return}
   if(action==='next'){
    this.prompt=this.context(1)
    this.ui.prompt(this.prompt)
    this.fx.play('select')
    return
   }
   const drive=this.controls.read(this.stage.viewDirection)
   if(this.field.intent(action,drive))return
   if(this.trial){this.trial.key(this.active==='battle'&&action==='interact'?'attack':action,drive);return}
   const p=this.context()
   if(!p)return
   if(p.item==='battle'&&(action==='attack'||action==='skill'||action==='dodge'||action==='interact')){
     void this.enterActivity('battle',p.place?.id,action==='interact'?'attack':action)
     return
   }
   if(action!=='interact')return
   if(p.id==='school-plot'){this.transmit(true);this.ui.plot?.();return}
   if(p.module){p.module.use?.();return}
   if(p.id==='crosswalk'&&this.curb){
     const [x,z]=this.curb.to
     this.crossingPoint={x,z};this.nav.reset();this.fx.play('select');return
   }
   const o=p.spot
   if(o){
    if(o.kind==='terrarium'||o.kind==='aquarium'){this.field.modules.terrarium.use?.(o.kind);return}
    if(o.kind==='door'&&o.to){void this.portalTo(o.to,o.index);return}
    if(o.kind==='yard'){void this.portalTo('yard');return}
    this.ui.room(o);return
   }
   if(p.id==='entrance'){void this.portalTo('hall',2);return}
   if(p.id==='leave'){
     if(this.s.mode==='free')void this.portalTo(this.me.galleryFrom??'class')
     else void this.cancel(true)
     return
   }
   if(p.id?.startsWith('see:')||p.id==='library'){this.ui.see?.(p.id.split(':').pop()!);return}
   if(p.item==='explore'&&p.place){
    if(this.active==='explore')this.photograph(p.place.id)
    else void this.enterActivity('explore',p.place.id)
    return
   }
   if(p.id==='bus'&&p.place){this.ui.shuttle(p.place.id);return}
   if(p.item)void this.enterActivity(p.item,p.place?.id)
 }
 private walk(dt:number,input:Drive){
  const h=this.hero,start={x:h.x,z:h.z}
  this.field.tick(dt,input)
  this.trial?.tick(dt,input)
  let moving=input.speed>0,dx=input.x,dz=input.z
  const locked=this.field.lock()||this.trial?.lock||this.finishing||this.lookTimer>0
  if(!input.follow)this.trafficFollow=false
  if(input.follow&&!this.trafficFollow&&!moving&&!locked&&this.outdoors&&this.stage.town?.traffic&&!this.active&&!this.nav.path.length){
   const near=this.openCrossing(nearestCrossing(h.x,h.z,this.stage.town.crossings))
   if(near&&near.distance<2&&this.stage.town.traffic.tip(h.x,h.z)){
    this.trafficFollow=true
    this.crossingPoint={x:near.to[0],z:near.to[1]};this.nav.reset()
   }
  }
  const goal=input.follow&&!moving&&!locked?this.nav.path[0]:undefined
  let speed=input.speed
  if(goal){
    const d=distance(h,goal)||1
    dx=(goal.x-h.x)/d;dz=(goal.z-h.z)/d;moving=true;speed=1
  }
  if(!locked&&moving&&!this.me.sit){
   if(h.action==='happy'&&!this.active)h.stop()
   h.yaw=Math.atan2(dx,dz)
   const max=this.field.speed()??this.trial?.speed??(input.slow?1.38:this.outdoors?5.32:3.15)
   const amount=Math.min(goal?distance(h,goal):Infinity,max*speed*dt)
   const traffic=this.outdoors&&!this.active?this.stage.town?.traffic:undefined
   if(goal&&traffic?.wait(h.x,h.z,h.x+dx*amount,h.z+dz*amount)){
    h.gait(dt,0);return
   }
   this.stage.move(dx*amount,dz*amount,this.zone==='tag'?this.field.modules.tag.ground:this.trial?.ground,!!traffic&&!goal)
   if(goal){this.nav.advance(h);this.nav.step(dt,distance(h,start))}
   else if(!this.active&&this.outdoors)this.curbHint(start,dx,dz,dt)
  }
  const delta=distance(h,start)
  h.gait(dt,delta)
  if(Math.floor(h.step*2)!==this.lastWalk&&delta>0&&!h.live&&!this.me.sit){
   this.lastWalk=Math.floor(h.step*2)
   const sun=this.outdoors&&!this.active?this.stage.town?.sun:undefined
   const sky=sun&&!sun.roofs.contains(h.x,h.z)?sun.sky:undefined
   const heard=sky&&(sky.rain||sky.snow)&&this.stage.town?.ambience?.step(this.fx.bus,sky.snow)
   if(!heard)this.fx.play(this.zone==='yard'||this.zone==='tag'?'dirt':'hardstep')
  }
 }
 private transmit(force=false){
   if(!this.playing||this.zone==='puzzle'||this.busy&&!force)return
   const h=this.hero,t=this.stage.time
   if(!force&&t-this.sentAt<.092)return
   const move=h.speed>.1,other=this.s.seats.some(p=>p.online&&!p.simulation&&p.id!==who)
   const tool=this.field.equipped,act=h.live?this.action:undefined
   const key=[this.zone,h.x.toFixed(2),h.z.toFixed(2),h.yaw.toFixed(2),move,tool,act?.at].join(',')
   if(!force&&this.sent===key&&(!other||t-this.sentAt<1.25))return
   this.sentAt=t;this.sent=key
   this.link.position({x:h.x,z:h.z,yaw:h.yaw,move,zone:this.zone,tool,act})
 }
 private afterPose=()=>{
   this.trial?.after?.(this.stage.avatar)
   if(this.playing)this.field.after(this.stage.avatar)
 }
 // 전체 지도 검수 중에는 이동·전투 입력을 넘기지 않는다.
 flightFrame?:(dt:number)=>boolean
 loop=()=>{
   requestAnimationFrame(this.loop)
   const now=performance.now()
  const connected=this.link.connected!==false
  const soundLive=this.playing&&this.me.online&&connected&&!this.stage.forceStop&&!this.flightFrame
  this.fx.score(soundLive?sceneMusic({
   free:this.s.mode==='free',outside:this.outdoors,activity:this.active,
   playingTag:this.field.modules.tag.playingHere(),fighting:!!this.field.modules.foes.combat?.(),
   rhythm:!!this.trial?.rhythmStage,observing:this.observing&&this.soundPanel!=='souvenir',panel:this.soundPanel
  }):null,this.soundPanel==='typing'||this.soundPanel==='notebook')
  const ambience=this.stage.town?.ambience
  if(ambience){
   const outside=soundLive&&this.unlocked&&this.outdoors&&!this.stage.forceStop&&!this.observing&&!this.active&&this.s.mode==='free'&&!this.flightFrame
   ambience.update(outside?this.fx.bus:undefined,this.hero,this.stage.viewDirection)
  }
   if(document.hidden||this.stage.forceStop){this.lastFrame=0;return}
   // 현관에서 입장을 기다릴 때만 배경 그리기를 줄인다. 수업 중 미리 준비할 때는 입력을 계속 처리한다.
   if(this.busy&&this.progress&&!this.stage.town&&!this.stage.needsFrame){
    if(now-this.loadingFrame<96)return
    this.loadingFrame=now
   }else this.loadingFrame=0
   const dt=this.lastFrame?Math.min(.071,(now-this.lastFrame)*.001):1/60
   this.lastFrame=now
   if(import.meta.env.DEV&&this.flightFrame?.(dt))return
   if(this.playing)this.field.frame(dt)
   if(this.editor)return
   // 도감을 보는 동안 배경은 정지한다. 기기 회전으로 캔버스가 비어 버린 경우만 한 번 복원한다.
   if(this.observing){
     this.lastFrame=0
     if(this.stage.needsFrame)this.stage.draw(0,this.nav,this.trial?.span,this.afterPose)
     return
   }

   const stage=this.stage,h=this.hero
   stage.time+=dt
   if(this.playing){
    if(!stage.town&&stage.active==='class'&&this.s.mode==='free'&&stage.time-this.onStarted>.19)stage.planOutdoors()
    if(!this.paused&&!this.busy){
     h.update(dt)
     if(this.finishing&&this.trial?.victory)this.trial.tick(dt,this.drive)
     if(this.finishing&&this.award&&!this.trial?.victory){
       if(this.afterTimer<0){
        if(this.trial?.victory!==undefined)this.endTrial()
        this.hero.play('happy',.88)
        this.stage.sparks.burst(this.hero,.88,'gold',36)
        this.fx.play('star')
        this.afterTimer=0
       }
       if((this.afterTimer-=dt)<=0){
        const prize=this.award;this.award=undefined;this.finishing=false;this.ui.result(prize)
       }
     }
     if(this.unlocked&&!this.retry){
      this.target()
      const drive=this.controls.read(stage.viewDirection);this.drive=drive
      this.walk(dt,drive)
      this.crossingCheck()
      if(this.lookTimer>0&&(this.lookTimer-=dt)<=0){
       this.fx.play('camera')
       const photo=stage.snapshot(this.focus)
       void this.finish({item:'explore',point:this.focus,photo})
      }
      if(this.zone!=='puzzle'&&(this.active==='battle'||this.active==='quest')&&this.trial?.victory===undefined){
        const center=place(this.me.activity!.site)
        const d=distance(h,center)
        if(d>8.3)void this.leaveField()
      }
      if(!fieldZones.has(this.zone)){
       this.courseField.tick(stage,this.s)
       this.roaming.tick(stage,this.s,this.link.now())
      }
     }
     this.transmit()
    }
    this.prompt=this.context()
    this.ui.prompt(this.prompt)
   }
   stage.draw(this.paused?0:dt,this.nav,this.trial?.span,this.afterPose)
   if(this.playing)this.ui.frame()
 }
}
