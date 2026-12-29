import type {Device} from './play'
import {outline,paths,playSites,type Site} from './playSites'
import {heart,pirate,plane} from './playSculptures'
import {TAU,type Pair} from './map'
import {shade,type V} from './paint'

const ivory=0xfff6db,navy=0x244564,mango=0xffba3c,coral=0xf6644f,ocean=0x238fba
const leaf=0x65a83e,pine=0x237b67,berry=0xd44569,wood=0xba7048

function board(d:Device,key:Site,x:number,z:number){
 const {name,ink,color}=playSites[key],w=name.length*.59+1.6
 const b=d.child(x,z)
 for(const s of [-1,1]){
  const u=s*(w*.5-.42)
  b.post(u,0,1.92,.09,wood)
  b.post(u,0,.26,.136,ink)
  b.oval(u,1.96,0,.13,.13,.13,mango)
 }
 b.box(0,1.29,0,w,1.11,.18,ivory)
 b.box(0,1.29,0,w-.16,.947,.21,ink)
 b.box(0,1.88,0,w+.13,.13,.38,color)
 b.block(0,0,w,.21)
 for(const s of [-1,1]){
  const [u,v]=b.xy(0,s*.115)
  b.art.sign(name,u,1.31,v,w-.69,.65,s>0?b.yaw:b.yaw+Math.PI)
  for(const t of [-1,1])b.oval(t*(w*.5-.24),1.29,s*.109,.06,.06,.035,mango)
 }
}

function seat(d:Device,c=wood){
 for(const s of [-1,1]){
  d.box(s*.89,.23,0,.13,.52,.49,navy)
  d.post(s*.89,-.251,1,.048,navy)
 }
 for(let j=-2;j<=2;j++)d.box(0,.497,.11*j,2.3,.076,.097,c,shade(c))
 for(const h of [.716,.891])d.box(0,h,-.235,2.3,.139,.069,c)
 d.block(0,0,2.22,.52)
 d.shade(0,0,1.62,.66)
}

function steps(d:Device,n:number,c:number){
 for(let i=0;i<n;i++){
  const x=.74*(i-(n-1)/2),z=.23*Math.sin(i*2.31),h=.143+.14*Math.sin(i*1.39)**2
  d.post(x,z,h,.143,navy)
  d.post(x,z,.117,.272,i%2?c:mango,h,16)
  d.post(x,z,.017,.209,ivory,h+.117,16)
  d.rock(x,z,.216)
 }
}

