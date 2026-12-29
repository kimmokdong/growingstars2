import type {TownArt} from './art'
import type {Garden} from './foliage'
import type {Pair} from './map'
import {corners,offset,point,shade,sun,type V} from './paint'
import {farmBeds} from './pilotSchoolPlan'
import {bench} from './street'
import {campusParking} from './pilotParking'
import {playFort} from './pilotPlayground'
import {detailPilot,starsRoom} from './map.ts'
import {upperStep} from './pilotSchoolWalls'
import {retainPlants,synchronous} from './plantingSteps'

const iron=0x315563,cream=0xfff5d8,milk=0xf9eedc,brass=0xf6ba53,wood=0xb26f42,teal=0x257c76
const tau=Math.PI*2

/** 운동장 쪽 끝을 둥글게 말아 올린 천막. 길과 벤치를 막지 않도록 기둥만 막는다. */
function canopy(a:TownArt,x:number,z:number,n:number,west=false){
 const yaw=west?-Math.PI/2:0,p=a.brush(x,z,'building'),pitch=1.423,r=1.4
 const center=(u:number,v:number)=>offset(x,z,u,v,yaw)
 const arc=(u:number,j:number,lift=0):V=>{
  const t=j/8-1/2
  return point(center(u,r*2*t),2.274+.614*Math.cos(t*Math.PI)+lift)
 }
 const len=n*pitch
 a.sun?.awning(x,z,len,r*2,yaw)
 a.shelters.push({x,z,rx:west?r:len/2,rz:west?len/2:r,top:2.97})
 for(let k=0;k<=n;k++){
  const u=(k-n/2)*pitch
  if(k<n){
   for(let j=0;j<8;j++){
    const c=k%2?0xfffbe9:0x669bca
    p.quad(arc(u,j),arc(u+pitch,j),arc(u+pitch,j+1),arc(u,j+1),c)
   }
   for(const j of [0,8]){
    const v=arc(u,j),b=arc(u+pitch,j)
    p.beam(v,b,.072,.136,k%2?milk:0x4982b0)
    p.beam(arc(u,j,-.082),arc(u+pitch,j,-.082),.049,.036,cream)
   }
  }
  if(k%2===0||k===n){
   for(let j=0;j<8;j++)p.beam(arc(u,j,.014),arc(u,j+1,.014),.051,.049,0xd1e1dd)
   const [a0,b0]=center(u,-1.102)
   p.post(a0,b0,0,2.477,.072,iron)
   p.post(a0,b0,0,.329,.125,0xbcc5b9)
   p.post(a0,b0,.32,.107,.09,brass)
   p.beam([a0,1.733,b0],arc(u,5,-.046),.073,.076,iron)
   a.walk.solid.dot(a0,b0,.128)
  }
 }
 const floor=a.brush(x,z,'tile')
 floor.floor(x,-.013,z,len+.38,2*r+.27,0xe1c1a4,yaw)
 p.floor(...point(center(0,1.353),-.004),len+.28,.121,cream,yaw)
 // 난간과 앉는 자리는 양끝에 두고 가운데는 양방향으로 통과할 수 있게 한다.
 if(!west)for(const side of [-1,1]){
  const u=side*pitch*3,at=(i:number,h:number)=>point(center(u+i,-1.095),h)
  for(const h of [.246,.874])p.beam(at(-pitch,h),at(pitch,h),.058,.065,iron)
  for(let j=-4;j<=4;j++)p.beam(at(j*.295,.246),at(j*.295,.874),.033,.033,0x689292)
  a.walk.solid.segment(center(u-pitch,-1.095),center(u+pitch,-1.095),.059)
  bench(a,x+u,z+.665,0,wood)
 }
 a.shadow(x,z,.728*len,2.091,yaw)
}

