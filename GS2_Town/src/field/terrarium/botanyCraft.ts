import * as T from 'three'
import {plantBed} from './forestProps.ts'
export const {sin,cos,PI,pow,sqrt,abs,max,min,exp}=Math
export const tau=2*PI
export type P=T.Vector3
export const p=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const ray=(a:number,r=1,y=0)=>p(r*cos(a),y,r*sin(a))
export const c=(hex:number)=>new T.Color(hex)
export const rng=(seed:number)=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296
export const sm=(v:number)=>{const a=min(1,max(0,v));return a*a*(3-2*a)}
export const ramp=(age:number,start:number,duration:number)=>sm((age-start)/duration)
export const pulse=(age:number,duration=5)=>ramp(age,0,.65)*(1-ramp(age,duration-1,1))
export const up=p(0,1)
export const forward=p(0,0,1)
export function group(parent:T.Object3D,at=p()){
 const g=new T.Group();g.position.copy(at);parent.add(g);return g
}

// 풍향과 세기가 매번 서로 다른 간격으로 바뀐다.
export function slowWind(random:()=>number){
 let from=0,to=0,mark=-1,span=0
 return (t:number)=>{
  if(t>=mark+span||t<mark){
   from=to;to=random()*1.6-.8;span=.84+random()*3.4;mark=t
  }
  return T.MathUtils.lerp(from,to,sm((t-mark)/span))
 }
}

// 공통 무늬판. 잎맥 · 꽃잎의 결 · 색소 반점 · 모래와 흙.
export function tex(random:()=>number){
 if(typeof document==='undefined')return null
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=1024
 const ctx=canvas.getContext('2d')!
 ctx.fillStyle='#ffffff';ctx.fillRect(0,0,1024,1024)
 for(let k=0;k<4;k++){
  ctx.save();ctx.translate(k%2*512,Math.floor(k/2)*512)
  ctx.beginPath();ctx.rect(0,0,512,512);ctx.clip()
  for(let i=0;i<(k===3?15900:4200);i++){
   ctx.beginPath();ctx.fillStyle=k===3?(i%4?'#46332156':'#f5b37880'):'#71542c12'
   ctx.ellipse(random()*512,random()*512,.3+random()*(k===3?4:1.5),random()*5,random()*.8,0,tau)
   ctx.fill()
  }
  if(k===2){
   for(let i=0;i<150;i++){
    ctx.beginPath();ctx.fillStyle=i%2?'#761431b7':'#a7332084'
    ctx.ellipse(random()*512,random()*512,1+random()*13,1+random()*9,tau*random(),0,tau);ctx.fill()
   }
  }
  if(k<2)for(let j=0;j<77;j++){
   ctx.strokeStyle=k?'#a3445320':j%6?'#5f7d5035':'#46724770'
   ctx.lineWidth=k?1.63:j%6?1:3.8
   for(const s of [-1,1]){
    const y=581-j*7
    ctx.beginPath()
    if(k){const x=random()*512;ctx.moveTo(244+x*.05,510);ctx.bezierCurveTo(x,244,x+21,144,x,0)}
    else {ctx.moveTo(256,y);ctx.bezierCurveTo(256+56*s,y-43,256+191*s,y-77,256+259*s,y-174)}
    ctx.stroke()
   }
  }
  if(!k){
   ctx.fillStyle='#ffffff';ctx.fillRect(248,0,16,512)
   ctx.fillStyle='#245a365a';ctx.fillRect(261,0,5,512)
  }
  ctx.restore()
 }
 const tex=new T.CanvasTexture(canvas)
 tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=2
 return tex
}

function basis(n:P){
 const a=n.clone().normalize()
 const b=p().crossVectors(a,abs(a.z)>.91?up:forward).normalize()
 const d=b.clone().cross(a)
 return (angle:number,r=1)=>b.clone().multiplyScalar(cos(angle)*r).addScaledVector(d,sin(angle)*r)
}

