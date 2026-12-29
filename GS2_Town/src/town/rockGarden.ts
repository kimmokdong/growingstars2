import * as THREE from 'three'
import {mix,shade,sun,type V,type UV,type Paint} from './paint.ts'

// 돌의 중심과 반지름을 그림자와 공유한다. 납작한 돌 사이에 작은 자갈이 끼게 한다.
export const rockGroup=[
  [.014,.091,.264,.439,.369,.346,0x999990],
  [.375,.049,-.215,.362,.282,.325,0xb0a598],
  [-.488,.048,.012,.294,.216,.312,0x8b9087],
  [-.262,.019,-.288,.138,.105,.121,0xb4b098],
  [.396,.021,.369,.126,.082,.107,0xa09b89]
] as const

// 경도·위도마다 풍화된 부분을 조금씩 다르게 깎고 윗면과 아랫면의 명암을 잇는다.
export function boulder(p:Paint,x:number,y:number,z:number,w:number,h:number,d:number,col:number,seed:number,n=20){
 const rings=Math.ceil(n*.56)
 const dark=shade(col,.41),light=sun(col,.18),tilt=Math.sin(seed)
 const at=(i:number,j:number)=>{
  const a=i*2*Math.PI/n,b=Math.PI*(j/rings-.5),t=Math.sin(b)
  const r=Math.pow(Math.max(0,Math.cos(b)),.78)
  const ripple=1+.084*Math.sin(3*a+seed+t*.91)+.044*Math.cos(5*a-1.3*seed-2*t)
  const u=Math.cos(a)*r*ripple+.095*t,v=Math.sin(a)*r*ripple+.067*t*tilt
  const top=t*(1-.076*t*t)+u*.096+v*.077+Math.sin(u*4+v*2+seed)*.049
  const pos:V=[x+w*u,y+h*top,z+d*v]
  const uv:UV=[2.5+.314*u+.092*v,.874+.067*top+.027*v]
  const moss=Math.max(0,Math.sin(5*u+seed)+Math.sin(4*v+1.8*seed)-1.11)*.53
  const tint=mix(mix(dark,light,Math.min(1,Math.max(0,(top+.51)*.74))),0x7b9052,moss)
  return {pos,uv,tint}
 }
 // 한 경선에서 구한 좌표·색·UV를 다음 면도 그대로 쓴다. 면 순서와 모서리별 법선은 유지한다.
 let prev=Array.from({length:rings+1},(_,j)=>at(0,j)),next:typeof prev=[]
 for(let i=0;i<n;i++){
  for(let j=0;j<=rings;j++)next[j]=at(i+1,j)
  for(let j=0;j<rings;j++){
   const a=prev[j],b=prev[j+1],c=next[j+1],d=next[j]
   if(!j||j===rings-1){
    const tip=j?d:c
    p.face([a.pos,b.pos,tip.pos],col,[a.uv,b.uv,tip.uv],[a.tint,b.tint,tip.tint])
   }else p.face([a.pos,b.pos,c.pos,d.pos],col,[a.uv,b.uv,c.uv,d.uv],[a.tint,b.tint,c.tint,d.tint])
  }
  const swap=prev;prev=next;next=swap
 }
}

// 원본의 색과 무늬는 보간하고, 양끝의 접평면을 이용해 각 모서리의 중간점을 둥글게 띄운다.
export function roundBoulder(g:THREE.BufferGeometry){
 softenStone(g)
 if(g.index)return
 const p=g.getAttribute('position'),normal=g.getAttribute('normal')
 const attributes=Object.entries(g.attributes)
 const buffers=attributes.map(([,a])=>new Float32Array(a.itemSize*p.count*4))
 const a=new THREE.Vector3(),b=new THREE.Vector3(),edge=new THREE.Vector3(),point=new THREE.Vector3()
 const pos=attributes.findIndex(([key])=>key==='position')
 let next=0
 const vertex=(i:number,j=i)=>{
  for(const [k,[,attr]] of attributes.entries()){
   const size=attr.itemSize
   for(let q=0;q<size;q++)buffers[k][next*size+q]=.5*(attr.getComponent(i,q)+attr.getComponent(j,q))
  }
  if(i!==j){
   a.fromBufferAttribute(normal,i);b.fromBufferAttribute(normal,j)
   point.fromBufferAttribute(p,i);edge.fromBufferAttribute(p,j).sub(point)
   point.addScaledVector(edge,.5).addScaledVector(a,-edge.dot(a)*.125).addScaledVector(b,edge.dot(b)*.125)
   point.toArray(buffers[pos],3*next)
  }
  next++
 }
 for(let i=0;i<p.count;i+=3){
  for(let j=0;j<3;j++){
   vertex(i+j);vertex(i+j,i+(j+1)%3);vertex(i+j,i+(j+2)%3)
  }
  vertex(i,i+1);vertex(i+1,i+2);vertex(i+2,i)
 }
 for(const [k,[name,attr]] of attributes.entries())g.setAttribute(name,new THREE.BufferAttribute(buffers[k],attr.itemSize))
 g.normalizeNormals()
 g.computeBoundingBox();g.computeBoundingSphere()
}

// 같은 위치에 여러 번 저장된 정점의 법선을 이어 준다. 잎, 꽃과 줄기의 경계는 유지한다.
export function softenStone(g:THREE.BufferGeometry,onlyStone=false){
 const p=g.getAttribute('position'),n=g.getAttribute('normal'),uv=g.getAttribute('groveUv')
 const groups=new Map<string,THREE.Vector3>(),shared:THREE.Vector3[]=[]
 for(let i=0;i<p.count;i++){
  if(onlyStone&&(uv.getX(i)>1||uv.getY(i)<.75))continue
  const id=[p.getX(i),p.getY(i),p.getZ(i)].map(v=>Math.round(v*10000)).join('/')
  let sum=groups.get(id)
  if(!sum)groups.set(id,sum=new THREE.Vector3())
  sum.x+=n.getX(i);sum.y+=n.getY(i);sum.z+=n.getZ(i)
  shared[i]=sum
 }
 for(const sum of groups.values())sum.normalize()
 shared.forEach((s,i)=>n.setXYZ(i,s.x,s.y,s.z))
 n.needsUpdate=true
 g.userData.roundedRock=true
}
