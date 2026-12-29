import * as T from 'three'
import {Patch,modest,placed,type Kit,type Look} from './forestKit.ts'

const {sin,cos,PI,pow,abs,exp,max,min,round}=Math
export const tau=PI*2
export const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
export const rgb=(r:number,g=r,b=r)=>new T.Color(r,g,b)
export type P=T.Vector3
export const clamp=(x:number)=>max(0,min(1,x))
export const smooth=(n:number)=>{const t=clamp(n);return t*t*(3-2*t)}
export const turn=(angle:number,r=1,h=0)=>v(cos(angle)*r,h,sin(angle)*r)
export const seed=(n:number)=>()=>((n=Math.imul(1664525,n)+1013904223|0)>>>0)/4294967296
export const up=v(0,1)

export function ground(x:number,z:number){
 const edge=smooth((max(abs(x)-1.3,abs(z-.9)-.33))/.65)
 const path=smooth((-z-1.4)/2.5)*(1-smooth((abs(x)-1.32)/1.28))
 return .5+edge*(.105*sin(x*1.94-z)*cos(z*1.32)+.04*cos(4.15*x+z*3)+.022*sin(8*x-5*z)
  +.23*exp(-((x-2.7)**2+(z+.28)**2))+.22*exp(-((x+3.7)**2+(z-1)**2))
  +smooth((-z-1.7)/5)*(.96+.37*sin(x*1.84))*(1-.94*path)
  +.72*smooth((-z-10.44)/2.5))
}
export const slope=(x:number,z:number)=>v(ground(x-.08,z)-ground(x+.08,z),.16,ground(x,z-.08)-ground(x,z+.08)).normalize()

// 텍스처 한 장(4096×3072)에서 잎 하나가 차지하는 칸. 값은 왼쪽, 아래, 오른쪽, 위.
export type Cell=[number,number,number,number]
const cell=(x:number,y:number,w:number,h:number):Cell=>[x/4096,1-(y+h)/3072,(x+w)/4096,1-y/3072]
const row=(n:number,x:number,y:number,w:number,h:number,pad=6)=>Array.from({length:n},(_,i)=>cell(x+i*w+pad,y+pad,w-2*pad,h-2*pad))
export const cells={
 oak:row(8,2560,2560,192,512),
 green:row(4,3072,2048,256,512),
 ivy:row(3,3072,1536,256,256),
 spray:[...row(2,1024,1024,512,512,3),...row(2,1024,1536,512,512,3)],
 pad:cell(3836,126,222,250),
 nettle:cell(1398,636,232,300),
 dock:cell(2194,500,548,296),
 grass:cell(2519,1728,13,240),
 stem:cell(3078,1796,52,248),
 wood:cell(3140,1796,120,248),
}
// 칸을 가득 채워 담은 잎의 실제 너비 비율
export const slim={oak:[.43,.52,.45,.50,.61,.60,.59,.50],green:[.52,.73,.74,.71],ivy:[1.06,1.02,.96]}
export const spot=(c:Cell,a:number,b:number):[number,number]=>[c[0]+(c[2]-c[0])*a,c[1]+(c[3]-c[1])*b]

export type Stage={kit:Kit;rnd:()=>number;bark:Patch;rock:Patch;log:Patch;scan:Patch;floor:Patch
 plants:Patch[];still:Patch[];pools:Patch[];shade:{x:number;z:number;r:number;k:number}[]}
export const zoneOf=(z:number)=>z>3.6?0:z>-2.4?1:z>-7?2:3

export function add(s:Stage,name:string,p:P,yaw:number,size:number,look:Look,tilt:P=up,casts=true){
 const q=new T.Quaternion().setFromUnitVectors(up,tilt).multiply(new T.Quaternion().setFromAxisAngle(up,yaw))
 const set=casts?s.plants:s.still
 set[zoneOf(p.z)].stamp(s.kit.get(name),placed(p,q,size),look)
}

// 곡선을 따라 굵기와 결이 이어지는 가지. 껍질 무늬는 둘레에 정수 번 반복되어 이음매가 없다.
export function branch(batch:Patch,points:P[],width:number,end:number,{steps=16,sides=10,moss=0,cover=0,rough=.05,tint=rgb(1),low=-9}={}){
 const curve=new T.CatmullRomCurve3(points),frames=curve.computeFrenetFrames(steps,false)
 const around=max(1,round(width*2.9)),long=curve.getLength()/2.25
 const knots=points.length*1.7+points[0].x
 let o=v(),a=v(),b=v(),last=-1
 batch.sheet(sides,steps,(u,t)=>{
  const n=round(t*steps)
  if(n!==last){o=curve.getPointAt(t);a=frames.normals[n];b=frames.binormals[n];last=n}
  const f=u*tau
  const lump=sin(f*3+t*9+knots)*.55+sin(f*5-t*17+knots*2)*.35+sin(f*2+t*31)*.3
  const r=(width+(end-width)*pow(t,.85))*(1+lump*rough)
  const p=o.clone().addScaledVector(a,r*cos(f)).addScaledVector(b,r*sin(f))
  const near=smooth((p.y-max(low,ground(p.x,p.z))+.05)/.7)
  return {p,uv:[u*around,t*long],tint,ao:.5+.5*near,mat:[moss,cover,0,.35]}
 })
 return curve
}

