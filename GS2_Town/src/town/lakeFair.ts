import type {Garden} from './foliage'
import {synchronous} from './plantingSteps'
import {offset, type V} from './paint'
import {TAU,type Pair} from './map'
import {fairPlan} from './lakePlan'

const ivory=0xfff2d7,teal=0x288c88,navy=0x25455b,honey=0xffb835,coral=0xe86151,
 lilac=0x9b77ca,blue=0x448cca,wood=0xae6338,oak=0xe9aa66,pink=0xf990aa
const flags=[coral,honey,teal,pink,blue,ivory]

// 유비파크 주말장. 두 진입로를 관통하는 중앙 통로와 무대 앞은 비운다.
export const lakeFair=synchronous(lakeFairParts)
export function* lakeFairParts(g:Garden){
 const {square,paths,stage:platform}=fairPlan,{x:cx,z:cz}=square
 // 장터 뒤편에는 무대 높이를 넘는 나무와 낮은 수국을 교대로 배치한다.
 for(let j=0;j<=22;j++){
  const t=Math.PI*(1.07+j*.038),u=cx+31*Math.cos(t),v=cz+20*Math.sin(t)
  if(!g.art.walk.walkable(u,v,1.2)||g.art.walk.preferred.contains(u,v,1.8))continue
  if(j%2===0&&g.place(j%6===0?'cherry':'oak',u,v,2.78+.49*Math.cos(j),-.06,j*2.4,1.16))g.art.walk.solid.dot(u,v,.19)
  for(let i=0;i<4;i++)g.place(i%2?'low':'lilac',u+Math.sin(j+i)*1.42,v+1.4+i*.33,1.46,-.04,j-i)
 }
 const a=g.art,p=a.brush(cx,cz,'solid',46),tile=a.brush(cx,cz,'brick',48)
 const at=(x:number,z:number):Pair=>[cx+x,cz+z]
 const point=(x:number,y:number,z:number):V=>[cx+x,y,cz+z]
 for(const {xy,width} of paths)for(let i=1;i<xy.length;i++){
  const u=xy[i-1],v=xy[i]
  tile.stripe(u,v,-.034,3.36,0xc7986a)
  tile.stripe(u,v,-.031,width,0xf5d7aa)
  a.walk.preferred.segment(u,v,1.42)
 }
 tile.disk(cx,-.029,cz,square.rx,square.rz,0xd58f62,64)
 tile.disk(cx,-.026,cz,22,12.9,0xffdda7,64)
 tile.disk(cx,-.023,cz,20.9,11.8,0xeab883,64)
 tile.disk(cx,-.02,cz,6.2,6.2,0xffe1ac,36)
 for(let i=0;i<24;i++){
  const t=i*TAU/24
  tile.floor(cx+5.78*Math.cos(t),-.017,cz+5.78*Math.sin(t),.38,.38,i%2?teal:coral,.785-t)
 }
 // 각 점포의 지붕과 진열대, 한글 간판, 충돌선을 같은 방향으로 회전한다.
 function shop(u:number,v:number,angle:number){
  const xy=(x:number,z:number)=>offset(cx+u,cz+v,x,z,angle)
  const q=(x:number,y:number,z:number):V=>{const [b,d]=xy(x,z);return [b,y,d]}
  const box=(x:number,y:number,z:number,w:number,h:number,d:number,c:number)=>p.box(...q(x,y,z),w,h,d,c,angle)
  const sign=(text:string,x:number,y:number,z:number,w:number,h:number)=>{
   box(x,y,z,w+.33,h+.14,.09,navy)
   a.sign(text,...q(x,y,z+.053),w,h,angle,ivory)
  }
  const bar=(x:number,z:number,w:number,r:number)=>a.walk.solid.segment(xy(x-w/2,z),xy(x+w/2,z),r)
  return {xy,q,box,sign,bar}
 }
 const stalls=[
  ['꽃다발',-17,-4.6,.43,coral],['흙공방',-11.9,-7.2,.32,teal],['그림엽서',-6.8,-8.5,.16,honey],
  ['과일청',6.8,-8.5,-.16,pink],['바람개비',11.9,-7.2,-.32,blue],['빵집',17,-4.6,-.43,lilac]
 ] as const
 for(const [i,[name,u,v,yaw,color]] of stalls.entries()){
  yield
  const {xy,q,box,sign,bar}=shop(u,v,yaw)
  a.shadow(...at(u,v),2.3,1.65,yaw)
  const peak=q(0,3.95,0)
  for(const s of [-1,1]){
   for(const t of [-1,1])p.post(...xy(1.84*s,1.27*t),-.04,2.8,.064,wood)
   for(let j=0;j<7;j++){
    const x=(j-3)*.61,c=j%2?ivory:color
    p.tri(q(x-.305,2.66,1.6*s),q(x+.305,2.66,1.6*s),peak,c)
    box(x,2.54,1.6*s,.607,.25,.043,c)
   }
   p.tri(q(2.135*s,2.66,-1.6),peak,q(2.135*s,2.66,1.6),color)
   a.walk.solid.dot(...xy(1.84*s,-1.27),.09)
  }
  p.rod(peak,q(0,4.61,0),.028,wood)
  p.tri(q(0,4.61,0),q(.83,4.44,0),q(0,4.21,0),flags[(i+1)%6])
  sign(name,0,2.48,1.68,1.88,.4)
  box(0,.43,1.04,3.7,.9,.72,color)
  box(0,.93,1.04,3.86,.12,.94,oak)
  bar(0,1.05,3.3,.48)
  for(let j=-3;j<=3;j++){
   const x=j*.47,c=flags[(i+j+6)%6],h=j%2?.38:.29
   if(i===0){
    p.rod(q(x,1,1),q(x,1.28,1),.082,ivory,7,.15)
    for(let n=-1;n<=1;n++){
     const [b,y,d]=q(x+n*.12,1.34+h*.44-Math.abs(n)*.093,1)
     g.bed(b,d).blades(b,1.22,d,.19,.21,0x54843e,n)
     g.bed(b,d).card('bloom',b,y,d,.24,.26,yaw,.46,c)
    }
   }else if(i===1||i===3){
    p.rod(q(x,1,1),q(x,1+h*.62,1),.13,c,9,.18)
    p.rod(q(x,1+h*.62,1),q(x,1+h,1),.18,c,9,i===1?.08:.145)
    p.post(...xy(x,1),1+h,.042,i===1?.1:.154,i===1?wood:ivory)
    if(i===3)box(x,1+h*.45,1.17,.15,.12,.018,ivory)
   }else if(i===2){
    box(x,1.24,1,.41,.49,.058,ivory)
    box(x,1.26,1.032,.35,.35,.014,c)
    p.rod(q(x,1.3,1.04),q(x,1.3,1.051),.083,honey,9)
    p.tri(q(x-.17,1.09,1.06),q(x,1.27,1.06),q(x+.17,1.09,1.06),teal)
   }else if(i===4){
    p.post(...xy(x,1),.98,h+.21,.017,wood)
    const y=1.19+h
    for(let n=0;n<4;n++){
     const t=n*TAU/4+j*.49
     p.tri(q(x,y,1.03),q(x+.2*Math.sin(t),y+.2*Math.cos(t),1.03),q(x+.22*Math.sin(t+.79),y+.22*Math.cos(t+.79),1),n%2?c:coral)
    }
   }else{
    box(x,1.02,1,.45,.064,.69,wood)
    p.ellipsoid(...q(x,1.13,1),.168,.119,.3,0xe89b46,8,4,yaw)
    for(let b=-1;b<=1;b++)box(x,1.236,1+b*.11,.146,.023,.032,ivory)
   }
  }
 }
 // 창구가 안쪽을 향한 사이다 차와 아이스크림 차.
 for(const s of [-1,1]){
  const c=s<0?teal:coral,x=s*20,z=5.6,yaw=-s*1.19
  const {q,box,bar,sign}=shop(x,z,yaw)
  a.shadow(...at(x,z),3.46,1.47,yaw)
  bar(0,0,4.7,1.28)
  box(0,.54,0,6.18,.31,2.25,navy)
  box(-2.25,1.34,0,1.69,1.8,2.2,c)
  box(-2.25,1.85,0,1.71,.75,2.23,navy)
  box(-2.25,2.34,0,1.83,.17,2.35,ivory)
  box(-2.25,1.85,0,.1,.75,2.255,ivory)
  box(-3.14,.88,0,.13,.39,1.16,navy)
  box(.87,1.65,0,4.42,2.32,2.34,c)
  box(.87,2.83,0,4.55,.18,2.44,ivory)
  box(.87,1.95,1.18,3.58,1.21,.04,navy)
  box(.87,1.28,1.34,3.99,.11,.56,oak)
  for(const side of [-1,1]){
   for(const b of [-2.17,2.22]){
    p.rod(q(b,.45,side),q(b,.45,side*1.225),.47,navy,14)
    p.rod(q(b,.45,side*1.225),q(b,.45,side*1.24),.249,ivory,12)
    p.rod(q(b,.45,side*1.24),q(b,.45,side*1.26),.116,c)
   }
   box(-3.115,.95,.87*side,.085,.25,.27,honey)
  }
  for(let j=-4;j<=4;j++){
   const u=.87+j*.44,t=j%2?ivory:honey
   p.quad(q(u-.22,2.68,1.15),q(u+.22,2.68,1.15),q(u+.22,2.31,2.09),q(u-.22,2.31,2.09),t)
   box(u,2.22,2.09,.437,.2,.04,t)
   if(j%2)continue
   p.rod(q(u,1.34,1.32),q(u,1.57,1.32),.067,ivory,8,.094)
   p.rod(q(u,1.57,1.32),q(u+.042,1.71,1.32),.015,coral)
  }
  sign(s<0?'유자소다':'아이스크림',.21,3.29,.68,2.42,.45)
  p.rod(q(2,2.9,.32),q(2,3.82,.32),s<0?.34:.06,s<0?ivory:oak,10,.437)
  p.ellipsoid(...q(2,3.96,.32),.48,.42,.48,s<0?honey:pink,10,5)
  if(s<0)p.rod(q(2,4,.32),q(2.32,4.87,.32),.063,coral)
  else p.ellipsoid(...q(2,4.41,.32),.14,.15,.14,coral)
 }
 // 일몰을 닮은 부채꼴 무대와 드럼, 마이크, 양쪽 스피커.
 const stage=shop(platform.u,platform.v,0)
 stage.box(0,.19,0,8.24,.48,4.27,wood)
 stage.box(0,.46,0,platform.width,.08,platform.depth,oak)
 stage.bar(0,0,4.65,2.28)
 for(let i=0;i<16;i++){
  const arc=(n:number)=>stage.q(4*Math.cos(n*Math.PI/16),.45+4*Math.sin(n*Math.PI/16),-1.74)
  p.tri(stage.q(0,.45,-1.74),arc(i),arc(i+1),i%2?coral:honey)
 }
 p.rod(stage.q(0,1.74,-1.72),stage.q(0,1.74,-1.61),1.85,ivory,26)
 stage.sign('호수 음악회',0,3.27,-1.5,3.54,.52)
 p.rod(stage.q(0,1,0),stage.q(0,1,.68),.51,coral,16)
 p.rod(stage.q(0,1,.68),stage.q(0,1,.72),.45,ivory,16)
 for(const s of [-1,1]){
  stage.box(s*3.5,1.28,1.22,.84,1.53,.77,navy)
  for(const y of [.95,1.63])p.rod(stage.q(s*3.5,y,1.61),stage.q(s*3.5,y,1.66),.294,0x111c2f,12)
  p.post(...stage.xy(s*.39,.13),1.32,.37,.268,coral)
  p.post(...stage.xy(s*.97,0),.5,1.43,.029,navy)
  p.post(...stage.xy(s*.97,0),1.93,.05,.356,honey,12,.1)
  p.post(...stage.xy(s*2,1.38),.5,1.55,.033,navy)
  p.post(...stage.xy(s*2,1.38),.5,.052,.26,navy)
  p.rod(stage.q(s*2,2.05,1.54),stage.q(s*2,2.05,1.22),.069,navy,8,.092)
  for(const z of [-4.9,-3.2]){
   const bench=shop(s*2.93,z,-s*.21)
   bench.box(0,.48,0,2.94,.136,.64,oak)
   for(const t of [-1,1])bench.box(t,.2,0,.18,.43,.58,wood)
   bench.bar(0,0,2.46,.35)
  }
 }
 // 식탁마다 다른 줄무늬 파라솔과 두 잔의 음료.
 for(const [x,z,c] of [[-13,5,teal],[-8,9,honey],[-3,6,pink],[3,6,blue],[8,9,coral],[13,5,lilac]]){
  yield
  const t=shop(x,z,x*.048)
  t.box(0,.79,0,2.49,.12,1.07,oak)
  for(const s of [-1,1]){
   t.box(0,.44,s*.87,2.46,.1,.38,wood)
   t.box(s*.9,.2,0,.156,.45,2,wood)
   t.box(s*.9,.53,0,.156,.48,.76,wood)
   p.post(...t.xy(.62*s,.25*s),.85,.206,.08,ivory,8,.106)
  }
  t.bar(0,0,1.03,1.17)
  a.shadow(...at(x,z),1.81,1.81)
  p.post(...at(x,z),-.03,3.06,.054,navy)
  for(let i=0;i<12;i++){
   const edge=(n:number,y:number)=>point(x+1.96*Math.cos(n*TAU/12),y,z+1.96*Math.sin(n*TAU/12))
   const cloth=i%2?ivory:c
   p.tri(edge(i,2.52),edge(i+1,2.52),point(x,3.18,z),cloth)
   p.quad(edge(i,2.52),edge(i+1,2.52),edge(i+1,2.36),edge(i,2.36),cloth)
  }
 }
 for(const s of [-1,1]){
  // 깃발은 통로 위 3m 이상에 매단다. 기둥 아래에는 꽃이 핀 나무 상자를 놓는다.
  const posts=[[-23.5,-6],[-13,-11.4],[0,-14],[13,-11.4],[23.5,-6]]
  for(let j=0;j<posts.length;j++){
   const [x,v]=posts[j],z=v*s
   p.post(...at(x,z),-.03,4.43,.082,wood)
   p.box(...point(x,.23,z),1.42,.52,.89,wood)
   a.walk.solid.segment(at(x-.42,z),at(x+.42,z),.47)
   for(let k=0;k<9;k++){
    const [b,d]=at(x+Math.cos(k*2.4)*.54,z+Math.sin(k*2.4)*.33)
    const bed=g.bed(b,d)
    bed.blades(b,.43,d,.37,.38,0x568d42,k)
    bed.card('bloom',b,.86,d,.34,.31,k,.45,flags[k%4])
   }
   if(!j)continue
   const [u,w]=posts[j-1]
   const cord=(t:number,dy=0)=>point(u+(x-u)*t,4.36-.76*Math.sin(Math.PI*t)-dy,s*(w+(v-w)*t))
   for(let i=0;i<16;i++){
    p.rod(cord(i/16),cord((i+1)/16),.021,navy,4,.021,false)
    p.tri(cord((i+.12)/16),cord((i+.88)/16),cord((i+.5)/16,.54),flags[(i+j)%6])
   }
  }
 }
}
