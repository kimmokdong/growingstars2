import * as T from 'three'
import {p,ray,c,sin,cos,PI,tau,sqrt,max,min,sm,exp,abs,up,group,ramp,pulse,type Plant,type Specimen,type Sprig,type P} from './botanyCraft.ts'

function bean(s:Plant){
 const b=s.main
 const stalk=(t:number)=>p(-.51+.112*cos(t*13),2.48*t,-.31+.11*sin(t*13))
 b.stick(p(-.51,0,-.31),p(-.51,2.66,-.31),.051,0xaa6a36)
 b.curve(Array.from({length:20},(_,i)=>stalk(i/19)),.031,0x6b932c,.018,42)
 for(let i=0;i<5;i++){
  const o=stalk(.26+.17*i),a=i*2.42,d=o.clone().add(ray(a,.27,.13))
  b.stick(o,d,.018,0x649034)
  for(let j=-1;j<=1;j++){
   const u=a+j*1.34
   b.leaf(d,ray(u,j?.48:.61,.105),ray(u+1.57),.221,i%2?0x449134:0x76ac33,.18,'heart',11)
  }
 }
 for(let i=0;i<2;i++){
  const base=stalk(.89-i*.17)
  const o=p(i?.46:-.52,base.y-.015,.24)
  b.curve([base,base.clone().lerp(o,.5).add(p(0,.12)),o],.023,0x74952e)
  // 씨마다 둥글게 솟는 꼬투리와 양옆의 봉합선
  b.grid(16,65,0,(u,t)=>{
   const a=tau*u,l=(.097+.018*cos(t*39))*sin(t*PI)**.38
   return [p(.124*sin(t*PI)+.047*t+cos(a)*l,-1.04*t,sin(a)*l*.66).add(o),c(0x92bc36).multiplyScalar(.72+.35*sin(u*PI)+.16*cos(a*2))]
  })
 }
 const [young,sprout]=s.part(s.body,p(.39,0,.54))
 young.curve([p(),p(.08,.39),p(.03,.82),p(.21,1.15)],.042,0x96c551,.026)
 const cotyledons=[-1,1].map(side=>{
  const [bud,g]=s.part(sprout,p(.052,.67))
  bud.oval(p(side*.16,.032),p(.195,.115,.081),side<0?0xd6dd77:0xcdce56,16)
  return {g,side}
 })
 const [pair,leaves]=s.part(sprout,p(.16,1.075))
 for(const d of [-1,1])pair.leaf(p(),p(d*.446,.16),p(0,.45,1),.196,0x74ae33,.129,'heart',11)
 s.animate=(t,a,w)=>{
  const grow=a<5?max(1-ramp(a,0,.49),ramp(a,.55,2.7)):1
  sprout.scale.set(.56+.44*grow,.11+.89*grow,.7+.3*grow)
  for(const {g,side} of cotyledons)g.rotation.z=side*(1.28*(1-sm((grow-.24)/.47))-.2)
  leaves.scale.setScalar(max(.01,sm((grow-.6)/.4)))
  sprout.rotation.z=.036*w
  return a<1.9?'빠른 성장 · 굽은 줄기가 두 떡잎을 들어 올려요':a<4?'빠른 성장 · 떡잎 사이에서 본잎이 나와요':'새싹과 꼬투리를 함께 찾아보세요'
 }
}

export function berryLeaf(part:Sprig,a:number,h:number,k:number){
  const q=ray(a,.53*k,h*k)
  part.curve([p(),q.clone().multiplyScalar(.65),q],.018*k,0x7c9a32)
  for(let i=-1;i<=1;i++){
   const angle=a+i*1.31
   part.leaf(q,ray(angle,k*(i?.48:.59),.172*k),ray(angle+1.57,.85,.31),.2*k,i?0x379b4b:0x579c31,.105*k,'saw',22)
  }
}

export function fruit(b:Sprig,x:number,y:number,z:number,k:number,red:number){
  const center=p(x,y,z)
  const top=center.clone().add(p(0,.75*k))
  b.curve([p(),p(x*.38,y+.39,z*.39),p(x,y+.82*k,z-.21),top],.017,0x689d29)
  const point=(a:number,t:number,r=0)=>{
   const radius=k*((.69+.19*cos(t*PI))*sin(PI*t)**.66+r)
   return center.clone().add(ray(a,radius,k*(.85-1.96*t)))
  }
  b.grid(66,37,-1,(u,t)=>{
   const dimple=(.5+.5*cos(u*tau*11+t*23))**4*(.5+.5*cos(t*PI*16))**4
   return [point(tau*u,t,-.05*dimple),c(red).multiplyScalar(.58+.5*sin(t*PI)-.22*dimple)]
  })
  for(let i=1;i<8;i++)for(let j=0;j<11;j++){
   const a=(tau*j-i/8*23)/11
   b.oval(point(a,i/8,-.007),p(.027,.054,.027).multiplyScalar(k),0xffd667,6)
  }
  for(let i=0;i<7;i++)b.leaf(top,ray(i*.898,k*.78,.016),ray(i*.898+1.57),k*.145,0x549728,k*.16,'leaf')
}

