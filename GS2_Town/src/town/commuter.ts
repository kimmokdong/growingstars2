import * as T from 'three'
import type {TownArt} from './art'
import type {Feature} from './map'
import {Paint,type V} from './paint'
import {coachStep,railLines,trainLength} from './railMotion'
import {railTunnels} from './railScenery'

const dark=0x1f3441,navy=0x214966,sea=0x23938f,foam=0x60cabb,ivory=0xf6f5ea
const steel=0x6f818b,tin=0xc3cfd2

/** 앞쪽이 +Z. 두 끝 칸은 같은 운전대를 반대로 놓는다. */
function coach(cab:boolean){
 const p=new Paint()
 const main=cab?-.26:0,len=cab?10.34:10.86
 p.box(0,.38,0,1.91,.34,10.65,dark)
 p.box(0,.681,main,2.22,.538,len,sea,0,navy)
 p.box(0,1.482,main,2.215,1.123,len,ivory,0,0xcccfc5)
 p.box(0,1.428,main,2.231,.777,len-.064,navy)
 p.box(0,2.038,main,2.25,.155,len+.02,foam,0,sea)
 p.box(0,2.138,main,1.991,.128,len,tin)
 for(const s of [-1,1]){
  const at=(u:number,y:number,z:number):V=>[s*u,y,z]
  p.quad(at(1.13,2.104,main-len/2),at(1.13,2.104,main+len/2),at(.94,2.212,main+len/2),at(.94,2.212,main-len/2),ivory)
  const side=(z:number,y:number,u:number,w:number,h:number,c:number)=>p.panel(s*u,y,z,w,h,s*Math.PI/2,c)
  side(main,.825,1.115,len,.091,foam)
  side(main,.523,1.115,len,.078,navy)
  side(main,1.914,1.114,len,.052,0x359cb3)
  for(const z of [-3.43,3.43]){
   side(z,1.237,1.121,1.556,1.523,navy)
   for(const t of [-1,1]){
    side(z+t*.377,1.245,1.125,.708,1.448,ivory)
    side(z+t*.377,1.519,1.129,.537,.687,steel)
    side(z+t*.377,.67,1.13,.702,.159,sea)
    side(z+t*.548,1.069,1.13,.069,.138,0xf6a348)
   }
   p.box(s*.888,.298,z,.181,.333,1.866,dark)
   for(const t of [-1,1])p.rod([s*.669,.242,z+t*.61],[s*.862,.242,z+t*.61],.205,0x3e525b,10)
   side(z,.47,1.142,1.598,.083,0x9faeae)
  }
  for(let j=0;j<3;j++)side((j-1)*1.663,1.47,1.122,1.537,.651,0x203d52)
  for(const t of [-1,1]){
   side(t*2.37,1.921,1.124,.294,.092,sea)
   side(t*2.37,1.921,1.129,.165,.044,ivory)
  }
  for(const j of [-1,1])side(j*4.58,1.438,1.122,.687,.642,0x33556b)
  p.box(s*.81,2.242,0,.095,.069,9.286,ivory)
  for(let i=0;i<3;i++)p.box(s*(.195+i*.191),2.223,0,.044,.045,2.53,steel)
  if(!cab||s<0){
   p.box(0,1.176,s*5.433,1.572,1.71,.14,0x405160)
   for(let j=0;j<3;j++)p.box(0,1.238,s*(5.434+j*.07),1.31,1.66,.055,j%2?steel:dark)
   p.box(0,.493,s*5.561,.69,.304,.199,dark)
  }
 }
 for(const z of [-2.939,2.939]){
  p.box(0,2.264,z,1.344,.176,2.608,0xe4e5dc,0,0x9aa9ad)
  for(const t of [-1,1]){
   p.post(0,z+t*.582,2.35,.031,.491,steel,12)
   p.post(0,z+t*.582,2.38,.026,.398,0x3b525f,12)
   p.post(0,z+t*.582,2.406,.016,.126,tin,8)
   for(let i=0;i<3;i++)p.box(0,2.425,z+t*.582,.731,.012,.048,0x99aeb0,i*Math.PI/3)
  }
 }
 if(cab){
  // 쐐기형 운전대 정면과 기울어진 앞유리.
  const at=(s:number,y:number):V=>[s*(1.111-(y-.66)*.095),y,5.465-(y-.66)*.276]
  p.box(0,.642,5.139,2.218,.46,.65,sea,0,navy)
  for(const [a,b,c] of [[.822,1.064,sea],[1.064,1.196,foam],[1.196,1.94,dark],[1.94,2.061,navy],[2.061,2.193,ivory]]){
   p.quad(at(-1,a),at(1,a),at(1,b),at(-1,b),c)
   for(const s of [-1,1])p.quad([s*1.105,a,4.88],at(s,a),at(s,b),[s*1.105,b,4.88],a<1.19?sea:a<1.94?navy:ivory)
  }
  const glass=(u:number,v:number,y:number,d=.012):V=>{
   const [x,,z]=at(u,y)
   return [x,y,z+d+v]
  }
  p.quad(glass(-.867,0,1.249),glass(.867,0,1.249),glass(.867,0,1.851),glass(-.867,0,1.851),0x16435c,
   undefined,[0x163247,0x163247,0x477387,0x6397ab])
  for(const s of [-1,1]){
   p.beam(glass(.779*s,.014,1.278),glass(.065*s,.014,1.409),.029,.025,dark)
   p.box(s*.763,.947,5.401,.518,.221,.131,dark)
   p.box(s*.931,.53,5.47,.295,.165,.173,0xccdcd9)
  }
  p.beam(glass(0,.016,1.222),glass(0,.016,1.886),.04,.037,dark)
  p.box(0,1.96,5.135,.857,.174,.149,0x243441)
  p.box(0,.624,5.477,.777,.268,.116,dark)
  p.box(0,.466,5.573,.342,.246,.146,steel)
  p.box(0,1.004,5.385,.229,.168,.07,ivory)
 }
 return p
}

