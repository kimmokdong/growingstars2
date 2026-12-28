import {breeze} from './pilotWind'
import * as THREE from 'three'
import type {TownArt} from './art'
import type {Garden} from './foliage'
import {TAU,random,type Pair} from './map'
import {offset,point,shade,sun,Paint,type V} from './paint'

// 두 시범 구역에만 얹는 조경이다. 실측된 시설 위치나 교사용 도형은 변경하지 않는다.
// 포장 끝의 돌과 흙은 모두 발 아래에 두고 진입로나 교차부는 비워 둔다.
function edge(a:TownArt,start:Pair,end:Pair,side:number,style:'sand'|'lawn'|'clay'='lawn'){
 const [x,z]=start,dx=end[0]-x,dz=end[1]-z,len=Math.hypot(dx,dz),yaw=Math.atan2(-dz,dx)
 const at=(u:number,v:number)=>offset(x,z,u,v*side,yaw)
 const [cx,cz]=at(len/2,0),p=a.brush(cx,cz,'concrete',32),stone=a.brush(cx,cz,'bare',32)
 const rough=style==='sand',rng=random(71+Math.round(x*100-z*73))
 const soil=a.brush(cx,cz,rough?'sand':'grass',32)
 const n=Math.ceil(len/.88),pitch=len/n
 const y=rough?-.025:-.0368
 const lip=rough?0xcbab81:0xb1997e,mid=rough?0xe5c28f:0xaeac6e
 const border=(i:number)=>[
   point(at(i*pitch,.04),y),point(at(i*pitch,.14+.21*rng()),y),point(at(i*pitch,.39+.31*rng()),y)
 ]
 let prev=border(0)
 for(let i=0;i<n;i++){
   const next=border(i+1),outer=rough?0xefd3a3:i%3?0xaed188:0xb4cd88
   soil.quad(prev[0],next[0],next[1],prev[1],lip,undefined,[lip,lip,mid,mid])
   soil.quad(prev[1],next[1],next[2],prev[2],mid,undefined,[mid,mid,outer,outer])
   prev=next
   const u=(i+.5)*pitch,base=rough?0xdbb27a:style==='clay'?0xd2af8a:0xd4ceba
   // 88cm 이하의 경계석. 줄눈과 윗면의 가는 빛 띠를 한 묶음으로 그린다.
   const xy=at(u,0)
   p.floor(...point(xy,-.0048),pitch-.012,.179,i%4===0?shade(base,.068):base,yaw)
   stone.floor(...point(at(u,-.074),-.004),pitch-.014,.019,sun(base,.58),yaw)
   stone.floor(...point(at(u,.078),-.004),pitch-.014,.021,shade(base,.29),yaw)
   if(!rough){
     for(let j=0;j<3;j++){
       const [sx,sz]=at(u+pitch*(j-1)/3,-.195)
       p.floor(sx,-.0059,sz,pitch/3-.009,.165,(j+i)%4?0xc39373:0xd2a27e,yaw)
     }
   }
   if(i%3!==2){
     const m=at(u+rng()*.25,.125+.18*rng())
     stone.disk(m[0],y+.0012,m[1],.018+.026*rng(),.018,rough?0xc79e6e:0xe4d4b1,5,yaw+.73)
   }
 }
 stone.stripe(at(0,-.081),at(len,-.081),-.007,rough?.21:.39,rough?0xb28762:0x956f57)
}