function strawberry(s:Plant){
 const b=s.main
 const leaf=berryLeaf
 for(let j=0;j<6;j++)leaf(b,j*2.4,.5+j*.11,1)
 for(const [x,y,z,k,red] of [[-.29,.78,.52,.41,0xec1e26],[.36,.95,.51,.32,0xff571f],[.66,1.31,.08,.239,0xe7e676]]){
  fruit(b,x,y,z,k,red)
 }
 const flower=p(-.53,1.37,.1)
 b.curve([p(),p(-.25,1.23),flower],.018,0x6a983a)
 b.bloom(flower,p(-.21,.64,.85),.31,5,0xfff9fa,0xf8ac0e,.47)
 const [runner,shoot]=s.part(s.body,p(0,.09,.25))
 runner.curve([p(),p(.39,.31,.33),p(.71,.08,.399),p(1,-.061,.3)],.015,0xcc6d4a)
 const [child,young]=s.part(shoot,p(.96,-.065,.31))
 for(let j=0;j<3;j++)leaf(child,j*2.4,.8,.45)
 for(let j=0;j<5;j++)child.stick(p(),ray(j*2.4,.11,-.23),.014,0xeed494,.003)
 s.animate=(t,a,w)=>{
  const grow=max(1-ramp(a,0,.36),ramp(a,.35,2.31))
  shoot.scale.set(.02+.98*grow,.5+.5*grow,.1+.9*grow)
  young.scale.setScalar(max(.01,1-ramp(a,0,.39),ramp(a,2.17,1.91)))
  young.rotation.z=w*.071
  return a<2.6?'빠른 성장 · 기는줄기가 땅을 따라 뻗어요':a<5?'마디에 뿌리가 나고 새 포기가 생겨요':'빨간 딸기 옆의 작은 새 포기를 찾아보세요'
 }
}

function tomato(s:Plant){
 const b=s.main
 b.stick(p(-.33,0,-.37),p(-.32,2.87,-.37),.051,0xb77c3f,.054,12)
 b.curve([p(),p(-.21,.45,-.27),p(-.23,1.47,-.27),p(-.13,2.27,-.34),p(-.37,2.71,-.19)],.061,0x6c9428,.024,23)
 for(let i=0;i<6;i++){
  const base=p(-.22,.38+.39*i,-.21),a=PI*(i%2)+.31*cos(i*2)
  const at=(t:number)=>base.clone().add(ray(a,t*.78,.27*sin(t*PI)+.16*t))
  b.curve([at(0),at(.51),at(1)],.021,0x658d32,.009)
  for(let j=0;j<5;j++){
   const ang=a+(j===4?0:j%2?1.27:-1.27)
   b.leaf(at(.36+j*.14),ray(ang,.351,-.05),ray(ang+1.57,.81,.45),.103,0x4b8a2f,.081,'lobed',18)
  }
 }
 const tip=(t:number)=>p(.46-.331*t,1.97-1.22*t,.31+.42*t)
 b.curve([p(-.17,1.92,-.25),p(.31,2.22),tip(0),tip(.45),tip(1)],.029,0x679637,.018)
 const fruits=Array.from({length:6},(_,i)=>{
  const from=tip(i*.158),q=from.clone().add(p(i%2?.234:-.254,-.135,.037))
  b.curve([from,q.clone().add(p(0,.091)),q],.021,0x5c8b32)
  const [tom,obj]=s.part(s.body,q)
  tom.oval(p(0,-.205),p(.236,.231,.233),0xffffff,22)
  const [star,sepals]=s.part(s.body,q)
  for(let j=0;j<5;j++)star.leaf(p(),ray(j*tau/5,.182,-.057),ray(j*tau/5+1.57),.036,0x41702e,.041,'leaf')
  return {tom,obj,sepals}
 })
 for(let i=0;i<3;i++){
  const o=p(-.23+i*.33,2.52+.26*sin(i*3.9),.12)
  b.curve([p(-.21,2.21,-.29),o.clone().add(p(-.11,.03,-.16)),o],.022,0x739423,.01)
  b.bloom(o,p(0,.3,1),.219,5,0xffe133,0xff9a23,.19)
 }
 s.animate=(t,a,w)=>{
  fruits.forEach(({tom,obj,sepals},i)=>{
   const k=a>7.6?1-.21*i:ramp(a,.28+i*.6,2.75)
   const ripe=c(0x9fc842).lerp(c(0xffa62b),sm(k*2)).lerp(c(0xf2230f),sm((k-.5)*2))
   tom.mesh!.material.color.copy(ripe)
   obj.scale.setScalar(.47+.53*sm(k*1.56));sepals.scale.copy(obj.scale)
  })
  return a<7.5?'시간을 빨리 돌려요 · 송이 위쪽부터 익어요':'노란 별 모양 꽃과 여러 빛깔 열매가 보여요'
 }
}

