import * as THREE from 'three'
import type {Garden} from './foliage'
import {Paint,mix,type V} from './paint'
import {random,TAU,type Pair} from './map'
import {riseAt} from './terrain'
import {PlantPaint,plantMaterial} from './plantCards'
import {breeze} from './pilotWind'
import {lakePlots,reedPlan} from './lakePlan'
import {synchronous} from './plantingSteps'
import {GardenCells,showGarden,type GardenBatch} from './gardenCells'

const ivory=0xfff2cc, brass=0xe7a743, teal=0x216360, cedar=0xb77343
const pink=0xe33962,apricot=0xff9064,blush=0xffb8b5
const at=(x:number,z:number,r:number,t:number):Pair=>[x+r*Math.cos(t),z+r*Math.sin(t)]
function sign(g:Garden,name:string,x:number,z:number,color=teal){
 const a=g.art,p=a.brush(x,z),w=name.length*.52+1.17
 p.box(x,1.49,z,w,.99,.19,cedar)
 p.box(x,1.49,z,w-.12,.86,.214,color)
 for(const s of [-1,1]){
  const u=x+s*(w*.5-.33)
  p.post(u,z,0,2.13,.098,cedar,8)
  p.ellipsoid(u,2.13,z,.121,.126,.121,brass)
  a.sign(name,x,1.5,z+.114*s,w-.94,.548,s===1?0:Math.PI)
 }
 a.walk.solid.segment([x-w*.48,z],[x+w*.48,z],.14)
}

