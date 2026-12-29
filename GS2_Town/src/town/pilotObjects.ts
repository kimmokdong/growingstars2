import {delivery} from './pilotRetail'
import {landscapeParts} from './pilotLandscape'
import {synchronous} from './plantingSteps'
import {detailPilot} from './map'
import {estateEntry} from './pilotEntry'
import {roadside} from './pilotRoadside'
import type {TownArt} from './art'
import type {Garden} from './foliage'
import type {Point,Pair} from './map'
import {shade,sun} from './paint'
import {bench,lamp} from './street'
import {parkingBays} from './pilotParking'
import {campusParts} from './pilotCampus'
import {playView,farmView} from './pilotSchoolPlan'
import {commons,shopRow,patioZ} from './pilotCommons'
import {at} from './map'

// 실제 시설의 위치가 아닌 환경 시안이다. 별도 체험 주소에서만 만들고 지도 원본은 건드리지 않는다.
export const environmentStops:Record<string,[string,Point]>={
 envGardenWalk:['816동 산책로',{x:108.99,z:-105.56}],
 envLobby:['815동 공동현관',{x:106.2,z:-61}],
 envEntry:['8단지 정문',{x:83.06,z:-98.37}],
 envGarage:['지하주차장',{x:114.9,z:-99.08}],
 envVan:['학원차',{x:102.5,z:-95.87}],
 envTruck:['소형 화물차',{x:120.45,z:-95.73}],
 envPine:['소나무 정원',{x:103,z:-100}],
 envDoor:['운정초 교문',{x:52.91,z:3.97}],
 envRoad:['학교 앞 건널목',{x:61.48,z:-9.13}],
 envZone:['보호구역',{x:61.5,z:-13.42}],
 envDelivery:['배달 스쿠터',{x:77.23,z:-60.97}],
 envMarket:['편의점 진열대',{x:77.73,z:-66.94}],
 envSnack:['분식집 진열대',{x:77.73,z:-82.34}],
 envSeven:['7단지 정문상가 · 동쪽',{x:26.06,z:-111.09}],
 envDok:['도깨비냉장고 · 무인마트',{x:29.59,z:-107.4}],
 envWaffle:['7단지 새로움네일 앞',{x:37.79,z:-103.64}],
 envSevenOther:['7단지 서쪽 상가',{x:-241.38,z:-171.75}],
 envShuttle:['운정초 셔틀 정류장',at('bus0')],
 envFlag:['운동장 깃발',{x:13,z:47.85}],
 env8:['8단지 주차장',{x:107.94,z:-89.91}],
 envSwing:['그네 마당',{x:132.1,z:-51.845}],
 envIce:['상가 냉동고',{x:77.13,z:-68.25}],
 envBike:['자전거 보관대',{x:100.79,z:-80.773}],
 envEV:['전기차 충전기',{x:109.57,z:-85.898}],
 envCourt:['주민 쉼터',{x:111,z:-53.31}],
 envCycle:['분리수거장',{x:128.47,z:-81.03}],
 envFit:['운동마당',{x:123,z:-52.3}],
 envGate:['학교 게시판',{x:39.3,z:2.37}],
 envSchool:['운정초 현관',{x:29,z:-.3}],
 envPlay:['동쪽 놀이대',playView],
 envChalk:['사방치기',{x:24.64,z:7.7}],
 envShade:['운동장 차양',{x:16.68,z:3.61}],
 envWater:['운동장 급수대',{x:10.41,z:28.93}],
 envFarm:['남서쪽 울타리 텃밭',farmView],
 envWest:['중정 쉼터',{x:-25.05,z:5.88}],
 envLot:['학교 주차장',{x:-4.22,z:-39.88}],
 envClock:['교사동 앞길',{x:16.45,z:-3.19}],
 envShop:['8단지 서쪽 상가',{x:74.13,z:-74.15}],
 envParcel:['무인택배함',{x:112.5,z:-61}]
}

const teal=0x287975,ink=0x284650,cream=0xffefd0,amber=0xf5b44d,wood=0xb96840
const colors=[0xe46851,0xffb946,0x57b69a,0x5587bd]

