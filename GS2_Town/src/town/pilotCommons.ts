import type {TownArt} from './art'
import type {Garden} from './foliage'
import {type V,sun} from './paint'
import {bench,lamp} from './street'

const steel=0x2a4854,mint=0x39a690,yellow=0xffc34b,coral=0xe76c4b,blue=0x428ab0,milk=0xfff2d7
const tau=2*Math.PI

/** 목재 사이 빛을 남기고 보 양쪽으로만 덩굴을 감는다. 잎과 꽃은 고정 메시로 병합한다. */
export function wisteria(a:TownArt,x:number,z:number){
 const p=a.brush(x,z,'building')
 for(const d of [-1,1]){
  const vine=(i:number):V=>[x+d*(2.266+Math.sin(i*.776)*.117),.25+i*.197,z+.859+.113*Math.cos(i*.776)]
  for(let i=0;i<12;i++){
   p.beam(vine(i),vine(i+1),.044,.046,0x765a3d)
   if(i%2===0)p.ellipsoid(...vine(i),.134,.09,.161,0x53804a,6,3,i)
  }
  for(let j=0;j<(d<0?11:10);j++){
   const u=x+d*(2.428-j*.178),v=z-.947+.14*Math.cos(j)
   p.beam([u,2.667,v],[u-d*.19,2.685,v+.11*Math.sin(j)],.054,.059,0x4b7839)
   for(let k=-1;k<=1;k++){
    p.ellipsoid(u+.113*k,2.73+.042*Math.sin(j+k),v+.167*k,.245,.129,.196,
     [0x529058,0x79a646,0x82b952,0x589e5e][(j+2+k)%4],7,3,j*.74)
   }
   if(j%3===2)continue
   const end=z+1.22+.09*Math.sin(j*1.5),x0=u+.079*Math.sin(j)
   p.beam([u,2.69,v],[x0,2.651,end],.048,.048,0x69924a)
   for(let k=1;k<=3;k++){
    const y=2.7+.062*Math.cos(j+k)
    p.ellipsoid(u+.089*Math.sin(j+k),y,v+.39*k,.164,.112,.219,k%2?0x619945:0x82b458,6,3,j)
   }
   for(let k=0;k<3;k++){
    p.ellipsoid(x0+d*.058*k,2.735,end-.348*k,.229,.148,.244,k?0x5e9949:0x77a848,7,3,k)
   }
   const n=4+j%4
   for(let i=0;i<n;i++){
    const w=.127-i*.011
    p.ellipsoid(x0+.043*Math.sin(i*2),2.591-i*.09,end+.04*Math.cos(i*2),w,.097,w,
     [0x9466c6,0xb686d9,0xe2bde8][(i+j)%3],6,3)
   }
  }
 }
}

// 체인 두 줄과 좌판을 같은 프레임에 묶은 그네. 기둥과 좌판 아래만 충돌을 둔다.
export function swings(a:TownArt,x:number,z:number){
 const p=a.brush(x,z,'building'),m=a.brush(x,z,'rubber')
 a.shelters.push({x,z,rx:2.704,rz:1.267,top:2.781})
 m.floor(x,-.019,z,7.1,5.251,0x63aea4)
 for(const d of [-1,1]){
  m.disk(x+1.025*d,-.014+.001*d,z,1.593,1.886,d<0?0xffc866:0x91cebc,28)
  m.disk(x+1.025*d,-.011,z,.945,1.14,d<0?0xf7aa55:0x72beaf,24)
  for(const side of [-1,1]){
   const u=x+d*2.274,v=z+side*1.108
   p.rod([u,0,v],[x+d*2.145,2.636,z],.082,d<0?coral:blue,10)
   p.post(u,v,0,.116,.177,steel,9)
   p.post(u,v,.11,.084,.134,milk,9)
   a.walk.solid.segment([u,v],[x+2.145*d,z],.09)
   a.shadow(u,v,.42,.362)
  }
  p.beam([x+d*2.218,1.032,z-.664],[x+d*2.218,1.032,z+.664],.092,.093,yellow)
  const u=x+d*1.031
  for(const s of [-1,1]){
   const q=u+s*.348
   p.rod([q-.082,2.574,z],[q+.082,2.574,z],.141,steel,9)
   p.post(q,z,2.284,.238,.04,steel)
   for(let j=0;j<15;j++){
    const y=2.341-j*.106
    p.rod([q,y,z],[q,y-.118,z],.022,j%2?steel:0x9eada3,5,.022,false)
   }
   p.rod([q,.783,z],[q,.52,z-.153],.028,steel,6)
   p.rod([q,.783,z],[q,.52,z+.153],.028,steel,6)
  }
  p.box(u,.508,z,.773,.105,.419,steel)
  p.box(u,.564,z,.704,.045,.398,d<0?coral:yellow)
  a.shadow(u,z,.62,.362);a.walk.solid.box(u,z,.81,.428)
 }
 p.rod([x-2.496,2.616,z],[x+2.496,2.616,z],.115,yellow,12)
 for(const d of [-1,1])p.ellipsoid(x+d*2.509,2.616,z,.162,.16,.16,d<0?blue:coral,8,4)
 for(let j=0;j<5;j++){
  const u=x-2.6+j*1.298
  const star=(i:number):V=>[u+Math.sin(i*tau/10)*(i%2?.093:.222),-.006,z+2.144+Math.cos(i*tau/10)*(i%2?.093:.222)]
  for(let i=0;i<10;i++)p.tri(star(i),star(i+1),[u,-.006,z+2.144],j%2?milk:yellow)
 }
}

