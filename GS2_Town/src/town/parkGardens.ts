import * as THREE from 'three'
import type {TownArt} from './art'
import type {Garden} from './foliage'
import {Paint, offset, ring, type V} from './paint'
import {random, TAU, type Pair} from './map'
import {riseAt} from './terrain'
import {boulder} from './rockGarden.ts'
import {lakeWindParts} from './lakeWind'
import {lakeFairParts} from './lakeFair'
import {lakeSplashParts} from './lakeSplash'
import {lakeGardenParts} from './lakeGardens'
import {gardenPlots} from './gardenPlots'
import {synchronous} from './plantingSteps'

// 시범 지도 전용 시설. 바닥, 시설, 간판은 일반 보행과 자유 카메라가 같은 메시를 본다.
const cream=0xfff1cf,wood=0xba7345,ink=0x224853,jade=0x318d83,gold=0xffb32c,red=0xe96450
type Site=keyof typeof gardenPlots
type Theme='wind'|'bloom'|'picnic'|'stage'|'marsh'|'water'|'reed'|'arc'|'book'|'pine'|'moon'|'star'|'wood'|'sun'|'stream'|'farm'|'hill'|'ball'
const uses:Record<Site,Theme>={
 envTourWind:'wind',envTourPrairie:'bloom',envTourPicnic:'picnic',envTourStage:'stage',
 envTourMarsh:'marsh',envTourFamily:'water',envTourReeds:'reed',envTourArc:'arc',
 envTourPoem:'book',envTourPine:'pine',envTourMoon:'moon',envTourStar:'star',
 envTourWood:'wood',envTourLight:'sun',envTourStream:'stream',envTourFarm:'farm',
 envTourHill:'hill',envTourPlay:'ball'
}

// 지도에 그려진 길과 단지·공원 생성기가 덧붙인 산책로 모두를 찾는다.
function* joinTrail(a:TownArt,origin:Pair,skip:number,range:number,width:number,rim=0){
 const [x,z]=origin
 let target:Pair|undefined
 for(let d=skip;d<=range&&!target;d+=.7){
  yield
  const steps=Math.ceil(TAU*d/1.45)
  for(let i=0;i<steps;i++){
   const t=i*TAU/steps,dx=Math.cos(t),dz=Math.sin(t),u=x+d*dx,v=z+d*dz
   if(!a.walk.preferred.contains(u,v)||!a.walk.walkable(u,v,.52))continue
   let clear=true
   for(let j=skip;j<d;j+=.5)if(!a.walk.walkable(x+j*dx,z+j*dz,.76)){clear=false;break}
   if(clear){target=[u,v];break}
  }
 }
 if(!target)return
 if(rim){
  const d=Math.hypot(target[0]-x,target[1]-z)
  origin=[x+(target[0]-x)*rim/d,z+(target[1]-z)*rim/d]
 }
 const tile=a.brush(x,z,'brick',60)
 tile.stripe(origin,target,-.035,width+.29,0xccaf82)
 tile.stripe(origin,target,-.032,width,0xf1d8ad)
 a.walk.preferred.segment(origin,target,width*.47)
 return target
}

