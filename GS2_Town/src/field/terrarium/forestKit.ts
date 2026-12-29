import * as T from 'three'

// 촬영 스캔으로 만든 숲 재료. 원본과 가공 과정은 forest/SOURCES.md에 적어 둔다.
// 주소를 한 줄씩 적어야 빌드가 해시 파일로, 단일 HTML 검수본이 내장 자료로 바꿀 수 있다.
const files={
 kit:new URL('./forest/kit.bin',import.meta.url).href,
 light:new URL('./forest/light.bin',import.meta.url).href,
 leaves:new URL('./forest/leaves.webp',import.meta.url).href,
 bark:new URL('./forest/bark.webp',import.meta.url).href,
 barkN:new URL('./forest/bark-n.jpg',import.meta.url).href,
 moss:new URL('./forest/moss.webp',import.meta.url).href,
 litter:new URL('./forest/litter.webp',import.meta.url).href,
 litterN:new URL('./forest/litter-n.jpg',import.meta.url).href,
 leaf:new URL('./forest/leaf.webp',import.meta.url).href,
 leafN:new URL('./forest/leaf-n.jpg',import.meta.url).href,
 rock:new URL('./forest/rock.webp',import.meta.url).href,
 rockN:new URL('./forest/rock-n.jpg',import.meta.url).href,
 log:new URL('./forest/log.webp',import.meta.url).href,
 logN:new URL('./forest/log-n.jpg',import.meta.url).href,
 scan:new URL('./forest/solid.webp',import.meta.url).href,
 scanN:new URL('./forest/solid-n.jpg',import.meta.url).href,
}
type MapName=Exclude<keyof typeof files,'kit'|'light'>
export type Maps=Record<MapName,T.Texture|null>
export type Part={pos:Float32Array;nor:Int8Array;uv:Float32Array;ao:Uint8Array;index:Uint16Array;size:number[]}
export type Kit=Map<string,Part>

// 메모리가 작은 학교 기기는 텍스처를 절반 크기로 읽고 이끼 수를 줄인다.
const sheets:Partial<Record<string,[number,number]>>={leaves:[4096,3072],scan:[2048,2560],scanN:[2048,2560]}
export const modest=typeof navigator!=='undefined'&&
 (((navigator as Navigator&{deviceMemory?:number}).deviceMemory??8)<=4||navigator.hardwareConcurrency<=4)

async function bytes(url:string){
 const r=await fetch(url)
 if(!r.ok)throw Error('숲 재료 '+r.status)
 return r
}
async function picture(name:MapName){
 const blob=await (await bytes(files[name])).blob()
 const options:ImageBitmapOptions={imageOrientation:'flipY',premultiplyAlpha:'none',colorSpaceConversion:'none'}
 if(modest){
  options.resizeWidth=(sheets[name]?.[0]??1024)/2
  options.resizeHeight=(sheets[name]?.[1]??1024)/2
  options.resizeQuality='high'
 }
 const image=await createImageBitmap(blob,options)
 const map=new T.Texture(image)
 map.flipY=false
 map.wrapS=map.wrapT=sheets[name]?T.ClampToEdgeWrapping:T.RepeatWrapping
 map.colorSpace=name.endsWith('N')?T.NoColorSpace:T.SRGBColorSpace
 map.anisotropy=modest?2:6
 map.needsUpdate=true
 map.addEventListener('dispose',()=>image.close())
 return map
}

// 16바이트 정점(위치·차폐·법선·무늬 좌표)을 풀어 놓는다. 별도 해독기가 필요 없다.
function unpack(data:ArrayBuffer):Kit{
 const kit:Kit=new Map(),view=new DataView(data),head=view.getUint32(0,true)
 const rows=JSON.parse(new TextDecoder().decode(new Uint8Array(data,4,head))) as {n:string;v:number;i:number;at:number;s:number;o:number[];u:number[];size:number[]}[]
 for(const r of rows){
  const at=4+head+r.at,short=new Int16Array(data,at,r.v*8),wide=new Uint16Array(data,at,r.v*8),byte=new Int8Array(data,at,r.v*16)
  const part:Part={pos:new Float32Array(r.v*3),nor:new Int8Array(r.v*3),uv:new Float32Array(r.v*2),ao:new Uint8Array(r.v),
   index:new Uint16Array(data,at+r.v*16,r.i),size:r.size}
  for(let i=0;i<r.v;i++){
   for(let k=0;k<3;k++){
    part.pos[i*3+k]=short[i*8+k]*r.s+r.o[k]
    part.nor[i*3+k]=byte[i*16+8+k]
   }
   part.ao[i]=wide[i*8+3]>>8
   part.uv[i*2]=wide[i*8+6]/65535*r.u[2]+r.u[0]
   part.uv[i*2+1]=wide[i*8+7]/65535*r.u[3]+r.u[1]
  }
  kit.set(r.n,part)
 }
 return kit
}

