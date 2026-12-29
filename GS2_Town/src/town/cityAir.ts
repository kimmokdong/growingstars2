import * as T from 'three'
import {Paint} from './paint'
import {random,TAU} from './map'
import {riseAt} from './terrain'
import {deckHeight} from './railDeck'
import type {TownArt} from './art'
import type {Sunlight} from './sunlight'

// 광원 수를 늘리지 않고 실제 등기구의 높이에 맞춰 유리구와 인도 위의 밝은 부분을 그린다.
export function lanterns(art:TownArt,sun:Sunlight){
 shopLights(art,sun)
 windowSteam(art,sun)
 const bulb=new T.PlaneGeometry(1,1),pool=bulb.clone().rotateX(-Math.PI*.5)
 function lights(glass:boolean){
  const material=new T.ShaderMaterial({
   transparent:true,depthWrite:false,blending:T.AdditiveBlending,
   uniforms:{power:{value:0}},
   vertexShader:`
    varying vec2 vPos;
    void main(){
     vPos=uv-.5;
     vec4 origin=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
     gl_Position=projectionMatrix*${glass?'(origin+vec4(position*instanceMatrix[0][0],0.))':'(modelViewMatrix*instanceMatrix*vec4(position,1.))'};
    }`,
   fragmentShader:`
    uniform float power;
    varying vec2 vPos;
    void main(){
     float fall=dot(vPos,vPos);
     float glow=${glass?'0.54*exp(-22.*fall)+.93*exp(-215.*fall)':'0.33*exp(-14.*fall)'};
     gl_FragColor=vec4(vec3(1.,.68,.29),power*glow*(1.-smoothstep(.18,.25,fall)));
    }`
  })
  const obj=new T.InstancedMesh(glass?bulb:pool,material,128)
  obj.name=glass?'저녁 등불':'보도에 비친 불빛'
  obj.frustumCulled=false;obj.visible=false
  obj.instanceMatrix.setUsage(T.DynamicDrawUsage)
  art.root.add(obj)
  return obj
 }
 const top=lights(true),ground=lights(false),m=new T.Matrix4()
 let px=Infinity,pz=Infinity,lastRange=0,loaded=-1
 art.animators.push((_,p)=>{
  const range=art.range,power=sun.sky.lamps
  if(power<.01){top.visible=ground.visible=false;lastRange=0;return}
  top.material.uniforms.power.value=ground.material.uniforms.power.value=power
  if(Math.abs(p.x-px)+Math.abs(p.z-pz)<3&&range===lastRange&&loaded===sun.displays.size)return
  loaded=sun.displays.size
  px=p.x;pz=p.z;lastRange=range
  let n=0
  const d=Math.min(115,range*18+8)
  for(let i=Math.floor((px-d)/32);i<=Math.floor((px+d)/32);i++){
   for(let j=Math.floor((pz-d)/32);j<=Math.floor((pz+d)/32);j++){
    const points=sun.lamps.get(i+j*256)
    if(!points)continue
    for(const {x,z,height} of points){
     if(n>=128||Math.hypot(x-px,z-pz)>d)continue
     const y=riseAt(x,z)
     top.setMatrixAt(n,m.makeScale(height<2?1.19:2.38,1,1).setPosition(x,y+height,z))
     const w=height<2?3.38:3.56+height*1.19
     ground.setMatrixAt(n,m.makeScale(w,1,w).setPosition(x,y+.026,z))
     n++
    }
   }
  }
  for(const mesh of [top,ground]){
   mesh.count=n;mesh.visible=n>0
   mesh.instanceMatrix.needsUpdate=true
  }
 })
}