export const parkGardens=synchronous(parkGardenParts)
export function* parkGardenParts(g:Garden){
 const a=g.art
 const doors=[]
 for(const {at,width} of a.parkDoors)doors.push({at,link:yield* joinTrail(a,at,.55,58,width)})
 a.root.userData.parkDoors=doors
 const sites=Object.keys(gardenPlots) as Site[]
 for(const key of sites){
  yield
  const [name,x,z,r]=gardenPlots[key]
  // 동쪽 억새원은 아래에서 세 산책로를 잇는 하나의 넓은 구역으로 조성한다.
  if(key==='envTourReeds')continue
  const kind=uses[key],rng=random(527*x+13*z)
  const p=a.brush(x,z,'solid',40),base=a.brush(x,z,'tile',40),green=a.brush(x,z,'grass',40)
  const at=(u:number,v:number):Pair=>[x+u,z+v]
  const point=(u:number,y:number,v:number):V=>[x+u,y,z+v]
  const stop=(u:number,v:number,size:number)=>a.walk.solid.dot(x+u,z+v,size)
  const line=(u:number,v:number,b:number,d:number,size:number)=>a.walk.solid.segment(at(u,v),at(b,d),size)
  const plank=(u:number,v:number,w:number,d:number,angle=0)=>{
   const n=Math.ceil(d/.25)
   for(let i=0;i<n;i++){
    const [b,c]=offset(x+u,z+v,0,(i+.5)*d/n-d/2,angle)
    p.floor(b,-.006,c,w,d/n-.012,i%3?0xc58a59:0xd89c69,angle)
   }
  }
  const field=['wind','reed','hill','bloom'].includes(kind)
  const origin=kind==='moon'?at(0,8.2):kind==='farm'?at(0,10.5):field?at(-.87*r,0):at(0,0)
  const circle=kind==='picnic'||kind==='pine'||kind==='book'
  const target=yield* joinTrail(a,origin,circle?r*.78:1,65,1.94,circle?r*.76:0)
  const path=(s:number,w:number,color:number,start=0,end=TAU)=>{
   for(let j=0;j<48;j++){
    const q=(i:number):Pair=>at(s*Math.cos(start+(end-start)*i/48),s*Math.sin(start+(end-start)*i/48))
    base.stripe(q(j),q(j+1),-.019,w,color,.027)
   }
  }
  if(kind==='wind')yield* lakeWindParts(g)
  const wild=(row:number,flowers:number[],reeds=false)=>{
   const y=(u:number)=>r*row+Math.sin(u*.27+row*2)*r*.1
   for(let i=0;i<29;i++){
    const u=(i-14)*r*.052,v=y(u),width=r*(.045+.059*Math.sin(i*Math.PI/28))
    if(!a.walk.preferred.contains(x+u,z+v,width*.78))green.disk(x+u,-.036+i*.00009,z+v,r*.076,width,reeds?0xa7ab56:0x72954d,9)
    for(let j=0;j<8;j++){
     const b=x+u+rng()*.72-.36,d=z+v+(rng()*2-1)*width,h=(.4+rng()*.52)*(reeds?1.68:.75)
     const tint=flowers[Math.floor(rng()*flowers.length)]
     if(a.walk.preferred.contains(b,d,.26)||Math.abs(d-z)<1.44)continue
     const bed=g.bed(b,d),angle=i*1.23+j*2.4
     a.shadow(b,d,.35,.32,angle)
     bed.blades(b,0,d,reeds?.51:.39,h,reeds?0x888a3f:0x538240,angle,reeds)
     if(reeds)p.rod([b,h*.64,d],[b+.124,h+.16,d+.07],.062,tint,5,.012,false)
     else{
      bed.card('bloom',b,h,d,.358,.344,angle,.39,tint)
      bed.card('bloom',b,h-.035,d,.32,.318,angle+1.42,1.09,tint)
     }
    }
   }
  }
  const picnic=(u:number,v:number,c:number)=>{
   const b=x+u,d=z+v
   p.floor(b,.006,d,2.64,1.88,c)
   for(const s of [-1,1]){
    p.floor(b+s*1.11,.009,d,.116,1.86,cream)
    p.floor(b,.012,d+s*.73,2.62,.079,cream)
   }
   p.box(b-.83,.15,d-.43,.53,.32,.37,wood)
   p.box(b-.83,.329,d-.43,.56,.06,.4,0xf9cf8f)
   p.post(b+.39,d,.01,.04,.26,cream,12)
   for(let i=0;i<4;i++)p.ellipsoid(b+.32+.118*(i%2),.106,d+.12*Math.floor(i/2),.079,.08,.079,i===3?gold:red,6,3)
  }
  const sail=(u:number,v:number,c:number)=>{
   const peak=point(u-.32,4.16,v-.13)
   a.sun?.roofs.polygon([0,1,2].map(i=>at(u+Math.cos(i*TAU/3)*3.36,v+Math.sin(i*TAU/3)*3.36)))
   for(let i=0;i<3;i++){
    const vertex=(n:number):V=>point(u+Math.cos(n*TAU/3)*3.36,n%3===1?3.56:2.58,v+Math.sin(n*TAU/3)*3.36)
    const a1=vertex(i),a2=vertex(i+1)
    const mid:V=[(a1[0]+a2[0]+peak[0]*.29)/2.29,(a1[1]+a2[1])*.5-.23,(a1[2]+a2[2]+peak[2]*.29)/2.29]
    p.tri(a1,mid,peak,c);p.tri(mid,a2,peak,i===2?cream:c)
    p.rod(a1,peak,.032,cream,5)
    p.post(a1[0],a1[2],-.04,a1[1]+.18,.087,ink)
    a.walk.solid.dot(a1[0],a1[2],.1)
   }
   a.shadow(x+u,z+v,3.15,2.5)
   a.shelters.push({x:x+u,z:z+v,rx:3.25,rz:3,top:4.18})
  }
  const disc=(size:number,color:number)=>base.disk(x,-.025,z,size,size,color,52)
  const seats=(count:number,outer:number,angle:number)=>{
   for(let tier=0;tier<count;tier++){
    const q=(i:number):Pair=>at((outer+tier*1.13)*Math.sin(angle*(i/18-.5)),(outer+tier*1.13)*Math.cos(angle*(i/18-.5)))
    for(let i=0;i<18;i++){
     if(i===8||i===9)continue
     const [b,d]=q(i),[c,e]=q(i+1)
     p.beam([b,.16,d],[c,.16,e],.62,.36,0x9f9e86)
     p.beam([b,.39,d],[c,.39,e],.72,.104,wood)
    }
    // 양쪽 객석을 짧은 선분으로 나누고 가운데 통로를 비운다.
    for(const i of [0,4,10,14])a.walk.solid.segment(q(i),q(i+4),.39)
   }
  }
  const arch=(u:number,v:number,h:number,rad:number,color:number,angle:number)=>{
   const pos=(i:number):V=>{
    const t=TAU*i/40
    return point(u+rad*Math.cos(t)*Math.cos(angle),h+rad*Math.sin(t),v+rad*Math.cos(t)*Math.sin(angle))
   }
   for(let i=0;i<40;i++)p.rod(pos(i),pos(i+1),.194,color,7,.194,false)
  }
  if(kind==='wind'||kind==='bloom'||kind==='reed'||kind==='hill'){
   const reed=kind==='reed'||kind==='hill'
   const banks=reed?[[0xf8ddae,0xe0b87d,0xffebca],[0xf2df99,0xdfcb7d]]:[[red,0xff9673,0xe8536e],[gold,0xffdf56,0xfff8d3],[0xc38ad7,0x8d76cd,0xf2c7ee]]
   for(const [i,k] of [-.48,-.23,.24,.52].entries())wild(k,banks[i%banks.length],reed)
   base.stripe(at(-.93*r,0),at(.93*r,0),-.02,2.51,0xf1d6a3)
   if(kind==='wind')for(const [i,u] of [-10,-6.1,-2,3.4,6.35,10.14].entries()){
    const v=-1.97-Math.cos(i*1.2)*.35,h=[2.52,3.84,5.8,3.01,2.54,2.01][i],b=h*.394
    const rotor=new Paint()
    for(let j=0;j<5;j++){
     const q=(t:number,d:number,w:number):V=>[Math.cos((j+t)*TAU/5)*b*d,Math.sin((j+t)*TAU/5)*b*d,w]
     rotor.tri(q(0,0,0),q(0,1,.15),q(.66,.76,-.07),[red,gold,jade,0x60a7cd,0xef829a][j])
     rotor.tri(q(0,0,.03),q(.66,.76,-.07),q(.49,.46,.22),cream)
    }
    rotor.ellipsoid(0,0,.13,.13,.13,.13,gold,8,4)
    const blade=new THREE.Mesh(rotor.build(),a.material('solid'))
    blade.position.set(x+u,h+riseAt(x+u,z+v),z+v+.36);blade.rotation.y=.08*i-.13
    a.add(blade);a.animators.push(t=>{if(blade.parent)blade.rotation.z=i+t*(.55+.04*i)+.12*Math.sin(t)})
    p.post(x+u,z+v,-.07,h+.1,.12,ink,9,.075)
    p.post(x+u,z+v,-.04,.34,.37,cream,9,.24)
    stop(u,v,.33)
   }
   if(kind==='hill'||kind==='reed'){plank(0,0,8,3);arch(0,-.9,2.53,2.69,kind==='hill'?red:gold,.03);for(const side of [-1,1])stop(side*1.1,-.9,.31)}
  }else if(circle){
   green.disk(x,-.037,z,r*.81,r*.77,kind==='picnic'?0xbadc7b:0x91bb72,48)
   path(r*.77,1.49,0xe7c389)
   if(kind==='book'){
    // 펼친 책의 양쪽 면과 책등이 공중에서도 읽히게 한다.
    plank(0,0,9.25,5)
    for(const s of [-1,1]){
     for(let i=0;i<4;i++){
      const y=1.04+i*.14
      p.beam(point(0,y,-.52),point(s*3.38,y+1.1,-.52),2.54,.13,i===0?ink:cream)
     }
     for(let i=0;i<5;i++)p.beam(point(s*.46,1.71,.23-i*.34),point(s*(i===4?2:2.87),i===4?2.21:2.49,.23-i*.34),.064,.061,i===0?jade:wood)
    }
    p.box(x,.57,z-.52,5.7,1.18,1.88,jade)
    a.sign('시를 읽는 숲',x,.69,z+.44,3.07,.442)
    line(-2.76,-.55,2.76,-.55,.99)
   }else{
    for(const [u,v,c] of [[-r*.4,-3.5,kind==='pine'?jade:gold],[r*.33,-r*.27,kind==='pine'?0x457678:red]]){
     sail(u,v,c);picnic(u,v,c)
    }
    picnic(-2,4,jade);picnic(4,6,red)
   }
   seats(1,r*.57,1.06)
  }else if(kind==='stage'){
   disc(9.75,0xe8c392)
   plank(0,-3.64,11,5)
   for(let i=-7;i<=7;i++){
    const h=2.63+2.8*Math.cos(i*.22)
    p.box(x+i*.68,h*.5,z-5.51+.038*i*i,.614,h,.268,[wood,0xe5ae6f,0xd68b4d][(i+9)%3])
   }
   for(let i=-7;i<7;i+=2)line(i*.68,-5.51+.038*i*i,(i+2)*.68,-5.51+.038*(i+2)**2,.21)
   p.box(x,2.23,z-4.98,5.98,1.33,.161,ink)
   a.sign('숲 속 음 악 당',x,2.32,z-4.879,4.22,.68)
   seats(4,3.37,2.57)
  }else if(kind==='marsh'||kind==='stream'){
   const sign=kind==='marsh'?'철새 관찰소':'소리천 생태길'
   plank(0,0,6.6,6.6)
   // 서로 다른 높이의 관찰창을 내어 물새를 바라본다.
   for(let i=0;i<12;i++)if(i!==5&&i!==6&&i!==9)p.box(x-2.64,.095+.197*i,z,.132,.181,6.61,i%3===0?wood:0x935e3f)
   line(-2.64,-3.26,-2.64,3.26,.14)
   for(const v of [-3.15,0,3.15])p.post(x-2.64,z+v,-.02,2.7,.113,ink)
   p.box(x-2.53,1.59,z+.69,.13,.59,2.25,jade)
   a.sign(sign,x-2.44,1.59,z+.69,1.94,.31,Math.PI/2)
   for(let i=0;i<54;i++){
    const u=x-3.34-rng()*1.62,v=z+(rng()-.5)*7.3
    a.shadow(u,v,.41,.34)
    for(let j=0;j<4;j++){
     const a=rng()*TAU,h=.31+rng()*.86,w=.39+.32*rng()
     g.bed(u,v).card('reed',u,h*.44,v,w,h*1.12,a,1.25,j%2?0x91b661:0x92a14b)
    }
    p.rod([u,0,v],[u+.13,1.2,v],.014,0x889944,4);p.post(u+.13,v,1.16,.33,.047,0x965b3c,6)
   }
   for(const v of [-1.64,1.56]){
    p.post(x-1.37,z+v,0,1.125,.081,ink)
    for(const side of [-1,1])p.rod(point(-1.73,1.22,v+side*.116),point(-1.11,1.19,v+side*.116),.112,jade,9,.072)
    stop(-1.37,v,.17)
   }
  }else if(kind==='farm'){
   for(const s of [-1,1])for(let j=-3;j<=3;j++){
    const u=x+s*5.15,v=z+j*3.18
    p.box(u,.105,v,7.25,.295,2.43,wood)
    p.box(u,.249,v,7.1,.057,2.29,0x804f36)
    for(let i=0;i<10;i++)for(const side of [-1,1]){
     const b=u-3.06+.68*i,d=v+side*.49
     g.bed(b,d).leaves(b,.436,d,.329,.219,.324,[0x54914d,0x709735,0x93b943][(j+4+s)%3],i*2.4+j)
     if((j+s)%3===0)p.ellipsoid(b+.112,.63,d,.109,.097,.109,red,5,3)
    }
    a.walk.solid.segment([u-2.62,v],[u+2.62,v],1.13)
   }
   base.floor(x,-.034,z,20.6,23.4,0xe1bf8f)
  }else if(kind==='ball'){
   const b=a.brush(x,z,'rubber',48)
   b.floor(x,-.021,z,20,13,0xc0694c)
   b.floor(x,-.018,z,18.4,11.6,0x409489)
   for(let i=0;i<48;i++){const q=(j:number)=>at(2.61*Math.cos(j*TAU/48),2.61*Math.sin(j*TAU/48));p.stripe(q(i),q(i+1),-.008,.13,cream,.018)}
   p.floor(x,-.009,z,.117,11.6,cream)
   for(const s of [-1,1]){
    b.floor(x+s*7.05,-.014,z,4.3,4.4,0xdf8351)
    p.floor(x+s*9.2,-.01,z,.106,11.73,cream);p.floor(x,-.01,z+s*5.8,18.43,.111,cream)
    p.post(x+s*9.83,z,0,3.39,.115,ink);stop(s*9.83,0,.16)
    p.box(x+s*9.17,3.42,z,1.35,.151,.126,ink)
    p.box(x+s*8.56,3.39,z,.123,1.19,1.91,cream)
    const rim=ring(x+s*8.18,z,.29,.29,12)
    for(const [i,[b,d]] of rim.entries()){
     const [u,v]=rim[(i+1)%12]
     p.rod([b,3.012,d],[u,3.012,v],.037,red,5)
     p.rod([b,3,d],[b+.14*(u-b),2.61,d+.14*(v-d)],.014,cream,4)
    }
   }
  }else if(kind==='wood'){
   base.disk(x,-.027,z,10.9,8.16,0xebbb79,44)
   for(let i=0;i<17;i++){
    const u=-8+i,v=Math.sin(i*.54)*3.55,h=.28+.18*(1+Math.cos(i*.91))
    p.post(x+u,z+v,-.06,h,.378,wood,10);p.post(x+u,z+v,h-.06,.04,.317,cream,10)
    stop(u,v,.37)
   }
   for(const s of [-1,1]){
    p.beam(point(s*3.7,.2,-2.3),point(s*5.8,.6,-5.2),.42,.4,wood)
    line(s*3.7,-2.3,s*5.8,-5.2,.2)
   }
  }else if(kind==='moon'){
   // 돌담은 달문 가운데 통로와 양 끝을 열고, 짧은 기와지붕과 줄눈을 따로 얹는다.
   base.floor(x,-.029,z,13.8,8.7,0xd3c8ae)
   arch(0,-1,1.88,2.24,0x7a5944,0)
   for(const side of [-1,1]){
    const u=x+side*4.46
    p.box(u,1.42,z-1,4.38,2.89,.54,0xffe5b0)
    p.box(u,.34,z-1,4.38,.75,.64,0x999587)
    p.box(u,2.86,z-1,4.63,.19,.73,0x924d36)
    for(let j=-12;j<=12;j++)for(const t of [-1,1])p.rod([u+j*.19,3.33,z-1],[u+j*.19,2.94,z-1+t*.59],.111,j%3?ink:0x3f6063,7)
    p.post(x+side*2.26,z-1,0,2.99,.215,0xa15b3e,8)
    line(side*2.22,-1,side*6.52,-1,.34)
    for(let i=0;i<7;i++){
     const b=u+1.37*Math.sin(5*i),d=z+.55+rng(),h=.31+rng()*.77
     a.shadow(b,d,1.08,.95)
     if(i%3)g.bed(b,d).leaves(b,h*.61,d,.719,h*.85,.69,0x486f44,i*1.23)
     else boulder(g.bed(b,d),b,.18,d,.71,h,.69,0x978a7c,i+side*1.7,26)
    }
   }
   for(let i=-8;i<8;i++)base.disk(x+.22*Math.sin(i*3),-.011,z+i*1.21,1.07,.55,i%3?0xfaf0d6:0xeee1bf,8)
  }else{
   const water=kind==='water',night=kind==='star',size=r*.77
   disc(size,night?0x385c75:water?0x64bec3:0xe9bb7d)
   for(let j=0;j<3;j++)path(size*(.66+j*.128),j===2?.24:.1,j%2?gold:cream)
   if(night){
    const stars=[[-7,-2],[-4,-3],[-1,-1],[2,-1],[3,3],[7,2],[6,-2],[2,-1]]
    for(const [i,[b,d]] of stars.entries()){
     if(i)p.stripe(at(...stars[i-1] as Pair),at(b,d),-.011,.16,cream)
     p.disk(x+b,-.008,z+d,.53,.53,gold,10)
     p.disk(x+b,-.005,z+d,.29,.29,cream,10)
    }
    seats(2,size*.62,1.62)
   }else if(water){
    for(let i=0;i<13;i++){
     const t=i*TAU/12,u=x+(i?4.86:0)*Math.sin(t),v=z+(i?4.86:0)*Math.cos(t)
     p.disk(u,-.008,v,.77,.77,0xdff9e8,14)
     p.disk(u,-.004,v,.36,.36,0x328693,12)
     const spray=new Paint()
     for(let n=0;n<6;n++){
      const b=Math.cos(n*TAU/6),d=Math.sin(n*TAU/6)
      spray.rod([0,0,0],[.11*b,1,.11*d],.049,0x98ecfa,5,.023)
      spray.ellipsoid(b*.19,1.14+rng()*.19,d*.19,.061,.10,.062,cream,5,3)
     }
     const jet=new THREE.Mesh(spray.build(),a.material('solid'))
     jet.position.set(u,riseAt(u,v),v);a.add(jet)
     a.animators.push(time=>{if(jet.parent)jet.scale.y=(i?1.45:3.22)*(.61+.39*Math.cos(time*2+t*2))})
    }
   }else{
    arch(0,0,3.48,3.54,kind==='arc'?jade:red,.31)
    arch(0,0,3.08,3.22,gold,-.64)
    p.post(x,z,-.04,.35,1.87,ink,32,1.68)
    stop(0,0,1.81)
    seats(1,size*.7,1.77)
   }
  }
  // 비워 둔 잔디의 가장자리에만 굽은 관목띠를 심고, 전망 방향과 출입구를 열어 둔다.
  const shade=kind==='pine'||kind==='book'||kind==='moon'
  const damp=kind==='stream'||kind==='marsh'
  const arcs=shade?5:field?2:3
  for(let i=0;i<arcs;i++){
   yield
   const start=TAU*(i+.18+rng()*.25)/arcs
   const tint=shade?0x648951:damp?0x779c62:i%2?0x80a355:0x96b955
   const spread=shade?6:3+Math.floor(rng()*6)
   for(let j=-spread;j<=spread;j++){
    const theta=start+j*.95/r,rad=r*(.932+(damp?.082:.04)*Math.cos(j*.46+i))
    const u=x+rad*Math.cos(theta),v=z+rad*Math.sin(theta)
    if(a.walk.preferred.contains(u,v,1.36)||!a.walk.walkable(u,v,1.13))continue
    const size=.58+Math.cos(j*1.45/spread)*.69
    green.disk(u,-.039+.00015*(j+6),v,1.19,size,tint,10,-theta)
    g.place(damp?'ferns':shade?'bush':'low',u,v,size*1.12,-.04,theta,.92)
    if(j%2===0){
     const b=u-.66*Math.cos(theta),c=v-.66*Math.sin(theta)
     g.place(i%2?'white':shade?'pink':damp?'lilac':'lemon',b,c,1.24,-.023,theta)
    }
    if(!field&&!damp&&j===0&&v<z+r*.32&&a.walk.walkable(u,v,1.7)){
     const k=2.35+rng()*.98
     if(g.place(i%3===1?'birch':kind==='moon'?'cherry':'oak',u,v,k,-.04,theta,1.16)){
      a.walk.solid.dot(u,v,.21)
     }
    }
   }
  }
  a.root.userData.gardens??={}
  a.root.userData.gardens[key]={name,x,z,link:target}
 }
 yield
 yield* lakeFairParts(g)
 yield
 yield* lakeSplashParts(g)
 yield
 yield* lakeGardenParts(g)
 const [name,x,z]=gardenPlots.envTourReeds
 a.root.userData.gardens.envTourReeds={name,x,z,link:a.root.userData.lakeGardens.silver.walks[0][0]}
}
