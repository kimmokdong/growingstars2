import {Mesh} from 'three'
import {Paint,type V} from './paint'
import {random,TAU,type Pair} from './map'
import {riseAt} from './terrain'
import type {Garden} from './foliage'
import {synchronous} from './plantingSteps'

const cream=0xfff4d6,red=0xe75540,gold=0xffb633,ink=0x264759,sea=0x248e91,wood=0xa3603e
const fabric=[red,gold,sea,0x4d87d4,0xf986a7,0x9162b6]

function mill(g:Garden){
 const a=g.art,x=-404,z=-1174,p=new Paint(),y=riseAt(x,z)
 // 경사진 잔디에 묻히는 석축만 아래로 길게 두고 지붕과 회전축은 수평을 맞춘다.
 p.post(0,0,-1.06,1.62,4.28,0x85736b,24,4.16)
 p.post(0,0,.51,12.35,4.1,cream,24,2.52)
 for(const [h,r,t,c] of [[.63,4.17,.33,wood],[1,4.11,.132,gold],[4.62,4.63,.29,wood],[4.94,4.72,.13,cream],[9.54,3.03,.16,sea],[12.68,3.37,.34,ink]]){
  p.post(0,0,h,t,r,c,24)
 }
 for(let i=0;i<32;i++){
  const at=(j:number,r:number,h:number):V=>[r*Math.sin(j*TAU/32),h,r*Math.cos(j*TAU/32)]
  p.rod(at(i,4.5,4.98),at(i,4.5,5.98),.052,ink,6)
  for(const h of [5.38,5.97])p.rod(at(i,4.5,h),at(i+1,4.5,h),.049,wood,6)
  if(i%2===0)p.beam(at(i,3.56,3.43),at(i,4.51,4.63),.149,.156,wood)
  p.tri(at(i,3.54,13),at(i+1,3.54,13),[0,17.12,0],i%2?0xbd443e:red)
  if(i%4===0)p.rod(at(i,3.54,13),[0,17.12,0],.065,0x9b3941,6)
  if(i%4!==0)continue
  const yaw=i*TAU/32
  for(const h of [2.51,7.36,11.26]){
   if(!i&&h!==7.36)continue
   const r=4.1-.128*(h-.51)
   const box=(u:number,v:number,t:number,w:number,b:number,c:number)=>{
    const l=r+t
    p.box(l*Math.sin(yaw)+u*Math.cos(yaw),h+v,l*Math.cos(yaw)-u*Math.sin(yaw),w,b,.13,c,yaw)
   }
   box(0,0,.112,1.12,1.66,sea);box(0,0,.194,.845,1.32,ink)
   box(0,0,.268,.069,1.32,cream);box(0,.084,.268,.845,.077,cream)
   box(0,-.82,.23,1.33,.13,wood)
   for(const s of [-1,1])box(s*.727,0,.022,.31,1.51,red)
  }
 }
 p.box(0,1.568,3.968,2.106,3.22,.37,wood)
 for(let i=-4;i<=4;i++)p.box(i*.204,1.48,4.174,.19,2.944,.085,i%2?sea:0x2c787e)
 p.box(0,3.21,4.38,2.612,.187,.946,red)
 p.box(0,1.28,4.24,.057,2.49,.09,wood)
 for(const s of [-1,1])p.ellipsoid(s*.19,1.25,4.31,.087,.087,.075,gold)
 p.post(0,0,16.94,.66,.114,ink)
 p.ellipsoid(0,17.6,0,.324,.32,.324,gold)
 p.rod([0,12.92,1.25],[0,12.92,5.19],.401,ink,12)
 const mat=a.material('solid'),tower=new Mesh(p.build(),mat)
 tower.position.set(x,y,z);tower.name='언덕의 풍차';a.add(tower,34)
 const rotor=new Paint()
 for(let j=0;j<4;j++){
  const c=Math.cos(j*TAU/4),s=Math.sin(j*TAU/4)
  const at=(u:number,v:number,w=0):V=>[u*c-v*s,u*s+v*c,w]
  rotor.beam(at(0,0),at(10.87,0),.305,.354,wood)
  for(let i=0;i<9;i++){
   const u=2.31+i*.918
   const sail=(du:number,v:number)=>at(u+du,v,.028+.195*v)
   rotor.quad(sail(0,.04),sail(.93,.04),sail(.93,1.84),sail(0,1.84),i>6?red:i===6?gold:cream)
   rotor.beam(sail(0,0),sail(0,1.98),.074,.094,wood)
  }
  for(const v of [.91,1.89])rotor.beam(at(2.29,v,.028+.195*v),at(10.69,v,.028+.195*v),.092,.102,wood)
 }
 rotor.rod([0,0,-.41],[0,0,.51],.865,sea,16)
 rotor.rod([0,0,.49],[0,0,.69],.642,gold,16)
 rotor.ellipsoid(0,0,.698,.43,.43,.275,red)
 const sails=new Mesh(rotor.build(),mat)
 sails.position.set(x,y+12.92,z+5.24);sails.name='풍차 날개';a.add(sails,35)
 a.animators.push(t=>{if(sails.parent)sails.rotation.z=.68-.258*t+.053*Math.sin(t*.78)})
 a.walk.solid.dot(x,z,4.21)
 a.shelters.push({x,z,rx:4.47,rz:4.47,top:y+17.8})
 a.shadow(x,z,6.14,5.76)
}