/** 낮은 벽돌 경계 안에 기존 계절별 식생을 심는다. */
function gardenBed(g:Garden,x:number,z:number,n:number,seed:number){
 const a=g.art,p=a.brush(x,z),width=n*.46
 p.box(x,.065,z,width,.18,.655,0x9b7154)
 p.box(x,.165,z,width-.13,.065,.535,0x785445)
 for(let i=0;i<n;i++){
  const u=x+(i-(n-1)/2)*.46
  for(const d of [-1,1])p.box(u,.153,z+d*.302,.448,.137,.104,i%3?0xebbe87:0xdca778)
  g.bloom(u,z+.037*Math.cos(i),.8+.25*Math.sin(seed+i)**2,(i+seed)%4,.19)
  if(!(i%2))g.place('ferns',u+.112,z-.066,.53,.178,i*.92)
 }
 for(const d of [-1,1])p.box(x+d*(width/2-.047),.165,z,.095,.14,.51,cream)
 a.walk.solid.segment([x-width/2+.31,z],[x+width/2-.31,z],.32)
 a.shadow(x,z,width*.58,.51)
}

export function lockers(a:TownArt,x:number,z:number){
 const p=a.brush(x,z)
 p.box(x,.091,z,2.53,.226,.81,0x9a9787)
 p.box(x,1.01,z,2.42,1.66,.672,ink)
 for(let i=-2;i<=2;i++){
  const u=x+.478*i
  for(let j=0;j<4;j++){
   const y=.394+j*.406
   if(i===0&&j===2){
    p.panel(x,y,.353+z,.36,.285,0,0x70d5c1)
    p.panel(x,y,.36+z,.298,.211,0,ink)
    for(let d=0;d<3;d++)p.panel(x-.049+d*.049,y-.143,z+.37,.025,.017,0,cream)
    continue
   }
   const c=i===0?teal:(i+j)%3===0?0xffc25b:0xffefd4
   p.box(u,y,z+.339,.462,.391,.038,c)
   p.panel(u+.157,y,z+.362,.061,.095,0,ink)
   p.panel(u-.14,y+.091,z+.362,.093,.024,0,i?teal:cream)
  }
 }
 p.box(x,2.01,z+.087,2.49,.382,.837,teal)
 a.sign('무인택배함',x,2.01,z+.514,1.334,.327,0,cream)
 for(const d of [-1,1])p.panel(x+d*.939,2.01,z+.515,.23,.048,0,amber)
 p.box(x,2.247,z,2.672,.111,.993,cream)
 p.box(x,2.334,z,2.582,.068,.914,0x419285)
 for(let j=-4;j<=4;j++)p.box(x+j*.282,2.377,z,.029,.039,.883,0x68b3a5)
 for(const d of [-1,1])p.panel(x+d*.93,1.755,z+.366,.302,.036,0,0xffd55c)
 a.shadow(x,z,1.75,.83)
 a.walk.solid.box(x,z,2.51,.769)
}

export function recycling(a:TownArt,x:number,z:number){
 const p=a.brush(x,z),labels=['종이','플라스틱','캔','유리'],tones=[0x417dad,0x268369,0xdc8750,0x406879]
 a.brush(x,z,'tile').floor(x,-.019,z+.28,5.38,2.12,0xe1d9c6)
 for(const side of [-1,1])for(const d of [-1,1]){
  p.box(x+side*2.194,1.075,z+d*.56,.102,2.18,.105,ink)
  p.box(x+side*2.194,.154,z+d*.56,.191,.318,.188,0xc6bcac)
 }
 for(let i=0;i<25;i++)p.box(x+(i-12)*.18,1,z-.561,.151,1.791,.072,i%2?0xd29258:0xcd834d)
 p.box(x,2.12,z+.811,4.779,.472,.217,teal)
 a.sign('분리수거장',x,2.12,z+.932,1.516,.398,0,cream)
 for(let j=0;j<9;j++)p.box(x+(j-4)*.537,2.38,z,.532,.119,1.637,j%2?0x6ba8a5:0x689f9b)
 p.box(x,2.38,z+.831,4.916,.13,.097,cream)
 for(let i=0;i<4;i++){
   const u=x+(i-1.5)*1.041,c=tones[i]
   p.box(u,.534,z,.892,.91,.803,c,0,shade(c,.28))
   p.box(u,1.016,z,.976,.14,.865,sun(c,.23))
   p.box(u,1.099,z+.02,.54,.043,.247,ink)
   p.floor(u,1.123,z+.02,.424,.158,0x192931)
   for(const d of [-1,1]){
    p.box(u+d*.394,.523,z+.402,.032,.783,.033,shade(c,.32))
    p.box(u+d*.286,.919,z+.421,.178,.058,.079,shade(c,.43))
   }
   p.panel(u,.603,z+.407,.765,.336,0,cream)
   a.sign(labels[i],u,.613,z+.418,i===1?.63:.361,.294,0,ink)
   for(const d of [-1,1])p.box(u+d*.308,.094,z+.232,.098,.174,.217,ink)
 }
 a.walk.solid.box(x,z,4.5,1.186)
 a.shadow(x,z,3.14,1.31)
}

