import * as T from 'three'
import {grid,normals,mix,smooth,type Kit,type V,type Tint,type Geo,type LeafOpt} from './kit.ts'
import {G,UP,add,sub,dir,arc,along,aim,last,cupFlower} from './models.ts'

// 벌레를 잡는 식물 네 종. 사진에서 오린 면을 속이 빈 통, 여닫는 덫, 이슬 맺힌 털로 세운다.
const unit=(a:V):V=>{const l=Math.hypot(...a)||1;return [a[0]/l,a[1]/l,a[2]/l]}
const tone=(a:V,b:V,t:number):V=>[mix(a[0],b[0],t),mix(a[1],b[1],t),mix(a[2],b[2],t)]
type Grid=ReturnType<typeof grid>
const paint=(g:Grid,f:(i:number,j:number)=>V)=>{g.c=new Float32Array(g.p.length);for(let j=0;j<=g.ny;j++)for(let i=0;i<=g.nx;i++)g.c.set(f(i,j),(j*(g.nx+1)+i)*3)}

// 덫 한쪽 잎. 닫힌 자세로 만든다. y 가 경첩, z 가 입구 쪽, side 쪽으로 배가 부르다. 길이는 1이다.
function lobe(k:Kit,side:number,red:number){
 const R=(s:number)=>Math.sqrt(Math.max(.004,1-Math.abs(s)**2.6)),nx=26,ny=14
 const at=(s:number,t:number,off=0):V=>{const r=R(s);return [side*(.16*r*Math.sin(Math.PI*t**.75)+off*Math.sqrt(r)),s*.5,.5*r*t]}
 const h=k.get('c_trapin').head,hw=h.aspect*h.span/2,a=grid(nx,ny),b=grid(nx,ny)
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  const q=j*(nx+1)+i,s=i/nx*2-1,t=j/ny,x=s*.86,lo=.15+(x<0?.18:.22*x*x)*x,hi=.95-.42*x*x
  a.p.set(at(s,t),q*3);a.u.set([.5+x/hw*.5,(mix(lo,hi,t)-h.low)/h.span],q*2)
  b.p.set(at(s,t,.018),q*3);b.u.set([.93-.82*R(s)*t,mix(.05,.95,i/nx)],q*2)
 }
 normals(a);normals(b)
 const ripe=tone([.95,1.02,.7],[1.2,.3,.44],red),edge:V=[.9,1.08,.62]
 paint(a,(i,j)=>tone(ripe,edge,smooth(.72,.98,j/ny+.12*Math.abs(i/nx*2-1)**4)));paint(b,(_,j)=>tone([.82,1.02,.62],[.95,1.12,.72],j/ny))
 k.put('c_trapin',a,new T.Matrix4());k.put('c_trapout',b,new T.Matrix4())
 // 두꺼운 테두리와 서로 어긋나게 맞물리는 가시
 const rim:V[]=[];for(let i=0;i<=24;i++)rim.push(at((i/12-1)*.985,1,.009));k.tube('c_stemgreen',rim,.013,.013,{sides:6,seg:40,tint:[1.05,1.2,.62]})
 for(let i=0;i<16;i++){
  const s=(i+.5+side*.25)/16*1.9-.95,p=at(s,.99,.009),l=(.13+.1*R(s))*k.r(.88,1.08),d:V=[-side*.34,s*.42,1],e=add(p,d,l*.55),f=add(p,[-side*.62,s*.5,.92],l)
  k.tube('c_stemgreen',[add(p,d,-.02),e,f],.0125,.002,{sides:5,seg:6,tint:[1.55,1.6,.95]})
 }
 for(const s of [-.24,.02,.26]){const p=at(s,.42+Math.abs(s)*.3);k.tube('c_stemgreen',[p,add(p,[-side*.075,0,.03])],.006,.002,{sides:5,seg:3,tint:[.9,.35,.3]})}
}
type Halves=[T.Group,T.Group]
function trap(k:Kit,[r,l]:Halves,at:V,to:V,up:V,size:number,open:number){
 const group=new T.Group(),a=new T.Group(),b=new T.Group();a.add(r.clone());b.add(l.clone());group.add(a,b);group.applyMatrix4(k.frame(at,to,up,size))
 const set=(shut:number)=>{const w=mix(open,-.035,shut);a.rotation.y=w;b.rotation.y=-w;group.updateMatrixWorld(true)}
 set(0);k.traps.push({group,set})
}
// 덫을 받치는 날개 달린 잎자루. 사진의 그늘 없는 왼쪽 절반을 양쪽에 비춰 쓴다.
function petiole(k:Kit,o:LeafOpt){
 const nx=10,ny=18,g=grid(nx,ny),b=o.bend??.7,fold=o.fold??.25,ph=k.r(0,6);let y=0,z=0,old=0
 for(let j=0;j<=ny;j++){
  const t=j/ny,q=b*(t*.55+t*t*.45);if(j){y+=Math.cos((q+old)/2)/ny;z-=Math.sin((q+old)/2)/ny;old=q}
  const w=.27*(o.wide??1)*mix(.2,1,smooth(-.05,.62,t))*(1-smooth(.8,1.02,t)*.86)
  for(let i=0;i<=nx;i++){const s=i/nx*2-1,m=Math.abs(s),n=fold*m*w+.02*m*m*Math.sin(t*11+ph+(s>0?2:0)),c=j*(nx+1)+i;g.p.set([s*w,y+n*Math.sin(q),z+n*Math.cos(q)],c*3);g.u.set([.5-.3*m*Math.min(1,w/.2),.09+t*.66],c*2)}
 }
 normals(g);k.put('c_dioleaf',g,k.frame(o.at,o.to,o.up,o.len),o.tint)
}
function flytrap(k:Kit,n:number){
 k.pot();const c=[4,7,9,11,11][n-1],len=[.16,.26,.35,.41,.41][n-1],size=[.11,.18,.26,.33,.33][n-1],red=[.05,.35,.85,1,1][n-1],both:Halves=[k.apart(()=>lobe(k,1,red)),k.apart(()=>lobe(k,-1,red))]
 for(let i=0;i<c;i++){
  // 바깥 잎은 눕고, 가운데 새잎은 서서 아직 덜 벌어져 있다.
  const f=i/c,a=i*G+1.15,e=mix(n<3?.72:.42,1.15,f**1.2),young=n>1&&i>=c-2,o={at:[Math.cos(a)*.035,n<3?.012:-.004,Math.sin(a)*.035] as V,to:dir(a,e),up:UP,len:len*mix(1.08,.82,f)*k.r(.92,1.06),bend:.42,fold:.3,tint:[.92,.98,.75] as V}
  petiole(k,o);const p=k.tip(o),s=size*(young?.62:k.r(.86,1.08)),q=unit(add(p.to,UP,.12))
  k.tube('c_stemgreen',[add(p.at,p.to,-.05),add(p.at,q,s*.05)],s*.028,s*.024,{tint:[1.05,1.15,.65]})
  trap(k,both,add(p.at,q,s*.54),q,unit(add(p.up,[0,.35,.5])),s,young?.2:k.r(.86,1.04))
 }
 if(n===5)for(const [a,h,m] of [[1.9,1.12,3],[.2,.86,2]]){
  const q=arc([Math.cos(a)*.03,-.02,Math.sin(a)*.03],a,1.5,h,.1,7);k.tube('c_stemgreen',q,.017,.011,{tint:[1.0,1.08,.72]})
  for(let i=0;i<m+2;i++){const b=i*G+a,t=along(q,1-.05*i),r=arc(t,b,1.05-.1*i,.13+.015*i,.25,4);k.tube('c_stemgreen',r,.0075,.006,{tint:[1.05,1.15,.7]});if(i<m)cupFlower(k,'dioflower',last(r),unit([Math.cos(b)*.55,.62,Math.sin(b)*.4+.55]),.125,.16,{tint:1.12});else k.solid('diobud',{at:last(r),to:aim(r),len:.075,fat:1,tint:[1.15,1.25,.85]})}
 }
}

