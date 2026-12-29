import * as T from 'three'

// 스캔 부위와 사진 잎을 불러와 한 그루로 조립한다. 길이의 1은 화분 반지름의 약 1.4배다.
export type V=[number,number,number]
// c 는 꼭짓점마다 곱하는 색이다. 덫 안쪽처럼 한 장 안에서 색이 변할 때만 쓴다.
export type Geo={p:Float32Array;n:Float32Array;u:Float32Array;i:ArrayLike<number>;c?:Float32Array}
type Head={k:'part'|'card'|'strip'|'tex'|'sky';at:Record<string,[number,number]>;nv:number;ni:number;lo:V;hi:V;sp:number;big:boolean;tex?:string;leafy?:boolean;
 aspect:number;low:number;span:number;cu?:number;cv?:number;prof?:[number,number][];w:number;h:number}
export type Asset={head:Head;geo?:Geo;map?:T.Texture;normal?:T.Texture;relief?:(u:number,v:number)=>number;raw?:Uint8Array}
export type Library=Map<string,Asset>

const v3=(a:V)=>new T.Vector3(...a)
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t
export const smooth=(a:number,b:number,x:number)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
export function rng(seed:number){return()=>{seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

async function picture(bytes:Uint8Array,color:boolean,wrap:boolean){
 const bitmap=await createImageBitmap(new Blob([bytes as BlobPart],{type:'image/webp'}),{imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'})
 const t=new T.Texture(bitmap)
 t.flipY=false;t.anisotropy=8;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter
 if(color)t.colorSpace=T.SRGBColorSpace
 if(wrap){t.wrapS=T.MirroredRepeatWrapping;t.wrapT=T.RepeatWrapping}
 t.needsUpdate=true
 return t
}
export async function openAsset(name:string,b:Uint8Array):Promise<Asset>{
 const n=new DataView(b.buffer,b.byteOffset).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(b.subarray(4,4+n))) as Head
 const part=(k:string)=>{const [o,l]=head.at[k];return b.slice(4+n+o,4+n+o+l)}
 const a:Asset={head}
 if(head.at.p){
  const q=new Uint16Array(part('p').buffer),m=new Int8Array(part('n').buffer),t=new Uint16Array(part('u').buffer),x=part('i').buffer
  const p=new Float32Array(head.nv*3),no=new Float32Array(head.nv*3),u=new Float32Array(head.nv*2)
  for(let i=0;i<head.nv;i++){
   for(let k=0;k<3;k++){p[i*3+k]=q[i*4+k]/65535*head.sp+head.lo[k];no[i*3+k]=m[i*4+k]/127}
   u[i*2]=t[i*2]/65535;u[i*2+1]=t[i*2+1]/65535
  }
  a.geo={p,n:no,u,i:head.big?new Uint32Array(x):new Uint16Array(x)}
 }
 const wrap=head.k==='strip'||head.k==='tex'
 if(head.at.c)a.map=await picture(part('c'),true,wrap)
 if(head.at.m)a.normal=await picture(part('m'),false,wrap)
 if(name==='cane')for(const t of [a.map!,a.normal!])t.wrapT=T.MirroredRepeatWrapping
 if(head.at.h){
  const bitmap=await createImageBitmap(new Blob([part('h') as BlobPart],{type:'image/webp'})),c=new OffscreenCanvas(256,256).getContext('2d',{willReadFrequently:true})!
  c.drawImage(bitmap,0,0);const d=c.getImageData(0,0,256,256).data
  a.relief=(u,v)=>{
   const x=((u%1)+1)%1*256,y=((v%1)+1)%1*256,x0=x|0,y0=y|0,g=(i:number,j:number)=>d[((255-(j&255))*256+(i&255))*4]/255
   return mix(mix(g(x0,y0),g(x0+1,y0),x-x0),mix(g(x0,y0+1),g(x0+1,y0+1),x-x0),y-y0)
  }
 }
 if(head.at.d)a.raw=part('d')
 return a
}
export function closeLibrary(l:Library){for(const a of l.values()){a.map?.dispose();a.normal?.dispose()}}

// 표면의 성질. [거칠기, 빛 비침, 법선 세기, 결 방향 광택]
type Look={rough:number;thin?:number;bump?:number;coat?:number;sheen?:number}
const looks:[RegExp,Look][]=[
 [/^c_(camellia)$/,{rough:.3,thin:.25,bump:.6}],
 [/^c_(pepper|egg|lily|tulip|blade|corn)$/,{rough:.46,thin:.55,bump:.55}],
 [/^c_(snake)$/,{rough:.38,thin:.08,bump:.4}],[/^c_bean$/,{rough:.6,thin:.6,bump:.4}],[/^c_(kalanchoe)$/,{rough:.5,thin:.3,bump:.4}],
 [/^c_pad/,{rough:.55,thin:.2,bump:.22}],
 [/^c_trap(in|out)$/,{rough:.42,thin:.4,bump:.45}],[/^c_nep(body.|lid)$/,{rough:.36,thin:.22,bump:.45,coat:.25}],[/^c_neprim.$/,{rough:.2,bump:.9,coat:.6}],[/^c_nepin$/,{rough:.3,thin:.3,bump:.3}],[/^c_(pinleaf2?|dioleaf|nepleaf)$/,{rough:.38,thin:.5,bump:.45}],[/^c_drolam$/,{rough:.68,thin:.5,bump:.8}],
 [/^c_tomflower$/,{rough:.7,thin:.5,bump:.3}],
 [/^c_(.*flower|beanside)$/,{rough:.66,thin:.62,bump:.5}],
 [/^c_stem/,{rough:.62,bump:.8}],[/^cane$/,{rough:.55,bump:1}],[/^bark$/,{rough:.95,bump:1}],
 [/^c_/,{rough:.6,thin:.6,bump:.75}],
 [/^pot$/,{rough:.86,bump:1}],[/^soil$/,{rough:1,bump:1.3}],
 [/^(pepper|cherry|eggplant)$/,{rough:.25,bump:.5,coat:.35}],[/^berry$/,{rough:.36,bump:1}],
 [/^dand/,{rough:.7,thin:.55}],[/^(sunhead|lily|iris|tulip|rose|rosebud|azalea|camellia|orchid|orchidbud|waterlily|hydra.*|cactusflower|kalflower|lilybud)$/,{rough:.68,thin:.42,bump:.9}],
 [/^(jade|jadesprig|jadeleaf|aloe|aloeleaf|aeonium|kalanchoe)$/,{rough:.42,thin:.12}],
 [/^(cabbage.*|broccoli|lilyleaves|pitcher|wheatear|sweetsprout)$/,{rough:.6,thin:.3}],
 [/./,{rough:.7}]
]
const back=`
uniform float uThin;
void RE_Direct_Thin(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
 RE_Direct_Physical(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
 float b=saturate(dot(-geometryNormal,directLight.direction));
 reflectedLight.directDiffuse+=b*uThin*directLight.color*BRDF_Lambert(material.diffuseContribution*vec3(1.12,1.12,.62));
}
#undef RE_Direct
#define RE_Direct RE_Direct_Thin
`
function skin(name:string,a:Asset,leafy:boolean,cut?:T.Plane[]){
 const l=leafy&&!name.startsWith('dand')?{rough:.55,thin:.5} as Look:looks.find(x=>x[0].test(name))![1],soft=leafy||a.head.k==='card'||name.startsWith('dand')
 const m=new T.MeshPhysicalMaterial({map:a.map,normalMap:a.normal??null,roughness:l.rough,vertexColors:true,side:T.DoubleSide,shadowSide:T.DoubleSide,
  clearcoat:l.coat??0,clearcoatRoughness:.2,alphaTest:soft?.48:0,clippingPlanes:cut??null,clipShadows:!!cut})
 m.normalScale.setScalar(l.bump??1)
 // 꼭짓점 색의 네 번째 값은 사진 색을 얼마나 남길지다. 풋열매나 다른 꽃 색을 같은 스캔으로 만든다.
 m.onBeforeCompile=s=>{
  s.uniforms.uThin={value:l.thin??0}
  s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+back).replace('#include <color_fragment>','diffuseColor.rgb=mix(vec3(dot(diffuseColor.rgb,vec3(.4,.45,.15))*2.),diffuseColor.rgb,vColor.a)*vColor.rgb*2.55;')
 }
 m.customProgramCacheKey=()=>'plant'
 return m
}

// 사진마다 다른 햇빛 세기를 같은 밝기로 맞춘다.
const tone:Record<string,V>={straw:[.62,.78,.5],straw2:[.62,.78,.5],bean:[.68,.76,.34],glory:[.5,.74,.38],tomleaf:[.4,.5,.24],pumpcot:[.6,.78,.42],sun:[.8,.95,.62],egg:[.72,.88,.62],pepper:[.62,.86,.52],pump:[.78,.88,.62],sweet2:[.8,.95,.75],rose:[.8,.9,.72],rose2:[.8,.9,.72]}
export type Tint=V|number
export type LeafOpt={at:V;to:V;up?:V;len:number;wide?:number;bend?:number;fold?:number;cup?:number;wave?:number;twist?:number;tint?:Tint;roll?:number;wash?:number}
type Lot={geo:Geo;m:T.Matrix4;tint:V;shade:number;wash:number}
// 덫 한 개. set(0) 은 활짝 열린 모습, set(1) 은 닫힌 모습이다.
export type Trap={group:T.Group;set:(shut:number)=>void}

export class Kit{
 lots=new Map<string,Lot[]>()
 extra:T.Object3D[]=[]
 traps:Trap[]=[]
 dug=false
 cut?:T.Plane[]
 floor=0
 constructor(public lib:Library,public rnd:()=>number){}
 r(a:number,b:number){return a+(b-a)*this.rnd()}
 has(name:string){return this.lib.has(name)}
 get(name:string){const a=this.lib.get(name);if(!a)throw Error('부위 없음: '+name);return a}
 put(name:string,geo:Geo,m:T.Matrix4,tint:Tint=1,shade=1,wash=0){
  const t=typeof tint==='number'?[tint,tint,tint] as V:tint
  if(!this.lots.has(name))this.lots.set(name,[])
  this.lots.get(name)!.push({geo,m,tint:t,shade,wash})
 }
 frame(at:V,to:V,up:V=[0,1,0],size=1,roll=0){
  const y=v3(to).normalize();let u=v3(up);if(Math.abs(u.dot(y))>.985)u=Math.abs(y.x)<.7?new T.Vector3(1,0,0):new T.Vector3(0,0,1)
  const z=u.addScaledVector(y,-u.dot(y)).normalize(),x=new T.Vector3().crossVectors(y,z)
  const m=new T.Matrix4().makeBasis(x,y,z);if(roll)m.multiply(new T.Matrix4().makeRotationY(roll))
  return m.scale(new T.Vector3(size,size,size)).setPosition(...at)
 }
 // 스캔 부위. 이음매가 원점, 바깥이 +Y 다.
 part(name:string,o:{at:V;to?:V;up?:V;size:number;roll?:number;tint?:Tint;squash?:V;shade?:number;wash?:number}){
  const m=this.frame(o.at,o.to??[0,1,0],o.up,o.size,o.roll);if(o.squash)m.scale(v3(o.squash))
  this.put(name,this.get(name).geo!,m,o.tint,o.shade,o.wash)
 }
 // 사진 잎. 가운데 맥을 따라 휘고, 양옆이 접히고, 가장자리가 물결친다.
 leaf(card:string,o:LeafOpt){
  const h=this.get('c_'+card).head,nx=8,ny=16,bend=o.bend??.7,fold=o.fold??.25,cup=o.cup??0,wave=o.wave??.03,twist=o.twist??0,ph=this.r(0,6),ph2=this.r(0,6)
  const hw=h.aspect*h.span/2*(o.wide??1),g=grid(nx,ny),cy:number[]=[],cz:number[]=[],ang:number[]=[]
  let y=0,z=0,last=0
  const steps=60,py:number[]=[],pz:number[]=[]
  for(let i=0;i<=steps;i++){const a=i/steps,t=bend*(a*.55+a*a*.45);if(i){y+=Math.cos((t+last)/2)/steps;z-=Math.sin((t+last)/2)/steps}py.push(y);pz.push(z);last=t}
  for(let j=0;j<=ny;j++){
   const a=h.low+j/ny*h.span,q=Math.min(steps,Math.max(0,a*steps)),i=Math.min(steps-1,q|0),f=q-i,t=bend*(Math.max(0,a)*.55+Math.max(0,a)**2*.45)
   cy.push(mix(py[i],py[i+1],f)+(a<0?a:a>1?(a-1)*Math.cos(t):0));cz.push(mix(pz[i],pz[i+1],f)-(a>1?(a-1)*Math.sin(t):0));ang.push(t)
  }
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const k=j*(nx+1)+i,s=i/nx*2-1,a=h.low+j/ny*h.span,x0=s*hw,as=Math.abs(s)
   const lift=fold*Math.abs(x0)*(.75+.25*as)-cup*x0*x0/hw+wave*s*s*(Math.sin(a*8.5+ph+(s>0?1.7:0))+.5*Math.sin(a*19+ph2+s*2))
   const w=twist*Math.max(0,a),x=x0*Math.cos(w)-lift*Math.sin(w),n=x0*Math.sin(w)+lift*Math.cos(w)
   g.p[k*3]=x*(1-fold*.18);g.p[k*3+1]=cy[j]+n*Math.sin(ang[j]);g.p[k*3+2]=cz[j]+n*Math.cos(ang[j])
   g.u[k*2]=i/nx;g.u[k*2+1]=j/ny
  }
  normals(g)
  const w=tone[card],t=typeof o.tint==='number'?[o.tint,o.tint,o.tint]:o.tint??[1,1,1]
  this.put('c_'+card,g,this.frame(o.at,o.to,o.up,o.len,o.roll),w?[t[0]*w[0],t[1]*w[1],t[2]*w[2]]:t as V,1,o.wash)
 }
 // 정면 사진 꽃. 반지름에 따른 높이로 접시, 별, 나팔을 만든다.
 disc(card:string,o:{at:V;to:V;up?:V;r:number;shape:(r:number,q:number)=>number;tint?:Tint;roll?:number;squeeze?:(r:number)=>number;wash?:number}){
  const h=this.get('c_'+card).head,ns=40,nr=12,g=grid(ns,nr),cu=h.cu??.5,cv=h.cv??.5
  for(let j=0;j<=nr;j++)for(let i=0;i<=ns;i++){
   const k=j*(ns+1)+i,r=(j/nr)**1.25,q=i/ns*Math.PI*2,c=Math.cos(q),s=Math.sin(q),e=o.squeeze?o.squeeze(r):r
   g.p[k*3]=c*e;g.p[k*3+1]=o.shape(r,q);g.p[k*3+2]=-s*e
   g.u[k*2]=cu+c*r*.5/h.aspect;g.u[k*2+1]=cv+s*r*.5
  }
  normals(g)
  this.put('c_'+card,g,this.frame(o.at,o.to,o.up,o.r,o.roll),o.tint,1,o.wash)
 }
 // 옆모습 사진의 윤곽을 돌려 만든 입체. 꼬투리와 봉오리에 쓴다.
 solid(card:string,o:{at:V;to:V;up?:V;len:number;fat?:number;wide?:number;roll?:number;bend?:number;tint?:Tint;wash?:number}){
  const h=this.get('c_'+card).head,pr=h.prof!,ny=pr.length-1,ns=16,g=grid(ns,ny),W=h.aspect*h.span*(o.wide??1),fat=o.fat??.8,b=o.bend??0
  for(let j=0;j<=ny;j++)for(let i=0;i<=ns;i++){
   const k=j*(ns+1)+i,[l,r]=pr[j],q=i/ns*Math.PI*2,c=(l+r)/2,e=(r-l)/2,t=j/ny
   g.p[k*3]=(c-.5+e*Math.cos(q))*W;g.p[k*3+1]=(h.low+t*h.span)*(1-b*b*t*t*.16);g.p[k*3+2]=-e*W*fat*Math.sin(q)+b*t*t*.5
   g.u[k*2]=c+e*.93*Math.cos(q);g.u[k*2+1]=t
  }
  normals(g)
  this.put('c_'+card,g,this.frame(o.at,o.to,o.up,o.len,o.roll),o.tint,1,o.wash)
 }
 // 줄기, 뿌리, 지지대. 사진 결을 실제 굵기에 맞춰 감는다.
 tube(skin:string,pts:V[],r0:number,r1:number,o:{tint?:Tint;knots?:number;rough?:number;sides?:number;tip?:boolean;stretch?:number;taper?:number;seg?:number;wash?:number}={}){
  const curve=pts.length===2?new T.LineCurve3(v3(pts[0]),v3(pts[1])):new T.CatmullRomCurve3(pts.map(v3),false,'centripetal'),len=curve.getLength()
  const n=o.seg??Math.max(4,Math.min(70,Math.round(len/Math.max(.028,(r0+r1)*.6)))),ns=o.sides??(r0>.03?12:8),tip=o.tip??true,ny=n+(tip?2:0),g=grid(ns,ny),h=this.get(skin).head,aspect=h.aspect||.5
  const per=Math.PI*Math.max(.008,(r0+r1)/2)/aspect*(o.stretch??1),off=this.r(0,1),ph=this.r(0,6)
  let nrm=new T.Vector3(1,0,0),old=new T.Vector3()
  const p=new T.Vector3(),t=new T.Vector3(),q=new T.Quaternion(),bi=new T.Vector3()
  for(let j=0;j<=ny;j++){
   const a=Math.min(1,j/n);curve.getPointAt(a,p);curve.getTangentAt(a,t)
   if(!j){nrm.set(Math.abs(t.x)<.8?1:0,0,Math.abs(t.x)<.8?0:1);nrm.addScaledVector(t,-nrm.dot(t)).normalize()}else{q.setFromUnitVectors(old,t);nrm.applyQuaternion(q)}
   old.copy(t);bi.crossVectors(t,nrm)
   let r=mix(r0,r1,a**(o.taper??1));if(o.knots){const f=a*o.knots,d=Math.abs(f-Math.round(f));r*=1+.2*Math.exp(-(d*d)*160)}
   const e=j-n;if(e===1){p.addScaledVector(t,r*.55);r*=.72}else if(e===2){p.addScaledVector(t,r*.85);r=.0004}
   for(let i=0;i<=ns;i++){
    const k=j*(ns+1)+i,w=i/ns*Math.PI*2,rr=r*(1+(o.rough??.05)*Math.sin(w*2+a*len*23+ph)*Math.sin(a*len*41+ph)),c=Math.cos(w)*rr,s=Math.sin(w)*rr
    g.p[k*3]=p.x+nrm.x*c+bi.x*s;g.p[k*3+1]=p.y+nrm.y*c+bi.y*s;g.p[k*3+2]=p.z+nrm.z*c+bi.z*s
    g.u[k*2]=i/ns*2;g.u[k*2+1]=off+a*len/per
   }
  }
  normals(g,true)
  this.put(skin,g,new T.Matrix4(),o.tint,1,o.wash)
  return curve
 }
 // 화분의 흙. 흙 사진의 높낮이만큼 실제로 울퉁불퉁하다.
 soil(R=.63,y=0,mound=.05,cutZ=9){
  const a=this.get('soil'),ns=96,nr=44,g=grid(ns,nr)
  for(let j=0;j<=nr;j++)for(let i=0;i<=ns;i++){
   const k=j*(ns+1)+i,r=R*(j/nr)**.8,q=i/ns*Math.PI*2,x=Math.cos(q)*r,z=Math.min(cutZ,-Math.sin(q)*r),e=j/nr
   g.p[k*3]=x;g.p[k*3+2]=z;g.p[k*3+1]=y+mound*(1-e*e)+(a.relief!(x*.72,z*.72)-.5)*.085+(a.relief!(x*2.1+.3,z*2.1)-.5)*.03-.02*smooth(.9,1,e)
   g.u[k*2]=x*.95;g.u[k*2+1]=-z*.95
  }
  normals(g);this.put('soil',g,new T.Matrix4(),[.62,.56,.52],0)
 }
 // 관찰창. 화분 앞을 잘라 내고 흙의 단면을 보여 준다.
 window(z=.3){this.dug=true;
  const a=this.get('soil'),nx=60,ny=50,g=grid(nx,ny),low=-.805,uv=this.get('pot').geo!.u
  const inner=(y:number)=>Math.sqrt(Math.max(0,wall(inside,y)**2-z*z)),outer=(y:number)=>Math.sqrt(Math.max(0,(wall(outside,y)+.012)**2-z*z))
  for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const k=j*(nx+1)+i,y=mix(low,.03,j/ny),w=inner(y)+.012,x=(i/nx*2-1)*w
   g.p[k*3]=x;g.p[k*3+1]=y;g.p[k*3+2]=z-.035+(a.relief!(x*.8,y*.8)-.5)*.055;g.u[k*2]=x*.95+.4;g.u[k*2+1]=y*.95
  }
  normals(g);this.put('soil',g,new T.Matrix4(),[.5,.45,.42],0)
  this.cut=[new T.Plane(new T.Vector3(0,0,-1),z+.012)]
  // 잘린 화분 벽의 두께를 흙색 점토로 메운다.
  for(const s of [-1,1]){
   const c=grid(3,50);for(let j=0;j<=50;j++)for(let i=0;i<=3;i++){const k=j*4+i,y=mix(-.874,.094,j/50),w=mix(y<low?0:inner(y),Math.max(outer(y),y<low?0:inner(y)),(s>0?i:3-i)/3);c.p[k*3]=s*w;c.p[k*3+1]=y;c.p[k*3+2]=z+.009;c.u[k*2]=uv[0]+i*.004;c.u[k*2+1]=uv[1]+j*.0006}
   normals(c);this.put('pot',c,new T.Matrix4(),[1.02,.92,.86],0)
  }
  const s=new T.Shape();for(let i=0;i<=40;i++){const y=mix(low,.05,i/40),w=inner(y)+.012;i?s.lineTo(w,y):s.moveTo(w,y)}
  for(let i=40;i>=0;i--){const y=mix(low,.05,i/40);s.lineTo(-inner(y)-.012,y)}
  const glass=new T.Mesh(new T.ShapeGeometry(s),new T.MeshPhysicalMaterial({color:0xffffff,transparent:true,opacity:.035,roughness:.04,envMapIntensity:1.2,depthWrite:false}))
  glass.position.z=z+.014;glass.renderOrder=3;this.extra.push(glass)
 }
 pot(at:V=[0,0,0],size=1,o:{soil?:boolean;roll?:number;tint?:Tint}={}){
  this.part('pot',{at,size,roll:o.roll??this.r(0,6),tint:o.tint??[1.02,.98,.95],shade:0})
  if(o.soil??true){
   if(size===1&&!at[0])this.soil(.63,-.035,.05,this.cut?.27:9)
   else{const n=this.lots.get('soil')?.length??0;this.soil(.63,-.035,.05);const l=this.lots.get('soil')![n];l.m.makeScale(size,size,size).setPosition(...at)}
  }
 }
 water(y:number,R=.625){
  const m=new T.Mesh(new T.CircleGeometry(R,72),new T.MeshPhysicalMaterial({color:0x22392f,roughness:.03,transparent:true,opacity:.72,envMapIntensity:3.2,ior:1.33,specularIntensity:1}))
  m.rotation.x=-Math.PI/2;m.position.y=y;m.receiveShadow=true;m.renderOrder=1;this.extra.push(m)
 }
 // 사진 잎의 끝 자리와 그곳에서의 방향. 잎 끝에 덫이나 덩굴손을 이을 때 쓴다.
 tip(o:LeafOpt){
  const b=o.bend??.7;let y=0,z=0,last=0;for(let i=1;i<=60;i++){const a=i/60,t=b*(a*.55+a*a*.45);y+=Math.cos((t+last)/2)/60;z-=Math.sin((t+last)/2)/60;last=t}
  const m=this.frame(o.at,o.to,o.up,o.len,o.roll),d=(x:number,y:number,z:number)=>new T.Vector3(x,y,z).transformDirection(m).toArray() as V
  return {at:new T.Vector3(0,y,z).applyMatrix4(m).toArray() as V,to:d(0,Math.cos(b),-Math.sin(b)),up:d(0,Math.sin(b),Math.cos(b))}
 }
 // 안에서 만든 부위만 따로 모아 움직일 수 있는 묶음으로 돌려준다.
 apart(make:()=>void){
  const keep=this.lots;this.lots=new Map();make();for(const l of this.lots.values())for(const x of l)x.shade=0
  const g=new T.Group();for(const m of this.meshes(this.lots))g.add(m);this.lots=keep;return g
 }
 build(){
  const root=new T.Group();for(const m of this.meshes(this.lots))root.add(m)
  for(const t of this.traps){t.group.name='trap';root.add(t.group)}
  root.userData.traps=this.traps;root.userData.dug=this.dug
  for(const e of this.extra)root.add(e)
  return root
 }
 private meshes(all:Map<string,Lot[]>){
  const out:T.Mesh[]=[]
  for(const [name,lots] of all){
   const a=this.get(name),tex=a.head.tex?this.get(a.head.tex):a
   let nv=0,ni=0;for(const l of lots){nv+=l.geo.p.length/3;ni+=l.geo.i.length}
   const P=new Float32Array(nv*3),N=new Float32Array(nv*3),U=new Float32Array(nv*2),C=new Uint8Array(nv*4),I=new Uint32Array(ni),nm=new T.Matrix3(),p=new T.Vector3()
   let v=0,x=0
   for(const l of lots){
    nm.getNormalMatrix(l.m);const c=l.geo.p.length/3
    for(let i=0;i<c;i++){
     p.fromArray(l.geo.p,i*3).applyMatrix4(l.m).toArray(P,(v+i)*3)
     // 흙과 가까운 곳과 무성한 안쪽은 조금 어둡다.
     const k=l.shade?mix(1,mix(.72,1,smooth(-.02,.3,p.y)),l.shade):1
     for(let j=0;j<3;j++)C[(v+i)*4+j]=Math.min(255,l.tint[j]*k*100*(l.geo.c?l.geo.c[i*3+j]:1))
     C[(v+i)*4+3]=255*(1-l.wash)
     p.fromArray(l.geo.n,i*3).applyMatrix3(nm).normalize().toArray(N,(v+i)*3)
    }
    U.set(l.geo.u,v*2);for(let i=0;i<l.geo.i.length;i++)I[x+i]=l.geo.i[i]+v
    v+=c;x+=l.geo.i.length
   }
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.BufferAttribute(P,3));g.setAttribute('normal',new T.BufferAttribute(N,3));g.setAttribute('uv',new T.BufferAttribute(U,2));g.setAttribute('color',new T.BufferAttribute(C,4,true));g.setIndex(new T.BufferAttribute(I,1))
   const m=skin(name,{...a,map:tex.map,normal:tex.normal},!!tex.head.leafy,name==='pot'?this.cut:undefined);m.color.setScalar(1)
   const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=mesh.receiveShadow=true;out.push(mesh)
  }
  return out
 }
}
// 화분 스캔에서 잰 벽의 [높이, 안쪽 반지름], [높이, 바깥 반지름]
const inside=[[-.81,.3],[-.75,.362],[-.63,.407],[-.45,.463],[-.39,.485],[-.15,.562],[.03,.637],[.1,.655]],outside=[[-.88,.392],[-.75,.428],[-.69,.447],[-.51,.489],[-.28,.558],[-.1,.621],[-.03,.653],[.02,.687],[.1,.687]]
const wall=(l:number[][],y:number)=>{let j=0;while(j<l.length-2&&l[j+1][0]<y)j++;return mix(l[j][1],l[j+1][1],Math.min(1,Math.max(0,(y-l[j][0])/(l[j+1][0]-l[j][0]))))}
export function grid(nx:number,ny:number):Geo&{nx:number;ny:number;i:Uint16Array}{
 const n=(nx+1)*(ny+1),i=new Uint16Array(nx*ny*6);let k=0
 for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){const a=y*(nx+1)+x,b=a+1,c=a+nx+1,d=c+1;i.set([a,b,d,a,d,c],k);k+=6}
 return {p:new Float32Array(n*3),n:new Float32Array(n*3),u:new Float32Array(n*2),i,nx,ny}
}
export function normals(g:Geo&{nx:number;ny:number},round=false){
 const {p,n,i,nx,ny}=g;n.fill(0)
 for(let k=0;k<i.length;k+=3){
  const a=i[k]*3,b=i[k+1]*3,c=i[k+2]*3,ux=p[b]-p[a],uy=p[b+1]-p[a+1],uz=p[b+2]-p[a+2],vx=p[c]-p[a],vy=p[c+1]-p[a+1],vz=p[c+2]-p[a+2]
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
  for(const q of [a,b,c]){n[q]+=x;n[q+1]+=y;n[q+2]+=z}
 }
 // 둥글게 이어지는 첫 줄과 끝 줄의 법선을 맞춘다.
 const join=round||Math.abs(p[0]-p[nx*3])+Math.abs(p[1]-p[nx*3+1])+Math.abs(p[2]-p[nx*3+2])<1e-6&&Math.abs(p[(nx+1)*3*(ny>>1)]-p[((nx+1)*(ny>>1)+nx)*3])<1e-5
 if(join)for(let y=0;y<=ny;y++){const a=y*(nx+1)*3,b=a+nx*3;for(let k=0;k<3;k++){const s=n[a+k]+n[b+k];n[a+k]=n[b+k]=s}}
 for(let k=0;k<n.length;k+=3){const l=Math.hypot(n[k],n[k+1],n[k+2])||1;n[k]/=l;n[k+1]/=l;n[k+2]/=l}
}
export function release(root:T.Object3D){root.removeFromParent();root.traverse(o=>{if(o instanceof T.Mesh){o.geometry.dispose();(o.material as T.Material).dispose()}})}
