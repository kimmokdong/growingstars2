import * as T from 'three'
import type {Stage} from './aquaticKit.ts'

const {sin,cos,PI,min,max}=Math,tau=PI*2
const vec=(x:number,y:number,z:number)=>new T.Vector3(x,y,z)
const up=vec(0,1,0),side=vec(0,0,0),face=vec(0,0,0),point=vec(0,0,0),dir=vec(0,0,0),bright=vec(0,0,0)
const hue=(h:number)=>new T.Color(h)
// 표본 무늬판에서 한 칸의 좌표. 무늬가 이웃 칸으로 번지지 않게 가장자리를 조금 남긴다.
function cell(s:Stage,name:string){
 const c=s.kit.cells[name],[w,h]=s.kit.sheet
 return c&&{u:(c[0]+2)/w,du:(c[2]-4)/w,v:1-(c[1]+c[3]-2)/h,dv:(c[3]-4)/h,ratio:c[2]/c[3]}
}
type Strip={width:number;across:T.Vector3;tint:T.Color;sway?:[number,number];phase?:number;thin?:number;ao?:[number,number];rows?:number;fold?:number;twist?:number;taper?:(t:number)=>number;ruffle?:number;span?:[number,number]}
// 곡선을 따라 휘는 띠 한 장. 표본의 밑동이 곡선의 시작에 온다.
export function strip(s:Stage,name:string,path:T.Curve<T.Vector3>,o:Strip){
 const c=cell(s,name)
 if(!c)return
 const w=s.leaves,rows=o.rows??6,cols=o.fold||o.ruffle?2:1,first=w.count,sway=o.sway??[0,.6],ao=o.ao??[.45,1],[v0,v1]=o.span??[0,1]
 for(let j=0;j<=rows;j++){
  const t=j/rows
  path.getPointAt(t,point);path.getTangentAt(t,dir)
  side.copy(o.across)
  if(o.twist)side.applyAxisAngle(dir,o.twist*t)
  side.addScaledVector(dir,-side.dot(dir)).normalize()
  face.crossVectors(side,dir)
  const half=o.width*.5*(o.taper?.(t)??1)
  for(let i=0;i<=cols;i++){
   const u=i/cols*2-1,lift=(o.fold??0)*Math.abs(u)*half+(o.ruffle??0)*u*sin(t*19+i*2.1+(o.phase??0)*9)*half
   const p=point.clone().addScaledVector(side,u*half).addScaledVector(face,lift)
   // 얇은 잎은 위에서 오는 빛을 고르게 받는다.
   bright.copy(face).multiplyScalar(face.y<0?-.55:.55).addScaledVector(side,u*.25).addScaledVector(up,.75).normalize()
   w.add(p,bright,c.u+c.du*i/cols,c.v+c.dv*(v0+(v1-v0)*t),o.tint,ao[0]+(ao[1]-ao[0])*t,o.thin??.6,sway[0]+(sway[1]-sway[0])*t,o.phase??0)
  }
 }
 w.grid(first,cols,rows)
}
const curve=(x:number,y:number,z:number,h:number,az:number,lean:number,curl=0)=>new T.CatmullRomCurve3([0,.33,.67,1].map(t=>
 vec(x+cos(az)*lean*t*t+sin(az)*curl*sin(t*PI),y+h*t,z+sin(az)*lean*t*t-cos(az)*curl*sin(t*PI))))
