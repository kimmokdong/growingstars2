import type {Device} from './play'
import type {V} from './paint'

const navy=0x304666,ink=0x303447,sky=0x68cce1,teal=0x19998f
const red=0xeb5949,lemon=0xffce47,cream=0xfff2d6,white=0xfff9ec
const chestnut=0x985139,wood=0xc8834a,honey=0xf0af63
const tau=2*Math.PI

function star(d:Device,center:V,at:(x:number,y:number)=>V,r:number,color:number){
 const pt=(i:number)=>at(Math.sin(i*tau/10)*r*(i%2?.49:1),Math.cos(i*tau/10)*r*(i%2?.49:1))
 for(let i=0;i<10;i++)d.p.tri(center,pt(i),pt(i+1),color)
}

// 출발부는 수평으로 시작해 가운데에서 기울어지고 끝에서 다시 완만해진다.
function chute(d:Device,height:number,length:number,base:number,rim:number){
 const joint=(i:number,u:number,y:number)=>{
  const t=i/12,k=Math.min(1,t/.88)
  return d.at(u,.195+(height-.195)*(.5+.5*Math.cos(Math.PI*k))+y,length*t)
 }
 for(let i=0;i<12;i++){
  for(const y of [0,-.096]){
   d.p.quad(joint(i,-.414,y),joint(i,.414,y),joint(i+1,.414,y),joint(i+1,-.414,y),y?navy:base)
  }
  for(const a of [-.422,.422]){
   const top=(j:number)=>joint(j,a,.165+.14*Math.max(0,1-j/6))
   d.p.quad(joint(i,a,-.094),joint(i+1,a,-.094),top(i+1),top(i),rim)
   d.p.rod(top(i),top(i+1),.059,cream,6,.059,false)
  }
 }
 for(const s of [-1,1]){
  d.p.rod(d.at(s*.418,height+.32,0),d.at(s*.43,height+.71,-.21),.065,rim)
  d.post(s*.294,length*.92,.19,.059,navy)
 }
 d.p.rod(joint(12,-.414,-.032),joint(12,.414,-.032),.064,rim)
 d.shade(0,length/2,.64,length*.57)
 d.rock(0,length*.72,.424)
}

function stairs(d:Device,h:number,length:number){
 const n=Math.ceil(h/.195)
 for(let j=0;j<n;j++)d.box(0,h*(1-j/n)-.072,(j+.5)*length/n,1.02,.135,length/n+.024,j%2?honey:wood)
 for(const x of [-.52,.52]){
  d.p.beam(d.at(x,h-.114,0),d.at(x,.04,length),.108,.157,navy)
  d.p.rod(d.at(x,h+.73,0),d.at(x,.67,length),.043,teal)
  for(const t of [0,.5,1])d.post(x,t*length,.813,.044,teal,h*(1-t)-.107)
 }
 d.shade(0,length*.5,.73,length*.64)
}

// 작은 곰 선장의 안대, 귀와 교차한 두 뼈를 물결치는 깃발 양면에 그린다.
function flag(d:Device){
 const wave=(u:number,y:number,v=0)=>d.at(u,5.447+y+.073*Math.sin(u*3.18),v+.126*Math.sin(4*u))
 for(let i=0;i<10;i++){
  const u=i*.169,v=u+.169
  d.p.quad(wave(u,-.51),wave(v,-.51),wave(v,.51),wave(u,.51),navy)
 }
 for(const s of [-1,1]){
  const ball=(u:number,y:number,v:number,r:number,c:number)=>{
   const a=wave(u,y,v*s)
   d.p.ellipsoid(...a,r,r,.058,c,10,5,d.yaw)
  }
  for(const k of [-1,1]){
   d.p.rod(wave(.472,-.19*k-.097,.057*s),wave(1.156,.19*k-.097,.057*s),.042,white,6)
   ball(.472,-.19*k-.097,.064,.062,white)
   ball(1.156,.19*k-.097,.064,.062,white)
   ball(.817+k*.194,.266,.088,.098,white)
  }
  ball(.817,.082,.123,.245,white)
  ball(.817-.103*s,.123,.204,.081,ink)
  ball(.817+.098*s,.114,.197,.039,ink)
  ball(.817,.024,.202,.034,chestnut)
 }
}

