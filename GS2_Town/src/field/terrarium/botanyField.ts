import {p,ray,c,sin,cos,PI,tau,sqrt,max,min,sm,exp,abs,up,group,ramp,pulse,type Plant,type Specimen,type Sprig,type P} from './botanyCraft.ts'

function dandelion(s:Plant){
 const b=s.main,h=p(.19,1.9,.09),flower=p(-.47,1.21,.28)
 b.curve([p(),p(-.04,.95,-.15),h],.054,0x8da73a,.038)
 b.curve([p(),p(-.36,.51,.17),flower],.041,0x739334,.032)
 for(let i=0;i<14;i++)b.leaf(p(),ray(i*2.4,.79+s.random()*.53,s.random()*.42),ray(i*2.4+1.57),.14,i%2?0x91bc39:0x598e2e,.15,'lobed',30)
 for(let i=0;i<84;i++){
  const a=i*2.39996,t=i/84
  b.leaf(flower,ray(a,.44-.31*t,.13+.16*t+.13*sin(a)),ray(a+PI/2),.043,i%3?0xffd619:0xffb009,.034,'petal',6)
 }
 b.oval(h,p(.108,.108,.108),0xbaa567)
 const seeds=Array.from({length:12},()=>s.part(s.body,h))
 for(let j=0;j<121;j++){
  const u=j/121,angle=j*2.39996
  const d=ray(angle,sqrt(1-(1-1.88*u)**2),1-1.88*u)
  const start=d.clone().multiplyScalar(.103),end=d.clone().multiplyScalar(.444)
  const base=j<12?seeds[j][0]:b
  if(j>=12){start.add(h);end.add(h)}
  base.stick(start,end,.004,0xebdeb8,.002,3)
  base.oval(start.clone().addScaledVector(d,.032),p(.013,.049,.013),0x885532,5,d)
  const side=p().crossVectors(d,up).normalize(),front=d.clone().cross(side)
  for(let i=0;i<11;i++){
   const a=tau*i/11
   const tip=end.clone().addScaledVector(d,.112).addScaledVector(side,.112*cos(a)).addScaledVector(front,.112*sin(a))
   base.stick(end,tip,.0048,i%3?0xfffbee:0xfef6de,.0016,3)
  }
 }
 let gust=1
 s.trigger=t=>{s.start=t;gust=.6+s.random()*.7}
 s.animate=(t,age,wind)=>{
  s.body.rotation.z=wind*.043-.11*pulse(age,3)
  for(let j=0;j<12;j++){
   const obj=seeds[j][1],a=max(0,age-j*.125),hike=min(1,a/4)
   const f=a<4.2?hike:0
   obj.position.copy(h).add(p(gust*2.56*f+.2*f*sin(a*1.56+j),f*(1.4+.48*sin(a*2+j)),f*.4*sin(j*.76)))
   obj.rotation.z=.53*sin(a*3+j)*f;obj.scale.setScalar(a<4.2?1-sm((a-3.2)/.8):sm((a-4.2)/.47))
  }
  return age<5.4?'갓털 아래 작은 열매가 날아가요':'둥근 갓털 사이로 가느다란 자루가 보여요'
 }
}