// 사진지도의 1.2 × 0.6 × 0.66m 화분. 판재와 작물, 접지 그림자, 충돌이 같은 축을 쓴다.
function boxGarden(g:Garden,x:number,z:number,kind:number,yaw:number){
 const a=g.art,p=a.brush(x,z)
 const at=(u:number,v:number,h:number)=>point(offset(x,z,u,v,yaw),h)
 for(let k=0;k<4;k++)p.box(x,.104+k*.145,z,1.174,.14,.549,k%2?0xad7046:0xc8824e,yaw,0x915435)
 for(const s of [-1,1]){
  p.box(...at(0,s*.268,.624),1.211,.076,.075,0xf2b775,yaw)
  p.box(...at(s*.559,0,.623),.074,.074,.539,0xe5a466,yaw)
  for(const d of [-1,1]){
   p.box(...at(s*.461,d*.276,.321),.087,.607,.064,0x855139,yaw)
   if(d>0)for(const h of [.148,.49])p.panel(...at(s*.461,.312,h),.027,.027,yaw,cream)
  }
 }
 p.floor(x,.603,z,1.056,.459,0x664130,yaw)
 a.shadow(x,z,.91,.521,yaw);a.walk.solid.polygon(corners(x,z,1.211,.615,yaw))
 if(starsRoom)return
 for(let i=-1;i<=1;i++){
  const [u,v]=offset(x,z,i*.339,.049*Math.cos(x+i),yaw)
  if(kind===0){
   p.post(u,v,.598,.78,.018,0xd49c5a,5)
   for(let j=0;j<4;j++){
    const d=j%2?1:-1,y=.782+.151*j
    g.bed(u,v).card('twig',u+d*.083,y,v,.21,.285,yaw+d*1.57,.46,0x458353,j)
    p.ellipsoid(u-d*.061,y-.01,v+.067,.068,.062,.061,j>2?0xebbd39:0xe35335,7,4)
   }
  }else if(kind===1){
   for(let k=0;k<5;k++){
    const w=tau*k/5
    g.bed(u,v).card('twig',u+.082*Math.cos(w),.705,v+.065*Math.sin(w),.23,.282,Math.PI/2-w,.59,k%2?0x6eac4b:0x88bc54,k)
   }
   g.bed(u,v).card('crown',u,.788,v,.225,.209,yaw,.23,0xb9d964)
  }else{
   g.bloom(u,v,1.141,(kind+i)%4,.605)
   g.place('ferns',u,v,.61,.612,.57*i)
  }
 }
}

function fenceGarden(g:Garden){
 const a=g.art,beds=farmBeds()
 const soil=a.brush(-48,45,'sand')
 for(const [first,last] of [[0,9],[10,23]]){
  const b=beds[first],e=beds[last]
  soil.stripe([b.x,b.z],[e.x,e.z],-.016,1.28,0xc49a6c,.71)
 }
 for(const b of beds)boxGarden(g,b.x,b.z,b.kind,b.yaw)
 if(starsRoom){
  for(const [i,b] of beds.entries()){
   const t=i<10?b.yaw:b.yaw+Math.PI
   const [u,v]=offset(b.x,b.z,0,.331,t)
   const [sx,sz]=offset(b.x,b.z,0,.356,t)
   a.brush(u,v).box(u,.366,v,.53,.29,.041,teal,t)
   a.sign(String(i+1),sx,.368,sz,i<9?.12:.24,.19,t,milk)
  }
  // 울타리에 붙인 선반으로 기존 운동장 통로와 충돌 영역은 그대로 둔다.
  const u=-36.45,v=49.13,q=a.brush(u,v)
  for(const s of [-1,1])q.box(u+s*.82,.84,v,.093,1.66,.12,wood)
  q.box(u,1.56,v,2.05,.51,.11,teal)
  a.sign('텃밭 재료대',u,1.56,v-.065,1.55,.31,Math.PI,milk)
  for(const h of [.32,.84]){
   q.box(u,h,v,1.91,.096,.52,0xe6aa62)
   for(let i=-1;i<=1;i++)q.box(u+i*.51,h+.19,v,.435,.29,.43,[0xeda758,0x67af85,0xd78558][i+1])
  }
 }else for(const b of beds.slice(10,13)){
  const p=a.brush(b.x,b.z),label=['토마토','상추','꽃밭'][b.kind]
  p.box(b.x,.774,b.z-.218,.058,.922,.054,wood)
  p.box(b.x,1.392,b.z-.218,.862,.421,.061,teal)
  a.sign(label,b.x,1.395,b.z-.181,label.length*.225,.299,0,milk)
 }
 const x=-55.55,z=46.08,p=a.brush(x,z)
 p.post(x,z,.012,.381,.192,0x409b9b,10,.159)
 p.rod([x,.155,z],[x+.455,.483,z],.064,0x409b9b,7,.036)
 p.rod([x+.452,.476,z],[x+.507,.52,z],.044,brass,7,.11)
 for(let j=0;j<8;j++){
  const at=(i:number):V=>[x+.168*Math.cos(i*Math.PI/8),.397+.219*Math.sin(i*Math.PI/8),z]
  p.beam(at(j),at(j+1),.036,.033,iron)
 }
 a.walk.solid.dot(x,z,.202)
}