// 숲의 밝기 분포. 화면에 그리지 않고 젖은 표면에 비치는 빛으로만 쓴다.
function reflection(data:ArrayBuffer){
 const rgbe=new Uint8Array(data),half=new Uint16Array(rgbe.length)
 const w=256,h=128,to=T.DataUtils.toHalfFloat
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4,o=((h-1-y)*w+x)*4,e=2**(rgbe[i+3]-128)/255
  // 하늘의 푸른 기를 걷어 낸다. 잎을 통과한 빛은 조금 더 따뜻하다.
  half[o]=to(rgbe[i]*e*1.32);half[o+1]=to(rgbe[i+1]*e*1.14);half[o+2]=to(rgbe[i+2]*e*.72);half[o+3]=to(1)
 }
 const map=new T.DataTexture(half,w,h,T.RGBAFormat,T.HalfFloatType)
 map.mapping=T.EquirectangularReflectionMapping
 map.colorSpace=T.LinearSRGBColorSpace
 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 return map
}

export async function loadForest(){
 const names=Object.keys(files).filter(n=>n!=='kit'&&n!=='light') as MapName[]
 const failed:string[]=[]
 const attempt=<V>(name:string,job:Promise<V>)=>job.catch(e=>{failed.push(name+' '+e?.message);return null})
 const [kit,env,...pictures]=await Promise.all([
  attempt('kit',bytes(files.kit).then(r=>r.arrayBuffer()).then(unpack)),
  attempt('light',bytes(files.light).then(r=>r.arrayBuffer()).then(reflection)),
  ...names.map(n=>attempt(n,picture(n)))
 ])
 if(failed.length)console.warn('숲 재료 일부를 불러오지 못했어요.',failed.join(', '))
 const maps=Object.fromEntries(names.map((n,i)=>[n,pictures[i]])) as Maps
 return {kit:kit??new Map() as Kit,env,maps}
}

// 파노라마에서 구한 구면조화 계수. 하늘 쪽은 밝고 땅 쪽은 풀빛으로 어두워진다.
const harmonics=[[2.4846,3.19,4.9601],[2.6128,3.4392,5.8284],[-.311,-.421,-.9453],[-.7795,-1.0329,-1.7816],[-1.0052,-1.3652,-2.6302],[-.2983,-.4402,-1.2143],[-.2683,-.4172,-.9381],[.7852,1.0832,2.0535],[-1.2367,-1.6727,-3.1729]]
export function ambient(){
 const probe=new T.LightProbe()
 const paint=(tint:number[])=>harmonics.forEach((c,i)=>probe.sh.coefficients[i].set(c[0]*tint[0],c[1]*tint[1],c[2]*tint[2]))
 const day=()=>paint([1.34,1.12,.62]),night=()=>paint([.62,.95,1.18])
 day()
 return {probe,day,night}
}

// 수관 틈으로 떨어진 햇빛 자국. 작은 틈은 둥근 해의 상이 되어 서로 겹친다.
function dapples(){
 if(typeof document==='undefined')return null
 const n=512,canvas=document.createElement('canvas')
 canvas.width=canvas.height=n
 const c=canvas.getContext('2d')!
 let s=9917
 const rnd=()=>((s=Math.imul(1664525,s)+1013904223|0)>>>0)/4294967296
 c.fillStyle='#000';c.fillRect(0,0,n,n)
 c.globalCompositeOperation='lighter'
 const spot=(x:number,y:number,r:number,a:number,channel:string)=>{
  for(const dx of [-n,0,n])for(const dy of [-n,0,n]){
   if(x+dx<-r||x+dx>n+r||y+dy<-r||y+dy>n+r)continue
   const g=c.createRadialGradient(x+dx,y+dy,0,x+dx,y+dy,r)
   g.addColorStop(0,`rgba(${channel},${a})`);g.addColorStop(.62,`rgba(${channel},${a*.86})`);g.addColorStop(1,`rgba(${channel},0)`)
   c.fillStyle=g;c.fillRect(x+dx-r,y+dy-r,2*r,2*r)
  }
 }
 for(let i=0;i<46;i++){
  const x=rnd()*n,y=rnd()*n
  for(let k=0;k<9;k++)spot(x+(rnd()-.5)*96,y+(rnd()-.5)*78,9+rnd()*24,.2+rnd()*.32,'255,0,0')
 }
 for(let i=0;i<330;i++)spot(rnd()*n,rnd()*n,6+rnd()*21,.24+rnd()*.42,'0,255,0')
 const map=new T.CanvasTexture(canvas)
 map.wrapS=map.wrapT=T.RepeatWrapping
 return map
}