function clover(s:Plant){
 const b=s.main,featured=group(s.body,p(.21,.98,.58))
 for(let j=0;j<10;j++){
  const n=j===0?4:3,a=2.4*j,at=j?ray(a,.57+s.random()*.31,.35+s.random()*.44):featured.position
  b.curve([p(),at.clone().multiplyScalar(.54).add(p(0,.12)),at],.023,0x629632,.015)
  const leaf=j?b:s.part(featured)[0]
  for(let i=0;i<n;i++){
   const angle=i*tau/n+a+.37,r=j?.34:.484
   const origin=j?at:p()
   const side=ray(angle+1.57)
   const d=ray(angle,r,.084-.18*sin(angle))
   leaf.grid(10,9,0,(u,t)=>{
    const w=(2*u-1),k=sin(PI*t**1.38)**.43
    const q=origin.clone().addScaledVector(d,t).addScaledVector(side,w*r*.46*k)
    q.y+=.053*sin(t*PI)+.07*w*w*k
    const hue=c(i%2?0x39973f:0x589c2c).lerp(c(0xe3f8c1),.84*exp(-((t-.61+abs(w)*.19)**2)*180))
    return [q,hue.multiplyScalar(.65+t*.48)]
   })
  }
 }
 for(const [x,h,z,r] of [[-.23,1.59,-.07,.32],[.51,1.29,-.31,.23],[-.7,1.11,.14,.175]]){
  const q=p(x,h,z)
  b.curve([p(),p(x*.88,h*.55,z*.7),q],.024,0x789831,.017)
  for(let i=0;i<41;i++){
   const y=1-1.64*i/40,d=ray(i*2.4,sqrt(1-y*y),y)
   const base=q.clone().addScaledVector(d,r*.34)
   b.oval(base.clone().addScaledVector(d,.27*r),p(.117,.28,.117).multiplyScalar(r),0xeeb8b1,6,d)
   b.oval(base.clone().addScaledVector(d,.57*r),p(.149,.348,.126).multiplyScalar(r),i>32?0xded4b4:0xfffae8,7,d)
  }
 }
 s.animate=(t,age,w)=>{
  const show=pulse(age)
  s.body.rotation.z=.035*w
  featured.scale.setScalar(1+.24*show);featured.rotation.x=.33+.65*show;featured.rotation.y=.45*show
  return show>.3?'네 장의 작은 잎을 찾아보세요':'작은 흰 꽃들이 한데 모여 있어요'
 }
}

function foxtail(s:Plant){
 const groups:ReturnType<typeof group>[]=[]
 for(let n=0;n<5;n++){
  const [b,obj]=s.part(s.body,p(.31*(n-2),0,.2*sin(n*2.78)))
  groups.push(obj)
  const h=1.12+s.random()*.65,x=(n-2)*.138
  const at=(t:number)=>p(x+t*(.17+.35*sin(n))+.159*t*t,h+t*.99-.134*t*t,.064*sin(2.3*t))
  b.curve([p(),p(x*.35,h*.6),at(0)],.026,0x609137,.017)
  for(let i=0;i<4;i++)b.leaf(p(x*(.19+i*.18),h*(.18+i*.18)),ray(i*2.4+n*.147,.66,.33),ray(i*2.4+n*.147+1.57),.077,0x7ca831,.29,'leaf',12)
  b.curve([at(0),at(.5),at(1)],.054,0x9bac37,.012)
  for(let j=0;j<134;j++){
   const a=j*2.399,t=j/134
   const petal=at(t),r=.077*(.51+.48*sin(PI*t))
   const bead=petal.clone().add(ray(a,r,.041))
   b.oval(bead,p(.038,.056,.034),n%2?0xc1ac3b:0x82ac34,5,ray(a,.46,.78))
   const tip=petal.clone().add(ray(a,r*2.16,.143+s.random()*.058))
   b.stick(bead,tip,.006,j%3?0xe8d74a:0xbec92a,.0007,3)
  }
 }
 let magnitude=1
 s.trigger=t=>{magnitude=.65+s.random()*.36;s.start=t}
 s.animate=(t,age,wind)=>{
  groups.forEach((stem,i)=>{
   const u=max(0,age-.12*i)
   stem.rotation.z=wind*(.17+i*.021)-magnitude*(.58*pulse(u,2.41)+.13*sin(9*u)*exp(-u))
   stem.rotation.x=wind*.02
  })
  return age<3?'앞줄에서 뒷줄로 센털이 흔들려요':'긴 센털 사이에 작은 이삭이 박혀 있어요'
 }
}