function* roseGarden(g:Garden){
 const a=g.art,x=386,z=-1152,rng=random(9621)
 const p=a.brush(x,z,'solid',40),tile=a.brush(x,z,'tile',40)
 const ground=a.brush(x,z,'grass',40),stone=0xead2a9,water=0x53bcc3
 let count=0
 const bush=(u:number,h:number,v:number,w:number,c:number,flowers=5)=>{
   const b=g.bed(u,v)
   b.leaves(u,h+w*.41,v,w*.67,w*.59,w*.65,rng()<.4?0x4d823e:0x639343,rng()*TAU)
   for(let j=0;j<flowers;j++){
    const f=j*2.4+v,r=w*Math.sqrt((j+.25)/flowers)*.649
    const y=h+w*(.93-.21*r+.21*rng()),t=mix(c,ivory,rng()*.26)
    const m=u+Math.cos(f)*r,n=v+Math.sin(f)*r
    b.card('bloom',m,y,n,w*.59,w*.57,f,.42,t)
    b.card('bloom',m,y-.04,n,w*.55,w*.47,f+1.5,1.15,t)
    if(!j){
     p.ellipsoid(m,y,n,.17*w,.15*w,.17*w,c,8,4)
     for(let i=0;i<5;i++){
      const angle=i*TAU/5
      p.ellipsoid(m+.16*w*Math.cos(angle),y+.05*w,n+.16*w*Math.sin(angle),.133*w,.112*w,.104*w,t,6,3,-angle)
     }
    }
   }
   count++
 }
 // 꽃잎 중심에서 네 방향으로 길을 열어 수련 데크와 기존 꽃시계, 남쪽 산책로를 잇는다.
 tile.disk(x,-.028,z,17.65,15.6,0xeaca9f,88)
 tile.disk(x,-.026,z,17.37,15.35,0xffe6bf,88)
 tile.disk(x,-.024,z,15.78,13.81,0xe0ab7c,88)
 tile.disk(x,-.022,z,15.55,13.59,0xf4d6ac,88)
 const lane=(start:Pair,end:Pair,w:number)=>{
   tile.stripe(start,end,-.021,w+.38,0xb97751,.12)
   tile.stripe(start,end,-.019,w,0xfae5bb,.14)
   a.walk.preferred.segment(start,end,w/2)
 }
 lane([358,-1152],[407,-1152],2.63)
 lane([380,-1166.7],[386,-1152],2.64)
 lane([386,-1152],[386,-1136.02],2.42)
 // 회랑의 아치마다 줄기를 감고 색이 다른 송이를 층층이 매단다.
 const arbor=(u:number,v:number,yaw:number,shade:number)=>{
   const pos=(n:number,h:number):V=>[u+n*Math.cos(yaw),h,v-n*Math.sin(yaw)]
   for(const side of [-1,1]){
    const [b,,d]=pos(side*1.73,0)
    p.post(b,d,-.06,2.45,.123,teal,8)
    p.post(b,d,-.06,.57,.284,stone,8,.229)
    a.walk.solid.dot(b,d,.17)
    for(let j=0;j<4;j++)bush(b,.42+j*.52,d,.53,j%2?shade:blush,3)
   }
   const q=(j:number)=>pos(1.73*Math.cos(Math.PI*j/14),2.32+1.38*Math.sin(Math.PI*j/14))
   for(let j=0;j<14;j++){
    const next=q(j+1),[b,y,d]=q(j)
    p.rod([b,y,d],next,.079,teal,7,.079,false)
    if(j%2===1)bush(b,y-.23,d,.62,j%3?shade:ivory)
   }
 }
 for(let j=0;j<4;j++){
  yield
  arbor(366+j*3.1,z,Math.PI*.5,j%2?pink:apricot)
 }
 for(let j=0;j<3;j++){
  yield
  arbor(380.95+j*1.13,-1164.33+j*2.77,.387,j%2?pink:blush)
 }
 // 네 정원마다 안쪽은 진하게, 바깥은 연하게 심는다. 가운데에는 초승달 산책길을 남긴다.
 const cuts=[0,Math.PI*.5,Math.PI,Math.PI*1.5-.34,TAU]
 for(let k=0;k<4;k++){
  const tint=[pink,apricot,0xdc527f,0xf06956][k]
  for(let band=0;band<2;band++){
   const inner=band?10.78:5.68,outer=band?15.03:9.18
   const lo=cuts[k],hi=cuts[k+1]
   const pt=(r:number,i:number):Pair=>{
    const t=lo+1.82/r+(hi-lo-3.64/r)*i/28
    const rad=r+.64*Math.sin(i*TAU/56)**2
    return [x+Math.cos(t)*rad,z+Math.sin(t)*rad*.864]
   }
   for(let i=0;i<28;i++){
    const a1=pt(inner,i),a2=pt(inner,i+1),b1=pt(outer,i),b2=pt(outer,i+1)
    ground.poly([a1,a2,b2,b1],-.013,0x6e8b40)
    for(const [j,l] of [[a1,a2],[b1,b2],...(i===0?[[a1,b1]]:i===27?[[a2,b2]]:[])]){
     p.beam([j[0],.081,j[1]],[l[0],.081,l[1]],.18,.21,stone)
    }
   }
   for(let row=0;row<4;row++){
    yield
    const r=inner+.52+row*(outer-inner-1)/3,n=Math.ceil(((hi-lo)*r-3.8)/.86)
    for(let j=0;j<n;j++){
     const [u,v]=pt(r,(j+.5)*28/n)
     if(a.walk.preferred.contains(u,v,.12)||!a.walk.walkable(u,v,.2))continue
     const color=band&&row===3?ivory:row===0?mix(tint,0x8a0b34,.32):mix(tint,blush,.12*row)
     bush(u,.05,v,.89+rng()*.21,color)
     a.shadow(u,v,.74,.59)
    }
   }
  }
 }
 // 3단 꽃잎 분수. 물줄기는 바깥 수반 안에 떨어지도록 포물선으로 이어진다.
 tile.disk(x,-.012,z,5.3,5.3,0xc57b60,60)
 tile.disk(x,-.010,z,5.13,5.13,0xfce3bc,60)
 for(let i=0;i<24;i++){
  const [b,d]=at(x,z,4.58,i*TAU/24)
  tile.disk(b,-.005,d,.16,.16,i%2?teal:brass,8)
 }
 for(const [i,[r,h]] of [[3.45,.43],[1.76,1.8],[.96,2.94]].entries()){
  p.post(x,z,h-.43,.37,r*.74,0xc49371,48,r)
  p.post(x,z,h-.08,.13,r+.04,ivory,48)
  p.post(x,z,h+.05,.026,r-.16,water,48)
  for(let j=0;j<12;j++){
   const t=j*TAU/12,[b,d]=at(x,z,r-.19,t)
   p.ellipsoid(b,h+.079,d,.34,.094,.188,i===1?brass:ivory,8,4,-t)
  }
  if(i!==2)p.post(x,z,h,1.27,.54/(i+1),stone,24,.33)
 }
 const spray=new Paint()
 for(let j=0;j<12;j++){
  if(j%4===0)yield
  const t=j*TAU/12
  const jet=(i:number):V=>[Math.cos(t)*(.88+.174*i),3.05+.17*i-.0315*i*i,Math.sin(t)*(.88+.174*i)]
  for(let i=0;i<12;i++)spray.rod(jet(i),jet(i+1),.046,i%3?0x9de3df:0xd6ffff,6,.045,false)
  for(let i=0;i<5;i++){
   const [u,v]=at(0,0,2.97+rng()*.19,t+rng()*.07)
   spray.ellipsoid(u,.55+rng()*.19,v,.088,.13,.083,0xd6ffff)
  }
 }
 p.ellipsoid(x,3.36,z,.39,.36,.39,0xce3452,12,6)
 for(let j=0;j<9;j++){
  const [b,d]=at(x,z,.43,j*TAU/9)
  p.ellipsoid(b,3.44,d,.34,.31,.29,j%2?blush:pink,10,6)
 }
 const jets=new THREE.Mesh(spray.build(),a.material('solid'))
 jets.position.set(x,riseAt(x,z),z);a.add(jets)
 a.animators.push(time=>{if(jets.parent)jets.rotation.y=Math.sin(time*.76)*.079})
 a.walk.solid.dot(x,z,3.47)
 // 동쪽 끝에는 호수 쪽을 열어 둔 팔각 정자, 남쪽에는 낮은 전망 벤치를 둔다.
 const pavilionX=408
 tile.disk(pavilionX,-.015,z,4.87,4.87,stone,32)
 tile.disk(pavilionX,-.012,z,4.47,4.47,0xd59b6e,32)
 const crown=(i:number,r:number,y:number):V=>[pavilionX+r*Math.cos((i+.5)*TAU/8),y,z+r*Math.sin((i+.5)*TAU/8)]
 for(let i=0;i<8;i++){
  const [b,,d]=crown(i,3.47,0)
  p.post(b,d,0,3.61,.139,ivory)
  p.post(b,d,0,.57,.231,brass,8,.18)
  a.walk.solid.dot(b,d,.151)
  p.beam(crown(i,3.47,3.27),crown(i+1,3.47,3.27),.28,.26,ivory)
  p.tri(crown(i,4.38,3.56),[pavilionX,5.64,z],crown(i+1,4.38,3.56),i%2?0x348783:teal)
  p.rod(crown(i,4.38,3.56),[pavilionX,5.64,z],.075,brass,7)
  if(i%2===0)bush(b,.36,d,.87,blush)
 }
 p.ellipsoid(pavilionX,5.79,z,.24,.34,.24,brass)
 a.shelters.push({x:pavilionX,z,rx:4.23,rz:4.23,top:5.91})
 a.sun?.roofs.polygon(Array.from({length:8},(_,i)=>{
  const [b,,d]=crown(i,4.38,3.56)
  return [b,d]
 }))
 a.shadow(pavilionX,z,4,3.86)
 tile.disk(x,-.015,z+15.75,2.81,2.81,stone,32)
 for(const [b,d,r] of [[386,-1134.72,1.5],[408,-1154.43,1.02],[408,-1149.57,1.02]]){
  for(const s of [-1,1])p.post(b+s*r*.84,d,0,.46,.097,teal)
  for(let j=-1;j<2;j++)p.box(b,.5,d+j*.224,r*2,.094,.2,cedar)
  a.walk.solid.segment([b-r,d],[b+r,d],.29)
 }
 sign(g,'장미정원',379.32,-1137.35,0x964056)
 return {count,arches:7}
}

