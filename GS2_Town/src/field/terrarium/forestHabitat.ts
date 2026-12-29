import * as T from 'three'
import {clearing} from './forestClearing.ts'
import {Patch,ambient,createAir,crustMaterial,groundMaterial,leafMaterial,loadForest,modest,placed,scanMaterial,waterMaterial,type Kit,type Look} from './forestKit.ts'
import {add,aster,blade,branch,cells,clamp,ground,rgb,scan,seed,slim,slope,smooth,spot,stem,tau,tufts,turn,up,v,zoneOf,type P,type Stage} from './forestParts.ts'

// 한 장면에서 쓰는 모든 배치는 같은 시드로 재현한다. 곤충이 딛는 지점은 바람에 움직이지 않는다.
const {sin,cos,PI,pow,abs,sqrt,exp,max,min,round,hypot}=Math
// 낮게 비행해도 나무 안쪽이나 이끼 아래로 파고들지 않도록 근접 면의 여유를 남긴다.
export function limitForestCamera(p:T.Vector3,open=false){
 const trunk=(x:number,z:number,r:number)=>{
  if(open)return
  const dx=p.x-x,dz=p.z-z,d=Math.hypot(dx,dz)
  if(d<r){
   p.x=x+(d?dx/d:0)*r
   p.z=z+(d?dz/d:1)*r
  }
 }
 const upper=smooth((p.y-3.7)/2.6)
 trunk(2.7+upper*.65,-.535+upper*.27,1.23+.39*(1-smooth((p.y-.36)/1.04))-.17*upper)
 trunk(-5.05,-2.13,.88)
 if(p.y<3.6){
  trunk(-2.54,-4.32,.94)
  trunk(2.6,-4.44,.86)
 }
 p.x=max(-4.86,min(4.86,p.x))
 p.z=max(-8.6,min(10.5,p.z))
 p.y=max(ground(p.x,p.z)+.165,p.y)
}

function soil(s:Stage){
 const occlusion=(x:number,z:number)=>{
  let k=1
  for(const q of s.shade){const d=((x-q.x)**2+(z-q.z)**2)/(q.r*q.r);if(d<4)k*=1-q.k*exp(-d*1.4)}
  return k
 }
 const wave=(x:number,z:number)=>.5+.24*sin(1.3*x+z*.7)*sin(1.1*z-x*.6)+.2*cos(x*.8+z*1.7)-.12*sin(3.1*x+z*2.2)
 const paint=(x:number,z:number)=>{
  const g=clamp(wave(x,z)),stage=1-smooth((hypot(x*.75,z-.9)-.9)/1.5)
  const trail=(1-smooth((abs(x-.31*sin(z*1.63))-.35)/.9))*smooth((-z-1.2)/1.6)
  const moss=clamp(.28+.85*g+.25*stage-trail*.9),soil=clamp(.35+.5*(1-g)+trail*.8),leaf=clamp(.62*(1-g)+.28*sin(x*2.1-z*1.4)+.18-stage*.35+trail*.25)
  const tone=.86+.15*sin(x*.9+z*.5)
  return {tint:rgb(tone,tone,tone*.97),ao:occlusion(x,z),mat:[moss,soil,leaf,.35+.4*trail] as [number,number,number,number]}
 }
 // 화면 가까운 쪽일수록 촘촘한 격자로 작은 굴곡을 살린다.
 const bump=(x:number,z:number)=>{
  const flat=1-smooth((max(abs(x)-1.2,abs(z-.9)-.3))/.5)
  return (1-flat)*(.026*sin(x*7.3+z*2.1)*cos(z*6.7-x)+.014*sin(x*15-z*11))
 }
 s.floor.sheet(modest?72:104,modest?84:120,(a,t)=>{
  const x=(a-.5)*18,z=t*23-15
  return {p:v(x,ground(x,z)+bump(x,z),z),uv:[x,z],...paint(x,z)}
 },true)
 // 숲 쪽으로 돌아보아도 지면이 끊기지 않도록 안개 속까지 완만히 올린다.
 for(let j=0;j<4;j++)s.floor.sheet(j%2?74:82,6,(a,t)=>{
  const side=j<2?1:-1
  const x=(j%2?(a*2-1)*(9+t*16):side*(9+t*16)),z=(j%2?side*(11.5+t*16):(a*2-1)*(11.5+t*16))-3.5
  return {p:v(x,ground(max(-9,min(9,x)),max(-15,min(8,z)))+max(0,t-.12)*4.2-.02,z),uv:[x,z],...paint(x,z),ao:.8}
 },j===1||j===2)
}