function court(g:Garden,omit:Set<string>){
 const a=g.art,x=110.94,z=-55.04,p=a.brush(x,z,'building')

 const floor=a.brush(x,z,'tile',32)
 floor.floor(x,-.019,z+.96,7.44,5.49,0xf0ddbb)
 floor.floor(x,-.017,-50.46,17.41,1.94,0xe5d9b5)
 floor.floor(x-4.63,-.016,-55.35,1.9,10.24,0xe5d9b5)
 floor.floor(x+4.60,-.016,-55.35,1.035,10.24,0xe5d9b5)
 for(const d of [-1,1])p.floor(x,-.009,-50.46+d*.857,17.41,.114,0xb08865)
 arbor(g,x,z,omit)
 for(const [u,v] of [[103,-55.16],[118.61,-53.25],[128.24,-54.42],[102.62,-49.3],[97,-54.42],[135.6,-56.74]]){
  if(g.allowed(u,v,.92))g.tree(u,v,u>120?'birch':'cherry',3.34,true,true)
 }
 for(const d of [-1,1]){
  for(let i=0;i<10;i++)g.bush(x+d*(6.02+i*.612),-48.68+.174*Math.cos(i),.823,true)
  if(!omit.has('pilot-lamp'+d))lamp(a,x+d*7,-51.93,.874)
 }
}

export function arbor(g:Garden,x:number,z:number,omit=new Set<string>()){
 const a=g.art,p=a.brush(x,z,'building')
 a.shelters.push({x,z,rx:2.611,rz:1.387,top:2.919})
 // 넓은 지붕 대신 빛이 통하는 목재 덧살을 얹어 통로 위를 비운다.
 for(const s of [-1,1]){
  for(const d of [-1,1]){
   const u=x+2.264*s,v=z+d*.861
   p.box(u,1.265,v,.159,2.53,.159,wood,0,shade(wood,.27))
   p.box(u,.177,v,.259,.384,.259,ink)
   p.beam([u,1.84,v],[u-s*.621,2.37,v],.089,.097,0xe59d5b)
   a.walk.solid.dot(u,v,.146)
  }
  p.box(x,2.4,z+s*.86,5.167,.185,.149,ink)
  if(!omit.has('pilot-bench'+s))bench(a,x+s*1.016,z-.371,0,0xca8048)
  gardenBed(g,x+s*2.646,z+1.551,4,s+2)
 }
 for(let j=-7;j<=7;j++){
  const u=x+j*.349
  p.box(u,2.559,z,.157,.142,2.411,j%2?0xe8af6d:0xd59a5e,0,wood)
  p.floor(u-.48,-.004,z+.138,.107,2.291,0xbfa984)
 }
 a.shadow(x,z,3.177,1.82)
}