// 통 하나. 바닥 중심이 at, 입구가 yaw 쪽을 본다. 높이의 기준은 H 다.
function jug(k:Kit,p:number,at:V,H:number,yaw:number,open:number,green:number){
 const body=p?'nepbodyb':'nepbodya',h=k.get('c_'+body).head,pr=h.prof!,wide=h.aspect*h.span*(p?1.32:1.2),Hb=.72,lift=p?.25:.29
 const m=new T.Matrix4().compose(new T.Vector3(...at),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw),new T.Vector3(H,H,H)),W=(v:V)=>new T.Vector3(...v).applyMatrix4(m).toArray() as V,D=(v:V)=>new T.Vector3(...v).transformDirection(m).toArray() as V
 const row=(v:number)=>{let l=0,r=0;for(let i=-2;i<=2;i++){const x=Math.min(19.5,Math.max(1,v*24+i*.6)),j=x|0;l+=mix(pr[j][0],pr[j+1][0],x-j)/5;r+=mix(pr[j][1],pr[j+1][1],x-j)/5}return [(l+r)/2,(r-l)/2]}
 const tint=tone([1.15,1.15,1.15],[.66,1.0,.3],green),wash=green*.8
 const back=(f:number)=>((1-Math.cos(f))/2)**1.35
 const skin=(v:number,f:number,s=1):V=>{const e=row(v)[1]*wide*Hb*(v<.13?Math.sqrt(1-(1-v/.13)**2):1)*(1+.1*smooth(.86,1,v)),up=smooth(.45,1,v),b=back(f),x=e*s*(1-.55*b*b*up);return [Math.sin(f)*x,Hb*v+lift*b*up,Math.cos(f)*x-.1*(1-v)**2-.05*b*up]}
 const ns=40,ny=34,a=grid(ns,ny),b=grid(ns,10)
 for(let j=0;j<=ny;j++)for(let i=0;i<=ns;i++){const q=j*(ns+1)+i,f=i/ns*Math.PI*2-Math.PI,v=j/ny,[c,e]=row(v);a.p.set(skin(v,f),q*3);a.u.set([c+e*.62*(Math.abs(f)<Math.PI/2?f:Math.sign(f)*Math.PI-f)/(Math.PI/2),mix(.03,.89,v)],q*2)}
 for(let j=0;j<=10;j++)for(let i=0;i<=ns;i++){const q=j*(ns+1)+i,f=i/ns*Math.PI*2-Math.PI,t=j/10;b.p.set(skin(1-.5*t,f,.965-.05*Math.min(1,t*4)),q*3);b.u.set([.5+.3*Math.sin(f),mix(.62,.3,t)+.12*back(f)],q*2)}
 normals(a,true);normals(b,true);paint(b,(_,j)=>{const t=1-.75*smooth(.1,1,j/10);return [t,t,t]})
 k.put('c_'+body,a,m,tint,0,wash);k.put('c_nepin',b,m,tone(p?[1.1,1.1,.75]:[1.2,.98,.84],[1.1,1.4,.7],green),0,(p?.35:.5)+wash*.5)
 // 반들거리는 줄무늬 테두리
 const ring:V[]=[];for(let i=0;i<=44;i++)ring.push(W(skin(1,Math.PI+i/44*Math.PI*2,1.03)));k.tube(p?'c_neprimb':'c_neprima',ring,.036*H,.036*H,{sides:12,seg:90,tint:tone(p?[1.1,.62,.66]:[1.25,1.05,.95],[.75,1.1,.35],green),wash,tip:false,rough:.02})
 // 앞쪽의 두 줄 날개
 for(const f of [-.34,.34]){const w:V[]=[];for(let i=0;i<=10;i++){const r=skin(mix(.1,.95,i/10),f,1.02);w.push(W(r))}k.tube('c_stemgreen',w,.011*H,.008*H,{sides:5,seg:24,tint:tone(p?[.55,.3,.25]:[1.0,.42,.36],[.8,1.1,.4],green),wash:.6})}
 const neck=skin(1,Math.PI,1),w=mix(-.8,p?.95:.72,open),to=D([0,Math.sin(w),Math.cos(w)]),up=D([0,Math.cos(w),-Math.sin(w)])
 k.tube('c_stemgreen',[W(add(neck,[0,-.05,-.01])),W(add(neck,[0,.02,.01]))],.04*H,.03*H,{tint:tone([1.1,.6,.45],[1.1,1.3,.6],green),wash:.4})
 const lid=(p?.19:.205)*H;k.disc('neplid',{at:add(add(W(neck),to,lid*.93),up,.012*H),to:up,up:to,r:lid,shape:(x,q)=>.16*(1-x*x)+.03*Math.sin(q*3)*x*x,tint:tone([1.25,1.1,1.05],[.7,1.15,.35],green),wash})
}
function nepenthes(k:Kit,n:number,p:number){
 k.pot();const c=[4,6,7,8][n-1],h=[.05,.12,.26,.38][n-1],len=[.32,.52,.82,.95][n-1],H=[.15,.25,.46,.62][n-1],green=[.9,.62,.22,0][n-1],open=[0,.45,.92,1][n-1]
 k.tube('c_stemgreen',[[0,-.06,0],[.015,h*.5,.01],[0,h+.04,0]],.034,.022,{tint:[.95,.95,.6],knots:c})
 for(let i=0;i<c;i++){
  const f=i/c,a=i*G+.75,o:LeafOpt={at:[Math.cos(a)*.015,h*f,Math.sin(a)*.015],to:dir(a,mix(n>2?.66:.54,1.08,f)),up:UP,len:len*mix(1,.72,f)*k.r(.92,1.05),wide:1.02,bend:mix(1.0,1.15,f),fold:.2,wave:.02,tint:[.95,1.02,.8]}
  k.leaf('nepleaf',o);if(i>=c-1||(n>2&&i===c-2&&!p))continue
  // 잎 끝 덩굴손이 아래로 내려가 통 바닥을 받친다.
  const t=k.tip(o),out:V=[Math.cos(a),0,Math.sin(a)],rt=Math.hypot(t.at[0],t.at[2]),s=H*k.r(.86,1.06)*(n>2&&i%3===2?.82:1),big=n>2
  const r=big?Math.max(rt+.06,.84+s*.17):rt+.045+s*.16,y=big?Math.max(-.85,t.at[1]-s*1.28):Math.max(.0,t.at[1]-s*1.1),P:V=[out[0]*r,y,out[2]*r]
  const g=big?-.055:-.03,pts:V[]=[add(t.at,t.to,-.02),add(add(t.at,t.to,.05),[0,-.01,0]),[out[0]*(r-s*.24),mix(y,t.at[1],.62),out[2]*(r-s*.24)],[out[0]*(r-s*.25),mix(y,t.at[1],.22),out[2]*(r-s*.25)],[out[0]*(r-s*.15),y+g*.2,out[2]*(r-s*.15)],[P[0],y+.02*s,P[2]]]
  k.tube('c_stemgreen',pts,.0085*Math.max(.7,len),.012*Math.max(.7,len),{tint:[1.15,1.05,.6]})
  jug(k,p,P,s,Math.atan2(out[0]*.75,out[2]*.75+.55),open*(i===c-3&&n===3?.35:1),Math.min(1,green+(i>c-4&&n===4?.18:0)))
 }
}