function kite(g:Garden,i:number,x:number,z:number,h:number,k:number){
 const a=g.art,p=new Paint(),c=fabric[i%6],f=fabric[(i+2)%6]
 const dx=4+i%3*2,dz=8+i%4
 const base=riseAt(x,z)+h
 // 종이 면을 비스듬히 눕혀 위쪽에서도 문양과 가운데 구멍이 보인다.
 const at=(u:number,v:number,b=0):V=>[x+k*(u-.24*v),base+k*(.751*v+b),z+k*(-.641*v-.13*u)]
 if(i%2){
  for(let j=0;j<4;j++){
   const tip=(m:number)=>at(1.54*Math.cos(m*TAU/4),1.89*Math.sin(m*TAU/4))
   p.tri(tip(j),tip(j+1),at(0,0,.26),[c,cream,f,gold][j])
   p.rod(tip(j),tip(j+1),.046,cream,5)
  }
 }else{
  // 방패연의 방구멍은 색칠하지 않고 사각 테두리와 원 사이만 채운다.
  const ring=(j:number,inner:boolean)=>{
   const t=j*TAU/24,u=Math.cos(t),v=Math.sin(t)
   const r=inner?.39:1/Math.max(Math.abs(u)/1.42,Math.abs(v)/1.89)
   return at(u*r,v*r,inner?.16:0)
  }
  for(let j=0;j<24;j++){
   p.quad(ring(j,true),ring(j,false),ring(j+1,false),ring(j+1,true),[red,cream,cream,sea,cream,c,cream,cream][Math.floor(j/3)])
   p.rod(ring(j,true),ring(j+1,true),.039,ink,5)
  }
  p.quad(at(-1.419,1.89),at(1.419,1.89),at(1.419,1.43,.066),at(-1.419,1.43,.066),c)
  p.rod(at(0,-1.89),at(0,1.89),.041,wood,5)
  p.rod(at(-1.42,1.43),at(1.42,1.43),.041,wood,5)
 }
 const ground=riseAt(x-dx,z+dz)
 const cord=(j:number):V=>{
  const t=j/13
  return [x-dx*(1-t),ground+1.42+(base-ground-1.42)*t-1.2*Math.sin(t*Math.PI),z+dz*(1-t)]
 }
 for(let j=0;j<13;j++)p.rod(cord(j),cord(j+1),.018,ink,4,.018,false)
 if(i%2)p.rod(cord(13),at(0,0,.26),.018,ink,4)
 p.rod([x-dx,ground-.09,z+dz],cord(0),.071,wood,7)
 p.rod([x-dx-.33,ground+1.29,z+dz],[x-dx+.33,ground+1.29,z+dz],.138,c,8)
 for(const side of [-1,1]){
  const ribbon=(j:number,u:number):V=>{
   const [a,b,d]=at(side*(i%2?.04:1.27)+u,-1.87)
   return [a+k*(.091*j+.57*(Math.sin(j*.41+i)-Math.sin(i))),b-j*.254+.17*Math.sin(j*.43),d+j*.29+side*j*.054]
  }
  for(let j=0;j<19;j++)p.quad(ribbon(j,-.09),ribbon(j,.09),ribbon(j+1,.09),ribbon(j+1,-.09),[gold,c,f,red,cream][Math.floor(j/4)])
 }
 const mesh=new Mesh(p.build(),a.material('solid'))
 mesh.name=i%2?'오색 꼬리연':'방패연';a.add(mesh,36)
 a.walk.solid.dot(x-dx,z+dz,.13)
}