function panes(){
 const p=new Paint()
 for(const s of [-1,1]){
  const pane=(z:number,y:number,u:number,w:number,h:number,c:number)=>p.panel(s*u,y,z,w,h,s*Math.PI/2,c)
  for(let i=-1;i<=1;i++){
   const z=i*1.663
   pane(z,1.456,1.128,1.42,.536,0xf8fcff)
   pane(z,1.638,1.133,1.425,.043,0x66899d)
   pane(z,1.421,1.135,.043,.553,0x425562)
   if(i===s)continue
   const v=z+.263*s
   pane(v,1.26,1.139,.321,.142,0x708695)
   p.rod([s*1.139,1.375,v],[s*1.149,1.375,v],.111,0x5c7884,7)
  }
  for(const d of [-1,1])for(const t of [-1,1])pane(d*3.43+t*.377,1.519,1.137,.454,.588,0xe6f1ed)
 }
 return p
}
function lamps(){
 const p=new Paint()
 for(const s of [-1,1])p.panel(s*.769,.969,5.475,.389,.109,0,ivory)
 for(let i=-2;i<=2;i++)p.panel(i*.116,1.96,5.217,.084,.056,0,0xe8ffc2)
 return p
}

// 시야 가까이에서만 입체적인 레일과 체결구, 노반 자갈, 철도변 안전 울타리를 겹친다.
const step=5.04
function ballast(){
 const p=new Paint()
 for(const s of [-1,1]){
  const x=s*.728
  p.box(x,.006,0,.121,.073,step+.007,0x606063)
  p.floor(x,.044,0,.077,step+.008,0xd4d7d0)
  for(let i=0;i<6;i++){
   const z=(i-2.5)*.84
   p.floor(x,.001,z,.427,.186,0x3f4950)
   p.floor(x+s*.147,.012,z,.084,.089,0xc1ac8a)
  }
 }
 for(let i=0;i<100;i++){
  const r=.024+.024*Math.sin(i*31.57)**2,x=Math.sin(i*14.467)*1.87,z=Math.cos(i*17.565)*2.47
  if(Math.abs(Math.abs(x)-.728)<.14)continue
  const h=-.029
  p.tri([x-r,h,z-r*.46],[x,h,z+r],[x+r,h,z-r],[0xd1c6b3,0x5f6060,0x796f67,0xaca497][i%4])
 }
 return p
}
function enclosure(){
 const p=new Paint()
 p.box(0,.048,0,.168,.189,step,0xabb4ab)
 p.box(0,1.051,0,.061,.073,step,0x4b7978)
 p.box(0,.388,0,.049,.041,step,0x527d7b)
 for(let i=0;i<14;i++){
  const z=(i-7)*step/14,r=i%7?.028:.092
  p.box(0,.551,z,r,1.094,r,i%7?0x7a9391:0x3f605f)
  if(i%7===0)p.box(0,1.115,z,.133,.086,.133,0xe6c589)
 }
 return p
}

function mast(){
 const p=new Paint()
 for(const s of [-1,1]){
  const x=s*3.703
  p.box(x,2.772,0,.133,5.531,.208,0x657982)
  p.box(x,.357,0,.369,.762,.414,0x929e9c)
  p.beam([x,4.37,0],[s*2.816,5.414,0],.092,.098,steel)
  p.box(x,1.462,0,.195,.47,.237,0xfbcb62)
  p.box(x,1.488,0,.2,.126,.24,0x293849)
  for(let i=0;i<3;i++)p.post(s*2.16,0,5.084+i*.118,.094,.106,0x9b6241)
 }
 p.box(0,5.464,0,7.86,.166,.181,0x56717b)
 p.box(0,5.686,0,7.86,.094,.137,0x7c9098)
 for(let i=-6;i<=6;i++)p.beam([i*.566,5.458,0],[(i+.5)*.566,5.7,0],.045,.042,steel)
 return p
}

