import {CylinderGeometry,Group,TorusGeometry,Vector3,type Object3D} from 'three'
import {createAvatar} from '../avatar/model.ts'
import {defaultLook,ensembles,type Avatar,type Pose} from '../avatar/options.ts'
import {size} from '../avatar/shirt.ts'
import {clamp,disk,disposeAll,Painted,tau} from '../activities/art.ts'
import {difference,distance,heading} from '../activities/life.ts'
import {bed} from './classGarden.ts'
import {riseAt} from './terrain.ts'
import type {Point} from './map.ts'

// 각 길의 양 끝에서 잠시 머문다. 화면을 벗어나도 서버 시각으로 다시 위치를 구한다.
export const neighbors=[
 // 화단 북서쪽 두 꽃 사이를 걷는다. 동쪽에서 도착한 학생의 얼굴과 모자가 겹치지 않는다.
 {id:'gardener',name:'정원사 봄이',from:{x:60.84,z:25.65},to:{x:59.75,z:25.82},speed:.77,scale:1.13},
 {id:'post',name:'우편배달부 솔',from:{x:56.1,z:4.6},to:{x:59,z:10.8},speed:1.18,scale:1.1},
 {id:'guide',name:'풀밭 해설사 여울',from:{x:57,z:46.3},to:{x:57,z:42},speed:1.05,scale:1.09},
] as const
export type Neighbor=typeof neighbors[number]
export type Shift='morning'|'day'|'evening'
export function shiftAt(now:number):Shift{
 const hour=(Math.floor(now/3600000)+9)%24
 return hour>=6&&hour<11?'morning':hour>=11&&hour<17?'day':'evening'
}
const ease=(t:number)=>t*t*(3-2*t)
export function routine(n:Neighbor,now:number,shift:Shift){
 const {from,to,speed,id}=n
 const length=Math.hypot(to.x-from.x,to.z-from.z)
 const duration=length/speed
 const home=id==='gardener'?6:shift==='morning'?2.4:4
 const away=shift==='evening'?5:2.6
 const t=(now*.001+(id==='post'?6:id==='guide'?9:0))%(2*duration+home+away)
 const out=t<home+duration,wait=out?home:away,phase=t-(out?0:home+duration)
 const u=clamp((phase-wait)/duration)
 const f=out?u:1-u
 return {
  x:from.x+(to.x-from.x)*f,z:from.z+(to.z-from.z)*f,
  yaw:heading(out?from:to,out?to:from),move:u>0?speed:0,step:(out?u:u+1)*length/n.scale/1.05,
  stop:phase<wait?phase:-1,home:out
 }
}

// 겨울에도 알아볼 수 있도록 옷과 별도로 밀짚모자, 배달 모자, 쌍안경을 더한다.
function costume(n:Neighbor){
 const garden=n.id==='gardener',post=n.id==='post'
 const look=garden?{...defaultLook(1),...ensembles[6],top:6,hair:3,hairColor:2}:
   post?{...defaultLook(2),hair:12,top:2,topColor:4,bottom:1,bag:2,bagColor:5}:
   {...defaultLook(3),...ensembles[7],top:7,hair:9,hairColor:1}
 const avatar=createAvatar(look,{lite:true})
 avatar.root.scale.setScalar(n.scale)
 const p=new Painted()
 if(garden){
  p.add(new CylinderGeometry(.395,.41,.032,26),'#f4c15d',0,.232,0)
   .add(new CylinderGeometry(.204,.262,.163,20),'#ffdb82',0,.32,0)
   .add(new CylinderGeometry(.252,.268,.052,20),'#137b6b',0,.271,0)
  for(let k=0;k<8;k++)p.oval('#fff4da',.15+.055*Math.cos(k*tau/8),.29+.055*Math.sin(k*tau/8),.219,.036,.028,.018)
  p.oval('#fa8f2d',.15,.29,.239,.036,.036,.02)
 }else if(post){
  p.add(new CylinderGeometry(.20,.251,.13,20),'#2960a0',0,.265,0)
   .oval('#2960a0',0,.328,0,.20,.063,.20,0,0,18)
   .oval('#ffbe52',0,.187,.222,.222,.025,.148,0,0,18)
   .box('#fff9da',0,.275,.248,.106,.066,.023)
  for(const d of [-1,1])p.box('#176098',d*.024,.285,.262,.06,.01,.008,0,d*.56)
 }else{
  for(const d of [-1,1])p.rod('#3b5251',d*.062,.257,.174,.049,.176,0,.22)
   .rod('#ffe499',d*.062,.184,.158,.053,.032,0,.22)
   .box('#835034',d*.085,.36,.114,.013,.16,.014,0,d*.22)
  p.box('#24403f',0,.25,.173,.105,.048,.056)
 }
 const extra=p.build(avatar.root)
 if(garden||post){
  avatar.root.getObjectByName('머리')!.add(extra)
  extra.scale.set(1/size.width,1/size.head,1/size.depth)
 }else avatar.root.getObjectByName('상체')!.add(extra)
 return {avatar,dispose(){disposeAll(extra);avatar.dispose()}}
}

