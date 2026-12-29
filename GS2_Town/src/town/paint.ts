import * as THREE from 'three'
import {TAU,hypot, type Pair} from './map.ts'

export type V = [number,number,number]
export type UV = [number,number]
const cache = new Map<number,V>()
function rgb(c:number): V {
  const old=cache.get(c)
  if(old)return old
  const color=new THREE.Color(c)
  const v:V=[Math.round(65535*color.r),Math.round(65535*color.g),Math.round(65535*color.b)]
  cache.set(c,v)
  return v
}
export function mix(a:number,b:number,t:number){
  const blend=(shift:number)=>Math.round(((a>>shift)&255)*(1-t)+((b>>shift)&255)*t)
  return (blend(16)<<16)|(blend(8)<<8)|blend(0)
}
export const sun=(a:number,t=.24)=>mix(a,0xffefce,t)
export const shade=(a:number,t=.25)=>mix(a,0x25344b,t)
export const point=(p:Pair,y:number):V=>[p[0],y,p[1]]
export function offset(x:number,z:number,u:number,v:number,yaw:number):Pair{
  const c=Math.cos(yaw),s=Math.sin(yaw)
  return [x+c*u+s*v,z-s*u+c*v]
}
export function ring(x:number,z:number,w:number,d:number,n:number,yaw=0): Pair[]{
  const p:Pair[]=[]
  for(let i=0;i<n;i++){
    const a=TAU*i/n
    p.push(offset(x,z,Math.cos(a)*w,Math.sin(a)*d,yaw))
  }
  return p
}
export function corners(x:number,z:number,w:number,d:number,yaw=0): Pair[]{
  return [offset(x,z,-w/2,-d/2,yaw),offset(x,z,w/2,-d/2,yaw),
    offset(x,z,w/2,d/2,yaw),offset(x,z,-w/2,d/2,yaw)]
}
const delta=(a:V,b:V):V=>[b[0]-a[0],b[1]-a[1],b[2]-a[2]]
const cross=(a:V,b:V):V=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const scale=(a:V,h:number):V=>[h*a[0],h*a[1],h*a[2]]
const unit=(a:V):V=>scale(a,1/(hypot(...a)||1))
const UVS:UV[]=[[0,0],[1,0],[1,1],[0,1]]

/** 멀리 떨어진 구역은 숫자 버퍼와 경계만 갖고 있다가 시야에 닿을 때 메시를 만든다. */
export class Packed {
  readonly bounds:THREE.Box3
  constructor(readonly positions:Float32Array,readonly normals:Int8Array,readonly colors:Uint16Array,
    readonly uv:Float32Array|undefined,readonly index:Uint16Array|Uint32Array,readonly lots?:Uint16Array){
    let x0=Infinity,y0=Infinity,z0=Infinity,x1=-Infinity,y1=-Infinity,z1=-Infinity
    for(let i=0;i<positions.length;i+=3){
      const x=positions[i],y=positions[i+1],z=positions[i+2]
      if(x<x0)x0=x
      if(x>x1)x1=x
      if(y<y0)y0=y
      if(y>y1)y1=y
      if(z<z0)z0=z
      if(z>z1)z1=z
    }
    this.bounds=new THREE.Box3(new THREE.Vector3(x0,y0,z0),new THREE.Vector3(x1,y1,z1))
  }
  build(){
    const g=new THREE.BufferGeometry()
    g.setAttribute('position',new THREE.BufferAttribute(this.positions,3))
    g.setAttribute('normal',new THREE.BufferAttribute(this.normals,3,true))
    g.setAttribute('color',new THREE.BufferAttribute(this.colors,3,true))
    if(this.uv)g.setAttribute('uv',new THREE.BufferAttribute(this.uv,2))
    if(this.lots)g.setAttribute('townLot',new THREE.BufferAttribute(this.lots,1))
    g.setIndex(new THREE.BufferAttribute(this.index,1))
    g.boundingBox=this.bounds
    // 고정된 좌표 버퍼이므로 두 번째 경계 상자 순회를 피한다.
    const center=this.bounds.getCenter(new THREE.Vector3())
    const p=this.positions
    let max=0
    for(let i=0;i<p.length;i+=3){
      const x=p[i]-center.x,y=p[i+1]-center.y,z=p[i+2]-center.z
      max=Math.max(max,x*x+y*y+z*z)
    }
    g.boundingSphere=new THREE.Sphere(center,Math.sqrt(max))
    return g
  }
}

