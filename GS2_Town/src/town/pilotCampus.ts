import type {TownArt} from './art'
import type {Garden} from './foliage'
import {corners,offset,point,type V} from './paint'
import {farmBeds} from './pilotSchoolPlan'
import {courtyard,southPlaza,schoolField,dressTrees} from './schoolGrounds'
import {campusParking} from './pilotParking'
import {playFort} from './pilotPlayground'
import {starsRoom} from './map.ts'
import {retainPlants,synchronous} from './plantingSteps'

const iron=0x315563,cream=0xfff5d8,milk=0xf9eedc,brass=0xf6ba53,wood=0xb26f42,teal=0x257c76
const tau=Math.PI*2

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

function courtyardTrees(g:Garden){
 for(const x of [-48.65,-30.04,-18.05]){
  for(const z of [1.01,16.66]){
   if(g.allowed(x,z,1.056))g.tree(x,z,x===-30.04?'cherry':'birch',3.822,true,true)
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
 playFort(a)
 yield
 fenceGarden(g)
 yield
 courtyardTrees(g)
 dressTrees(g)
 courtyard(g)
 yield
 southPlaza(g)
 yield
 schoolField(g)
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