export type Air=ReturnType<typeof createAir>
export function createAir(sun:T.Vector3){
 const dir=sun.clone().normalize(),u=new T.Vector3(0,0,1).cross(dir).normalize(),v=dir.clone().cross(u)
 return {gsTime:{value:0},gsDay:{value:1},gsCookie:{value:dapples()},gsDir:{value:dir},gsU:{value:u},gsV:{value:v}}
}

const vertexHead=`
 attribute vec4 gsTint;
 attribute vec4 gsMat;
 varying vec4 gsColor;
 varying vec4 gsKind;
 varying vec3 gsWorld;
 varying vec3 gsUp;
 uniform float gsTime;
`
const fragmentHead=`
 varying vec4 gsColor;
 varying vec4 gsKind;
 varying vec3 gsWorld;
 varying vec3 gsUp;
 uniform sampler2D gsCookie;
 uniform float gsTime,gsDay;
 uniform vec3 gsDir,gsU,gsV;
 float gsSun=1.,gsAo=1.;
 vec3 gsThin=vec3(0.);
 float gsDapple(vec3 p){
  vec2 q=vec2(dot(p,gsU),dot(p,gsV));
  vec2 w=vec2(sin(gsTime*.31),cos(gsTime*.23))*.011;
  float wide=texture2D(gsCookie,q*.071+w).r,fine=texture2D(gsCookie,q.yx*.163-w*1.7+.37).g;
  return clamp(.06+wide*(.72+fine*1.05)+fine*.16,0.,1.4);
 }
`
// 물리 기반 조명 앞뒤에 잎 사이 햇빛, 얇은 잎을 통과한 빛, 틈새 그늘을 더한다.
const lightHook=`
 void gsDirect(const in IncidentLight lamp,const in vec3 at,const in vec3 n,const in vec3 eye,const in vec3 coat,const in PhysicalMaterial m,inout ReflectedLight r){
  IncidentLight l=lamp;
  l.color*=gsSun*mix(1.,gsAo,.55)*1.24;
  RE_Direct_Physical(l,at,n,eye,coat,m,r);
  float back=saturate(-dot(n,l.direction)),glow=pow(saturate(dot(-eye,l.direction)),5.);
  r.directDiffuse+=l.color*gsThin*m.diffuseContribution*RECIPROCAL_PI*(back*.85+glow*.7);
 }
 #undef RE_Direct
 #define RE_Direct gsDirect
`
const finish=`
 #include <opaque_fragment>
 {
  // 밝은 곳은 부드럽게 눌리고 그늘의 색은 남는 필름 곡선.
  vec3 h=max(gl_FragColor.rgb,0.)*.80;
  h=(h*(2.51*h+.03))/(h*(2.43*h+.59)+.14);
  gl_FragColor.rgb=clamp(h,0.,1.);
 }
`
// 해를 향해 볼수록 안개가 밝다.
const haze=`
 #ifdef USE_FOG
  float gsFog=1.-exp(-2.5*pow(max(vFogDepth-fogNear*.7,0.)/(fogFar-fogNear*.7),1.25));
  float gsGlow=pow(saturate(dot(normalize(gsWorld-cameraPosition),gsDir)*.5+.5),4.);
  gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor*(.90+.30*gsGlow),gsFog);
 #endif
`
type Hook={head?:string;color:string;normal?:string;uniforms?:Record<string,{value:unknown}>;key:string}
function natural(air:Air,material:T.MeshStandardMaterial,hook:Hook){
 material.onBeforeCompile=shader=>{
  Object.assign(shader.uniforms,air,hook.uniforms)
  shader.vertexShader=vertexHead+shader.vertexShader
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n gsUp=objectNormal;')
   .replace('#include <begin_vertex>',`#include <begin_vertex>
    gsColor=vec4(gsTint.rgb*2.,gsTint.a);gsKind=gsMat;
    #ifdef GS_WIND
    {
     float p=gsTime*1.15+gsMat.y*6.283+position.x*.55+position.z*.31;
     transformed+=vec3(sin(p)+.42*sin(p*2.63+1.),-.16*sin(p*.7),.6*cos(p*.83))*gsMat.x*gsMat.x*.115;
    }
    #endif
    gsWorld=transformed;`)
  shader.fragmentShader=fragmentHead+(hook.head??'')+shader.fragmentShader
   .replace('#include <map_fragment>',hook.color)
   .replace('#include <normal_fragment_maps>',hook.normal??'')
   .replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+lightHook)
   .replace('#include <lights_fragment_begin>','gsSun=gsDapple(gsWorld);\n#include <lights_fragment_begin>\n irradiance*=gsAo;')
   .replace('#include <lights_fragment_maps>',`
    #if defined(USE_ENVMAP)&&defined(RE_IndirectSpecular)
     radiance+=getIBLRadiance(geometryViewDir,geometryNormal,material.roughness)*gsAo*gsAo*gsDay;
    #endif`)
   .replace('#include <opaque_fragment>',finish)
   .replace('#include <fog_fragment>',haze)
 }
 material.customProgramCacheKey=()=>'forest-'+hook.key
 return material
}