function woodland(s:Stage){
 const {bark,rnd}=s
 // 사슴벌레가 오르내리는 큰 상수리나무. 앞면은 발이 닿도록 평평하게 둔다.
 bark.sheet(modest?72:100,modest?42:58,(u,t)=>{
  const a=tau*u,y=t*7.9-.22,climb=smooth((y-3.7)/2.6)
  const flute=sin(11*a+sin(y*1.9)*.52)*.6+.42*cos(19*a-y*.68)+.2*sin(37*a+y*1.44)
  const root=1-smooth(y/1.48)
  const r=(1.035+flute*.05+root*(.34+.25*cos(6*a))-.21*climb)*(1-.998*smooth((y-6.73)/.94))
  const x=2.7+r*sin(a)+climb*.65,z=-.535+r*cos(a)+climb*.27
  const flat=(1-smooth((abs(x-2.7)-.28)/.48))*smooth(cos(a))
  const damp=clamp((1.75-y)*.5)+.34*smooth(-sin(a))*(1-smooth((y-3)/3))-.42*flat*smooth((y-1.1)/.6)
  return {p:v(x,y,z+(.5+.009*sin(29*x+sin(3*y))-z)*flat),uv:[u*3,y/2.35],tint:rgb(1.04,1,.95),ao:.42+.58*smooth((y-.35)/1.1),mat:[damp*.62,.42,0,.3]}
 })
 for(let j=0;j<8;j++){
  const a=tau*(j+.44)/8,d=1.52+.84*rnd()
  const pt=(r:number,delta:number,h:number)=>{const q=turn(a+delta,r).add(v(2.7,0,-.535));q.y=ground(q.x,q.z)+h;return q}
  const path=branch(bark,[pt(.68,0,.8),pt(1.05,0,.26),pt(d*.86,.13,.06),pt(d*1.2,.02,0),pt(d*1.33,-.05,-.08)],.39,.03,{steps:18,sides:12,moss:.30,cover:.5})
  tufts(s,path,.2,.85,3,.34)
 }
 const bough=branch(bark,[v(2.75,4.1,-.55),v(2,4.75,-.55),v(.72,5.38,-1.13),v(-.7,5.55,-1.29),v(-2.5,6.6,-1.2),v(-3.1,8.3,-1.8)],.58,.018,{steps:32,sides:16,moss:.12,cover:.55})
 const arm=branch(bark,[v(2.9,3.27,-.73),v(3.8,3.84,-.49),v(4.8,4.36,-.51),v(5.55,5.6,-.64),v(6.3,8.45,-1.3)],.46,.021,{steps:24,sides:14,moss:.12,cover:.5})
 branch(bark,[v(-6.7,0,-1.79),v(-5.53,2,-1.9),v(-5.02,3.73,-2.16),v(-4.84,6.7,-2.3)],.97,.44,{steps:20,sides:18,moss:.26,cover:.35})
 // 세로로 긴 화면에서도 줄기 끝이 드러나지 않게 수관 속까지 이어 올린다.
 branch(bark,[v(3.34,5.7,-.27),v(3.46,7.4,-.34),v(3.2,9.4,-.8),v(3.75,12.6,-1.5)],.83,.24,{steps:14,sides:14,moss:.1,cover:.3})
 branch(bark,[v(-4.9,5.9,-2.24),v(-4.8,7.6,-2.36),v(-5.2,9.8,-2.8),v(-4.7,12.4,-3.3)],.5,.18,{steps:10,sides:12,moss:.1,cover:.3})
 // 올려다보면 줄기가 자연스럽게 갈라져 위쪽의 잎무리로 이어진다.
 const sky=seed(5334),twigs:T.CatmullRomCurve3[]=[bough,arm]
 for(const side of [-1,1]){
  const root=side>0?v(3.28,6.45,-.28):v(-4.86,6,-2.3)
  for(let i=0;i<5;i++){
   const a=i*.84+side*.36
   const p1=root.clone().add(turn(a,.85,1.16)),p2=p1.clone().add(turn(a,2.63,1.01+sky())),p3=p2.clone().add(turn(a-.26,2.02,.87))
   twigs.push(branch(bark,[root,p1,p2,p3],.42,.019,{steps:9,sides:8}))
   twigs.push(branch(bark,[p1,p2.clone().add(v(0,.6,-.6)),p3.clone().add(v(.31,1.41,-1.9))],.19,.008,{steps:6,sides:5}))
  }
 }
 // 두 그루의 뿌리 사이로 나 있는 길. 중앙 3m 구간은 관찰자가 굽히지 않고 통과한다.
 for(const side of [-1,1]){
  const at=(x:number,y:number,z:number)=>v(x*side,y,z)
  const arch=branch(bark,[at(3.76,.73,-4.91),at(2.65,1.42,-4.44),at(2.39,2.64,-4.42),at(1.82,3.83,-4.36),at(.39,4.35,-4.73),at(-1.4,4.3,-4.72),at(-2.78,3.22,-4.19)],.77,.145,{steps:34,sides:16,moss:.30,cover:.55,rough:.075})
  tufts(s,arch,.04,.86,modest?9:15,.46)
  branch(bark,[at(3.9,1,-5.9),at(2.72,2.51,-4.74),at(2.28,4.17,-4.71),at(3.11,6.7,-5.12),at(4.51,9.37,-5.7)],.68,.17,{steps:22,sides:14,moss:.26,cover:.4})
  for(let i=0;i<4;i++){
   const z=-5.89+i*.88
   const path=branch(bark,[at(2.52,2.53,-4.6),at(2.31,1.57,-4.7+i*.18),at(2.1,1.05,z),at(1.31+.17*i,ground((1.31+.17*i)*side,z)-.13,z+.33)],.31,.07,{steps:12,sides:9,moss:.28,cover:.5})
   if(i%2)tufts(s,path,.45,.8,2,.32)
  }
  branch(bark,[at(4.48,.43,-9.95),at(3.58,3.1,-10.35),at(4.45,5.98,-10.96),at(4.4,9.16,-12.26)],.88,.3,{steps:14,sides:14,moss:.28,cover:.3})
 }
 // 원경을 여러 깊이에 배치해 카메라가 걸어 들어가도 시차가 생긴다.
 const far:T.CatmullRomCurve3[]=[]
 for(let j=0;j<58;j++){
  const a=j*2.399,q=turn(a,8.6+rnd()*13),w=.19+rnd()*.56
  if(q.z>0&&abs(q.x)<6)q.z+=7
  if(abs(q.x)<4.9&&q.z<0)q.z-=8
  const bend=v(rnd()*3-1.5,0,rnd()*3-1.5)
  const p=(h:number)=>q.clone().add(v(0,h)).addScaledVector(bend,h*.11)
  branch(bark,[p(-1),p(2),p(7),p(12)],w,w*.5,{steps:5,sides:8,moss:.3,cover:.3,tint:rgb(.82)})
  if(j%2)far.push(branch(bark,[p(4.6),p(5.8).add(turn(j,1.3)),p(8.1).add(turn(j,2.7))],w*.42,w*.06,{steps:4,sides:5,tint:rgb(.8)}))
 }
 return {twigs,far}
}