// 816동 점자판 앞에서 소나무와 주차장 사이로 휘어지는 폭 1.7m의 보행로.
// 블록과 길찾기 우선 구간은 같은 중심선을 사용한다.
function gardenWalk(a:TownArt){
 const tiles=a.brush(108,-106,'concrete',32)
 const line=new THREE.CatmullRomCurve3([
   [106,-111.65],[106.45,-109.95],[108.54,-107.27],
   [108.99,-105.56],[108.99,-101],[108.99,-97.94]
 ].map(([x,z])=>new THREE.Vector3(x,0,z)))
 const row=(t:number)=>{
   const {x,z}=line.getPointAt(t),dir=line.getTangentAt(t)
   const at=(d:number):V=>[x+dir.z*d,-.0265,z-dir.x*d]
   return {p:[x,z] as Pair,at}
 }
 const n=24
 for(let i=0;i<n;i++){
   const from=row(i/n),to=row((i+1)/n)
   a.walk.preferred.segment(from.p,to.p,.85)
   const band=(left:number,right:number,color:number)=>
     tiles.quad(from.at(left),to.at(left),to.at(right),from.at(right),color)
   band(-.85,-.73,0xc19270)
   band(.73,.85,0xc19270)
   for(let j=0;j<3;j++){
     const u=-.73+1.46*j/3
     band(u,u+1.46/3,[0xead6b5,0xeddbbf,0xecd9b9,0xe5d3b7][(j*3+i*i+j*i)%4])
   }
 }
}

function paving(a:TownArt){
 // 815동 주변. 단지 안길, 현관 접근로와 둥근 모자이크에 경계석을 가로지르지 않는다.
 for(const x of [99,132])for(const side of [-1,1]){
   if(x===99&&side===1)continue // 상가 앞은 입구에서 테라스로 평평하게 연결한다.
   const u=x-side*(x===99?1.32:1.28)
   edge(a,[u,-93.31],[u,-81.91],side)
   if(x===132&&side===1){
     edge(a,[u,-77.75],[u,-69.24],side)
     edge(a,[u,-66.66],[u,-62.87],side)
     a.brush(129,-68,'tile',32).floor(129.28,-.024,-67.95,3.17,2.58,0xead9bc)
   }else edge(a,[u,-77.75],[u,-62.87],side)
 }
 for(const [x,u] of [[101.02,105.26],[107.36,110.63],[112.65,114.97],[116.16,127.34]]){
   edge(a,[x,-59.44],[u,-59.44],1)
 }
 for(const [x,u] of [[101.05,104.06],[108.56,111.66],[114.22,117.61],[120.35,129.92]]){
   edge(a,[x,-62.16],[u,-62.16],-1)
 }
 for(const [x,u] of [[103.16,110.15],[112.46,117.98],[119.43,126.11]])edge(a,[x,-81.21],[u,-81.21],-1)
 for(const [x,u] of [[101.12,107.25],[108.86,126.58],[127.83,129.99]])edge(a,[x,-78.49],[u,-78.49],1)
 edge(a,[103.98,-49.49],[136.29,-49.49],1,'clay')
 // 학교 안에서는 운동장 황토와 구별되는 보행 띠, 서편 교사동 산책길과 텃밭 진입부를 잇는다.
 for(const d of [-1,1]){
   edge(a,[37.38,3.984+d*1.164],[49.38,3.984+d*1.164],d,'sand')
   edge(a,[-50.97,42.119+d*1.696],[-3.02,44+d*1.696],d,'clay')
   edge(a,[-51.91-d*1.693,1.5],[-52.89-d*1.693,39.94],d,'clay')
 }
 edge(a,[6.32,2.6],[6.32,42.21],-1,'sand')
 // 단지 안길 북쪽 경계석은 현관 입구와 이어지는 보행로 앞에서 끊는다.
 gardenWalk(a)
 edge(a,[97.11,-98.23],[108.14,-98.04],-1)
 // 쉼터 동쪽과 텃밭 모퉁이의 끊긴 보도블록을 잇는다.
 a.brush(110,-54,'tile',32).floor(114.86,-.019,-54.08,.54,5.49,0xf0ddbb)
 a.brush(-39,15,'tile',52).floor(-53.41,-.0185,42.63,2.27,2.238,0xecd1ae,.025)
}