// 식물 전체가 텍스처 한 장과 재질 하나를 함께 쓴다.
export function leafMaterial(air:Air,maps:Maps,env:T.Texture|null){
 const m=new T.MeshStandardMaterial({map:maps.leaves,envMap:modest?null:env,envMapIntensity:modest?0:.36,roughness:.7,side:T.DoubleSide,alphaTest:.5})
 m.alphaToCoverage=true
 m.defines={...m.defines,GS_WIND:''}
 return natural(air,m,{key:'leaf',color:`
  #ifdef USE_MAP
   vec4 leaf=texture2D(map,vMapUv);
   // 멀리 있는 가는 잎이 밉맵에서 사라지지 않게 투명도를 보정한다.
   vec2 dx=dFdx(vMapUv)*vec2(4096.,3072.),dy=dFdy(vMapUv)*vec2(4096.,3072.);
   leaf.a*=1.+max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))))*.24;
   diffuseColor*=vec4(leaf.rgb,min(leaf.a,1.));
  #endif
  diffuseColor.rgb*=gsColor.rgb;
  gsAo=gsColor.a;
  gsThin=vec3(1.02,1.04,.40)*gsKind.z*1.32;
  if(gsKind.z>.94)gsThin=vec3(.85);`,
  // 얇은 잎은 앞뒤가 같은 빛을 받는다. 뒷면 법선을 뒤집으면 검게 보인다.
  normal:'normal=normalize(vNormal);roughnessFactor=mix(.86,.16,gsKind.w);'})
}

