import * as T from 'three'
import {Painted,mesh,ring,flat,disposeAll,clamp} from '../activities/art'
import {spindle} from '../avatar/angling'
import {WATER_LEVEL as level} from '../town/map'
import type {Point} from '../town/map'

const red='#ed5e46',navy='#27454c',gold='#f6d28a'
export function makeRod(){
 const root=new T.Group()
 root.name='갈대빛 낚싯대'
 const handle=new Painted()
 handle.rod('#a7542f',0,0,-.038,.025,.326,0,Math.PI/2,.022)
 const wrap=['#986540','#b58052','#c9935f','#ca985e','#ad7547']
 for(let i=0;i<11;i++)handle.rod(wrap[i%5],0,0,-.173+i*.023,.027,.0222,0,Math.PI/2)
 for(const z of [-.2,.067,.122])handle.rod(gold,0,0,z,.028,.024,0,Math.PI/2)
 handle.rod(navy,0,0,-.22,.032,.045,0,Math.PI/2)
 const {x,y,z,radius}=spindle
 handle.rod(navy,0,y*.55,z,.018,.065)
 handle.rod(navy,.006,y,z,.069,.091,Math.PI/2)
 handle.rod('#f29d41',.01,y,z,.075,.055,Math.PI/2)
 handle.rod('#ffce64',.053,y,z,.051,.019,Math.PI/2)
 for(let i=0;i<8;i++)handle.rod(navy,.064,y+.032*Math.sin(i*Math.PI/4),z+.032*Math.cos(i*Math.PI/4),.008,.008,Math.PI/2)
 handle.build(root)
 const winder=new T.Group()
 winder.position.set(0,y,z);root.add(winder)
 new Painted().rod('#634037',.075,0,0,.011,.035,Math.PI/2).rod('#ffcc67',.094,radius*.5,0,.009,radius+.008)
 .rod(navy,x-.012,radius,0,.016,.056,Math.PI/2).build(winder)
 let prior=root
 const parts:T.Group[]=[]
 for(let i=0;i<6;i++){
   const stem=new T.Group(),p=new Painted()
   prior.add(stem);stem.position.z=i?.263:.104
   const r=.0195-i*.0021
   p.rod(i%2?'#356e6b':'#2b535c',0,0,.133,r,.269,0,Math.PI/2,r-.0015)
   p.rod(i===5?red:gold,0,0,.254,r+.002,.027,0,Math.PI/2)
   if(i%2===1){
     p.rod(navy,0,-r-.009,.236,.005,.026)
     p.add(new T.TorusGeometry(.012,.0037,5,12),gold,0,-r-.022,.236)
   }
   if(i===5)p.rod('#fb443e',0,0,.249,.011,.073,0,Math.PI/2)
   p.build(stem);parts.push(stem);prior=stem
 }
 const tip=new T.Object3D()
 prior.add(tip);tip.position.z=.283
 function bend(load:number,crank:number,side:number){
   winder.rotation.x=crank
   for(let i=0;i<parts.length;i++){
    const s=parts[i],k=i/5
    s.rotation.x=(.004+load*(.044+.076*k))*(.1+.9*k)
    s.rotation.y=side*.031*k
   }
 }
 // 손잡이와 릴은 양손에 고정하고, 접힌 대의 마디만 차례로 밀어 펴 준다.
 function extend(amount:number){
   for(let i=1;i<parts.length;i++){
     const t=clamp(amount*1.36-(i-1)*.09)
     parts[i].position.z=.037+.226*t
   }
 }
 return {root,tip,bend,extend}
}
export function makeFloat(){
 const root=new T.Group()
 root.name='꼬마 등대 찌'
 new Painted()
  .rod(navy,0,.038,0,.016,.413)
  .oval('#fef7cf',0,.037,0,.079,.139,.079,0,0,14)
  .oval(red,0,.092,0,.079,.093,.079,0,0,14)
  .rod(navy,0,.053,0,.079,.021)
  .rod('#fff197',0,.197,0,.013,.065)
  .oval(red,0,.254,0,.029,.042,.029)
  .oval('#ffffff',.046,.128,.057,.017,.022,.008)
  .build(root)
 return root
}
// 낚싯줄은 버퍼 하나를 재사용한다. 시작점은 팔과 여섯 마디를 모두 움직인 뒤의 끝점이다.
export function line3(parent:T.Group){
 const n=24,m=5,indices:number[]=[]
 const geo=new T.BufferGeometry(),data=new T.BufferAttribute(new Float32Array((n+1)*m*3),3).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('position',data)
 for(let i=1;i<=n;i++)for(let j=0;j<m;j++){
   const a=i*m+j,b=i*m+(j+1)%m
   indices.push(a,b,b-m,b-m,a-m,a)
 }
 geo.setIndex(indices)
 const cord=mesh(parent,geo,flat('#fffde0',.96))
 cord.frustumCulled=false
 const x=new T.Vector3(),y=new T.Vector3(),p=new T.Vector3(),d=new T.Vector3(),up=new T.Vector3(0,1,0),right=new T.Vector3(1,0,0)
 function update(start:T.Vector3,end:T.Vector3,sag:number,sway:number){
   for(let i=0;i<=n;i++){
    const t=i/n
    d.copy(end).sub(start)
    d.y-=sag*4*(1-2*t)
    d.z+=sway*Math.PI*Math.cos(Math.PI*t)
    d.normalize()
    x.crossVectors(d,Math.abs(d.y)>.91?right:up).normalize()
    y.crossVectors(x,d)
    p.lerpVectors(start,end,t)
    p.y-=sag*4*t*(1-t);p.z+=sway*Math.sin(Math.PI*t)
    for(let j=0;j<m;j++){
      const a=j/m*Math.PI*2,u=.0062*Math.cos(a),v=.0062*Math.sin(a)
      data.setXYZ(i*m+j,p.x+x.x*u+y.x*v,p.y+x.y*u+y.y*v,p.z+x.z*u+y.z*v)
    }
   }
   data.needsUpdate=true
 }
 return {cord,update}
}
export class Ripples{
 root=new T.Group()
 private rings=Array.from({length:5},()=>ring(this.root,1,.043,'#e8fff6',0,.035,0,.8))
 private ripples=this.rings.map(o=>({o,age:99,duration:1.52,power:1}))
 private last=0
 private drops=new T.InstancedMesh(new T.SphereGeometry(1,6,4),flat('#dcfff8',.91),21)
 private ghost=new T.Object3D()
 private water=99
 private spray=1
 private start={x:0,z:0}
 constructor(parent:T.Group){
   parent.add(this.root);this.root.add(this.drops)
   this.drops.frustumCulled=false;this.drops.count=0
   for(const r of this.rings)r.visible=false
 }
 ring(p:Point,power=1){
   const a=this.ripples[this.last++%5];a.age=0;a.duration=1+.42*power;a.power=power
   a.o.position.set(p.x,level+.024,p.z)
 }
 splash(p:Point,power=1){
   this.ring(p,power);this.start={x:p.x,z:p.z};this.water=0;this.spray=power
 }
 tick(dt:number){
  for(const r of this.ripples){
    const t=(r.age+=dt)/r.duration
    r.o.visible=t<1
    if(t>=1)continue
    r.o.scale.setScalar(.06+(.5+Math.sqrt(t)*.48)*r.power*(1-(1-t)**2))
    ;(r.o.material as T.Material).opacity=(1-t)*.89
  }
  if(this.water>1)return
  this.water+=dt
  let k=0
  const o=this.ghost,t=this.water,power=this.spray
  for(let j=0;j<21;j++){
    const a=j*2.398,r=(.51+Math.sin(j*34.1)*.314)*power,jump=1.32+Math.cos(j*3.234)*.713
    const height=jump*t*power-3.73*t*t
    if(height<=0)continue
    const v=.016+.022*power*clamp(height*5)
    o.position.set(this.start.x+r*t*Math.cos(a),level+.04+height,this.start.z+r*t*Math.sin(a))
    o.scale.set(v,v*(1.21+.75*jump),v);o.rotation.set(a*.13,0,Math.sin(a)*.54)
    o.updateMatrix();this.drops.setMatrixAt(k++,o.matrix)
  }
  this.drops.count=k;this.drops.instanceMatrix.needsUpdate=true
 }
 dispose(){this.drops.dispose();disposeAll(this.root)}
}
