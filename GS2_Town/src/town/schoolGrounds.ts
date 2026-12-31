import {Mesh,type Object3D} from 'three'
import type {TownArt} from './art'
import type {Garden} from './foliage'
import {schoolStrip,schoolPassage,schoolWings,unjeongId} from './pilotSchoolPlan'
import {feature,starsRoom} from './map'
import {redPine} from './redPine'
import type {Pair} from './map'
import {offset,point,shade,sun,type V,type Paint} from './paint'

const white=0xfffcef,iron=0x37424a,stone=0xb5b2a8,steel=0xd0dcd9,green=0x84b94e
const wood=0x694634,dark=0x453331,teal=0x347a77,tau=2*Math.PI

// 한 장의 월드 UV를 사용한다. 운동장 모래·후면 주차면과 맞물리는 경계만 잘라 낸다.
export function schoolPaving(a:TownArt){
 const p=a.brush(0,0,'pavers',120),paint=a.brush(23,2,'bare',64)
 const parking=(x:number,z:number)=>offset(-49,-46.61,x,z,-.0244)
 const outline:Pair[]=[[-54.26,-32.1],parking(-2,12.98),parking(33,12.98),parking(33,16.7),parking(99,16.7),
  [51.41,-2.23],[49.9,3.962],[50.52,5.3],[45.24,5.3],[45.24,4.97],[7.14,4.97],[6.675,51.4],
  [-57.89,50.079],[-55.23,37.4],[-54.19,19.25],[-50.6,16.42],[-50.18,1.39],[-54.26,-1.9]]
 p.poly(outline,-.0019,0xfffdf8)
 // 고정 옥상 그림자 위로 실내 포장을 잇는다. 실외 타일과 같은 UV와 날씨를 쓴다.
 const {ceiling}=schoolPassage(schoolWings(feature(a.data,unjeongId)).west)
 p.poly([ceiling[0],ceiling[1],[4.12,-5.68],[4.12,5.06],...ceiling.slice(2)],.0052,0xfcfaf6)
 // 조경 후보에서 유리 계단실 앞 보행 광장과 정자 앞 통행 면을 제외한다.
 a.shopPaving.box(1.6,3.16,5.42,12.86)
 a.shopPaving.polygon(ceiling)
 a.shopPaving.box(8.7,1.25,2.5,2.52)
 a.shopPaving.box(-32,46.2,35.3,2.41)
 a.shopPaving.box(-.6,46.2,3.13,2.41)
 a.shopPaving.box(-6.49,46.2,1.22,1.41)
 // 교문에서 차양을 지나 필로티로 들어와 유리문 매트 앞에서 멈춘다.
 const strip=schoolStrip
 for(let j=1;j<strip.length;j++){
  const b=strip[j-1],d=strip[j],len=Math.hypot(d[0]-b[0],d[1]-b[1]),yaw=Math.atan2(b[1]-d[1],d[0]-b[0])
  const xy=(u:number,v:number)=>offset(...b,u,v,yaw)
  paint.stripe(b,d,.007,.39,0xe9aa33)
  for(const v of [-.121,0,.121])paint.stripe(xy(0,v),xy(len,v),.009,.043,0xffdf65)
  for(let k=.5;k<len-.15;k+=.5)paint.floor(...point(xy(k,0),.011),.014,.39,0xb88332,yaw)
 }
 for(const [x,z] of strip){
  paint.floor(x,.014,z,.51,.51,0xffca41)
  for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)paint.floor(x+i*.141,.017,z+j*.141,.07,.07,0xffed87)
 }
 for(const [x,z] of [[6.1,-2.42],[1.55,6.33],[-4.65,45.41],[-35.13,43.97],[-21,11.47],[-52.82,3.32],[46,1.48]]){
  paint.disk(x,.006,z,.374,.374,iron,20)
  paint.disk(x,.007,z,.328,.328,0x7b6960,20)
  for(let k=-3;k<=3;k++)paint.floor(x,.012,z+k*.076,.56-.023*k*k,.027,0x453f40,.05)
 }
 for(let i=7;i<=10;i++){
  const b=outline[i],d=outline[i+1],n=Math.ceil(Math.hypot(d[0]-b[0],d[1]-b[1])/.91)
  const at=(k:number):Pair=>[b[0]+(d[0]-b[0])*k/n,b[1]+(d[1]-b[1])*k/n]
  for(let k=0;k<n;k++)paint.stripe(at(k),at(k+1),.004,.19,k%2?0xaaa69d:0xb7b2a6,-.01)
 }
}