function courtyard(g:Garden){
 const a=g.art,p=a.brush(-33,9),brick=a.brush(-33,9,'brick',46)
 brick.poly([[-52,-1.68],[-15.2,-.43],[-16.05,23.45],[-34.7,22.7],[-34.51,18.36],[-52,17.7]],-.017,0xe4b499)
 // 마당 서쪽에서 후면, 남쪽을 돌아 운동장까지 연결한다.
 const tile=a.brush(-39,15,'tile',52)
 for(const [b,d] of [[[-51,-33],[-53,43]],[[-54,42],[-3,44]],[[-3,44],[6.12,44]],[[4.6,44],[4.6,-2.6]]] as [Pair,Pair][]){
  tile.stripe(b,d,-.018,3.43,0xecd1ae,.32)
 }
 // 마당의 점선, 빗물받이와 낮은 교구함은 교실 쪽을 따라 둔다.
 for(const z of [2.9,14.88]){
  for(let j=0;j<19;j++)p.floor(-46.7+1.48*j,-.006,z,.931,.106,cream)
  for(const d of [-47.35,-19.62])for(let j=0;j<4;j++)p.floor(d,-.006,8.844+Math.sign(z-8.8)*(.725+1.447*j),.1,.953,cream)
 }
 for(const v of [4.29,12.03]){
  const u=-22.82,p=a.brush(u,v,'building')
  a.shelters.push({x:u,z:v,rx:1.86,rz:1.86,top:2.99})
  a.sun?.roofs.dot(u,v,1.81)
  p.post(u,v,0,.187,.441,0x917061)
  p.post(u,v,.155,2.49,.059,iron)
  p.post(u,v,.811,.105,.938,0xf4c780,16)
  const at=(i:number,y:number,r:number):V=>[u+r*Math.cos(i*tau/16),y,v+r*Math.sin(i*tau/16)]
  for(let j=0;j<16;j++){
   const color=j%2?0xdd533e:0xeb6751
   p.tri(at(j,2.232,1.853),at(j+1,2.232,1.853),[u,2.853,v],color)
   p.beam(at(j,2.232,1.853),at(j+1,2.232,1.853),.07,.111,milk)
  }
  p.post(u,v,2.841,.131,.074,brass)
  a.walk.solid.dot(u,v,.942);a.shadow(u,v,2.122,2.162)
  for(const s of [-1,1])bench(a,u,v+1.378*s,s<0?0:Math.PI)
 }
 for(const x of [-48.65,-30.04,-18.05]){
  for(const z of [1.01,16.66]){
   if(g.allowed(x,z,1.056))g.tree(x,z,x===-30.04?'cherry':'birch',3.822,true,true)
  }
 }
}

