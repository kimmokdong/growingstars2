import * as T from 'three'
import {p,ray,c,sin,cos,PI,tau,sqrt,max,min,sm,exp,abs,up,group,ramp,pulse,type Plant,type Specimen,type Sprig,type P} from './botanyCraft.ts'
import {pad} from './botanyGarden.ts'

function barrel(s:Plant){
 const b=s.main
 const N=22
 const at=(a:number,t:number)=>{
  const v=t*PI
  return ray(a,(.79+.083*cos(a*N))*sin(v),.74-.94*cos(v))
 }
 b.grid(N*8,37,-1,(u,t)=>{
  const rib=cos(u*tau*N)
  return [at(tau*u,t),c(0x568835).lerp(c(0x9dbc41),.45+.36*rib).multiplyScalar(.66+.36*t+.29*rib)]
 })
 for(let i=0;i<N;i++)for(let j=0;j<11;j++){
  const a=i*tau/N,t=.235+j*.061,v=at(a,t)
  const axis=ray(a,sin(t*PI),-cos(t*PI))
  b.oval(v,p(.052,.036,.048),0xffde94,6,axis)
  for(let n=0;n<8;n++){
   const q=v.clone().addScaledVector(axis,.11+.07*s.random()).addScaledVector(ray(a+1.57),.093*sin(n*tau/8))
   q.y+=.112*cos(n*tau/8)
   b.stick(v,q,.011,0xffca47,.0004,4)
  }
 }
 b.oval(p(0,1.624),p(.34,.087,.34),0xebc465,18)
 const buds=Array.from({length:5},(_,i)=>{
  const [flower,g]=s.part(s.body,ray(i*tau/5,.286,1.61))
  for(let j=0;j<22;j++){
   const a=j*2.399
   flower.leaf(p(),ray(a,.196-.004*j,.155+.004*j),ray(a+1.57),.054,j%2?0xffb900:0xffde46,-.05,'petal',6)
  }
  flower.oval(p(0,.204),p(.043,.027,.043),0xff8427)
  return g
 })
 s.root.userData.pitch=.49
 s.animate=(t,a,w)=>{
  buds.forEach((o,i)=>{
   const open=.22+.78*max(i%2?.6:.2,pulse(a-.41*i,5.2))
   o.scale.set(open,.62+open*.38,open)
  })
  return a<6?'빠른 개화 · 꼭대기 둘레에 노란 꽃이 피어요':'능선을 따라 가시가 모여 있어요'
 }
}