export function pirate(d:Device){
 const hull=d.child(0,-.48),p=d.p,h=1.39
 // 각 단면에서 용골보다 갑판을 넓혀 뱃전과 곡선 선수를 연결한다.
 const sides=[[-4.54,.83],[-3.83,1.22],[-2.94,1.34],[1.91,1.34],[3.53,1.12],[4.54,.73],[5.49,.04]]
 const shell=(i:number,s:number,y:number)=>{
  const [x,w]=sides[i],t=Math.max(0,y/h)
  return hull.at(x*(.864+.136*t),y,s*w*(.646+.354*Math.sqrt(t)))
 }
 const strips:[number,number][]=[[.18,navy],[.37,teal],[.47,lemon],[.76,chestnut],[1.12,wood],[1.265,navy],[h,honey]]
 for(let i=0;i<sides.length-1;i++){
  for(const s of [-1,1]){
   let base=-.022
   for(const [top,c] of strips){
    p.quad(shell(i,s,base),shell(i+1,s,base),shell(i+1,s,top),shell(i,s,top),c)
    base=top
   }
  }
  p.quad(shell(i,-1,h),shell(i+1,-1,h),shell(i+1,1,h),shell(i,1,h),honey)
 }
 p.quad(shell(0,-1,0),shell(0,1,0),shell(0,1,h),shell(0,-1,h),chestnut)
 for(let i=0;i<23;i++)hull.box(-3.41+i*.29,h+.009,0,.017,.014,2.32,wood)
 for(const s of [-1,1]){
  for(const x of [-2.36,-1.27,-.18,.91,1.93]){
   const at=(v:number)=>hull.at(x,.834,s*v)
   p.rod(at(1.136),at(1.316),.279,lemon,14)
   p.rod(at(1.315),at(1.338),.212,navy,14)
   p.rod(at(1.335),at(1.352),.175,0x477990,14)
   hull.oval(x-.043,.903,s*1.363,.082,.034,.013,sky,7,4)
  }
  // 미끄럼틀 쪽 난간만 끊고 나머지는 선수까지 감싼다.
  const rail=s===1?[-3.79,-2.85,-1.96,-1.04,-.14,.727,1.88,2.76,3.53,4.54,5.42]:[-3.79,-2.83,-1.93,-.95,0,.96,1.91,2.76,3.53,4.54,5.42]
  const tip=(x:number,y:number)=>hull.at(x,y,s*Math.min(1.245,x<3.55?1.245-Math.max(0,x-1.91)*.14:(5.49-x)*.58))
  for(const [i,x] of rail.entries()){
   p.rod(tip(x,h),tip(x,2.076),.059,teal,7)
   p.ellipsoid(...tip(x,2.093),.094,.094,.094,lemon,7,4)
   if(!i||s===1&&i===6)continue
   for(const y of [1.64,1.985])p.rod(tip(rail[i-1],y),tip(x,y),.041,cream,6)
  }
 }
 // 뒤쪽 갑판의 조타륜과 줄무늬 차양
 for(const x of [-3.88,-2.56])for(const z of [-.86,.86])hull.post(x,z,1.74,.067,navy,h)
 for(let i=0;i<7;i++)hull.box(-4.19+i*.32,3.104,0,.32,.166,2.24,i%2?cream:teal)
 for(let i=0;i<10;i++){
  const q=(j:number,r:number)=>hull.at(-2.85+r*Math.cos(j*tau/10),2.164+r*Math.sin(j*tau/10),.37)
  p.rod(q(i,.427),q(i+1,.427),.057,chestnut,7)
  if(i%2===0)p.rod(q(i,0),q(i,.556),.046,wood,7)
 }
 hull.post(-2.85,.37,.779,.096,navy,h)
 hull.oval(-2.85,2.164,.37,.127,.127,.12,lemon)
 stairs(hull.child(-4.38,0,-Math.PI/2),h,1.93)
 chute(hull.child(1.31,1.28),h,2.56,lemon,red)
 // 가로대 사이로 불룩하게 부푼 세로 줄무늬 돛과 하얀 별
 const mast=hull.child(.14,-.36)
 mast.post(0,0,4.65,.124,chestnut,h,10)
 for(const y of [2.42,4.635])p.rod(mast.at(-2.16,y,0),mast.at(2.16,y,0),.079,wood)
 const sail=(u:number,v:number)=>mast.at(u*(2.04-v*.395),2.42+2.215*v,.06+.536*Math.sin(v*Math.PI)+.106*(1-u*u))
 for(let j=0;j<9;j++)for(let k=0;k<8;k++){
  const u=j/4.5-1,v=k/8
  p.quad(sail(u,v),sail(u+1/4.5,v),sail(u+1/4.5,v+.125),sail(u,v+.125),j%2?cream:red)
 }
 p.rod(mast.at(0,3.52,.664),mast.at(0,3.52,.721),.572,teal,18)
 star(d,mast.at(0,3.52,.738),(x,y)=>mast.at(x,3.52+y,.738),.488,cream)
 for(const x of [-3.74,4.43])p.rod(mast.at(0,4.97,0),mast.at(x,1.94,-.36),.031,cream,6)
 mast.post(0,0,.11,.47,lemon,4.827,11)
 mast.post(0,0,.29,.408,chestnut,4.553,11)
 mast.oval(0,6.041,0,.145,.145,.145,lemon)
 flag(mast)
 hull.shade(0,0,5.71,1.73)
 hull.block(-.36,0,7.56,2.29)
 hull.rock(4,0,.821)
}

