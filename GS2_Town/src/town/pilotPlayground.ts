import type {TownArt} from './art'
import type {Pair} from './map'
import {shade,sun,type V} from './paint'
import {sandbox} from './pilotSchoolPlan'
import {detailPilot} from './map.ts'

const blue=0x316eac,navy=0x2d4768,gold=0xffba2d,light=0xffecae,red=0xe54339,teal=0x15948b
const tau=Math.PI*2

// 사진에 보이는 모래 가장자리의 철제 배수 덮개. 얇은 바닥 무늬로 만들어 출입 발판과 판정을 유지한다.
function sandGrates(a:TownArt){
 const {x,z}=sandbox,p=a.brush(x,z,'bare')
 for(const side of [-1,1]){
  const u=x+side*3.239
  p.floor(u,-.009,z,.298,11.877,0x657171)
  for(let j=-2;j<=2;j++)p.floor(u+j*.058,-.005,z,.015,11.87,0xc3cdbe)
  for(let j=-54;j<=54;j++)p.floor(u,-.003,z+j*.109,.298,j%9?.015:.04,0xb1bcb4)
  p.floor(u+side*.181,-.006,z,.069,11.89,0xe7d8bd)
 }
}

/** 사진지도에 보이는 두 탑, 노란 연결 다리, 암벽판, 튜브와 굽은 활강면. */
export function playFort(a:TownArt){
 const x=sandbox.x-.94,z=sandbox.z-3.35,p=a.brush(x,z,'building'),solid=a.walk.solid
 if(detailPilot)sandGrates(a)
 a.shelters.push({x:sandbox.x,z:sandbox.z,rx:3.52,rz:5.01,top:4.11})
 const deck=1.47,span=3.84
 for(const side of [0,1]){
  const v=z+span*side,c=side?gold:teal
  p.box(x,deck-.09,v,1.708,.187,1.705,navy)
  for(let i=-4;i<=4;i++)p.box(x+i*.18,deck+.012,v,.171,.054,1.63,0xffad4a)
  for(const d of [-1,1])for(const s of [-1,1]){
   const u=x+d*.771,w=v+s*.771
   p.post(u,w,-.02,3.105,.081,blue)
   for(const h of [0,1.255,2.924])p.post(u,w,h,.132,.113,light)
   p.post(u,w,3.05,.099,.1,navy,8,.071)
   if(detailPilot){
    p.post(u,w,.118,.046,.109,navy,9)
    p.post(u,w,2.381,.109,.112,gold,10)
    p.rod([u,2.441,w+s*.108],[u,2.441,w+s*.126],.031,navy,6)
   }
  }
  solid.box(x,v,1.688,1.689)
  a.shadow(x,v,1.72,1.54)
  // 보 가장자리의 두께와 지붕 겹판, 꼭대기 색구슬
  const corner=(i:number,r:number,h:number):V=>[x+(i===0||i===3?-r:r),h,v+(i<2?-r:r)]
  for(let i=0;i<4;i++){
   const j=(i+1)%4
   p.beam(corner(i,.994,3.111),corner(j,.994,3.111),.139,.14,shade(c,.24))
   const lip=corner(i,1.088,3.198),cap=corner(j,1.088,3.198)
   p.tri(lip,cap,[x,3.942,v],i%2?sun(c,.09):c)
   p.beam(lip,[x,3.947,v],.062,.06,sun(c,.39))
   p.beam(lip,cap,.072,.076,sun(c,.37))
   for(const t of [.276,.55]){
    const r=1.088*(1-t),h=3.219+.741*t
    p.beam(corner(i,r,h),corner(j,r,h),.035,.026,sun(c,.19))
   }
   if(detailPilot)for(let k=1;k<=5;k++){
    const p0=corner(i,1.023,3.253),p1=corner(j,1.023,3.253),t=k/6
    const u=p0[0]+t*(p1[0]-p0[0]),w=p0[2]+t*(p1[2]-p0[2])
    p.beam([u,3.253,w],[x+(u-x)*.21,3.806,v+(w-v)*.21],.019,.021,sun(c,.2))
   }
  }
  p.ellipsoid(x,3.975,v,.114,.137,.114,red,8,4)
  if(detailPilot){
   // 성형 플라스틱 세로 슬롯과 체결판. 암벽·미끄럼틀 쪽 진입 폭은 남긴다.
   const color=side?0x348bce:0xb85394
   for(const s of [-1,1]){
    const w=x+s*.773
    if(!side&&s===-1)continue
    for(const d of [-1,1]){
     p.box(w,1.971,v+d*.546,.103,.894,.206,color)
     p.box(w,2.422,v+d*.546,.118,.067,.211,sun(color,.24))
     for(const y of [1.759,2.201]){
      p.rod([w-.074,y,v+d*.55],[w+.074,y,v+d*.55],.029,light,6)
     }
    }
    p.beam([w,2.405,v-.492],[w,2.535,v],.082,.094,sun(color,.29))
    p.beam([w,2.535,v],[w,2.405,v+.492],.082,.094,sun(color,.29))
   }
  }
  if(!side){
   p.box(x,1.929,v-.75,1.392,.863,.113,gold)
   for(let j=-2;j<=2;j++)p.box(x+.223*j,2.028,v-.756,.078,.492,.126,0xffdf76)
  }
  if(!side){
   const u=x-.765
   p.box(u,1.878,v,.082,.801,1.417,c)
   p.rod([u-.081,2.108,v],[u+.081,2.108,v],.411,light,14)
   p.rod([u-.089,2.108,v],[u+.089,2.108,v],.314,navy,14)
   p.rod([u-.096,2.108,v],[u+.096,2.108,v],.265,0x84ceda,14)
  }
 }
 // 곡선 발판의 높이에 맞춰 난간과 발판을 함께 그린다.
 const plank=(i:number,d=0):V=>[x+d,deck+(detailPilot?.203:-.101)*Math.sin(Math.PI*i/11),z+.82+i*.2]
 for(let i=0;i<11;i++){
  const [u,h,v]=plank(i+.5)
  p.box(u,h,v,1.244,.121,.185,i%2?gold:0xffd54b)
 }
 for(const s of [-1,1]){
  for(let i=0;i<=10;i++){
   const at=(j:number,h:number):V=>{const [u,y,v]=plank(j,s*.595);return [u,y+h,v]}
   p.beam(at(i,.885),at(i+1,.885),.091,.085,gold)
   p.beam(at(i,-.046),at(i+1,-.046),.131,.176,0xdd7a24)
   p.beam(at(i,.012),at(i,.874),.059,.054,detailPilot?gold:blue)
   if(detailPilot){
    p.beam(at(i,.149),at(i+1,.149),.088,.131,gold)
    p.beam(at(i,.818),at(i+1,.818),.087,.084,0xe39924)
    if(i%2===0){
     const [u,y,w]=at(i,.173)
     p.rod([u-.06,y,w],[u+.06,y,w],.028,navy,6)
    }
   }
  }
 }
 solid.box(x,z+span/2,1.23,2.29);a.shadow(x,z+span/2,1.24,2.01)
 // 암벽의 경사진 판재와 서로 다른 모양의 손잡이
 const wall=(f:number,d:number):V=>[x-1.86+f*1.06,.093+f*1.378,z+span+d]
 p.quad(wall(0,-.6),wall(1,-.6),wall(1,.6),wall(0,.6),detailPilot?0x625343:0x439d91)
 if(detailPilot)for(let j=-2;j<=2;j++)p.beam(wall(0,j*.205),wall(1,j*.205),.013,.023,0x463c37)
 for(const s of [-1,1])p.beam(wall(0,s*.607),wall(1,s*.607),.108,.155,blue)
 for(let i=0;i<5;i++)for(const s of [-1,1]){
  const [u,y,v]=wall(.121+i*.187,s*(.208+.091*Math.sin(i+s)))
  p.ellipsoid(u,y+.042,v,.104,.095,.137,[light,gold,red,navy][(i+s+1)%4],6,3)
 }
 solid.box(x-1.33,z+span,1.128,1.287)
 for(let k=0;k<6;k++){
  p.box(x+.82+.22*k,1.395-.237*k,z+span,.237,.119,1.022,detailPilot?0x414e5c:k%2?gold:0xffd873)
  if(detailPilot)p.box(x+.925+.22*k,1.446-.237*k,z+span,.034,.037,1.03,gold)
  for(const s of [-1,1])p.post(x+.82+.22*k,z+span+s*.478,1.395-.237*k,.655,.031,blue,6)
 }
 for(const s of [-1,1]){
  const w=z+span+s*.482
  p.beam([x+.81,2.046,w],[x+1.946,.863,w],.075,.077,blue)
  p.beam([x+.81,1.349,w],[x+2.113,0,w],.116,.11,navy)
 }
 solid.box(x+1.48,z+span,1.356,1.065)
 // 꺾이는 구간에서도 단면이 이어지도록 진행 방향의 수평 법선으로 폭을 잡는다.
 const slide=(tube:boolean)=>{
  const n=tube?13:21,m=tube?14:10
  const station=(t:number)=>{
   const angle=tube?1.56-t*1.37:t*2.132
   const u=tube?x+.746+2.97*(Math.cos(angle)-Math.cos(1.56)):x+1.926*(1-Math.cos(angle))
   const v=tube?z+2.97*(Math.sin(1.56)-Math.sin(angle)):z+span+.806+1.926*Math.sin(angle)
   const h=deck-(tube?1.215:1.251)*(.5-.5*Math.cos(t*Math.PI))
   const section=(i:number,r=1):V=>{
    const q=tube?tau*i/m:(i/m-.5)*2.89
    const d=Math.sin(q)*(tube?.491:.472)*r
    return [u+Math.cos(angle)*d,h+(1-Math.cos(q)*r)*(tube?.491:.302),v-Math.sin(angle)*d]
   }
   return {section,base:[u,v] as Pair}
  }
  for(let j=0;j<n;j++){
   const b=station(j/n),e=station((j+1)/n)
   for(let i=0;i<m;i++){
    const rim=!tube&&(i===0||i===m-1)
    const c=tube?(j<4?gold:j<9?0xf38432:teal):rim?0xff7952:red
    p.quad(b.section(i),e.section(i),e.section(i+1),b.section(i+1),c)
    // 안쪽은 어둡게, 끝단은 밝은 플라스틱 링으로 분리한다.
    if(tube){
     p.quad(b.section(i,.94),b.section(i+1,.94),e.section(i+1,.94),e.section(i,.94),shade(c,.52))
     if(j===n-1)p.quad(e.section(i),e.section(i+1),e.section(i+1,.94),e.section(i,.94),light)
    }
    if(tube&&(j%4===0||j===n-1)){
     const v=j===n-1?e:b
     p.beam(v.section(i,1.02),v.section(i+1,1.02),.055,.061,light)
     if(detailPilot&&i%2===0)p.rod(v.section(i,1.062),v.section(i,1.108),.032,navy,7)
    }
   }
   if(!tube)for(const k of [0,m])p.beam(b.section(k),e.section(k),.074,.072,0xff8a56)
   if(detailPilot&&!tube){
    // 3차원 활강면의 가장자리를 감싼 곡선 난간. 끝으로 갈수록 입술이 낮아진다.
    const top=(v:typeof b,i:number,t:number):V=>{
     const [u,y,z]=v.section(i)
     return [u,y+.267*(1-t),z]
    }
    for(const k of [0,m]){
     const q=top(b,k,j/n),r=top(e,k,(j+1)/n)
     p.quad(b.section(k),q,r,e.section(k),0xdf4336)
     p.beam(q,r,.078,.078,0xff6952)
    }
    if(j===0||j===n-1)for(let i=0;i<m;i++){
     const v=j===0?b:e
     p.beam(v.section(i),v.section(i+1),.084,.076,0xff835e)
    }
   }
   solid.segment(b.base,e.base,.46)
   if(j%4===0)a.shadow(...b.base,.881,.938)
  }
  for(const t of [.28,.724]){
   const b=station(t),[u,v]=b.base
   p.post(u,v,0,b.section(tube?0:5)[1]-.05,.061,blue)
  }
 }
 slide(true);slide(false)
}
