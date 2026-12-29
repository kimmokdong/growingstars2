import * as T from 'three'
import {seed} from '../../school/surfaces.ts'
import {water,waterGlsl} from './aquaticOptics.ts'
import {yAt} from './aquaticGround.ts'

// 박물관 산호 스캔, 식물 표본, 촬영 질감으로 만든 물속 재료. 원본과 가공 과정은 sea/SOURCES.md에 적어 둔다.
// 주소를 한 줄씩 적어야 빌드가 해시 파일로, 단일 HTML 검수본이 내장 자료로 바꿀 수 있다.
const files={
 kit:new URL('./sea/kit.bin',import.meta.url).href,
 caustic:new URL('./sea/caustic.webp',import.meta.url).href,
 coral:new URL('./sea/coral.webp',import.meta.url).href,
 coralN:new URL('./sea/coral-n.jpg',import.meta.url).href,
 plants:new URL('./sea/plants.webp',import.meta.url).href,
 sand:new URL('./sea/sand.webp',import.meta.url).href,
 sandN:new URL('./sea/sand-n.jpg',import.meta.url).href,
 rippleN:new URL('./sea/ripple-n.jpg',import.meta.url).href,
 pebble:new URL('./sea/pebble.webp',import.meta.url).href,
 pebbleN:new URL('./sea/pebble-n.jpg',import.meta.url).href,
 rubble:new URL('./sea/rubble.webp',import.meta.url).href,
 rubbleN:new URL('./sea/rubble-n.jpg',import.meta.url).href,
 rock:new URL('./sea/rock.webp',import.meta.url).href,
 rockN:new URL('./sea/rock-n.jpg',import.meta.url).href,
 crust:new URL('./sea/crust.webp',import.meta.url).href,
 crustN:new URL('./sea/crust-n.jpg',import.meta.url).href,
 wood:new URL('./sea/wood.webp',import.meta.url).href,
 woodN:new URL('./sea/wood-n.jpg',import.meta.url).href,
}
type MapName=Exclude<keyof typeof files,'kit'>
export type Maps=Record<MapName,T.Texture|null>
export type Part={geometry:T.BufferGeometry;scale:number;offset:number[];size:number[]}
export type Kit={parts:Map<string,Part>;cells:Record<string,number[]>;sheet:number[]}

// 메모리가 작은 학교 기기는 무늬를 절반 크기로 읽고 작은 장식을 줄인다.
const sheets:Partial<Record<MapName,number[]>>={plants:[4096,2304],coral:[3072,2048],coralN:[3072,2048]}
export const modest=typeof navigator!=='undefined'&&
 (((navigator as Navigator&{deviceMemory?:number}).deviceMemory??8)<=4||navigator.hardwareConcurrency<=4)

async function bytes(url:string){
 const r=await fetch(url)
 if(!r.ok)throw Error('물속 재료 '+r.status)
 return r
}
async function picture(name:MapName){
 const blob=await (await bytes(files[name])).blob()
 const options:ImageBitmapOptions={imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'}
 if(modest){
  const [w,h]=sheets[name]??[1024,1024]
  Object.assign(options,{resizeWidth:w/2,resizeHeight:h/2,resizeQuality:'high'})
 }
 const image=await createImageBitmap(blob,options)
 const map=new T.Texture(image)
 map.flipY=false
 map.wrapS=map.wrapT=sheets[name]?T.ClampToEdgeWrapping:T.RepeatWrapping
 map.colorSpace=name.endsWith('N')||name==='caustic'?T.NoColorSpace:T.SRGBColorSpace
 map.anisotropy=modest?2:6
 map.needsUpdate=true
 map.addEventListener('dispose',()=>image.close())
 return map
}
function unpack(data:ArrayBuffer):Kit{
 const head=new DataView(data).getUint32(0,true),base=4+head
 const info=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,head))) as
  {parts:{n:string;v:number;i:number;p:number;q:number;u:number;x:number;s:number;o:number[];size:number[]}[];cells:Kit['cells'];sheet:number[]}
 const parts=new Map<string,Part>()
 for(const r of info.parts){
  const g=new T.BufferGeometry(),pos=new Int16Array(data,base+r.p,r.v*4),more=new Uint8Array(r.v*4)
  // 네 번째 값은 스캔에서 미리 계산한 틈새 그늘이다. 전체 높이의 비율과 함께 따로 넘긴다.
  for(let i=0;i<r.v;i++){more[i*4]=pos[i*4+3]>>7;more[i*4+1]=255*Math.min(1,Math.max(0,(pos[i*4+1]/32767*r.s+r.o[1])/r.size[1]))}
  g.setAttribute('position',new T.BufferAttribute(pos,4,true))
  g.setAttribute('normal',new T.BufferAttribute(new Int8Array(data,base+r.q,r.v*4),4,true))
  g.setAttribute('uv',new T.BufferAttribute(new Uint16Array(data,base+r.u,r.v*2),2,true))
  g.setAttribute('seaMore',new T.BufferAttribute(more,4,true))
  g.setIndex(new T.BufferAttribute(new Uint16Array(data,base+r.x,r.i),1))
  g.boundingSphere=new T.Sphere(new T.Vector3(),Math.hypot(...r.size)/2/r.s)
  g.boundingBox=new T.Box3(new T.Vector3(-1,-1,-1),new T.Vector3(1,1,1))
  parts.set(r.n,{geometry:g,scale:r.s,offset:r.o,size:r.size})
 }
 return {parts,cells:info.cells,sheet:info.sheet}
}

