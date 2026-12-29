import * as T from 'three'

// 물빛은 화면 전체가 함께 쓴다. 바닥, 산호, 물고기, 먼 배경이 같은 식으로 흐려져야 경계가 보이지 않는다.
const rgb=(r:number,g:number,b:number)=>new T.Vector3(r,g,b)
export type Biome='river'|'lake'|'jungle'|'reef'|'sand'|'coast'|'blue'|'kelp'
type Tone={absorb:number[];low:number[];mid:number[];high:number[];sun:number[];rays:number;net:number}
// absorb는 1m마다 사라지는 빛의 비율, low·mid·high는 아래·수평·위를 볼 때의 물빛, sun은 물을 지나온 햇빛의 색이다.
const tones:Record<Biome,Tone>={
 river:{absorb:[.098,.041,.043],low:[.007,.036,.040],mid:[.018,.123,.132],high:[.140,.424,.437],sun:[1.06,1.12,1.01],rays:.50,net:.91},
 lake:{absorb:[.092,.042,.070],low:[.010,.034,.024],mid:[.030,.112,.074],high:[.230,.450,.280],sun:[1.12,1.10,.86],rays:.52,net:.75},
 jungle:{absorb:[.046,.064,.112],low:[.020,.015,.006],mid:[.070,.056,.020],high:[.380,.300,.120],sun:[1.18,1.04,.76],rays:.70,net:.70},
 reef:{absorb:[.060,.027,.021],low:[.004,.050,.105],mid:[.010,.160,.320],high:[.060,.460,.660],sun:[1.12,1.13,1.06],rays:.42,net:1.05},
 sand:{absorb:[.066,.027,.024],low:[.010,.092,.120],mid:[.030,.290,.360],high:[.130,.600,.660],sun:[1.12,1.12,1.02],rays:.42,net:1.15},
 coast:{absorb:[.092,.040,.046],low:[.007,.046,.052],mid:[.020,.140,.150],high:[.120,.460,.430],sun:[1.08,1.10,.96],rays:.52,net:.90},
 blue:{absorb:[.092,.036,.019],low:[.001,.018,.066],mid:[.004,.098,.262],high:[.030,.330,.600],sun:[.90,1.05,1.14],rays:.62,net:.60},
 kelp:{absorb:[.088,.040,.064],low:[.007,.034,.028],mid:[.022,.108,.084],high:[.200,.440,.290],sun:[1.14,1.10,.84],rays:.78,net:.75}
}
export const water={
 seaTime:{value:0},seaCaustic:{value:null as T.Texture|null},seaAbsorb:{value:rgb(.15,.066,.094)},seaLow:{value:rgb(0,0,0)},seaMid:{value:rgb(0,0,0)},
 seaHigh:{value:rgb(0,0,0)},seaSun:{value:rgb(1,1,1)},seaRays:{value:.5},seaNet:{value:.9}
}
export function tint(biome:Biome,scene?:T.Object3D|null){
 const t=tones[biome]
 water.seaAbsorb.value.fromArray(t.absorb);water.seaLow.value.fromArray(t.low);water.seaMid.value.fromArray(t.mid)
 water.seaHigh.value.fromArray(t.high);water.seaSun.value.fromArray(t.sun);water.seaRays.value=t.rays;water.seaNet.value=t.net
 // 절차형 생물의 기본 안개도 같은 물빛에 맞춘다.
 const s=scene as T.Scene|undefined,m=t.mid.map(v=>film(v))
 if(s?.fog instanceof T.Fog)s.fog.color.setRGB(m[0],m[1],m[2])
 if(s?.background instanceof T.Color)s.background.setRGB(m[0],m[1],m[2])
}
const film=(v:number)=>{const h=v*.92;return h*(2.51*h+.03)/(h*(2.43*h+.59)+.14)}