function butterwort(k:Kit,n:number){
 k.pot();const c=[5,8,10,10][n-1],len=[.24,.42,.52,.54][n-1]
 for(let i=0;i<c;i++){const f=i/c,a=i*G+.4;k.leaf(i%3===1?'pinleaf2':'pinleaf',{at:[Math.cos(a)*.03,.012+f*.02,Math.sin(a)*.03],to:dir(a,mix(.16,.75,f**1.4)),up:UP,len:len*mix(1.06,.66,f)*k.r(.92,1.06),wide:i%3===1?1.0:1.22,bend:mix(.42,.7,f),fold:.12,cup:-.55,wave:.025,tint:[k.r(.84,.94),k.r(.9,.98),.82]})}
 if(n<3)return
 const m=n===3?3:5;for(let i=0;i<m;i++){
  const a=i*G+1.3,h=(n===3?.42:.7)*k.r(.78,1.12),q=arc([Math.cos(a)*.04,0,Math.sin(a)*.04],a,1.36,h,n===3?1.5:.5,8);k.tube('c_stemgreen',q,.0085,.0065,{tint:[1.0,.92,.62]})
  const e=last(q);if(n===3){k.solid('diobud',{at:e,to:aim(q),len:.085,fat:1,wide:.75,wash:.85,tint:[1.0,.75,1.7]});continue}
  const to=unit([Math.cos(a)*.5,.12,Math.sin(a)*.3+.8]),tail:V[]=[e,add(e,to,-.05),add(add(e,to,-.12),[0,-.035,0])]
  k.tube('c_stemgreen',tail,.02,.004,{wash:.9,tint:[1.05,.75,1.75],taper:.8});for(let j=0;j<5;j++)k.leaf('lily',{at:add(e,to,-.012),to:unit(add([to[0]*.3,to[1]*.3,to[2]*.3],[Math.cos(j*1.257)*to[2],Math.sin(j*1.257),-Math.cos(j*1.257)*to[0]])),len:.045,wide:1.6,bend:.1,tint:[.75,.8,.6]})
  k.disc('pinflower',{at:e,to,up:UP,r:.155,shape:(x,w)=>.12*x**1.5-.1*x*x*smooth(.2,1,Math.sin(w+Math.PI)),tint:[1.65,1.6,1.6]})
 }
}