// 물결을 지난 햇빛, 틈새 그늘, 물의 흡수를 모든 표면에 똑같이 적용한다.
const vertexHead=`
 attribute vec4 seaMore;
 #ifdef USE_INSTANCING
  attribute vec4 seaTip;
 #else
  attribute vec4 seaTint;
 #endif
 uniform float seaTime;
 varying vec3 seaWorld,seaUp;
 varying vec4 seaInfo,seaA;
 varying vec3 seaB;
`
const fragmentHead=`
 varying vec3 seaWorld,seaUp;
 varying vec4 seaInfo,seaA;
 varying vec3 seaB;
 float seaAo=1.,seaLit=1.;
 vec3 seaThin=vec3(0.);
 vec3 seaBump(vec3 s,float k){vec2 n=(s.xy*2.-1.)*k;return vec3(n,sqrt(max(.05,1.-dot(n,n))));}
`
const lightHook=`
 void seaDirect(const in IncidentLight lamp,const in vec3 at,const in vec3 n,const in vec3 eye,const in vec3 coat,const in LambertMaterial m,inout ReflectedLight r){
  vec3 power=lamp.color*seaSun*seaLit*mix(1.,seaAo,.5)*1.45;
  r.directDiffuse+=saturate(dot(n,lamp.direction))*power*BRDF_Lambert(m.diffuseColor);
  r.directDiffuse+=saturate(-dot(n,lamp.direction)*.8+.2)*power*seaThin*BRDF_Lambert(m.diffuseColor);
 }
 #undef RE_Direct
 #define RE_Direct seaDirect
`
type Hook={key:string;head?:string;color:string;normal?:string;last?:string;sway?:boolean;uniforms?:Record<string,{value:unknown}>}
function wet(m:T.MeshLambertMaterial,hook:Hook){
 m.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,water,hook.uniforms)
  shader.vertexShader=vertexHead+shader.vertexShader
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    seaInfo=seaMore;
    #ifdef USE_INSTANCING
     seaA=vec4(1.);
     #ifdef USE_INSTANCING_COLOR
      seaA.rgb=instanceColor;
     #endif
     seaB=seaTip.rgb;
     float seaPhase=seaTip.w*6.283;
     vec3 seaAt=(instanceMatrix*vec4(position,1.)).xyz;
    #else
     seaA=seaTint;seaB=seaTint.rgb;
     float seaPhase=seaMore.w*6.283;
     vec3 seaAt=position;
    #endif
    ${hook.sway?`{
     float w=seaMore.z*seaMore.z*1.7,p=seaTime*.86+seaPhase*.45+seaAt.x*.42+seaAt.z*.3;
     // 물살은 천천히 밀려왔다 되돌아간다. 끝으로 갈수록 늦게 따라온다.
     vec3 push=vec3(sin(p-seaMore.z*1.5)+.34*sin(p*2.3-seaMore.z*2.6+1.),-.10*sin(p*.7),.55*cos(p*.77-seaMore.z*1.2))*w*.30;
     #ifdef USE_INSTANCING
      push=push*mat3(instanceMatrix)/max(.0001,dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz));
     #endif
     transformed+=push;
    }`:''}`)
   .replace('#include <project_vertex>',`#include <project_vertex>
    vec4 seaP=vec4(transformed,1.);vec3 seaN=objectNormal;
    #ifdef USE_INSTANCING
     seaP=instanceMatrix*seaP;seaN=mat3(instanceMatrix)*seaN;
    #endif
    seaWorld=(modelMatrix*seaP).xyz;seaUp=normalize(seaN);`)
  shader.fragmentShader=fragmentHead+waterGlsl+(hook.head??'')+shader.fragmentShader
   .replace('#include <map_fragment>',hook.color)
   .replace('#include <color_fragment>','')
   .replace('#include <normal_fragment_maps>',hook.normal??'')
   .replace('#include <lights_lambert_pars_fragment>','#include <lights_lambert_pars_fragment>\n'+lightHook)
   .replace('#include <lights_fragment_begin>',`seaLit=seaCaust(seaWorld);
    #include <lights_fragment_begin>
    irradiance*=seaAo*mix(vec3(1.),seaSun,.6);`)
   .replace('#include <opaque_fragment>',`${hook.last??''}
    outgoingLight=seaFilm(seaThrough(outgoingLight,seaWorld));
    #include <opaque_fragment>`)
   .replace('#include <fog_fragment>','')
 }
 m.customProgramCacheKey=()=>'sea-'+hook.key
 return m
}

