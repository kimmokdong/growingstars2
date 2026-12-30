import type * as T from 'three'
import {furnish} from './forestHabitat.ts'
import {Patch,placed} from './forestKit.ts'
import {add,aster,blade,branch,cells,ground,rgb,slim,smooth,spot,stem,tau,turn,up,v,zoneOf,type P,type Stage} from './forestParts.ts'
import {Quaternion,Vector3} from 'three'

// 곤충이 앉는 자리와 식물이 뿌리내린 자리. 높이와 기울기는 행동 코드의 발 위치와 같다.
const {sin,cos,PI,abs,sqrt,max,pow}=Math
const dock=cells.dock
const plants=(s:Stage,z:number)=>s.plants[zoneOf(z)]

function stalk(s:Stage,x:number,y:number,z:number,width=.036){
 const patch=plants(s,z)
 stem(patch,[v(x+.37,ground(x+.37,z-.36)-.05,z-.36),v(x+.14,y*.58,z-.18),v(x,y-.02,z)],width*1.25,width*.8,rgb(.52,.74,.4),[0,0],14,9)
 for(const d of [-1,1])blade(patch,cells.nettle,v(x+.2,y*.49,z-.18),v(.62*d,y*.2,.2),v(.1,.1,1),.44,{tint:rgb(1.4,1.5,1.05),steps:5,gloss:.25,thin:.8,droop:.16})
}
// 넓은 소리쟁이 잎. 가운데가 볼록한 면을 곤충이 딛는다.
function platform(s:Stage,[x,y,z]:number[],tilt:number,tone=1){
 stalk(s,x,y,z)
 const q=new Quaternion().setFromAxisAngle(new Vector3(1,0,0),tilt)
 plants(s,z).sheet(12,22,(a,t)=>{
  // 끝으로 갈수록 폭을 좁혀 무늬판의 옆 잎이 딸려 오지 않게 한다.
  const u=.31+(a-.31)*smooth(.04+t/.21),w=u*2-1,f=sin(PI*t),edge=.03*sin(t*21+w*2)*w*w*f
  const p=v(-1.28+2.51*t,-.173+.009*t+f*(.17-.11*abs(w))+edge,-w*.60).applyQuaternion(q).add(v(x,y,z))
  return {p,uv:[dock[0]+(dock[2]-dock[0])*t,dock[1]+(dock[3]-dock[1])*u],tint:rgb(1.62*tone,1.72*tone,1.12*tone),ao:1,mat:[0,0,.8,.26]}
 },true)
}
// 물가와 물속의 긴 풀잎. 스캔한 풀잎의 결을 입히고, 가늘어진 끝만 휜다.
function reed(patch:Patch,base:P,axis:P,wide:P,width:number){
 const phase=abs(base.x*5.1+axis.x)%1,out=v(axis.x,0,axis.z)
 patch.sheet(2,9,(u,t)=>{
  const w=(u*2-1)*width*(1-pow(t,2.6)*.96)
  const p=base.clone().addScaledVector(axis,t).addScaledVector(out,t*t*.9).addScaledVector(wide,w).add(v(0,-.16*axis.y*pow(t,4)))
  p.addScaledVector(out,-abs(w)*.5)
  return {p,uv:spot(cells.grass,u,t),tint:rgb(.95,1.05,.72),ao:.5+.5*t,mat:[.3*t,phase,.65,.3]}
 })
}
function puddle(s:Stage,x:number,y:number,z:number,w:number,d:number,wall=0,clear=false){
 const pool=new Patch()
 pool.sheet(72,10,(u,t)=>{
  const a=-u*tau,r=t*(1+.035*sin(a*3)+.02*sin(a*7))
  // 수생 곤충을 보는 자리는 반사를 옅게 하고 가장자리에는 수면의 반사를 남긴다.
  const reflection=clear?.18+.48*smooth((t-.69)/.29):1
  return {p:v(x+cos(a)*r*w,y,z+sin(a)*r*d),uv:[u,t],ao:reflection*(1-.45*smooth((t-.86)/.14)),mat:[0,0,wall?1-.5*smooth((t-.6)/.4):0,clear?1:0]}
 },true)
 s.pools.push(pool)
 if(!wall)return
 // 물 아래의 진흙 바닥
 s.floor.sheet(56,7,(u,t)=>{
  const a=-u*tau,p=v(x+cos(a)*t*w*.99,y-wall+wall*.98*pow(t,6),z+sin(a)*t*d*.99)
  return {p,uv:[p.x,p.z],tint:clear?rgb(.27,.72,1.14):rgb(.55),ao:clear?.84:.6,mat:[.15,.75,.25,.9]}
 },true)
 // 물가의 둑. 비탈에서도 결이 늘어지지 않게 둘레와 높이를 따라 무늬를 입힌다.
 const round=tau*sqrt((w*w+d*d)/2)
 s.floor.sheet(110,11,(u,t)=>{
  const a=-u*tau,bump=.05*sin(a*9)+.035*sin(a*17+t*9)+.03*sin(a*31-t*14)
  const k=.97+.05*smooth(t*5)+.22*pow(t,1.6)+bump*.35*t,h=.035*sin(t*5*PI*.5)*(t<.4?1:0)+bump*.4*(1-t)-(wall+.34)*pow(max(0,(t-.14)/.86),1.5)
  return {p:v(x+cos(a)*k*w,y+h,z+sin(a)*k*d),uv:[u*round,t*(wall+.6)],tint:rgb(.92),ao:.92-.35*t,mat:[.8,.45,.2,.25]}
 },true)
}