function carrot(d:Device){
 const p=d.p
 // 채소 정원의 커다란 당근은 아래가 좁고 윗부분에 잎이 솟는다.
 d.platform(1.41,0xf37c24,pine,false)
 for(const s of [-1,1])for(const v of [-.63,.63])d.post(.63*s,v,1.12,.066,leaf,2.1)
 p.rod(d.at(0,2.56,0),d.at(0,4.07,0),.65,0xff7c25,24,1.32)
 d.oval(0,4.04,0,1.32,.55,1.32,0xff9431,24,9)
 for(const [h,x,rx] of [[3.06,-.44,.33],[3.37,.57,.39],[3.95,-.72,.32]]){
  d.oval(x,h,.78+(h-3)*.27,rx,.047,.12,0xde6023,12)
 }
 for(let i=0;i<8;i++){
  const a=i*TAU/8,x=Math.cos(a),z=Math.sin(a)
  const end=d.at(1.33*x,5.28+.39*Math.sin(3*a),1.33*z)
  p.rod(d.at(0,4.32,0),end,.121,pine,9,.064)
  p.rod(d.at(x*.61,4.92,z*.61),end,.205,i%2?leaf:0x92bd39,10,.355)
  p.ellipsoid(...end,.352,.29,.352,i%2?leaf:0x92bd39,12,6)
 }
 for(const s of [-1,1]){
  d.oval(s*.31,3.87,1.18,.099,.14,.071,navy)
  d.oval(s*.3,3.919,1.253,.032,.042,.021,ivory)
  d.oval(s*.55,3.67,.99,.142,.071,.092,0xffbc79)
 }
 for(let i=-3;i<3;i++){
  const pt=(i:number)=>d.at(i*.057,3.637+.011*i*i,1.121)
  p.rod(pt(i),pt(i+1),.03,navy)
 }
}
function web(d:Device){
 const n=12,p=d.p,r=4.42
 const at=(i:number,t:number)=>d.at(r*t*Math.cos(TAU*i/n),.24+4.51*(1-t)**1.51,r*t*Math.sin(TAU*i/n))
 d.post(0,0,4.84,.135,navy)
 d.rock(0,0,.22)
 for(let i=0;i<n;i++){
  const u=r*Math.cos(TAU*i/n),v=r*Math.sin(TAU*i/n)
  d.post(u,v,.37,.115,pine)
  d.oval(u,.32,v,.143,.115,.143,mango)
  d.rock(u,v,.141)
  for(let j=1;j<=8;j++){
   const t=j/8,a=at(i,t),b=at(i+1,t)
   p.rod(at(i,t-.125),a,.049,navy,8)
   const mid:V=[(a[0]+b[0])*.5,a[1]-.072*t,(a[2]+b[2])*.5]
   for(const v of [a,b])p.rod(v,mid,.037,j%2?ivory:mango,7)
   p.ellipsoid(...a,.081,.081,.081,i%3?coral:ocean)
  }
 }
 // 정상에 걸터앉은 작은 거미와 여덟 다리.
 d.oval(0,4.92,0,.6,.49,.625,navy,18,10)
 d.oval(0,4.92,.47,.445,.395,.416,0x49638b,16,9)
 for(const s of [-1,1]){
  d.oval(s*.175,5,.835,.145,.15,.08,ivory)
  d.oval(s*.175,5,.91,.074,.089,.045,navy)
  for(let i=0;i<4;i++){
   const v=(i-1.5)*.35,tip=d.at(s*1.18,4.41,1.75*v),knee=d.at(s*.88,5.02,v*1.49)
   p.rod(d.at(.38*s,4.91,v),knee,.06,navy)
   p.rod(knee,tip,.057,navy)
   p.ellipsoid(...tip,.095,.09,.095,coral)
  }
 }
}

// 양끝이 높은 흔들다리, 발판 없는 그물 벽, 굵은 오름줄을 구분한다.
function ropeCourse(d:Device){
 const p=d.p
 for(const s of [-1,1]){
  const x=s*3.62
  for(const v of [-.83,.83])for(const u of [-.77,.77]){
   d.post(x+u,v,3.58,.103,wood)
   d.oval(x+u,3.58,v,.122,.142,.122,mango)
   d.rock(x+u,v,.119)
  }
  d.box(x,1.94,0,1.84,.24,1.93,wood)
  d.box(x,2.05,0,1.78,.08,1.92,mango)
  d.block(x,0,1.78,1.89)
  const at=(v:number,t:number)=>d.at(x+s*(.84+3.25*t),2.04-1.89*t,v)
  for(let j=-3;j<=3;j++)p.rod(at(j*.256,0),at(j*.256,1),.052,j%2?ocean:navy)
  for(let j=0;j<=9;j++)p.rod(at(-.78,j/9),at(.78,j/9),.044,j%2?mango:coral)
  p.rod(at(-.91,1),at(.91,1),.095,wood)
  d.block(x+s*2.43,0,3.12,1.48)
 }
 const q=(i:number,z:number,h=0)=>d.at(-2.78+i*.3475,2+.0089*(i-8)**2-.566+h,z)
 for(let j=0;j<=16;j++){
  p.beam(q(j,-.77),q(j,.77),.258,.136,j%2?mango:wood)
  for(const s of [-1,1]){
   p.rod(q(j,s*.7),q(j,s*.7,1.14),.035,ocean)
   if(!j)continue
   for(const h of [.08,.548,1.14])p.rod(q(j-1,s*.7,h),q(j,s*.7,h),.045,navy)
   p.rod(q(j-1,s*.7),q(j,s*.7,1.14),.024,ivory)
  }
 }
 for(const s of [-1,1]){
  const b=d.child(4.18*s,4,.12*s)
  for(const t of [-1,1]){b.post(t*2.84,0,3.16,.12,pine);b.rock(t*2.84,0,.14)}
  b.box(0,3.12,0,5.97,.205,.232,wood)
  for(let i=-3;i<=3;i++){
   const u=i*.756
   p.rod(b.at(u,3.03,0),b.at(u,.206,0),.054,s>0?ocean:coral)
   if(s<0)for(let j=0;j<5;j++)b.oval(u,.39+.511*j,0,.128,.09,.128,j%2?ivory:mango)
  }
  if(s>0)for(let j=0;j<7;j++)p.rod(b.at(-2.31,.211+j*.421,0),b.at(2.31,.211+j*.421,0),.05,j%2?navy:mango)
  b.block(0,0,5.73,.22)
 }
}

