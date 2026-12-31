import {Mesh} from 'three'
import type {Garden} from './foliage'
import {synchronous} from './plantingSteps'
import {TAU,random,type Pair} from './map'
import {Paint,type V} from './paint'
import {riseAt} from './terrain'
import {lakePlots,splashPlan,splashStream as stream} from './lakePlan'

// 서쪽 호숫길에서 고래의 입과 얕은 물길 사이로 들어온다. 바닥의 물색은
// 발목 높이 물놀이터의 미끄럼 방지 포장으로, 호수와 달리 걸어서 지날 수 있다.
export const lakeSplash=synchronous(lakeSplashParts)
export function* lakeSplashParts(g:Garden){
 const a=g.art,[x,z]=lakePlots.splash,rng=random(50193)
 const {square,pool,pond,paths}=splashPlan
 const p=a.brush(x,z,'solid',48),floor=a.brush(x,z,'tile',48)
 const sea=0x2786b8,deep=0x205477,foam=0xf6ffea,ice=0xb6f4e9,sky=0x80dceb
 const gold=0xffb62d,peach=0xff7156,navy=0x183650,wood=0xbe7946,cream=0xffe8b6
 const at=(u:number,v:number):Pair=>[x+u,z+v]
 const pt=(u:number,y:number,v:number):V=>[x+u,y,z+v]
 const dot=(u:number,v:number,r:number)=>a.walk.solid.dot(x+u,z+v,r)
 const block=(u:number,v:number,b:number,d:number,r:number)=>a.walk.solid.segment(at(u,v),at(b,d),r)
 const disc=(u:number,v:number,w:number,d:number,y:number,c:number)=>floor.disk(x+u,y,z+v,w,d,c,56)
 const arc=(u:number,v:number,w:number,d:number,lo:number,hi:number,y:number,size:number,c:number)=>{
  const n=Math.ceil(32*(hi-lo)/TAU)+2
  const q=(i:number)=>at(u+w*Math.cos(lo+(hi-lo)*i/n),v+d*Math.sin(lo+(hi-lo)*i/n))
  for(let i=0;i<n;i++)floor.stripe(q(i),q(i+1),y,size,c,size*.18)
 }
 // 모래빛 순환로, 바다색 타일과 거품 띠. 원래 산책로의 두 지점에 접속한다.
 floor.disk(square.x,-.037,square.z,square.rx,square.rz,0xe6aa6c,56)
 disc(1,0,27.45,41.4,-.033,cream)
 disc(1,0,24.3,37.6,-.029,0xf5c987)
 for(const {xy:[start,end],width} of paths){
  floor.stripe(start,end,-.026,4.3,0xd89c64)
  floor.stripe(start,end,-.022,width,cream)
  a.walk.preferred.segment(start,end,1.69)
 }
 floor.disk(pool.x,-.019,pool.z,pool.rx,pool.rz,foam,56)
 disc(0,-5,18.44,19.49,-.016,0x43bbb9)
 disc(0,-5,16.97,18.12,-.013,0x6ddbe4)
 disc(0,-4,14,15,-.01,0x44bbd6)
 floor.disk(pond.x,-.019,pond.z,pond.rx,pond.rz,foam,56)
 disc(-1,26,11,9.4,-.014,0x58c7ce)
 disc(-1,26,9.35,7.74,-.01,0x89e6dd)
 for(let i=0;i<22;i++){
  const t=TAU*i/22,u=17.68*Math.cos(t),v=-5+18.8*Math.sin(t)
  floor.disk(x+u,-.007,z+v,.27,.27,i%3?ice:gold,9)
 }
 const channel=splashPlan.stream
 for(let i=0;i<channel.xy.length-1;i++){
  const a=channel.xy[i],b=channel.xy[i+1]
  for(const [w,y,c] of [[channel.width,-.008,foam],[6.22,-.005,0x28acbd],[4.77,-.002,sky]]){
   floor.stripe(a,b,y,w,c,.49)
  }
  if(i%3===0)floor.disk(a[0]+.91,.002,a[1],.39,.22,foam,9)
 }
 for(const [u,v,r] of [[-8,2,2.7],[8,3,2.6],[-11,-6,2],[11,-7,2],[-1,27,4.5],[3,25,1.9]]){
  yield
  for(let i=0;i<3;i++)arc(u,v,r+i*.45,r*.58+i*.36,.16+i*.3,2.9+i*.22,.004,.136,ice)
 }

 // 고래 몸통의 앞쪽은 하얀 턱과 둥근 뺨, 뒤쪽은 수면에서 치켜든 꼬리로 이어진다.
 const oval=(u:number,y:number,v:number,w:number,h:number,d:number,c:number,yaw=0)=>
  p.ellipsoid(x+u,y,z+v,w,h,d,c,w>2?24:w>.6?12:8,w>2?12:w>.6?7:4,yaw)
 oval(0,3.26,-9,7.42,5.39,8.43,sea)
 oval(0,1.79,-6.86,6.63,3.44,7.03,ice)
 oval(0,3.52,-2.34,4.91,2.8,2.71,deep)
 oval(0,3.37,-1.96,4.57,2.44,2.66,navy)
 block(0,-13,0,-6,6.65)
 for(const s of [-1,1]){
  oval(s*7.44,1.12,-7.74,4.86,1.14,1.89,sea,s*.56)
  block(s*6,-7,s*10.6,-10,1.32)
  oval(s*4.75,5.2,-2.94,1.02,1.16,.87,foam)
  oval(s*4.72,5.26,-2.55,.81,.93,.74,navy)
  oval(s*4.6,5.57,-1.93,.26,.28,.19,foam)
  oval(s*5.43,4.08,-3.17,.75,.37,.51,0xff9484)
  for(let j=0;j<4;j++)oval(s*(1.1+j*.74),7.87-j*.14,-5.11-j*.42,.41,.24,.54,0x6bcad8)
 }
 const tail=[pt(0,2.35,-14),pt(0,3.08,-18),pt(.42,5.14,-21),pt(1.16,8.06,-22.5)]
 for(let i=0;i<3;i++)p.rod(tail[i],tail[i+1],3.16-i*.7,sea,14,2.46-i*.7)
 block(0,-16,1,-22,1.9)
 for(const s of [-1,1]){
  const mid=pt(1+s*3.25,8.68,-22.72),tip=pt(1+s*7.82,10.66,-24.7)
  p.rod(tail[3],mid,1.19,sea,12,2.09)
  p.rod(mid,tip,2.09,sea,12,.17)
  p.rod(pt(1+s*2.18,8.1,-21.12),pt(1+s*5.36,9.32,-22.77),.23,sky,8,.086)
 }
 // 두 갈래의 곡선 수로. 중앙에서 벌어지면서 바닥에 수평으로 닿도록 경사를 낮춘다.
 for(const s of [-1,1]){
  const lip=s<0?gold:peach
  const q=(i:number,k:number,h=0):V=>{
   const t=i/20,e=t*t*(3-2*t)
   return pt(s*(1.7+4.72*e)+k,.23+3.21*(1-e)+h,-1.07+t*10.04)
  }
  for(let i=0;i<20;i++){
   p.quad(q(i,-1.17),q(i+1,-1.17),q(i+1,1.17),q(i,1.17),i%5?lip:cream)
   for(const k of [-1,1]){
    const edge=(j:number,h:number)=>q(j,k*1.17,h)
    p.quad(edge(i,0),edge(i+1,0),edge(i+1,.61),edge(i,.61),lip)
    p.rod(edge(i,.61),edge(i+1,.61),.112,foam,6,.112,false)
    p.rod(q(i,k*.82,.046),q(i+1,k*.82,.046),.049,ice,5,.049,false)
   }
   if(i===7||i===14){
    const [u,y,v]=q(i,0)
    p.post(u,v,0,y,.23,deep)
   }
  }
  for(let i=0;i<20;i+=5){
   const [u,,v]=q(i,0),[b,,d]=q(i+5,0)
   a.walk.solid.segment([u,v],[b,d],1.18)
  }
  for(let i=0;i<9;i++){
   const t=(i+.5)*Math.PI/9
   oval(s*6.42+Math.cos(t)*1.62,.13,8.89+Math.sin(t),.38,.19,.35,i%2?ice:foam)
  }
 }
 // 등 뒤 계단과 난간, 등지느러미 옆 입구.
 for(let i=0;i<16;i++)p.box(x-5.48,.11+i*.215,z-21.5+i*.401,2.39,.24,.43,i%3?cream:gold)
 for(const s of [-1,1]){
  const u=-5.48+s*1.16
  for(let i=0;i<16;i+=3)p.post(x+u,z-21.5+i*.401,i*.215,.99,.083,deep)
  p.rod(pt(u,1,-21.5),pt(u,4.23,-15.47),.106,peach)
 }
 p.box(x-5,3.35,z-14.75,3.56,.24,1.94,cream)
 block(-5.48,-21.5,-5.48,-14.6,1.15)

 // 물기둥 각각을 따로 그리지 않고 네 묶음에서 높낮이를 달리한다.
 const spray=(u:number,v:number,h:number,y:number,n:number,r:number,phase:number)=>{
  const jet=new Paint()
  for(let i=0;i<n;i++){
   const t=TAU*i/n,extent=r*(.77+rng()*.39),height=h*(.79+rng()*.33)
   const q=(k:number):V=>[Math.cos(t)*extent*k*k,height*(1.86*k-.97*k*k),Math.sin(t)*extent*k*k]
   for(let j=0;j<6;j++)jet.rod(q(j/6),q((j+1)/6),r*(.075-j*.009),i%2?ice:0x8decff,6,r*(.066-j*.009),false)
   const [b,c,d]=q(1.14)
   jet.ellipsoid(b,c,d,r*.076,r*.129,r*.076,foam,6,4)
  }
  const mesh=new Mesh(jet.build(),a.material('solid'))
  mesh.position.set(x+u,y+riseAt(x+u,z+v),z+v)
  a.add(mesh)
  a.animators.push(t=>{if(mesh.parent)mesh.scale.y=.82+.18*Math.cos(t*2.55+phase)})
 }
 spray(0,-9,6.6,8.36,10,2.85,0)
 for(const s of [-1,1])spray(s*13,-1,3.66,.02,7,1.69,s)
 spray(-1,27,2.46,.02,8,1.96,3)
 for(const [j,v] of [14,17.7,21.4].entries()){
  yield
  const u=stream(v),c=[peach,gold,sea][j]
  const q=(i:number)=>pt(u+3.32*Math.cos(i*Math.PI/18),3.87*Math.sin(i*Math.PI/18),v)
  for(let i=0;i<18;i++){
   p.rod(q(i),q(i+1),.204,c,8,.204,false)
   if(i>4&&i<14){
    const [b,h,d]=q(i)
    p.rod([b,h,d],[b,h-.34-rng()*.68,d],.047,foam,5,.017)
    p.ellipsoid(b,h-1.24,d,.068,.14,.068,ice,6,3)
   }
  }
  for(const s of [-1,1])dot(u+s*3.32,v,.206)
 }

 // 띠 지붕 탈의실과 번호가 보이는 보관함.
 p.floor(x+13,.006,z-25,13,9,wood)
 for(let i=0;i<4;i++){
  const u=8.94+i*2.66,c=[0x279c9b,sea,peach,gold][i]
  p.box(x+u,1.66,z-26,2.58,3.32,3.7,foam)
  p.box(x+u,1.4,z-24.12,1.91,2.77,.12,c)
  for(let j=0;j<4;j++)p.box(x+u,2.13+.12*j,z-24.03,1.42,.057,.06,cream)
  p.post(x+u+.67,z-23.94,1.07,.31,.069,navy)
  p.box(x+u,3.41,z-26,2.66,.21,4.52,c)
 }
 block(9.32,-26,16.68,-26,1.92)
 a.sign('가족 탈의실',x+12.93,3.03,z-23.98,4.83,.49)
 p.box(x+19,.99,z-22.33,3.86,2.02,.94,deep)
 for(let j=0;j<6;j++)for(let k=0;k<3;k++){
  const u=x+17.43+j*.63,h=.36+k*.645
  p.box(u,h,z-21.83,.59,.6,.1,(j+k)%3?sky:cream)
  p.box(u+.18,h,z-21.76,.06,.13,.045,navy)
 }
 block(17.56,-22.33,20.46,-22.33,.49)
 for(const s of [-1,1])p.post(x-22+s*2.43,z+8.47,0,2.16,.138,wood)
 p.box(x-22,1.75,z+8.47,5.65,1.29,.24,deep)
 a.sign('고래 물놀이터',x-22,1.75,z+8.61,5.16,.75)
 block(-24.72,8.47,-19.28,8.47,.19)
 for(const [j,[u,v]] of [[-21,-9],[-19,2],[-17,19],[23,-6],[22,6],[18,21]].entries()){
  yield
  const c=[peach,0x309f96,gold][j%3]
  const edge=(i:number)=>pt(u+3.62*Math.cos(i*TAU/14),3.16,v+3.62*Math.sin(i*TAU/14))
  for(let i=0;i<14;i++){
   p.tri(edge(i+1),edge(i),pt(u,4.6,v),i%2?foam:c)
   const [b,,d]=edge(i),[e,,f]=edge(i+1)
   p.quad(edge(i),edge(i+1),[e,2.91,f],[b,2.91,d],i%2?cream:c)
  }
  p.post(x+u,z+v,0,4.71,.112,wood)
  p.post(x+u,z+v,.83,.15,1.32,wood,16)
  a.shadow(x+u,z+v,3.43,3.43)
  a.shelters.push({x:x+u,z:z+v,rx:3.56,rz:3.56,top:4.6})
  a.sun?.roofs.dot(x+u,z+v,3.53)
  dot(u,v,1.27)
  for(const s of [-1,1]){
   p.box(x+u,.476,z+v+s*1.77,2.45,.16,.62,wood)
   for(const k of [-1,1])p.post(x+u+k*.94,z+v+s*1.77,0,.46,.097,deep)
   block(u-1,v+s*1.77,u+1,v+s*1.77,.34)
  }
 }
 // 끊긴 해안 화단 사이로 출입구와 산책 동선을 열고, 가지와 꽃에 잎 카드를 쓴다.
 for(const [j,[lo,hi]] of [[-.43,.41],[.59,1.09],[1.86,2.48],[3.15,3.58],[4.14,5.14],[5.39,5.76]].entries()){
  yield
  arc(1,0,29.46,43.39,lo,hi,-.032,2.77,0x75a94c)
  for(let i=0;i<28;i++){
   const t=lo+(hi-lo)*(i+.5)/28,u=x+1+(29.45+rng()*1.41-.63)*Math.cos(t),v=z+(43.36+rng()*1.8-.9)*Math.sin(t)
   if(a.walk.preferred.contains(u,v,.81))continue
   const bed=g.bed(u,v),h=.49+rng()*.53
   bed.leaves(u,h*.63,v,.94,h,.84,i%3?0x47894e:0x75ab4d,t*17)
   bed.card('bloom',u,h*1.23,v,.64,.57,i,.68,[0xffad49,0xff967c,foam][j%3])
   if(i%9===5){
    const ht=4.6+rng()*2.3
    p.post(u,v,0,ht,.18,wood,7,.093)
    for(let k=0;k<3;k++){
     const b=u+Math.cos(k*2.1)*.9,d=v+Math.sin(k*2.1)*.9
     p.rod([u,ht*.56,v],[b,ht-.44,d],.11,wood,6,.047)
     bed.leaves(b,ht-.62+k*.4,d,1.74,1.52,1.67,k===1?0x87b654:0x4c944f,i+k)
    }
    a.shadow(u,v,2.23,1.94)
    a.walk.solid.dot(u,v,.22)
   }
  }
 }
}