// 주전자 손잡이의 꼭대기가 손바닥을 따라가고 주둥이 끝에서 물줄기가 시작된다.
export function wateringCan(scene:Object3D){
 const root=new Group(),can=new Group(),spout=new Vector3()
 root.name='물뿌리개';root.visible=false
 scene.add(root);root.add(can)
 const p=new Painted()
 p.add(new CylinderGeometry(.124,.136,.206,14),'#0ea79b',0,-.248,0)
  .add(new CylinderGeometry(.133,.133,.022,14),'#ffe296',0,-.15,0)
  .add(new TorusGeometry(.119,.019,6,16,Math.PI),'#245f60',0,-.147,0,0,Math.PI/2)
  .rod('#20b8ac',0,-.207,.207,.037,.283,0,.96,.025)
  .rod('#ffcb54',0,-.119,.337,.044,.073,0,.96,.071)
  .oval('#ffefbd',-.129,-.249,0,.012,.047,.048)
  .build(can)
 const drops=new Painted()
 for(let i=0;i<6;i++)drops.oval(i%2?'#65d8f5':'#e1ffff',.025*Math.cos(i*2.4),0,.025*Math.sin(i*2.4),.014,.026,.014)
 const first=drops.build(root,true)
 const stream=[first]
 for(let i=1;i<8;i++){const q=first.clone();stream.push(q);root.add(q)}
 const hand=new Vector3()
 function pour(avatar:Avatar,yaw:number,phase:number,to:Point){
  root.visible=true
  avatar.root.getObjectByName('손')!.getWorldPosition(hand)
  can.position.copy(hand)
  can.rotation.set(.09+.99*ease(clamp(Math.sin(Math.PI*phase)*1.28)),yaw,0,'YXZ')
  spout.set(0,-.092,.368)
  can.localToWorld(spout)
  const floor=riseAt(to.x,to.z)+.105
  stream.forEach((o,i)=>{
   const u=(phase*2.95+i/stream.length)%1
   o.visible=phase>.2&&phase<.915&&phase>.2+u*.15&&phase<.74+u*.175
   if(!o.visible)return
   o.position.set(spout.x+(to.x-spout.x)*u,spout.y*(1-u)+floor*u+.26*u*(1-u),spout.z+(to.z-spout.z)*u)
  })
 }
 return {root,pour,dispose:()=>disposeAll(root)}
}

export function resident(scene:Object3D,n:Neighbor){
 const root=new Group()
 scene.add(root);root.name=n.name
 const suit=costume(n),avatar=suit.avatar
 root.add(avatar.root)
 const shade=disk(root,.34,'#304938',0,.031,0,.25)
 shade.scale.set(1,.77,1)
 const pos=root.position
 const garden=n.id==='gardener'
 const can=garden?wateringCan(scene):undefined
 let yaw=0,greeting=-10,near=false
 let pace=1,previous=0,paused=0,walking=false
 function hide(){
  root.visible=false
  if(can)can.root.visible=false
  near=false;paused=0;walking=false
 }
 function update(dt:number,now:number,shift:Shift,hero:Point,talk:boolean,still:boolean,pathOpen:boolean){
  const t=now*.001
  // 다가오는 학생에게 인사하며 멈춘다. 대화가 끝나면 멈췄던 걸음부터 이어 걷는다.
  const listening=talk||garden&&distance(hero,bed)<(near?3.65:2.8)
  const target=listening?0:1
  if(!root.visible)pace=target
  else {
   pace+=(target-pace)*(1-Math.exp(-dt*10))
   if(Math.abs(target-pace)<.004)pace=target
   paused+=Math.max(0,now-previous)*(1-pace)
  }
  previous=now
  const route=routine(n,now-paused,shift)
  // 편집된 길이 막힌 경우에는 통과하거나 순간 이동하지 않고 출발 지점에서 일한다.
  if(!pathOpen)Object.assign(route,{...n.from,move:0,stop:t%6,home:true})
  const dx=route.x-hero.x,dz=route.z-hero.z
  const seen=listening||dx*dx+dz*dz<(near?25:12)
  if(seen&&!near)greeting=t
  near=seen
  const hello=(t-greeting)/1.48
  const pour=garden&&route.home&&route.stop>1.5&&route.stop<3.5&&!listening
  walking=route.move*pace>.06
  const toward=listening?heading(route,hero):walking?route.yaw:pour?heading(route,bed):near?heading(route,hero):route.home?-.55:2.66
  yaw=root.visible?yaw+difference(toward,yaw)*(1-Math.exp(-dt*10)):toward
  root.visible=true
  pos.set(route.x,riseAt(route.x,route.z),route.z)
  avatar.root.rotation.y=yaw
  const pose:Pose={action:'idle',phase:0,time:still?0:t%3600,move:0,combo:0,expression:'smile'}
  if(walking)Object.assign(pose,{action:'walk',phase:Math.abs(route.step)%1,move:route.move*pace})
  else if(pour)Object.assign(pose,{action:'tool',phase:(route.stop-1.5)/2,expression:'focus'})
  else if(hello>=0&&hello<1&&!still)Object.assign(pose,{greeting:'wave',phase:hello})
  else if(!still&&route.stop>.3&&route.stop<1.8&&shift!=='morning'&&!near)
   Object.assign(pose,{action:n.id==='post'?'tool':'pick',phase:(route.stop-.3)/1.5,expression:'focus'})
  avatar.pose(pose)
  if(can){
   if(pour)can.pour(avatar,yaw,pose.phase,bed)
   else can.root.visible=false
  }
 }
 hide()
 return {root,pos,update,hide,get walking(){return walking},dispose(){suit.dispose();can?.dispose();disposeAll(root)}}
}