function plaza(d:Device){
 const stone=d.art.brush(d.x,d.z,'tile',48)
 const pt=(r:number,a:number):V=>d.at(r*Math.cos(a),-.013,r*Math.sin(a))
 for(let j=0;j<48;j++){
  const a=j*TAU/48,b=(j+1)*TAU/48
  stone.quad(pt(11.57,a),pt(14.08,a),pt(14.08,b),pt(11.57,b),j%4===0?0xba7d58:j%2?0xecba80:0xf9db9f)
  if(j%2===0)stone.tri(pt(1,a),pt(7.33,(a+b)/2),pt(1,b+.11),j%4?0xeeb364:0x488f83)
 }
 for(const r of [2.7,7.46,9.98,11.55,14.27])d.ring(0,0,r,.16,r===11.55?pine:ivory,-.01)
 d.spot(0,0,2.46,0x3d8d86,-.008)
 d.spot(0,0,1.94,0xe3a24b,-.005)
 for(let j=0;j<8;j++){
  const a=j*TAU/8+.41
  const bench=d.child(12.85*Math.cos(a),12.85*Math.sin(a),-a-Math.PI/2)
  seat(bench)
  for(const u of [-1.51,1.51]){
   bench.post(u,0,.71,.098,pine)
   bench.post(u,0,.226,.143,ivory,.68)
   bench.post(u,0,.065,.169,pine,.902)
  }
 }
}

