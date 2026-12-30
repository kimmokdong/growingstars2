import * as T from 'three'
import {Painted,mesh,disposeAll} from '../activities/art.ts'
import {wildModel} from '../field/wildModel.ts'
import type {FishInfo} from './species'
const tau=2*Math.PI

// 입 쪽으로 갈수록 커지는 아가미와 색 띠를 좌우에 맞춰 그린다. 네 종류 모두 같은 UV 규약을 쓴다.
function scales(f:FishInfo){
 const c=document.createElement('canvas');c.width=512;c.height=256
 const ctx=c.getContext('2d')!
 const grad=ctx.createLinearGradient(0,0,0,256)
 grad.addColorStop(0,f.back);grad.addColorStop(.37,f.hue);grad.addColorStop(.56,f.hue)
 grad.addColorStop(.83,f.belly);grad.addColorStop(1,f.belly)
 ctx.fillStyle=grad;ctx.fillRect(0,0,c.width,c.height)
 const oval=(x:number,y:number,w:number,h:number,fill:string,rot=0)=>{
   ctx.beginPath();ctx.ellipse(x,y,w,h,rot,0,tau);ctx.fillStyle=fill;ctx.fill()
 }
 const stripe=(col:string,width:number,offset:number)=>{
  ctx.strokeStyle=col;ctx.lineWidth=width
  ctx.beginPath();ctx.moveTo(0,119+offset);ctx.quadraticCurveTo(245,149+offset,401,118+offset);ctx.stroke()
 }
 if(f.id==='koi'){
   for(const [x,y,w,h] of [[58,60,42,63],[172,99,38,57],[306,53,71,99],[425,26,44,55],[333,115,22,34]]){
    oval(x,y,w,h,f.spot,-.15)
    oval(x+w*.36,y+h*.39,w*.51,h*.37,f.spot,.3)
   }
   oval(247,117,17,27,'#514048',-.58);oval(294,174,11,15,'#474349')
 }else if(f.id==='loach'){
   stripe('#726034',46,-3)
   for(let i=0;i<19;i++){
    const x=12+20*i
    oval(x,123+Math.sin(.17*i)*12,7,14+8*Math.cos(i*4),f.spot,.19)
    oval(x+6,58+10*Math.cos(i*3.1),10,22+7*Math.sin(i*5),'#3d463479',-.3)
   }
 }else if(f.id==='silver'){
   stripe('#004f6b',31,-7);stripe('#e7ffff',11,-18)
   for(let i=0;i<9;i++)oval(43+i*39,123+Math.sin(i*.37)*14,5.6,9.3,f.spot,.19)
 }else{
   oval(429,157,44,34,'#ea6438');oval(443,142,14,8,'#fff7d9')
   for(let i=0;i<6;i++)oval(113+43*i,45,13,49+22*Math.cos(i*3.1),'#ba5d2544',.22)
 }
 // 먼 곳에서는 색 띠가, 가까이에서는 엇갈린 비늘이 보인다.
 const cell=f.id==='loach'?15:f.id==='koi'?30:25
 for(let row=0;row<7;row++){
  for(let x=50+row%2*cell/2;x<=371;x+=cell){
   const y=44+row*21
   ctx.strokeStyle='#321d171f';ctx.lineWidth=2
   ctx.beginPath();ctx.arc(x,y,cell*.54,1.2,4.65);ctx.stroke()
   ctx.strokeStyle='#fffbe94a';ctx.lineWidth=2.1
   ctx.beginPath();ctx.arc(x+1,y+3,cell*.51,1.36,3.43);ctx.stroke()
  }
 }
 for(const [x,color,w] of [[386,'#56261f77',4],[390,'#fffbd669',3]] as const){
  ctx.strokeStyle=color;ctx.lineWidth=w
  ctx.beginPath();ctx.moveTo(x,74);ctx.quadraticCurveTo(x-40,155,x+22,197);ctx.stroke()
 }
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,12,12)
 const tex=new T.CanvasTexture(c)
 tex.colorSpace=T.SRGBColorSpace
 return tex
}
export function makeFish(f:FishInfo){
 if(f.waterway){
  const model=wildModel(f.id,f.name,.92,true),mouth=new T.Object3D()
  const pivot=f.id==='horse'?.44:.19
  model.shape.position.y=pivot
  mouth.position.set(0,f.id==='horse'?.29:0,f.id==='horse'?.12:.44)
  model.shape.add(mouth)
  return {root:model.root,pivot,mouth,ready:model.ready,dispose:model.dispose,swim(t:number,power=.8){
   model.animate(t*6*f.rate,power)
   model.shape.rotation.y=.115*Math.sin(t*5)*power
   model.shape.rotation.z=.055*Math.sin(t*2)*power
  }}
 }
 const root=new T.Group()
 root.name=f.name
 const body=new T.Group();root.add(body)
 const back=f.id==='loach',carp=f.id==='koi',plump=f.id==='sunny'
 const d=f.depth,b=f.girth
 const L=.855,z=(t:number)=>(t-.439)*L
 const xyz:number[]=[],uv:number[]=[],ink:number[]=[],tri:number[]=[]
 const v=(x:number,y:number,z:number,t=.01,w=.98,col?:T.Color)=>{
   xyz.push(x,y,z);uv.push(t,w);ink.push(col?.r??1,col?.g??1,col?.b??1)
 }
 const sheet=(m:number,n:number,sample:(t:number,r:number)=>void)=>{
  const start=xyz.length/3
  for(let i=0;i<=m;i++)for(let j=0;j<=n;j++){
   sample(i/m,j/n)
   if(i*j===0)continue
   const k=start+i*(n+1)+j
   tri.push(k-n-2,k-n-1,k,k-n-2,k,k-1)
  }
 }
 const surf=(t:number)=>{
  const arc=Math.sin(t*Math.PI)
  const r=(.34+.66*Math.pow(Math.sin(Math.PI*t*.837),.87))*(.77+.23*t)
  return Math.max(.008,(back?.85+.15*t:r)*Math.pow(arc,back?.24:.53)+.216*(1-t)**6+.091*t**13)
 }
 const mid=(t:number)=>d*(.088*Math.cos(t*7.2)-.062*t)
 sheet(36,24,(t,u)=>{
  const a=tau*u,profile=surf(t)
  const m=Math.sin(a)
  v(Math.cos(a)*profile*b,mid(t)+m*d*profile*(m<0&&plump?1.06:1),z(t),.012+t*.984,.5+m*.474)
 })
 const fin=new T.Color(f.fin),edge=fin.clone().lerp(new T.Color('#fff2ce'),.53)
 const ray=(a:number,h:number)=>fin.clone().multiplyScalar(1-.25*Math.cos(a*tau*9)**4).lerp(edge,Math.max(0,h-.69)*2.2)
 // 꼬리 끝의 갈라짐과 미꾸리의 둥근 꼬리를 구분한다.
 sheet(6,26,(u,t)=>{
  const a=t*2-1
  const spread=back?.107:plump?.182:.156
  const sz=back?.184-.05*a*a:.178+.066*Math.pow(Math.abs(a),1.24)-.028*a**8
  v(.01*Math.sin(tau*t)*u,mid(.04)+a*(spread*u+d*.17),z(.045)-sz*u,.01,.98,ray(t,u))
 })
 sheet(18,4,(u,t)=>{
  const q=.224+u*.456
  const arc=Math.sin(Math.PI*u)
  v(0,mid(q)+d*surf(q)*.82+t*(.032+arc**.63*(back?.044:plump?.146:.092)),z(q)-t*.07,.01,.98,ray(u,t))
 })
 for(const sign of [-1,1])for(const a of [0,1]){
  sheet(12,5,(u,t)=>{
    const q=a?.65:.372
    const curve=Math.sin(u*Math.PI)
    const w=(a?1:.61)*t
    v(sign*(b*surf(q)*.72+w*(.075+.047*curve)),mid(q)-d*(a?.18:.69)-w*(.045+.04*curve)+.052*(u-.5),
       z(q)+(u-.5)*.076-w*(.137*curve+.038),.01,.98,ray(u,t))
  })
 }
 const skin=new T.BufferGeometry()
 skin.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
 skin.setAttribute('color',new T.Float32BufferAttribute(ink,3))
 skin.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 skin.setIndex(tri);skin.computeVertexNormals()
 // 위상이 다른 두 곡선으로 꼬리와 지느러미를 움직이고 눈과 입은 고정한다.
 const curves=[0,Math.PI/2].map(offset=>{
   const push=new Float32Array(xyz.length)
   for(let j=0;j<xyz.length;j+=3){
     const aft=Math.min(1,Math.max(0,(.17-xyz[j+2])/.749))
     push[j]=.192*aft**1.85*Math.sin(offset+5*aft)
     push[j+1]=.018*aft*Math.cos(offset+4.3*aft)
   }
   return new T.BufferAttribute(push,3)
 })
 skin.morphTargetsRelative=true;skin.morphAttributes.position=curves
 const coat=mesh(body,skin,new T.MeshLambertMaterial({map:scales(f),vertexColors:true,side:T.DoubleSide}))
 const parts=new Painted()
 const q=.855,eyeR=back?.021:.034
 for(const s of [-1,1]){
  const x=b*surf(q)*.9,y=d*.214
  parts.oval('#522f26',s*x,y,z(q),.017,eyeR*1.16,eyeR*1.18,0,0,12)
    .oval('#ffd165',s*(x+.005),y,z(q),.017,eyeR,eyeR,0,0,12)
    .oval('#192838',s*(x+.014),y,z(q)+.003,.015,eyeR*.86,eyeR*.84,0,0,14)
    .oval('#fffceb',s*(x+.026),y+eyeR*.35,z(q)+.012,.006,eyeR*.33,eyeR*.36)
  if(back||carp){
    for(let k=0;k<(back?2:1);k++){
     const v0=new T.Vector3(s*.011,0,z(.994)),v1=new T.Vector3(s*(.047+k*.024),-.026,z(1)+.028),v2=new T.Vector3(s*(.059+k*.021),-.053-k*.012,z(1)-k*.019)
     parts.add(new T.TubeGeometry(new T.QuadraticBezierCurve3(v0,v1,v2),7,.0036,4,false),'#945537')
    }
  }
 }
 parts.oval('#bc5b3a',0,mid(1)-.009,z(.997),.026,.011,.012)
 parts.oval('#fff4d0',0,mid(1)-.013,z(.997)+.003,.021,.005,.013)
 parts.build(body)
 const y=new T.Box3().setFromObject(body).min.y
 body.position.y=-y
 function swim(t:number,power=.8){
   const angle=t*8.46*f.rate
   const m=coat.morphTargetInfluences!
   m[0]=Math.sin(angle)*power;m[1]=Math.cos(angle)*power
   body.rotation.y=.146*Math.sin(angle-.8)*power
   body.rotation.z=.118*Math.cos(.5*angle)*power
 }
 const mouth=new T.Object3D()
 mouth.position.set(0,mid(1)-.006,z(1))
 body.add(mouth)
 return {root,swim,mouth,pivot:-y,dispose:()=>disposeAll(root)}
}