// 굵기가 일정한 한 줄을 중심에서 바깥으로 이어 그린다. 달팽이 놀이의 시작칸과 끝칸은 넓게 남긴다.
function spiral(a:TownArt,x:number,z:number,r:number){
 const p=a.brush(x,z,'bare',32),n=138
 const edge=(k:number,d:number):V=>{
  const t=k/n,s=t*tau*3.55-.48,b=.63+t*(r-.63)+d
  return [x+b*Math.cos(s),.008,z+b*Math.sin(s)]
 }
 for(let i=0;i<n;i++)p.quad(edge(i,-.066),edge(i,.066),edge(i+1,.066),edge(i+1,-.066),white)
 for(const i of [0,n]){
  const [u,,v]=edge(i,0)
  p.floor(u,.012,v,.56,.38,white,.48-Math.PI*(i?7.1:0))
 }
}
function grate(p:Paint,x:number,z:number){
 p.floor(x,.004,z,1.31,1.31,iron)
 p.floor(x,.006,z,1.25,1.25,0x958f81)
 p.disk(x,.009,z,.38,.38,0x574539,12)
 for(let k=0;k<4;k++){
  const yaw=k*Math.PI/2
  for(let j=-3;j<=3;j++){
   p.stripe(offset(x,z,j*.152*.69,.393,yaw),offset(x,z,j*.152,.573,yaw),.012,.032,iron)
  }
 }
}
function picnic(a:TownArt,x:number,z:number){
 const p=a.brush(x,z)
 p.post(x,z,.04,.71,.143,dark,8)
 p.post(x,z,.717,.089,.968,wood,8)
 for(let i=-3;i<=3;i++){
  const l=Math.abs(i)===3?1.13:Math.abs(i)===2?1.54:1.76
  p.floor(x,.809,z+i*.247,l,.016,dark)
 }
 for(let i=0;i<4;i++){
  const yaw=Math.PI*i/2+Math.PI/8,at=(u:number,v:number,y:number)=>point(offset(x,z,u,v,yaw),y)
  p.beam(at(0,.06,.22),at(0,1.22,.29),.136,.122,wood)
  for(const u of [-.38,.38])p.box(...at(u,1.18,.209),.124,.423,.143,dark,yaw)
  for(const d of [1.09,1.28])p.box(...at(0,d,.436),1.16,.083,.181,wood,yaw,dark)
 }
 a.walk.solid.dot(x,z,1.36);a.shadow(x,z,1.97,1.65)
}
// 줄기와 잎을 나누어 그린다. 교내 전용 식재는 다른 구역의 조경 난수 순서를 바꾸지 않는다.
function tree(g:Garden,x:number,z:number,h:number,kind:'pine'|'maple'|'dawn'|'taxus',base=0){
 const a=g.art,p=a.brush(x,z),leaves=kind==='maple'?g.bed(-31,3.48):g.bed(x,z),k=h/5,pine=kind==='pine',dawn=kind==='dawn',maple=kind==='maple'
 if(pine&&!base){
  redPine(p,leaves,x,z,h,x*.36+z,true)
  a.shadow(x,z,1.94*k,1.444*k,.18,true)
  a.walk.solid.dot(x,z,.153*k)
  return
 }
 const colors=pine?[0x275f47,0x2e724b,0x477e42,0x4c8b54]:maple?[0x983a30,0xb5422b,0xda6430,0xc64530]:
  dawn?[0x95472c,0xb85627,0xbb692c,0xe48836]:[0x2e673e,0x418040,0x5b943f,0x6e9c45]
 const at=(u:number,y:number,v:number):V=>[x+u*k,base+y*k,z+v*k]
 p.rod(at(0,0,0),at(.128,4.62,0),k*.155,0x574039,6,.064*k)
 for(let i=0;i<10;i++){
  const t=i*2.39+z,r=(dawn?.67:1.09)*(1-i*.075),y=(pine?2.87:dawn?1.42:2.03)+(pine?1.84:dawn?3.44:2.72)*i/9
  const u=r*Math.sin(t),v=r*Math.cos(t),b=(dawn?1.02:1.14)*k*(1-.042*i)
  const end=at(u,y,v)
  p.rod(at(.09,y-.77,0),end,.059*k,wood,4,.022*k,false)
  const c=colors[(i+Math.floor(y))%4]
  p.ellipsoid(...end,b*.58,k*(pine?.32:.496),b*.54,shade(c,.08),4,2,t)
  leaves.leaves(...end,b*.96,k*(pine?.46:.735),b*.83,c,t,dawn)
 }
 a.shadow(x,z,1.94*k,1.444*k,.18,true)
 if(!base)a.walk.solid.dot(x,z,.153*k)
}
function mapleBench(g:Garden,x:number,z:number){
 const a=g.art
 const p=a.brush(x,z)
 p.box(x,.256,z,2.508,.523,2.508,0x817b71,0,0x514a46)
 p.floor(x,.528,z,2.13,2.13,0x675233)
 for(const s of [-1,1]){
  for(const d of [1.014,1.245]){
   p.box(x,.569,z+d*s,2.714,.117,.221,wood,0,dark)
   p.box(x+d*s,.569,z, .221,.117,1.79,wood,0,dark)
  }
  for(const v of [-.63,0,.63])p.ellipsoid(x+v,.606,z+s*.566,.459,.243,.318,0x5d883b,6,3)
 }
 tree(g,x,z,3.96,'maple',.54)
 a.walk.solid.box(x,z,2.63,2.63);a.shadow(x,z,1.81,1.8)
}
export function courtyard(g:Garden){
 const a=g.art
 spiral(a,-25.38,8.5,3.92)
 const chalk=a.brush(-37,9,'bare',32)
 let digit=0
 for(const [i,count] of [1,2,1,2,1,2,1].entries())for(let j=0;j<count;j++){
  const u=-40+i*.972,v=8.7+(j-(count-1)/2)*.943
  for(const s of [-1,1]){
   chalk.floor(u+s*.464,.009,v,.058,.973,white)
   chalk.floor(u,.009,v+s*.448,.955,.057,white)
  }
  const label=String(++digit)
  a.brush(u,v,'ink',36).floor(u,.017,v,label.length*.324,.55,white,-Math.PI/2,a.letters.uv(label))
 }
 for(const x of [-46.08,-42.36,-38.64,-34.92])picnic(a,x,15.28)
 for(const x of [-39.1,-32.4,-24.2])mapleBench(g,x,3.48)
 for(let i=0;i<9;i++)tree(g,-53.77-.53*Math.sin(i),-.47+i*2.35,6.05+1.37*Math.cos(i*2.7),i%3?'pine':'dawn')
}