export function commuter(art:TownArt,features:Feature[]){
 const lines=railLines(features),sun=art.sun
 if(lines.length!==2||!sun)return
 railTunnels(art,lines)
 const group=new T.Group(),all:T.InstancedMesh[]=[]
 const nearest={x:0,z:0,distance:Infinity,rate:0}
 group.name='야당역과 경의선';art.root.add(group)
 const matrix=new T.Matrix4(),rotation=new T.Euler(0,0,0,'YXZ')
 const batch=(name:string,paint:Paint,size:number,mat=art.material('solid'))=>{
  const mesh=new T.InstancedMesh(paint.build(),mat,size)
  mesh.name=name;mesh.count=0;mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  group.add(mesh);all.push(mesh)
  return mesh
 }
 const front=batch('운전실',coach(true),24)
 const body=batch('통근 전동차',coach(false),32)
 const lit=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 const glass=batch('객실 창',panes(),56,lit)
 const bulbs=batch('표지등',lamps(),24,new T.MeshBasicMaterial({vertexColors:true}))
 const warm=new T.Color(0xffdca4),day=new T.Color(0x52869e)
 const rear=new T.Color(0xff3922),head=new T.Color(0xfff4c1)
 const shadow=new Paint(0,true)
 shadow.floor(.222,.064,0,3.636,13.132,0x21303c)
 const shade=batch('열차 밑그늘',shadow,56,art.material('shade'))
 const ties=batch('선로',ballast(),66),fence=batch('철길 울타리',enclosure(),182)
 const poles=batch('전차선 지주',mast(),20)
 const wire=new Paint()
 wire.box(0,5.092,0,.022,.023,step+.01,0x3f5153)
 const contact=batch('전차선',wire,182)
 const put=(b:T.InstancedMesh)=>b.setMatrixAt(b.count++,matrix)
 const nearStructure=(z:number)=>Math.abs(z+243)<10||Math.abs(z-406)<46||Math.abs(z+1010)<40||Math.abs(z+542)<32
 art.animators.push((_,p)=>{
  nearest.distance=Infinity
  const radius=Math.min(420,art.range*22+15)
  group.visible=p.x>=610-radius&&p.x<=1210+radius&&p.z>=-2000-radius&&p.z<=665+radius
  if(!group.visible)return
  for(const m of all)m.count=0
  lit.color.copy(day).lerp(warm,sun.sky.lamps*.87)
  for(const line of lines){
   const {x,s}=line.byZ(p.z)
   if(Math.abs(x-p.x)>radius*1.16)continue
   const reach=Math.min(radius*1.14,214)
   const start=Math.ceil((s-reach)/step),end=Math.floor((s+reach)/step)
   for(let i=start;i<=end;i++){
    const q=line.frame(i*step,step*.5)
    if(q.y<-.02)continue
    matrix.makeRotationY(q.yaw).setPosition(q.x,0,q.z)
    if(Math.abs(s-i*step)<70&&art.range<5)put(ties)
    if(nearStructure(q.z))continue
    put(contact)
    const r=1.739*line.dir
    matrix.setPosition(q.x+r*Math.cos(q.yaw),0,q.z-r*Math.sin(q.yaw))
    put(fence)
    if(line.dir>0&&(i%6===0||nearStructure(q.z-step)||nearStructure(q.z+step))){
     const mid=(lines[1].byZ(q.z).x+q.x)/2
     matrix.setPosition(mid,0,q.z)
     put(poles)
    }
   }
   line.services(sun.now,s,radius*1.14,(center,rate)=>{
    for(let j=0;j<trainLength;j++){
     const q=line.frame(center+line.dir*((trainLength-1)*.5-j)*coachStep)
     if(q.y<-3)continue
     const distance=Math.hypot(p.x-q.x,p.z-q.z)
     if(rate>.04&&distance<nearest.distance){
      nearest.x=q.x;nearest.z=q.z;nearest.distance=distance;nearest.rate=rate
     }
     const last=j===trainLength-1,flip=last?line.dir>0:line.dir<0
     rotation.set(flip?-q.pitch:q.pitch,q.yaw+(flip?Math.PI:0),0,'YXZ')
     matrix.makeRotationFromEuler(rotation).setPosition(q.x,q.y,q.z)
     put(j===0||last?front:body);put(glass);put(shade)
     if(j===0||last){
      bulbs.setColorAt(bulbs.count,last?rear:head)
      put(bulbs)
     }
    }
   })
  }
  group.visible=fence.count+body.count+front.count+ties.count>0
  for(const m of all){
   m.visible=m.count>0
   if(!m.visible)continue
   const a=m.instanceMatrix
   a.clearUpdateRanges();a.addUpdateRange(0,m.count*16);a.needsUpdate=true
  }
  if(bulbs.instanceColor)bulbs.instanceColor.needsUpdate=true
 })
 return nearest
}