function mimosa(s:Plant){
 const b=s.main
 b.curve([p(),p(-.054,.6),p(.114,1.35),p(.025,2.1)],.05,0x966a49,.022)
 type Fold={arm:T.Group;leaves:Sprig;start:number;rest:Float32Array;last:number}
 const fronds:Fold[]=[]
 for(let j=0;j<4;j++){
  const a=PI*(j%2)+.31*cos(j*4)
  const q=p([-.048,.028,.103,.086][j],.65+j*.316)
  const pivot=group(s.body,q)
  pivot.rotation.set(.44,-a,0,'XYZ')
  const [branch,arm]=s.part(pivot)
  const joint=p(.326,.11)
  branch.stick(p(),joint,.022,0x94a547,.013)
  const [leaf]=s.part(arm,joint)
  for(let row=0;row<3;row++){
   const a1=(row-1)*.82
   const axis=ray(a1,.842,.136)
   branch.stick(joint,axis.clone().add(joint),.015,0x85b634,.004)
   for(let n=0;n<11;n++)for(const side of [-1,1]){
    const o=axis.clone().multiplyScalar(.116+.079*n)
    const wide=ray(a1+side*PI/2,.171*(1-.23*n/11),.027).addScaledVector(axis,.053)
    leaf.leaf(o,wide,axis,.033,n%2?0x57ab46:0x418c38,.021,'round',5)
   }
  }
  fronds.push({arm,leaves:leaf,start:j*.135,rest:new Float32Array(),last:0})
 }
 for(const q of [p(-.23,1.93,.12),p(.28,2.12,-.03)]){
  b.stick(p(.05,1.58),q,.022,0x79a539)
  b.oval(q,p(.123,.12,.12),0xe6579c,13)
  for(let j=0;j<121;j++){
   const h=j/60-1,end=q.clone().add(ray(2.4*j,sqrt(1-h*h),h).multiplyScalar(.195+.04*s.random()))
   b.stick(q,end,.007,0xff79af,.0031,4)
   b.oval(end,p(.012,.011,.012),0xffddce,5)
  }
 }
 s.root.userData.pitch=.42
 s.animate=(t,a,w)=>{
  for(const f of fronds){
   const k=ramp(a,f.start,1.1)*(1-ramp(a,4+f.start,3.65))
   f.arm.rotation.z=.12+.031*w-k*.84
   if(f.last===k)continue
   f.last=k
   const geo=f.leaves.mesh!.geometry
   const buf=geo.getAttribute('position')
   if(!f.rest.length)f.rest=new Float32Array(buf.array)
   // 3개 깃꼴 축의 잎 끝에서 중심으로 접어 들어간다. 잎마다 3 × 6 꼭짓점.
   for(let i=0;i<buf.count;i+=18){
    const row=Math.floor(i/(18*22)),pair=Math.floor(i/36)%11
    const angle=(row-1)*.82
    const u=cos(angle),v=sin(angle)
    const ang=(i/18%2?1:-1)*1.34*sm(k*1.61-.055*(10-pair))
    for(let m=i;m<i+18;m++){
     const x=f.rest[m*3],y=f.rest[m*3+1],z=f.rest[m*3+2]
     const d=z*u-x*v,lift=(y-f.rest[i*3+1])
     const len=d*cos(ang)-lift*sin(ang)-d
     buf.setXYZ(m,x-v*len,y+d*sin(ang)+lift*(cos(ang)-1),z+u*len)
    }
   }
   buf.needsUpdate=true;geo.computeVertexNormals()
  }
  return a<1.52?'작은 잎이 끝에서부터 차례로 접혀요':a<4?'잎자루가 아래로 처졌어요':a<8.1?'시간을 앞당겨 잎이 다시 펼쳐져요':'작은 잎들이 서로 마주 보고 있어요'
 }
}

function flytrap(s:Plant){
 const b=s.main
 const jaws:{obj:T.Group;side:number;delay:number}[]=[]
 for(let j=0;j<6;j++){
  const a=1.58+j*tau/6,show=j===0
  const center=ray(a,show?.67:.74,show?1.05:.31+.23*(j%3))
  b.leaf(p(),center,ray(a+PI/2),.171,0x78bd3d,.061,'leaf',11)
  const frame=group(s.body,center)
  frame.rotation.set(show?.76:.42,PI/2-a,.12*sin(a),'YXZ')
  frame.scale.setScalar(show?1:.51)
  b.oval(center,p(.08,.06,.075),0x46792d)
  for(const side of [-1,1]){
   const [jaw,obj]=s.part(frame)
   jaws.push({obj,side,delay:show?0:j*.13})
   const position=(u:number,t:number)=>{
    const a=u*PI
    return p(cos(a)*.594,.153*t*t*sin(a)-.11*sin(a)*sin(t*PI),side*.473*t*sin(a))
   }
   jaw.grid(30,12,0,(u,t)=>[position(u,t),c(0xc92e48).lerp(c(0xbdde44),sm((t-.76)*5)).multiplyScalar(.69+.32*sin(u*PI)+.09*cos(u*31))])
   for(let n=0;n<17;n++){
    const f=(n+.5+(side===1?.22:-.22))/17
    const q=position(f,1)
    const tip=q.clone().add(p(.078*cos(f*PI),.206,.102*side*sin(f*PI)))
    jaw.stick(q,tip,.014,0xbdde4e,.001,5)
   }
   for(const u of [.32,.5,.68]){
    const q=position(u,u===.5?.276:.49)
    jaw.stick(q,q.clone().add(p(.016,.139,-side*.027)),.012,0x72232a,.003,5)
   }
  }
 }
 let first=-1e9
 s.trigger=t=>{
  if(t-s.start<4.9)return
  if(t-first<=20&&t-first>.08){s.start=t;first=-1e9}
  else first=t
 }
 s.root.userData.pitch=.26
 s.animate=(t,a,w)=>{
  const clamped=ramp(a,0,.23)*(1-ramp(a,3.1,1.81))
  for(const jaw of jaws){
   const k=jaw.delay?.22+jaw.delay*.31:.17+clamped*1.02
   jaw.obj.rotation.x=-jaw.side*k
  }
  return a<.28?'덫이 빠르게 닫혀요':a<3.1?'가장자리 가시가 교차했어요':a<4.91?'시간을 앞당겨 덫을 다시 열어요':t-first<20?'첫 자극을 기억해요 · 한 번 더 톡':'안쪽의 짧은 감각털을 두 번 건드려 보세요'
 }
}