function pavilion(a:TownArt,x:number,z:number,n:4|6){
 const p=a.brush(x,z),square=n===4,r=square?2.23:2.31,base=square?.364:.085
 const at=(i:number,d:number,y:number):V=>{
  const t=(i+(square?.5:0))*tau/n
  return [x+d*Math.cos(t),y,z+d*Math.sin(t)]
 }
 const tile=square?0x674437:0x983835
 if(!square)p.post(x,z,0,base,r-.211,wood,n)
 else p.box(x,.244,z,2.71,.19,2.71,dark)
 for(let j=0;j<n;j++){
  const left=at(j,r-.414,0),right=at(j+1,r-.414,0)
  p.box(left[0],1.205,left[2],.157,2.411,.157,dark)
  p.beam(at(j,r-.414,2.28),at(j+1,r-.414,2.28),.17,.186,wood)
  for(const s of [0,1]){
   const b=s?right:left,d=s?left:right
   p.beam([b[0],1.868,b[2]],[b[0]+(d[0]-b[0])*.198,2.286,b[2]+(d[2]-b[2])*.198],.094,.104,dark)
  }
  p.tri(at(j,r,2.4),at(j+1,r,2.4),at(j,0,3.23),tile,[shade(tile,.19),tile,sun(tile,.28)])
  p.beam(at(j,r,2.405),at(j,0,3.236),.082,.089,sun(tile,.22))
  p.beam(at(j,r,2.38),at(j+1,r,2.38),.12,.142,dark)
  for(let k=1;k<=5;k++){
   const pt=(i:number)=>at(i,r*k/6,3.23-.83*k/6+.009)
   const rim=(i:number)=>at(i,r*k/6+.036,3.23-.83*k/6-.003)
   p.quad(pt(j),pt(j+1),rim(j+1),rim(j),shade(tile,.24))
  }
  if(!square&&j%3!==1){
   p.beam(at(j,r-.57,.463),at(j+1,r-.57,.463),.382,.113,wood)
   p.beam(at(j,r-.39,.822),at(j+1,r-.39,.822),.079,.232,dark)
  }
 }
 if(square){
  for(let j=-5;j<=5;j++)p.box(x,base,z+j*.244,2.834,.104,.233,j%2?wood:0x79513c)
  a.walk.solid.box(x,z,2.9,2.9)
 }else a.walk.solid.dot(x,z,r-.318)
 p.post(x,z,3.206,.146,.12,dark,8,.067)
 a.shelters.push({x,z,rx:1.94,rz:1.94,top:3.28})
 a.sun?.roofs.dot(x,z,1.896)
 a.shadow(x,z,2.837,2.267)
}
function bench(a:TownArt,x:number,z:number){
 const p=a.brush(x,z)
 for(const s of [-1,1]){
  p.box(x+s*.713,.409,z-.218,.064,.85,.077,iron)
  p.box(x+s*.713,.223,z+.204,.084,.461,.077,iron)
 }
 for(let i=-1;i<=1;i++)p.box(x,.459,z+.165*i,1.91,.058,.151,wood,0,dark)
 for(const y of [.688,.842])p.box(x,y,z-.223,1.91,.128,.068,dark)
 a.walk.solid.box(x,z,1.91,.53);a.shadow(x,z,1.33,.632)
}
function bikes(a:TownArt,x:number,z:number){
 const p=a.brush(x,z),w=6.5,yaw=-.02
 const at=(u:number,y:number,v:number)=>point(offset(x,z,u,v,yaw),y)
 for(let i=0;i<=4;i++){
  const u=(i/4-.5)*w
  if(i%2===0)p.beam(at(u,0,.74),at(u,2.279,.74),.102,.104,iron)
  p.beam(at(u,2.27,.84),at(u,2.43,-.92),.088,.072,iron)
  if(i===4)break
  const b=u+w/4
  p.quad(at(u,2.286,.84),at(b,2.286,.84),at(b,2.446,-.92),at(u,2.446,-.92),teal,undefined,[0x225646,0x428d75,0x80b799,0x6aa882])
  p.quad(at(u+.09,2.306,.76),at(u+.347,2.306,.76),at(u+.824,2.45,-.81),at(u+.573,2.45,-.81),0x99c6a4)
 }
 for(const s of [-1,1])p.beam(at(-w/2,s>0?2.29:2.45,s*.88),at(w/2,s>0?2.29:2.45,s*.88),.09,.105,iron)
 for(const h of [.112,.752])p.beam(at(-3,h,.14),at(3,h,.14),.056,.064,steel)
 for(let i=-5;i<=5;i++){
  const u=i*.548
  p.beam(at(u-.121,.09,-.45),at(u-.121,.74,.14),.034,.035,steel)
  p.beam(at(u+.121,.09,-.45),at(u+.121,.74,.14),.034,.035,steel)
  p.beam(at(u-.121,.09,-.45),at(u+.121,.09,-.45),.034,.035,steel)
 }
 p.box(...at(0,2.309,-.924),2.751,.432,.073,0xf4eed8,yaw)
 for(const s of [-1,1])a.sign('자전거보관소',...at(0,2.31,-.924+s*.048),2.497,.33,yaw+(s<0?Math.PI:0),iron)
 a.walk.solid.box(x,z,6.53,1.15);a.shadow(x,z,4.241,1.32)
 a.shelters.push({x,z,rx:3.29,rz:1,top:2.46});a.sun?.awning(x,z,w,1.82,yaw)
}
// 저학년동 쪽 화단. 양쪽 정자를 감싸고 재료대 정면에서는 폭을 줄여 길을 남긴다.
function pineIsland(g:Garden){
 const p=g.art.brush(-35,44,'bare',32)
 const path:Pair[]=[]
 const ends:Pair[]=[[-48.93,43.91],[-25.71,44.66]]
 for(let i=0;i<2;i++)for(let j=0;j<=12;j++){
  const t=(j/12+i+.5)*Math.PI,[x,z]=ends[i]
  path.push([x+2.86*Math.cos(t),z+2.81*Math.sin(t)])
  if(i===1&&j===12)path.push([-28.3,47.41],[-31.17,47.08],[-34.03,46.18],[-36.59,45.82],[-39.55,45.99],[-43.35,46.53])
 }
 g.art.brush(-48,45,'sand').poly(path,.022,0xa58462)
 for(let i=0;i<path.length;i++){
  const a=path[i],b=path[(i+1)%path.length],count=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/1.2)
  const pt=(t:number):Pair=>[a[0]+(b[0]-a[0])*t/count,a[1]+(b[1]-a[1])*t/count]
  for(let j=0;j<count;j++){
   p.beam(point(pt(j),.045),point(pt(j+1),.045),.173,.105,0x918b80)
   p.stripe(pt(j),pt(j+1),.1,.157,(i+j)%3?0xcac5b7:0xb6b2a8,-.009)
  }
 }
 // 솔잎과 햇빛에 바랜 흙을 작은 붓질로 흩는다. 학교 밖 식생의 난수는 소비하지 않는다.
 for(let i=0;i<213;i++){
  const x=-49.21+23.68*((i*.618034)%1),z=42.39+3.14*((i*.71713)%1)
  if(i%6===0)p.disk(x,.026,z,.498,.221,i%12?0x896342:0xa17b57,7,i)
  p.floor(x,.029,z,.134,.026,i%3?0xc49b63:0x5c4537,i*4.12)
  p.floor(x+.033,.03,z,.089,.02,0xe4b374,i*4.12+.61)
 }
 for(const [x,z] of [[-50.53,43.07],[-48.06,41.95],[-43.89,41.84],[-40.45,42.42],[-38.65,43.25],[-34.2,43.55],[-31.4,44.21],[-30.97,45.15],[-24.39,44.89]]){
  const leaves=g.bed(x,z)
  for(let i=-1;i<=1;i++){
   const u=x+i*.409,v=z+i*.23
   p.ellipsoid(u,.249,v,.539,i?.343:.438,.48,i?0x63763e:0x485f37,7,4,i)
   leaves.leaves(u,.383,v,.694,i?.367:.453,.609,i?0x779442:0x507a35,i+z,false)
  }
 }
 for(const [x,z,r] of [[-45.19,44.32,2.2],[-27.96,45.18,2.22],[-49.42,44.44,.84],[-41.09,43.93,.84]]){
  p.disk(x,.031,z,r+.25,r*.73,0x815b40,12)
  p.disk(x,.033,z,r,r*.64,0x674632,12)
 }
 tree(g,-32.87,43.07,5.89,'pine')
 tree(g,-38.05,42.33,5.54,'pine')
}
export function southPlaza(g:Garden){
 const a=g.art
 pineIsland(g)
 spiral(a,-9.19,44.01,2.39)
 grate(a.brush(-5.55,43.42,'bare',32),-5.55,43.42)
 tree(g,-5.55,43.42,2.84,'taxus')
 pavilion(a,-27.96,45.18,6)
 pavilion(a,-45.19,44.327,4)
 tree(g,-47.5,42.33,5.44,'pine')
 tree(g,-43.19,42.52,6.09,'pine')
 bench(a,-41.09,43.93);bench(a,-49.42,44.44)
 bikes(a,-20.36,49.58);bikes(a,-9.39,49.83)
 for(const d of [-1,1]){
  const x=-14.87+d*2.01,z=50.86,a0=a.brush(x,z)
  a0.box(x,1,z,.11,2.01,.11,green)
  const yaw=d*1.22,at=(u:number,y:number)=>point(offset(x,z,d*u,0,yaw),y)
  for(const h of [.17,.96,1.79])a0.beam(at(0,h),at(1.66,h),.056,.062,green)
  for(let i=0;i<=12;i++)a0.beam(at(i*.138,.18),at(i*.138,1.79),i%12?.022:.066,.035,green)
  for(let j=1;j<=10;j++)a0.panel(...at(.83,.183+.145*j),1.64,.018,yaw,0x6e9f4d)
  const [u,,v]=at(1.66,0)
  a.walk.solid.segment([x,z],[u,v],.061)
 }
}