// 바늘잎 한 쌍, 그 사이의 봄눈, 뒤편의 진한 솔가지를 하나의 투명 재질에 넣어 공유한다.
function needles(art:TownArt){
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=256
 const c=canvas.getContext('2d')!,rng=random(561137)
 c.lineCap='round'
 c.fillStyle='rgba(243,245,217,.08)'
 c.fillRect(0,0,256,256)
 for(let i=0;i<58;i++){
   const angle=i*2.4,r=Math.sqrt(rng())*83
   const x=128+Math.cos(angle)*r,y=135+Math.sin(angle)*r
   const a=-Math.PI/2+(x-128)*.018+rng()-.5
   c.save();c.translate(x,y);c.rotate(a)
   const tone=146+68*i/57+29*rng()
   c.fillStyle='rgb('+[tone*.68,tone*.78,tone*.72]+')'
   c.beginPath();c.ellipse(9,0,17,9,0,0,TAU);c.fill()
   for(let j=0;j<8;j++){
     const h=20+24*rng(),t=tone+39*rng()
     for(const side of [-1,1]){
       const b=side*(.14+1.11*j/8+rng()*.18)
       c.strokeStyle='rgb('+[t*1.01,t,t*.91]+')'
       c.lineWidth=2.6+2.1*rng()
       c.beginPath();c.moveTo(0,0);c.lineTo(h*Math.cos(b),h*Math.sin(b));c.stroke()
     }
   }
   c.strokeStyle='#fcf6cc';c.lineWidth=3;c.beginPath();c.moveTo(10,0);c.lineTo(28,0);c.stroke()
   c.restore()
 }
 const map=new THREE.CanvasTexture(canvas)
 map.colorSpace=THREE.SRGBColorSpace
 return art.occluder(new THREE.MeshLambertMaterial({map,vertexColors:true,side:THREE.DoubleSide,alphaTest:.41}))
}

// 소나무의 짙은 잎 아랫면, 밝은 새순이 난 윗면. 잔가지 끝의 바늘잎을 안팎으로 겹친다.
function spray(p:Paint,fans:Paint,q:V,r:number,t:number,c:number){
 const [x,y,z]=q
 const top:V=[x-.079*r,y+.32*r,z],bottom:V=[x,y-.17*r,z]
 const edge=(i:number):V=>{
   const a=TAU*i/10,d=r*(i%2?.49:.605)*(.94+.132*Math.cos(i*3+t))
   return point(offset(x,z,Math.cos(a)*d,Math.sin(a)*d*.82,t),y+(.023+.089*Math.sin(i+t))*r)
 }
 let prev=edge(9)
 for(let i=0;i<10;i++){
   const b=edge(i)
   p.tri(top,b,prev,c,[sun(c,.14),i%2?c:shade(c,.071),c])
   p.tri(bottom,prev,b,c,[shade(c,.47),shade(c,.18),shade(c,.12)])
   prev=b
 }
 for(let j=0;j<8;j++){
   const a=t+j*2.39,top=j>=5
   const at=(u:number,v:number)=>{
     const reach=top?.21:.531,h=top?.299:.09
     return point(offset(x,z,r*(reach+v),r*u,a),y+r*(h-.541*v+.054*Math.sin(a)))
   }
   const size=top?.49:.55,color=top?sun(c,.235):j%2?sun(c,.153):sun(c,.051)
   fans.quad(at(-size,-size),at(size,-size),at(size,size),at(-size,size),color)
 }
}