function garden(s:Stage,{twigs,far}:ReturnType<typeof woodland>){
 const {rnd}=s,few=modest?.45:1
 const leafy=(k=1)=>rgb((1.05+rnd()*.38)*k,(1.08+rnd()*.3)*k,(.72+rnd()*.25)*k)
 const plant=(name:string,x:number,z:number,size:number,look:Look={},sink=.03,casts=true)=>{
  add(s,name,v(x,ground(x,z)-sink,z),rnd()*tau,size,{tint:leafy(),sway:.35,thin:.8,gloss:.24,...look},up.clone().lerp(slope(x,z),.6).normalize(),casts)
 }
 // 앞쪽의 큰 꽃은 나비가 앉는 자리라 바람에 흔들리지 않는다.
 aster(s,-3.05,2.02,.4,1,1)
 for(const [x,z,h,size,kind] of [[-4.02,.02,1.21,.68,2],[-2.22,-.16,.97,.60,1],[-3.74,.89,.76,.56,2]] as const)aster(s,x,ground(x,z)+h,z,size,kind)
 // 들꽃은 뿌리잎부터 꽃까지 한 포기째 스캔한 것을 심는다.
 const wild={tint:rgb(1.15,1.12,1),thin:.7,sway:.12,gloss:.2}
 for(const [name,x,z,size] of [['gazania2',-2.5,1.45,3.4],['gazania1',-4.65,.95,3.1],['gazania0',-1.75,.95,2.6],['ursinia0',-3.25,1.75,3.1],['ursinia1',-1.95,-.55,3.6],['ursinia0',3.95,1.75,3.0],['empodium0',-4.75,.25,3.6],['empodium1',-2.75,-.75,4.2],['empodium0',4.95,.35,3.4],['empodium1',.55,-1.6,3.6],
  ['heliophila0',-3.55,-.45,3.4],['heliophila0',4.55,-.45,3.6],['periwinkle0',-5.15,.35,4.0],['periwinkle1',-2.95,-1.35,4.6],['periwinkle2',5.25,1.55,4.6],['periwinkle0',3.75,-1.25,3.8],['mint0',-4.95,-1.05,3.1],['mint1',5.35,-.55,3.3],['mint1',-1.05,-1.75,2.4]] as const)plant(name,x,z,size,wild)
 for(const [n,x,z,size] of [[0,-5.75,1.75,8.2],[1,-5.55,-.75,8.8],[2,5.75,.55,7.0],[1,4.85,2.55,5.6],[0,5.85,-1.75,9.0],[2,-3.95,-2.35,6.2]] as const)plant('shrub'+n,x,z,size,{tint:leafy(1.05),sway:.16,thin:.75})
 // 고사리는 줄기 뒤와 뿌리 옆 그늘에 무리 지어 자란다.
 for(const [x,z,size,n] of [[-4.35,1.35,1.9,1],[-1.75,-1.0,1.8,3],[-4.4,-.75,2.6,2],[4.25,.35,2.5,1],[4.6,-1.5,3.2,2],[1.35,-1.75,2.0,0],[-2.65,-2.05,2.5,1],[3.4,1.75,1.55,3],[-3.35,2.55,1.55,0],[5.4,1.2,2.8,1]]){
  plant('fern'+n,x,z,size,{sway:.42,gloss:.28});s.shade.push({x,z,r:size*.36,k:.42})
 }
 for(const [x,z,size,n] of [[-4.75,-.1,11,1],[-3.6,-1.55,12,0],[4.95,-.35,12,1],[4.35,1.55,9,0],[1.2,-2.3,10,2],[-1.35,-2.2,11,0],[5.2,-2.1,13,1],[-5.4,1.1,12,1]]){
  plant('nettle'+n,x,z,size,{sway:.3,tint:leafy(1.22)});s.shade.push({x,z,r:.5,k:.35})
 }
 for(const [x,z,size,n] of [[-4.55,.55,6.4,0],[-2.05,.28,4.6,1],[4.55,1.0,6.2,0],[3.3,1.15,4.2,2],[-1.55,-1.75,5.6,0],[.95,-1.5,4.8,1],[-2.75,2.0,4.0,2],[5.1,-.9,7,0],[2.1,2.25,3.4,1]])plant('dock'+n,x,z,size,{sway:.18,tint:leafy(1.2),gloss:.45})
 for(const [x,z,size,n] of [[-3.0,1.05,4.4,2],[-1.65,1.5,3.4,1],[3.95,1.3,4.6,0],[-5.0,.9,5,1],[1.95,-1.35,4.6,0],[-.95,-1.35,4.4,2],[2.75,1.9,3.6,2],[-2.3,-1.1,5,0]])plant('celandine'+n,x,z,size,{sway:.2,tint:leafy(1.25),gloss:.4})
 plant('dandelion1',-1.72,2.1,4.6,{tint:leafy(1.2),sway:.12});plant('dandelion0',3.05,2.45,4.2,{tint:leafy(1.2),sway:.12})
 // 바닥을 덮는 괭이밥과 이끼. 메뚜기가 뛰는 가운데는 낮은 이끼만 둔다.
 for(let i=0;i<17;i++){
  const a=i*2.4,r=1.75+2.9*sqrt((i+.5)/17),x=cos(a)*r*1.12,z=.75+sin(a)*r*.62
  if(hypot(x-2.7,z+.5)<1.35)continue
  plant('sorrel'+(i%3?1:0),x,z,5.6+rnd()*2.4,{sway:.16,tint:leafy(1.18),gloss:.4},.02,false)
 }
 const mossy=(x:number,z:number,size:number,rise:number,i:number)=>{
  if(hypot(x-2.7,z+.5)<1.15)return
  plant('moss'+(i%3?1:0),x,z,size,{tint:rgb(1.4+rnd()*.5,1.55+rnd()*.35,.9+rnd()*.2),sway:.03,thin:.7,gloss:.2},.055-rise,false)
 }
 for(const [x,z,r] of [[-2.9,2.35,.62],[-.95,2.75,.7],[1.35,2.55,.66],[3.35,2.1,.6],[-4.2,1.75,.5],[-1.35,1.05,.42],[1.75,1.72,.5],[4.1,.95,.5],[-2.6,-.55,.5],[-.55,-1.05,.55],[.95,-.75,.5],[.2,3.5,.6],[-2.1,3.45,.5],[2.5,3.4,.55]]){
  const n=round((modest?4:8)*r/.6)
  for(let i=0;i<n;i++){const a=i*2.39996,q=r*sqrt((i+.3)/n);mossy(x+cos(a)*q,z+sin(a)*q*.8,5.9+rnd()*2,.05*(1-(q/r)**2),i)}
 }
 for(let i=0;i<34*few;i++){
  const x=rnd()*9-4.5,z=rnd()*5.2-1.6,middle=abs(x)<1.25&&abs(z-.9)<.55
  mossy(x,z,middle?2.8+rnd():4.4+rnd()*2.2,0,i+1)
 }
 for(let i=0;i<100*few;i++){
  const x=rnd()*11-5.5,z=rnd()*6.2-2.6
  if(abs(x)<1.5&&z>.3&&z<1.7||hypot(x-2.7,z+.5)<1.3)continue
  const front=z>1.7,n=i%9<4?i%2:i%9<6?2:i%2?3:4
  plant('grass'+n,x,z,(n===2?3.8:n<2?2.5:3.1)*(front?.52:1)*(.7+rnd()*.6),{sway:.62,tint:leafy(1.25),thin:.7,gloss:.35},.03,false)
 }
 // 마른 참나무 잎은 저마다 다르게 말리고 서로 기대어 있다.
 const dry=(x:number,z:number,size:number,i:number)=>{
  const a=rnd()*tau,n=slope(x,z),axis=turn(a,size).projectOnPlane(n).setLength(size),side=axis.clone().cross(n).normalize()
  const base=v(x,ground(x,z)+.025+rnd()*.045,z).addScaledVector(axis,-.5);axis.addScaledVector(n,(rnd()-.3)*.16*size)
  const tone=.50+rnd()*.38
  blade(s.plants[zoneOf(z)],cells.oak[i%8],base,axis,side,size*slim.oak[i%8],{curl:(rnd()-.28)*.34,droop:(rnd()-.45)*.2,tint:rgb(tone,tone*.94,tone*.78),thin:.3,gloss:.32,steps:6,across:4})
 }
 for(let i=0;i<104*few;i++){
  const x=10.4*rnd()-5.2,z=5.6*rnd()-2.1
  if(abs(x)<1.34&&abs(z-.9)<.44||hypot(x-2.7,z+.5)<1.05)continue
  dry(x,z,.38+.42*rnd(),i)
 }
 for(let i=0;i<72*few;i++)dry((i%2?1:-1)*(.2+rnd()*1.4),-2-rnd()*8.5,.4+rnd()*.42,i)
 for(let i=0;i<26;i++)dry(rnd()*9-4.5,3.7+rnd()*5,.4+rnd()*.45,i)
 for(const [name,x,z,size,yaw] of [['acorn0',1.46,1.36,.40,.9],['acorn1',1.92,1.62,.36,2.6],['acorn0',-1.38,1.72,.36,1.9],['acorn2',3.62,1.52,.30,3.9],['acorn1',.62,-1.85,.38,.9],['acorn0',.45,-4.3,.4,2.2],['acorn2',-.62,-6.4,.3,.4],
  ['cone0',-2.02,2.15,.40,.5],['cone1',2.72,1.72,.62,1.2],['cone1',-.92,-2.7,.6,2.3],['cone0',.95,-7.4,.42,1.4],['cone0',4.55,1.95,.44,4.1]] as const)scan(s,name,x,z,size,{yaw,look:{gloss:name[0]==='a'?.62:.2}})
 // 담쟁이는 줄기를 타고 올라가다가 빛이 드는 쪽으로 늘어진다.
 const vine=(at:(t:number)=>P,n:number,size:number)=>{
  const patch=s.plants[zoneOf(at(0).z)]
  stem(patch,Array.from({length:12},(_,i)=>at(i/11)),.017,.007,rgb(1.1,1,.9),[0,.1],22,4,cells.wood)
  for(let i=0;i<n;i++){
   const a=(i%2?1:-1)*(.35+rnd()*.9),d=size*(.6+rnd()*.75)*(1-.4*i/n)
   const from=at((i+rnd()*.8)/n).add(v(a*d*.5,0,d*.25)),axis=v(a*d*.62,-d*(.35+rnd()*.6),d*(.15+rnd()*.5))
   blade(patch,cells.ivy[i%3],from,axis,v(1,a*.75,(rnd()-.5)*.9).projectOnPlane(axis.clone().normalize()),d*slim.ivy[i%3],{tint:rgb(.40+rnd()*.14,.56+rnd()*.16,.26+rnd()*.1),curl:.1,droop:.16,thin:.82,gloss:.62,sway:.18,steps:3})
  }
 }
 for(const side of [-1,1]){
  const anchor=side>0?v(3.36,4.83,.16):v(-4.85,4.69,-1.62)
  vine(t=>anchor.clone().add(v(.2*sin(9*t)-.14*side*cos(4*t),-t*3.84,.25*sin(t*6)+t*.34)),22,.31)
  for(let j=0;j<4;j++){
   const from=v(side*(.68+j*.38),4.17-j*.17,-3.84+.18*cos(j))
   vine(t=>from.clone().add(v(.116*sin(8*t+j),-t*(.59+.39*j),.16*cos(t*4+j))),6+j*2,.21)
  }
 }
 // 역광에 비치는 참나무 잎. 가까운 가지는 잎을 한 장씩, 높은 곳은 가지 다발로 채운다.
 const leaves=(path:T.CatmullRomCurve3,from:number,to:number,n:number,size:number)=>{
  for(let i=0;i<n;i++){
   const t=from+(to-from)*(i+rnd()*.7)/n,p=path.getPointAt(min(1,t)),a=rnd()*tau,twig=turn(a,.25+rnd()*.65,(rnd()-.62)*.7),tip=p.clone().add(twig)
   const patch=s.still[zoneOf(p.z)]
   stem(patch,[p,p.clone().lerp(tip,.5).add(v(0,.08)),tip],.012,.005,rgb(1),[0,.2],3,3,cells.wood)
   for(let k=0;k<4;k++){
    const b=a+(k-1.5)*.95+(rnd()-.5)*.5,l=size*(.75+rnd()*.5)
    blade(patch,cells.green[(i+k)%4],tip.clone().addScaledVector(twig,-.16*k),turn(b,l,-l*(.15+rnd()*.55)),turn(b+PI/2),l*slim.green[(i+k)%4],{tint:rgb(.30+rnd()*.12,.44+rnd()*.14,.24+rnd()*.1),thin:.55,gloss:.4,sway:.3,steps:3,droop:.14})
   }
  }
 }
 leaves(twigs[0],.42,1,26,.52);leaves(twigs[1],.45,1,12,.5)
 for(let i=2;i<twigs.length;i++)leaves(twigs[i],.35,1,3,.56)
 const spray=(p:P,w:number,h:number,yaw:number,pitch:number,tint:T.Color,i:number)=>{
  const q=new T.Quaternion().setFromEuler(new T.Euler(pitch,yaw,(rnd()-.5)*.8,'YXZ'))
  s.still[zoneOf(p.z)].sheet(2,2,(a,b)=>{
   const x=a*2-1,y=b*2-1
   return {p:v(x*w*.5,y*h*.5,-.16*w*x*x).applyQuaternion(q).add(p),uv:spot(cells.spray[[2,0,2,1,2,3,0][i%7]],i%3?a:1-a,b),tint,ao:.55+.45*b,mat:[.25*b,(i*.37)%1,.9,.25]}
  })
 }
 for(let j=0;j<132;j++){
  const a=j*2.399,far=j<74
  if(far){
   // 숲 가장자리의 관목
   const q=turn(a,7.4+rnd()*11,.5+rnd()*1.1)
   if(q.z>0&&abs(q.x)<6)q.z+=7
   if(q.z<0&&abs(q.x)<6.4&&q.z>-14)q.z-=8.6
   q.y+=ground(max(-9,min(9,q.x)),max(-15,min(8,q.z)))-.5
   const k=.62+rnd()*.5;spray(q,2.6+rnd()*2.4,1.9+rnd()*1.7,PI/2-a+PI+(rnd()-.5),0,rgb(k,k*1.03,k*.8),j)
  }else{
   const r=sqrt((j-74)/58)*11.5,q=turn(a,r,7.6+rnd()*4.2);if(j>112)q.z-=7
   const k=.85+rnd()*.5;spray(q,2.4+rnd()*2.2,2.2+rnd()*2,a,PI*.5+(rnd()-.5)*1.1,rgb(k*1.05,k*1.1,k*.7),j)
  }
 }
 // 먼 가지 끝에는 잎무리를 달아 잘린 단면을 가린다.
 far.forEach((path,j)=>[.62,1].forEach((t,i)=>{
  const p=path.getPointAt(t),k=.8+rnd()*.45
  spray(p,2.2+rnd()*1.3,1.9+rnd()*1.2,Math.atan2(-p.x,-2-p.z)+PI+(rnd()-.5)*1.2,(rnd()-.5)*.7,rgb(k,k*1.05,k*.74),j+i)
 }))
 // 뒤를 돌아보는 쪽과 양옆의 비탈을 관목으로 채운다.
 for(let j=0;j<58;j++){
  const a=(j+rnd())/58*tau,r=10.5+rnd()*7,q=turn(a,r)
  if(q.z<-7||abs(q.x)<2.2&&q.z<10.5)continue
  q.y=ground(max(-9,min(9,q.x)),max(-15,min(8,q.z)))+max(0,(r-11)*.24)+.55+rnd()*.8
  const k=.66+rnd()*.5;spray(q,2.3+rnd()*1.8,1.8+rnd()*1.2,PI/2-a+PI+(rnd()-.5),0,rgb(k,k*1.03,k*.78),j)
 }
 for(let j=0;j<34;j++){
  const x=(j-16.5)*.62+(rnd()-.5),z=-14.4-rnd()*5.5,k=.72+rnd()*.5
  spray(v(x,ground(max(-9,min(9,x)),-13.5)+.7+rnd()*1.7,z),2.1+rnd()*1.6,1.7+rnd()*1.3,(rnd()-.5)*.9,0,rgb(k,k*1.03,k*.78),j)
 }
 // 기본 카메라가 있는 쪽도 자유 관찰에서는 숲이 이어진다. 정면 시야 안쪽은 비워 둔다.
 for(let i=0;i<44;i++){
  const x=(i%2?1:-1)*(.9+rnd()*7),z=3.8+rnd()*6.9,edge=abs(x)+z*.61
  if(edge<5)continue
  const deep=edge>7,n=i%5
  if(n<2)plant('fern'+(i%4),x,z,deep?2.4+rnd()*1.3:1.1,{},.03,false)
  else if(n===2)plant('nettle'+(i%3),x,z,deep?12:7,{tint:leafy(1.2)},.03,false)
  else plant(n===3?'dock'+i%3:'moss0',x,z,deep?6.4:4.4,{tint:leafy(1.2),sway:.1},.03,false)
 }
 for(let i=0;i<7;i++){
  const x=(i%2?1:-1)*(1.4+rnd()*2.1),z=5+rnd()*1.8
  plant(['ursinia0','gazania2','empodium0','periwinkle2'][i%4],x,z,2.7+rnd()*.9,wild)
 }
 // 뿌리 아치 안쪽 길섶. 골짜기 끝에서는 꽃술까지 관찰할 수 있다.
 for(const side of [-1,1]){
  for(let i=0;i<13;i++){
   const z=-2.3-i*.69,x=side*(1.62+.55*rnd()),bank=side*(3.35+.94*rnd())
   const n=i%4
   if(n===0)plant('fern'+(i%3),x,z,1.25+rnd()*.7,{},.05)
   else if(n===1)plant('dock'+(i%3),x,z,4.6+rnd()*1.6,{tint:leafy(1.2)},.04,false)
   else if(n===2)plant('sorrel'+(i%2),x,z,6.6+rnd()*2,{tint:leafy(1.2)},.02,false)
   else plant('celandine'+(i%3),x,z,4.6+rnd(),{tint:leafy(1.25),gloss:.55},.03,false)
   plant(i%2?'fern'+(1+i%2):'nettle'+(i%3),bank,z,i%2?2.4+rnd()*1.1:11+rnd()*3,{tint:leafy(1.12)},.12,false)
   if(i%2===0)plant('moss'+(i%4?1:0),side*(.95+rnd()*.7),z+.3,4.6+rnd()*2,{tint:rgb(1.7,1.75,1.1),sway:.03,thin:.7},.03,false)
   if(i%3===0)plant(['periwinkle1','ursinia1','heliophila0','empodium1','gazania1'][(i/3+(side>0?2:0))%5],x,z,3.4+rnd()*.9,wild)
  }
 }
 for(let j=0;j<11;j++){
  const x=(j-5)*.58,z=-12.95+.31*sin(j)
  plant(j%2?'fern'+(j%4):'nettle'+(j%3),x,z,j%2?2.1+rnd()*.7:10+rnd()*3,{tint:leafy(1.1)},.1,false)
 }
 for(const [x,y,z,size,kind] of [[-.42,2.17,-10.92,1.14,0],[.69,1.73,-10.57,.82,2],[-1.19,1.56,-10.37,.68,2],[1.05,2.53,-11.03,.83,1],[-.12,1.28,-10.05,.51,3]] as const)aster(s,x,y,z,size,kind)
}