const splat=`
 float gsLum(vec3 c){return dot(c,vec3(.3,.55,.15));}
 vec3 gsBump(vec3 s,float k){vec2 n=(s.xy*2.-1.)*k;return vec3(n,sqrt(max(.05,1.-dot(n,n))));}
`
// 이끼, 부엽토, 낙엽 사진을 높이가 도드라진 순서로 섞어 경계가 흐릿한 띠로 보이지 않게 한다.
export function groundMaterial(air:Air,maps:Maps,env:T.Texture|null){
 const m=new T.MeshStandardMaterial({map:maps.litter,normalMap:maps.litterN,envMap:modest?null:env,envMapIntensity:.4,roughness:.94})
 return natural(air,m,{key:'ground',uniforms:{gsMoss:{value:maps.moss},gsLeaf:{value:maps.leaf},gsLeafN:{value:maps.leafN}},
  head:'uniform sampler2D gsMoss,gsLeaf,gsLeafN;\nvec3 gsW;vec2 gsG;\n'+splat,
  color:`
  #ifdef USE_MAP
   gsG=vMapUv;
   vec3 mossy=texture2D(gsMoss,gsG*.47).rgb*(.45+1.5*texture2D(gsMoss,gsG.yx*.113+.3).g),soil=texture2D(map,gsG*.31+.31).rgb*.86,dead=texture2D(gsLeaf,gsG*.235+.7).rgb*.8;
   // 가까이서도 흐려지지 않게 촘촘한 결을 한 번 더 얹는다.
   float fine=gsLum(texture2D(gsMoss,gsG*1.71+.13).rgb);
   mossy*=vec3(.60,.90,.42)*(.42+1.75*fine);soil*=.62+1.1*fine;
   gsW=gsKind.xyz*(.3+vec3(gsLum(mossy)*1.4,gsLum(soil)*1.2,gsLum(dead)*1.1))+.0001;
   gsW=max(gsW-(max(gsW.x,max(gsW.y,gsW.z))-.17),0.);gsW/=gsW.x+gsW.y+gsW.z;
   diffuseColor.rgb*=mossy*gsW.x+soil*gsW.y+dead*gsW.z;
  #endif
  diffuseColor.rgb*=gsColor.rgb;
  gsAo=gsColor.a;gsThin=vec3(.12,.2,.03)*gsW.x;`,
  normal:`
  #ifdef USE_NORMALMAP_TANGENTSPACE
   vec3 sa=texture2D(normalMap,gsG*.31+.31).xyz,sb=texture2D(gsLeafN,gsG*.235+.7).xyz,sc=texture2D(normalMap,gsG*.62).xyz;
   vec3 sm=sa*gsW.y+sb*gsW.z+sc*gsW.x;
   gsAo*=mix(1.,sm.z,.85);
   roughnessFactor=mix(.95,.62,gsKind.w*(1.-gsW.x));
   normal=normalize(tbn*gsBump(sm,1.25));
  #endif`})
}

// 나무껍질·바위·고사목. 위를 향한 면과 갈라진 틈부터 이끼가 덮인다.
export function crustMaterial(air:Air,maps:Maps,env:T.Texture|null,kind:'bark'|'rock'|'log'){
 const m=new T.MeshStandardMaterial({map:maps[kind],normalMap:maps[(kind+'N') as MapName],envMap:env,envMapIntensity:.5,roughness:kind==='rock'?.72:.9})
 const strength=kind==='bark'?'1.55':'1.2'
 return natural(air,m,{key:'crust-'+kind,uniforms:{gsMoss:{value:maps.moss}},head:'uniform sampler2D gsMoss;\nfloat gsM;\n'+splat,
  color:`
  gsM=0.;
  #ifdef USE_MAP
   vec3 crust=texture2D(map,vMapUv).rgb;
   vec2 mq=mix(vMapUv*.93,gsWorld.xz*.41,step(.72,abs(gsUp.y)));
   vec3 mossy=texture2D(gsMoss,mq).rgb,wide=texture2D(gsMoss,mq*.23+.4).rgb;
   float grow=gsKind.x+gsKind.y*smoothstep(-.15,.9,normalize(gsUp).y)+(gsLum(wide)-.32)*1.5+(.36-gsLum(crust))*.5;
   gsM=smoothstep(.42,.68,grow);
   diffuseColor.rgb*=mix(crust,mossy*mossy.g*vec3(1.85,2.45,1.05),gsM);
  #endif
  diffuseColor.rgb*=gsColor.rgb;
  gsAo=gsColor.a;gsThin=vec3(.12,.2,.03)*gsM;`,
  normal:`
  #ifdef USE_NORMALMAP_TANGENTSPACE
   vec3 rough3=texture2D(normalMap,vMapUv).xyz;
   gsAo*=mix(1.,rough3.z,mix(.95,.4,gsM));
   roughnessFactor=mix(roughnessFactor-.25*gsKind.w,.97,gsM);
   normal=normalize(tbn*gsBump(rough3,mix(${strength},.45,gsM)));
  #endif`})
}