function shopPatio(g:Garden){
 const a=g.art,x=shopRow,z=patioZ,p=a.brush(x,z,'building')
 const u=x,v=-76.33
 a.shelters.push({x,z,rx:1.094,rz:1.136,top:2.57},{x:u,z:v,rx:.429,rz:.276,top:1.17})
 a.brush(x,z,'tile').floor(x,-.008,z,2.334,3.186,0xd5ba96)
 // 양산과 테이블을 분식집 쪽에 붙이고 중앙 계단 정면은 비워 둔다.
 p.post(x,z,0,.721,.083,ink)
 p.post(x,z,.694,.091,.498,cream,16)
 p.post(x,z,.766,1.636,.033,wood)
 const ring=(i:number,y:number,r:number):[number,number,number]=>[x+r*Math.sin(i*Math.PI/6),y,z+r*Math.cos(i*Math.PI/6)]
 for(let i=0;i<12;i++){
   const c=i%2?0xffedcf:0xe26d49
   const b=ring(i,2.043,1.064),e=ring(i+1,2.043,1.064)
   p.tri(b,e,[x,2.486,z],c)
   p.quad(b,ring(i,1.938,1.064),ring(i+1,1.938,1.064),e,shade(c,.105))
 }
 p.post(x,z,2.446,.119,.072,amber)
 for(const d of [-1,1]){
   const v=z+d*.832
   p.box(x,.464,v,.522,.085,.506,0x388482)
   p.box(x,.673,v+d*.214,.528,.361,.065,0x388482)
   for(const j of [-1,1])for(const k of [-1,1])p.box(x+j*.2,.204,v+k*.189,.05,.47,.054,ink)
 }
 a.shadow(x,z,1.454,1.503)
 a.walk.solid.box(x,z,1.022,2.171)
 for(const s of [-1,1]){
  p.beam([u+s*.326,0,v+.253],[u+s*.326,1.116,v],.065,.071,wood)
  p.beam([u+s*.326,0,v-.258],[u+s*.326,1.116,v],.065,.071,wood)
 }
 p.box(u,.699,v+.129,.796,.869,.072,wood)
 p.panel(u,.699,v+.174,.711,.784,0,ink)
 a.sign('분식',u,.938,v+.183,.44,.292,0,cream)
 p.panel(u,.579,v+.183,.44,.035,0,amber)
 for(const j of [-1,0,1])p.box(u+.148*j,.674,v+.208,.121,.113,.046,0xf08652)
 a.shadow(u,v,.54,.393);a.walk.solid.box(u,v,.73,.46)
 for(const v of [-65.33,-67.02,-84.17,-82.65])g.bloom(x,v,.84,2,.61)
}

function exercise(g:Garden){
 const a=g.art,x=122.91,z=-54,p=a.brush(x,z),blue=0x388997
 const mat=a.brush(x,z,'rubber')
 mat.floor(x,-.011,z+.571,6.02,3.841,0x84b7a5)
 for(const s of [-1,1]){
  const u=x+s*1.451
  mat.disk(u,-.006,z+.294,1.215,1.215,0xf3c57c,24)
  p.post(u,z,0,.166,.237,ink)
  p.post(u,z,.152,1.388,.087,blue)
  p.post(u,z,1.54,.102,.105,amber)
  if(s===-1){
   // 어깨 돌리기 원판의 두 손잡이와 살
   for(const d of [-1,1]){
    const v=u+d*.517
    p.beam([u,1.207,z],[v,1.207,z],.114,.09,blue)
    p.rod([v,1.207,z],[v,1.207,z+.196],.098,ink)
    const ray=(t:number):[number,number,number]=>[v+.391*Math.cos(t),1.207+.391*Math.sin(t),z+.182]
    for(let i=0;i<16;i++){
     p.beam(ray(i*Math.PI/8),ray((i+1)*Math.PI/8),.055,.06,0xf2923d)
     if(i%4===0)p.beam([v,1.207,z+.182],ray(i*Math.PI/8),.037,.036,blue)
    }
    p.rod(ray(d),[v+.211,1.207+d*.329,z+.322],.046,ink)
   }
   a.walk.solid.box(u,z+.092,1.835,.423)
  }else{
   // 허리 돌리기 발판과 양쪽 손잡이
   for(const d of [-1,1]){
    const v=u+d*.555
    p.post(v,z+.232,0,.121,.399,ink,14)
    p.post(v,z+.232,.122,.062,.367,0xee9348,14)
    for(const b of [-1,1])p.floor(v+b*.127,.187,z+.229,.127,.287,cream)
    p.beam([u,1.22,z],[v,1.22,z],.065,.067,blue)
    p.rod([v,1.22,z],[v,1.22,z+.323],.044,ink)
   }
   a.walk.solid.box(u,z+.188,1.863,.793)
  }
  a.shadow(u,z,1.19,.622)
 }
 gardenBed(g,x,-55.833,10,2)
}