// 관중석의 휜 지붕은 양면에 다른 색을 입히고, 뒤쪽 지주에서 운동장으로 곡선 보를 내민다.
function stand(a:TownArt,x:number,z:number,length:number,west=false){
 const yaw=west?Math.PI/2:0,p=a.brush(x,z),half=1.23,n=west?2*Math.round(length/3.01):20
 const at=(u:number,v:number,y:number)=>point(offset(x,z,u,v,yaw),y)
 const arch=(u:number,k:number,dy=0)=>at(u,(k/6-.5)*half*2,2.61+.39*Math.sin(k*Math.PI/6)-.04*k+dy)
 a.sun?.awning(x,z,length,2*half,yaw)
 a.shelters.push({x,z,rx:west?half:length/2,rz:west?length/2:half,top:3.03})
 for(let k=0;k<3;k++){
  const d=2.449-k*.783
  p.box(...at(0,-k*.392,.047+k*.091),length+.11,.094,d,0xbeb7a7,yaw,0x7e7a70)
  p.box(...at(0,1.205-k*.783,.091+k*.091),length+.12,.035,.07,0xe9e1ce,yaw)
 }
 for(let j=0;j<=n;j++){
  const u=length*(j/n-.5),v=u+length/n
  if(j<n){
   const col=j%2?0xfff8e6:0x4b8ccc
   for(let k=0;k<6;k++){
    p.quad(arch(u,k),arch(v,k),arch(v,k+1),arch(u,k+1),col)
    p.quad(arch(u,k,-.056),arch(u,k+1,-.056),arch(v,k+1,-.056),arch(v,k,-.056),j%2?0x97623a:wood)
   }
   for(const i of [0,6])p.beam(arch(u,i,-.031),arch(v,i,-.031),.06,.102,j%2?white:0x346ca2)
  }
  if(j%2===0){
   for(let k=0;k<6;k++)p.beam(arch(u,k,-.028),arch(u,k+1,-.028),.046,.125,steel)
   const [b,,d]=at(u,-.91,0)
   p.post(b,d,.259,2.448,.072,wood,7)
   p.post(b,d,.243,.356,.104,steel,7)
   p.beam(at(u,-.91,1.912),arch(u,4,-.096),.069,.073,iron)
   p.beam(at(u,-.91,3.284),arch(u,6),.033,.036,steel)
   p.beam(at(u,-.91,2.55),at(u,-.91,3.284),.049,.051,steel)
   a.walk.solid.dot(b,d,.119)
  }
 }
 a.shadow(x,z,.684*length,1.91,yaw)
}
function podium(a:TownArt){
 const x=6.07,z=23.15,p=a.brush(x,z),at=(u:number,h:number,v:number):V=>[x+u,h,z+v]
 p.box(x,.339,z,3.62,.692,4.814,0xa29e92,0,0x766f62)
 p.box(x,.702,z,3.81,.11,4.889,0xd1cfc6)
 for(let i=-2;i<=2;i++)p.floor(x+i*.678,.761,z,.016,4.886,0x969591)
 for(let i=-3;i<=3;i++)p.floor(x,.761,z+i*.679,3.802,.016,0x969591)
 p.box(x-.77,2.187,z,1.35,3.02,1.94,teal,0,0x295957)
 for(let i=1;i<=3;i++)p.box(x-.77,.69+i*.746,z,1.365,.023,1.955,0x235450)
 p.box(x,3.78,z,4.29,.363,5.272,teal,0,0x326360)
 p.box(x,3.99,z,4.387,.087,5.347,0x76aaa1)
 for(let i=-2;i<=2;i++)p.floor(x+i*.81,4.039,z,.026,5.29,0x548b85)
 for(const y of [.918,1.66])p.beam(at(1.82,y,-2.36),at(1.82,y,2.36),.056,.064,steel)
 for(let j=-9;j<=9;j++)p.post(x+1.82,z+j*.26,.75,.922,.024,steel,5)
 for(const s of [-1,1]){
  for(let i=0;i<4;i++)p.box(x-.88,.075+i*.15,z+s*(3.462-i*.298),1.66,.151,.302,0xcbc7bc)
  p.beam(at(.01,1.66,s*2.345),at(1.8,1.66,s*2.345),.061,.062,steel)
  for(let i=0;i<=6;i++)p.post(x+.021+.291*i,z+s*2.345,.75,.895,.026,steel,5)
 }
 a.walk.solid.box(x,z,3.74,4.82)
 a.walk.solid.box(x-.88,z,1.68,7.16)
 a.sun?.awning(x,z,4.32,5.31,0);a.shadow(x,z,3.19,3.73)
 for(let i=-1;i<=1;i++){
  const u=5.52,v=28.02+i*.921,h=i?6.79:7.55
  p.post(u,v,0,.354,.186,stone,8,.139)
  p.post(u,v,.332,h,.074,steel,7,.039)
  p.post(u,v,h+.348,.139,.068,0xeace77,7)
  p.beam([u+.071,.61,v],[u+.069,h+.302,v],.012,.015,white)
  a.walk.solid.dot(u,v,.183)
 }
}
function timberBeds(a:TownArt){
 const p=a.brush(4.81,36),x=4.48
 for(let i=0;i<10;i++){
  const z=30.86+1.156*i
  p.box(x,.309,z,.91,.632,1.143,0x76563d,0,0x493c33)
  p.floor(x,.628,z,.851,1.12,0x523e30)
  for(const d of [-1,1]){
   p.box(x+d*.438,.649,z,.072,.066,1.136,0xb18b62)
   p.box(x,.649,z+d*.531,.84,.066,.066,0xa9845d)
   p.box(x-.476,.331,z+d*.505,.046,.634,.064,0x604736)
  }
  for(let k=1;k<4;k++)p.panel(x-.463,.154*k,z,1.126,.017,-Math.PI/2,0x483727)
  p.post(x+.167,z,.61,.502,.019,steel,5)
  p.box(x+.167,1.123,z,.028,.17,.339,white)
  for(let k=0;k<2;k++)p.panel(x+.15,1.158-.053*k,z,.219,.021,-Math.PI/2,teal)
  p.ellipsoid(x+1.24,.488,z,.563,.51,.817,i%2?0x507c37:0x47713e,7,4)
 }
 a.walk.solid.box(x+.26,36.066,1.44,11.54)
 for(let j=0;j<6;j++){
  const z=30.23+2.37*j
  p.box(6.22,.776,z,.076,1.58,.086,green)
  if(j===5)break
  for(let k=0;k<=12;k++)p.panel(6.22,.756,z+(k+.5)*2.37/13,.022,1.423,Math.PI/2,green)
  for(let k=0;k<=9;k++)p.panel(6.22,.124+k*.15,z+1.185,2.37,k===9?.067:.023,Math.PI/2,green)
 }
 a.walk.solid.segment([6.22,30.23],[6.22,42.08],.051)
}
function slide(a:TownArt){
 const x=48.33,z=40.58,p=a.brush(x,z),at=(u:number,y:number,v:number):V=>[x+u,y,z+v]
 for(const s of [-1,1]){
  p.beam(at(-2.29,.185,s*.439),at(.35,1.868,s*.439),.062,.217,0x94a3a1)
  p.beam(at(-2.89,.148,s*.439),at(-2.29,.185,s*.439),.062,.17,0x94a3a1)
  p.beam(at(.99,1.878,s*.388),at(2.179,.021,s*.388),.063,.077,iron)
  for(const u of [.344,.99])p.post(x+u,z+s*.397,0,2.471,.044,iron,6)
  p.beam(at(.344,2.47,s*.397),at(.99,2.47,s*.397),.052,.061,steel)
  p.beam(at(-.881,1.531,s*.4),at(.344,2.47,s*.397),.047,.046,steel)
 }
 p.quad(at(-2.29,.153,-.428),at(-2.29,.153,.428),at(.35,1.844,.428),at(.35,1.844,-.428),steel)
 p.box(x+.672,1.8,z,.679,.091,.901,steel)
 p.box(x-2.584,.109,z,.612,.051,.851,steel)
 for(let i=1;i<=7;i++)p.box(x+2.179-i*.149,i*.232,z,.132,.048,.776,steel)
 a.walk.solid.box(x-.35,z,5.02,.926);a.shadow(x,z,3.46,.768)
}
function lamp(a:TownArt,x:number,z:number,existingPost=false){
 const p=a.brush(x,z)
 const base=existingPost?2.04:0
 p.post(x,z,base,4.29-base,.073,0x758482,7,.047)
 if(!existingPost)p.post(x,z,0,.28,.147,iron)
 for(const s of [-1,1]){
  p.beam([x,3.95,z],[x+s*.71,4.242,z],.063,.052,steel)
  p.ellipsoid(x+s*.796,4.202,z,.258,.092,.15,iron,7,3)
  p.ellipsoid(x+s*.796,4.15,z,.211,.079,.126,0xffeba4,7,3)
  a.sun?.lamp(x+s*.796,z,4.13)
 }
 if(!existingPost)a.walk.solid.dot(x,z,.143)
}
// 공용 운동장은 이미 등주와 충돌을 만들어 둔다. 저장 학급에서만 구령대
// 등갓을 교체한다. 구역이 다시 로드되어도 같은 버퍼는 한 번만 처리한다.
function fieldFixtures(a:TownArt){
 const x=7.81,z=25.8
 const batch=['solid',18,Math.floor(x/18),Math.floor(z/18)].join('/')
 const seen=new WeakSet()
 const onAdd=({child}: {child:Object3D})=>{
  if(child.name==='운동장 줄 깃발')child.visible=false
  if(child.name!==batch||!(child instanceof Mesh)||seen.has(child.geometry))return
  const g=child.geometry,idx=g.getIndex()
  if(!idx)return
  seen.add(g)
  const pos=g.getAttribute('position')
  const head=(i:number)=>pos.getY(i)>2.07&&pos.getY(i)<3.01&&Math.hypot(pos.getX(i)-x,pos.getZ(i)-z)<.37
  const keep:number[]=[]
  for(let i=0;i<idx.count;i+=3){
   const u=idx.getX(i),v=idx.getX(i+1),w=idx.getX(i+2)
   if(!(head(u)&&head(v)&&head(w)))keep.push(u,v,w)
  }
  if(keep.length!==idx.count)g.setIndex(keep)
 }
 a.root.addEventListener('childadded',onAdd)
 a.disposeCallbacks.push(()=>a.root.removeEventListener('childadded',onAdd))
 const lights=a.sun?.lamps.get(0)
 const old=lights?.findIndex(l=>l.x===x&&l.z===z)??-1
 if(old>=0)lights!.splice(old,1)
 lamp(a,x,z,true)
}
function entrancePlaza(a:TownArt){
 // 현장에 없는 게임 길잡이. 북쪽 시점에서 처마가 가려져도 읽히도록 바닥 유도선 뒤에 둔다.
 const x=1.92,z=.37,p=a.brush(x,z),ochre=0xf4cb74
 // 교문에서 걸어올 때 왼쪽 위 학생 이름표 아래로 글씨가 보이는 낮은 표지석.
 const front=z+.248,mid=.636
 for(const s of [-1,1]){
  p.box(x+s*.832,.56,z,.095,1.10,.19,iron)
  p.box(x+s*.832,.082,z,.211,.18,.282,stone)
 }
 p.box(x,mid,front-.09,2.202,.958,.18,0x373b3f,0,0x202f36)
 p.box(x,mid+.501,front-.09,2.275,.067,.232,ochre)
 p.panel(x,mid-.407,front+.004,2.178,.032,0,ochre)
 a.sign('현관',x+.36,mid,front+.013,1.119,.684,0,white)
 p.panel(x-.586,mid,front+.014,.545,.099,0,ochre)
 p.tri([x-.955,mid,front+.018],[x-.646,mid-.229,front+.018],[x-.646,mid+.229,front+.018],ochre)
 a.walk.solid.box(x,z,1.853,.211)
 a.sun?.lamp(x,front+.04,mid+.5)
 // 운동장 모서리의 낮은 옹벽과 연두색 고리 난간. 단차는 운동장 쪽으로 낮아진다.
 for(const [u,v] of [[6.282,6.198],[7.969,-.755]]){
  p.box(u,.216,v+1.484,.324,.445,3.028,0x99978b)
  p.box(u,.449,v+1.484,.373,.09,3.133,0xd5d1bf)
  for(const y of [.561,1.483])p.box(u,y,v+1.484,.074,.064,3.036,green)
  for(let i=0;i<11;i++){
   const t=v+i*.297
   p.box(u,1.02,t,.053,.961,i===0||i===10?.068:.03,green)
   if(i===10)break
   for(const s of [-1,1])for(let j=0;j<4;j++){
    const arc=(k:number):V=>[u,1.017+s*(.164+.248*Math.sin(k*Math.PI/4)),t+.149+.145*Math.cos(k*Math.PI/4)]
    p.beam(arc(j),arc(j+1),.023,.023,0xabcc63)
   }
  }
  a.walk.solid.segment([u,v],[u,v+2.97],.17)
 }
 for(let i=0;i<3;i++)p.box(8.35,.049*(3-i),5.17+.467*i,3.58,.098*(3-i),.47,0xd3cdbd,0,0x918e81)
}
export function schoolField(g:Garden){
 const a=g.art
 if(starsRoom)fieldFixtures(a)
 entrancePlaza(a)
 stand(a,27,2.13,34)
 // 북쪽 끝에 내려가는 계단을 두고 유도선까지 차양이 덮이지 않게 물린다.
 stand(a,7.908,13.84,13.01,true)
 stand(a,7.908,35.74,10.43,true)
 podium(a)
 timberBeds(a)
 slide(a)
 for(const [x,z] of [[-53.48,37.11],[-14.91,42.45],[4.62,-2.87],[-19.77,1.9],[42.41,-2.98]])lamp(a,x,z)
 for(const [x,z,h] of [[45.72,8.14,5.2],[47.31,10.68,6.25],[49.36,9.06,4.92],[49.06,12.58,5.71],[51.827,14.93,6.35],[46.27,12.09,4.5],[48.61,-3.49,5.21]])tree(g,x,z,h,'pine')
 for(let i=0;i<35;i++){
  const x=i<22?12.92+1.92*i:54.21+.24*Math.sin(i),z=i<22?50.45+.347*Math.cos(i):16.86+(i-22)*2.671
  if(x>53&&z>22&&z<37)continue
  const p=a.brush(x,z),r=.447+.23*Math.sin(i*4.43)
  p.ellipsoid(x,.127,z,r,.81*r,r*.81,i%2?0x928879:0xa6a297,6,3,i)
  p.ellipsoid(x-.416,.265,z+.159,.557,.47,.59,i%3?0x508245:0x698943,6,4,i)
  a.walk.solid.dot(x,z,r*.718)
 }
 for(const [x,z,kind] of [[5.17,.59,'pine'],[6.87,.59,'taxus']] as const){
  const p=a.brush(x,z)
  p.box(x,.315,z,1.54,.638,1.07,wood,0,dark)
  p.floor(x,.642,z,1.39,.947,0x544533)
  for(let i=-2;i<=2;i++)p.panel(x+i*.289,.327,z+.538,.023,.59,0,dark)
  tree(g,x,z,kind==='pine'?2.55:2.25,kind,.63)
  a.walk.solid.box(x,z,1.54,1.07)
 }
}

// 기존 수목의 뿌리 위치와 충돌 반경은 지킨다. 가로수 하부를 정리하고 포장에 보호판을 끼운다.
export function dressTrees(g:Garden){
 for(const [key,list] of g.plants){
  const large=['oak','birch','sapling','apple','cherry'].includes(key)
  let end=0
  for(const item of list){
   const {x,z,y}=item
   if(x>-56&&x<46&&z>-6.2&&z<51){
    const plaza=z>41&&x<3,side=x>0&&x<4&&z>-2
    if(!large&&x>-16&&x<4&&z>-4&&z<10&&y<.14)continue
    const standTree=z>0&&z<1&&x>34
    if(!large&&((plaza||side||x<0&&x>-2.6&&z>-.7&&z<5||x>-50&&x<45&&z< -1.8)&&y<.13||Math.abs(x-28.971)<4.19&&x>24.98&&z< -3.9&&y>.4))continue
    if(large&&(plaza||side||standTree)){
     const k=standTree?.455:.51
     item.c*=k;item.s*=k;item.sy*=standTree?.491:plaza?.768:.696
     if(!standTree)grate(g.art.brush(x,z,'bare',32),x,z)
    }
   }
   list[end++]=item
  }
  list.length=end
 }
}