// 버섯, 열매, 솔방울, 통나무. 스캔 원본의 색과 요철을 구운 한 장을 함께 쓴다.
export function scanMaterial(air:Air,maps:Maps,env:T.Texture|null){
 const m=new T.MeshStandardMaterial({map:maps.scan,normalMap:maps.scanN,envMap:env,envMapIntensity:.45,roughness:.7})
 return natural(air,m,{key:'scan',color:`
  #ifdef USE_MAP
   diffuseColor.rgb*=texture2D(map,vMapUv).rgb;
  #endif
  diffuseColor.rgb*=gsColor.rgb;
  gsAo=gsColor.a;gsThin=vec3(1.,.72,.45)*gsKind.z;`,
  normal:`
  roughnessFactor=mix(.92,.22,gsKind.w);
  #ifdef USE_NORMALMAP_TANGENTSPACE
   vec2 fine=texture2D(normalMap,vMapUv).xy*2.-1.;
   normal=normalize(tbn*vec3(fine,sqrt(max(.05,1.-dot(fine,fine)))));
  #endif`})
}

// 고인 물. 비스듬히 볼수록 하늘과 나무가 비친다. 얕은 웅덩이는 바닥이 보이고 깊은 연못은 탁하다.
export function waterMaterial(air:Air,env:T.Texture|null){
 const m=new T.MeshStandardMaterial({color:0x1d2a1c,envMap:env,envMapIntensity:1.05,roughness:.06,transparent:true,depthWrite:false,side:T.DoubleSide})
 return natural(air,m,{key:'water',color:'gsAo=1.;',normal:`
  vec2 wp=gsWorld.xz;
   vec2 current=wp+.085*vec2(sin(wp.y*3.3+gsTime*.4),cos(wp.x*2.8+gsTime*.66));
   vec3 ripple=vec3(sin(current.x*7.3+gsTime*1.1+sin(wp.y*5.1))+.6*sin(current.y*13.+gsTime*1.7),0.,cos(current.y*8.1-gsTime*.9+sin(wp.x*4.3))+.6*cos(current.x*12.-gsTime*1.3))*.021;
  normal=normalize(normal+(viewMatrix*vec4(ripple,0.)).xyz);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.021,.22,.32),gsKind.w);
  diffuseColor.a=mix(mix(.50,.93,gsKind.z),.98,pow(1.-saturate(abs(dot(normal,normalize(vViewPosition)))),2.2))*gsColor.a;`})
}

// 숫자 배열을 두 배씩 늘린다. 정점 수십만 개를 한 번에 합치기 위한 저장소.
class Pool<A extends Float32Array|Uint8Array|Int8Array|Uint32Array>{
 n=0
 data:A
 constructor(data:A){this.data=data}
 room(k:number){
  if(this.n+k>this.data.length){
   const next=new (this.data.constructor as new(n:number)=>A)(Math.max(this.data.length*2,this.n+k))
   next.set(this.data as never);this.data=next
  }
  const at=this.n;this.n+=k
  return at
 }
 // 자리를 먼저 늘린 다음에 쓴다.
 put(...values:number[]){const at=this.room(values.length);this.data.set(values,at)}
 done(){return this.data.slice(0,this.n) as A}
}
export type Look={tint?:T.Color;sway?:number;thin?:number;gloss?:number;shade?:number}
const matrix=new T.Matrix4(),normalAt=new T.Matrix3(),here=new T.Vector3(),face=new T.Vector3(),plain=new T.Color(1,1,1)

