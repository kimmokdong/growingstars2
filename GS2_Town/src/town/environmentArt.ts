import {boulder,rockGroup} from './rockGarden.ts'
import {drawVehicle} from './pilotParking.ts'
import {PlantPaint} from './plantCards.ts'
import {redPine} from './redPine.ts'
import {type V, mix} from './paint.ts'
import {TAU} from './map.ts'

// 원점은 지면의 가운데, 정면은 +Z. 같은 종류는 월드 전체에서 한 메시를 공유한다.
const wood=0xb57248,honey=0xe2a965,dark=0x25474b,teal=0x2f8179,cream=0xfff3e0,gold=0xffc45b
const green=0x3e6b3a,pink=0xe8476b,soft=0xf7b7c3,leaf=0x79ad55
const roses=[pink,soft,cream,soft]
export function gardenModel(kind:string){
 const p=new PlantPaint()
 const box=p.box.bind(p),ball=p.ellipsoid.bind(p),rod=p.rod.bind(p)
 function bud(x:number,y:number,z:number,r:number,c:number){
  if(kind==='arch'||kind==='shade'||kind==='pots'||kind==='bed'||kind==='rose'){
   // 다섯 꽃잎의 가장자리와 짙은 꽃심을 한 겹으로 잇는다. 아래쪽도 닫아 옆에서 본 꽃의 부피를 남긴다.
   const light=mix(c,cream,.32),heart=mix(c,0xa0173b,.33),mid=mix(c,cream,.15)
   const edge=(j:number,raised=false):V=>{
    const a=TAU*j/5,d=r*(raised?.82:1.16)
    return [x+d*Math.cos(a),y+r*(raised?.91:.36),z+d*Math.sin(a)]
   }
   const top:V=[x,y+r*1.13,z],base:V=[x,y-r*.79,z]
   for(let i=0;i<5;i++){
    const a=edge(i),b=edge(i+1),tip=edge(i+.5,true)
    p.tri(base,a,b,c)
    p.tri(a,tip,b,c,[mid,light,mid])
    p.tri(a,top,tip,c,[c,heart,light])
    p.tri(tip,top,b,c,[light,heart,c])
   }
   return
  }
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
   p.leaves(u,y+r*(1+.39*Math.sin(i)),v,r*1.16,r*.89,r*.91,i%2?leaf:green,-a,false,
    kind==='arch'?5:kind==='pots'?7:9)
   if(c)bud(u,y+r*(1.73+.39*Math.sin(i)),v,r*.45,c)
  }
 }
 function vase(x:number,z:number,k:number,c:number){
  const open=kind==='arch'||kind==='pots'
  rod([x,0,z],[x,k*.54,z],k*.255,0xb06646,9,k*.348,!open)
  rod([x,k*.455,z],[x,k*.553,z],k*.38,0xe4aa79,9)
  tuft(x,k*.54,z,k*.88,c)
 }
 function parasol(x:number,y:number,z:number,r:number,h:number,c:number,n=12){
  const rim=(j:number):V=>[x+r*Math.cos(TAU*j/n),y,z+r*Math.sin(TAU*j/n)]
  for(let i=0;i<n;i++){
   const a=rim(i),b=rim(i+1),d=i%2?cream:c
   p.tri([x,y+h,z],b,a,d)
   p.quad(a,b,[b[0],y-.14,b[2]],[a[0],y-.14,a[2]],d)
   rod([x,y+h-.017,z],a,.018,cream,4,.018,kind!=='shade')
  }
  ball(x,y+h+.055,z,.092,.115,.092,gold)
 }
 function lamp(x:number,y:number,z:number){
  rod([x,y-.31,z],[x,y+.29,z],.16,0xffdf8c,8,.232)
  for(let i=0;i<4;i++){
   const a=TAU*i/4+.785,u=Math.cos(a),v=Math.sin(a)
   rod([x+.16*u,y-.3,z+.16*v],[x+.235*u,y+.3,z+.235*v],.021,dark,4,.021,kind!=='shade')
  }
  rod([x,y+.29,z],[x,y+.433,z],.314,teal,8,.056)
  ball(x,y+.46,z,.065,.087,.065,gold,kind==='shade'?5:8,kind==='shade'?3:5)
  rod([x,y-.324,z],[x,y-.265,z],.178,dark)
 }
 function wheel(x:number,y:number,z:number,r:number){
  // 타이어는 연결된 삼각 단면을 따라 한 바퀴 돌고, 가는 살은 양면 띠로 그린다.
  const pt=(j:number,k:number):V=>{
   const a=j*TAU/14,b=k*TAU/3,d=r+.027*Math.cos(b)
   return [x+Math.cos(a)*d,y+Math.sin(a)*d,z+.027*Math.sin(b)]
  }
  for(let i=0;i<14;i++){
   for(let k=0;k<3;k++)p.quad(pt(i,k),pt(i+1,k),pt(i+1,k+1),pt(i,k+1),dark)
   if(i%2===0){
    const a=i*TAU/14,u=.009*Math.sin(a),v=-.009*Math.cos(a)
    const end=(s:number,t:number):V=>[x+s*u+t*Math.cos(a),y+s*v+t*Math.sin(a),z]
    p.quad(end(1,0),end(-1,0),end(-1,r),end(1,r),0xc9d9da)
   }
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
   for(const z of [-.36,.36])rod(arc(j,z),arc(j+1,z),.073,cream,4,.073,false)
   const [x,y]=arc(j,0)
   box(x,y,0,.103,.121,.98,honey)
   p.leaves(x,y+.06,0,.33,.279,.576,j%2?green:leaf,j*2.4,false,5)
   for(let q=0;q<3;q++)bud(x+.068*(q-1),y+.248-.091*Math.cos(j*2.4+q),.41*(q-1),.145,roses[(q+j)%4])
   if(j%4===1)rod([x,y,0],[x,y-.4,0],.024,teal,4,.013,false)
   if(j%4===1)ball(x,y-.4,0,.075,.12,.075,0xffec94,5,3)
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
   p.leaves(x,h-.055,z,.407,.289,.374,[green,0x529348,leaf][i%3],a)
   const c=rose?roses[i%4]:blue?[0xa49ae6,0x80bcfa,0xd5c4fb][i%3]:[0xffcd59,cream,0xfd8457][i%3]
   if(rose){bud(x,h+.204,z,.129,c);bud(x+.12,h+.142,z-.19,.094,roses[(i+1)%4])}
   else for(let j=0;j<6;j++){
    const t=j*2.4,r=blue?.246:.218
    p.card('bloom',x+.138*Math.cos(t),h+.163+.074*Math.cos(j),z+.138*Math.sin(t),r,r,t,j%2?.73:.22,mix(c,cream,j*.076))
   }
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
  p.blades(0,-.035,0,1.34,.88,0x8da45c,.33,true)
  for(let i=0;i<22;i++){
   const a=i*2.4,x=Math.cos(a)*.08*Math.sqrt(i),z=Math.sin(a)*.08*Math.sqrt(i),h=.33+.51*Math.sin(i*1.345)**2
   const tip:V=[1.43*x,h,1.43*z]
   rod([x,-.085,z],tip,.035,i%3?0x739660:0xacc77b,3,.004,false)
   if(i%3===1)rod(tip,[tip[0]+.061,h+.24,tip[2]],.051,0xf4e3b1,4,0,false)
  }
  break
 case 'lotus':
  for(let i=0;i<7;i++){
   const a=i*2.4,x=Math.cos(a)*.277*Math.sqrt(i),z=Math.sin(a)*.253*Math.sqrt(i)
   p.card('lotus',x,.002*i,z,.692,.528,a,0,i%2?0x4f9770:0x82b766)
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
  redPine(p,p,0,0,4,0,false,true)
  for(let i=0;i<5;i++){
   const a=i*2.4,x=-.34+Math.cos(a)*.232,z=.23+Math.sin(a)*.232,y=.29*(1+.39*Math.sin(i))
   p.leaves(x,y,z,.3364,.2581,.2639,i%2?leaf:green,-a)
   p.card('bloom',x,y+.212,z,.43,.43,a,.4,cream)
   p.card('bloom',x,y+.212,z,.39,.37,a+1.45,1.05,cream)
  }
  break
 case 'stone':
  for(const [j,[x,y,z,w,h,d,c]] of rockGroup.entries())boulder(p,x,y,z,w,h,d,c,j*2.42,j<3?10:7)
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
  for(let j=0;j<12;j++)p.panel(j*.156-.86,.461,.504,.143,.813,0,j%2?honey:0xd6985f)
  for(const s of [-1,1])box(s*.862,1.621,-.382,.088,1.5,.084,dark)
  for(let i=0;i<11;i++){
   const c=i%2?cream:0xe36247,x=(i-5)*.204
   // 차양 안쪽 줄무늬는 이웃과 맞닿는 면 없이 지붕과 앞뒤 끝단만 그린다.
   if(i===0||i===10){
    p.beam([x,2.437,-.668],[x,2.137,.725],.204,.071,c)
    box(x,2.061,.723,.202,.169,.05,c)
   }else{
    const k=.0355/Math.hypot(1.393,.3)
    const edge=(s:number,end:number,t:number):V=>[x+.102*s,2.437-.3*end+1.393*k*t,-.668+1.393*end+.3*k*t]
    p.quad(edge(-1,0,1),edge(-1,1,1),edge(1,1,1),edge(1,0,1),c)
    for(const j of [0,1])p.quad(edge(-1,j,1),edge(1,j,1),edge(1,j,-1),edge(-1,j,-1),c)
    p.panel(x,2.061,.748,.202,.169,0,c)
    p.panel(x,2.061,.698,.202,.169,0,c)
   }
  }
  for(let j=-1;j<=1;j++){
   box(j*.624,.948,0,.581,.127,.86,0x794934)
   for(let i=0;i<12;i++){
    const x=j*.624+i%3*.166-.16,z=Math.floor(i/3)*.177-.27,c=[pink,gold,leaf][j+1]
    // 아래쪽 단면은 쟁반 속에 묻고 둥근 어깨를 남긴다.
    const rim=(n:number,y:number):V=>[x+.087*Math.cos(TAU*n/5),y,z+.083*Math.sin(TAU*n/5)]
    for(let n=0;n<5;n++){
     const a=rim(n,1.121),b=rim(n+1,1.121)
     p.quad(rim(n,1.008),a,b,rim(n+1,1.008),c)
     p.tri(a,[x,1.173,z],b,c)
    }
   }
   p.panel(j*.624,.854,.522,.27,.155,0,cream)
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
    rod([s*.58,.34,z],[s*.34,.765,z],.038,c,5,undefined,false)
    rod([s*.34,.765,z],[.014,.252,z],.039,c,5,undefined,false)
    rod([s*.58,.346,z],[0,.252,z],.027,dark,5,undefined,false)
   }
   rod([-.34,.765,z],[.34,.765,z],.032,c,5,undefined,false)
   rod([.34,.765,z],[.452,1.024,z],.029,dark,5,.029,false)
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

// 일반 플레이용 원경 모델이다. 자유 카메라에서는 거리에 관계없이 gardenModel을 쓴다.
export function distantPlant(kind:string){
 const p=new PlantPaint()
 if(kind==='pine'){
  redPine(p,p,0,0,4,0,true)
 }else if(kind==='lotus'){
  for(let j=0;j<5;j++)p.card('lotus',.45*Math.cos(j*2.4),.006+j*.002,.45*Math.sin(j*2.4),.77,.55,j,0,j%2?0x4f9770:0x85c474)
  p.ellipsoid(.36,.091,.15,.143,.113,.145,0xffbad3,5,2)
 }else if(kind==='reed'){
  p.blades(0,-.035,0,1.36,.94,0x94a759,.33,true)
 }else if(kind==='stone'){
  for(const [j,[x,y,z,w,h,d,c]] of rockGroup.entries())boulder(p,x,y,z,w,h,d,c,j*2.42,10)
  p.leaves(-.11,.22,-.2,.47,.24,.45,green,1,true)
 }else if(['rose','border','hydrangea'].includes(kind)){
  p.leaves(0,.224,0,.85,.394,.836,0x559045,1.1,true)
  for(let j=0;j<5;j++){
   const c=kind==='rose'?roses[j%4]:kind==='border'?[cream,0xf28153,0xffd554][j%3]:[0xab90eb,0x81b9fa,0xcfb9fc][j%3]
   const x=.46*Math.cos(j*2.4),y=.491+.063*Math.sin(j),z=.46*Math.sin(j*2.4)
   p.card('bloom',x,y,z,.42,.387,j,.17,c)
   p.card('bloom',x,y,z,.412,.334,j+1,.99,c)
  }
 }else return
 return p.build()
}