function undergrowth(s:Stage){
 const {rnd}=s
 // 버섯은 실제 개체를 스캔한 여섯 종. 높이를 1로 본 크기로 놓는다.
 for(const [name,x,z,size,yaw] of [['amanita0',1.60,.74,1.02,.4],['amanita1',1.24,.44,.74,2.2],['amanita1',2.06,1.22,.56,4.1],['boletus',-3.52,1.42,.66,1.2],['boletus',-3.86,1.70,.46,3.3],['birch',4.20,.45,.98,.7],['birch',4.56,.78,.62,2.9],
  ['chanter',-.98,-1.18,.34,.3],['chanter',-.62,-1.42,.27,2.4],['chanter',-1.32,-1.45,.24,4.4],['trich',.86,-1.02,.36,1.2],['trich',1.12,-1.32,.27,3.6],
  ['amanita0',-1.72,-3.45,.96,2.0],['amanita1',-1.40,-3.16,.62,.8],['birch',1.78,-5.24,.86,1.9],['boletus',-1.72,-7.15,.80,.2],['boletus',-1.42,-6.92,.5,2.6],['amanita0',1.62,-8.65,1.0,3.1],['chanter',-1.52,-9.8,.5,1.1],['trich',1.32,-9.12,.46,.6],['chanter',1.12,-9.72,.36,2.8]] as const)scan(s,name,x,z,size,{yaw,look:{thin:.12,gloss:.42}})
 for(const [name,x,z,size,yaw] of [['gym',-1.72,.34,.92,.3],['gym',1.58,-3.62,1.05,2.0],['earth',3.42,2.02,.62,1.1],['earth',-1.62,-5.35,.7,4.0]] as const)scan(s,name,x,z,size,{yaw,sink:name==='gym'?.25:.14,look:{thin:.08,gloss:.3}})
 // 나무 옆면에 붙은 선반버섯. 사슴벌레가 다니는 앞면은 비워 둔다.
 for(const [a,y,size] of [[-1.02,2.34,.62],[-1.16,1.78,.44],[1.06,2.75,.58],[-.98,3.28,.40]]){
  const r=.96;s.scan.stamp(s.kit.get('bracket'),placed(v(2.7+r*sin(a),y,-.535+r*cos(a)),new T.Quaternion().setFromAxisAngle(up,a),size),{gloss:.3})
 }
 const stone=(name:string,x:number,z:number,size:number,sink:number,moss:number)=>{
  const q=new T.Quaternion().setFromAxisAngle(up,rnd()*tau),k=.86+rnd()*.3
  s.rock.stamp(s.kit.get(name),placed(v(x,ground(x,z)-size*sink,z),q,size),{tint:rgb(k,k*.98,k*.93),sway:0,thin:0,gloss:.35})
  // 바위에서는 앞의 두 값을 이끼 양으로 쓴다.
  const n=s.kit.get(name)?.ao.length??0,mat=s.rock.mat.data,end=s.rock.mat.n
  for(let i=end-n*4;i<end;i+=4){mat[i]=moss*255;mat[i+1]=moss*1.6*255}
 }
 for(const [x,z,r,n] of [[-3.55,-1.0,1.7,0],[-4.35,1.15,.95,2],[-1.72,-.42,.72,1],[1.75,-1.9,1.55,3],[3.32,1.12,.78,1],[4.75,-1.05,1.95,0],[-2.75,-7.5,1.6,2],[1.95,-9.6,1.15,1],[-2.6,3.1,.6,2],[2.3,2.7,.5,3]]){
  stone('rock'+n,x,z,r,n===2?.13:.2,.34);s.shade.push({x,z,r:r*.62,k:.62})
  for(let i=0;i<3;i++){
   const a=rnd()*tau,q=v(x+cos(a)*r*.2,ground(x,z)+r*(n===0?.60:n===1?.44:n===2?.12:.24),z+sin(a)*r*.16)
   add(s,'moss1',q,rnd()*tau,4+rnd()*2.4,{tint:rgb(1.6,1.7,1.1),sway:.03,thin:.7},up,false)
  }
 }
 for(let i=0;i<150;i++){
  const path=i>104,x=path?(i%2?1:-1)*(.31+1.5*rnd()):rnd()*10.6-5.3,z=path?-2.38-rnd()*8.6:rnd()*5.6-2.4
  const size=(z>-.2&&z<2&&abs(x)<1.4?.05:.10)*(.55+rnd()*1.5)
  stone('pebble'+(i%2),x,z,size,.12,rnd()*.24)
 }
 // 오래전에 쓰러진 줄기. 왼쪽 앞 화면의 기준선이 된다.
 const lay=new T.Quaternion().setFromEuler(new T.Euler(.1,-.46,-.03,'YXZ'))
 s.log.stamp(s.kit.get('log'),placed(v(-4.75,ground(-4.6,1.9)-.12,2.0),lay,.72),{tint:rgb(1.1,1.02,.95),gloss:.2})
 const mat=s.log.mat.data;for(let i=0;i<s.log.mat.n;i+=4){mat[i]=.18*255;mat[i+1]=.62*255}
 s.shade.push({x:-4.4,z:1.8,r:.8,k:.5},{x:-5.4,z:2.3,r:.8,k:.5},{x:2.7,z:-.4,r:1.75,k:.62},{x:-5.9,z:-1.8,r:1.3,k:.55},{x:-2.5,z:-4.4,r:1,k:.5},{x:2.5,z:-4.4,r:1,k:.5})
 for(let i=0;i<20;i++){
  const path=i>12,x=path?rnd()*2.6-1.3:rnd()*9.6-4.8,z=path?-2.4-rnd()*7:rnd()*4.6-1.8
  if(abs(x)<1.3&&abs(z-.9)<.5||hypot(x-2.7,z+.5)<1.3)continue
  add(s,'twig'+i%3,v(x,ground(x,z)-.015,z),rnd()*tau,.55+rnd()*.55,{tint:rgb(1.25,1.08,.92),gloss:.15},slope(x,z),true)
 }
}