// 같은 재질의 모형을 구역별로 합쳐 그리기 호출을 줄인다. 구역 밖을 볼 때는 통째로 건너뛴다.
export class Patch{
 pos=new Pool(new Float32Array(24576))
 nor=new Pool(new Int8Array(32768))
 uv=new Pool(new Float32Array(16384))
 tint=new Pool(new Uint8Array(32768))
 mat=new Pool(new Uint8Array(32768))
 index=new Pool(new Uint32Array(49152))
 get count(){return this.pos.n/3}
 point(p:T.Vector3,n:T.Vector3,u:number,v:number,c:T.Color,ao:number,a:number,b:number,d:number,e:number){
  const i=this.count
  this.pos.put(p.x,p.y,p.z)
  this.nor.put(n.x*127,n.y*127,n.z*127,0)
  this.uv.put(u,v)
  const q=(x:number)=>Math.max(0,Math.min(255,x*255))
  this.tint.put(q(c.r*.5),q(c.g*.5),q(c.b*.5),q(ao))
  this.mat.put(q(a),q(b),q(d),q(e))
  return i
 }
 stamp(part:Part|undefined,at:T.Matrix4,look:Look={}){
  if(!part)return
  const start=this.count,n=part.ao.length,m=at.elements,c=look.tint??plain
  normalAt.getNormalMatrix(at)
  let i=this.pos.room(n*3),j=this.nor.room(n*4),k=this.uv.room(n*2),t=this.tint.room(n*4),s=this.mat.room(n*4)
  const {pos,nor,uv,ao}=part,P=this.pos.data,N=this.nor.data,U=this.uv.data,C=this.tint.data,M=this.mat.data
  const phase=Math.abs(m[12]*37+m[14]*91)%255,shade=look.shade??1,high=1/Math.max(.001,part.size[1])
  const [r,g,b]=[c.r,c.g,c.b].map(x=>Math.min(255,x*127.5))
  for(let v=0;v<n;v++){
   const x=pos[v*3],y=pos[v*3+1],z=pos[v*3+2]
   P[i++]=m[0]*x+m[4]*y+m[8]*z+m[12];P[i++]=m[1]*x+m[5]*y+m[9]*z+m[13];P[i++]=m[2]*x+m[6]*y+m[10]*z+m[14]
   face.set(nor[v*3],nor[v*3+1],nor[v*3+2]).applyMatrix3(normalAt).normalize()
   N[j]=face.x*127;N[j+1]=face.y*127;N[j+2]=face.z*127;j+=4
   U[k++]=uv[v*2];U[k++]=uv[v*2+1]
   C[t]=r;C[t+1]=g;C[t+2]=b;C[t+3]=ao[v]*shade;t+=4
   M[s]=Math.min(255,(look.sway??0)*Math.max(0,y)*high*255);M[s+1]=phase;M[s+2]=(look.thin??0)*255;M[s+3]=(look.gloss??0)*255;s+=4
  }
  let q=this.index.room(part.index.length)
  for(const v of part.index)this.index.data[q++]=start+v
 }
 // 곡면 한 장. 앞에서 볼 때 u는 오른쪽, v는 위쪽이다. 법선은 이웃 점의 차이로 구해 사진 무늬의 굴곡과 어긋나지 않게 한다.
 sheet(w:number,h:number,make:(u:number,v:number)=>{p:T.Vector3;uv:[number,number];tint?:T.Color;ao?:number;mat?:[number,number,number,number]},flip=false){
  const rows:ReturnType<typeof make>[]=[]
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++)rows.push(make(i/w,j/h))
  const at=(i:number,j:number)=>rows[j*(w+1)+i].p,first=this.count
  const closed=at(0,h>>1).distanceToSquared(at(w,h>>1))<1e-7
  for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
   const l=i?i-1:closed?w-1:0,r=i<w?i+1:closed?1:w
   here.subVectors(at(r,j),at(l,j))
   face.subVectors(at(i,Math.min(h,j+1)),at(i,Math.max(0,j-1)))
   const n=flip?face.cross(here):here.cross(face)
   if(n.lengthSq()<1e-14)n.subVectors(at(i,j),at(i,j?j-1:1))
   n.normalize()
   const {p,uv,tint=plain,ao=1,mat=[0,0,0,0]}=rows[j*(w+1)+i]
   this.point(p,n,uv[0],uv[1],tint,ao,...mat)
  }
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const a=first+j*(w+1)+i,b=a+w+1,q=this.index.room(6)
   this.index.data.set(flip?[a,b,a+1,a+1,b,b+1]:[a,a+1,b,a+1,b+1,b],q)
  }
 }
 build(parent:T.Object3D,name:string,material:T.Material,shadow=true){
  if(!this.index.n)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(this.pos.done(),3))
  g.setAttribute('normal',new T.BufferAttribute(this.nor.done(),4,true))
  g.setAttribute('uv',new T.BufferAttribute(this.uv.done(),2))
  g.setAttribute('gsTint',new T.BufferAttribute(this.tint.done(),4,true))
  g.setAttribute('gsMat',new T.BufferAttribute(this.mat.done(),4,true))
  g.setIndex(new T.BufferAttribute(this.index.done(),1))
  const mesh=new T.Mesh(g,material)
  mesh.name=name
  mesh.castShadow=shadow
  mesh.receiveShadow=true
  mesh.matrixAutoUpdate=false
  parent.add(mesh)
  return mesh
 }
}
export const placed=(p:T.Vector3,turn:T.Quaternion,size:number)=>matrix.compose(p,turn,here.setScalar(size)).clone()