export const waterGlsl=`
 uniform float seaTime,seaRays,seaNet;
 uniform sampler2D seaCaustic;
 uniform vec3 seaAbsorb,seaLow,seaMid,seaHigh,seaSun;
 vec3 seaVeil(vec3 d){
  vec3 c=mix(seaLow,seaMid,smoothstep(-.75,.04,d.y));
  c=mix(c,seaHigh,smoothstep(.02,.95,d.y));
  float glow=max(0.,dot(d,vec3(-.40,.70,-.59)));
  return c+seaHigh*(.30*pow(glow,4.)+.55*pow(glow,22.));
 }
 // 위쪽 물결을 지나온 빛이 그 자리에 얼마나 모이는지. 해 방향으로 수면까지 거슬러 올라가 무늬를 읽는다.
 vec2 seaTrace(vec3 p){return p.xz+vec2(-.48,.19)*(5.88-p.y);}
 float seaCaust(vec3 p){
  vec2 q=seaTrace(p);
  float a=texture2D(seaCaustic,q*.205+vec2(.013,.009)*seaTime).r;
  float b=texture2D(seaCaustic,vec2(q.y,-q.x)*.176+vec2(-.011,.012)*seaTime+.37).g;
  float m=min(a,b);
  return mix(1.,.30+min(4.6,12.*pow(m,1.7)),seaNet);
 }
 vec3 seaFilm(vec3 c){
  vec3 h=max(c,0.)*.92;
  return clamp((h*(2.51*h+.03))/(h*(2.43*h+.59)+.14),0.,1.);
 }
 vec3 seaThrough(vec3 c,vec3 world){
  vec3 ray=world-cameraPosition;
  float d=length(ray);
  vec3 t=exp(-seaAbsorb*max(0.,d-1.6))*(1.-smoothstep(12.,25.,d));
  return c*t+seaVeil(ray/d)*(1.-t);
 }
`
// 물고기처럼 이미 조명이 끝난 재질을 같은 물속에 담근다.
export function immerse(shader:{uniforms:Record<string,{value:unknown}>;vertexShader:string;fragmentShader:string}){
 Object.assign(shader.uniforms,water)
 shader.vertexShader='varying vec3 seaWorld;\n'+shader.vertexShader.replace('#include <project_vertex>',
  '#include <project_vertex>\nseaWorld=(modelMatrix*vec4(transformed,1.)).xyz;')
 shader.fragmentShader='varying vec3 seaWorld;\n'+waterGlsl+shader.fragmentShader.replace('#include <opaque_fragment>',`
  {
   vec3 up=normalize((vec4(normal,0.)*viewMatrix).xyz);
   float lit=saturate(dot(up,normalize(vec3(-.42,.88,.17)))*.8+.28);
   outgoingLight*=mix(vec3(.80),seaSun*(.52+.50*seaCaust(seaWorld)),lit);
   outgoingLight=seaFilm(seaThrough(outgoingLight*1.12,seaWorld));
  }
  #include <opaque_fragment>`).replace('#include <fog_fragment>','')
}

// 표본 파일 없이 그리는 생물도 같은 물속에 담근다.
export function soak(roots:Iterable<T.Object3D>){
 for(const root of roots)root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  for(const m of Array.isArray(o.material)?o.material:[o.material])if(m instanceof T.MeshPhongMaterial){m.onBeforeCompile=immerse;m.customProgramCacheKey=()=>'sea-creature'}
 })
}