/** 같은 표면을 한 구역의 정점 버퍼 하나로 묶는다. 좌표는 모두 미터 단위다. */
export class Paint {
  private pos:number[]=[]
  private tags:number[]=[]
  // 같은 표면으로 합친 뒤에도 건물별로 가림을 전환한다. 정점당 2바이트만 추가한다.
  lot(value:number){
    const at=this.pos.length/3
    if((this.tags.at(-1)??0)!==value)this.tags.push(at,value)
  }
  private colors:number[]=[]
  private normals:number[]=[]
  private tex:number[]=[]
  private index:number[]=[]
  constructor(public readonly repeat=0,public readonly textured=false){}
  face(v:V[],color:number,uv?:UV[],tone?:number[]) {
    const a=v[0],b=v[1],c=v[2]
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx
    const inverse=1/(hypot(nx,ny,nz)||1)
    const k=this.pos.length/3
    const x=Math.round(nx*inverse*127),y=Math.round(ny*inverse*127),z=Math.round(nz*inverse*127)
    const tint=rgb(color)
    for(let i=0;i<v.length;i++) {
      const p=v[i]
      this.pos.push(p[0],p[1],p[2])
      this.normals.push(x,y,z)
      const a=tone?rgb(tone[i]):tint
      this.colors.push(a[0],a[1],a[2])
      if(this.textured){
        if(uv)this.tex.push(uv[i][0],uv[i][1])
        else if(this.repeat)this.tex.push(p[0]/this.repeat,-p[2]/this.repeat)
        else this.tex.push(...UVS[i])
      }
    }
    this.index.push(k,k+1,k+2)
    if(v.length===4)this.index.push(k,k+2,k+3)
  }
  quad(a:V,b:V,c:V,d:V,col:number,uv?:UV[],tone?:number[]){
    this.face([a,b,c,d],col,uv,tone)
  }
  tri(a:V,b:V,c:V,col:number,tone?:number[]){this.face([a,b,c],col,undefined,tone)}
  /** UV 좌표는 좌하단에서 시작한다. */
  panel(x:number,y:number,z:number,w:number,h:number,yaw:number,col:number,uv?:UV[]){
    const a=offset(x,z,-w/2,0,yaw),b=offset(x,z,w/2,0,yaw)
    this.quad(point(a,y-h/2),point(b,y-h/2),point(b,y+h/2),point(a,y+h/2),col,uv)
  }
  floor(x:number,y:number,z:number,w:number,d:number,col:number,yaw=0,uv?:UV[]){
    const [a,b,c,e]=corners(x,z,w,d,yaw)
    this.quad(point(e,y),point(c,y),point(b,y),point(a,y),col,uv)
  }
  poly(p:Pair[],y:number,col:number,holes:Pair[][]=[]){
    const convert=(ring:Pair[])=>ring.map(([x,z])=>new THREE.Vector2(x,z))
    const all=holes.length?p.concat(...holes):p
    const tris=THREE.ShapeUtils.triangulateShape(convert(p),holes.map(convert))
    for(const [i,j,k] of tris)this.tri(point(all[i],y),point(all[j],y),point(all[k],y),col)
  }
  disk(x:number,y:number,z:number,w:number,d:number,col:number,n=16,yaw=0){
    this.poly(ring(x,z,w,d,n,yaw),y,col)
  }
  sides(p:Pair[],bottom:number,top:number,col:number,lower=col,closed=true){
    for(let i=0;i<p.length-(closed?0:1);i++){
      const a=p[i],b=p[(i+1)%p.length]
      this.quad(point(a,bottom),point(b,bottom),point(b,top),point(a,top),col,undefined,
        lower!==col?[lower,lower,col,col]:undefined)
    }
  }
  extrude(p:Pair[],y:number,h:number,col:number,lower=col,top=col){
    this.sides(p,y,y+h,col,lower)
    this.poly(p,y+h,top)
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,col:number,yaw=0,lower=col){
    const p=corners(x,z,w,d,yaw)
    this.sides(p,y-h/2,y+h/2,col,lower)
    this.quad(point(p[0],y+h/2),point(p[1],y+h/2),point(p[2],y+h/2),point(p[3],y+h/2),col)
    this.quad(point(p[0],y-h/2),point(p[1],y-h/2),point(p[2],y-h/2),point(p[3],y-h/2),lower)
  }
  stripe(a:Pair,b:Pair,y:number,w:number,c:number,extend=0){
    const dx=b[0]-a[0],dz=b[1]-a[1]
    this.floor((a[0]+b[0])/2,y,(a[1]+b[1])/2,hypot(dx,dz)+2*extend,w,c,Math.atan2(-dz,dx))
  }
  beam(a:V,b:V,w:number,h:number,color:number) {
    const axis=unit(delta(a,b))
    const side=scale(unit(cross(axis,Math.abs(axis[1])>.97?[0,0,1]:[0,1,0])),w*.5)
    const up=scale(unit(cross(side,axis)),h*.5)
    const corners=(p:V):V[]=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([u,v])=>
      [p[0]+side[0]*u+up[0]*v,p[1]+side[1]*u+up[1]*v,p[2]+side[2]*u+up[2]*v])
    const p=corners(a),q=corners(b)
    this.face(p,color);this.face(q,color)
    for(let i=0;i<4;i++){
      const j=(i+1)%4
      this.quad(p[i],p[j],q[j],q[i],color)
    }
  }
  rod(a:V,b:V,r:number,c:number,n=8,end=r,cap=true) {
    const axis=unit(delta(a,b))
    const side=unit(cross(axis,Math.abs(axis[1])>.98?[0,0,1]:[0,1,0]))
    const up=cross(side,axis)
    const pt=(o:V,r:number,i:number):V=>{
      const u=r*Math.cos(TAU*i/n),v=r*Math.sin(TAU*i/n)
      return [o[0]+side[0]*u+up[0]*v,o[1]+side[1]*u+up[1]*v,o[2]+side[2]*u+up[2]*v]
    }
    let start=pt(a,r,0),finish=pt(b,end,0)
    for(let i=1;i<=n;i++){
      const p=pt(a,r,i),q=pt(b,end,i)
      if(end)this.quad(start,p,q,finish,c)
      else this.tri(start,p,b,c)
      if(cap){
        this.tri(a,start,p,c)
        if(end)this.tri(b,finish,q,c)
      }
      start=p;finish=q
    }
  }
  post(x:number,z:number,y:number,h:number,r:number,c:number,n=8,end=r){
    this.rod([x,y,z],[x,y+h,z],r,c,n,end)
  }
  ellipsoid(x:number,y:number,z:number,u:number,h:number,v:number,c:number,n=8,m=5,yaw=0) {
    let last:V[]=[]
    for(let j=0;j<=m;j++){
      const a=j*Math.PI/m-Math.PI/2
      const current=ring(x,z,u*Math.cos(a),v*Math.cos(a),n,yaw).map(p=>point(p,y+h*Math.sin(a)))
      if(last.length){
        for(let i=0;i<n;i++){
          const k=(i+1)%n
          if(j===1)this.tri(last[i],current[k],current[i],c)
          else if(j===m)this.tri(last[i],last[k],current[i],c)
          else this.quad(last[i],last[k],current[k],current[i],c)
        }
      }
      last=current
    }
  }
  pack(){
    let lots:Uint16Array|undefined
    if(this.tags.length){
      lots=new Uint16Array(this.pos.length/3)
      for(let i=0;i<this.tags.length;i+=2)lots.fill(this.tags[i+1],this.tags[i],this.tags[i+2])
      this.tags=[]
    }
    const packed=new Packed(new Float32Array(this.pos),new Int8Array(this.normals),new Uint16Array(this.colors),
      this.textured?new Float32Array(this.tex):undefined,
      this.pos.length/3>65535?new Uint32Array(this.index):new Uint16Array(this.index),lots)
    this.pos.length=this.colors.length=this.normals.length=this.tex.length=this.index.length=0
    return packed
  }
  build(){return this.pack().build()}
  get length(){return this.index.length}
}