export const lakeWind=synchronous(lakeWindParts)
export function* lakeWindParts(g:Garden){
 const a=g.art,rng=random(32662),p=a.brush(-391,-1175,'solid',64)
 const tile=a.brush(-391,-1175,'brick',64)
 const trail=(path:Pair[],w:number)=>{
  for(let i=1;i<path.length;i++){
   const b=path[i-1],d=path[i]
   tile.stripe(b,d,-.034,w+.32,0xbc956c,.04)
   tile.stripe(b,d,-.03,w,0xf0d4a6,.04)
   tile.disk(b[0],-.03,b[1],w/2,w/2,0xf0d4a6,12)
   a.walk.preferred.segment(b,d,w/2)
  }
 }
 trail([[-429,-1228],[-429,-1221],[-424,-1215],[-421,-1210],[-416,-1204],[-415,-1197],[-420,-1188],[-421,-1180],[-418,-1172],[-415,-1167],[-411,-1165],[-404,-1164],[-404,-1168]],2.94)
 trail([[-404,-1164],[-390,-1162],[-375,-1166],[-365,-1165],[-356,-1160],[-355,-1152],[-365,-1145],[-383,-1143],[-403,-1147],[-419,-1155],[-430,-1166],[-433,-1184],[-427,-1194],[-415,-1197],[-399,-1201],[-377,-1204],[-357,-1196],[-347,-1186],[-345,-1172],[-356,-1160]],2.21)
 tile.disk(-404,-.026,-1174,8.6,8.6,0xd9af83,40)
 tile.disk(-404,-.023,-1174,7.8,7.8,0xf5deac,40)
 mill(g)
 yield
 for(const [i,[x,z,h,s]] of [[-383,-1193,14,1.44],[-358,-1190,19,1.38],[-353,-1181,12,1.19],[-372,-1180,10,1.1],[-346,-1159,16,1.47],[-383,-1157,13,1.2],[-367,-1159,9,1.08],[-423,-1186,11,1.04]].entries())kite(g,i,x,z,h,s)
 // 윷놀이판과 둥근 말, 모서리를 둥글게 다듬은 대형 윷가락
 const cx=-375,cz=-1183
 tile.disk(cx,-.024,cz,9.3,9.3,0xc68854,36)
 tile.disk(cx,-.021,cz,8.84,8.84,0xf3d9a1,36)
 for(let i=0;i<20;i++){
  const pt=(j:number):Pair=>[cx+7.54*Math.sin(j*TAU/20),cz+7.54*Math.cos(j*TAU/20)]
  const [x,z]=pt(i)
  p.stripe(pt(i),pt(i+1),-.013,.116,wood)
  if(i%5===0)p.stripe(pt(i),[cx,cz],-.013,.116,wood)
  p.disk(x,-.006,z,i%5?.422:.725,i%5?.422:.725,ink,12)
  p.disk(x,.002,z,i%5?.296:.6,i%5?.296:.6,cream,12)
  if([1,2,9,15].includes(i))p.post(x,z,0,.26,.36,i<5?red:sea,12)
  if(i%5===0)for(const t of [.333,.667])p.disk(cx+t*(x-cx),-.006,cz+t*(z-cz),.411,.411,wood,12)
 }
 p.disk(cx,.003,cz,.91,.91,red,18)
 for(let i=0;i<4;i++){
  const x=cx-1.41+i*.88,z=cz+3.8
  p.rod([x-.29,.24,z-1.49],[x+.29,.24,z+1.49],.304,i%2?wood:0xf8b855,10)
  if(i%2)for(const k of [-1,0,1])for(const s of [-1,1])p.beam([x+k*.16-.14,.55,z+k*.811-s*.144],[x+k*.16+.14,.55,z+k*.811+s*.144],.055,.05,cream)
 }
 // 언덕 사면의 꽃밭은 폭과 곡률을 바꾸고 풍차 앞과 연을 잡는 마당은 비운다.
 const green=a.brush(-391,-1175,'grass',64)
 for(let j=0;j<11;j++){
  yield
  const t=j*.578+.19,rx=j%2?52:46,rz=j%2?39:34
  for(let i=0;i<31;i++){
   const u=t+(i-15)*.019,r=Math.sin(i*.105),v=1+.045*Math.sin(i*.31)
   const x=-391+rx*v*Math.cos(u),z=-1175+rz*v*Math.sin(u)
   if(a.walk.preferred.contains(x,z,1.51)||!a.walk.walkable(x,z,1.33))continue
   const w=1.09+2.12*r
   green.disk(x,-.037+.000081*i,z,w,w*.895,j%2?0x87a954:0x7d9c50,10)
   for(let n=0;n<6;n++){
    const b=x+(rng()-.5)*w*1.5,d=z+(rng()-.5)*w*1.4
    if(a.walk.preferred.contains(b,d,.59)||!a.walk.walkable(b,d,.44))continue
    const bed=g.bed(b,d),h=.26+.47*rng(),angle=TAU*rng()
    bed.blades(b,0,d,.59,h,0x719143,angle)
    const tint=j%3===0?(n%2?red:0xff8766):j%3===1?(n%2?gold:0xffe881):(n%2?0xb283da:cream)
    bed.card('bloom',b,h,d,.53,.49,angle,.52,tint)
    bed.card('bloom',b,h-.04,d,.48,.49,angle+1.55,1.17,tint)
   }
  }
 }
}