export function optics(scene:T.Scene){
 const own=()=>({...water})
 const depth=new T.Mesh(new T.SphereGeometry(1,24,12),new T.ShaderMaterial({
  side:T.BackSide,depthWrite:false,uniforms:own(),
  vertexShader:`
   varying vec3 vRay;
   void main(){
    vRay=position;
    gl_Position=(projectionMatrix*vec4(mat3(viewMatrix)*position,1.)).xyww;
   }`,
  fragmentShader:waterGlsl+`
   varying vec3 vRay;
   void main(){
    gl_FragColor=vec4(seaFilm(seaVeil(normalize(vRay))),1.);
    #include <colorspace_fragment>
   }`
 }))
 depth.name='깊은 물빛'
 depth.renderOrder=-99
 depth.frustumCulled=false
 // 올려다본 수면. 48.6도 안쪽으로는 하늘이 보이고, 그 밖은 물속이 거울처럼 비친다.
 const surface=new T.Mesh(new T.PlaneGeometry(70,70),new T.ShaderMaterial({
  side:T.DoubleSide,uniforms:own(),
  vertexShader:`
   varying vec3 vWorld;
   void main(){
    vWorld=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
   }`,
  fragmentShader:waterGlsl+`
   varying vec3 vWorld;
   vec2 slope(vec2 p){
    float t=seaTime;
    vec2 s=vec2(0.);
    s+=vec2(.82,.57)*cos(dot(p,vec2(.82,.57))*1.7+t*1.05);
    s+=vec2(-.42,.91)*cos(dot(p,vec2(-.42,.91))*2.6-t*1.31+1.3)*.9;
    s+=vec2(.96,-.28)*cos(dot(p,vec2(.96,-.28))*4.3+t*1.72+.7)*.75;
    s+=vec2(.31,.95)*cos(dot(p,vec2(.31,.95))*7.1+t*2.2+2.1)*.55;
    s+=vec2(-.79,.61)*cos(dot(p,vec2(-.79,.61))*11.3-t*2.7+.2)*.4;
    return s*.052;
   }
   void main(){
    vec3 d=normalize(vWorld-cameraPosition);
    float far=distance(vWorld,cameraPosition);
    vec2 s=slope(vWorld.xz+.35*slope(vWorld.zx*.41).yx)*mix(1.,.45,smoothstep(6.,24.,far));
    vec3 n=normalize(vec3(s.x,1.,s.y));
    float c=abs(dot(d,n));
    float open=smoothstep(.668,.765,c);
    vec3 air=refract(d,-n,1.333);
    float sun=dot(length(air)>0.?normalize(air):vec3(0.,1.,0.),normalize(vec3(-.42,.88,.17)));
    vec3 sky=mix(seaHigh*1.25+.04,vec3(.62,.80,.90),.45)*(.42+.40*c)*(1.+s.x*3.2-s.y*2.4)+vec3(1.9,1.8,1.5)*smoothstep(.962,.996,sun)+vec3(.34,.32,.24)*pow(max(sun,0.),7.);
    vec3 mirror=reflect(d,-n);
    float glint=texture2D(seaCaustic,vWorld.xz*.21+s*1.6+seaTime*.012).b;
    sky*=.72+.62*glint;
    vec3 inside=seaVeil(vec3(mirror.x,mirror.y*.8+.16,mirror.z))*(.80+.55*glint)+seaHigh*pow(glint,3.)*.65;
    vec3 col=mix(inside,sky,open);
    vec3 t=exp(-seaAbsorb*max(0.,far-1.6)*.9)*(1.-smoothstep(13.,27.,far));
    gl_FragColor=vec4(seaFilm(col*t+seaVeil(d)*(1.-t)),1.);
    #include <colorspace_fragment>
   }`
 }))
 surface.name='수면의 굴절과 잔물결'
 surface.rotation.x=-Math.PI/2
 surface.position.y=5.88
 scene.add(depth,surface)
 // 빛줄기도 바닥 무늬와 같은 물결에서 나온다. 여러 겹의 얇은 막에 해 방향으로 늘인 무늬를 비춘다.
 const beams=new T.Mesh(new T.PlaneGeometry(36,5.86),new T.ShaderMaterial({
  uniforms:own(),side:T.DoubleSide,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
  vertexShader:`
   varying vec3 vWorld;
   void main(){
    vWorld=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(vWorld,1.);
   }`,
  fragmentShader:waterGlsl+`
   varying vec3 vWorld;
   void main(){
    vec2 q=seaTrace(vWorld);
    float a=texture2D(seaCaustic,q*vec2(.115,.05)+vec2(.010,.006)*seaTime).b,b=texture2D(seaCaustic,q*vec2(.31,.07)-vec2(.013,.004)*seaTime+.4).b;
    float ray=smoothstep(.26,.74,a)*(.35+.9*smoothstep(.2,.7,b));
    vec3 v=vWorld-cameraPosition;
    float d=length(v),y=vWorld.y/5.88;
    float glow=.35+.65*exp(-.045*(vWorld.x+2.2)*(vWorld.x+2.2));
    float k=ray*glow*(.10+.90*y*y)*smoothstep(.3,3.2,d)*(1.-smoothstep(13.,22.,d))*smoothstep(.06,.5,abs(v.z/d));
    gl_FragColor=vec4(sqrt(seaHigh)*k*seaRays*.85,1.);
   }`
 }))
 beams.name='얕은 물의 햇살'
 for(const z of [3.2,.9,-1.6,-4.4,-7.6,-11]){
  const layer=z===3.2?beams:beams.clone()
  layer.position.set(0,2.95,z)
  layer.renderOrder=3
  scene.add(layer)
 }
}