// 표본 산호는 하얗게 탈색되어 있다. 요철과 명암만 쓰고 살아 있는 색을 밑동과 끝에 나누어 입힌다.
function coralMaterial(maps:Maps){
 return wet(new T.MeshLambertMaterial({map:maps.coral,normalMap:maps.coralN}),{key:'coral',color:`
  #ifdef USE_MAP
   vec3 bone=texture2D(map,vMapUv).rgb*3.3;
   bone*=.42+.62*bone.g;
   float tip=smoothstep(.30,1.02,seaInfo.x*.62+seaInfo.y*.5);
   diffuseColor.rgb=mix(bone,vec3(dot(bone,vec3(.33))),.25)*mix(seaA.rgb,seaB,tip);
  #endif
  seaAo=seaInfo.x*seaInfo.x*.90+.10;`,
  normal:`
  #ifdef USE_NORMALMAP_TANGENTSPACE
   vec3 pit=texture2D(normalMap,vNormalMapUv).xyz;
   normal=normalize(tbn*seaBump(pit,1.15));
   seaAo*=.35+.65*pit.z;
  #endif`,
  // 살아 있는 폴립의 솜털 같은 가장자리 빛과 약한 형광.
  last:`float rim=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.6);
   outgoingLight+=seaB*(rim*.13*seaAo+.02*seaInfo.y);`})
}
const triplanar=`
 vec3 seaBlend(vec3 n){vec3 w=pow(abs(n),vec3(5.));return w/(w.x+w.y+w.z);}
`
// 바위. 스캔 형태 위에 세 방향에서 사진을 입히고, 빛을 받는 윗면부터 이끼나 분홍 석회조류가 덮인다.
function rockMaterial(maps:Maps,kind:'rock'|'crust'){
 const sea=kind==='crust'
 return wet(new T.MeshLambertMaterial(),{key:kind,head:triplanar+'uniform sampler2D stoneMap,stoneN;\nvec3 sw,sg;\n',
  uniforms:{stoneMap:{value:maps[kind]},stoneN:{value:maps[(kind+'N') as MapName]}},color:`
  sg=normalize(seaUp);sw=seaBlend(sg);
  vec3 q=seaWorld*${sea?'.80':'.72'}+seaB*7.;
  vec3 c=texture2D(stoneMap,q.zy).rgb*sw.x+texture2D(stoneMap,q.xz).rgb*sw.y+texture2D(stoneMap,q.xy).rgb*sw.z;
  vec3 f=texture2D(stoneMap,q.zy*3.1).rgb*sw.x+texture2D(stoneMap,q.xz*3.1).rgb*sw.y+texture2D(stoneMap,q.xy*3.1).rgb*sw.z;
  c*=.40+1.75*dot(f,vec3(.33));
  float l=dot(c,vec3(.33)),wide=texture2D(stoneMap,q.xz*.21+q.y*.13).g;
  ${sea?`
   // 죽은 암초는 산호말, 해면, 잔디 같은 조류가 얼룩덜룩하게 덮는다.
   vec3 pink=vec3(.58,.24,.34),turf=vec3(.30,.27,.13),rust=vec3(.52,.25,.12);
   float a=smoothstep(.36,.56,wide+.22*sg.y+(l-.4)*.3),b=smoothstep(.34,.52,texture2D(stoneMap,q.xy*.31+.4).r-.1*sg.y);
   c=mix(c*vec3(.74,.66,.56),turf*(.40+1.5*l),a*.85);
   c=mix(c,pink*(.35+1.2*l),b*.78*(1.-a*.45));
   c=mix(c,rust*(.5+1.4*l),smoothstep(.62,.74,texture2D(stoneMap,q.zy*.27+.7).r)*.7);`:`
   vec3 moss=vec3(.115,.170,.035)*(.45+2.6*l);
   float grow=smoothstep(.40,.72,sg.y*.62+wide*.72-(1.-seaInfo.x)*.18);
   c=mix(c*(.62+.55*l),moss,grow*.88);`}
  diffuseColor.rgb=c*seaA.rgb;
  seaAo=seaInfo.x*(.72+.28*smoothstep(0.,.45,seaWorld.y));`,normal:`
  {
   vec3 a=texture2D(stoneN,q.zy).xyz,b=texture2D(stoneN,q.xz).xyz,d=texture2D(stoneN,q.xy).xyz;
   vec3 n=normalize((vec3(b.x*2.-1.,0.,-(b.y*2.-1.))*sw.y+vec3(0.,a.y*2.-1.,a.x*2.-1.)*sw.x+vec3(d.x*2.-1.,d.y*2.-1.,0.)*sw.z)*1.5+sg);
   normal=normalize((viewMatrix*vec4(n,0.)).xyz);
   seaAo*=.4+.6*dot(vec3(a.z,b.z,d.z),sw);
  }`})
}
function woodMaterial(maps:Maps){
 return wet(new T.MeshLambertMaterial({map:maps.wood,normalMap:maps.woodN}),{key:'wood',color:`
  #ifdef USE_MAP
   vec3 c=texture2D(map,vMapUv).rgb,wide=texture2D(map,vMapUv*vec2(1.,.17)+.3).rgb;
   float l=dot(c,vec3(.33)),up=normalize(seaUp).y;
   // 오래 잠긴 나무는 껍질이 벗겨져 속살이 드러나고, 위쪽에는 이끼가 앉는다.
   c=mix(c*vec3(1.35,1.1,.9),vec3(.40,.27,.165)*(.35+3.2*l),.55);
   float grow=smoothstep(.30,.75,up*.55+wide.r*1.5-.12);
   diffuseColor.rgb=mix(c,vec3(.085,.145,.030)*(.5+4.2*l),grow*.72)*seaA.rgb;
  #endif
  seaAo=seaInfo.x;`,normal:`
  #ifdef USE_NORMALMAP_TANGENTSPACE
   vec3 grain=texture2D(normalMap,vNormalMapUv).xyz;
   normal=normalize(tbn*seaBump(grain,1.5));seaAo*=.35+.65*grain.z;
  #endif`})
}
// 잎과 해조류. 표본 사진 한 장을 함께 쓴다. 얇은 잎은 뒤에서 온 빛도 통과시킨다.
function plantMaterial(maps:Maps){
 const m=new T.MeshLambertMaterial({map:maps.plants,side:T.DoubleSide,alphaTest:.5})
 m.alphaToCoverage=true
 return wet(m,{key:'plant',sway:true,color:`
  #ifdef USE_MAP
   vec4 leaf=texture2D(map,vMapUv);
   vec2 dx=dFdx(vMapUv)*vec2(4096.,2304.),dy=dFdy(vMapUv)*vec2(4096.,2304.);
   leaf.a*=1.+max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))))*.27;
   diffuseColor=vec4(leaf.rgb*seaA.rgb*1.9,min(leaf.a,1.));
  #endif
  seaAo=seaInfo.x;seaThin=vec3(.95,.98,.6);`,
  normal:'normal=normalize(vNormal);'})
}
// 말미잘, 연잎, 줄기처럼 색만 있는 부드러운 형태.
function softMaterial(){
 return wet(new T.MeshLambertMaterial({side:T.DoubleSide}),{key:'soft',sway:true,color:`
  diffuseColor.rgb=seaA.rgb;seaAo=seaInfo.x;seaThin=vec3(seaInfo.y);`,normal:'normal=normalize(vNormal);',
  last:`float rim=pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.2);
   outgoingLight+=diffuseColor.rgb*seaInfo.y*(.10+.42*rim);`})
}
export type Bed={seaCover:{value:T.Texture|null};bedA:{value:T.Texture|null};bedAN:{value:T.Texture|null};bedB:{value:T.Texture|null};bedBN:{value:T.Texture|null};
 bedWave:{value:T.Texture|null};bedTint:{value:T.Color};bedTintB:{value:T.Color};bedLook:{value:T.Vector4}}
