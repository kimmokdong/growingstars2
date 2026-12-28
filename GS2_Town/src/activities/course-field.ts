import * as T from 'three'
import type {Stage} from '../stage'
import type {Point} from '../town'
import type {Student} from '../data'
import {place} from '../navigation'
import {distance} from './life'
import {boardCourse,rulerSegment,circularPad,eraser,stain,cursor,signal,bridge,ink,beats} from './course-art'
import {clamp,ring} from './art'

const yard=place('quest'),k=Math.SQRT1_2
export const localCourse=(p:Point)=>({x:((p.x-yard.x)-(p.z-yard.z))*k,z:((p.x-yard.x)+(p.z-yard.z))*k})
export const onGrass=(p:Point)=>({x:yard.x+(p.x+p.z)*k,z:yard.z+(p.z-p.x)*k})
export const courseStart:Point=onGrass(bridge[0])

export function bridgeGap(p:Point,a:Point,b:Point){
 const x=b.x-a.x,z=b.z-a.z
 const f=clamp(((p.x-a.x)*x+(p.z-a.z)*z)/(x*x+z*z))
 return Math.hypot(p.x-a.x-x*f,p.z-a.z-z*f)
}

function build(root:T.Group){
 boardCourse(root)
 const pads=bridge.map((p,i)=>circularPad(root,p,i?'#72bb8e':'#ffca51'))
 const rulers=bridge.slice(0,-1).map((p,i)=>rulerSegment(root,p,bridge[i+1]))
 const stains=ink.map((_,i)=>stain(root,i))
 const signals=beats.map(p=>signal(root,p))
 const rubber=eraser(root),pointer=cursor(root)
 const padLight=ring(root,.564,.038,'#fff5a8',0,.129,0,.95)
 return {pads,rulers,stains,signals,rubber,pointer,padLight}
}

// 마을에 한 벌만 놓고, 진행 중에도 같은 발판과 경첩을 계속 사용한다.
export class CourseField{
 readonly root=new T.Group()
 private content?:ReturnType<typeof build>
 private started=false
 private completed=false
 private raised=0
 private lastDisplay=-Infinity
 constructor(stage:Stage){
  this.root.name='잔디 마당 학용품 모험길'
  this.root.position.set(yard.x,0,yard.z)
  this.root.rotation.y=Math.PI*.25
  this.root.visible=false
  stage.scene.add(this.root)
 }
 private reset(success=false){
  const {rulers,pads,stains,signals,rubber,padLight,pointer}=this.content!
  this.completed=success
  for(const ruler of rulers)ruler.setOpen(success?1:0)
  pads.forEach((p,i)=>p.paint(success?0x148454:0x25564e,i===0?0xfeb92e:0x84c09c))
  for(const item of stains){
   item.o.visible=!success;item.o.scale.setScalar(1)
   item.spot.visible=false
  }
  for(const s of signals){
   s.pad.paint(success?0x218353:0x315980,success?0xa4dc93:0x7bc4c2)
   s.needle.visible=s.arc.visible=!success
   s.needle.scale.setScalar(.88)
   s.arc.material.color.set(0xffbf40)
   s.needle.material.color.set(0xfff6da)
  }
  rubber.visible=padLight.visible=pointer.visible=false
 }
 begin(){
  this.content??=build(this.root)
  this.root.visible=true
  this.started=true
  this.reset()
  return this.content
 }
 end(success:boolean){
  this.started=false
  this.reset(success)
  this.lastDisplay=-Infinity
 }
 tick(stage:Stage,s:Student){
  const h=stage.hero
  const near=stage.active==='town'&&distance(yard,h)<23
  this.root.visible=near
  const canWalk=near&&(!s.me.activity||s.me.activity.item==='quest')
  if(!canWalk&&this.raised){
   if(h.y===this.raised)h.y=0
   this.raised=0
  }
  if(!near){
   if(this.completed&&!this.started)this.reset()
   return
  }
  if(!this.content){
   this.content=build(this.root);this.reset()
  }
  const {signals,pointer,padLight}=this.content
  if(canWalk){
   const p=localCourse(h)
   // 발바닥만 낮은 원판과 자의 두께에 맞춘다. 이동 가능 영역은 마을과 같다.
   let y=0
   for(const a of bridge)y=Math.max(y,.098*clamp((.63-distance(a,p))/.19))
   for(const a of beats)y=Math.max(y,.098*clamp((.63-distance(a,p))/.19))
   for(let i=0;i<this.content.rulers.length;i++){
    const a=bridge[i],b=bridge[i+1],d=distance(a,b)
    const along=((p.x-a.x)*(b.x-a.x)+(p.z-a.z)*(b.z-a.z))/d
    const gap=bridgeGap(p,a,b)
    if(gap>.62||along<.34||along>d-.34)continue
    const lift=this.content.rulers[i].heightAt(along)
    y=Math.max(y,lift*clamp((.62-gap)/.16))
   }
   if(Math.abs(p.x-1.255)<.49&&Math.abs(p.z+2.62)<.96)y=Math.max(y,.061)
   h.y=y;this.raised=y
  }
  if(this.started)return
  // 멀리서는 움직이는 신호만 천천히 갱신한다.
  const t=stage.time
  if(t-this.lastDisplay<(distance(h,yard)>11?.125:.027)&&t>=this.lastDisplay)return
  this.lastDisplay=t
  if(!this.completed)signals.forEach((item,i)=>{
   const angle=t*(1.27+i*.12)+i*2.05
   item.needle.position.set(.638*Math.sin(angle),.109,.638*Math.cos(angle))
  })
  const ready=s.enabled.quest&&!s.me.activity
  pointer.visible=ready&&distance(h,courseStart)>.96
  padLight.visible=ready&&distance(h,courseStart)>.47
  const a=bridge[0]
  pointer.position.set(a.x,.53+.071*Math.sin(t*3.38),a.z)
  pointer.rotation.set(-.42,.36*Math.sin(t*2.1),0)
  padLight.position.set(a.x,.113,a.z)
  padLight.scale.setScalar(1+.053*Math.sin(t*4.4))
 }
}