// 마디마다 잎이 도는 줄기. 같은 표본을 두 방향으로 세우고, 긴 줄기는 표본을 이어 붙여 잎이 늘어나지 않게 한다.
export function stem(s:Stage,names:readonly string[],x:number,z:number,h:number,tint:number,width=1,y=s.relief.height(x,z)-.05,bunch=3){
 const name=s.pick(names),c=cell(s,name)
 if(!c)return
 const drift=s.rng()*tau
 for(let n=0;n<bunch;n++){
  const a=drift+n*2.2,r=n?(/sargas/.test(name)?.10+.22*s.rng():.05+.13*s.rng()):0,tall=h*(n?s.between(.55,.95):1),az=drift+s.between(-.7,.7),full=min(tall,s.between(.85,1.25))
  const path=curve(x+cos(a)*r,y,z+sin(a)*r,tall,az,tall*s.between(.05,/sargas/.test(name)?.42:.28),tall*s.between(-.09,.09)),phase=s.rng(),turn=s.rng()*PI
  const pieces=max(1,Math.round(tall/full)),w=min(tall/pieces*c.ratio*1.2,.36)*width,color=hue(tint).multiplyScalar(s.between(.6,1.1)),reach=min(1,tall*.32)
  for(let q=0;q<pieces;q++){
   // 아래 토막은 표본의 줄기 부분을, 맨 위 토막만 새순을 쓴다. 이음매는 조금 겹친다.
   const t0=max(0,q/pieces-.05/pieces),t1=(q+1)/pieces,part=new T.CatmullRomCurve3([0,.33,.67,1].map(t=>path.getPointAt(t0+(t1-t0)*t)))
   for(let k=0;k<2;k++)strip(s,name,part,{width:w*(q===pieces-1?1:.94),across:vec(cos(turn+k*PI/2+q),0,sin(turn+k*PI/2+q)),tint:color,phase,rows:3,
    span:q===pieces-1?[0,1]:[.04,.80],sway:[t0*reach,t1*reach],ao:[.32+.68*t0,.32+.68*t1]})
  }
 }
}
// 리본처럼 길게 물살을 타는 잎다발.
export function blades(s:Stage,names:readonly string[],x:number,z:number,h:number,count:number,tint:number,width:number,o:{lean?:number;ruffle?:number;y?:number;sway?:number}={}){
 const y=o.y??s.relief.height(x,z)-.05
 for(let i=0;i<count;i++){
  const az=i*2.4+s.rng(),r=s.rng()*.10,len=h*s.between(.55,1),phase=s.rng()
  // 수면에 닿은 잎은 그대로 눕는다.
  const top=min(len,5.55-y),spill=max(0,len-top)
  const path=curve(x+cos(az)*r,y,z+sin(az)*r,top,az,(o.lean??.22)*len+spill,len*s.between(-.07,.07))
  strip(s,s.pick(names),path,{width:width*s.between(.75,1.2)*min(1,.34+len*.24),taper:t=>min(1,.55+(1-t)*2.2),across:vec(-sin(az),0,cos(az)),tint:hue(tint).multiplyScalar(s.between(.65,1.25)),
   phase,rows:modestRows(len),sway:[0,(o.sway??.34)*min(3,len)],fold:.35,twist:s.between(-1.4,1.4),ruffle:o.ruffle,ao:[.30,1]})
 }
}
const modestRows=(len:number)=>max(4,min(10,Math.round(len*3)))
// 부챗살이나 덤불 모양 표본을 살짝 휜 판으로 세운다.
export function card(s:Stage,name:string,x:number,y:number,z:number,h:number,yaw:number,o:{tint?:number;gain?:number;bend?:number;lean?:number;sway?:number;thin?:number;tilt?:T.Vector3}={}){
 const c=cell(s,name)
 if(!c)return
 const w=s.leaves,first=w.count,n=4,width=h*c.ratio,color=hue(o.tint??0xffffff).multiplyScalar(o.gain??1),phase=s.rng(),rise=o.tilt??up
 const across=vec(cos(yaw),0,-sin(yaw)),out=vec(sin(yaw),0,cos(yaw))
 for(let j=0;j<=n;j++)for(let i=0;i<=n;i++){
  const u=i/n*2-1,t=j/n,back=(o.bend??.18)*width*(u*u-.35)*t+(o.lean??0)*h*t*t
  const p=vec(x,y,z).addScaledVector(across,u*width/2).addScaledVector(rise,h*t).addScaledVector(out,back)
  bright.copy(out).multiplyScalar(.6).addScaledVector(across,u*.35).addScaledVector(up,.6).normalize()
  w.add(p,bright,c.u+c.du*i/n,c.v+c.dv*t,color,.5+.5*t,o.thin??.6,t*(o.sway??.3),phase)
 }
 w.grid(first,n,n)
}
export function bush(s:Stage,names:readonly string[],x:number,z:number,h:number,tint=0xffffff,o:{y?:number;sway?:number;gain?:number}={}){
 const y=o.y??s.relief.height(x,z)-.03,turn=s.rng()*PI,name=s.pick(names)
 for(let k=0;k<3;k++)card(s,name,x,y,z,h*s.between(.8,1.05),turn+k*PI/3,{tint,bend:s.between(.1,.3),lean:s.between(-.12,.3),sway:o.sway??.35,gain:(o.gain??1)*s.between(.8,1.2)})
}
// 감태와 다시마 숲. 굵은 자루 하나에서 넓은 잎이 물살 방향으로 뻗는다.
export function kelp(s:Stage,x:number,z:number,h:number,leaves:number){
 const y=s.relief.height(x,z)-.04,az=s.rng()*tau,path=curve(x,y,z,h,az,h*s.between(.04,.16),h*.03),phase=s.rng(),stalk=hue(0x5c4a1d),reach=min(1,h*.24)
 s.soft.tube(path,10,6,t=>.030*(1-t*.6)+.010,t=>({c:stalk,ao:.35+.65*t,thin:.15,sway:t*reach}),phase)
 // 바위를 움켜쥔 뿌리.
 for(let i=0;i<6;i++){
  const a=i*1.05+phase*6,r=.17+.05*sin(i*4)
  s.soft.tube(new T.CatmullRomCurve3([vec(x,y+.15,z),vec(x+cos(a)*r*.6,y+.09,z+sin(a)*r*.6),vec(x+cos(a)*r,s.relief.height(x+cos(a)*r,z+sin(a)*r)-.02,z+sin(a)*r)]),4,4,()=>.017,()=>({c:stalk,ao:.6}))
 }
 const drift=s.rng()*tau
 for(let i=0;i<leaves;i++){
  const t=(h<2.8?.42:.24)+(h<2.8?.58:.76)*(i+.6)/leaves,p=path.getPointAt(min(1,t)),a=drift+i*2.4,len=s.between(1.0,1.95)*(1.1-t*.3),rise=s.between(-.28,.42)
  const w0=t*reach,end=vec(p.x+cos(a)*len*.8,min(5.6,p.y+len*rise),p.z+sin(a)*len*.8)
  const leaf=new T.CatmullRomCurve3([p,vec(p.x+cos(a)*len*.38,p.y+len*(rise*.55+.10),p.z+sin(a)*len*.38),end.clone().lerp(p,.2).add(vec(0,.04,0)),end])
  strip(s,s.pick(['kelp0','kelp1','kelp3','kelp3']),leaf,{width:s.between(.24,.42),taper:t=>min(1,(1.02-t)*5)**.6,across:vec(-sin(a),s.between(-.5,.5),cos(a)),tint:hue(s.pick([0xe2c98a,0xc9bb70,0xaaa65e])).multiplyScalar(s.between(.62,1.1)),phase,
   sway:[w0,min(1,w0+.34)],ruffle:.22,twist:s.between(-.9,.9),rows:6,thin:.85,ao:[.55,1]})
 }
}
// 연잎 아랫면. 잎맥이 중심에서 퍼지고 햇빛이 비쳐 가장자리가 밝다.
export function pad(s:Stage,x:number,z:number,r:number,tint:number){
 const w=s.soft,y=5.62+s.rng()*.1,first=w.count,rings=5,n=36,notch=s.rng()*tau,edge=hue(tint),core=hue(0x5a2f22),phase=s.rng(),down=vec(0,-1,0)
 for(let j=0;j<=rings;j++)for(let i=0;i<=n;i++){
  const t=j/rings,a=notch+.10+(tau-.20)*i/n,vein=.5+.5*cos(a*17),q=r*t*(1+.03*sin(a*5+phase*9))
  w.add(vec(x+cos(a)*q,y+.03*r*sin(a*3+phase*7)*t-.05*r*t*t*vein,z+sin(a)*q),bright.copy(down).add(vec(cos(a)*.3,0,sin(a)*.3)).normalize(),0,0,
   core.clone().lerp(edge,min(1,t*1.5)*(.55+.45*vein)),1,.55+.35*vein,.10,phase)
 }
 w.grid(first,n,rings)
 const foot=vec(x+s.between(-.7,.7),0,z+s.between(-.5,.3));foot.y=s.relief.height(foot.x,foot.z)-.03
 s.soft.tube(new T.CatmullRomCurve3([foot,vec(foot.x+.12,1.9,foot.z+.1),vec(x-.14,3.9,z),vec(x,y,z)]),14,6,()=>.021,t=>({c:hue(0x75632c),ao:.4+.6*t,thin:.3,sway:.10}),phase)
}
// 흰동가리가 사는 말미잘. 줄기는 갈색이고 끝은 부풀어 연한 보랏빛이 돈다.
export function anemone(s:Stage,x:number,y:number,z:number,r:number,count:number,colors=[0x7a5a34,0xc9a46a,0xe6b6d8]){
 const [dark,mid,tip]=colors.map(hue)
 s.soft.tube(new T.CatmullRomCurve3([vec(x,y-.2,z),vec(x,y+.05,z),vec(x,y+.2,z)]),5,18,t=>r*(.62+.34*t*t),t=>({c:hue(0x8a4638),ao:.4+.5*t,thin:.2}))
 for(let i=0;i<count;i++){
  const a=i*2.39996,d=Math.sqrt((i+.5)/count),q=r*.96*d,h=(.42+.26*s.rng())*(1.08-.34*d*d),out=.05+d*.27,phase=a*.07+d*.5
  const p0=vec(x+cos(a)*q,y+.17-.07*d*d,z+sin(a)*q)
  const p=[p0,vec(p0.x+cos(a)*out*.35,p0.y+h*.42,p0.z+sin(a)*out*.35),vec(p0.x+cos(a)*out*.75+.05*sin(i),p0.y+h*.80,p0.z+sin(a)*out*.75+.05*cos(i*3)),vec(p0.x+cos(a)*out+.07*sin(i*2),p0.y+h*(1-.2*d),p0.z+sin(a)*out)]
  s.soft.tube(new T.CatmullRomCurve3(p),9,6,t=>r*(t<.80?.040-.012*t:t<.97?.034+.030*sin((t-.80)/.17*PI*.5):.02),
   t=>({c:t<.72?dark.clone().lerp(mid,t/.72):mid.clone().lerp(tip,(t-.72)/.28),ao:.28+.72*min(1,t*1.4),thin:.30+.45*t,sway:.50*t}),phase)
 }
}
