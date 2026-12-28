import * as T from 'three'
import {Meadow,distance,heading,difference} from './life'
import {flowers,insect,ring,mesh,flat,disk,Painted,clamp} from './art'
import {place} from '../navigation'
import type {Stage} from '../stage'
import type {Effects} from '../controls'

const site=place('life')
export class Garden{
 root=new T.Group()
 meadow=new Meadow(site)
 private models=[insect(0),insect(1)]
 private target=ring(this.root,.238,.035,'#fffab7',0,.04,0,.85)
 private shadows=[disk(this.root,.143,'#424739',0,.046,0,.21),disk(this.root,.155,'#424739',0,.046,0,.21)]
 private phase=-1
 private contact=false
 private velocity=0
 private lastKind:0|1=0
 private capture=''
 private active=false
 constructor(private stage:Stage,private sound:Effects,private notify:(msg:string)=>void,private reward:(kind:0|1,photo:string)=>void){
   this.root.add(flowers(this.meadow.flowers),...this.models.map(m=>m.root))
   this.target.visible=false
   stage.scene.add(this.root)
 }
 get inReach(){return distance(site,this.stage.hero)<6.1}
 get swings(){return this.phase>=0}
 get locked(){return this.active&&this.swings}
 get close(){
   const h=this.stage.hero,b=this.meadow.closest(h,h.yaw)
   return {bug:b,range:distance(h,b)}
 }
 get prompt(){
   const h=this.stage.hero,b=this.close.bug,d=this.close.range
   if(this.meadow.caught!==null)return '관찰 중'
   if(this.swings)return '채집망 휘두르기'
   if(d>1.68)return '살금살금 다가가기'
   if(!b.landed)return '내려앉길 기다리기'
   if(d>.21&&Math.abs(difference(h.yaw,heading(h,b)))>1.12)return '곤충 쪽 바라보기'
   return '채집망 휘두르기'
 }
 open(){this.active=true;this.contact=false;this.phase=-1;this.meadow.caught=null}
 closeNet(){
   this.active=false;this.phase=-1;this.target.visible=false;this.meadow.caught=null
   for(const m of this.models)m.root.visible=true
 }
 tryCatch(){
   if(!this.active||this.locked||this.stage.hero.live)return
   const h=this.stage.hero
   this.velocity=h.speed
   const target=this.meadow.closest(h,h.yaw)
   if(distance(h,target)<=1.66&&Math.abs(difference(h.yaw,heading(h,target)))<.66)h.yaw=heading(h,target)
   this.phase=0;this.contact=false
   h.play('gather',.72)
   this.sound.play('swing')
 }
 tick(dt:number){
   const h=this.stage.hero
   this.root.visible=this.stage.active==='town'&&distance(site,h)<15
   if(!this.root.visible)return
   if(this.meadow.caught===null)this.meadow.tick(dt,h,this.active?h.speed:0)
   for(const bug of this.meadow.bugs){
    const o=this.models[bug.kind],shade=this.shadows[bug.kind]
    o.root.position.set(bug.x,bug.h+.098,bug.z);o.root.rotation.y=bug.angle
    o.flap(bug.wing)
    shade.position.set(bug.x,.057,bug.z);shade.visible=o.root.visible
    shade.material.opacity=clamp(.28-.132*bug.h,.09,.22)
   }
   if(!this.active)return
   const b=this.close.bug
   this.target.visible=b.landed&&this.meadow.caught===null
   this.target.position.set(b.x,.059,b.z)
   this.target.scale.setScalar(1.18+.1*Math.sin(this.stage.time*5))
   this.target.material.color.set(this.prompt.startsWith('채집')?0xffee60:0xfffcef)
   if(this.phase<0)return
   this.phase+=dt
   if(this.phase>=.339&&!this.contact){
     this.contact=true
     const result=this.meadow.attempt(h,h.yaw,this.velocity)
     if(result.ok){
       this.lastKind=result.kind
       this.sound.play('catch')
       this.capture=this.macro(result.kind)
       this.models[result.kind].root.visible=false
       this.stage.sparks.burst(b,.46,'gold',22,.8)
     }else{
       this.notify(result.reason)
       this.stage.sparks.burst(b,.24,'leaf',5,.42)
     }
   }
   if(this.phase>=.735){
     this.phase=-1
     if(this.meadow.caught!==null)this.reward(this.lastKind,this.capture)
   }
 }
 private macro(kind:0|1){
  // 같은 3D 곤충과 날개 무늬를 관찰 카드용 카메라에서 찍는다.
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-.52,.52,.34,-.34,.01,12)
  const bug=this.models[kind].root,save=bug.position.clone(),rot=bug.rotation.clone()
  const {renderer,canvas}=this.stage
  const a=canvas.width/canvas.height
  if(a>1.53){cam.left=-.34*a;cam.right=.34*a}else{cam.top=.52/a;cam.bottom=-.52/a}
  cam.updateProjectionMatrix()
  scene.background=new T.Color(kind===0?'#d9f1db':'#fff0bb')
  cam.position.set(0,1.85,.72);cam.lookAt(0,0,0)
  scene.add(bug,new T.HemisphereLight(0xfffaee,0xf1d598,2.1))
  this.models[kind].flap(.32);bug.position.set(0,0,0);bug.rotation.set(0,Math.PI+.21,0)
  renderer.render(scene,cam)
  const photo=this.stage.capture(432,285,.88)
  this.root.add(bug);bug.position.copy(save);bug.rotation.copy(rot)
  return photo
 }
}
export class FieldSigns{
 root=new T.Group()
 private signs=['quest','battle'].map((key,i)=>{
  const p=place(key),parent=new T.Group(),tint=i?'#ac8bed':'#efaf38'
  parent.position.set(p.x,0,p.z)
  const post=new Painted()
  post.rod('#926a4b',0,.6,0,.033,1.19)
   .oval('#ffd266',0,1.215,0,.056,.061,.056)
   .box(tint,.244,.97,0,.5,.32,.033)
   .box('#fff1ba',.244,.84,0,.5,.045,.04)
   .box('#fffbea',.239,.987,.022,.127,.127,.021,0,Math.PI*.25)
   .build(parent)
  parent.rotation.y=Math.PI*.25
  ring(parent,.78,.042,tint,0,.021,0,.88);ring(parent,.692,.015,'#ffeeba',0,.022,0,.94)
  disk(parent,.74,tint,0,.017,0,.18)
  this.root.add(parent)
  return {parent,p}
 })
 constructor(stage:Stage){stage.scene.add(this.root)}
 tick(stage:Stage){
  this.root.visible=stage.active==='town'
  for(const q of this.signs)q.parent.visible=distance(q.p,stage.hero)<17&&!stage.hero.armed&&!stage.frameAnchor
 }
}