// 모래 바닥. 넓은 모래와 자갈·산호 부스러기를 요철의 높이에 따라 섞는다.
export function groundMaterial(bed:Bed){
 return wet(new T.MeshLambertMaterial(),{key:'ground',uniforms:bed,head:`
  uniform sampler2D seaCover,bedA,bedAN,bedB,bedBN,bedWave;
  uniform vec3 bedTint,bedTintB;
  uniform vec4 bedLook;
  float gm=0.;vec2 gq;
 `,color:`
  gq=seaWorld.xz;
  vec4 cover=texture2D(seaCover,clamp(gq/30.+.5,0.,1.));
  vec3 plain=vec3(.33,.29,.21);
  vec3 a=texture2D(bedA,gq*.43).rgb,a2=texture2D(bedA,vec2(gq.y,-gq.x)*.137+.3).rgb;
  vec3 b=texture2D(bedB,gq*bedLook.z).rgb;
  float lb=dot(b,vec3(.33)),la=dot(a,vec3(.33));
  // 자갈밭의 가장자리를 흩뜨려 동그란 얼룩으로 보이지 않게 한다.
  float stray=dot(texture2D(bedB,gq*.091+.17).rgb,vec3(.33))+dot(texture2D(bedB,gq.yx*.23).rgb,vec3(.33))*.6-lb*.2;
  gm=smoothstep(.40,.62,cover.g*(.55+1.7*stray)+(lb-la)*.5-.04);
  a=mix(a,a2,.45)*(.78+1.35*dot(a2,vec3(.33)));
  // 밝은 알갱이는 가까이에서만 반짝인다.
  float fine=dot(texture2D(bedA,gq*2.3).rgb,vec3(.33));
  a*=.80+1.1*fine;
  vec3 c=mix(a*bedTint,b*bedTintB,gm);
   // 먼바다는 얕은 암붕 뒤쪽에서 수심이 깊어져 푸른빛만 남는다.
   float shelf=bedLook.w*smoothstep(-1.,10.,-gq.y+.83*sin(1.4*gq.x));
   c*=mix(vec3(1.),vec3(.046,.16,.32),shelf);
  diffuseColor.rgb=mix(plain,c,bedLook.x);
  seaAo=cover.r;`,normal:`
  {
   vec3 na=texture2D(bedAN,gq*.43).xyz,nb=texture2D(bedBN,gq*bedLook.z).xyz,wave=texture2D(bedWave,gq*vec2(.23,.31)+.02*sin(gq.yx*1.3)).xyz;
   vec2 s=mix((na.xy*2.-1.)*.8+(wave.xy*2.-1.)*bedLook.y,(nb.xy*2.-1.)*1.25,gm);
   vec3 n=normalize(normalize(seaUp)+vec3(s.x,0.,-s.y));
   normal=normalize(mix(normal,(viewMatrix*vec4(n,0.)).xyz,bedLook.x));
   seaAo*=mix(1.,mix(.55+.45*na.z,.30+.70*nb.z,gm),bedLook.x);
  }`})
}
export type Stuff=ReturnType<typeof materials>
export function materials(maps:Maps){
 return {coral:coralMaterial(maps),rock:rockMaterial(maps,'rock'),crust:rockMaterial(maps,'crust'),wood:woodMaterial(maps),plant:plantMaterial(maps),soft:softMaterial()}
}
export async function loadSea(){
 const names=Object.keys(files).filter(n=>n!=='kit') as MapName[],failed:string[]=[]
 const attempt=<V>(name:string,job:Promise<V>)=>job.catch(e=>{failed.push(name+' '+e?.message);return null})
 const [kit,...pictures]=await Promise.all([attempt('kit',bytes(files.kit).then(r=>r.arrayBuffer()).then(unpack)),...names.map(n=>attempt(n,picture(n)))])
 if(failed.length)console.warn('물속 재료 일부를 불러오지 못했어요.',failed.join(', '))
 return {kit,maps:Object.fromEntries(names.map((n,i)=>[n,pictures[i]])) as Maps}
}