export function plane(d:Device){
 const p=d.p
 d.shade(0,0,1.49,3.36)
 d.shade(0,.41,3.73,.99)
 // 앞쪽이 통통한 동체. 창과 비행 교관용 조종석이 있는 낮은 프로펠러 놀이터다.
 const sections=[[-3.12,.15,.22,1.18],[-2.17,.426,.394,1.22],[-1.23,.693,.614,1.3],[.05,.858,.768,1.314],[1.65,.881,.836,1.345],[2.49,.708,.678,1.34],[2.84,.491,.52,1.35]]
 function point(i:number,j:number){
  const [v,w,h,y]=sections[i]
  return d.at(w*Math.sin(j*tau/16),y+h*Math.cos(j*tau/16),v)
 }
 for(let i=0;i<sections.length-1;i++)for(let j=0;j<16;j++){
  const k=Math.min(j,15-j)
  const c=i===5?red:i<1?teal:k>=6?cream:k===4?red:lemon
  p.quad(point(i,j),point(i,j+1),point(i+1,j+1),point(i+1,j),c)
 }
 d.oval(0,1.996,1.48,.724,.617,.853,navy,16,8)
 d.oval(0,2.069,1.477,.682,.584,.827,0x58aac8,16,8)
 d.oval(-.288,2.494,1.819,.217,.062,.142,0xb4eaf1)
 const arch=(i:number)=>d.at(.685*Math.cos(Math.PI*i/10),2.07+.59*Math.sin(Math.PI*i/10),1.5)
 for(let i=0;i<10;i++)p.rod(arch(i),arch(i+1),.043,cream,6)
 for(const s of [-1,1]){
  for(const [v,w] of [[.57,.857],[-.038,.848],[-.613,.77]]){
   p.rod(d.at(s*(w-.21),1.558,v),d.at(s*w,1.558,v),.235,cream,12)
   p.rod(d.at(s*w,1.558,v),d.at(s*(w+.023),1.558,v),.178,navy,12)
  }
  const wing=d.child(s*1.697,.462)
  wing.box(0,1.049,0,2.22,.216,1.534,teal)
  wing.box(0,1.165,0,2.22,.034,1.537,sky)
  wing.box(0,1.117,.758,2.224,.097,.075,cream)
  for(const u of [-.79,0,.79])wing.post(u,-.69,.74,.049,red,1.14)
  p.rod(wing.at(-.83,1.87,-.69),wing.at(.83,1.87,-.69),.05,cream)
  star(wing,wing.at(0,1.189,0),(x,y)=>wing.at(x,1.189,y),.464,cream)
  for(const u of [-.388,.388])wing.post(u,-.22,1.05,.092,navy)
  // 오른쪽 날개에는 미끄럼틀, 왼쪽 날개에는 계단을 잇는다.
  if(s>0)chute(wing.child(.996,0,Math.PI/2),1.189,1.67,sky,teal)
  else stairs(wing.child(-1.043,0,-Math.PI/2),1.193,1.652)
  p.rod(d.at(s*.39,.84,1.51),d.at(s*.796,.354,1.79),.085,navy)
  p.rod(d.at(s*.655,.342,1.79),d.at(s*.937,.342,1.79),.351,ink,13)
  p.rod(d.at(s*.935,.342,1.79),d.at(s*.964,.342,1.79),.185,cream,11)
  p.rod(d.at(s*.962,.342,1.79),d.at(s*.981,.342,1.79),.092,red,10)
  d.oval(s*.796,1.243,-2.58,1.009,.103,.481,teal)
 }
 d.oval(0,1.738,-2.651,.128,.913,.664,red,13,7)
 for(const s of [-1,1])star(d,d.at(.141*s,2.009,-2.637),(x,y)=>d.at(.141*s,2.009+y,-2.637+x),.336,cream)
 d.post(0,-2.39,.986,.069,navy,.183)
 p.rod(d.at(-.148,.218,-2.39),d.at(.148,.218,-2.39),.219,ink,9)
 // 세 날 프로펠러의 끝은 붉고 둥글게 마감한다.
 p.rod(d.at(0,1.35,2.71),d.at(0,1.35,3.033),.466,cream,14)
 for(let i=0;i<3;i++){
  const t=i*tau/3+.25
  const blade=(r:number)=>d.at(Math.sin(t)*r,1.35+Math.cos(t)*r,3.131)
  p.rod(blade(.11),blade(.945),.105,navy,8,.154)
  p.rod(blade(.94),blade(1.059),.156,red,8,.136)
  p.ellipsoid(...blade(1.044),.135,.134,.13,red,9,5)
 }
 d.oval(0,1.35,3.22,.274,.274,.298,lemon,12,6)
 d.block(0,.33,1.53,4.99)
 for(const s of [-1,1])d.rock(s*1.726,.419,.741)
}