// 실제 진열창 너비와 방향을 재사용한다. 문턱에서 시작한 빛은 창살 사이로 길게 퍼진다.
function shopLights(art:TownArt,sun:Sunlight){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([
  -.5,0,0,.5,0,0,.5,1,0,-.5,1,0,
  -.5,0,0,.5,0,0,.84,0,1,-.84,0,1
 ],3))
 geo.setIndex([0,1,2,0,2,3,4,6,5,4,7,6])
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,blending:T.AdditiveBlending,
  uniforms:{power:{value:0},wet:{value:0},cityNoise:sun.surfaces.uniforms.cityNoise},
  vertexShader:`
   varying vec3 tint,local;
   varying vec2 site;
   varying float panes;
   void main(){
    local=position;
    tint=instanceColor;
    panes=max(1.,floor(.5+length(instanceMatrix[0].xyz)/1.5));
    vec4 pt=instanceMatrix*vec4(position,1.);
    site=pt.xz;
    gl_Position=projectionMatrix*modelViewMatrix*pt;
   }`,
  fragmentShader:`
   uniform float power,wet;
   uniform sampler2D cityNoise;
   varying vec3 tint,local;
   varying vec2 site;
   varying float panes;
   void main(){
    float t=local.z;
    float s=local.x/(1.+.68*t);
    float glass=1.-smoothstep(.35,.5,abs(s));
    float w=fract((s+.5)*panes);
    float rib=smoothstep(.012,.12+.17*t,min(w,1.-w));
    float fade=1.-smoothstep(.02,1.,t);
    float light=.0;
    if(local.y>.001){
     vec2 arc=vec2(w-.5,local.y-.72);
     light=.185*exp(-12.*dot(arc,arc))+.147*sin(local.y*3.14159);
     light*=.52+.48*rib;
    }else{
     vec4 grit=texture2D(cityNoise,site/15.8);
     light=(.18+.23*rib)*fade*fade*(.78+.25*grit.b);
     light+=wet*.26*fade*grit.a*pow(rib,4.);
    }
    gl_FragColor=vec4(tint,glass*light*power);
   }`
 })
 const mesh=new T.InstancedMesh(geo,mat,128)
 mesh.name='진열창과 현관에 비친 저녁빛'
 mesh.frustumCulled=mesh.visible=false
 mesh.renderOrder=-.35
 art.root.add(mesh)
 const m=new T.Matrix4(),color=new T.Color(),v=new T.Vector3()
 let x=Infinity,z=Infinity,range=0,loaded=-1
 art.animators.push((_,p)=>{
  const {lamps,rain}=sun.sky
  mat.uniforms.power.value=lamps
  mat.uniforms.wet.value=rain?1:0
  if(lamps<.01){mesh.visible=false;range=0;return}
  if(art.range===range&&Math.abs(p.x-x)+Math.abs(p.z-z)<2.4&&loaded===sun.displays.size)return
  loaded=sun.displays.size
  range=art.range;x=p.x;z=p.z
  const radius=Math.min(106,range*18+8)
  mesh.count=0
  for(const f of sun.displays.values()){
   if(mesh.count>=mesh.instanceMatrix.count)break
   if(Math.abs(f.x-x)>radius||Math.abs(f.z-z)>radius)continue
   m.makeRotationY(f.yaw).scale(v.set(f.width,f.height,3.57))
   m.setPosition(f.x,riseAt(f.x,f.z)+.021,f.z)
   mesh.setColorAt(mesh.count,color.setHex(f.tint))
   mesh.setMatrixAt(mesh.count++,m)
  }
  mesh.visible=mesh.count>0
  if(mesh.visible)mesh.instanceMatrix.needsUpdate=mesh.instanceColor!.needsUpdate=true
 })
}

// 진열대 위 찻잔에서만 얇은 김 두 줄기가 오른다. 멀리서 보거나 움직임을 줄인 경우에는 그리지 않는다.
function windowSteam(art:TownArt,sun:Sunlight){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{time:{value:0}},
  vertexShader:`
   varying vec2 v;
   varying float seed;
   void main(){
    v=uv;
    seed=dot(instanceMatrix[3].xz,vec2(.71,.39));
    vec4 cup=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    gl_Position=projectionMatrix*(cup+vec4(position.x*.46,uv.y*.55,0.,0.));
   }`,
  fragmentShader:`
   varying vec2 v;
   varying float seed;
   uniform float time;
   void main(){
    float h=v.y;
    float t=time*2.73-seed;
    float x=v.x-.5-(.024+.108*h)*sin(7.5*h-t);
    float w=.034+h*.068;
    float a=(x+.07+.034*cos(h*12.-t))/w;
    float b=(x-.07-.047*sin(h*9.-t*.92))/w;
    float vapor=(exp(-a*a)+.77*exp(-b*b))*(.28+.09*cos(h*11.-t));
    gl_FragColor=vec4(1.,.99,.94,vapor*smoothstep(.0,.12,h)*(1.-smoothstep(.2,1.,h)));
   }`
 })
 const mesh=new T.InstancedMesh(new T.PlaneGeometry(),mat,24),m=new T.Matrix4()
 mesh.frustumCulled=mesh.visible=false
 mesh.name='따뜻한 찻잔'
 art.root.add(mesh)
 let x=Infinity,z=Infinity,loaded=-1
 art.animators.push((t,p)=>{
  if(reduced.matches||sun.sky.hour<6||sun.sky.hour>=21||art.range>1.8){
   mesh.visible=false;loaded=-1
   return
  }
  mat.uniforms.time.value=t
  if(Math.abs(p.x-x)+Math.abs(p.z-z)<1.7&&loaded===sun.displays.size)return
  loaded=sun.displays.size
  x=p.x;z=p.z;mesh.count=0
  for(const {steam} of sun.displays.values()){
   if(!steam||Math.abs(steam.x-x)>18||Math.abs(steam.z-z)>18)continue
   mesh.setMatrixAt(mesh.count++,m.makeTranslation(steam.x,riseAt(steam.x,steam.z)+.782,steam.z))
   if(mesh.count>=mesh.instanceMatrix.count)break
  }
  mesh.visible=mesh.count>0
  if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
 })
}