// 바닥과 바위의 윗면 높이를 격자에 새겨 산호와 풀이 허공이나 돌 속에 놓이지 않게 한다.
const grid=.09,span=30,cells=Math.round(span/grid)
export class Relief{
 top=new Float32Array(cells*cells)
 base:Float32Array
 constructor(){
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++)this.top[j*cells+i]=yAt((i+.5)*grid-span/2,(j+.5)*grid-span/2)
  this.base=this.top.slice()
 }
 private at(v:number){return Math.min(cells-1,Math.max(0,Math.floor((v+span/2)/grid)))}
 height(x:number,z:number){return this.top[this.at(z)*cells+this.at(x)]}
 lift(x:number,z:number){const k=this.at(z)*cells+this.at(x);return this.top[k]-this.base[k]}
 normal(x:number,z:number,out:T.Vector3){
  const d=.16
  return out.set(this.height(x-d,z)-this.height(x+d,z),2*d,this.height(x,z-d)-this.height(x,z+d)).normalize()
 }
 press(part:Part,m:T.Matrix4){
  const p=part.geometry.getAttribute('position'),index=part.geometry.index!,at:number[][]=[],v=new T.Vector3()
  for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);at.push([(v.x+span/2)/grid-.5,v.y,(v.z+span/2)/grid-.5])}
  for(let t=0;t<index.count;t+=3){
   const a=at[index.getX(t)],b=at[index.getX(t+1)],c=at[index.getX(t+2)],area=(b[0]-a[0])*(c[2]-a[2])-(c[0]-a[0])*(b[2]-a[2])
   if(Math.abs(area)<1e-6)continue
   for(let j=Math.max(0,Math.ceil(Math.min(a[2],b[2],c[2])));j<=Math.min(cells-1,Math.max(a[2],b[2],c[2]));j++)
    for(let i=Math.max(0,Math.ceil(Math.min(a[0],b[0],c[0])));i<=Math.min(cells-1,Math.max(a[0],b[0],c[0]));i++){
     const u=((i-a[0])*(c[2]-a[2])-(c[0]-a[0])*(j-a[2]))/area,w=((b[0]-a[0])*(j-a[2])-(i-a[0])*(b[2]-a[2]))/area
     if(u<0||w<0||u+w>1)continue
     const y=a[1]+u*(b[1]-a[1])+w*(c[1]-a[1]),k=j*cells+i
     if(y>this.top[k])this.top[k]=y
    }
  }
 }
}
const natural=new Set(['linckia','goniaster','clam','cone','lambis'])
const up=new T.Vector3(0,1,0),turn=new T.Quaternion(),lean=new T.Quaternion(),spot=new T.Vector3(),grow=new T.Vector3(),color=new T.Color(),slope=new T.Vector3()
type Look={yaw?:number;tilt?:T.Vector3;a?:number;b?:number;sink?:number;flat?:number;stretch?:number}
type Item={m:T.Matrix4;a:T.Color;b:T.Color;w:number}

