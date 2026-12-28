import {riseAt} from '../town/terrain.ts'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import type {Place} from './life'
export const tau=Math.PI*2
export const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(x,a))
export const flat=(c:string|number,opacity=1)=>new T.MeshBasicMaterial({color:c,transparent:opacity!==1,opacity,depthWrite:opacity===1,side:T.DoubleSide})
export const matte=(c:string|number)=>new T.MeshLambertMaterial({color:c,side:T.DoubleSide})
export function mesh<G extends T.BufferGeometry,M extends T.Material>(parent:T.Object3D,g:G,m:M,x=0,y=0,z=0){
 const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);return o
}
export function disk(parent:T.Object3D,r:number,c:string|number,x=0,y=.015,z=0,a=1){
 const o=mesh(parent,new T.CircleGeometry(r,48),flat(c,a),x,y,z)
 o.rotation.x=-Math.PI/2;return o
}
export function ring(parent:T.Object3D,r:number,w:number,c:string|number,x=0,y=.024,z=0,a=1){
 const o=mesh(parent,new T.RingGeometry(r-w,r,56),flat(c,a),x,y,z)
 o.rotation.x=-Math.PI/2;return o
}
export function groundShade(){
 const c=document.createElement('canvas');c.width=c.height=64
 const ctx=c.getContext('2d')!,grad=ctx.createRadialGradient(32,32,0,32,32,32)
 grad.addColorStop(0,'rgba(51,35,44,.46)');grad.addColorStop(.55,'rgba(51,41,32,.26)');grad.addColorStop(1,'rgba(51,43,37,0)')
 ctx.fillStyle=grad;ctx.fillRect(0,0,64,64)
 const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace
 return new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false})
}
export function disposeAll(o:T.Object3D){
 const geo=new Set<T.BufferGeometry>(),mat=new Set<T.Material>(),tex=new Set<T.Texture>()
 o.traverse(obj=>{
  const q=obj as T.Mesh
  if(q.geometry)geo.add(q.geometry)
  if(q.material)for(const m of Array.isArray(q.material)?q.material:[q.material]){
   mat.add(m);if('map' in m&&m.map instanceof T.Texture)tex.add(m.map)
  }
 })
 for(const g of geo)g.dispose()
 for(const m of mat)m.dispose()
 for(const t of tex)t.dispose()
 o.removeFromParent()
}
export class Painted{
 private parts:T.BufferGeometry[]=[]
 add(g:T.BufferGeometry,c:string|number,x=0,y=0,z=0,rx=0,ry=0,rz=0){
   const data=g.index?g.toNonIndexed():g
   data.deleteAttribute('uv')
   const count=data.getAttribute('position').count,colors=new Float32Array(count*3)
   const color=new T.Color(c)
   for(let i=0;i<count;i++)color.toArray(colors,i*3)
   data.setAttribute('color',new T.BufferAttribute(colors,3))
   data.rotateX(rx);data.rotateZ(rz);data.rotateY(ry);data.translate(x,y,z)
   this.parts.push(data)
   if(g!==data)g.dispose()
   return this
 }
 rod(c:string|number,x:number,y:number,z:number,r:number,h:number,rz=0,rx=0,top=r){
  return this.add(new T.CylinderGeometry(top,r,h,7),c,x,y,z,rx,0,rz)
 }
 oval(c:string|number,x:number,y:number,z:number,l:number,h:number,d:number,rz=0,ry=0,steps=7){
  return this.add(new T.SphereGeometry(1,steps,5).scale(l,h,d),c,x,y,z,0,ry,rz)
 }
 box(c:string|number,x:number,y:number,z:number,w:number,h:number,d:number,ry=0,rz=0){
  return this.add(new T.BoxGeometry(w,h,d),c,x,y,z,0,ry,rz)
 }
 build(parent:T.Object3D,unlit=false){
   const g=mergeGeometries(this.parts,false)
   for(const q of this.parts)q.dispose()
   this.parts=[]
   const material=unlit?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
   const o=mesh(parent,g,material);o.castShadow=false;return o
 }
}
export function insect(kind:0|1){
 const root=new T.Group()
 const part=new Painted()
 const blue=kind===1
 part.oval('#433032',0,0,0,.036,.035,blue?.145:.119)
 part.oval('#352c33',0,.003,.105,.04,.041,.046)
 for(const d of [1,-1]){
   part.rod('#241f32',d*.04,.034,.148,.006,.102,-d*.6,.66)
   part.oval('#46333c',d*.064,.069,.177,.011,.011,.011)
   part.oval('#f2fffc',d*.024,.016,.139,.012,.015,.013)
 }
 if(blue)for(let i=0;i<3;i++)part.oval('#8ee5cf',0,.004,-.09+i*.041,.035,.034,.014)
 part.build(root)
 const wings=[1,-1].map(d=>{
   const wing=new T.Group();root.add(wing)
   const p=new Painted()
   // 두루뭉술한 구형을 피하고 위·아래 날개맥과 가장자리 무늬를 따로 그린다.
   for(const o of [1,-1]){
    const x=d*(o>0?.143:.115),z=o===1?.083:-.086
    const w=(o===1?.157:.115)*(blue?.93:1),h=(o===1?.105:.09)*(blue?.75:1)
    p.oval('#3b3447',x,.004,z,w,.015,h,0,-o*d*.46,12)
    p.oval(blue?o>0?'#5ecdf3':'#4d91dd':o>0?'#ffb53c':'#ff8a37',x*.95,.005,z,w*.83,.018,h*.81,0,-o*d*.46,12)
    // 무늬를 날개 중심의 타원 안에서 잡은 뒤 같은 각도로 돌린다.
    // 뒤쪽 날개는 반대 방향으로 펼쳐지므로 z축도 함께 뒤집는다.
    for(const [u,v,size] of [[.515,.50,1],[.689,.073,.88],[.548,-.441,.74]]){
     const c=Math.cos(.46),s=Math.sin(.46),a=w*u,b=h*v
     p.oval(blue?'#ddfff5':'#fff7b7',x+d*(a*c-b*s),.0168,z+o*(a*s+b*c),.015*size,.006,.015*size)
    }
    p.oval('#4a3c51',x+d*w*.08,.022,z,.019,.004,.023)
   }
   p.build(wing,true)
   return wing
 })
 root.scale.setScalar(blue?1.05:1)
 return {root,flap:(u:number)=>{wings[0].rotation.z=u;wings[1].rotation.z=-u}}
}
export function flowers(spots:Place[]){
 const root=new T.Group(),p=new Painted()
 spots.forEach((spot,index)=>{
  const {x,z}=spot
  for(let j=0;j<4;j++){
   const ax=x+(j?.278*Math.cos(index+2.1*j):0),az=z+(j?.253*Math.sin(index+2.1*j):0)
   const h=j===0?.325:.16+.043*((index+2*j)%3),w=j===0?1:.66
   p.rod('#56924c',ax,h/2,az,.013,h)
   for(const d of [-1,1])p.oval('#7da64b',ax+d*.06,h*.45,az,.075,.013,.033,d*.48,.12*d,6)
   const color=['#fffdea','#f9abbb','#fdee98','#fff9ec'][(index+j)%4]
   for(let k=0;k<6;k++){
    const a=k*tau/6
    p.oval(color,ax+.067*w*Math.cos(a),h,az+.067*w*Math.sin(a),.058*w,.019*w,.037*w,0,-a,6)
   }
   p.oval('#eb931a',ax,h+.012,az,.046*w,.026*w,.046*w)
  }
 })
 p.build(root);return root
}
export type Spark='gold'|'hit'|'dust'|'blue'|'leaf'|'paper'
const palettes:Record<Spark,string[]>={gold:['#ffb81e','#fff8bd','#fffff9'],hit:['#faf73b','#fff6d7','#ff8f40'],dust:['#d2c39f','#ecdda8','#fff3d3'],blue:['#a8f8e3','#53dbe8','#f3ffff'],leaf:['#8abb43','#d1eb84','#fbf798'],paper:['#eeebfc','#fefff0','#aba0df']}
export class Sparks{
 root=new T.Group()
 private pieces:T.InstancedMesh
 private temp=new T.Object3D()
 private pool:{age:number;duration:number;p:T.Vector3;v:T.Vector3;scale:number;hue:T.Color;kind:Spark}[]=[]
 constructor(){
  this.pieces=new T.InstancedMesh(new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial(),190)
  this.pieces.count=0;this.pieces.frustumCulled=false;this.root.add(this.pieces)
 }
 burst(p:Place,y:number,type:Spark,n=12,scale=1){
   for(let i=0;i<n;i++){
    const a=i*2.4+Math.random()*.5,r=(Math.random()*.83+.47)*scale*(type==='dust'?.6:1.9)
    this.pool.push({age:0,duration:.29+Math.random()*(type==='gold'?.78:.34),p:new T.Vector3(p.x,y+riseAt(p.x,p.z),p.z),
     v:new T.Vector3(r*Math.cos(a),(.9+Math.random()*3.1)*scale,r*Math.sin(a)),scale:(.022+Math.random()*.05)*scale,hue:new T.Color(palettes[type][i%3]),kind:type})
   }
   if(this.pool.length>190)this.pool.splice(0,this.pool.length-190)
 }
 tick(dt:number){
  if(!this.pool.length&&!this.pieces.count)return
  let k=0
  for(const q of this.pool){
   q.age+=dt
   if(q.age>=q.duration)continue
   q.p.addScaledVector(q.v,dt);q.v.y-=7*dt
   const u=q.age/q.duration,scale=q.scale*(1-u*u)
   this.temp.position.copy(q.p);this.temp.position.y=Math.max(.033,q.p.y)
   this.temp.rotation.set(u*4+q.scale*20,u*16,k*.21+u*4.3)
   this.temp.scale.set(scale,scale*(q.kind==='dust'?.7:2.15),scale*.57)
   this.temp.updateMatrix();this.pieces.setMatrixAt(k,this.temp.matrix);this.pieces.setColorAt(k,q.hue)
   this.pool[k++]=q
  }
  this.pool.length=this.pieces.count=k
  this.pieces.instanceMatrix.needsUpdate=true
  if(this.pieces.instanceColor)this.pieces.instanceColor.needsUpdate=true
 }
 clear(){this.pool.length=this.pieces.count=0}
}
