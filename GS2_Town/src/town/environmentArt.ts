import {drawVehicle} from './pilotParking'
import {Paint, type V, mix} from './paint'
import {TAU} from './map'

// 원점은 지면의 가운데, 정면은 +Z. 같은 종류는 월드 전체에서 한 메시를 공유한다.
const wood=0xb57248,honey=0xe2a965,dark=0x25474b,teal=0x2f8179,cream=0xfff3e0,gold=0xffc45b
const green=0x3e6b3a,pink=0xe8476b,soft=0xf7b7c3,leaf=0x79ad55
const roses=[pink,soft,cream,soft]
export function gardenModel(kind:string){
 const p=new Paint()
 const box=p.box.bind(p),ball=p.ellipsoid.bind(p),rod=p.rod.bind(p)
 function bud(x:number,y:number,z:number,r:number,c:number){
  ball(x,y,z,r,.79*r,r,c,6,3)
  for(let i=0;i<5;i++){
   const a=i*TAU/5
   ball(x+.67*r*Math.cos(a),y+.36*r,z+.67*r*Math.sin(a),.53*r,.61*r,.4*r,mix(c,cream,.22),5,2,-a)
  }
  ball(x,y+r*.81,z,.46*r,r*.32,.46*r,mix(c,0xa0173b,.24),6,2)
 }
 function tuft(x:number,y:number,z:number,k:number,c:number,n=5){
  for(let i=0;i<n;i++){
   const a=i*2.4,r=.29*k,u=x+Math.cos(a)*r*.8,v=z+Math.sin(a)*r*.8
   ball(u,y+r*(1+.39*Math.sin(i)),v,r*1.16,r*.89,r*.91,i%2?leaf:green,6,3,-a)
   if(c)bud(u,y+r*(1.73+.39*Math.sin(i)),v,r*.45,c)
  }
 }
 function vase(x:number,z:number,k:number,c:number){
  rod([x,0,z],[x,k*.54,z],k*.255,0xb06646,9,k*.348)
  rod([x,k*.455,z],[x,k*.553,z],k*.38,0xe4aa79,9)
  tuft(x,k*.54,z,k*.88,c)
 }
 function parasol(x:number,y:number,z:number,r:number,h:number,c:number,n=12){
  const rim=(j:number):V=>[x+r*Math.cos(TAU*j/n),y,z+r*Math.sin(TAU*j/n)]
  for(let i=0;i<n;i++){
   const a=rim(i),b=rim(i+1),d=i%2?cream:c
   p.tri([x,y+h,z],b,a,d)
   p.quad(a,b,[b[0],y-.14,b[2]],[a[0],y-.14,a[2]],d)
   rod([x,y+h-.017,z],a,.018,cream,4)
  }
  ball(x,y+h+.055,z,.092,.115,.092,gold)
 }
 function lamp(x:number,y:number,z:number){
  rod([x,y-.31,z],[x,y+.29,z],.16,0xffdf8c,8,.232)
  for(let i=0;i<4;i++){
   const a=TAU*i/4+.785,u=Math.cos(a),v=Math.sin(a)
   rod([x+.16*u,y-.3,z+.16*v],[x+.235*u,y+.3,z+.235*v],.021,dark,4)
  }
  rod([x,y+.29,z],[x,y+.433,z],.314,teal,8,.056)
  ball(x,y+.46,z,.065,.087,.065,gold)
  rod([x,y-.324,z],[x,y-.265,z],.178,dark)
 }
 function wheel(x:number,y:number,z:number,r:number){
  for(let i=0;i<14;i++){
   const pt=(j:number):V=>[x+Math.cos(TAU*j/14)*r,y+Math.sin(TAU*j/14)*r,z]
   rod(pt(i),pt(i+1),.027,dark,5)
   if(i%2===0)rod([x,y,z],pt(i),.009,0xc9d9da,3)
  }
 }
 switch(kind){
 case 'arch':{
  for(const s of [-1,1]){
   for(const z of [-.36,.36])box(1.72*s,1.26,z,.122,2.52,.115,cream)
   for(let i=0;i<5;i++){
    box(1.72*s,.42+i*.45,0,.135,.081,.81,wood)
    tuft(1.72*s,.1+.41*i,.23*Math.cos(i*3),.87,roses[(i+1+s)%4])
   }
   vase(1.73*s,.6,1.28,pink)
  }
  for(let j=0;j<18;j++){
   const arc=(i:number,z:number):V=>[Math.cos(Math.PI*i/18)*1.72,2.28+1.22*Math.sin(Math.PI*i/18),z]
   for(const z of [-.36,.36])rod(arc(j,z),arc(j+1,z),.073,cream,6)
   const [x,y]=arc(j,0)
   box(x,y,0,.103,.121,.98,honey)
   ball(x,y+.06,0,.33,.279,.576,j%2?green:leaf,7,4)
   for(let q=0;q<3;q++)bud(x+.068*(q-1),y+.248-.091*Math.cos(j*2.4+q),.41*(q-1),.145,roses[(q+j)%4])
   if(j%4===1)rod([x,y,0],[x,y-.4,0],.024,teal,4,.013)
   if(j%4===1)ball(x,y-.4,0,.075,.12,.075,0xffec94,6,4)
  }
  break
 }
 case 'dial':
  for(let i=0;i<4;i++)p.disk(0,.021+i*.004,0,2.28-i*.178,2.28-i*.178,[0xbf9974,cream,0xd6a36b,0x4d999b][i],48)
  for(let j=0;j<24;j++){
   const a=j*TAU/24,r=j%3?.99:1.59
   const pt=(b:number,l:number):V=>[Math.cos(b)*l,.041,Math.sin(b)*l]
   p.tri(pt(a,r),pt(a+.38,.38),pt(a-.38,.38),j%3?0xcce5cb:0xffdf9e)
   p.disk(Math.cos(a)*1.95,.045,Math.sin(a)*1.95,.068,.068,teal,6)
  }
  p.disk(0,.048,0,.48,.48,cream);p.disk(0,.05,0,.32,.32,gold)
  break
 case 'bed':
  box(0,.081,0,2.23,.203,.671,0xad6851)
  box(0,.191,0,2.13,.063,.552,0x765343)
  for(let i=0;i<5;i++){
   const x=(i-2)*.438
   for(const s of [-1,1])box(x,.211,s*.293,.419,.133,.112,honey)
   tuft(x,.215,0,.571,roses[i%4],3)
  }
  break
 case 'rose':case 'hydrangea':case 'border':{
  const rose=kind==='rose',blue=kind==='hydrangea'
  if(rose)rod([0,-.085,0],[0,.12,0],.782,0xdab489,12,.763)
  for(let i=0;i<6;i++){
   const a=i*2.4,r=.21*Math.sqrt(i),x=r*Math.cos(a),z=r*Math.sin(a),h=.31+.076*Math.sin(5*i)+(rose?.12:0)
   ball(x,h-.093,z,.372,.289,.325,[green,0x529348,leaf][i%3],6,3)
   const c=rose?roses[i%4]:blue?[0xa49ae6,0x80bcfa,0xd5c4fb][i%3]:[0xffcd59,cream,0xfd8457][i%3]
   if(rose){bud(x,h+.204,z,.129,c);bud(x+.12,h+.142,z-.19,.094,roses[(i+1)%4])}
   else for(let j=0;j<6;j++)ball(x+.138*Math.cos(j*2.4),h+.163+.074*Math.cos(j),z+.138*Math.sin(j*2.4),.105,.089,.104,mix(c,cream,j*.076),5,2)
  }
  break
 }
 case 'shade':
  rod([0,-.145,0],[0,.122,0],2.1,wood,8,2.13)
  rod([0,.122,0],[0,.145,0],2.114,honey,8)
  for(let i=0;i<8;i++){
   const a=i*TAU/8,x=1.72*Math.cos(a),z=1.72*Math.sin(a)
   box(x,1.47,z,.15,2.69,.15,wood)
   box(x,.242,z,.278,.36,.278,cream)
   if(i%2)tuft(x,2.6,z,1.46,soft)
   if(i%2===0)lamp(x,2.417,z)
  }
  parasol(0,2.91,0,2.55,.97,teal,8)
  break
 case 'reed':
  for(let i=0;i<32;i++){
   const a=i*2.4,x=Math.cos(a)*.08*Math.sqrt(i),z=Math.sin(a)*.08*Math.sqrt(i),h=.33+.51*Math.sin(i*1.345)**2
   const tip:V=[1.43*x,h,1.43*z]
   rod([x,-.085,z],tip,.035,i%3?0x739660:0xacc77b,3,.004)
   if(i%3===1)rod(tip,[tip[0]+.061,h+.24,tip[2]],.051,0xf4e3b1,5,.012)
  }
  break
 case 'lotus':
  for(let i=0;i<7;i++){
   const a=i*2.4,x=Math.cos(a)*.277*Math.sqrt(i),z=Math.sin(a)*.253*Math.sqrt(i)
   p.disk(x,.002*i,z,.313,.237,i%2?0x4f9770:0x82b766,11,a)
   if(i%3===0)bud(x,.073,z,.097,i?0xffb3ce:cream)
  }
  break
 case 'light':case 'lantern':{
  const h=kind==='light'?1.65:3.23
  rod([0,0,0],[0,h,0],.074,dark,8,.046)
  rod([0,0,0],[0,.18,0],.19,teal,8,.124)
  lamp(0,h,0)
  if(kind==='light')tuft(0,.007,0,.78,soft)
  else for(const s of [-1,1]){
   p.beam([0,h-.43,0],[s*.52,h-.43,0],.045,.045,gold)
   box(s*.319,h-1,0,.39,1.073,.043,s<0?teal:0xe67558)
   for(let i=0;i<5;i++)ball(s*.319+.092*Math.cos(i*TAU/5),h-.92+.092*Math.sin(i*TAU/5),.032,.066,.066,.02,cream,6,3)
  }
  break
 }
 case 'bench':case 'rest':
  for(const s of [-1,1]){
   box(s*.752,.221,0,.117,.482,.578,dark)
   if(kind==='bench')box(.757*s,.629,-.279,.087,.754,.085,dark)
  }
  for(let i=0;i<5;i++)box(0,.476,(i-2)*.131,1.988,.087,.119,i%2?wood:honey)
  if(kind==='bench')for(let i=0;i<3;i++)box(0,.68+i*.133,-.229,1.99,.11,.069,i%2?wood:honey)
  break
 case 'planter':vase(0,0,1.42,0xa891e1);break
 case 'pots':
  for(let j=-1;j<=1;j++)vase(j*.578,0,.66+.17*Math.cos(2*j),roses[j+1])
  break
 case 'pine':
  rod([0,-.09,0],[.22,3.39,0],.179,wood,7,.077)
  for(let j=0;j<8;j++){
   const x=Math.sin(2.41*j)*(1-.123*j),z=Math.cos(2.41*j)*(1-.123*j),h=1.91+j*.239
   rod([.12,h-.57,0],[x,h,z],.08,wood,6,.034)
   ball(x,h,z,1-j*.069,.436,.9-j*.05,[0x245c49,0x377850,0x478557][j%3],9,4)
  }
  tuft(-.34,0,.23,1,cream)
  break
 case 'stone':
  for(let j=0;j<3;j++)ball(.53*Math.sin(j*2.47),.079,.32*Math.cos(j*2.47),.431-j*.052,.367-j*.071,.326,j?0x9d9b85:0x868985,6,3)
  tuft(-.11,0,-.2,.92,0)
  break
 case 'deck':for(let i=0;i<9;i++)box(0,.022,i*.225-.9,2,.064,.213,i%2?honey:wood);break
 case 'post':
  box(0,.57,0,.357,1.16,.369,dark)
  box(0,1.185,0,.684,.713,.502,0xd94349)
  ball(0,1.531,0,.371,.169,.298,0xf55852)
  box(0,1.323,.253,.441,.078,.037,dark)
  box(0,1.073,.262,.288,.185,.025,cream)
  for(const s of [-1,1])rod([0,1.071,.281],[.135*s,1.15,.281],.009,wood)
  tuft(0,0,0,.68,soft)
  break
 case 'tea':
  rod([0,0,0],[0,2.44,0],.046,wood)
  parasol(0,2.158,0,1.43,.45,0xe46752)
  rod([0,.727,0],[0,.817,0],.576,honey,16)
  for(const s of [-1,1]){
   rod([s*.272,.82,0],[s*.272,1.039,0],.074,cream,8,.097)
   rod([s*.272,.972,0],[s*.32,1.18,0],.013,teal,5)
   box(.947*s,.46,0,.491,.095,.512,teal)
   box(1.167*s,.716,0,.074,.548,.53,teal)
   for(const j of [-1,1])box(.94*s,.24,.179*j,.089,.485,.06,dark)
  }
  break
 case 'market':
  box(0,.477,0,1.904,.872,.95,wood)
  for(let j=0;j<12;j++)box(j*.156-.86,.461,.483,.143,.813,.041,j%2?honey:0xd6985f)
  for(const s of [-1,1])box(s*.862,1.621,-.382,.088,1.5,.084,dark)
  for(let i=0;i<11;i++){
   const c=i%2?cream:0xe36247,x=(i-5)*.204
   p.beam([x,2.437,-.668],[x,2.137,.725],.204,.071,c)
   box(x,2.061,.723,.202,.169,.05,c)
  }
  for(let j=-1;j<=1;j++){
   box(j*.624,.948,0,.581,.127,.86,0x794934)
   for(let i=0;i<12;i++)ball(j*.624+i%3*.166-.16,1.068,Math.floor(i/3)*.177-.27,.094,.105,.091,[pink,gold,leaf][j+1],6,3)
   box(j*.624,.854,.51,.27,.155,.023,cream)
  }
  break
 case 'sign':
  for(const s of [-1,1])for(const d of [-1,1])p.beam([s*.314,0,d*.33],[s*.314,1.214,0],.061,.064,honey)
  box(0,.734,.169,.654,.831,.078,wood);box(0,.734,.224,.568,.748,.046,dark)
  box(0,.853,.254,.222,.155,.03,cream)
  for(let i=0;i<3;i++)box(0,.52+i*.061,.258,.312+i*.032,.019,.028,cream)
  break
 case 'bike':
  for(let j=0;j<2;j++){
   const z=j*.51-.26,c=j?teal:0xf59942
   for(const s of [-1,1]){
    wheel(s*.581,.354,z,.322)
    rod([s*.58,.34,z],[s*.34,.765,z],.038,c,5)
    rod([s*.34,.765,z],[.014,.252,z],.039,c,5)
    rod([s*.58,.346,z],[0,.252,z],.027,dark,5)
   }
   rod([-.34,.765,z],[.34,.765,z],.032,c,5)
   rod([.34,.765,z],[.452,1.024,z],.029,dark)
   box(.45,1.032,z,.045,.056,.393,dark)
   box(-.331,.812,z,.226,.065,.129,wood)
  }
  break
 case 'car':case 'van':case 'truck':
  drawVehicle(p,0,0,[kind==='car'?'sedan':kind,kind==='van'?0x4b8da1:kind==='car'?0xfff3df:0x93bed4,Math.PI/2])
  break
 case 'bollard':rod([0,0,0],[0,.961,0],.098,dark);rod([0,.68,0],[0,.806,0],.103,gold)
 }
 return p.build()
}