export function charger(a:TownArt,x:number,z:number){
 const p=a.brush(x,z)
 p.box(x,.092,z,1.169,.212,.674,0xb7bdb4)
 p.box(x,.955,z,.729,1.643,.454,milk,0,0xbccfc8)
 p.box(x,1.128,z+.189,.659,1.234,.127,steel)
 p.box(x,.441,z+.235,.739,.172,.08,mint)
 p.box(x,1.806,z,.856,.164,.592,mint)
 p.panel(x,1.37,z+.259,.464,.347,0,0x7bdfc4)
 a.sign('충전',x,1.383,z+.268,.377,.23,0,steel)
 p.panel(x,1.007,z+.259,.331,.119,0,0x102434)
 for(let i=-1;i<=1;i++)p.panel(x+.092*i,1.007,z+.267,.05,.06,0,i===1?milk:mint)
 for(const d of [-1,1]){
  const u=x+d*.756
  p.post(u,z,.022,.741,.066,yellow)
  for(const y of [.277,.487])p.post(u,z,y,.085,.068,steel)
  a.walk.solid.dot(u,z,.103)
 }
 const at=(i:number):V=>[x+.401+.133*Math.sin(i*Math.PI/16),1.276-.959*Math.sin(i*Math.PI/16)-i*.014,z+.174-.44*i/16]
 for(let i=0;i<16;i++)p.beam(at(i),at(i+1),.044,.041,steel)
 p.beam(at(0),[x+.295,1.521,z+.047],.135,.142,steel)
 p.rod([x-.116,1.729,z+.304],[x+.116,1.729,z+.304],.019,mint)
 a.shadow(x,z,1.081,.574);a.walk.solid.box(x,z,.902,.551)
}

/** 아이스크림 냉동고와 스틱 모양 표지. 상호·실제 영업 정보와 별개인 소품이다. */
export function iceBox(a:TownArt,x:number,z:number){
 const p=a.brush(x,z),c=0x429fb6
 p.box(x,.529,z,1.503,.935,.791,c,0,0x256877)
 p.box(x,.979,z,1.623,.115,.908,milk)
 for(const s of [-1,1]){
  const u=x+s*.378
  p.box(u,1.037,z,.712,.08,.743,steel)
  p.floor(u,1.081,z,.675,.682,0x86c4d4)
  for(let j=-1;j<=1;j++)p.floor(u+j*.186,1.083,z-.026,.145,.411,[0xe4937a,0xe8c485,0x9bd3ba][j+1],-.096)
  p.floor(u,1.085,z,.04,.692,0xcde9e3,.217)
  p.box(u-s*.265,1.106,z,.038,.077,.246,milk)
  for(const d of [-1,1])p.box(x+.58*s,.064,z+d*.25,.097,.128,.117,steel)
 }
 p.box(x,.561,z+.404,1.4,.548,.049,milk)
 a.sign('아이스크림',x,.575,z+.437,1.28,.331,0,0x326780)
 p.post(x+.524,z-.337,1.035,.544,.051,wood)
 const u=x+.524
 p.box(u,1.811,z-.33,.449,.543,.154,coral)
 p.rod([u,2.068,z-.411],[u,2.068,z-.247],.224,coral,14)
 p.panel(u,1.769,z-.247,.447,.14,0,yellow)
 p.box(u-.113,2.057,z-.238,.05,.139,.019,milk)
 a.shadow(x,z,1.122,.632);a.walk.solid.box(x,z,1.53,.831)
}
const wood=0xca9051