function pine(g:Garden,x:number,z:number,h:number,yaw:number,mat:THREE.Material){
 const art=g.art,p=art.brush(x,z)
 const fans=new Paint(0,true)
 const k=h/4,pt=(u:number,y:number,v:number)=>point(offset(x,z,u*k,v*k,yaw),y*k)
 // 휘어진 적송 줄기에 중간 단면을 두고 수피 조각을 둘러싼다. 같은 자리에 늘 같은 수형이 나온다.
 const rng=random(Math.floor(x*100+z*52)),lean=.15+.193*rng()
 const axis=[pt(0,-.044,0),pt(-lean,.92,.063),pt(.137,1.977,.118),
   pt(.105,2.832,-.092),pt(.49,3.337,-.043),pt(.616,3.764,.01)]
 const r=[.199,.148,.117,.08,.057,.038]
 const stem=new THREE.CatmullRomCurve3(axis.map(v=>new THREE.Vector3(...v)))
 const node=new THREE.Vector3()
 function bark(i:number,t:number,j:number):V{
   stem.getPoint((i+t)/(axis.length-1),node)
   const angle=(j+.121*t)*TAU/9
   const radius=k*(r[i]+(r[i+1]-r[i])*t)*(1+.082*Math.cos(3*angle))
   return [node.x+radius*Math.cos(angle),node.y,node.z+radius*Math.sin(angle)]
 }
 for(let i=0;i<axis.length-1;i++){
   const n=i<2?5:2
   for(let j=0;j<9;j++)for(let l=0;l<n;l++){
     const u=l/n,v=(l+1)/n
     const base=i>1?0x9e5c38:i===1?0x834b31:0x73402a
     const tone=sun(base,rng()*.121)
     p.quad(bark(i,u,j),bark(i,v,j),bark(i,v,j+1),bark(i,u,j+1),tone,
       undefined,[shade(tone,.147),tone,sun(tone,.111),tone])
     if(i<2&&rng()>.36){
       const at=(f:number):V=>{
         const q=bark(i,u+f/n,j+.051+.073*f)
         return [q[0]+.008*k*Math.cos(j*TAU/9),q[1],q[2]+.008*k*Math.sin(j*TAU/9)]
       }
       p.rod(at(.04),at(.891),.016*k,rng()>.51?0x573b2d:0xb4764e,3,.004*k,false)
     }
   }
 }
 for(let i=0;i<5;i++){
   const t=i*TAU/5
   p.rod(pt(-.02,.23,.012),pt(.427*Math.cos(t),-.01,.427*Math.sin(t)),.107*k,0x70442b,5,.046*k)
 }
 const greens=[0x29654d,0x46835b,0x478957,0x52954f,0x599a53,0x639948]
 for(let i=0;i<8;i++){
   const t=i*2.39+rng()*.365,level=i<3?2:i<6?3:4
   const w=(i<3?1.27:i<6?1.041:.625)*(.89+rng()*.21)
   const height=1.898+i*.197+.153*rng()
   const at=(u:number,v:number,y:number)=>pt(.196+u*Math.cos(t)-v*Math.sin(t),y,.018+u*Math.sin(t)+v*Math.cos(t))
   const a=at(w*.67,.097,height-.225),b=at(w,0,height)
   const start=axis[level-1],bend=at(w*.41,.038,(height+start[1]/k)/2-.18)
   p.rod(start,bend,.075*k,0x724432,6,.057*k)
   p.rod(bend,a,.057*k,0x824934,6,.043*k)
   p.rod(a,b,.046*k,0x965935,5,.028*k)
   const width=(.631-.022*i)*k
   spray(p,fans,b,width,t,greens[(i+1)%4])
   for(const side of [-1,1]){
     const c=at(w*.76,side*.37,height+.083)
     p.rod(a,c,.031*k,0x815037,4,.014*k)
     spray(p,fans,c,width*.688,t+.524,greens[i%4+1])
   }
 }
 spray(p,fans,axis[5],.717*k,yaw,greens[4])
 spray(p,fans,pt(.91,3.726,.37),.534*k,yaw+.35,greens[5])
 spray(p,fans,pt(.204,3.587,-.31),.569*k,yaw+.35,greens[3])
 const crown=new THREE.Mesh(fans.build(),mat)
 crown.name='소나무 · 바늘잎'
 art.add(crown)
 art.walk.solid.dot(x,z,.195*k)
 art.shadow(x,z,.88*k,.71*k,yaw)
 art.shadow(x+.68*k,z-1.05*k,2.12*k,1.79*k,yaw,true)
 art.shadow(x+.38*k,z-.68*k,1.625*k,1.223*k,yaw+.87,true)
}