function schoolNews(g:Garden,x:number,z:number){
 const a=g.art,p=a.brush(x,z)
 // 게시판의 서로 다른 종이, 압정과 학교 시계
 for(const s of [-1,1]){
  p.box(x+s*1.225,1,z,.118,2,.145,ink)
  p.box(x+s*1.225,.15,z,.216,.319,.246,0xdbceaf)
 }
 p.box(x,1.367,z,2.869,1.502,.184,wood)
 p.box(x,1.335,z+.095,2.671,1.229,.034,0xefca8b)
 p.box(x,2.115,z+.125,3.033,.47,.381,teal)
 a.sign('운정초 소식',x,2.101,z+.327,1.49,.4,0,cream)
 for(let j=0;j<4;j++){
  const u=x+(j-1.5)*.628,y=1.288+.052*(j%2)
  p.panel(u,y,z+.118,.559,.821,0,j%2?0xfffff1:0xffedc4)
  p.panel(u,y+.234,z+.122,.418,.106,0,colors[j])
  for(let i=0;i<4;i++)p.panel(u-(i===3?.062:0),y+.077-i*.099,z+.125,i===3?.279:.398,.024,0,0x748383)
  p.box(u,y+.389,z+.146,.073,.071,.052,colors[(j+1)%4])
 }
 p.box(x,2.38,z,3.232,.127,.594,cream)
 p.box(x,2.453,z,3.174,.075,.547,0xd26146)
 const cx=x-1.14
 p.rod([cx,2.141,z+.309],[cx,2.141,z+.377],.253,ink,16)
 p.rod([cx,2.141,z+.378],[cx,2.141,z+.391],.218,cream,16)
 p.beam([cx,2.141,z+.405],[cx+.124,2.205,z+.405],.028,.031,ink)
 p.beam([cx,2.141,z+.406],[cx-.081,2.242,z+.406],.026,.03,ink)
 a.walk.solid.box(x,z,2.841,.24);a.shadow(x,z,1.842,.548)
 gardenBed(g,x,z+.51,6,2)
}