// 서쪽 점포와 차도 사이 가구선. 벽과 소품 사이에는 보행 띠를 남긴다.
export const shopRow=75.43,patioZ=-79.12

/** 8단지 남쪽 잔디의 비는 부분과 기존 보도만 잇는다. */
export function commons(g:Garden){
 const a=g.art,x=132.1,z=-53.858,p=a.brush(x,z)
 swings(a,x,z)
 const tile=a.brush(x,z,'tile')
 tile.floor(128.534,-.016,-50.46,18.236,1.94,0xe5d9b5)
 tile.floor(x,-.015,-58.566,1.892,4.152,0xe6d6b6)
 tile.floor(x,-.015,-51.285,1.892,.136,0xe6d6b6)
 for(const d of [-1,1])p.floor(128.534,-.008,-50.46+.857*d,18.236,.114,0xb08865)
 tile.disk(x,-.011,-50.46,1.233,1.233,0xf4ddac,22)
 p.disk(x,-.005,-50.46,.634,.634,0x468b7d,20)
 for(let k=0;k<5;k++){
  const v=k*tau/5
  p.disk(x+.299*Math.sin(v),.001,-50.46+.299*Math.cos(v),.183,.126,milk,9,v)
 }
 p.disk(x,.005,-50.46,.163,.163,yellow)
 bench(a,136.58,-53.826,-Math.PI/2)
 lamp(a,136.53,-51.787,.839)
 for(const [u,v] of [[128.047,-55.649],[137.111,-55.513],[136.911,-48.201],[125.102,-48.54],[96.211,-55.89]]){
  if(g.allowed(u,v,.84))g.tree(u,v,u>131?'cherry':'birch',3.329,true,true)
 }
 // 그늘 바깥쪽 생울타리는 산책로를 건너지 않는다.
 for(let i=0;i<15;i++){
  const u=127.8+i*.585,v=-48.611+.22*Math.sin(i*.941)
  if(g.allowed(u,v,.362,.48)){
   g.bush(u,v,.768+Math.sin(i*.793)*.133,true)
   g.bloom(u,v+.242,.741,i%4)
  }
 }
 wisteria(a,110.94,-55.04)
 charger(a,110.635,-87.547)
 iceBox(a,shopRow,-69.34)
 // 의자 등받이, 파라솔 살, 시원한 음료 한 쌍
 const cx=shopRow,cz=patioZ,b=a.brush(cx,cz,'building')
 for(let k=0;k<12;k++){
  const cord=(i:number):V=>[cx+1.062*Math.sin(i*tau/12),2.063,cz+1.062*Math.cos(i*tau/12)]
  b.beam(cord(k),[cx,2.496,cz],.019,.023,0xf7d3a4)
  b.beam(cord(k),cord(k+1),.027,.026,milk)
 }
 for(const d of [-1,1]){
  b.post(cx+.268*d,cz+.083,.788,.196,.064,d===1?yellow:mint,8,.083)
  b.post(cx+.268*d,cz+.083,.986,.019,.092,milk)
  b.post(cx+.268*d,cz+.083,1,.141,.011,coral,5)
  for(let k=-2;k<=2;k++)b.box(cx+.095*k,.688,cz+d*1.084,.037,.258,.037,sun(steel,.37))
 }
 // 기존 자전거의 앞바구니와 접지 그림자, 거치대 포장
 const bx=101.43,rack=a.brush(bx,-82.39)
 a.brush(bx,-82.39,'tile').floor(bx,-.016,-82.39,2.306,2.727,0xd1c4a5)
 for(const v of [-82.99,-81.77]){
  rack.box(bx-.609,.796,v,.241,.047,.348,steel)
  for(const d of [-1,1])for(let j=0;j<3;j++){
   rack.box(bx-.609,.822+.073*j,v+d*.161,.265,.024,.029,steel)
   rack.box(bx-.609+d*.118,.822+.073*j,v,.024,.024,.36,steel)
  }
  rack.rod([bx+.506,.664,v],[bx+.506,.731,v],.047,coral,6)
  a.shadow(bx,v,1.021,.266)
 }
}