function leaflet(){
 const b=new Paint()
 b.tri([0,0,0],[.44,.18,-.14],[0,.06,-.78],0xffffff)
 b.tri([0,0,0],[0,.06,-.78],[-.44,.18,-.14],0xefdec7)
 b.tri([0,0,0],[-.44,.18,-.14],[0,.06,.56],0xffebdb)
 b.tri([0,0,0],[0,.06,.56],[.44,.18,-.14],0xffffff)
 return b.build()
}
const tones={
 spring:[0xffdae5,0xfff1f4,0xf598b7],summer:[0xa4ce48,0xdfeb80,0x95c85b],
 autumn:[0xe58629,0xfcc74c,0xc4451d],winter:[0xb69465,0xd2ab6c,0xab8456]
}
// 낙하 주기는 정해 두고, 이동할 때 화면 밖 칸부터 순환한다. 카메라에 달라붙지 않는다.
export function drift(art:TownArt,sun:Sunlight){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const budget=(navigator.hardwareConcurrency||4)<=4?120:240
 const rng=random(35719),seed=Array.from({length:budget},()=>({x:rng()*26,z:rng()*26,h:rng(),a:rng()*TAU,r:.65+.56*rng()}))
 const bits=new T.InstancedMesh(leaflet(),new T.MeshBasicMaterial({
  vertexColors:true,transparent:true,opacity:.82,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
 }),budget)
 bits.name='계절 바람';bits.frustumCulled=false;bits.visible=false
 bits.instanceMatrix.setUsage(T.DynamicDrawUsage)
 const line=new T.BufferGeometry()
 const drops=new Float32Array(budget*6)
 line.setAttribute('position',new T.BufferAttribute(drops,3).setUsage(T.DynamicDrawUsage))
 const rain=new T.LineSegments(line,new T.LineBasicMaterial({color:0xdff6ff,transparent:true,opacity:.55,depthWrite:false}))
 for(const [mat,drop] of [[bits.material,false],[rain.material,true]] as const){
  mat.customProgramCacheKey=()=>drop?'rain-roof':'leaf-roof'
  mat.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,sun.surfaces.cover)
   shader.vertexShader='varying vec3 fallPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    fallPoint=${drop?'position':'instanceMatrix[3].xyz'};
   `)
   shader.fragmentShader='varying vec3 fallPoint;\n'+sun.surfaces.roofTest+shader.fragmentShader
    .replace('#include <opaque_fragment>','if(exposedToSky(fallPoint)<.5)discard;\n#include <opaque_fragment>')
  }
 }
 rain.name='소나기';rain.frustumCulled=false;rain.visible=false
 art.root.add(bits,rain)
 art.disposeCallbacks.push(()=>{line.dispose();rain.material.dispose()})
 const at=new T.Object3D(),col=new T.Color()
 const wrap=(x:number,c:number)=>x-26*Math.floor((x-c+13)/26)
 let last=''
 art.animators.push((t,p)=>{
  const s=sun.sky
  const stop=reduced.matches||art.range>2.4||s.season==='winter'&&!s.rain&&!s.snow
  bits.visible=!stop&&!s.rain;rain.visible=!stop&&s.rain
  if(stop)return
  const count=s.rain?budget:s.snow?Math.round(budget*.74):s.season==='summer'?14:23
  const id=s.snow?'snow':s.season
  const paint=!s.rain&&id!==last
  bits.material.opacity=s.snow?.93:.81
  for(let i=0;i<count;i++){
   const b=seed[i],w=t*b.r
   const phase=(b.h+w*(s.rain?1.36:s.snow?.19:.117))%1
   const x=wrap(b.x+t*(s.rain?2:.46)+Math.sin(w*1.47+b.a)*(s.rain?.02:.39),p.x)
   const z=wrap(b.z+w*.17+Math.cos(w*1.49+b.a)*(s.rain?.02:.33),p.z)
   const y=riseAt(x,z)+deckHeight(x,z)+(1-phase)*6.7
   if(s.rain){
    const k=i*6
    drops[k]=x;drops[k+1]=y;drops[k+2]=z
    drops[k+3]=x-.063*b.r;drops[k+4]=y+.38*b.r;drops[k+5]=z-.015
    continue
   }
   if(paint)bits.setColorAt(i,col.setHex(s.snow?0xf2fbff:tones[s.season][i%3]))
   at.position.set(x,y,z)
   at.rotation.set(.42+Math.sin(w*2+b.a)*.98,b.a+w*1.6,w*1.75+b.a)
   at.scale.setScalar(b.r*(s.snow?.062:s.season==='autumn'?.124:.08)*Math.min(1,phase*9,(1-phase)*8))
   at.updateMatrix()
   bits.setMatrixAt(i,at.matrix)
  }
  if(s.rain){line.attributes.position.needsUpdate=true}
  else{
   last=id
   bits.count=count
   bits.instanceMatrix.needsUpdate=true
   if(paint&&bits.instanceColor)bits.instanceColor.needsUpdate=true
  }
 })
}