// 꽃 중앙과 발이 닿는 곳을 같은 좌표로 쓴다. 숲의 앞쪽 큰 꽃은 이미 심겨 있다.
export const landings=[
 [-3.05,2.02,.4],[-1.86,2.38,-.28],[-.77,1.76,-.43],[.56,2.02,-.81],
 [1.37,1.48,.28],[-2.11,1.36,1.31],[-.93,1.32,1.46],[.36,1.22,1.28]
] as const
export const basin={x:0,y:1.32,z:3.44}
export function classGarden(layer:T.Scene){
 furnish(layer,s=>{
  landings.forEach(([x,y,z],i)=>{
   if(i)aster(s,x,y,z,i<4?.87:.71,(i%4) as 0|1|2|3,true)
  })
 },761)
}
// 관찰 자리는 기존 숲의 꽃, 잎, 가지, 물웅덩이 재질을 그대로 사용한다.
export function insectPerch(layer:T.Object3D,site:'leaf'|'flower'|'trunk'|'soil'|'pond',x:number,y:number,z:number,tilt:number,index:number){
 if(site==='soil')return plantBed(layer,'moss',x,y-.02,z)
 if(site==='pond'){
  if(index===0)plantBed(layer,'pond',0,y,3.35,true)
  return
 }
 furnish(layer,s=>{
  if(site==='leaf')platform(s,[x,y,z],.12,1-.06*index)
  if(site==='flower')aster(s,x,y,z,1.84,(index%4) as 0|1|2|3,true)
  if(site!=='trunk')return
  // 넓적한 등에 비해 옆으로 뻗은 발이 긴 딱정벌레를 위해 가지가 갈라지기 전의 굵은 마디를 쓴다.
  const at=(d:number)=>v(x+cos(tilt)*d+.35*sin(tilt),y+sin(tilt)*d-.35*cos(tilt),z)
  const base=at(-1.1),tip=at(1.13)
  const low=v(base.x-.27,.22,z-.93-index*.12)
  branch(s.bark,[low,base,at(-.62),at(0),at(.64),tip],.48,.32,{steps:40,sides:24,moss:.19,cover:.35,rough:.041})
  const fork=tip.clone().add(v(.33,.16,-.68))
  branch(s.bark,[at(.91),tip,fork,fork.clone().add(v(.18,.36,-.54))],.33,.011,{moss:.21,cover:.31})
  branch(s.bark,[tip,fork.clone().add(v(-.28,.17,.18)),fork.clone().add(v(-.5,.46,-.31))],.16,.008)
  for(let j=0;j<7;j++){
   const a=j*2.4,r=.29+s.rnd()*.17
   blade(plants(s,z),cells.green[j%4],fork.clone().add(v(.09,.22,-.27)),turn(a,r,.22*s.rnd()),turn(a+PI/2),r*.56,{tint:rgb(.48,.64,.37),sway:.24})
  }
  for(const q of [base,tip])for(let j=0;j<5;j++){
   const a=j*2.4,n=v(.28*cos(a),.76+.15*sin(a),.5*sin(a)).normalize()
   add(s,'moss1',q.clone().addScaledVector(n,q===base?.35:.29),a,3.1+s.rnd()*1.6,{tint:rgb(1.36,1.52,.86),sway:.04},n,false)
  }
 },997+index*177)
}
function mossy(patch:Patch,base:number,cover:number){
 // 마지막에 찍은 바위의 이끼 양을 적는다.
 const mat=patch.mat.data
 for(let i=0;i<patch.mat.n;i+=4)if(!mat[i]&&!mat[i+1]){mat[i]=base*255;mat[i+1]=cover*255}
}