export function trumpet(bell:Sprig,r:number,tint:number){
  bell.grid(60,18,1,(u,t)=>{
   const a=u*tau,k=cos(a*5)
   const rad=r*(.061+.248*t+.691*t**4.3)*(1+.026*k*t)
   const shade=c(0xfffaef).lerp(c(tint),sm(t*1.8-.42)*(1-.65*max(0,k)**13))
   return [ray(a,rad,r*(t*1.15+.067*k*t*t)),shade]
  })
  for(let j=0;j<5;j++)bell.stick(p(0,.13),ray(j*1.257,.026,r*.91),.012,0xfff4b5,.018)
}

function glory(s:Plant){
 const b=s.main
 const stem=(t:number)=>ray(28*t,.124,t*2.84)
 b.stick(p(0,-.13),p(0,2.96),.082,0xa86937,.076,11)
 b.curve(Array.from({length:49},(_,i)=>stem(i/48)),.035,0x508e43,.019,96,6)
 for(let i=1;i<=9;i++){
  const o=stem(i*.094),a=PI*(i%2)+.15*i
  b.leaf(o,ray(a,.69,.004),ray(a+1.57,.54,.59),.34,i%2?0x498641:0x76ac41,.16,'heart',16)
 }
 const bells:ReturnType<typeof group>[]=[]
 for(const [x,y,z,r,tint] of [[-.45,1.89,.437,.51,0x5640e7],[.41,1.02,.349,.424,0x9a53ee],[.42,2.38,.39,.39,0x365cdc]]){
  const base=p(x,y-.23,z-.34)
  b.curve([p(0,y-.57),p(x*.61,y-.39),base],.028,0x679038)
  const [bell,obj]=s.part(s.body,base)
  obj.rotation.x=.85;obj.rotation.z=-x*.61
  bells.push(obj)
  trumpet(bell,r,tint)
 }
 s.animate=(t,a,w)=>{
  const open=a<0?1:max(1-ramp(a,0,.85),ramp(a,1.2,2.6))
  bells.forEach((o,i)=>{const k=sm(open*1.27-i*.14);o.scale.set(.105+.895*k,1,.105+.895*k);o.rotation.y=(1-k)*1.8})
  return a<1.2?'밤새 오므라든 꽃봉오리':a<4?'시간을 빨리 돌려요 · 아침 꽃이 열려요':'흰 별무늬가 꽃부리 안쪽으로 이어져요'
 }
}

function balsam(s:Plant){
 const b=s.main
 b.curve([p(),p(-.098,.89),p(.041,1.87),p(-.116,2.67)],.091,0x859837,.036)
 for(let i=0;i<13;i++){
  const a=i*2.41
  b.leaf(p(-.051,.37+i*.16),ray(a,.81,.31),ray(a+1.57),.16,i%2?0x448637:0x6eae42,.22,'saw',22)
 }
 for(const [x,y,z] of [[-.39,1.7,.25],[.39,1.11,.2],[.29,2.31,.21],[-.27,.71,.21]]){
  const o=p(x,y,z)
  b.curve([p(0,y-.11),o],.024,0x8da333)
  b.curve([o,o.clone().add(p(-.15,-.107,-.14)),o.clone().add(p(-.21,-.15,-.27))],.056,0xff4361,.009)
  b.bloom(o,p(x,.16,1),.364,5,0xf92b65,0xf29418,.54)
  b.bloom(o.clone().add(p(0,.03,.071)),p(0,.25,1),.236,6,0xee194c,0xfda71b,.49,.42)
 }
 const q=p(.22,2.01,.65)
 b.curve([p(0,1.83),p(.207,2.1,.431),q],.022,0x8cb235)
 const shell=s.part(s.body,q)[0]
 const point=(u:number,t:number,a:number,fold:number)=>{
  const theta=t*fold*9.64,r=(.017+.133*sin(PI*t)**.62)*(1-.67*fold)
  const drift=.06*(1-cos(theta))+.17*t*fold
  return ray(a+u*.615,r,t*(1-fold)*-.56-.066*sin(theta)).add(ray(a,drift))
 }
 for(let i=0;i<5;i++)shell.grid(4,24,0,(u,t)=>[point(u*2-1,t,i*tau/5,0),c(0xbabe45).multiplyScalar(.76+.4*sin(t*PI))])
 const seeds=Array.from({length:12},(_,i)=>{
  const [piece,obj]=s.part(s.body,q)
  piece.oval(p(),p(.039,.054,.04),0x683911,8)
  return {obj,d:ray(i*2.4,1.57+s.random()*1.54,1+s.random()*1.84)}
 })
 let was=-1
 s.animate=(t,a,w)=>{
  const f=ramp(a,0,.37)*(1-ramp(a,4.5,.9))
  const g=shell.mesh?.geometry
  if(g&&was!==f){
   const pos=g.getAttribute('position')
   for(let i=0;i<pos.count;i++){
    const q=point(i%5/2-1,Math.floor(i%125/5)/24,Math.floor(i/125)*tau/5,f)
    pos.setXYZ(i,q.x,q.y,q.z)
   }
   pos.needsUpdate=true;g.computeVertexNormals();was=f
  }
  seeds.forEach(({obj,d},i)=>{
   const k=max(0,a-.015*i)
   obj.visible=f>.02&&k<1.5
   if(obj.visible){
    obj.position.copy(q).addScaledVector(d,k).add(p(0,-.32-4.9*k*k))
    obj.rotation.x=k*8
   }
  })
  s.body.rotation.z=w*.021
  return a<.57?'열매 껍질이 말리며 씨가 튀어요':a<4.5?'돌돌 감긴 다섯 조각을 찾아보세요':'익은 열매를 살짝 건드려 보세요'
 }
}