// 한 구역의 무대. 돌을 먼저 쌓고, 그 위에 산호를 심고, 마지막에 종류별로 묶어 한 번에 그린다.
export class Stage{
 kit:Kit
 rng:()=>number
 lean:number
 relief=new Relief()
 items=new Map<string,Item[]>()
 taken:[number,number,number][]=[]
 walls:number[]=[]
 shade=new Uint8Array(cells*cells*2)
 leaves=new Weave()
 soft=new Weave()
 wood=new Weave()
 constructor(kit:Kit,salt:number){
  this.kit=kit;this.rng=seed(salt);this.lean=this.rng()*6
  for(let i=0;i<cells*cells;i++)this.shade[i*2]=255
 }
 pick<V>(list:readonly V[]){return list[Math.min(list.length-1,Math.floor(this.rng()*list.length))]}
 between(a:number,b:number){return a+(b-a)*this.rng()}
 // 접촉 그늘(0)과 자갈이 섞이는 정도(1)를 바닥에 칠한다.
 paint(x:number,z:number,r:number,weight:number,channel:0|1=0,rz=r){
  const cx=(x+span/2)/grid,cz=(z+span/2)/grid,u=r/grid+1,v=rz/grid+1
  for(let j=Math.max(0,Math.floor(cz-v));j<Math.min(cells,cz+v);j++)for(let i=Math.max(0,Math.floor(cx-u));i<Math.min(cells,cx+u);i++){
   const d=((i+.5-cx)/u)**2+((j+.5-cz)/v)**2
   if(d>=1)continue
   const k=(j*cells+i)*2+channel,f=weight*(1-d)**1.5
   this.shade[k]=channel?Math.min(255,this.shade[k]+255*f):Math.max(84,this.shade[k]*(1-f))
  }
 }
 put(name:string,x:number,y:number,z:number,size:number,look:Look={}){
  // 작거나 먼 산호는 간략 모형으로 바꾼다. 요철은 무늬에 구워져 있어 눈에 띄지 않는다.
  if(this.kit.parts.has(name+'~')&&(size<(modest?.7:.5)||z< -6.2||z>9.5||z< -2.5&&Math.abs(x)>5))name+='~'
  const part=this.kit.parts.get(name)
  if(!part)return
  turn.setFromAxisAngle(up,look.yaw??this.rng()*Math.PI*2)
  if(look.tilt)turn.premultiply(lean.setFromUnitVectors(up,look.tilt))
  const m=new T.Matrix4(),s=part.scale
  grow.set(size,size*(look.flat??1),size*(look.stretch??1))
  m.compose(spot.set(x,y-(look.sink??0)*size,z),turn,grow)
  m.multiply(new T.Matrix4().makeTranslation(part.offset[0],part.offset[1],part.offset[2])).scale(grow.setScalar(s))
  const plain=natural.has(name)
  const a=look.a===undefined?new T.Color(plain?.62:1,plain?.60:1,plain?.56:1):new T.Color(look.a)
  const b=look.b===undefined?a.clone():new T.Color(look.b)
  const list=this.items.get(name)??[]
  list.push({m,a,b,w:this.rng()});this.items.set(name,list)
  return m
 }
 rock(name:string,x:number,z:number,size:number,look:Look&{lift?:number}={}){
  const part=this.kit.parts.get(name)
  if(!part)return
  const y=yAt(x,z)+(look.lift??0)
  // 납작하게 누른 돌도 모래에 파묻히지 않게 높이에 견주어 묻는다.
  const m=this.put(name,x,y,z,size,{...look,sink:(look.sink??.12)*1.35*(look.flat??1)*part.size[1],b:color.setRGB(this.rng(),this.rng(),this.rng(),T.SRGBColorSpace).getHex()})
  if(m){this.relief.press(part,m);this.sample(part,m);this.paint(x,z,size*.60*Math.max(part.size[0],1),.60)}
 }
 // 바위 겉면에서 고르게 점을 골라 둔다. 절벽과 처마에도 산호가 붙을 자리가 생긴다.
 private sample(part:Part,m:T.Matrix4){
  const p=part.geometry.getAttribute('position'),index=part.geometry.index!,[a,b,c,n]=[new T.Vector3(),new T.Vector3(),new T.Vector3(),new T.Vector3()]
  for(let t=0;t<index.count;t+=3){
   a.fromBufferAttribute(p,index.getX(t)).applyMatrix4(m);b.fromBufferAttribute(p,index.getX(t+1)).applyMatrix4(m);c.fromBufferAttribute(p,index.getX(t+2)).applyMatrix4(m)
   n.subVectors(b,a).cross(c.clone().sub(a))
   const area=n.length()/2
   n.normalize()
   for(let k=area*46+this.rng();k>=1;k--){
    let u=this.rng(),v=this.rng()
    if(u+v>1){u=1-u;v=1-v}
    this.walls.push(a.x+(b.x-a.x)*u+(c.x-a.x)*v,a.y+(b.y-a.y)*u+(c.y-a.y)*v,a.z+(b.z-a.z)*u+(c.z-a.z)*v,n.x,n.y,n.z)
   }
  }
 }
 // 다른 바위 속에 묻힌 자리는 뺀다.
 open(i:number){
  const w=this.walls,x=w[i]+w[i+3]*.2,y=w[i+1]+w[i+4]*.2,z=w[i+2]+w[i+5]*.2
  return w[i+4]>-.25&&y>yAt(x,z)+.04&&this.relief.height(x,z)<y+.03
 }
 // 바닥이나 바위 윗면에 닿게 세운다. 가파른 곳에서는 바깥쪽으로 기울어 자란다.
 plant(name:string,x:number,z:number,size:number,look:Look&{follow?:number}={}){
  const part=this.kit.parts.get(name)
  if(!part)return
  this.relief.normal(x,z,slope).lerp(up,1-(look.follow??.6)).normalize()
  this.put(name,x,this.relief.height(x,z),z,size,{sink:.05,...look,tilt:slope})
  if(this.relief.lift(x,z)<.1)this.paint(x,z,size*.55,.55)
 }
 free(x:number,z:number,r:number){return this.taken.every(([a,b,q])=>(a-x)**2+(b-z)**2>(r+q)**2)}
 claim(x:number,z:number,r:number){this.taken.push([x,z,r])}
 cover(){
  const map=new T.DataTexture(this.shade,cells,cells,T.RGFormat)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return map
 }
 // 재질은 수조 전체가 함께 쓰므로 구역을 옮길 때 형태와 배치만 버린다.
 build(group:T.Group,stuff:Stuff,stone:'rock'|'crust'){
  for(const [name,list] of this.items){
   const part=this.kit.parts.get(name)!,leaf=/^(sword|round|fern)/.test(name),rocky=/^(rock|stone)/.test(name)
   const g=new T.BufferGeometry()
   for(const [key,value] of Object.entries(part.geometry.attributes))g.setAttribute(key,value)
   g.setIndex(part.geometry.index);g.boundingSphere=part.geometry.boundingSphere;g.boundingBox=part.geometry.boundingBox
   if(leaf){
    // 단단한 스캔 잎도 끝부분만 물살에 흔들린다.
    const more=(part.geometry.getAttribute('seaMore') as T.BufferAttribute).clone()
    for(let i=0;i<more.count;i++)more.array[i*4+2]=more.array[i*4+1]*.42
    g.setAttribute('seaMore',more)
   }
   const tip=new Float32Array(list.length*4),mesh=new T.InstancedMesh(g,leaf?stuff.plant:rocky?stuff[stone]:stuff.coral,list.length)
   list.forEach((it,i)=>{mesh.setMatrixAt(i,it.m);mesh.setColorAt(i,it.a);it.b.toArray(tip,i*4);tip[i*4+3]=it.w})
   g.setAttribute('seaTip',new T.InstancedBufferAttribute(tip,4))
   mesh.name=name;mesh.castShadow=rocky||!modest&&!name.endsWith('~');mesh.receiveShadow=true;mesh.matrixAutoUpdate=false
   mesh.computeBoundingSphere()
   group.add(mesh)
  }
  this.leaves.build(group,'물풀과 해조류',stuff.plant)
  this.soft.build(group,'부드러운 생물',stuff.soft)
  this.wood.build(group,'물에 잠긴 나무',stuff.wood)
 }
}