// 끈끈이주걱 잎 하나. 가장자리 털은 길고 안쪽 털은 짧으며, 끝마다 이슬이 달린다.
type Dew=[V,number]
function spoon(k:Kit,at:V,a:number,e:number,len:number,r:number,red:number,dew:Dew[]){
 const q=arc(at,a,e,len,.35,6),c=last(q),d=unit(aim(q)),n=unit(add(sub(UP,[d[0]*d[1],d[1]*d[1],d[2]*d[1]]),[0,.1,.25])),x=unit([d[1]*n[2]-d[2]*n[1],d[2]*n[0]-d[0]*n[2],d[0]*n[1]-d[1]*n[0]]),mid=add(c,d,r*.8)
 const hot=tone([.95,1.15,.42],[1.5,.12,.15],red),stem=tone([1.1,1.25,.6],[1.3,.4,.27],red)
 k.tube('c_stemgreen',q,.008+r*.05,.006+r*.06,{tint:stem,wash:.85})
 k.disc('drolam',{at:mid,to:n,up:d,r:r*1.08,shape:s=>.1*s*s,tint:tone([1.25,1.75,.5],[1.35,.95,.88],red),wash:mix(1,.0,red)})
 // 사진 오른쪽에는 잡힌 벌레가 있어, 깨끗한 왼쪽 절반을 비춰 쓴다.
 const g=k.lots.get('c_drolam')!.at(-1)!.geo,cu=k.get('c_drolam').head.cu??.5;for(let i=0;i<g.u.length;i+=2)if(g.u[i]>cu)g.u[i]=2*cu-g.u[i]
 const spot=(w:number,s:number):V=>[0,1,2].map(i=>mid[i]+(x[i]*Math.cos(w)*.88+d[i]*Math.sin(w))*r*s+n[i]*r*.1*s*s) as V
 const hair=(w:number,s:number,l:number,lean:number)=>{const p=spot(w,s),o=unit([0,1,2].map(i=>x[i]*Math.cos(w)+d[i]*Math.sin(w)) as V),f=unit(add([n[0]*(1-lean),n[1]*(1-lean),n[2]*(1-lean)],o,lean)),m=add(p,f,l*.55),t=add(add(m,f,l*.42),n,l*.16);k.tube('c_stemgreen',[p,m,t],.0021+r*.012,.0014+r*.006,{sides:4,seg:4,wash:.95,tint:hot});dew.push([t,(.0035+r*.03)*k.r(.8,1.2)])}
 const m=r<.07?16:28;for(let i=0;i<m;i++)hair(i/m*Math.PI*2+k.r(-.06,.06),.96,r*k.r(.62,.95),k.r(.72,.95));for(let i=0;i<m*.55;i++)hair(i*G,Math.sqrt((i+.5)/(m*.55))*.84,r*k.r(.14,.3),.25)
}
// 이슬은 속의 붉은 알과, 반사된 빛만 더하는 투명한 겉껍질로 이루어진다.
function drops(k:Kit,dew:Dew[]){
 const g=new T.SphereGeometry(1,10,8),core=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.MeshPhysicalMaterial({color:0x9c1020,roughness:.3}),dew.length),shell=new T.InstancedMesh(g,new T.MeshPhysicalMaterial({color:0x2a0a0a,roughness:.06,transparent:true,blending:T.AdditiveBlending,depthWrite:false,envMapIntensity:3.2,ior:1.6,clearcoat:1,clearcoatRoughness:.04}),dew.length),m=new T.Matrix4()
 dew.forEach(([p,r],i)=>{core.setMatrixAt(i,m.makeScale(r*.68,r*.85,r*.68).setPosition(...p));shell.setMatrixAt(i,m.makeScale(r,r*1.12,r).setPosition(...p))});shell.renderOrder=2;k.extra.push(core,shell)
}
function sundew(k:Kit,n:number){
 k.pot();const c=[6,10,14,15][n-1],r=[.05,.085,.112,.118][n-1],len=[.1,.2,.3,.32][n-1],red=[.3,.7,1,1][n-1],dew:Dew[]=[]
 for(let i=0;i<c;i++){const f=i/c,a=i*G+.5;spoon(k,[Math.cos(a)*.025,n<3?.03:.012,Math.sin(a)*.025],a,mix([.62,.5,.3,.3][n-1],1.2,f**1.15),len*mix(1.12,.62,f)*k.r(.9,1.08),r*mix(1.05,.72,f)*k.r(.92,1.05),red*k.r(.85,1),dew)}
 if(n===4)for(const [a,h] of [[1.75,.98],[4.6,.8]]){
  const q=arc([Math.cos(a)*.02,0,Math.sin(a)*.02],a,1.5,h,.12,8),e=last(q),s=a<3?1:-1,curl:V[]=[e,add(e,[.05*s,.055,0]),add(e,[.12*s,.06,.01]),add(e,[.155*s,.01,.015]),add(e,[.13*s,-.035,.02])]
  k.tube('c_stemgreen',q,.0095,.007,{tint:[1.45,.72,.5],wash:.5});k.tube('c_stemgreen',curl,.007,.005,{tint:[1.45,.72,.5],wash:.5})
  for(let i=0;i<5;i++)k.solid('diobud',{at:along(curl,.3+.17*i),to:unit([.15*s,.8-.35*i,.25]),len:.05,fat:1,wide:.8,wash:.5,tint:[1.5,.8,.6]})
  const f=add(e,[-.012*s,.035,.01]);k.tube('c_stemgreen',[e,f],.006,.006,{tint:[1.45,.72,.5],wash:.5});cupFlower(k,'droflower',f,unit([-.2*s,.45,.85]),.095,.16,{tint:1.45})
 }
 drops(k,dew)
}
export const hunters:Record<string,(k:Kit,n:number,p:number)=>void>={flytrap,nepenthes,butterwort,sundew}