// 식물 표본의 바닥. 흙, 모래, 이끼는 숲 바닥과 같은 사진 재질을 비율만 바꿔 쓴다.
export function plantBed(layer:T.Object3D,type:'moss'|'farm'|'pond'|'sand'|'bog'|'pool',x:number,y:number,z:number,clear=false){
 const wet=type==='pond'||type==='pool',pool=type==='pool'
 if(type==='pond'&&x!==0)return
 furnish(layer,s=>{
  const {rnd}=s
  const stone=(px:number,py:number,pz:number,size:number,base=.2,cover=.55)=>{
   const k=.8+rnd()*.35
   s.rock.stamp(s.kit.get('rock'+Math.floor(rnd()*4)),placed(v(px,py,pz),new Quaternion().setFromAxisAngle(up,rnd()*tau),size),{tint:rgb(k,k*.98,k*.94),gloss:.45})
   mossy(s.rock,base,cover)
  }
  if(wet){
   const w=pool?1.68:4.55,d=pool?1.61:1.89,deep=pool?.64:.85
   puddle(s,x,y-.021,z,w,d,deep,clear)
   if(clear){
    for(let k=0;k<34;k++){
     const a=k*2.4,r=.59+.27*rnd(),px=x+w*r*cos(a),pz=z+d*r*sin(a)
     stone(px,y-deep+.04+.7*pow(r,6),pz,.052+.093*rnd())
     if(sin(a)>.05)continue
     const root=v(px,y-deep+.7*pow(r,6),pz)
     for(let j=0;j<4;j++){
      const angle=tau*rnd()
      reed(plants(s,pz),root,turn(angle,.15+.16*rnd(),.33+.43*rnd()),turn(angle+PI/2),.018+.02*rnd())
     }
    }
   }
   const n=pool?21:44
   for(let i=0;i<n;i++){
    const a=tau*(i+rnd()*.5)/n,px=x+w*cos(a)*1.045,pz=z+d*sin(a)*1.045
    stone(px,y-.30-rnd()*.10,pz,.50+rnd()*.36)
    if(sin(a)>-.25){
     stone(x+w*cos(a+.07)*1.09,y-.55-rnd()*.08,z+d*sin(a+.07)*1.13,.55+rnd()*.42,.3,.6)
     if(i%2)add(s,'moss1',v(x+w*cos(a-.05)*1.10,y-.30,z+d*sin(a-.05)*1.16),rnd()*tau,4.6+rnd()*2,{tint:rgb(1.5,1.65,1),sway:.03,thin:.7},v(cos(a)*.5,.8,sin(a)*.5).normalize(),false)
    }
    if(i%2)add(s,'moss1',v(px,y-.045,pz),rnd()*tau,3.8+rnd()*1.7,{tint:rgb(1.5,1.65,1),sway:.03,thin:.7},up,false)
    if(i%5===0)add(s,'sorrel1',v(x+w*cos(a)*1.10,y-.08,z+d*sin(a)*1.10),rnd()*tau,4.6,{tint:rgb(1.35,1.45,.95),sway:.15,thin:.8,gloss:.3},up,false)
   }
   return
  }
  const farm=type==='farm',sand=type==='sand',R=1.25
  const height=(r:number)=>.022-.60*pow(r,5)
  const mix:[number,number,number,number]=farm?[.05,1,.03,.55]:sand?[.02,1,.02,.1]:type==='bog'?[.9,.5,.1,.8]:[1,.32,.10,.2]
  const tint=farm?rgb(.50,.44,.41):sand?rgb(1.75,1.60,1.36):rgb(.95)
  s.floor.sheet(56,18,(u,t)=>{
   const a=-u*tau,r=t*(1+.05*sin(3*a+x)+.03*sin(7*a)),clod=(farm?.030:sand?.008:.016)*(sin(a*9+t*21)*sin(t*31-a*4)+.6*sin(a*17-t*13))*smooth(t*5)
   const p=v(x+cos(a)*r*R,y+height(t)+clod,z+sin(a)*r*R)
   return {p,uv:[p.x*(sand?1.5:1.15),p.z*(sand?1.5:1.15)],tint,ao:1-.25*smooth((t-.8)/.2),mat:mix}
  },true)
  const at=(r:number,a:number,sink=0)=>v(x+cos(a)*r*R,y+height(r)-sink,z+sin(a)*r*R)
  const n=farm?24:sand?20:10
  for(let i=0;i<n;i++){
   const r=.22+.7*sqrt(rnd()),a=rnd()*tau,k=farm?.55:sand?1.5:.95
   s.rock.stamp(s.kit.get('pebble'+i%2),placed(at(r,a,.012),new Quaternion().setFromAxisAngle(up,rnd()*tau),(.05+rnd()*.085)*(farm?.9:1)),{tint:rgb(k,k*.88,k*.76),gloss:.2})
  }
  mossy(s.rock,sand||farm?.01:.25,sand||farm?.01:.5)
  if(!farm&&!sand)for(let i=0;i<9;i++){
   const r=.42+.42*sqrt(rnd()),a=i*2.39996
   add(s,'moss1',at(r,a,.02),rnd()*tau,4.4+rnd()*2.1,{tint:rgb(1.45+rnd()*.4,1.6+rnd()*.3,1),sway:.03,thin:.7},up,false)
  }
  for(let i=0;i<(sand?0:farm?2:3);i++){
   const a=rnd()*tau,l=.36+rnd()*.2,o=at(.62+rnd()*.2,rnd()*tau,-.03),d=turn(a,l)
   blade(plants(s,z),cells.oak[i%4],o,d,turn(a+PI/2),l*slim.oak[i%4],{curl:(rnd()-.3)*.3,droop:(rnd()-.45)*.2,tint:rgb(.85),thin:.3,steps:5,across:4})
  }
 })
}
