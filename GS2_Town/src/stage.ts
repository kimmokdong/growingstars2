import {approachPlot,updatePlots} from './town/schoolPlotArt.ts'
import {riseAt,gradeX,gradeZ} from './town/terrain.ts'
import * as T from 'three'
import {createAvatar,defaultLook,type Action,type Avatar,type Look,type Pose,type Tool} from './avatar'
import {startingLook} from './avatar/options'
import {createSchool,prepareInterior,seatsFor,type SchoolData,type SchoolZone,type Seat as Desk} from './school'
import type {DeskStyle} from './field/shared/deskStyle.ts'
import {createGallery,type Gallery,type GallerySpot} from './gallery'
import {createTown,type Point} from './town'
import {fullTown} from './town/map'
import {elevation,northView,quarterView} from './town/compass'
import {deckHeight,deckPitch} from './town/railDeck'
import {distance,difference,heading} from './activities/life'
import {clamp,disposeAll,groundShade,mesh,ring,Sparks,insect} from './activities/art'
import {Navigator,outside,place} from './navigation'
import {query,toast,type Student,type Zone,type Position,type Greeting,type FieldLayout} from './data'
import {peerPose} from './field/motion'
import {PeerShadows,PeerSkins} from './peerRender'
import {ClosedPaths} from './field/closed'
import {makeGround} from './field/shared/ground.ts'
import {sameZone} from './field/shared/people.ts'
import {frameGym} from './school/gymnasium'
import {schoolAreas,stageHeight} from './school/layout'
import {initialQuality,nextQuality} from './quality.ts'