function pitcher(s:Plant){
 const b=s.main
 b.curve([p(-.6,0,-.34),p(-.65,1.33,-.48),p(-.43,2.32,-.38),p(-.21,2.84,-.19)],.067,0x66833b,.026)
 for(let i=0;i<9;i++){
  const a=2.4*i
  b.leaf(p(-.55,.47+.24*i,-.32),ray(a,.79,.12),ray(a+PI/2),.18,0x66a542,.27,'leaf',12)
 }
 const base=p(.12,.47,.21)
 b.leaf(p(-.33,2.36,-.36),p(1.26,-.29,.35),p(0,0,1),.246,0x4e8b3d,.52,'leaf',16)
 b.curve([p(.93,2.07,-.01),p(1.06,1.43,.01),p(.91,.62,.05),p(.43,.43,.23),base],.027,0x94a33e,.022,25)
 const rim=(a:number)=>p(.46*cos(a),1.42-.171*sin(a),.38*sin(a))
 const [cup,mug]=s.part(s.body,base)
 cup.grid(58,37,2,(u,t)=>{
  const a=tau*u,r=(.42-.117*exp(-((t-.55)**2)*30))*(.24+.76*sm(t*6))
  const q=ray(a,r,t*1.42-.171*sin(a)*t*t)
  return [q,c(0xf59954).lerp(c(0xc9d95d),.46+.34*cos(t*4.55))]
 })
 for(let i=0;i<76;i++){
  const q=rim(tau*i/76),end=rim(tau*(i+1)/76)
  cup.stick(q,end,.069,i%3?0xa4142c:0xe9473e,.068,9)
  cup.oval(q,p(.071,.077,.066),i%3?0xa4142c:0xfe7851,6)
 }
 cup.grid(43,8,-1,(u,t)=>[rim(tau*u).multiply(p(.88-.22*t,1,.88-.22*t)).add(p(0,-.63*t)),c(0x8f2634).multiplyScalar(.81-.74*t)])
 cup.oval(p(0,.813),p(.293,.026,.276),0x7d5728,24)
 cup.leaf(p(0,1.51,-.39),p(.02,.672,.363),p(1),.376,0xb74538,.161,'round',14)
 for(const side of [-1,1])for(let i=0;i<16;i++){
  const t=.15+i*.046
  const a=PI/2+side*.46
  const r=.409-.117*exp(-((t-.55)**2)*30)
  cup.stick(ray(a,r,t*1.42-.16*t*t),ray(a,r+.087,t*1.42-.16*t*t+.021),.017,0xbd5951,.003)
 }
 const [debris,grain]=s.part(mug)
 debris.oval(p(),p(.036,.033,.042),0x58391e,10)
 s.root.userData.pitch=.41
 s.animate=(t,a,w)=>{
  mug.rotation.z=.027*w
  grain.visible=a<2.81
  grain.position.set(.27-.18*ramp(a,0,1.52),1.58-.23*ramp(a,0,.53)-.61*ramp(a,1.12,.67),.31-.21*ramp(a,.41,1.34))
  grain.scale.setScalar(1-ramp(a,1.61,1.2))
  return a<1.2?'작은 알갱이가 젖은 가장자리를 미끄러져요':a<3?'알갱이가 빠져도 뚜껑은 그대로예요':'줄무늬 테두리 아래로 통 안을 들여다보세요'
 }
}