// 흙빛 중심에서 잔디 가장자리까지 너비가 다른 띠로 풀어 준다. 한 덩어리 안의 명암을 정점에서 섞는다.
function bed(g:Garden,x:number,z:number,w:number,d:number,yaw:number,seed:number){
 const rng=random(seed*373+97),a=g.art,earth=a.brush(x,z,'grass',32)
 const at=(t:number,r:number)=>offset(x,z,w*r*Math.cos(t),d*r*Math.sin(t),yaw)
 const y=-.0379+seed%3*.00023
 const ring=(i:number)=>{
   const t=i*TAU/20,shape=1+.06*Math.sin(3*t+seed)+.073*Math.cos(5*t)+.039*Math.sin(9*t)
   return [point(at(t,.53*shape),y),point(at(t,.73*shape),y),point(at(t,shape),y)]
 }
 const soil=0x967349,grass=seed%2?0x789e5c:0x87a659
 let last=ring(19)
 for(let i=0;i<20;i++){
   const current=ring(i),green=i%3?0xaccd87:0xb0cf7f
   earth.tri([x,y,z],current[0],last[0],soil,[0x775438,soil,soil])
   earth.quad(last[0],current[0],current[1],last[1],soil,undefined,[soil,soil,grass,grass])
   earth.quad(last[1],current[1],current[2],last[2],green,undefined,[grass,grass,green,green])
   last=current
 }
 // 낮은 관목·꽃·돌은 기존 계절 재질과 인스턴스를 재사용한다. 장식 자체는 통행을 막지 않는다.
 const count=Math.max(6,Math.round((w+d)*3.3))
 const free=(u:number,v:number)=>!a.walk.preferred.contains(u,v,.3)&&!a.walk.solid.contains(u,v,.178)&&!a.shopPaving.contains(u,v,.15)
 for(let i=0;i<count;i++){
   const t=TAU*(i+rng()*.35)/count
   const [u,v]=at(t,.52+rng()*.231)
   if(!free(u,v))continue
   if((seed+i)%5===0){
     g.rock(u,v,.438+.303*rng(),i%2?'slate':'granite')
     const [bx,bz]=at(t+.24,.72)
     if(free(bx,bz))g.rock(bx,bz,.27+rng()*.16,'river')
   }else if(i%3!==1)g.bush(u,v,.72+rng()*.344,(i+seed)%3!==2)
   else g.place('ferns',u,v,.83+rng()*.43)
   if((i+seed)%4>1)continue
   const type=(seed+Math.floor(i/4))%4
   for(let j=0;j<3;j++){
     const [fx,fz]=at(t+.125*j,.79+rng()*.13)
     if(free(fx,fz))g.bloom(fx,fz,.775+rng()*.303,j===0?2:type)
   }
 }
}

export function landscape(g:Garden){
 const a=g.art
 paving(a)
 // 여유가 있는 가장자리 위주. 북측 입구 두 시설 사이에만 키 큰 나무를 모아 심는다.
 const gardens=[
   // x, z, 화단 반폭·반깊이, 회전, 소나무 높이. 0은 관목만 심는다.
   [99.38,-103.94,2.14,1.87,-.15,3.61],[102.92,-104.58,2.04,1.9,.26,4.65],
   [106.53,-103.31,1.72,1.63,-.25,3.4],[101.8,-102.13,1.49,.873,.12,0],
   [105.02,-101.86,1.17,.72,-.37,0],
   [128.28,-72.52,1.69,1.59,-.27,3.41],[128.77,-64.75,1.34,.83,.14,0],
   [104.88,-85.27,1.74,1.03,-.12,0],[120.33,-84.99,1.76,1.04,.032,0],
   [104.28,-54.05,1.85,.788,1.45,0],[110.43,-48.16,2.016,.973,.083,0],
   [116.36,-48.26,1.98,1.014,-.024,3.24],[118.26,-55.61,1.247,.82,.356,0],
   [45.72,-4.71,1.61,1.42,.19,3.43],[50.35,-8.64,1.62,1.2,-.155,0],
   [50.38,-13.03,2,1.54,.33,3.89],[-54.97,31.53,1.86,.718,1.6,0],
   [-46.34,46.145,1.84,.759,-.012,0],[-33.88,46.834,1.688,.732,.12,0]
 ]
 const pines:Pair[]=[],mat=needles(a)
 breeze(a,[{mat}],true)
 for(const [i,[x,z,w,d,yaw,h]] of gardens.entries()){
   if(h&&g.allowed(x,z,.92,.935)&&!a.shopPaving.contains(x,z,.44)){
     pine(g,x,z,h,i*2.391,mat)
     pines.push([x,z])
   }
   bed(g,x,z,w,d,yaw,i)
 }
 a.root.userData.pineGardens=pines
}