export function heart(d:Device){
 const p=d.p,rose=0xef5481,blush=0xffaac4
 // 두 곡선을 좌우로 뒤집어 둥근 하트의 중심선을 만든다. 위를 뒤로 살짝 눕혀 조감에서도 틈이 보인다.
 const curve=(i:number,r:number,v:number)=>{
  const a=tau*i/64,x=2.285*Math.sin(a)**3
  const y=2.538+.13*(13*Math.cos(a)-5*Math.cos(2*a)-2*Math.cos(3*a)-Math.cos(4*a))
  return d.at(x*r,2.17+(y-2.17)*r,(2.17-y)*.269+v)
 }
 const ring=[[.84,.095],[.86,.231],[.903,.283],[1.074,.283],[1.135,.227],[1.155,.116],[1.155,-.145],[1.103,-.256],[.891,-.256],[.84,-.175]]
 const tones=[blush,cream,rose,blush,0xff7ea0,0xc93869,0xea537e,rose,blush,0xeb517b]
 for(let i=0;i<64;i++)for(let j=0;j<ring.length;j++){
  const [r,v]=ring[j],[s,w]=ring[(j+1)%ring.length]
  p.quad(curve(i,r,v),curve(i+1,r,v),curve(i+1,s,w),curve(i,s,w),tones[j])
 }
 // 학생이 서는 가운데는 비우고, 테두리를 따라 전구를 박는다.
 d.shade(0,.14,2.85,1.064)
 d.oval(0,.13,.58,1.111,.194,.48,0xd24371,18,6)
 d.rock(0,.58,.52)
 for(let j=1;j<32;j+=2)p.ellipsoid(...curve(2*j,.991,.306),.066,.066,.043,0xffe295,8,4,d.yaw)
 for(const s of [-1,1]){
  d.post(s*1.91,.042,2.18,.06,rose)
  d.post(s*1.91,.042,.142,.222,cream)
  d.rock(s*1.91,.042,.183)
  for(let i=0;i<3;i++){
   const x=s*(1.795+i*.33),y=.43+(i%2)*.27
   for(let j=0;j<5;j++)d.oval(x+.123*Math.sin(j*tau/5),y+.123*Math.cos(j*tau/5),.244,.098,.105,.061,i%2?blush:white,7,4)
   d.oval(x,y,.286,.093,.089,.061,lemon,8,4)
   d.post(x,.218,y,.019,teal)
  }
 }
}