// 굽은 뿌리와 가지의 윗면에 실제 이끼 줄기를 심는다.
export function tufts(s:Stage,path:T.CatmullRomCurve3,from:number,to:number,n:number,offset:number){
 const {rnd}=s
 for(let i=0;i<n;i++){
  const t=from+(to-from)*(i+rnd()*.8)/n,p=path.getPointAt(min(1,t)),dir=path.getTangentAt(min(1,t))
  const side=dir.clone().cross(up).normalize(),out=side.clone().cross(dir).normalize()
  if(out.y<.25)continue
  const lean=out.clone().addScaledVector(side,(rnd()-.5)*1.1).normalize()
  p.addScaledVector(lean,offset*(1-t*.62)-.075)
  add(s,'moss'+(i%2),p,rnd()*tau,5.2+rnd()*2.4,{tint:rgb(1.55+rnd()*.4,1.6+rnd()*.3,1.05),sway:.04,thin:.7},lean,false)
 }
}

// 결을 살린 얇은 잎 한 장. 잎맥을 따라 접히고 끝이 처진다.
export function blade(patch:Patch,c:Cell,base:P,axis:P,wide:P,width:number,look:{curl?:number;droop?:number;tint?:T.Color;thin?:number;gloss?:number;sway?:number;ao?:number;steps?:number;across?:number}={}){
 const {curl=.18,droop=.12,tint,thin=.8,gloss=.35,sway=0,ao=1,steps=4,across=2}=look
 const side=wide.clone().normalize(),long=axis.length(),n=side.clone().cross(axis).normalize()
 if(n.y<0)n.negate()
 const phase=abs(base.x*7.3+base.z*3.1)%1
 patch.sheet(across,steps,(u,t)=>{
  const a=u*2-1
  const p=base.clone().addScaledVector(axis,t).addScaledVector(side,a*width*.5)
  p.addScaledVector(n,abs(a)**1.5*width*curl+sin(t*PI*.9)*long*droop-t*t*long*droop*.7)
  return {p,uv:spot(c,u,t),tint,ao:ao*(.72+.28*t),mat:[sway*t,phase,thin,gloss]}
 },side.clone().cross(axis).y<0)
}
export function stem(patch:Patch,points:P[],width:number,end:number,tint:T.Color,sway:[number,number]=[0,0],steps=8,sides=6,skin=cells.stem){
 const curve=new T.CatmullRomCurve3(points),f=curve.computeFrenetFrames(steps,false)
 patch.sheet(sides,steps,(u,t)=>{
  const n=round(t*steps),a=u*tau,r=width+(end-width)*t
  const p=curve.getPointAt(t).addScaledVector(f.normals[n],r*cos(a)).addScaledVector(f.binormals[n],r*sin(a))
  return {p,uv:spot(skin,u,t),tint,ao:.55+.45*smooth(t*2.2),mat:[sway[0]+(sway[1]-sway[0])*t,.3,.3,.3]}
 })
 return curve
}

// 루드베키아 꽃. 꽃잎의 색과 높낮이는 원본 모형에서 옮겼고, 꽃받침 아래로 줄기만 이어 준다.
// kind는 꽃잎 색이다. 0 주황, 1 분홍, 2 흰색, 3 노랑.
export function aster(s:Stage,x:number,y:number,z:number,size:number,kind:0|1|2|3,flat=false,hue=rgb(1)){
 const {rnd}=s,patch=s.plants[zoneOf(z)],R=.53*size
 const center=v(x,y-.03*size,z),base=v(x,ground(x,z)-.06,z).add(turn(x,.16*size))
 const norm=(flat?v(.03,1,.10):v(.23*sin(5*x+z),1,.42+.23*rnd())).normalize()
 const neck=center.clone().addScaledVector(norm,-.42*R)
 const stalk=stem(patch,[base,base.clone().lerp(neck,.5).add(turn(z,.09)),neck.clone().addScaledVector(norm,-.12*size),neck],.014*size+.010,.055*R,rgb(.52,.74,.40),[0,0],10,8)
 for(let j=0;j<5;j++){
  const a=2.4*j+x,len=(.62-.07*j)*size*(.85+rnd()*.3),dir=turn(a,len,len*.42)
  blade(patch,cells.nettle,stalk.getPoint(.12+j*.15),dir,turn(a+PI/2),len*.46,{tint:rgb(1.35,1.45,1.05),steps:4,gloss:.3,thin:.75})
 }
 const q=new T.Quaternion().setFromUnitVectors(up,norm).multiply(new T.Quaternion().setFromAxisAngle(up,rnd()*tau))
 patch.stamp(s.kit.get((size>.6&&!modest?'bloom':'floret')+kind),placed(center,q,R),{tint:hue.clone().multiplyScalar([.84,.80,.62,.80][kind]),thin:.99,gloss:.1})
}

// 버섯, 열매, 솔방울처럼 덩어리째 스캔한 소품을 땅에 놓는다. 크기는 모형의 높이나 너비를 1로 본 값이다.
export function scan(s:Stage,name:string,x:number,z:number,size:number,{y=ground(x,z),sink=.03,yaw=s.rnd()*tau,tilt=up,look={}}:{y?:number;sink?:number;yaw?:number;tilt?:P;look?:Look}={}){
 const part=s.kit.get(name),q=new T.Quaternion().setFromUnitVectors(up,tilt).multiply(new T.Quaternion().setFromAxisAngle(up,yaw))
 s.scan.stamp(part,placed(v(x,y-sink*size,z),q,size),{gloss:.35,...look})
 if(part&&y-ground(x,z)<.2)s.shade.push({x,z,r:max(part.size[0],part.size[2])*size*.62,k:.5})
}