function* silverGrass(g:Garden){
 const a=g.art,rng=random(73091),[x,z,w,h]=lakePlots.reeds
 const {platforms,paths}=reedPlan,[main]=platforms
 const p=a.brush(main.x,main.z,'solid',40)
 let length=0
 for(const {xy:line,width} of paths)for(let i=1;i<line.length;i++){
  yield
  const A=line[i-1],B=line[i],dx=B[0]-A[0],dz=B[1]-A[1],d=Math.hypot(dx,dz)
  const floor=a.brush(...A,'solid',32),n=Math.ceil(d/.37)
  const q=(t:number,s=0):Pair=>[A[0]+dx*t-dz*s/d,A[1]+dz*t+dx*s/d]
  a.walk.preferred.segment(A,B,width*.5)
  floor.stripe(A,B,-.018,width+.16,0x86563a,.13)
  for(let j=0;j<n;j++)floor.stripe(q(j/n),q((j+1)/n),-.013,width,[0xd6a267,0xe3b276,0xdca870][j%3],-.012)
  for(const side of [-1,1]){
   const s=side*width*.49
   floor.stripe(q(0,s),q(1,s),-.009,.112,0xf2cb8c)
   for(let j=1;j<d-1;j+=3.1){
    const [b,c]=q(j/d,s+side*.23)
    if(platforms.some(({x,z,rx})=>Math.hypot(x-b,z-c)<rx+.26))continue
    if(a.walk.preferred.contains(b,c,.11)||!a.walk.walkable(b,c,.43))continue
    floor.post(b,c,0,.74,.098,0x865638)
    floor.post(b,c,.65,.14,.112,ivory)
    floor.post(b,c,.79,.069,.128,teal)
   }
  }
  length+=d
 }
 for(const {x:b,z:d,rx:r} of platforms){
  yield
  const stage=a.brush(b,d,'solid',32)
  stage.disk(b,-.007,d,r,r,0x845239,48)
  for(let j=-Math.floor((r-.2)/.31);j<=Math.floor((r-.2)/.31);j++){
   const size=2*Math.sqrt((r-.14)**2-(j*.31)**2)
   stage.floor(b,-.004,d+j*.31,size,.292,j%2?0xcf8b54:0xe2a666)
  }
  for(let j=0;j<32;j++){
   const t=TAU*j/32,[u,v]=at(b,d,r-.22,t),[m,n]=at(b,d,r-.22,t+TAU/32)
   if(a.walk.preferred.contains(u,v,.86)||a.walk.preferred.contains(m,n,.86))continue
   stage.post(u,v,0,1.07,.089,teal)
   stage.post(m,n,0,1.07,.089,teal)
   for(const y of [.51,1])stage.rod([u,y,v],[m,y,n],y===1?.071:.035,y===1?cedar:brass,7)
   a.walk.solid.segment([u,v],[m,n],.099)
  }
  if(b!==main.x){
   const u=b-.94,v=d-1.7
   stage.post(u,v,0,1.33,.119,teal)
   for(const side of [-1,1]){
    stage.rod([u-.38,1.5,v+.15*side],[u+.37,1.39,v+.15*side],.143,teal,12,.076)
    stage.rod([u-.39,1.501,v+.15*side],[u-.44,1.51,v+.15*side],.151,brass,12)
   }
   a.walk.solid.dot(u,v,.184)
  }
 }
 // 두루미 두 마리가 긴 목을 굽힌 모습. 검은 날개 끝과 붉은 정수리, 휘어진 목선을 분리한다.
 for(const side of [-1,1]){
  const u=739+side*2.61,v=-1206.93
  const q=(b:number,y:number,d=0):V=>[u+side*b,y,v+d]
  for(const s of [-1,1])p.rod(q(.12,0,s*.24),q(0,1.85,s*.24),.062,teal,8)
  p.ellipsoid(u,2.08,v,1.14,.61,.55,0xfffae8,16,8)
  for(const s of [-1,1]){
   p.ellipsoid(...q(.65,2.08,s*.28),.89,.35,.32,0x264555,14,7)
   p.ellipsoid(...q(.16,2.26,s*.37),.79,.319,.23,ivory,14,7)
  }
  for(let i=0;i<22;i++){
   const neck=(j:number)=>q(-.71-.88*j/22-.35*Math.sin(j*TAU/22),2.12+2.68*j/22)
   p.rod(neck(i),neck(i+1),.168-i*.002,i>4?0x283c51:ivory,10,.166-i*.002,false)
  }
  p.ellipsoid(...q(-1.59,4.8),.42,.302,.33,ivory,16,8)
  p.ellipsoid(...q(-1.56,5.031),.26,.133,.24,0xe04a37,12,5)
  p.ellipsoid(...q(-1.75,4.83,.285),.069,.065,.05,0x233f3b)
  p.rod(q(-1.92,4.8),q(-2.56,4.56),.112,brass,9,.012)
  a.walk.solid.dot(u,v,.65)
 }
 sign(g,'억새 물결',742.6,-1199.23)
 // 물가의 서늘한 은색에서 둔덕의 살구색으로 바뀌는 군락. 이삭과 잎은 같은 바람을 탄다.
 const mat=plantMaterial(a)
 breeze(a,[{mat}])
 const mats=[0xfbe8c2,0xfff1d9,0xeab679,0xe9c998,0xffd6b8].map((c,i)=>{
  const tuft=new PlantPaint(),distant=new PlantPaint()
  for(let j=0;j<5;j++){
   const b=(rng()-.5)*1.21,d=(rng()-.5)*1.21,k=.64+rng()*.42
   const leaf=[0xaaa354,0xb0a767,0xb37a3b,0xb99053,0xb58964][i],angle=rng()*TAU
   tuft.blades(b,0,d,1.09,k*1.44,leaf,angle,true)
   if(!j)distant.blades(0,0,0,1.73,k*1.58,leaf,angle,true)
   for(let l=0;l<3;l++){
    const u=b+(rng()-.5)*.58,v=d+(rng()-.5)*.63,h=k*(1.2+rng()*.53)
    tuft.card('reed',u,h*.61,v,.37,h*1.19,.35+l*2.12,1.32,c)
    if(!l)distant.card('reed',u,h*.85,v,.79,h*.98,angle,.94,c)
    for(let s=0;s<2;s++)tuft.card('reed',u+.16,h,v,.33,.77,s*1.63+.38,1.18,c)
   }
  }
  return {model:tuft.build(),proxy:distant.build()}
 })
 const groups=mats.map(()=>[] as THREE.Matrix4[])
 const step=1.19,size=new THREE.Vector3()
 const colors=[0xbfb366,0xc2b679,0xc79551,0xbda055,0xbf9063]
 for(let i=-w;i<w;i+=step)for(let j=-h;j<h;j+=step){
  if(j===-h)yield
  const u=x+i+(rng()-.5)*.71,v=z+j+(rng()-.5)*.7
  const band=j+Math.cos(i*.093+j*.034)*6+Math.sin(i*.13)*3
  const t=i/w
  if(t*t+(j/h)**2>.94+.072*Math.sin(band*.48)||u>810||u<686)continue
  if(!a.walk.walkable(u,v,1.15)||a.walk.preferred.contains(u,v,.965)||platforms.some(({x,z,rx})=>Math.hypot(u-x,v-z)<rx+1.06))continue
  const k=Math.floor((band+86+rng()*1.75)/9)%5
  const scale=.76+.16*rng()+.185*Math.cos(band*.38)+.121*Math.sin(i*.367)
  const m=new THREE.Matrix4().makeRotationY(rng()*.84-.48).scale(size.set(1.14,scale,1.14)).setPosition(u,riseAt(u,v)-.041,v)
  groups[k].push(m)
  a.shadow(u,v,.86,.72)
  a.brush(u,v,'grass',36).disk(u,-.041+rng()*.002,v,1.01,.93,colors[k],9)
 }
 const batches:GardenBatch[]=[]
 for(const [k,list] of groups.entries()){
  yield
  const {model,proxy}=mats[k],cells=new GardenCells(list.length,model)
  list.forEach((m,i)=>cells.add(i,m))
  const near=new THREE.InstancedMesh(model,mat,list.length)
  const far=new THREE.InstancedMesh(proxy,mat,list.length)
  for(const mesh of [near,far]){
   mesh.name='은빛 억새 군락'
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
   mesh.frustumCulled=false;mesh.visible=false
   a.root.add(mesh)
  }
  batches.push({near,far,cells})
 }
 // 전망에서도 화면에 들어온 군락을 중간에 끊지 않는다.
 showGarden(a,batches,Infinity)
 return {beds:groups.map(m=>m.length),length:Math.round(length),platforms:platforms.length,walks:paths.map(p=>p.xy)}
}