/** 운동장 시계와 밝은 강당 지붕은 기본 교사동 높이를 따른다. */
function schoolTrim(a:TownArt){
 const b=a.data.features.find(f=>f.id===642080883&&f.layer==='building')
 if(!b)return
 const h=b.height,p=a.brush(17,-7,'building',40)
 const yaw=-.0366
 const face=(x:number,y:number,d:number):V=>[x,y,-6.205+.0366*x+d]
 const cx=16.41,cy=h*.693
 for(let i=0;i<5;i++){
  const x=cx-1.877+.939*i
  p.box(...face(x,h*.591,.533),.85,h*.785,.221,[0xdb5e4e,0xe89b47,0xffd665,0x6cb792,0x458cb0][i],yaw)
 }
 p.rod(face(cx,cy,.64),face(cx,cy,.88),1.828,iron,40)
 p.rod(face(cx,cy,.88),face(cx,cy,.948),1.644,cream,40)
 for(let k=0;k<12;k++){
  const t=k*tau/12,pt=(r:number)=>face(cx+Math.sin(t)*r,cy+Math.cos(t)*r,.961)
  p.beam(pt(1.259),pt(1.479),.063,.068,iron)
 }
 for(const [dx,dy] of [[-.697,.446],[.883,.699]])p.beam(face(cx,cy,.993),face(cx+dx,cy+dy,.993),.129,.112,iron)
 p.rod(face(cx,cy,1.012),face(cx,cy,1.067),.151,0xe66343,12)
 p.box(...face(cx,cy-2.639,.734),4.852,1.165,.221,teal,yaw)
 a.sign('푸른꿈',...face(cx,cy-2.633,.868),3.19,.994,yaw,cream)
 const roof=a.brush(-24,-16,'building',48)
 // 밝은 체육관 금속 지붕. 짧은 리브와 채광창을 같은 경사로 얹는다.
 const pt=(u:number,v:number,dy=0)=>point(offset(-34,-16,u,v,yaw),h+.146+1.117*(1-Math.abs(u)/11.76)+dy)
 for(const d of [-1,1]){
  roof.quad(pt(0,-13.01),pt(d*11.76,-13.01),pt(d*11.76,13.01),pt(0,13.01),0xe6ece1)
  for(let j=-12;j<=12;j++)roof.beam(pt(0,j,.024),pt(d*11.76,j,.024),.064,.054,0xadbfbd)
  for(const v of [-13.01,13.01]){
   roof.tri(pt(0,v),pt(d*11.76,v),pt(0,v,-1.117),0xadc4bf)
   roof.beam(pt(d*11.76,v),pt(0,v),.182,.154,cream)
   roof.beam(pt(d*11.76,v,-.212),pt(0,v,-1.329),.281,.483,0xc7d4cf)
  }
  roof.beam(pt(d*11.76,-13.01,-.215),pt(d*11.76,13.01,-.215),.241,.458,0xb1c7c3)
 }
 roof.beam(pt(0,-12.82,.084),pt(0,12.82,.084),.624,.195,0x8eafbb)
 for(const [x,z,n] of [[-28,33.18,12],[26,-13.782,10]]){
  const r=a.brush(x,z,'building',40)
   const height=h+(detailPilot&&x>0?upperStep+.235:0)
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){
     const cell=(u:number,v:number,dh=0)=>point(offset(x,z,2.208*(i-(n-1)/2)+u,2.296*(j-1)+v,yaw),height+.233-.241*v+dh)
   const c=i%3?0x375d78:0x42687e
   r.quad(cell(-1.076,-1.083),cell(1.076,-1.083),cell(1.076,1.083),cell(-1.076,1.083),c,undefined,[sun(c,.14),c,shade(c,.22),c])
   for(const d of [-1,1]){
    r.beam(cell(-1.07,d*1.069),cell(1.07,d*1.069),.057,.05,0xbad2d9)
    r.beam(cell(d*1.06,-1.08),cell(d*1.06,1.08),.058,.051,0xbad2d9)
    r.beam(cell(d*.86,-.861),cell(d*.86,-.861,-.717),.061,.066,iron)
   }
   for(let k=-2;k<=2;k++)r.beam(cell(-1.05,k*.352,.014),cell(1.05,k*.352,.014),.022,.018,0x7498ab)
   r.beam(cell(0,-1.063,.011),cell(0,1.061,.011),.028,.025,0x9db6c6)
  }
 }
}

export const campus=synchronous(campusParts)
export function* campusParts(g:Garden){
 const a=g.art
 // 조경 난수 순서나 다른 지역은 유지하고, 새 포장 위로 비집고 올라온 지피식물만 걷어낸다.
 for(const key of ['grass','ferns'] as const){
  const seeds=g.plants.get(key)
  if(seeds)yield* retainPlants(seeds,({x,z})=>{
   const north=z-.0244*(x+49)
   return !(x>-51&&x<50&&north>-47.24&&north<(x<-16?-32.31:-28.01))&&
    !(x>-52&&x<-15.22&&z>-1.6&&z<17.72)&&
    !(x>-54.65&&x<-51.35&&z>34.32&&z<43.2)&&
    !(x>-54&&x<-37.71&&Math.abs(z-42-(x+54)*2/51)<1.71)
  })
 }
 yield
 campusParking(a)
 yield
 schoolTrim(a)
 yield
 playFort(a)
 yield
 fenceGarden(g)
 yield
 courtyard(g)
 yield
 canopy(a,17.31,.441,8)
 canopy(a,8.276,6.333,4,true)
 canopy(a,8.276,16.49,6,true)
 canopy(a,8.276,35.86,6,true)
 // 운동장 가장자리의 급수대. 낮은 단과 서로 다른 높이의 수도꼭지.
 const x=8.22,z=28.22,p=a.brush(x,z)
 p.box(x,.387,z,1.12,.792,3.092,0x568e91,0,iron)
 p.box(x,.799,z,1.21,.099,3.193,milk)
 p.box(x-.46,.988,z,.216,.511,3.154,teal)
 for(let j=-1;j<=1;j++){
  const v=z+j*.971
  p.post(x+.078,v,.849,.019,.359,0xb8cdd1,12)
  p.post(x+.078,v,.866,.021,.297,0x567487,12)
  p.post(x+.078,v,.885,.016,.062,iron,9)
  p.rod([x-.31,1.122,v],[x+.074,1.122,v],.039,0xccdadc)
  p.post(x+.073,v,1.021,.143,.038,cream)
  p.box(x-.221,1.198,v,.073,.074,.214,brass)
 }
 a.shadow(x,z,.946,2.113);a.walk.solid.box(x,z,1.23,3.191)
}