function cattail(s:Plant){
 const b=s.main
 for(let i=0;i<14;i++){
  const a=i*2.4
  b.leaf(ray(a,.19,-.51),ray(a,.43+s.random()*.62,1.57+s.random()*1.19),ray(a+1.57),.074,i%2?0x879c35:0x417c3d,.127,'leaf',15)
 }
 const stalks=[p(-.4,1.43),p(.21,1.77,.29),p(.57,1.12,-.29)]
 for(const q of stalks){
  b.stick(p(0,-.43),q,.039,0x7f993e,.029)
  b.stick(q,q.clone().add(p(0,1.04)),.031,0xa4864e,.012)
  b.grid(24,24,3,(u,t)=>[q.clone().add(ray(u*tau,.122*sin(PI*t)**.114,.86*t)),c(0x8c4725).multiplyScalar(.82+.19*s.random())])
  for(let j=0;j<153;j++){
   const a=2.4*j,d=(j+.5)/153
   const o=q.clone().add(ray(a,.11*sin(PI*d)**.114,.86*d))
   b.stick(o,o.clone().add(ray(a,.023,.018)),.0087,j%3?0x9d5d37:0x71391b,.0024,3)
  }
 }
 const fluff=Array.from({length:19},(_,i)=>{
  const origin=stalks[1].clone().add(ray(i*2.4,.12,.72-.017*i))
  const [hairs,obj]=s.part(s.body,origin)
  hairs.oval(p(),p(.016,.024,.017),0xaa6b41,6)
  for(let j=0;j<25;j++)hairs.stick(p(),ray(j*2.4,.084*s.random(),.127*s.random()),.004,0xffefcc,.001,3)
  return {origin,obj,d:ray(i*.74,.95,1.04+s.random()*.51)}
 })
 s.animate=(t,a,w)=>{
  const g=pulse(a,5)
  fluff.forEach(({obj,d,origin},i)=>{
   const k=ramp(a,i*.099,2.58)
   obj.scale.setScalar((.31+.69*g)*(1-.98*k*(1-g)))
   obj.position.copy(origin).addScaledVector(d,k*g).add(p(k*g*.41*sin(t+i),0,.04))
   obj.rotation.z=w+sin(i+.75*t)*.34
  })
  s.body.rotation.z=.03*w
  return a<5?'갈색 이삭에서 하얀 솜털이 풀려나요':'갈색 이삭 끝의 솜털을 살펴보세요'
 }
}