// 초점 밖의 먼 숲. 실제 사진 대신 잎무리와 줄기를 흐리게 겹쳐 그린다.
function distance(scene:T.Scene,fog:T.Color,air:ReturnType<typeof createAir>,reveal:{value:number},open:{value:number}){
 let map:T.Texture|null=null
 if(typeof document!=='undefined'){
  const w=1024,h=512,canvas=document.createElement('canvas'),rnd=seed(8123)
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')!,sky=c.createLinearGradient(0,0,0,h)
  sky.addColorStop(0,'#5f7f35');sky.addColorStop(.3,'#a4bb72');sky.addColorStop(.47,'#c3cf9d');sky.addColorStop(.6,'#6d7f45');sky.addColorStop(1,'#2c3a1d')
  c.fillStyle=sky;c.fillRect(0,0,w,h)
  const wrap=(x:number,r:number,draw:(x:number)=>void)=>{draw(x);if(x<r)draw(x+w);if(x>w-r)draw(x-w)}
  const disc=(x:number,y:number,r:number,color:string,blur:number)=>{
   c.filter='blur('+blur+'px)';c.fillStyle=color
   wrap(x,r*2,q=>{c.beginPath();c.ellipse(q,y,r,r*.86,0,0,tau);c.fill()})
  }
  for(let i=0;i<120;i++){const y=pow(rnd(),1.3)*250;disc(rnd()*w,y,16+rnd()*42,['#3c5a22aa','#57792caa','#86a24a99','#2e471d99'][i%4],9)}
  for(let i=0;i<34;i++){
   const x=rnd()*w,q=3+rnd()*11
   c.filter='blur('+(2.5+rnd()*4)+'px)';c.fillStyle=['#4a4631b0','#5f5b43a0','#3a3a28b8'][i%3]
   wrap(x,30,k=>{c.beginPath();c.moveTo(k-q*.4,0);c.lineTo(k+q*.4,0);c.lineTo(k+q,330);c.lineTo(k-q,330);c.fill()})
  }
  for(let i=0;i<150;i++)disc(rnd()*w,265+rnd()*90,12+rnd()*34,['#33491fc0','#4f6a2ab0','#6c8439a0','#26391ac0'][i%4],7)
  // 잎 틈으로 새는 하늘이 둥근 빛망울로 번진다.
  for(let i=0;i<330;i++)disc(rnd()*w,16+rnd()*232,3+pow(rnd(),2)*13,i%3?'#e9f0c43c':'#fbf8dc78',1)
  c.filter='none'
  map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping
 }
 const dome=new T.Mesh(new T.SphereGeometry(46,40,24),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,
  uniforms:{map:{value:map},haze:{value:fog},gsDir:air.gsDir,gsDay:air.gsDay,reveal,open},
  vertexShader:'varying vec2 st;varying vec3 d;void main(){st=uv;d=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec2 st;varying vec3 d;uniform sampler2D map;uniform vec3 haze,gsDir;uniform float gsDay,reveal,open;
   void main(){
    vec3 far=texture2D(map,st).rgb*mix(vec3(.22,.36,.62)*.5,vec3(1.),smoothstep(.29,1.,gsDay));
    float glow=pow(max(dot(normalize(d),gsDir)*.5+.5,0.),4.);
    vec3 mist=haze*(.9+.3*glow),c=mix(far*(1.05+glow*.9),mist,.36);
    float y=normalize(d).y;
    c=mix(mist,c,smoothstep(.07,.44,y));
    vec3 sky=mix(vec3(.76,.88,.91),vec3(.17,.49,.83),smoothstep(.04,.8,y));
    c=mix(c,sky+vec3(1.,.85,.55)*pow(glow,13.)*.7,open*smoothstep(-.025,.19,y));
    gl_FragColor=vec4(mix(mist,c,reveal),1.);
    #include <colorspace_fragment>
   }`}))
 dome.name='먼 숲의 빛망울'
 dome.position.set(0,1,-2)
 // 앞의 나무와 풀에 가려진 부분은 칠하지 않도록 마지막에 그린다.
 dome.renderOrder=2
 dome.frustumCulled=false
 scene.add(dome)
}

function glow(kind:'shaft'|'speck'){
 if(typeof document==='undefined')return null
 const canvas=document.createElement('canvas'),w=canvas.width=kind==='shaft'?256:64,h=canvas.height=kind==='shaft'?256:64
 const c=canvas.getContext('2d')!,rnd=seed(427)
 if(kind==='speck'){
  const g=c.createRadialGradient(32,32,0,32,32,32)
  g.addColorStop(0,'#fffffff0');g.addColorStop(.3,'#fff8dc80');g.addColorStop(1,'#ffedaa00')
  c.fillStyle=g;c.fillRect(0,0,w,h)
 }else{
  // 한 줄기 안에서도 잎 그림자 때문에 밝고 어두운 결이 갈린다.
  for(let i=0;i<30;i++){
   const x=w*(.5+(rnd()-.5)*.66),q=4+rnd()*26,g=c.createLinearGradient(x-q,0,x+q,0),a=(.05+rnd()*.13).toFixed(3)
   g.addColorStop(0,'rgba(255,248,222,0)');g.addColorStop(.5,'rgba(255,248,222,'+a+')');g.addColorStop(1,'rgba(255,248,222,0)')
   c.fillStyle=g;c.fillRect(x-q,0,2*q,h)
  }
  c.globalCompositeOperation='destination-in'
  const fade=c.createLinearGradient(0,0,0,h)
  fade.addColorStop(0,'#fff0');fade.addColorStop(.22,'#ffff');fade.addColorStop(.6,'#fffa');fade.addColorStop(1,'#fff0')
  c.fillStyle=fade;c.fillRect(0,0,w,h)
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 return map
}

function sunlight(scene:T.Scene,rnd:()=>number){
 scene.background=new T.Color(0xa3b089)
 scene.fog=new T.Fog(0xa1ae8a,9.4,31)
 const sun=new T.DirectionalLight(0xffebc6,3.5)
 sun.position.set(-6.6,9.5,4.3)
 sun.castShadow=true
 sun.shadow.mapSize.set(modest?1024:2048,modest?1024:2048)
 sun.shadow.normalBias=.012
 sun.shadow.bias=-.0003
 sun.shadow.radius=2.2
 sun.shadow.intensity=.9
 Object.assign(sun.shadow.camera,{near:.5,far:23,left:-6,right:6,top:6,bottom:-6})
 sun.shadow.camera.updateProjectionMatrix()
 const back=new T.DirectionalLight(0xffecc0,.9)
 back.position.set(2,3,-6)
 const light=ambient()
 light.probe.intensity=.5
 scene.add(new T.HemisphereLight(0xe2eed0,0x8c8a58,.60),sun,back,light.probe)
 const pool=new T.PointLight(0xffefdd,5.2,6,2)
 pool.position.set(-.7,3.62,-8.9)
 scene.add(pool)
 const beams=glow('shaft')
 if(beams){
  const g=new T.PlaneGeometry(1,1)
  for(let j=0;j<8;j++){
   const m=new T.MeshBasicMaterial({map:beams,color:0xfff0c6,transparent:true,blending:T.AdditiveBlending,side:T.DoubleSide,opacity:j%3?.16:.27,depthWrite:false,fog:false})
   m.forceSinglePass=true
   const shaft=new T.Mesh(g,m)
   shaft.name='나뭇잎 사이 햇살'
   shaft.position.set(-3.3+j*.64+rnd()*.35,3.7,-2.6+rnd()*2.3)
   shaft.scale.set(.7+rnd()*1.5,9+rnd()*2.5,1)
   shaft.rotation.set(.2,-.13,.55+rnd()*.03)
   scene.add(shaft)
   if(j%2===0){
    const inner=shaft.clone()
    inner.material=m.clone()
    inner.material.opacity*=.75
    inner.position.set(-1.81+j*.6,3.3,-10.04+.26*j)
    scene.add(inner)
   }
  }
 }
 const points=new T.BufferGeometry(),start:number[]=[]
 for(let i=0;i<150;i++)start.push(10*rnd()-5,4.4*rnd()+.7,5.6*rnd()-3.2)
 for(let i=0;i<80;i++)start.push(6.1*rnd()-3.05,3.28*rnd()+.84,-3.5-rnd()*8.2)
 const pos=new T.Float32BufferAttribute(start,3)
 points.setAttribute('position',pos)
 const map=glow('speck')
 const dust=new T.Points(points,new T.PointsMaterial({map,size:.026,color:0xfff3cf,opacity:.62,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 dust.name='햇빛에 떠다니는 꽃가루'
 scene.add(dust)
 const lanterns=new T.BufferGeometry()
 const dots=new T.Float32BufferAttribute(new Float32Array(90),3),bright=new T.Float32BufferAttribute(new Float32Array(90),3)
 lanterns.setAttribute('position',dots)
 lanterns.setAttribute('color',bright)
 const flashes=new T.Points(lanterns,new T.PointsMaterial({map,size:.127,vertexColors:true,transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
 flashes.name='뿌리 안쪽 반딧빛'
 flashes.frustumCulled=false
 scene.add(flashes)
 const power=sun.intensity
 let was=false
 const drift=(t:number)=>{
  // 반딧불은 밤 숲에서만 보인다.
  const dark=sun.intensity<power*.6
  if(dark!==was){was=dark;if(dark)light.night();else light.day()}
  flashes.visible=dark
  if(dark){
   for(let j=0;j<dots.count;j++){
    const f=t*.95+j*2.41,a=.09+.96*pow(.5+.5*sin(f*2.2),3)
    dots.setXYZ(j,sin(9*j)*2.01+.21*sin(f),1.6+.82*cos(j*13)+.28*sin(.88*f),-6.01-(j%10)*.51+.13*cos(f))
    bright.setXYZ(j,a,a,.32*a)
   }
   dots.needsUpdate=bright.needsUpdate=true
  }else{
   for(let i=0;i<pos.count;i++){
    const phase=t*(.12+.08*(i%5))+i*2.4
    pos.setXYZ(i,start[i*3]+.15*sin(phase),start[i*3+1]+.13*cos(phase*.86),start[i*3+2]+.11*sin(phase*.66))
   }
   pos.needsUpdate=true
  }
  return sun.intensity/power
 }
 return {sun,drift}
}

// 느린 기기에서는 그림자 갱신 간격을 늘리고 해상도를 단계적으로 낮춘다.
// 관찰 화면의 해상도 계산은 그대로 두고, 이 숲을 그린 렌더러의 배율만 조절한다.
function steady(scene:T.Scene,sun:T.DirectionalLight){
 let renderer:T.WebGLRenderer|undefined,last=0,total=0,frames=0,count=0,slow=false
 scene.onBeforeRender=r=>{renderer=r as T.WebGLRenderer}
 sun.shadow.autoUpdate=false
 sun.shadow.needsUpdate=true
 return (settled:boolean)=>{
  if(count++%(slow?4:2)===0)sun.shadow.needsUpdate=true
  if(!settled)return
  const now=performance.now(),gap=now-last
  last=now
  // 창을 옮기거나 다른 탭에 다녀온 순간은 재지 않는다.
  if(gap>400||document.hidden){total=frames=0;return}
  total+=gap
  if(++frames<45)return
  const mean=total/frames
  total=frames=0
  // 절전 모드의 30프레임 고정은 느린 것으로 보지 않는다.
  if(mean<37||!renderer)return
  slow=true
  const ratio=renderer.getPixelRatio()
  if(ratio>.62)renderer.setPixelRatio(max(.6,ratio*.82))
 }
}

type Stuff=Record<'leaf'|'ground'|'bark'|'rock'|'log'|'scan'|'water',T.Material>
type Stock={root:T.Group;kit:Kit;stuff:Stuff}
// 장면이 닫히면 재료도 함께 버려지도록 장면을 열쇠로 둔다.
const stores=new WeakMap<T.Object3D,Promise<Stock|undefined>>()

function stage(kit:Kit,n:number):Stage{
 const set=()=>[0,1,2,3].map(()=>new Patch())
 return {kit,rnd:seed(n),bark:new Patch(),rock:new Patch(),log:new Patch(),scan:new Patch(),floor:new Patch(),plants:set(),still:set(),shade:[],pools:[]}
}
function settle(root:T.Object3D,s:Stage,m:Stuff){
 const floor=s.floor.build(root,'이끼와 부엽토',m.ground,false)
 // 바닥은 재질이 가장 무겁다. 풀과 돌을 먼저 그려 가려진 곳의 계산을 아낀다.
 if(floor)floor.renderOrder=1
 s.bark.build(root,'나무껍질과 뿌리',m.bark)
 s.rock.build(root,'이끼 낀 바위',m.rock)
 s.log.build(root,'쓰러진 고사목',m.log)
 s.scan.build(root,'버섯과 열매',m.scan)
 s.plants.forEach((p,i)=>p.build(root,'숲의 식물 '+i,m.leaf,i===1))
 s.still.forEach((p,i)=>p.build(root,'이끼와 먼 잎 '+i,m.leaf,false))
 for(const p of s.pools){const w=p.build(root,'고인 물',m.water,false);if(w)w.renderOrder=3}
}

// 서식지마다 다른 소품을 숲과 같은 재질로 놓는다. 재질은 숲의 것이므로 서식지를 옮길 때 형태만 버린다.
export function furnish(layer:T.Object3D,make:(s:Stage)=>void,salt=317){
 const job=layer.parent&&stores.get(layer.parent)
 let gone=false,group:T.Group|undefined
 layer.addEventListener('removed',()=>{
  gone=true
  group?.removeFromParent()
  group?.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
 })
 if(job)void job.then(stock=>{
  if(gone||!stock?.root.parent)return
  const s=stage(stock.kit,salt)
  make(s)
  group=new T.Group()
  group.name='서식지 소품'
  settle(group,s,stock.stuff)
  stock.root.add(group)
 }).catch(e=>console.warn('서식지 소품을 놓지 못했어요.',e))
}

// 빛과 안개를 먼저 펼치고, 숲은 재료가 도착하는 대로 안개 속에서 드러낸다.
export function forestHabitat(scene:T.Scene){
 const {sun,drift}=sunlight(scene,seed(20516))
 const air=createAir(sun.position),fog=scene.fog as T.Fog,far=fog.far,near=fog.near,reveal={value:0}
 const pace=steady(scene,sun)
 const root=new T.Group()
 root.name='숲 바닥과 나무'
 scene.add(root)
 const open={value:0},woods=new T.Group()
 root.add(woods)
 distance(scene,fog.color,air,reveal,open)
 const still=typeof matchMedia!=='undefined'&&matchMedia('(prefers-reduced-motion: reduce)').matches
 let born=-1,last=0
 async function grow(){
  const {kit,env,maps}=await loadForest()
  // 자료를 받는 동안 관찰 화면을 닫았으면 만들지 않는다.
  if(!root.parent){for(const m of [env,...Object.values(maps)])m?.dispose();return}
  const s=stage(kit,20516)
  const trees=woodland(s)
  undergrowth(s)
  garden(s,trees)
  soil(s)
  const stuff:Stuff={leaf:leafMaterial(air,maps,env),ground:groundMaterial(air,maps,env),bark:crustMaterial(air,maps,env,'bark'),rock:crustMaterial(air,maps,env,'rock'),log:crustMaterial(air,maps,env,'log'),scan:scanMaterial(air,maps,env),water:waterMaterial(air,env)}
  // 섞어 쓰는 무늬는 재질의 속성이 아니라서 따로 비운다.
  stuff.ground.addEventListener('dispose',()=>{for(const m of [env,air.gsCookie.value,...Object.values(maps)])m?.dispose()})
  settle(woods,s,stuff)
  born=last
  return {root,kit,stuff}
 }
 const stock=grow().catch(e=>{console.warn('숲을 만들지 못했어요.',e);born=last;return undefined})
 stores.set(scene,stock)
 const ready=stock.then(()=>{})
 let active='oak',requested='oak',extra:T.Group|undefined
 function setPlace(id?:string){
  const next=id==='marsh'||id==='meadow'?id:'oak'
  if(next===requested)return
  requested=next
  void stock.then(k=>{
   if(!k?.root.parent||requested!==next||active===next)return
   let group:T.Group|undefined
   if(next!=='oak'){
    const s=stage(k.kit,next==='marsh'?1736:4891)
    clearing(s,next==='marsh')
    soil(s)
    group=new T.Group()
    group.name=next==='marsh'?'갈대 연못':'햇살 꽃밭'
    settle(group,s,k.stuff)
    root.add(group)
   }
   extra?.removeFromParent()
   extra?.traverse(o=>{if(o instanceof T.Mesh)o.geometry.dispose()})
   extra=group;active=next
   woods.visible=next==='oak'
   open.value=woods.visible?0:1
   sun.shadow.needsUpdate=true
  }).catch(e=>console.warn('서식지 풍경을 만들지 못했어요.',e))
 }
 fog.near=.4;fog.far=4.5
 const tick=(seconds:number)=>{
  last=seconds
  air.gsTime.value=seconds
  air.gsDay.value=drift(seconds)
  if(born>=0)pace(reveal.value===1)
  if(reveal.value<1&&born>=0){
   const k=reveal.value=still?1:smooth((seconds-born)/1.3)
   fog.near=.4+(near-.4)*k;fog.far=4.5+(far-4.5)*k
  }
 }
 return Object.assign(tick,{ready,setPlace})
}