export const sceneKey=(zone:Zone)=>outside(zone)||zone==='tag'?'town':zone as SchoolZone|'gallery'|'puzzle'
export type PuzzleScene={
 root:T.Object3D;walkable:(x:number,z:number,r:number)=>boolean
 entry:Point & {yaw?:number};tick:(t:number,p:Point)=>void;dispose:()=>void
 span?:number;focus?:Point & {height?:number}
}
function puzzleFloor():PuzzleScene{
 const root=new T.Group()
 mesh(root,new T.PlaneGeometry(12,12).rotateX(-Math.PI/2),new T.MeshLambertMaterial({color:0xd4e8cf}))
 return {root,entry:{x:0,z:0},walkable:(x,z,r)=>Math.max(Math.abs(x),Math.abs(z))<=6-r,
  tick:()=>{},dispose:()=>disposeAll(root)}
}
export type Town=Awaited<ReturnType<typeof createTown>>
export type School=ReturnType<typeof createSchool>
export const crowd=query.get('crowd')==='1'
const qa=query.get('qa')==='1'
const view=new T.Vector3(),axis=new T.Vector3(),matrix=new T.Matrix4()
const facing=quarterView.az
const same=(a:Look|null,b:Look)=>!!a&&JSON.stringify(a)===JSON.stringify(b)
const looks=(id:string,look?:Look|null,initial=defaultLook)=>look??initial(+id.slice(1)-1)
export class Hero{
 x=0;z=0;yaw=facing;dir=facing;speed=0;y=0
 step=0
 action:Action='idle';elapsed=0;duration=0;combo=0
 move=0
 armed=false
 tool?:Tool
 onPlay?:()=>void
 fishing?:Pose['fishing']
 hp=100
 get live(){return this.duration>0}
 get phase(){return this.duration>0?this.elapsed/this.duration:this.step%1}
 place(p:Point,yaw=facing){
   this.x=p.x;this.z=p.z;this.yaw=this.dir=yaw;this.move=this.speed=this.step=0;this.y=0
 }
 play(a:Action,seconds:number,combo=0){this.action=a;this.duration=seconds;this.elapsed=0;this.combo=combo;this.onPlay?.()}
 stop(){this.action='idle';this.duration=this.elapsed=this.combo=0}
 pointAt(p:Point){this.dir=this.yaw=heading(this,p)}
 update(dt:number){
  if(this.duration>0&&(this.elapsed+=dt)>=this.duration)this.stop()
 }
 gait(dt:number,d:number){
   this.speed=d/Math.max(.0001,dt)
   const run=this.speed>2.1
   if(d>.00001)this.step+=d/(run?1.65:1.05)
   this.move+=(clamp(this.speed*.93)-this.move)*(1-Math.exp(-dt*22))
   this.dir+=difference(this.yaw,this.dir)*(1-Math.exp(-dt*(this.live?35:22)))
   if(this.move<.017)this.move=0
 }
 pose(t:number,sitting:boolean):Pose{
   const action=sitting?'sit':this.live?this.action:this.move>.01?this.speed>2.1?'run':'walk':'idle'
   return {action,time:t,phase:this.phase,move:this.move,combo:this.combo,tool:this.tool,armed:this.armed,fishing:this.fishing,expression:this.fishing?.power?'focus':undefined}
 }
}
type Friend={id:string;avatar:Avatar;index:number;identity:string;pose:Pose;step:number;v:number;yaw:number}
export class Stage{
 readonly greetings=new Map<string,{kind:Greeting;at:number;answer:boolean}>()
 greet(id:string,kind:Greeting){
   const data=this.data
   if(data.mode!=='free'||data.me.activity||this.intro)return
   const own=id===data.me.id
   const speaker=own?this.hero:this.peers.get(id)?.avatar.root.position
   if(!speaker)return
   const at=performance.now()
   this.greetings.set(id,{kind,at,answer:false})
   // 모의 친구 한 명만 짧게 화답한다. 접속 학생은 본인이 누르기 전까지 움직이지 않는다.
   if(this.active==='class'&&own&&!crowd){
     let nearest='',d=4.6
     for(const [key,peer] of this.peers){
       if(!data.seats[peer.index]?.simulation)continue
       const p=peer.avatar.root.position
       const r=distance(speaker,p)
       if(r<d&&r>.7&&this.screen(p.x,1.7,p.z).inside){d=r;nearest=key}
     }
     if(nearest)this.greetings.set(nearest,{kind:kind==='thanks'?'wave':kind,at:at+580,answer:true})
   }
 }
 private greetPose(key:string,pose:Pose){
   const sign=this.greetings.get(key)
   if(!sign)return pose
   const phase=(performance.now()-sign.at)/2150
   if(phase>=1||this.data.mode!=='free'||this.data.me.activity){
     this.greetings.delete(key);return pose
   }
   if(phase<0||pose.action!=='idle'&&pose.action!=='sit')return pose
   pose.greeting=sign.kind;pose.phase=phase;pose.expression='smile'
   return pose
 }
 scene=new T.Scene()
 camera=new T.OrthographicCamera(-7,7,4,-4,.1,166)
 private gymCamera=new T.PerspectiveCamera(53,1,.1,88)
 private get lens(){return this.active==='gym'?this.gymCamera:this.camera}
 renderer:T.WebGLRenderer
 light=new T.DirectionalLight(0xfff0cf,1.82)
 private skyLight=new T.HemisphereLight(0xe8f4ff,0xc6cec9,1.92)
 hero=new Hero()
 avatar!:Avatar
 private titleAvatar!:Avatar
 private playAvatar!:Avatar
 private lastPose?:Pose
 // 전환 직후의 동작 판정도 화면에 붙은 학생의 손끝과 같은 뼈를 읽는다.
 private showAvatar(next:Avatar){
   const prev=this.avatar
   if(next===prev)return
   if(prev){
     next.root.position.copy(prev.root.position)
     // subject는 다음 프레임부터 y만 바꾼다. ±90°를 지나도 x와 z가 뒤집히지 않게 한다.
     next.root.rotation.copy(prev.root.rotation)
     next.root.visible=prev.root.visible
     if(this.lastPose)next.pose(this.lastPose)
     prev.root.removeFromParent()
   }
   this.avatar=next
   this.scene.add(next.root)
 }
 tagPose?:(id:string,pose:Pose)=>Pose
 currentLook:Look|null=null
 peers=new Map<string,Friend>()
 // 같은 반의 온라인 캐릭터는 구역을 떠날 때 잠시 분리하고 서로 만날 때 다시 붙인다.
 private waiting=new Map<string,Friend>()
 readonly transfers:{zone:string;total:number;population:number;draw:number;reused:number}[]=[]
 private firstDraw=false
 private reused=0
 remotes=new Map<string,Position>()
 serverNow=()=>Date.now()
 trafficClock:()=>import('./field/shared/traffic').Clock|undefined=()=>undefined
 wakeAt=-10
 school?:School
 private interiors=new Map<SchoolZone,School>()
 private hallPlan?:ReturnType<typeof prepareInterior>
 gallery?:Gallery
 puzzle?:PuzzleScene
 createPuzzle:()=>PuzzleScene=puzzleFloor
 ground?:ReturnType<typeof makeGround>
 readonly closed=new ClosedPaths()
 groundReady?:Promise<void>
 private groundRequest?:Promise<FieldLayout>
 private fieldLayout?:FieldLayout
 private districtKey=''
 get routeClosed(){return this.districtKey||this.closed.areas.length?this.ground?.closedAt:undefined}
 galleryFocus?:GallerySpot
 town?:Town
 private loading?:Promise<Town>
 private urgent=false
 private planned=false
 townProgress=0
 active:ReturnType<typeof sceneKey>='class'
 northUp=fullTown
 get canTurnView(){
  const me=this.data.me
  return this.active==='town'&&outside(me.zone)&&me.activity?.item!=='quest'&&me.activity?.item!=='fish'
 }
 get viewDirection(){return this.active==='gym'||this.northUp&&this.canTurnView?northView:quarterView}
 seats:Desk[]=[]
 at=0
 private data!:Student
 private schoolData!:SchoolData
 private floor=new T.Group()
 private shadows=new T.Group()
 private shade=groundShade()
 private floorGeo=new T.PlaneGeometry(.89,.64).rotateX(-Math.PI*.5)
 private cast=mesh(this.shadows,this.floorGeo,this.shade)
 private peerShadows=new PeerShadows(this.shadows,this.floorGeo,this.shade)
 private peerSkins=new PeerSkins()
 private circle=ring(this.floor,.375,.027,0xfaffc1,0,.031,0,.91)
 private edge=ring(this.floor,.393,.055,0x039578,0,.025,0,.93)
 sparks=new Sparks()
 private dots=new T.InstancedMesh(new T.CircleGeometry(.053,9).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xfff3a8,depthWrite:false}),30)
 private glow=new T.InstancedMesh(new T.CircleGeometry(.082,9).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x1a875e,depthWrite:false,transparent:true,opacity:.83}),30)
 private aim=new T.Vector3()
 private focus=new T.Vector3()
 private shake=0
 private fitted=false
 private blank=true
 get needsFrame(){return this.blank}
 private offset=0
 private w=0;private h=0
 private priorDraw=0
 private lastRoute=''
 private navVis=0
 private quality=initialQuality(navigator.userAgent,navigator.hardwareConcurrency)
 private currentRatio=1
 private maxRatio=1.35
 private focusedDesk=-1
 deskDraft?:DeskStyle
 get deskFocus(){return this.focusedDesk}
 set deskFocus(index:number){
  if(index<0&&this.deskDraft)this.previewDesk(undefined)
  if((index>=0)!==(this.focusedDesk>=0)){
   const room=this.active==='class'?this.school:this.interiors.get('class')
   room?.root.userData.setDeskDetail?.(index>=0)
   this.renderer.shadowMap.needsUpdate=true
  }
  this.focusedDesk=index
 }
 previewDesk(style?:DeskStyle){
  if(!this.deskDraft&&!style)return
  this.deskDraft=style
  const room=this.active==='class'?this.school:this.interiors.get('class')
  room?.previewDesk(style)
 }
 frameAnchor?:Point & {width?:number;az?:number;el?:number;height?:number}
 private scenery?:Point & {width:number;question:string;from:Point;at:number}
 get outlook(){return this.scenery}
 set outlook(view:typeof this.scenery){
  if(!view&&this.scenery)this.town?.setRange(1)
  this.scenery=view
 }
 private outlookSpan(view:NonNullable<typeof this.scenery>){
  const width=Math.max(view.width,2.8*Math.hypot(view.from.x-view.x,view.from.z-view.z))
  return Math.max(width/Math.min(1.7,this.aspect),width*.62)
 }
 time=0
 private onTitle=true
 get intro(){return this.onTitle}
 set intro(value:boolean){
   this.onTitle=value
   this.showAvatar(value?this.titleAvatar:this.playAvatar)
 }
 forceStop=false
 flow='title'
 fps:number[]=[]
 private history:number[]=[]
 private lastSec=0
 private counter=0
 constructor(public canvas:HTMLCanvasElement,s:Student){
  this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})
  this.renderer.outputColorSpace=T.SRGBColorSpace
  this.renderer.shadowMap.type=T.PCFShadowMap
  this.renderer.shadowMap.autoUpdate=false
  this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.needsUpdate=true
  this.scene.background=new T.Color(0xc4dfea)
  this.light.position.set(-4.75,14,6.9);this.light.castShadow=true
  this.light.shadow.mapSize.set(1536,1536)
  Object.assign(this.light.shadow.camera,{left:-8.2,right:8.2,top:8.2,bottom:-8.2,near:1,far:36})
  this.light.shadow.normalBias=.014;this.light.shadow.bias=-.00045
  this.scene.add(this.skyLight,this.light,this.shadows,this.floor,this.sparks.root)
  this.dots.count=this.glow.count=0
  this.dots.frustumCulled=this.glow.frustumCulled=false
  this.glow.renderOrder=1;this.dots.renderOrder=2
  this.dots.material.transparent=true
  this.floor.add(this.dots,this.glow)
  this.resize()
  this.sync(s)
  this.enter('class',0)
  this.title()
  new ResizeObserver(()=>this.resize()).observe(canvas)
  canvas.addEventListener('webglcontextrestored',()=>{this.renderer.shadowMap.needsUpdate=true;this.blank=true;this.fitted=false})
 }
 get setup(){return this.intro}
 get currentSeat(){return this.seats[this.at]}
 get aspect(){return this.w/this.h}
 get stats(){
   const i=this.renderer.info
   return {calls:i.render.calls,triangles:i.render.triangles,geo:i.memory.geometries,textures:i.memory.textures,actors:1+this.peers.size,scale:this.currentRatio,frames:this.history.slice(-18)}
 }
 private resize(){
  const w=Math.max(this.canvas.clientWidth,1),h=Math.max(this.canvas.clientHeight,1)
  const dpr=Math.min(devicePixelRatio,this.maxRatio,Math.sqrt(2390000/(w*h)))
  const r=Math.max(.65,Math.round(dpr*this.quality.value*100)/100)
  if(w===this.w&&h===this.h&&this.currentRatio===r)return
  this.w=w;this.h=h;this.currentRatio=r
  this.renderer.setPixelRatio(r)
  this.renderer.setSize(w,h,false)
  this.blank=true;this.fitted=false
 }
 private changeLight(inRoom:boolean){
  this.light.color.setHex(0xfff0cf);this.light.intensity=1.82
  this.skyLight.color.setHex(0xe8f4ff);this.skyLight.groundColor.setHex(0xc6cec9);this.skyLight.intensity=1.92
  this.renderer.shadowMap.enabled=inRoom
  this.light.castShadow=inRoom
  if(!inRoom)this.light.position.set(-4.75,14,6.9)
  if(inRoom){
   const radius=this.active==='gym'?26:this.active==='hall'?37:11.5
   const k=this.active==='gym'?2.2:this.active==='hall'?3.1:1.4
   this.light.position.set(-4.75*k,14*k,6.9*k)
   Object.assign(this.light.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius,far:100})
   this.light.shadow.camera.updateProjectionMatrix()
   this.renderer.shadowMap.needsUpdate=true
  }
  this.scene.background=new T.Color(inRoom?0xc3dfca:0xc4dfea)
 }
 private clearRemote(id:string,retain=false){
  const visitor=this.peers.get(id)??this.waiting.get(id)
  if(!visitor)return
  visitor.avatar.root.removeFromParent()
  this.peers.delete(id);this.greetings.delete(id)
  if(retain){
   visitor.avatar.root.visible=false
   this.waiting.set(id,visitor)
  }else{
   this.peerSkins.leave(visitor.avatar)
   visitor.avatar.dispose()
   this.waiting.delete(id)
  }
 }
 private spare(step:()=>void){
   if(window.requestIdleCallback)window.requestIdleCallback(step,{timeout:108})
   else window.setTimeout(step,26)
 }
 private warmHall(){
   if(this.hallPlan||this.interiors.has('hall')||this.active==='hall')return
   const redraw=()=>{if(this.active==='hall')this.renderer.shadowMap.needsUpdate=true}
   const parts=this.hallPlan=prepareInterior('hall',redraw)
   const advance=()=>{
     if(this.hallPlan!==parts)return
     if(!parts.advance().done){this.spare(advance);return}
     const hall=createSchool('hall',this.schoolData,redraw,parts)
     this.hallPlan=undefined;this.interiors.set('hall',hall)
     const maps=new Map<number,T.Texture>()
     hall.root.traverse(o=>{
       const shape=o as T.Mesh
       if(!shape.isMesh)return
       for(const mat of Array.isArray(shape.material)?shape.material:[shape.material]){
         const map=(mat as T.MeshBasicMaterial).map
         if(map&&!maps.has(map.source.id))maps.set(map.source.id,map)
       }
     })
     const area=(t:T.Texture)=>{
       const img=t.image as {width:number;height:number}|undefined
       return img?img.width*img.height:0
     }
     const queue=[...maps.values()].sort((a,b)=>area(b)-area(a))
     const upload=()=>{
       if(this.interiors.get('hall')!==hall)return
       const map=queue.shift()
       if(map)this.renderer.initTexture(map)
       if(queue.length)this.spare(upload)
     }
     this.spare(upload)
   }
   this.spare(advance)
 }
 planOutdoors(){
   if(this.loading||this.planned)return
   this.planned=true
   const prepare=()=>{
     this.planned=false
     if(document.hidden||this.loading||this.intro||this.data.mode!=='free')return
     // 여유 프레임부터 조각별로 준비한다. 준비 중 실패해도 실제 문을 열 때 다시 시도한다.
     this.warmHall()
     void this.readyTown(false).catch(()=>{this.planned=true})
   }
   if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:680})
   else window.setTimeout(prepare,125)
 }
 readyTown(entering=true){
   if(entering)this.urgent=true
   this.loading??=createTown({
     renderer:this.renderer,
     foreground:()=>this.urgent,
     progress:(amount:number)=>{this.townProgress=Math.round(amount*100)}
   }).then(town=>{
     this.town=town
     if(this.data)updatePlots(town.root,this.data.plots,this.data.me.id)
     if(town.traffic)town.traffic.sample=()=>({now:this.serverNow(),clock:this.trafficClock()})
     if(this.ground)this.closed.update(this.closed.areas,this.ground,town)
     town.setSeason(this.data?.season??'spring')
     town.root.visible=false
     this.scene.add(town.root)
     this.townProgress=100
     return town
   }).catch(e=>{this.loading=undefined;this.townProgress=0;this.urgent=false;throw e})
   return this.loading
 }
 private refreshGround(ids?:string[]){
  const layout=this.fieldLayout??{areas:[],habitats:[],bins:[]}
  this.districtKey=ids?.join(',')??''
  this.ground=makeGround({...layout,closedDistricts:ids})
  // 작은 활동 구역은 바로 표시하고, 긴 권역 경계는 학생이 다가갈 때만 표시한다.
  this.closed.update(layout.areas,this.ground,this.town)
  this.blank=true
 }
 loadGround(request:Promise<FieldLayout>){
  this.groundRequest=request
  this.groundReady=request.then(layout=>{
   if(this.groundRequest!==request)return
   this.fieldLayout=layout
   this.refreshGround(this.data?.closedDistricts??layout.closedDistricts)
  }).catch(()=>{
   if(this.groundRequest===request)toast('동네 활동을 불러오지 못했어요.')
  })
 }
 sync(s:Student){
  const old=this.data
  if(this.districtKey!==(s.closedDistricts?.join(',')??''))this.refreshGround(s.closedDistricts)
  if(!old||s.epoch!==old.epoch||s.mode!=='free'||s.me.zone!==old.me.zone||s.me.activity||s.me.returnNo!==old.me.returnNo)this.greetings.clear()
  this.data=s
  if(this.town)updatePlots(this.town.root,s.plots,s.me.id)
  const slots=s.seats.map(p=>crowd&&p.id!==s.me.id?{...p,online:true,seated:true}:p)
  if(this.gallery&&(!old||old.shares.length!==s.shares.length||old.epoch!==s.epoch))this.gallery.update(s.shares)
  if(old?.season!==s.season)this.town?.setSeason(s.season??'spring')
  this.schoolData={season:s.season,gardenStage:s.campus?.stage,seats:slots,me:s.me.id,board:s.board,layout:s.layout,shares:s.shares}
  this.at=s.seats.findIndex(q=>q.id===s.me.id)
  this.seats=seatsFor(s.layout,s.seats.length)
  const changed=!old||old.layout!==s.layout||old.seats[this.at]?.id!==s.me.id
  if(this.school?.update(this.schoolData))this.renderer.shadowMap.needsUpdate=true
  const look=looks(s.me.id,s.me.look,startingLook)
  if(!same(this.currentLook,look)){
    const oldTitle=this.titleAvatar,oldPlay=this.playAvatar
    this.titleAvatar=createAvatar(look)
    this.playAvatar=createAvatar(look,{lite:true})
    this.showAvatar(this.intro?this.titleAvatar:this.playAvatar)
    oldTitle?.dispose()
    oldPlay?.dispose()
    this.currentLook=look
  }
  if(!this.intro&&this.school&&this.active==='class'&&(changed||old.me.sit!==s.me.sit)){
   this.seatPosition(s.me.sit)
  }
  this.population()
  return changed
 }
 private population(){
  const current=new Set<string>()
  const slots=this.schoolData.seats
  const connected=new Set<string>()
  for(let i=0;i<slots.length;i++){
   const spot=slots[i],p=this.data.seats[i]
   if(spot.id===this.data.me.id||this.intro||!spot.online)continue
   connected.add(spot.id)
   const here=crowd||p.simulation?this.active==='class':this.active!=='puzzle'&&sameZone(p.zone??'class',this.data.me.zone)&&sceneKey(p.zone??'class')===this.active
   if(!here)continue
   current.add(spot.id)
   let peer=this.peers.get(spot.id)
   const look=looks(spot.id,p.look),identity=JSON.stringify(look)
   if(peer&&peer.identity!==identity){this.clearRemote(spot.id);peer=undefined}
   const saved=this.waiting.get(spot.id)
   if(!peer&&saved){
    if(saved.identity===identity){
      peer=saved;this.waiting.delete(spot.id);this.peers.set(spot.id,peer)
      this.scene.add(peer.avatar.root);this.reused++
      peer.v=0
    }else this.clearRemote(spot.id)
   }
   if(!peer){
    const avatar=createAvatar(look,{lite:true})
    const at=this.seats[i]
    avatar.root.position.set(at.stand.x,0,at.stand.z)
    peer={id:spot.id,avatar,pose:{action:'idle',time:0,phase:0,move:0,combo:0},v:0,yaw:facing,identity,index:i,step:i*.217}
    this.scene.add(avatar.root);this.peers.set(spot.id,peer)
   }
   peer.index=i
  }
  for(const id of this.peers.keys())if(!current.has(id))this.clearRemote(id,connected.has(id))
  for(const [id,cached] of this.waiting){
   const s=this.data.seats.find(v=>v.id===id)
   if(!connected.has(id)||!s||cached.identity!==JSON.stringify(looks(id,s.look)))this.clearRemote(id)
  }
  if(this.peers.size>=8)for(const peer of this.peers.values())this.peerSkins.join(peer.avatar)
  for(const [id,p] of this.remotes)if(!sameZone(p.zone,this.data.me.zone)||!this.data.seats.some(v=>v.id===id&&v.online&&v.zone===p.zone))this.remotes.delete(id)
 }
 private peersFrame(dt:number,t:number){
  const now=this.serverNow(),follow=1-Math.exp(-dt*15),interval=Math.max(.01,dt)
  const inTown=this.active==='town'&&!crowd,visible=this.deskFocus<0&&!this.galleryFocus
  this.peerShadows.begin(this.peers.size)
  for(const p of this.peers.values()){
   const id=p.id
   const cur=this.data.seats[p.index],root=p.avatar.root,chair=this.seats[p.index]
   const sit=crowd||!!cur.seated
   const remote=this.remotes.get(id)
   if(inTown&&remote&&(this.hero.x-remote.x)**2+(this.hero.z-remote.z)**2>52*52){
    // Three.js는 숨은 오브젝트도 자식 관절 행렬을 순회한다. 기존 비표시 범위에서만 분리한다.
    root.visible=false
    if(root.parent)root.removeFromParent()
    continue
   }
   const n=p.index
   const next=sit?chair.chair:remote??(this.active==='class'?chair.stand:this.school?.spots[0]?.spawn??this.gallery?.entry??place('entrance'))
   const dx=next.x-root.position.x,dz=next.z-root.position.z
   const distanceTo=Math.sqrt(dx*dx+dz*dz)
   const lerp=sit||distanceTo>3?1:follow
   root.position.x+=dx*lerp;root.position.z+=dz*lerp
   p.v=distanceTo*lerp
   p.yaw=sit?chair.yaw:remote?.yaw??facing
   p.step+=p.v/(p.v>2*dt?1.65:1.05)
   root.rotation.y=p.yaw+(sit?.045*Math.sin(t*.85+n*3.6):0)
   root.visible=visible
   root.position.y=this.surface(root.position.x,root.position.z)
   if(!visible){
    if(root.parent)root.removeFromParent()
    if(!this.tagPose&&!this.greetings.has(id))continue
   }else{
    if(!root.parent)this.scene.add(root)
    if(!sit){
     const {x,y,z}=root.position
     this.peerShadows.put(x,y,z,this.school?0:-Math.atan(gradeZ(x,z)),this.school?0:deckPitch(x,z)+Math.atan(gradeX(x,z)))
    }
   }
   const age=t+n*2.59
   const pose=p.pose
   pose.action=sit?'sit':p.v>.015?p.v>2*dt?'run':'walk':'idle'
   pose.time=age;pose.phase=p.step%1;pose.move=Math.min(1,p.v/interval)
   pose.expression=Math.sin(age*.6)>0?'smile':'neutral'
   pose.greeting=undefined;pose.tool=undefined
   const action=this.greetPose(id,peerPose(pose,remote,now))
   // 얼음땡은 얼린 자세를 다음 프레임까지 보관하므로 임시 버퍼를 넘기지 않는다.
   const motion=this.tagPose?.(id,{...action})??action
   p.avatar.pose(motion)
   if(inTown)this.town?.umbrellas?.wear(root,motion,n,this.hero,this.viewDirection)
  }
  this.peerShadows.finish()
 }
 refocus(){this.fitted=false;this.lastRoute=''}
 seatPosition(seated=false){
  const at=this.currentSeat
  this.hero.stop()
  this.hero.place(seated?at.chair:at.stand,seated?at.yaw:facing)
  this.fitted=false
 }
 // 두 학생이 같이 내려도 서로의 얼굴이 가려지지 않게 실제 도착점을 나눈다.
 // 의자·벽을 통과하거나 문·정류장의 상호작용 범위 밖으로 밀지 않는다.
 arrive(at:Point,yaw:number){
   const live=this.data.seats.filter(p=>p.online&&!p.simulation).map(p=>p.id).sort()
   const index=live.indexOf(this.data.me.id)
   if(index<0||live.length<2||this.intro){this.hero.place(at,yaw);return}
   const occupied:Point[]=[]
   for(const [id,p] of this.remotes)if(live.includes(id)&&sameZone(p.zone,this.data.me.zone)&&distance(p,at)<1.8)occupied.push(p)
   const side=index%2===0?-1:1
   const room=this.active==='class'
   const dx=room?.19:.34,dz=room?.48:.39
   const centre=room?-.16:0
   const lanes=[[centre+dx*side,-dz*side],[centre-dx*side,dz*side],[centre-dx*side,-dz*side],[centre+dx*side,dz*side]]
   for(const [x,z] of lanes){
     const here={x:at.x+x,z:at.z+z}
     if(!this.can(here.x,here.z)||!this.can(at.x+x*.5,at.z+z*.5)||occupied.some(p=>distance(p,here)<.66))continue
     this.hero.place(here,yaw);return
   }
   this.hero.place(at,yaw)
 }
 enter(zone:Zone,door:number){
  const started=qa?performance.now():0
  const kind=sceneKey(zone),isClass=kind==='class',old=this.active
  this.active=kind
  this.hero.armed=false;this.hero.stop();this.hero.hp=100
  this.sparks.clear()
  if(kind!==old){
   if(this.school&&old in schoolAreas){
    // 다음 구역에서 다시 합류할 때 좌석, 계절, 전시를 한 번 갱신한다.
    this.school.root.removeFromParent()
    this.interiors.set(old as SchoolZone,this.school)
    this.school=undefined
   }
   this.gallery?.root.removeFromParent();this.gallery?.dispose()
   this.gallery=undefined;this.galleryFocus=undefined
   this.puzzle?.root.removeFromParent();this.puzzle?.dispose()
   this.puzzle=undefined
  }
  if(this.town)this.town.root.visible=kind==='town'
  if(old==='town'&&kind!=='town'){
   this.town?.footprints?.clear()
   this.town?.umbrellas?.clear()
   if(this.town)approachPlot(this.town.root)
   this.closed.clearDistricts()
  }
  this.changeLight(kind in schoolAreas)
  if(kind==='town'){
    const entry=place(old==='gallery'?'P9':'entrance')
    this.arrive(entry,entry.face??Math.PI*.23)
  }else if(kind==='puzzle'){
    this.puzzle??=this.createPuzzle()
    this.scene.add(this.puzzle.root)
    this.hero.place(this.puzzle.entry,this.puzzle.entry.yaw)
  }else if(kind==='gallery'){
    this.gallery??=createGallery(this.data.shares)
    this.scene.add(this.gallery.root)
    const entry=this.gallery.entry
    this.arrive(entry,entry.yaw)
  }else{
   if(!this.school){
    const room=this.interiors.get(kind)
    if(room){
     this.interiors.delete(kind)
     room.update(this.schoolData);this.school=room
    }else{
     this.school=createSchool(kind,this.schoolData,()=>{if(this.active===kind)this.renderer.shadowMap.needsUpdate=true},kind==='hall'?this.hallPlan:undefined)
     if(kind==='hall')this.hallPlan=undefined
    }
    this.scene.add(this.school.root)
   }
   if(isClass&&door<0)this.seatPosition(this.data.me.sit)
   else if(isClass&&old==='gallery'){
     const shelf=this.school.spots.find(s=>s.kind==='shelf')!
     const near={x:shelf.x+.69,z:shelf.z}
     if(this.can(near.x,near.z))this.arrive(near,Math.PI*.53)
     else this.seatPosition()
   }else{
    const special=kind==='lab'||kind==='gym'
    const spot=special?this.school.spots[0]:this.school.spots.find(s=>door===2?s.kind==='yard':s.kind==='door'&&s.index===door)
    this.arrive(spot?.spawn??{x:0,z:0},special?Math.PI:door===2?0:isClass?-Math.PI*.5:Math.PI*.5)
   }
  }
  const population=qa?performance.now():0
  this.population();this.fitted=false;this.deskFocus=-1
  if(qa){
   const now=performance.now()
   this.transfers.push({zone,total:now-started,population:now-population,draw:0,reused:this.reused})
   if(this.transfers.length>16)this.transfers.shift()
   this.firstDraw=true
  }
 }
 title(){
  this.intro=true
  this.enter('class',-1)
  this.hero.place({x:-3.32,z:-4.03},1.61)
  this.population();this.fitted=false
 }
 begin(zone:Zone,position:Position|null){
   this.intro=false
   this.enter(zone,zone==='class'?-1:0)
   if(position&&sceneKey(zone)===sceneKey(position.zone)&&!this.data.me.sit&&this.can(position.x,position.z))this.hero.place(position,position.yaw)
   this.fitted=false
 }
 can(x:number,z:number){
  if(this.gallery)return this.gallery.walkable(x,z,.22)
  if(this.puzzle)return this.puzzle.walkable(x,z,.2)
  if(this.active==='town')return !!this.town?.walkable(x,z,.2)&&!this.ground?.blocked(x,z,.2)
  return !!this.school?.walkable(x,z,.2)
 }
 move(x:number,z:number,within?:(x:number,z:number)=>boolean,manual=false){
  const h=this.hero,count=Math.max(1,Math.ceil(Math.hypot(x,z)/.065))
  if(this.active==='town'&&this.ground&&this.town&&this.routeClosed){
   this.closed.push(h,x,z,this.serverNow(),this.ground,this.town.walkable)
  }
  const dx=x/count,dz=z/count
  const traffic=this.active==='town'?this.town?.traffic:undefined
  const allowed=(x:number,z:number)=>(this.can(x,z)||manual&&traffic?.manual(x,z,.2)&&!this.ground?.blocked(x,z,.2))&&
    !traffic?.blocked(x,z)&&(!within||within(x,z))
  for(let i=0;i<count;i++){
    if(allowed(h.x+dx,h.z+dz)){h.x+=dx;h.z+=dz}
    else if(allowed(h.x+dx,h.z)&&Math.abs(dx)>.0001)h.x+=dx
    else if(allowed(h.x,h.z+dz))h.z+=dz
  }
 }
 private surface(x:number,z:number){
  if(this.school)return this.active==='gym'?stageHeight(x,z):0
  return deckHeight(x,z)+riseAt(x,z)
 }
 private pointer(nav:Navigator){
  const h=this.hero,t=this.time
  const show=nav.path.length>0&&this.deskFocus<0&&!this.galleryFocus&&!this.intro
  const list=show?nav.path:[]
  let n=0,bx=h.x,bz=h.z,rest=.63
  for(const q of list){
   let d=Math.hypot(q.x-bx,q.z-bz)
   while(d>rest&&n<24){
    const dx=(q.x-bx)/d,dz=(q.z-bz)/d
    bx+=dx*rest;bz+=dz*rest
    const size=(1+.2*Math.sin(t*4.7-n*.58))*(n<3?.96:1.09)
    matrix.makeScale(size,1,size);matrix.setPosition(bx,.045+this.surface(bx,bz),bz)
    if(!this.school){
      matrix.elements[1]=size*(Math.tan(deckPitch(bx,bz))+gradeX(bx,bz))
      matrix.elements[9]=size*gradeZ(bx,bz)
    }
    this.dots.setMatrixAt(n,matrix);this.glow.setMatrixAt(n,matrix)
    rest=.455;n++;d=Math.hypot(q.x-bx,q.z-bz)
   }
   rest-=d;bx=q.x;bz=q.z
   if(n>=24)break
  }
  this.dots.count=this.glow.count=n
  this.dots.instanceMatrix.needsUpdate=this.glow.instanceMatrix.needsUpdate=true
 }
 bounce(amount:number){this.shake=Math.max(this.shake,amount)}
 private ortho(span:number,az:number,el:number,range=72,near=.1){
   const camera=this.camera,half=span*.5,width=half*this.aspect
   camera.left=-width;camera.right=width
   camera.top=half;camera.bottom=-half
   camera.near=near;camera.far=175
   camera.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(range).add(this.aim)
   camera.lookAt(this.aim);camera.updateProjectionMatrix();camera.updateMatrixWorld(true)
 }
 private searchZoom=0
 private cameraFrame(dt:number,spanOverride?:number){
  const h=this.hero,a=this.aspect,reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  if(this.active==='gym'){
    this.focus.set(h.x,0,h.z)
    if(!this.fitted||reduce)this.aim.copy(this.focus)
    else this.aim.lerp(this.focus,1-Math.exp(-dt*14))
    this.fitted=true
    frameGym(this.gymCamera,this.aim.x,this.aim.z,a)
    return
  }
  let az=this.viewDirection.az,el=elevation,span=spanOverride??Math.max(8.35,Math.min(13.7,14.4/a))
  const outside=this.active==='town'&&!this.frameAnchor&&!spanOverride&&!this.intro&&!this.outlook
  const searching=outside&&this.data?.enabled?.life&&(h.tool==='net'||h.tool==='lens')
  const target=searching?1:0
  this.searchZoom=reduce||!outside?target:this.searchZoom+(target-this.searchZoom)*(1-Math.exp(-dt*8))
  span*=1-.23*this.searchZoom
  el-=.075*this.searchZoom
  if(this.intro){
   span=Math.max(2.07,2.9/a)
   const push=a<.96?0:span*a*.178
   const angle=1.61
   this.aim.set(h.x-Math.cos(angle)*push,h.y+(a<.96?.43:.768),h.z+Math.sin(angle)*push)
   this.ortho(span,angle,.163,3,.6)
   this.fitted=false
   return
  }
  if(this.galleryFocus){
    const lens=this.galleryFocus,q=lens.focus
    az=lens.az;el=lens.el
    const portrait=a<=1
    // 3D 전시대 전체가 설명 창에 가리지 않도록 남은 영역 중심에 맞춘다.
    span=Math.max(lens.span/(portrait?.55:.94),lens.width/(a*(portrait?.91:.607)))
    const right=portrait?0:span*a*.18,down=portrait?span*.205:0
    this.aim.set(q.x+right*Math.cos(az)+down*Math.sin(az)*Math.sin(el),
      q.y-down*Math.cos(el),q.z-right*Math.sin(az)+down*Math.cos(az)*Math.sin(el))
    this.ortho(span,az,el);this.fitted=false
    return
  }
  if(this.deskFocus>=0){
    az=.4;el=.89
    const base=this.seats[this.deskFocus],portrait=a<=1
    // 매트 양 귀퉁이까지 보이도록 책상 전체를 패널 바깥 영역의 중심에 둔다.
    span=portrait?Math.max(1.94,1.17/a):Math.max(1.13,1.97/a)
    const right=portrait?0:span*a*.215,down=portrait?span*.252:0
    this.aim.set(base.x+right*Math.cos(az)+down*Math.sin(az)*Math.sin(el),
      .814-down*Math.cos(el),base.z-right*Math.sin(az)+down*Math.cos(az)*Math.sin(el))
    this.ortho(span,az,el);this.fitted=false
    return
  }
  if(this.frameAnchor){
    this.focus.set(this.frameAnchor.x,(this.frameAnchor.height??.58)+riseAt(this.frameAnchor.x,this.frameAnchor.z),this.frameAnchor.z)
    az=this.frameAnchor.az??az;el=this.frameAnchor.el??el
    span=Math.max(span,(this.frameAnchor.width??10.5)/a)
  }else if(this.puzzle){
    const focus=this.puzzle.focus??h
    span=spanOverride??this.puzzle.span??span
    this.focus.set(focus.x,this.puzzle.focus?.height??.79,focus.z)
  }else if(this.gallery){
    span=Math.max(9.56,12.05/a)
    this.focus.set(h.x*.205,.86,h.z*.205)
  }else if(this.active==='hall'){
    this.focus.set(h.x*.84-1.2,.85,h.z)
    span=Math.max(10.6,Math.min(16,17.8/a))
  }else if(this.active==='lab'){
    this.focus.set(h.x*.73,.87,h.z*.68)
    span=Math.max(10.2,Math.min(16,16.1/a))
  }else if(crowd&&this.active==='class'&&!spanOverride){
    this.focus.set(1,.75,1.5);span=Math.max(16.6,19.6/a)
  }else{
    const room=this.active==='class'
    const x=h.x,z=h.z,lead=room?.175:0
    this.focus.set(x*(1-lead),.79+h.y*.4+this.surface(x,z),z*(1-lead))
    // 산책 도장을 찍는 동안 주변 경관과 학생을 한 화면에 담고 이동 시 바로 따라간다.
    const view=this.outlook
    if(view){
      const t=this.time-view.at,d=Math.hypot(x-view.from.x,z-view.from.z)
      if(this.active!=='town'||t>=6||d>=2.8)this.outlook=undefined
      else{
        const smooth=T.MathUtils.smoothstep
        const blend=reduce?1:smooth(t,0,.85)*(1-smooth(t,5,6))*(1-smooth(d,.1,2.8))
        span+=blend*Math.max(0,this.outlookSpan(view)-span)
        this.focus.x+=(view.x-x)*.68*blend
        this.focus.z+=(view.z-z)*.68*blend
      }
    }
  }
  if(!this.fitted||reduce)this.aim.copy(this.focus)
  else this.aim.lerp(this.focus,1-Math.exp(-dt*12))
  this.fitted=true
  this.shake=Math.max(0,this.shake-dt*.54)
  if(!reduce&&this.shake>0){this.aim.x+=Math.sin(this.time*162)*this.shake;this.aim.z+=Math.cos(this.time*102)*this.shake}
  this.ortho(span,az,el)
 }
 screen(x:number,y:number,z:number){
  view.set(x,y+this.surface(x,z),z).project(this.lens)
  return {x:(.5+view.x*.5)*this.w,y:(.5-view.y*.5)*this.h,inside:Math.abs(view.x)<1&&Math.abs(view.y)<1&&Math.abs(view.z)<=1}
 }
 subject(t:number){
  const h=this.hero,o=this.avatar.root
  const sit=!this.intro&&this.data.me.sit&&this.active==='class'
  o.visible=this.deskFocus<0&&!this.galleryFocus
  const y=h.y+this.surface(h.x,h.z)
  const pitch=this.school?0:deckPitch(h.x,h.z)+Math.atan(gradeX(h.x,h.z)),roll=this.school?0:-Math.atan(gradeZ(h.x,h.z))
  o.position.set(h.x,y,h.z);o.rotation.y=this.intro?h.dir+.06*Math.sin(t*.51):h.dir
  this.cast.position.set(h.x+.03,y+.02,h.z+.01)
  this.cast.rotation.set(roll,0,pitch,'ZXY')
  this.circle.rotation.set(-Math.PI/2+roll,0,pitch,'ZXY')
  this.edge.rotation.copy(this.circle.rotation)
  this.cast.visible=o.visible&&!sit
  this.floor.visible=!this.intro&&this.deskFocus<0&&!this.galleryFocus
  this.edge.position.set(h.x,y+.036,h.z);this.circle.position.set(h.x,y+.042,h.z)
  this.edge.visible=this.circle.visible=!sit
  this.edge.scale.setScalar(1+.025*Math.sin(t*2.35));this.circle.scale.copy(this.edge.scale)
  const action:Pose=this.intro?{action:'idle',time:t,phase:0,move:0,combo:0,expression:'smile'}:this.greetPose(this.data.me.id,h.pose(t,sit))
  if(sit&&t-this.wakeAt<2.3)action.wake=Math.max(0,Math.min(1,(2.3-t+this.wakeAt)/1.37))
  const motion=this.tagPose?.(this.data.me.id,action)??action
  this.lastPose=motion
  this.avatar.pose(motion)
  if(this.active==='town')this.town?.umbrellas?.wear(o,motion,this.at,h,this.viewDirection,true)
 }
 illuminate(){
  this.town?.sun?.prepare(this.time,this.serverNow(),this.data?.weather??'',this.data?.season??'spring',this.light,this.skyLight)
 }
 draw(dt:number,nav:Navigator,span?:number,afterPose?:()=>void){
  const started=this.firstDraw?performance.now():0
  const t=this.time,h=this.hero
  if(this.active==='town'&&this.town){
   this.illuminate()
   this.town.umbrellas?.begin(!this.tagPose&&this.data.mode==='free'&&!this.data.me.activity)
  }
  this.subject(t)
  this.peersFrame(dt,t)
  this.school?.tick(t,{x:h.x,z:h.z,seated:!this.intro&&this.data.me.sit,seatedIndex:this.at})
  if(this.active==='town'&&this.town){
    // 전경이 가장 넓을 때의 반대각선을 기준으로 한 번 준비한다. 확대 도중 구획을 매번 새로 만들지 않는다.
    const view=this.outlook
    if(view){
      const half=this.outlookSpan(view)*.5
      const radius=Math.hypot(half*this.aspect,half/Math.sin(elevation))+.68*Math.hypot(view.from.x-view.x,view.from.z-view.z)
      this.town.setRange(Math.min(5.4,(radius+16)/20))
    }
    this.town.umbrellas?.end()
    if(this.districtKey&&this.ground)this.closed.approach(h,this.ground,this.town)
    approachPlot(this.town.root,h)
    this.town.tick(t,h,this.viewDirection)
    this.town.footprints?.frame(this.avatar.root,this.peers.values())
    this.town.sun?.render(this.renderer,h,this.viewDirection)
  }
  this.gallery?.tick(t,h)
  this.puzzle?.tick(t,h)
  this.pointer(nav);this.sparks.tick(dt)
  this.cameraFrame(dt,span)
  afterPose?.()
  this.renderer.render(this.scene,this.lens)
  if(this.active==='town')this.town?.silhouette?.draw(this.renderer,this.camera,this.avatar.root,this.viewDirection)
  if(this.firstDraw){this.transfers.at(-1)!.draw=performance.now()-started;this.firstDraw=false}
  this.blank=false
  this.samples()
 }
 private samples(){
  // 입장 대기 중 의도적으로 덜 그린 프레임은 플레이 해상도 판정에 쓰지 않는다.
  if(!this.town&&this.urgent){this.counter=0;this.lastSec=0;return}
  const t=performance.now()
  if(!this.lastSec||t-this.lastSec>1600){this.lastSec=t;this.counter=0;return}
  this.counter++
  if(t-this.lastSec<980)return
  const fps=Math.round(10000*this.counter/(t-this.lastSec))*.1
  this.counter=0;this.lastSec=t
  if(!document.hidden&&!this.intro){
   this.history.push(+fps.toFixed(1));if(this.history.length>120)this.history.shift()
   const prev=this.quality.value
   this.quality=nextQuality(this.quality,t,this.history.slice(-3))
   if(this.quality.value!==prev)this.resize()
  }
 }
 snapshot(id:string){
  const mark=place(id),p=mark.photo??mark
  const old=this.aim.clone()
  const az=mark.azimuth==null?(mark.face??-Math.PI*.75)+Math.PI:T.MathUtils.degToRad(mark.azimuth)
  this.aim.set(p.x,(mark.aimHeight??.51)+riseAt(p.x,p.z),p.z)
  const h=this.hero
  this.town?.setRange(1.65);this.town?.tick(this.time,p)
  this.floor.visible=false
  this.ortho((mark.span??16.6)*Math.max(1,(480/292)/this.aspect),az,mark.elevation==null?.87:T.MathUtils.degToRad(mark.elevation))
  this.renderer.render(this.scene,this.camera)
  const photo=this.capture(480,292,.79)
  this.town?.setRange(1);this.town?.tick(this.time,h,this.viewDirection)
  this.aim.copy(old);this.floor.visible=true
  this.cameraFrame(.016);this.renderer.render(this.scene,this.camera)
  return photo
 }
 capture(w=420,h=280,quality=.79){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const s=Math.min(this.canvas.width/w,this.canvas.height/h)
  c.getContext('2d')!.drawImage(this.canvas, (this.canvas.width-w*s)*.5,(this.canvas.height-h*s)*.5,w*s,h*s,0,0,w,h)
  const url=c.toDataURL('image/jpeg',quality)
  return url.length<132000?url:c.toDataURL('image/jpeg',.57)
 }
}