// 연꽃의 방패꼴 잎, 갈라진 수련 잎, 위로 말린 빅토리아수련 테두리
export function pad(b:Sprig,q:P,r:number,kind:'lotus'|'lily'|'victoria'){
 const rim=kind==='victoria',lotus=kind==='lotus'
 const at=(u:number,t:number)=>{
  const a=kind==='lily'?.19+u*(tau-.38)+1.29:u*tau
  const h=lotus?.16*t*t+.044*sin(8*a)*t*t:rim?.15*sm((t-.94)/.06):.019*sin(6*a)*t
  return ray(a,r*(rim?min(t/.94,1):t),h*r).add(q)
 }
 b.grid(84,23,-1,(u,t)=>{
  const tone=c(lotus?0x328b66:0x549646).lerp(c(0x9bbe56),.29+.16*sin(19*u*tau))
  if(rim&&t>.94)tone.lerp(c(0xab4735),.69)
  return [at(u,t),tone.multiplyScalar(1.08-.16*t)]
 })
 for(let j=0;j<20;j++){
  const u=j/20
  for(let n=1;n<=7;n++){
   const a=at(u,(n-1)*.133),d=at(u,n*.133)
   if(rim){
    const k=.041*r
    a.y-=k;d.y-=k
    b.stick(a,d,(.04-n*.0025)*r,0x9c392c)
    b.stick(d,at((j+1)/20,n*.133).add(p(0,-k)),.011*r,0xbc5949)
    b.stick(d,d.clone().add(p(0,-.074*r)),.016,0x762c1b,.001)
   }else{
    a.y+=.003;d.y+=.003
    b.stick(a,d,.006*r,0xb1d374,.003*r,4)
   }
  }
 }
}
function lotus(s:Plant){
 const b=s.main
 const leaf=p(-.19,.672,.31)
 b.stick(p(0,-.52),leaf,.044,0x7ca749)
 pad(b,leaf,.89,'lotus')
 pad(b,p(.41,.019,-.58),.58,'lotus')
 const q=p(.16,1.41,-.12)
 b.curve([p(.1,-.59),p(.48,.95,-.15),q],.05,0x54944f,.044)
 for(let i=0;i<20;i++){
  const a=i*2.399
  b.leaf(q,ray(a,.79-.021*i,.28+.021*i),ray(a+1.57),.179,0xff83a2+i%3*0x1410,-.127,'petal',12)
 }
 b.oval(q.clone().add(p(0,.32)),p(.184,.12,.184),0xf4bd2b,22)
 for(let i=0;i<19;i++)b.oval(q.clone().add(ray(2.4*i,.142*sqrt(i/19),.42-.002*i)),p(.024,.016,.024),0x898434,6)
 const [bead,obj]=s.part(s.body,leaf)
 bead.oval(p(),p(.089,.081,.089),0x64d6fd,16)
 bead.oval(p(.017,.061,.044),p(.029,.016,.023),0xfbffff,7)
 s.root.userData.pitch=.52
 let side=1
 s.trigger=t=>{side*=-1;s.start=t}
 s.animate=(t,a,w)=>{
  const f=ramp(a,0,4.1),r=.071+.69*exp(-f*2.6)*(1-f)
  const u=side*(f*10+.5)
  obj.position.copy(leaf).add(ray(u,r,.081+.142*r*r+.049*sin(8*u)*r*r))
  return a<4?'물방울이 잎 위를 미끄러져요':'잎 표면에서 물이 동그랗게 뭉쳐요'
 }
}
function lily(s:Plant){
 const b=s.main
 for(const q of [p(-.56,.08,.29),p(.37,.052,-.54),p(.63,.033,.42)])pad(b,q,.54,'lily')
 const q=p(.04,.14,.035)
 b.stick(p(.02,-.49),q,.048,0x727f2c)
 const petals=Array.from({length:13},(_,i)=>{
  const angle=i*2.4
  const wrap=group(s.body,q);wrap.rotation.y=-angle
  const [flower,g]=s.part(wrap)
  flower.leaf(p(),p(.69-i*.016),p(0,0,1),.146,i%2?0xfffaf0:0xfff3df,-.071,'petal',11)
  return g
 })
 for(let i=0;i<50;i++){
  const tip=ray(i*2.4,.172*sqrt(i/50),.32-.002*i).add(q)
  b.stick(q,tip,.013,0xf4ae18,.01);b.oval(tip,p(.018,.054,.018),0xffd129,6)
 }
 let target=0,from=0,fold=0
 s.root.userData.pitch=.56
 s.trigger=t=>{from=fold;target=1-target;s.start=t}
 s.animate=(t,a)=>{
  fold=from+(target-from)*ramp(a,0,2.55)
  petals.forEach((o,i)=>{o.rotation.z=.24+.038*i+(1.41-.24-.038*i)*fold})
  return a<2.6?(target?'저녁 · 꽃잎이 오므라들어요':'아침 · 꽃잎이 열려요'):target?'밤에 닫힌 꽃':'낮에 열린 꽃과 물에 뜬 잎'
 }
}
export const vegetable:Specimen[]=[
 {bed:'farm',center:1.32,radius:1.38,grow:bean},
 {bed:'farm',center:.86,radius:1.06,grow:strawberry},
 {bed:'farm',center:1.43,radius:1.35,grow:tomato}
]
export const pond:Specimen[]=[
 {bed:'pond',center:1.73,radius:1.29,grow:cattail},
 {bed:'pond',center:1.02,radius:1.22,grow:lotus},
 {bed:'pond',center:.34,radius:1.12,grow:lily}
]