export function sunDisc(disc:Sprig,random:()=>number){
 disc.oval(p(),p(.614,.171,.614),0x754114,38)
 for(let j=0;j<42;j++){
  const a=2.4*j
  disc.leaf(ray(a,.422),ray(a,.637+.083*random(),j%2?.16:.03),ray(a+1.57),.109,j%2?0xffcd15:0xff9e04,.109,'petal',10)
 }
 const seed=(i:number)=>{
  const t=i/436
  return ray(i*2.39996323,sqrt(t)*.598,.172*sqrt(1-.922*t))
 }
 for(let j=0;j<436;j++)disc.oval(seed(j),p(.024,.046,.03),[0x5a3010,0x794813,0xb5731f][j%3],5)
 return seed
}

function sunflower(s:Plant){
 const b=s.main
 b.stick(p(),p(0,2.35),.079,0x649239,.047,10)
 for(let i=0;i<5;i++)b.leaf(p(0,.4+.3*i),ray(2.4*i,.89,.22),ray(2.4*i+1.57,.54,.53),.34,0x589028,.25,'heart',14)
 const [disc,head]=s.part(s.body,p(0,2.3,.055))
 head.rotation.x=1.03
 const seed=sunDisc(disc,s.random)
 const [trail,g]=s.part(head)
 for(let j=0;j<13;j++)trail.oval(seed(5+j*34).add(p(0,.055)),p(.038,.034,.038),0xffed77,8)
 s.animate=(t,a,w)=>{
  g.visible=a<6
  trail.mesh?.geometry.setDrawRange(0,Math.floor(ramp(a,0,3)*13)*8*5*6)
  head.rotation.z=w*.038
  return a<6?'나선 한 줄을 안쪽부터 짚어 봐요':'가운데 작은 꽃들이 나선형이에요'
 }
}

export const meadow:Specimen[]=[
 {bed:'moss',center:1.48,radius:1.02,grow:dandelion},
 {bed:'moss',center:1.14,radius:.97,grow:clover},
 {bed:'moss',center:1.62,radius:1.18,grow:foxtail}
]
export const flowerbed:Specimen[]=[
 {bed:'moss',center:1.65,radius:1.38,grow:glory},
 {bed:'moss',center:1.65,radius:1.2,grow:balsam},
 {bed:'moss',center:2.12,radius:1.3,grow:sunflower}
]