function victoria(s:Plant){
 const b=s.main
 b.stick(p(.25,-1.06,.14),p(),.068,0x723327)
 const [leaf,g]=s.part()
 pad(leaf,p(),1.22,'victoria')
 for(let j=0;j<75;j++){
  const q=ray(j*2.4,1.18*sqrt(j/75),.01)
  leaf.oval(q,p(.014,.004,.013),j%2?0x447547:0x719959,5)
 }
 s.root.userData.pitch=.52
 s.animate=(t,a,w)=>{
  const f=ramp(a,0,1.29)*(1-ramp(a,5.9,1.5))
  // 관찰용 단면 시연. 부표처럼 떠 있는 잎 자체가 뒤집히는 생태 행동은 아니다.
  g.rotation.x=.026*w+PI*.924*f
  g.position.y=.032+.48*f
  return f>.2?'모형을 돌려 잎 뒷면의 가시와 그물맥을 살펴봐요':'수면 위로 일어선 잎 가장자리를 보세요'
 }
}

function rafflesia(s:Plant){
 const b=s.main
 s.body.rotation.x=.39
 s.body.position.y+=.18
 b.curve([p(-1.24,-.24),p(-.69,.145,-.14),p(.19,.06,-.06),p(.77,.12,-.36),p(1.29,-.11,-.73)],.188,0x6d422b,.089,26,13)
 for(let j=0;j<9;j++)b.leaf(p(),ray(j*.697,.72,.21),ray(j*.697+1.57),.244,0x692d20,.05,'round')
 const [core,center]=s.part(s.body,p(0,.123))
 core.grid(64,13,-1,(u,t)=>{
  const r=.33+.156*sin(PI*t)
  return [ray(tau*u,r,.53*t),c(0x9d2813).multiplyScalar(.52+t*.61)]
 })
 core.grid(64,8,-1,(u,t)=>[ray(tau*u,.171+.294*t,.53-.087*t*t),c(0xb73922).multiplyScalar(.8+.3*sin(37*tau*u))])
 core.oval(p(0,.197),p(.344,.14,.344),0x3e1109,19)
 for(let i=0;i<19;i++){
  const a=ray(2.4*i,.14*sqrt(i/19),.29)
  core.stick(a,a.clone().add(p(0,.109)),.031,0xde8b38,.012)
 }
 for(let i=0;i<61;i++){
  const q=ray(i*2.4,.18+.16*(i%5)/5,.535-.034*(i%5)/5)
  core.oval(q,p(.019,.012,.017),0xffba74,5)
 }
 const lobes=Array.from({length:5},(_,j)=>{
  const a=tau*j/5
  const wrap=group(s.body,ray(a,.23,.36))
  wrap.rotation.y=-a
  const [lobe,o]=s.part(wrap)
  const at=(u:number,t:number)=>p(t*.943,.181*sin(PI*t)-.097*t+.065*u*u+.027*cos(19*u)*t,u*.564*sin(PI*t**1.4)**.49)
  lobe.grid(22,18,1,(u,t)=>[at(u*2-1,t),c(j%2?0xd54d30:0xc13e28).multiplyScalar(.54+t*.72)])
  for(let i=0;i<81;i++){
   const u=(s.random()-.5)*1.79,t=.17+.77*s.random(),r=.009+.027*s.random()
   lobe.oval(at(u,t),p(.96,.48,1.08).multiplyScalar(r),i%3?0xffba7b:0xfba461,6)
  }
  return o
 })
 s.root.userData.pitch=.67
 s.animate=(t,a,w)=>{
  const f=min(1,ramp(a,0,.72)*(1-ramp(a,1.21,3.66)))
  lobes.forEach((o,i)=>{o.rotation.z=sm(f+.16*sin(i*2)*f)*1.78})
  center.scale.setScalar(1-.41*f)
  return a<1.28?'시간을 돌려 봉오리를 살펴봐요':a<5?'빠른 개화 · 다섯 갈래가 밖으로 벌어져요':'밝은 반점이 있는 꽃이 숙주 덩굴에서 자라요'
 }
}

export const sensory:Specimen[]=[
 {bed:'sand',center:.94,radius:1.09,grow:barrel},
 {bed:'moss',center:1.43,radius:1.21,grow:mimosa},
 {bed:'bog',center:.81,radius:1.07,grow:flytrap}
]
export const tropics:Specimen[]=[
 {bed:'moss',center:1.52,radius:1.33,grow:pitcher},
 {bed:'pool',center:.08,radius:1.36,grow:victoria},
 {bed:'moss',center:.36,radius:1.28,grow:rafflesia}
]
