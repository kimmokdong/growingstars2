import * as T from 'three'
import {createAvatar,defaultLook,type Action,type Avatar,type Look,type Pose} from './avatar'
import {createSchool,displayPoint,seatsFor,type SchoolData,type SchoolZone,type Seat as Desk} from './school'
import {createTown,type Point} from './town'
import {distance,difference,heading} from './activities/life'
import {clamp,groundShade,mesh,ring,Sparks,insect} from './activities/art'
import {Navigator,outside,place} from './navigation'
import {query,type Student,type Zone,type Position} from './data'

export const sceneKey=(zone:Zone)=>outside(zone)?'town':zone as SchoolZone
export type Town=Awaited<ReturnType<typeof createTown>>
export type School=ReturnType<typeof createSchool>
export const crowd=query.get('crowd')==='1'
const qa=query.get('qa')==='1'
const view=new T.Vector3(),axis=new T.Vector3(),matrix=new T.Matrix4()
const facing=Math.PI*.25,elevation=48*Math.PI/180
const same=(a:Look|null,b:Look)=>!!a&&JSON.stringify(a)===JSON.stringify(b)
const looks=(id:string,look?:Look|null)=>look??defaultLook(+id.slice(1)-1)
export class Hero{
 x=0;z=0;yaw=facing;dir=facing;speed=0;y=0
 step=0
 action:Action='idle';elapsed=0;duration=0;combo=0
 move=0
 armed=false
 hp=100
 get live(){return this.duration>0}
 get phase(){return this.duration>0?this.elapsed/this.duration:this.step%1}
 place(p:Point,yaw=facing){
   this.x=p.x;this.z=p.z;this.yaw=this.dir=yaw;this.move=this.speed=this.step=0;this.y=0
 }
 play(a:Action,seconds:number,combo=0){this.action=a;this.duration=seconds;this.elapsed=0;this.combo=combo}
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
   return {action,time:t,phase:this.phase,move:this.move,combo:this.combo,armed:this.armed}
 }
}
type Friend={avatar:Avatar;index:number;identity:string;shadow:T.Mesh;step:number;v:number;yaw:number}
export class Stage{
 scene=new T.Scene()
 camera=new T.OrthographicCamera(-7,7,4,-4,.1,166)
 renderer:T.WebGLRenderer
 light=new T.DirectionalLight(0xfff0cf,1.82)
 hero=new Hero()
 avatar!:Avatar
 currentLook:Look|null=null
 peers=new Map<string,Friend>()
 remotes=new Map<string,Position>()
 school?:School
 town?:Town
 private loading?:Promise<Town>
 active:'class'|'hall'|'town'='class'
 seats:Desk[]=[]
 at=0
 private data!:Student
 private schoolData!:SchoolData
 private floor=new T.Group()
 private shadows=new T.Group()
 private shade=groundShade()
 private floorGeo=new T.PlaneGeometry(.89,.64).rotateX(-Math.PI*.5)
 private cast=mesh(this.shadows,this.floorGeo,this.shade)
 private circle=ring(this.floor,.375,.027,0xfaffc1,0,.031,0,.91)
 private edge=ring(this.floor,.393,.055,0x039578,0,.025,0,.93)
 sparks=new Sparks()
 private dots=new T.InstancedMesh(new T.CircleGeometry(.053,9).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0xfff3a8,depthWrite:false}),30)
 private glow=new T.InstancedMesh(new T.CircleGeometry(.082,9).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x1a875e,depthWrite:false,transparent:true,opacity:.83}),30)
 private aim=new T.Vector3()
 private focus=new T.Vector3()
 private shake=0
 private fitted=false
 private offset=0
 private w=0;private h=0
 private priorDraw=0
 private lastRoute=''
 private navVis=0
 private lastQuality=0
 private autoQuality=1
 private currentRatio=1
 private maxRatio=1.35
 deskFocus=-1
 frameAnchor?:Point
 time=0
 intro=true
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
  this.scene.add(new T.HemisphereLight(0xe8f4ff,0xc6cec9,1.92),this.light,this.shadows,this.floor,this.sparks.root)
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
  canvas.addEventListener('webglcontextrestored',()=>{this.renderer.shadowMap.needsUpdate=true;this.fitted=false})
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
  const r=Math.max(.65,Math.round(dpr*this.autoQuality*100)/100)
  if(w===this.w&&h===this.h&&this.currentRatio===r)return
  this.w=w;this.h=h;this.currentRatio=r
  this.renderer.setPixelRatio(r)
  this.renderer.setSize(w,h,false)
  this.fitted=false
 }
 private changeLight(inRoom:boolean){
  this.renderer.shadowMap.enabled=inRoom
  this.light.castShadow=inRoom
  if(inRoom)this.renderer.shadowMap.needsUpdate=true
  this.scene.background=new T.Color(inRoom?0xc3dfca:0xc4dfea)
 }
 private clearRemote(id:string){
  const visitor=this.peers.get(id)
  if(visitor){
   visitor.avatar.root.removeFromParent();visitor.shadow.removeFromParent()
   visitor.avatar.dispose();this.peers.delete(id)
  }
 }
 readyTown(){
   this.loading??=createTown().then(town=>{this.town=town;town.root.visible=false;this.scene.add(town.root);return town}).catch(e=>{this.loading=undefined;throw e})
   return this.loading
 }
 sync(s:Student){
  const old=this.data
  this.data=s
  const slots=s.seats.map(p=>crowd&&p.id!==s.me.id?{...p,online:true,seated:true}:p)
  this.schoolData={seats:slots,me:s.me.id,board:s.board,layout:s.layout,shares:s.shares}
  this.at=s.seats.findIndex(q=>q.id===s.me.id)
  this.seats=seatsFor(s.layout)
  const changed=!old||old.layout!==s.layout||old.seats[this.at]?.id!==s.me.id
  if(this.school?.update(this.schoolData))this.renderer.shadowMap.needsUpdate=true
  const look=looks(s.me.id,s.me.look)
  if(!same(this.currentLook,look)){
    if(this.avatar){this.avatar.root.removeFromParent();this.avatar.dispose()}
    this.avatar=createAvatar(look)
    this.scene.add(this.avatar.root);this.currentLook=look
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
  for(let i=0;i<slots.length;i++){
   const spot=slots[i],p=this.data.seats[i]
   if(spot.id===this.data.me.id||this.intro||!spot.online)continue
   const here=crowd||p.simulation?this.active==='class':sceneKey(p.zone??'class')===this.active
   if(!here)continue
   current.add(spot.id)
   let peer=this.peers.get(spot.id)
   const look=looks(spot.id,p.look),identity=JSON.stringify(look)
   if(peer&&peer.identity!==identity){this.clearRemote(spot.id);peer=undefined}
   if(!peer){
    const avatar=createAvatar(look,{lite:true}),shadow=mesh(this.shadows,this.floorGeo,this.shade)
    const at=this.seats[i]
    avatar.root.position.set(at.stand.x,0,at.stand.z)
    peer={avatar,shadow,v:0,yaw:facing,identity,index:i,step:i*.217}
    this.scene.add(avatar.root);this.peers.set(spot.id,peer)
   }
   peer.index=i
  }
  for(const id of this.peers.keys())if(!current.has(id))this.clearRemote(id)
  for(const [id,p] of this.remotes)if(!this.data.seats.some(v=>v.id===id&&v.online&&v.zone===p.zone))this.remotes.delete(id)
 }
 private peersFrame(dt:number,t:number){
  for(const [id,p] of this.peers){
   const cur=this.data.seats[p.index],root=p.avatar.root,chair=this.seats[p.index]
   const sit=crowd||!!cur.seated
   const remote=this.remotes.get(id)
   const n=p.index
   const next=sit?chair.chair:remote??(this.active==='class'?chair.stand:this.active==='hall'?{x:0,z:-3.65}:place('entrance'))
   const distanceTo=distance(root.position,next)
   const lerp=sit||distanceTo>3?1:1-Math.exp(-dt*15)
   root.position.x+=(next.x-root.position.x)*lerp;root.position.z+=(next.z-root.position.z)*lerp
   p.v=distanceTo*lerp
   p.yaw=sit?chair.yaw:remote?.yaw??facing
   p.step+=p.v/(p.v>2*dt?1.65:1.05)
   root.rotation.y=p.yaw+(sit?.045*Math.sin(t*.85+n*3.6):0)
   root.visible=this.deskFocus<0
   p.shadow.position.copy(root.position);p.shadow.position.y=.011;p.shadow.visible=root.visible&&!sit
   const age=t+n*2.59
   p.avatar.pose({action:sit?'sit':p.v>.015?p.v>2*dt?'run':'walk':'idle',time:age,phase:p.step%1,move:Math.min(1,p.v/Math.max(.01,dt)),combo:0,expression:Math.sin(age*.6)>0?'smile':'neutral'})
  }
 }
 seatPosition(seated=false){
  const at=this.currentSeat
  this.hero.stop()
  this.hero.place(seated?at.chair:at.stand,seated?at.yaw:facing)
  this.fitted=false
 }
 enter(zone:Zone,door:number){
  const kind=sceneKey(zone),isClass=kind==='class',old=this.active
  this.active=kind
  this.hero.armed=false;this.hero.stop();this.hero.hp=100
  this.sparks.clear()
  if(kind!==old){
   this.school?.dispose()
   this.school?.root.removeFromParent();this.school=undefined
  }
  if(this.town)this.town.root.visible=kind==='town'
  this.changeLight(kind!=='town')
  if(kind==='town'){
    const entry=place('entrance')
    this.hero.place(entry,Math.PI*.23)
  }else{
   if(!this.school){
    this.school=createSchool(kind,this.schoolData,()=>{this.renderer.shadowMap.needsUpdate=true})
    this.scene.add(this.school.root)
   }
   if(isClass&&door<0)this.seatPosition(this.data.me.sit)
   else{
    const spot=this.school.spots.find(s=>door===2?s.kind==='yard':s.kind==='door'&&s.index===door)
    this.hero.place(spot?.spawn??{x:0,z:0},door===2?0:isClass?-Math.PI*.5:Math.PI*.5)
   }
  }
  this.population();this.fitted=false;this.deskFocus=-1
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
  return this.active==='town'?!!this.town?.walkable(x,z,.2):!!this.school?.walkable(x,z,.2)
 }
 move(x:number,z:number,within?:(x:number,z:number)=>boolean){
  const h=this.hero,count=Math.max(1,Math.ceil(Math.hypot(x,z)/.065))
  const dx=x/count,dz=z/count
  const allowed=(x:number,z:number)=>this.can(x,z)&&(!within||within(x,z))
  for(let i=0;i<count;i++){
    if(allowed(h.x+dx,h.z+dz)){h.x+=dx;h.z+=dz}
    else if(allowed(h.x+dx,h.z)&&Math.abs(dx)>.0001)h.x+=dx
    else if(allowed(h.x,h.z+dz))h.z+=dz
  }
 }
 private pointer(nav:Navigator){
  const h=this.hero,t=this.time
  const show=nav.path.length>0&&this.deskFocus<0&&!this.intro
  const list=show?nav.path:[]
  let n=0,bx=h.x,bz=h.z,rest=.63
  for(const q of list){
   let d=Math.hypot(q.x-bx,q.z-bz)
   while(d>rest&&n<24){
    const dx=(q.x-bx)/d,dz=(q.z-bz)/d
    bx+=dx*rest;bz+=dz*rest
    const size=(1+.2*Math.sin(t*4.7-n*.58))*(n<3?.96:1.09)
    matrix.makeScale(size,1,size);matrix.setPosition(bx,.045,bz)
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
 private cameraFrame(dt:number,spanOverride?:number){
  const h=this.hero,a=this.aspect,reduce=window.matchMedia('(prefers-reduced-motion: reduce)').matches
  let az=facing,el=elevation,span=spanOverride??Math.max(8.35,Math.min(13.7,14.4/a))
  if(this.intro){
   span=Math.max(2.07,2.9/a)
   const push=a<.96?0:span*a*.178
   const angle=1.61
   this.aim.set(h.x-Math.cos(angle)*push,h.y+(a<.96?.43:.768),h.z+Math.sin(angle)*push)
   this.ortho(span,angle,.163,3,.6)
   this.fitted=false
   return
  }
  if(this.deskFocus>=0){
    az=.4;el=.89
    const base=displayPoint(this.seats[this.deskFocus])
    span=Math.max(1.13,1.84/a)
    const right=a>.97?span*a*.18:0
    this.aim.set(base.x+right*Math.cos(az),base.y-(a<.97?.24:0),base.z-right*Math.sin(az))
    this.ortho(span,az,el);this.fitted=false
    return
  }
  if(this.frameAnchor){
    this.focus.set(this.frameAnchor.x,.58,this.frameAnchor.z)
    span=Math.max(span,10.5/a)
  }else if(crowd&&this.active==='class'&&!spanOverride){
    this.focus.set(0,.6,0);span=Math.max(13,16.7/a)
  }else{
    const room=this.active==='class'
    const x=h.x,z=h.z,lead=room?.175:0
    this.focus.set(x*(1-lead),.79+h.y*.4,z*(1-lead))
  }
  if(!this.fitted||reduce)this.aim.copy(this.focus)
  else this.aim.lerp(this.focus,1-Math.exp(-dt*12))
  this.fitted=true
  this.shake=Math.max(0,this.shake-dt*.54)
  if(!reduce&&this.shake>0){this.aim.x+=Math.sin(this.time*162)*this.shake;this.aim.z+=Math.cos(this.time*102)*this.shake}
  this.ortho(span,az,el)
 }
 screen(x:number,y:number,z:number){
  view.set(x,y,z).project(this.camera)
  return {x:(.5+view.x*.5)*this.w,y:(.5-view.y*.5)*this.h,inside:Math.abs(view.x)<1&&Math.abs(view.y)<1&&Math.abs(view.z)<=1}
 }
 subject(t:number){
  const h=this.hero,o=this.avatar.root
  const sit=!this.intro&&this.data.me.sit&&this.active==='class'
  o.visible=this.deskFocus<0
  o.position.set(h.x,h.y,h.z);o.rotation.y=this.intro?h.dir+.06*Math.sin(t*.51):h.dir
  this.cast.position.set(h.x+.03,h.y+.02,h.z+.01)
  this.cast.visible=o.visible&&!sit
  this.floor.visible=!this.intro&&this.deskFocus<0
  this.edge.position.set(h.x,h.y+.036,h.z);this.circle.position.set(h.x,h.y+.042,h.z)
  this.edge.visible=this.circle.visible=!sit
  this.edge.scale.setScalar(1+.025*Math.sin(t*2.35));this.circle.scale.copy(this.edge.scale)
  this.avatar.pose(this.intro?{action:'idle',time:t,phase:0,move:0,combo:0,expression:'smile'}:h.pose(t,sit))
 }
 draw(dt:number,nav:Navigator,span?:number,afterPose?:()=>void){
  const t=this.time,h=this.hero
  this.subject(t)
  this.peersFrame(dt,t)
  this.school?.tick(t,{x:h.x,z:h.z,seated:!this.intro&&this.data.me.sit,seatedIndex:this.at})
  if(this.active==='town')this.town?.tick(t,h)
  this.pointer(nav);this.sparks.tick(dt)
  this.cameraFrame(dt,span)
  afterPose?.()
  this.renderer.render(this.scene,this.camera)
  this.samples()
 }
 private samples(){
  const t=performance.now()
  if(!this.lastSec||t-this.lastSec>1600){this.lastSec=t;this.counter=0;return}
  this.counter++
  if(t-this.lastSec<980)return
  const fps=Math.round(10000*this.counter/(t-this.lastSec))*.1
  this.counter=0;this.lastSec=t
  if(!document.hidden&&!this.intro){
   this.history.push(+fps.toFixed(1));if(this.history.length>120)this.history.shift()
   if(t-this.lastQuality>4100){
    const recent=this.history.slice(-3)
    if(recent.length===3&&recent.every(f=>f<29)&&this.autoQuality>.67){this.autoQuality=Math.max(.66,this.autoQuality-.16);this.lastQuality=t;this.resize()}
    else if(recent.every(f=>f>52)&&this.autoQuality<1){this.autoQuality=Math.min(1,this.autoQuality+.1);this.lastQuality=t;this.resize()}
   }
  }
 }
 snapshot(id:string){
  const mark=place(id),p=mark.photo??mark
  const old=this.aim.clone()
  const az=(mark.face??-Math.PI*.75)+Math.PI
  this.aim.set(p.x,.51,p.z)
  const h=this.hero
  this.town?.setRange(1.65);this.town?.tick(this.time,p)
  this.floor.visible=false
  this.ortho(16.6*Math.max(1,1.6/this.aspect),az,.87)
  this.renderer.render(this.scene,this.camera)
  const photo=this.capture(480,292,.79)
  this.town?.setRange(1);this.town?.tick(this.time,h)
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