export class Sprig{
 pos:number[]=[]
 colors:number[]=[]
 uv:number[]=[]
 ix:number[]=[]
 mesh?:T.Mesh<T.BufferGeometry,T.MeshPhongMaterial>
 grid(m:number,n:number,layer:number,fn:(u:number,t:number)=>[P,T.Color]){
  const base=this.pos.length/3
  for(let j=0;j<=n;j++)for(let i=0;i<=m;i++){
   const u=i/m,t=j/n
   const [point,col]=fn(u,t)
   this.pos.push(point.x,point.y,point.z)
   this.colors.push(col.r,col.g,col.b)
   this.uv.push(layer<0?.002:(layer%2+.005+.99*u)*.5,layer<0?.998:1-(Math.floor(layer/2)+.995-.99*t)*.5)
   if(i<m&&j<n){
    const q=base+j*(m+1)+i,w=m+1
    this.ix.push(q,q+w,q+1,q+1,q+w,q+w+1)
   }
  }
 }
 oval(center:P,r:P,tint:number,segments=9,axis?:P){
  const q=axis?new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize()):null
  this.grid(segments,max(3,Math.round(segments*.64)),-1,(u,t)=>{
   const d=ray(tau*u,sin(PI*t),-cos(PI*t)).multiply(r)
   if(q)d.applyQuaternion(q)
   return [d.add(center),c(tint).multiplyScalar(.54+.57*t)]
  })
 }
 stick(a:P,b:P,width:number,tint:number,end=width,sides=5){
  const radial=basis(b.clone().sub(a))
  this.grid(sides,1,-1,(u,t)=>[radial(u*tau,t?end:width).add(t?b:a),c(tint).multiplyScalar(.84+.16*t)])
 }
 curve(path:P[],r:number,color:number,end=r,steps=9,sides=6){
  const spline=new T.CatmullRomCurve3(path)
  const frame=spline.computeFrenetFrames(steps,false)
  let o=p(),a=p(),b=p()
  this.grid(sides,steps,-1,(u,t)=>{
   const i=Math.round(t*steps)
   if(!u){o=spline.getPointAt(t);a=frame.normals[i];b=frame.binormals[i]}
   const w=r+(end-r)*t
   return [o.clone().addScaledVector(a,cos(u*tau)*w).addScaledVector(b,sin(u*tau)*w),c(color).multiplyScalar(.72+.28*t)]
  })
 }
 leaf(base:P,axis:P,wide:P,width:number,tint:number,bend=.08,kind:'leaf'|'petal'|'saw'|'lobed'|'round'|'heart'='leaf',steps=8){
  const s=wide.clone().normalize(),n=axis.clone().cross(s).normalize()
  if(n.y<0)n.negate()
  const floral=kind==='petal'
  this.grid(steps<6?2:6,steps,floral?1:0,(u,t)=>{
   const a=u*2-1
   let w=.014+pow(max(0,sin(PI*pow(t,floral?1.42:kind==='heart'?.7:1))),kind==='round'?.37:floral?.53:.75)
   const point=base.clone().addScaledVector(axis,t)
   if(kind==='heart')point.addScaledVector(axis,-.16*a*a*pow(1-t,3))
   if(kind==='saw')w*=.88+.12*cos(t*steps*PI)
   if(kind==='lobed'){
    w*=.69+.31*cos(t*steps*PI/2)
    point.addScaledVector(axis,-.1*abs(a)*w)
   }
   const lift=bend*sin(t*PI)+width*(.28*a*a+.12*sin(t*5)*a)*sin(PI*t)
   point.addScaledVector(s,a*w*width).addScaledVector(n,lift)
   return [point,c(tint).multiplyScalar((floral?.59+.65*t:.42+.79*t)*(u===.5?1.19:1))]
  })
 }
 bloom(base:P,normal:P,r:number,n:number,color:number,core:number,width=.29,rise=.17){
  const radial=basis(normal),axis=normal.clone().normalize()
  for(let j=0;j<n;j++){
   const a=j*tau/n
   this.leaf(base,radial(a,r).addScaledVector(axis,r*rise),radial(a+PI/2),r*width,color,.08*r,'petal',r>.26?9:5)
  }
  this.oval(base.clone().addScaledVector(axis,r*.134),p(.28,.15,.28).multiplyScalar(r),core,11,axis)
  for(let j=0;j<24;j++){
   const d=sqrt(j/24)
   this.oval(base.clone().add(radial(j*2.399,d*.26*r)).addScaledVector(axis,r*(.29-.09*d)),p(.033,.054,.033).multiplyScalar(r),j%2?0xffc939:0xffe582,5,axis)
  }
 }
 build(parent:T.Group,map:T.Texture|null){
  if(!this.pos.length)return
  const g=new T.BufferGeometry()
  for(const [key,data,size] of [['position',this.pos,3],['color',this.colors,3],['uv',this.uv,2]] as const)
   g.setAttribute(key,new T.Float32BufferAttribute(data,size))
  g.setIndex(this.ix)
  g.computeVertexNormals()
  const material=new T.MeshPhongMaterial({vertexColors:true,map,side:T.DoubleSide,shininess:23,specular:0x141110})
  const mesh=this.mesh=new T.Mesh(g,material)
  mesh.receiveShadow=mesh.castShadow=true
  parent.add(mesh)
  this.pos=[];this.ix=[];this.colors=[];this.uv=[]
 }
}

export type Bed='moss'|'farm'|'pond'|'sand'|'bog'|'pool'
export type Specimen={center:number;radius:number;bed:Bed;grow:(s:Plant)=>void}
export type Plant={root:T.Group;body:T.Group;main:Sprig;random:()=>number;radius:number;start:number
 part:(parent?:T.Group,at?:P)=>[Sprig,T.Group];build:()=>void
 animate:(t:number,age:number,wind:number)=>string;trigger:(t:number)=>void}
export function plant(scene:T.Scene,map:T.Texture|null,random:()=>number,spec:Specimen,x:number,z:number):Plant{
 const y=spec.bed==='pond'?1.17:spec.bed==='pool'?1.21:1
 const root=group(scene,p(x,y+spec.center,z))
 const body=group(root,p(0,-spec.center))
 const batches:[Sprig,T.Group][]=[]
 const part=(parent=body,at=p()):[Sprig,T.Group]=>{
  const row:[Sprig,T.Group]=[new Sprig(),group(parent,at)]
  batches.push(row)
  return row
 }
 const s:Plant={root,body,main:part()[0],random,radius:spec.radius,start:-1e9,
  part,build(){for(const [b,o] of batches)b.build(o,map);batches.length=0},
  trigger(t){s.start=t},animate(){return '관찰 중'}}
 return s
}

// 관찰 구역은 같은 숲의 서로 다른 생육 환경이다. 물 위로 떠 있는 잎은 아래에서도 관찰된다.
export function bed(s:Plant,type:Bed){
 const {x,z}=s.root.position,y=s.root.position.y+s.body.position.y
 plantBed(s.root.parent!,type,x,y,z)
}