export function themed(d:Device,key:Site){
 const s=playSites[key],surface=d.art.brush(s.x,s.z,key==='square'?'tile':'rubber',48)
 const pad=d.art.data.pads.find(p=>p.floor===key)!
 const fill=(r:number,y:number,c:number)=>{
  const xy:Pair[]=key==='heart'?pad.xy.map(([x,z])=>[s.x+(x-s.x)*r,s.z+(z-s.z)*r]):outline(key,r)
  surface.poly(xy,y,c)
 }
 fill(1,-.021,ivory);fill(.975,-.018,s.color)
 const dot=(x:number,z:number,r:number,c:number)=>d.spot(x,z,r,c,-.012+x*.0001)
 const paving=d.art.brush(s.x,s.z,'brick',48)
 for(const [u,v,x,z] of paths[key]){
  const start=d.xy(u,v),end=d.xy(x,z)
  paving.stripe(start,end,-.032,2.41,ivory)
  paving.stripe(start,end,-.03,2.19,0xeac99e)
  d.art.walk.preferred.segment(start,end,1.14)
 }
 if(key==='carrot'){
  dot(-1.49,-1.29,4.58,0xffce68)
  dot(4.08,2.52,3.55,0x91bf65)
  d.ring(-1.49,-1.29,4.38,.12,ivory)
  carrot(d.child(-1.59,-1.98,.29))
  d.child(4.33,-3.63).swings(leaf,mango)
  for(const side of [-1,1])d.child(4.28+side*1.14,2.5,.43*side).spring(coral,1)
  steps(d.child(-3.43,3.58,.28),6,leaf)
  seat(d.child(-7,-.28,Math.PI/2))
  board(d,key,-3.7,6.63)
 }else if(key==='heart'){
  const lobe=(cx:number,cz:number,r:number,c:number,y:number)=>{
   const xy:Pair[]=Array.from({length:84},(_,i)=>{
    const t=TAU*i/84
    return d.xy(cx+r*Math.sin(t)**3,cz-r*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t))/16)
   })
   surface.poly(xy,y,c)
  }
  lobe(0,0,8.79,0xffdcc8,-.016);lobe(0,0,8.24,0xf77391,-.014)
  heart(d.child(0,-1))
  dot(-11.28,-.08,3.46,0xffcd78)
  d.child(-11.31,-1.01,-.41).platform(1.32,berry,coral,true)
  dot(8.13,-4.47,4.27,0xffca97)
  d.child(8.13,-5.12).swings(berry,coral)
  for(const u of [-1,1])d.child(9.43+u*1.44,1.76,.42*u).spring(berry,1)
  steps(d.child(-7.88,5.7,-.49),6,berry)
  seat(d.child(12.63,-2,-1.4),berry)
  board(d,key,4.66,7.02)
 }else if(key==='web'){
  for(let i=0;i<12;i++){
   const a=i*TAU/12
   surface.stripe(d.xy(0,0),d.xy(5.95*Math.cos(a),5.95*Math.sin(a)),-.011,.122,ivory)
  }
  d.ring(0,0,5.18,.22,ivory)
  web(d)
  steps(d.child(-5.76,0,Math.PI/2),5,coral)
  board(d,key,2.41,4.88)
 }else if(key==='plane'){
  surface.floor(d.x,-.016,d.z,3.6,12.25,0x657f94)
  for(let i=-5;i<=5;i++)surface.floor(d.x,-.013,d.z+i,.135,.54,ivory)
  for(const u of [-1,1]){
   for(let i=1;i<=4;i++)surface.floor(d.x+u*i*.37,-.013,d.z+5.12,.207,.85,ivory)
   for(let i=-1;i<=1;i++)dot(4.58*u+.74*i,-1.27*u,.87+(i===0?.34:0),0xdeffff)
  }
  plane(d)
  board(d,key,-3.54,3.76)
 }else if(key==='ship'){
  // 물결과 모래색 섬은 탄성 바닥의 그림으로 표현한다.
  dot(-7.75,1.7,3.51,0xffdb8a);dot(7,-1.68,4.22,0xffdb8a)
  for(const v of [-6,-4.88,4.72,5.84]){
   for(let j=-15;j<15;j++){
    const q=(i:number)=>d.xy(.56*i,v+.31*Math.sin(i*.85))
    surface.stripe(q(j),q(j+1),-.01,.122,ivory,.02)
   }
  }
  pirate(d.child(0,-.68))
  d.child(8.36,-1.95,-.17).swings(navy,mango)
  for(const u of [-1,1])d.child(-8+u*1.17,1.82,.27*u).spring(coral,0)
  steps(d.child(7.03,3.12,.21),6,coral)
  board(d,key,-3.71,6.43)
 }else if(key==='rope'){
  surface.floor(d.x,-.013,d.z,17.14,4.1,0xf4ce75)
  for(const u of [-1,1]){
   dot(u*8,0,2.62,0xe38e5b)
   d.ring(u*8,0,2.45,.114,ivory)
   seat(d.child(9.17*u,-4.81),pine)
  }
  ropeCourse(d)
  steps(d.child(0,-4.22),12,pine)
  board(d,key,-.03,6.18)
 }else{
  plaza(d);board(d,key,-.04,12.74)
 }
}
