import * as THREE from 'three'
import {TAU,random} from './map.ts'
import {offset,point,shade,sun,type Paint,type V} from './paint.ts'
import {PlantPaint} from './plantCards.ts'

// 소나무의 짙은 잎 아랫면, 밝은 새순이 난 윗면. 잔가지 끝의 바늘잎을 안팎으로 겹친다.
function spray(p:Paint,fans:PlantPaint,far:boolean,q:V,r:number,t:number,c:number,lite:boolean){
 const [x,y,z]=q
 if(far){
  for(let j=0;j<3;j++){
   const angle=t+j*2.4,reach=j?.4*r:0
   fans.card('pine',x+reach*Math.sin(angle),y+(j?0:.22*r),z+reach*Math.cos(angle),
    r*1.72,r*1.57,angle,j?-.6:.28,j?c:sun(c,.12))
  }
  return
 }
 const top:V=[x-.079*r,y+.32*r,z],bottom:V=[x,y-.17*r,z]
 const sides=lite?6:10
 const edge=(i:number):V=>{
   const a=TAU*i/sides,d=r*(i%2?.49:.605)*(.94+.132*Math.cos(i*3+t))
   return point(offset(x,z,Math.cos(a)*d,Math.sin(a)*d*.82,t),y+(.023+.089*Math.sin(i+t))*r)
 }
 let prev=edge(sides-1)
 for(let i=0;i<sides;i++){
   const b=edge(i)
   p.tri(top,b,prev,c,[sun(c,.14),i%2?c:shade(c,.071),c])
   p.tri(bottom,prev,b,c,[shade(c,.47),shade(c,.18),shade(c,.12)])
   prev=b
 }
 for(let j=0;j<(lite?6:8);j++){
   const a=t+j*2.39,top=j>=(lite?4:5)
   const at=(u:number,v:number)=>{
     const reach=top?.21:.531,h=top?.299:.09
     return point(offset(x,z,r*(reach+v),r*u,a),y+r*(h-.541*v+.054*Math.sin(a)))
   }
   const size=(top?.49:.55)*(lite?1.1:1),color=top?sun(c,.235):j%2?sun(c,.153):sun(c,.051)
   fans.quad(at(-size,-size),at(size,-size),at(size,size),at(-size,size),color,
     [[3.005,.003],[3.495,.003],[3.495,.247],[3.005,.247]])
 }
}

// 시범 정원과 전역 소나무는 같은 가지에서 갈라지고, 멀어지면 수피와 솔잎 수만 줄인다.
export function redPine(p:Paint,fans:PlantPaint,x:number,z:number,h:number,yaw:number,far=false,lite=false){
 const k=h/4,pt=(u:number,y:number,v:number)=>point(offset(x,z,u*k,v*k,yaw),y*k)
 // 휘어진 적송 줄기에 중간 단면을 두고 수피 조각을 둘러싼다. 같은 자리에 늘 같은 수형이 나온다.
 const rng=random(Math.floor(x*100+z*52)),lean=.15+.193*rng()
 const axis=[pt(0,-.044,0),pt(-lean,.92,.063),pt(.137,1.977,.118),
   pt(.105,2.832,-.092),pt(.49,3.337,-.043),pt(.616,3.764,.01)]
 const r=[.199,.148,.117,.08,.057,.038]
 const stem=new THREE.CatmullRomCurve3(axis.map(v=>new THREE.Vector3(...v)))
 const node=new THREE.Vector3()
 function bark(i:number,t:number,j:number):V{
   stem.getPoint((i+t)/(axis.length-1),node)
   const angle=(j+.121*t)*TAU/9
   const radius=k*(r[i]+(r[i+1]-r[i])*t)*(1+.082*Math.cos(3*angle))
   return [node.x+radius*Math.cos(angle),node.y,node.z+radius*Math.sin(angle)]
 }
 for(let i=0;i<axis.length-1;i++){
   if(far)p.rod(axis[i],axis[i+1],r[i]*k,0x81472e,4,r[i+1]*k,false)
   const n=i<2?5:2
   for(let j=0;j<9;j++)for(let l=0;l<n;l++){
     const u=l/n,v=(l+1)/n
     const base=i>1?0x9e5c38:i===1?0x834b31:0x73402a
     const tone=sun(base,rng()*.121)
     if(!far)p.quad(bark(i,u,j),bark(i,v,j),bark(i,v,j+1),bark(i,u,j+1),tone,
       undefined,[shade(tone,.147),tone,sun(tone,.111),tone])
     if(i<2&&rng()>.36){
       const at=(f:number):V=>{
         const q=bark(i,u+f/n,j+.051+.073*f)
         return [q[0]+.008*k*Math.cos(j*TAU/9),q[1],q[2]+.008*k*Math.sin(j*TAU/9)]
       }
       const seam=rng()>.51?0x573b2d:0xb4764e
       if(!far&&!lite)p.rod(at(.04),at(.891),.016*k,seam,3,.004*k,false)
     }
   }
 }
 if(!far)for(let i=0;i<5;i++){
   const t=i*TAU/5
   p.rod(pt(-.02,.23,.012),pt(.427*Math.cos(t),-.01,.427*Math.sin(t)),.107*k,0x70442b,lite?4:5,.046*k,!lite)
 }
 const greens=[0x29654d,0x46835b,0x478957,0x52954f,0x599a53,0x639948]
 for(let i=0;i<8;i++){
   const t=i*2.39+rng()*.365,level=i<3?2:i<6?3:4
   const w=(i<3?1.27:i<6?1.041:.625)*(.89+rng()*.21)
   const height=1.898+i*.197+.153*rng()
   const at=(u:number,v:number,y:number)=>pt(.196+u*Math.cos(t)-v*Math.sin(t),y,.018+u*Math.sin(t)+v*Math.cos(t))
   const a=at(w*.67,.097,height-.225),b=at(w,0,height)
   const start=axis[level-1],bend=at(w*.41,.038,(height+start[1]/k)/2-.18)
   if(far)p.rod(start,b,.051*k,0x724432,3,.029*k,false)
   else p.rod(start,bend,.075*k,0x724432,lite?4:6,.057*k,!lite)
   if(!far)p.rod(bend,a,.057*k,0x824934,lite?4:6,.043*k,!lite)
   if(!far)p.rod(a,b,.046*k,0x965935,lite?3:5,.028*k,!lite)
   const width=(.631-.022*i)*k
   spray(p,fans,far,b,width,t,greens[(i+1)%4],lite)
   for(const side of [-1,1]){
     const c=at(w*.76,side*.37,height+.083)
     if(!far)p.rod(a,c,.031*k,0x815037,lite?3:4,.014*k,!lite)
     spray(p,fans,far,c,width*.688,t+.524,greens[i%4+1],lite)
   }
 }
 spray(p,fans,far,axis[5],.717*k,yaw,greens[4],lite)
 spray(p,fans,far,pt(.91,3.726,.37),.534*k,yaw+.35,greens[5],lite)
 spray(p,fans,far,pt(.204,3.587,-.31),.569*k,yaw+.35,greens[3],lite)
}