// 띠, 줄기, 촉수처럼 자리마다 모양이 다른 형태를 한 덩어리로 모은다.
export class Weave{
 pos:number[]=[]
 nor:number[]=[]
 uv:number[]=[]
 col:number[]=[]
 more:number[]=[]
 idx:number[]=[]
 get count(){return this.pos.length/3}
 add(p:T.Vector3,n:T.Vector3,u:number,v:number,c:T.Color,ao:number,thin:number,sway:number,phase:number){
  this.pos.push(p.x,p.y,p.z);this.nor.push(n.x,n.y,n.z);this.uv.push(u,v);this.col.push(c.r,c.g,c.b,1);this.more.push(ao,thin,sway,phase)
 }
 grid(first:number,w:number,h:number){
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){const a=first+j*(w+1)+i,b=a+w+1;this.idx.push(a,a+1,b,a+1,b+1,b)}
 }
 tube(path:T.Curve<T.Vector3>,rows:number,sides:number,radius:(t:number,u:number)=>number,look:(t:number,u:number)=>{c:T.Color;ao?:number;thin?:number;sway?:number},phase=0,tile=[1,1]){
  const frame=path.computeFrenetFrames(rows,false),p=new T.Vector3(),n=new T.Vector3(),first=this.count
  for(let j=0;j<=rows;j++){
   const t=j/rows,at=path.getPointAt(t)
   for(let i=0;i<=sides;i++){
    const a=i/sides*Math.PI*2,l=look(t,i/sides),r=radius(t,i%sides/sides)
    n.copy(frame.normals[j]).multiplyScalar(Math.cos(a)).addScaledVector(frame.binormals[j],Math.sin(a))
    this.add(p.copy(at).addScaledVector(n,r),n,i/sides*tile[0],t*tile[1],l.c,l.ao??1,l.thin??0,l.sway??0,phase)
   }
  }
  this.grid(first,sides,rows)
 }
 build(group:T.Group,name:string,material:T.Material){
  if(!this.idx.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(this.pos,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(this.nor,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
  g.setAttribute('seaTint',new T.Float32BufferAttribute(this.col,4))
  g.setAttribute('seaMore',new T.Float32BufferAttribute(this.more,4))
  g.setIndex(this.idx)
  const mesh=new T.Mesh(g,material)
  mesh.name=name;mesh.receiveShadow=true;mesh.castShadow=name!=='물풀과 해조류'||!modest;mesh.matrixAutoUpdate=false
  group.add(mesh)
 }
}