function* butterfly(g:Garden){
 const a=g.art,[x,z]=lakePlots.butterfly,rng=random(660),tile=a.brush(x,z,'brick',48),p=a.brush(x,z,'solid',48)
 const path=(A:Pair,B:Pair)=>{
  tile.stripe(A,B,-.023,3.29,0xc48b54,.26)
  tile.stripe(A,B,-.021,3.05,0xf6d3a0,.28)
  a.walk.preferred.segment(A,B,1.55)
 }
 path([x-26,z],[x,z]);path([x,z],[-163,-1129])
 path([x,z-24],[x,z+21])
 path([x,z-24],[-206,-1153.3])
 path([x,z+21],[-199,-1077.55])
 // 들꽃이 피는 봄의 곤충 호텔. 크기가 다른 대나무 관과 솔방울 칸을 한눈에 볼 수 있다.
 tile.disk(-217,-.018,z,4.15,4.15,0xeac080,32)
 p.box(-218,1.33,z-1.4,4.7,2.58,.89,cedar)
 for(let i=0;i<4;i++)for(let j=0;j<2;j++){
  const b=-219.65+i*1.1,y=.78+j*1.1
  p.box(b,y,z-.928,.97,.97,.1,0x785030)
  for(let k=-1;k<2;k++)for(let l=-1;l<2;l++){
   const m=b+k*.293,n=y+l*.295
   if((i+j)%2===0){
    p.rod([m,n,z-.93],[m,n,z-.77],.136,0xedb96d,8)
    p.rod([m,n,z-.774],[m,n,z-.76],.089,0x573b25,8)
   }else p.ellipsoid(m,n,z-.86,.119,.168,.17,k%2?0xa87139:0xc58c50,8,5)
  }
 }
 for(const s of [-1,1])p.beam([-218,3.58,z-1.4],[-218+s*2.72,2.51,z-1.4],1.68,.24,teal)
 p.box(-218,2.85,z-.84,2.83,.64,.25,teal)
 a.sign('곤충 호텔',-218,2.86,z-.69,2.31,.41)
 a.walk.solid.segment([-220.25,z-1.4],[-215.75,z-1.4],.52)
 tile.disk(x,-.019,z,5.4,5.4,0xe6bc82,48)
 tile.disk(x,-.017,z,4.96,4.96,ivory,48)
 tile.disk(x,-.015,z,4.65,4.65,0xe5b373,48)
 const lawn=a.brush(x,z,'grass',48)
 let flowers=0
 for(const s of [-1,1]){
  for(const top of [true,false]){
   const w=top?12.5:8.93,h=top?7.36:6.21
   const b=x+s*(top?14.16:11.98),d=z+(top?-10.63:9.25)-(s>0?2:0),rot=s*(top?.48:-.53)+(s>0?.193:0)
   const spot=(u:number,v:number):Pair=>[b+u*Math.cos(rot)+v*Math.sin(rot),d+v*Math.cos(rot)-u*Math.sin(rot)]
   const col=top?0xf48241:0x8964bc
   tile.disk(b,-.034,d,w+2.8,h+2.8,0xf7d4a3,56,rot)
   lawn.disk(b,-.029,d,w+.49,h+.49,0x415f46,56,rot)
   lawn.disk(b,-.027,d,w,h,col,56,rot)
   for(let j=-h;j<=h;j+=.63)for(let i=-w;i<=w;i+=.63){
    if(i===-w)yield
    const r=Math.hypot(i/w,j/h)
    if(r>.99)continue
    const [u,v]=spot(i+(rng()-.5)*.32,j+(rng()-.5)*.32)
    if(a.walk.preferred.contains(u,v,.19)||!a.walk.walkable(u,v,.27))continue
    const eye=Math.hypot(i-s*w*.39,j+.25)/h
    const c=eye<.22?ivory:eye<.43?0x434683:eye<.58?0xffdd45:r>.84?0xd44368:
     Math.cos(Math.atan2(j,s*i+w)*12)>.82?0xffec92:top?0xff7947:0xab85de
    const bed=g.bed(u,v),f=rng()*TAU,y=.38+rng()*.31
    // 포기마다 같은 위치와 색, 바람을 유지하면서 넓은 잎과 꽃을 서로 엇갈리게 놓는다.
    bed.card('grass',u,y*.45,v,.93,y*1.15,f,1.12,0x628443)
    bed.card('grass',u,y*.36,v,.89,y*1.08,f+2.094,.79,0x56763b)
    bed.card('bloom',u+.13*Math.sin(f),y,v+.13*Math.cos(f),.63,.59,f,.28,c)
    if(flowers%8)bed.card('bloom',u-.14*Math.sin(f),y,v-.14*Math.cos(f),.59,.56,f+2.1,1.05,c)
    flowers++
   }
  }
  // 한 쌍의 수직 날개와 더듬이. 사진을 찍을 수 있게 가운데 앞쪽을 비운다.
  for(const top of [true,false]){
   const u=x+s*(top?1.97:1.5),y=top?3.05:1.47
   const wing=(f:number,r:number):V=>[u+s*r*(top?2:1.42)*Math.cos(f),y+r*(Math.sin(f)*(top?1.41:.97)+Math.cos(f)*(top?.97:-.54)),z-1.1-.28*r*Math.cos(f)]
   for(let i=0;i<32;i++){
    const t=TAU*i/32,end=t+TAU/32
    p.tri([u,y,z-1.1],wing(t,1),wing(end,1),i%8===0?brass:top?0xeb7544:0xeb5373)
    p.rod(wing(t,1),wing(end,1),.07,teal,6,.07,false)
    if(i%4===0)p.ellipsoid(...wing(t,.73),.14,.17,.15,ivory,8,5)
   }
  }
  p.rod([x,3.48,z-1],[x+s*.74,4.68,z-1],.055,teal)
  p.ellipsoid(x+s*.74,4.68,z-1,.155,.155,.155,brass)
 }
 p.post(x,z-1,0,3.53,.16,teal)
 p.ellipsoid(x,3.49,z-1,.39,.39,.34,teal,12,6)
 a.walk.solid.segment([x-3.71,z-1],[x+3.71,z-1],.33)
 sign(g,'나비정원',x+3.3,z+16.97)
 return {flowers,wings:4}
}

export const lakeGardens=synchronous(lakeGardenParts)
export function* lakeGardenParts(g:Garden){
 const rose=yield* roseGarden(g)
 yield
 const silver=yield* silverGrass(g)
 yield
 const wings=yield* butterfly(g)
 g.art.root.userData.lakeGardens={rose,silver,butterfly:wings}
}