function* school(g:Garden,omit:Set<string>){
 const a=g.art,p=a.brush(36,3)
 yield* campusParts(g)
 yield
 schoolNews(g,38.765,-.29)
 // 황토 운동장을 남겨 두고 현관 별 무늬에서 교문까지 색이 다른 보행 띠를 잇는다.
 const path:Pair[]=[[30.79,1.58],[35.81,3.984],[50.93,3.984]]
 for(let i=1;i<path.length;i++){
  const from=path[i-1],to=path[i]
  const len=Math.hypot(to[0]-from[0],to[1]-from[1]),s=(to[1]-from[1])/len,c=(to[0]-from[0])/len
  const step=(u:number,v:number):Pair=>[from[0]+u*c-v*s,from[1]+u*s+v*c]
  const b=a.brush(from[0],from[1],'tile')
  b.stripe(from,to,-.008-i*.001,2.342,0xf0d6a8,.075)
  for(const d of [-1,1]){
   p.stripe(step(0,d*1.103),step(len,d*1.103),-.003,.112,0xb57149)
   for(let j=.4;j<len-.28;j+=1.372){
    const [x,z]=step(j,d*.931)
    p.disk(x,.001,z,.068,.068,0x3f927e,8)
   }
  }
 }
 const [cx,cz]=path[1]
 p.disk(cx,-.002,cz,1.252,1.252,0xb57149,28)
 p.disk(cx,-.001,cz,1.143,1.143,0xf1d7a8,28)
 for(let i=0;i<5;i++){
  const t=i*Math.PI*.4
  p.disk(cx+.331*Math.cos(t),.001,cz+.331*Math.sin(t),.278,.176,0x4d9d87,10,-t)
 }
 p.disk(cx,.003,cz,.219,.219,amber)
 // 점자 블록은 정문 양쪽 경계에만 두어 현관의 별과 이동 안내선은 가리지 않는다.
 for(const x of [49.822,52.2]){
  p.floor(x,.003,3.98,.379,2.25,0xffbd41)
  for(let i=-9;i<=9;i++)for(let j=-1;j<=1;j++)p.disk(x+.111*j,.009,3.98+i*.112,.028,.028,0xe59427,6)
 }
 // 도장처럼 찍힌 사방치기 숫자와 분필 테두리. 바닥 문양에는 충돌을 만들지 않는다.
 const chalk=a.brush(22,6)
 let digit=0
 for(const [i,count] of [1,2,1,2,1,2,1].entries()){
  for(let j=0;j<count;j++){
   const u=23.23+(j-(count-1)/2)*.857,v=9.37-i*.886
   chalk.floor(u,.004,v,.836,.861,cream)
   chalk.floor(u,.006,v,.751,.776,colors[(i+j)%4])
   const n=String(++digit),ink=a.brush(u,v,'ink',36)
   ink.floor(u,.011,v,n.length*.333,.564,cream,0,a.letters.uv(n))
  }
 }
 for(const [x,z] of [[26.118,-.814],[33.504,-.814]]){
  p.post(x,z,-.011,.377,.298,0xbe6947,10,.371)
  p.post(x,z,.327,.08,.398,0xffcb84,10)
  p.post(x,z,.403,.012,.346,0x855637,10)
  for(const d of [-1,0,1]){
   const h=1.071-.188*Math.abs(d),u=x+d*.185,c=colors[(d+(x>28?3:1))%4]
   p.post(u,z,.382,h,.098,c,6)
   p.post(u,z,h+.382,.184,.098,0xffe0ad,6,.03)
   p.post(u,z,h+.566,.067,.03,shade(c,.28),6,0)
  }
  a.walk.solid.dot(x,z,.357);a.shadow(x,z,.612,.508)
 }
 if(!omit.has('pilot-bed18_82'))gardenBed(g,18.82,-1.792,8,0)
 if(!omit.has('pilot-bed14_66'))gardenBed(g,14.66,-1.792,8,2)
 for(const [x,z] of [[44.66,-3.756],[47.67,-5.507],[52.18,-9.38],[11.67,-2.45]]){
  if(g.allowed(x,z,.818))g.tree(x,z,'birch',3.578,true,true)
 }
}

export const neighborhood=synchronous(neighborhoodParts)
export function* neighborhoodParts(g:Garden,omit=new Set<string>()){
 const a=g.art
 parkingBays(a)
 yield
 court(g,omit)
 yield
 commons(g)
 yield
 exercise(g)
 yield
 shopPatio(g)
 lockers(a,112.927,-63.356)
 recycling(a,128.492,-83.082)
 yield
 yield* school(g,omit)
 yield
 for(const [x,z,n] of [[106.66,-87.68,10],[122.1,-87.68,11],[120.3,-63.04,12],[105.03,-76.94,10],[125.29,-77.24,9],[89.23,-55.01,8]]){
  if(!omit.has('pilot-bed'+x.toString().replace('.','_')))gardenBed(g,x,z,n,n%4)
 }
 for(const [x,z] of [[102,-87.42],[112.48,-87.45],[129,-87.42],[117.2,-83.06],[135.3,-75.49],[102.2,-76.26],[123.5,-57.27]]){
  if(g.allowed(x,z,1.04))g.tree(x,z,x<115?'birch':'apple',3.141,true,true)
 }
 for(const [x,z] of [[102,-75.2],[130,-65.2],[128,-72],[135.5,-88.4],[101.7,-52.3],[128.96,-57.43],[91.2,-51],[136.8,-59.9],[80.6,-52.1]]){
  for(let i=0;i<11;i++){
   const u=x+.521*(i-5),v=z+.319*Math.sin(i*1.59)
   if(!g.allowed(u,v,.391,.51))continue
   if(i%3===1)g.rock(u,v,.594)
   else g.bush(u,v,.732+.24*Math.sin(i*1.623),true)
   g.bloom(u,v+.32,.62,i%4)
  }
 }
 if(detailPilot){
   yield
   estateEntry(g)
   yield
   roadside(a)
   delivery(a,shopRow,-61.3)
   yield* landscapeParts(g)
 }
}