// 확대했을 때만 꽃술, 풀잎, 가지를 전부 그린다. 원경에서도 같은 좌표와 꽃 색을 남긴다.
export function distantPlant(kind:string){
 const p=new Paint()
 if(kind==='pine'){
  p.rod([0,0,0],[.14,3.29,0],.174,wood,4,.065,false)
  for(let j=0;j<4;j++)p.ellipsoid(Math.cos(j*2.4)*(.8-j*.2),1.99+j*.483,Math.sin(j*2.4)*.61,
   1.18-j*.135,.61,1.07-j*.138,[0x205446,0x357354,0x428252,0x518854][j],6,3,j)
 }else if(kind==='lotus'){
  for(let j=0;j<5;j++)p.disk(.45*Math.cos(j*2.4),.006+j*.002,.45*Math.sin(j*2.4),.37,.26,j%2?0x4f9770:0x85c474,5,j)
  p.ellipsoid(.36,.091,.15,.143,.113,.145,0xffbad3,5,2)
 }else if(kind==='reed'){
  for(let j=0;j<7;j++){
   const x=Math.sin(j*2.4)*.325,z=Math.cos(j*2.4)*.325
   p.tri([x-.106,-.04,z],[x+.106,-.04,z],[x*1.4,.855-.061*j,z*1.4],j%2?0xaec57b:0x718f5a)
  }
 }else if(kind==='stone'){
  p.ellipsoid(0,.19,0,.52,.43,.42,0x909073,5,3)
  p.ellipsoid(.349,.19,.2,.302,.24,.281,green,5,2)
 }else if(['rose','border','hydrangea'].includes(kind)){
  p.ellipsoid(0,.189,0,.867,.394,.841,0x4f9040,7,3)
  for(let j=0;j<5;j++){
   const c=kind==='rose'?roses[j%4]:kind==='border'?[cream,0xf28153,0xffd554][j%3]:[0xab90eb,0x81b9fa,0xcfb9fc][j%3]
   p.ellipsoid(.46*Math.cos(j*2.4),.491+.063*Math.sin(j),.46*Math.sin(j*2.4),.194,.144,.173,c,4,2,j)
  }
 }else return
 return p.build()
}
