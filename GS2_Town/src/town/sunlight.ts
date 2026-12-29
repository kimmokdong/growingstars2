import * as T from 'three'
import type {TownArt} from './art'
import type {MaterialKey} from './textures'
import {skyAt} from './daylight.ts'
import type {Season} from './seasons'
import type {Point} from './map'
import {riseAt} from './terrain'
import type {SightLine} from './cover'
import {quarterView} from './compass'
import {Space} from './walk'
import {corners} from './paint'
import {SurfaceWeather,weatherKind,weatherUniforms,surfaceResponse} from './surfaceWeather'

// 기존 바닥 그림자와 같은 방향. 집과 고정 시설만 별도 깊이 맵으로 만들어
// 차양 아래의 창, 베란다와 옥탑 표면에도 햇빛이 닿는지를 계산한다.
const size=1024
const depthDirection=new T.Vector3(-4.75,14,6.9).normalize()
const colors={
 noon:new T.Color(0xfff0d6),gold:new T.Color(0xffba79),moon:new T.Color(0x9ab9ee),
 horizon:new T.Color(0xe5f3ff),mist:new T.Color(0xe4ecfc),sky:new T.Color(0x92abd7),
 soil:new T.Color(0xc9b99e),cool:new T.Color(0x938ca6),blue:new T.Color(0x739cc9)
}
const caster=new Set(['solid','building','masonry','stonework','schoolwood','roof','windows','glass','timber'])
const glass=new Set(['windows','glass'])
export type Display=Point & {yaw:number;width:number;height:number;tint:number;steam?:Point}
export class Sunlight {
 readonly surfaces:SurfaceWeather
 now=Date.now()
 readonly lamps=new Map<number,Array<Point & {height:number}>>()
 readonly displays=new Map<number,Display>()
 // 시야를 가리는 시설에는 그네·나무·표지판도 있다. 실제로 비를 막는 지붕은 따로 기록한다.
 readonly roofs=new Space()
 private awnings=new Set<number>()
 awning(x:number,z:number,width:number,depth:number,yaw:number){
  const key=Math.round(x*100)+Math.round(z*100)*1000000
  if(this.awnings.has(key))return
  this.awnings.add(key)
  this.roofs.polygon(corners(x,z,width,depth,yaw))
 }
 // 가까이 갈 때 다시 조립하는 가게도 창 하나당 한 번만 등록한다.
 display(f:Display){
  const key=Math.round(f.x*100)+Math.round(f.z*100)*1000000
  this.displays.set(key,f)
 }
 lamp(x:number,z:number,height:number){
  const key=Math.floor(x/32)+Math.floor(z/32)*256
  const list=this.lamps.get(key)
  if(list){
   if(!list.some(l=>l.x===x&&l.z===z&&l.height===height))list.push({x,z,height})
  }
  else this.lamps.set(key,[{x,z,height}])
 }
 private camera=new T.OrthographicCamera(-16,16,16,-16,.2,240)
 private depth=new T.DepthTexture(size,size,T.UnsignedIntType)
 private target=new T.WebGLRenderTarget(size,size,{depthTexture:this.depth,depthBuffer:true})
 private casters=new T.Scene()
 private matte=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 private pool=new WeakMap<T.BufferGeometry,T.Mesh>()
 private sunMatrix=new T.Matrix4()
 private center=new T.Vector3(Infinity,0,0)
 private plane=0
 private renderer?:T.WebGLRenderer
 private clear=()=>{this.plane=0;this.surfaces.invalidate()}
 private visible={value:0}
 private space={value:new T.Vector4()}
 private phase={value:new T.Vector4()}
 private prev=''
 private minute=-1
 private reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 sky=skyAt(Date.now(),'','spring')
 constructor(private art:TownArt){
  this.surfaces=new SurfaceWeather(art)
  this.depth.compareFunction=T.LessEqualCompare
  this.depth.magFilter=this.depth.minFilter=T.LinearFilter
  this.target.texture.name='운정 · 고정 시설 그늘'
  art.disposeCallbacks.push(()=>{
   this.renderer?.domElement.removeEventListener('webglcontextrestored',this.clear)
   this.casters.clear();this.matte.dispose();this.target.dispose()
  })
 }
 prepare(t:number,now:number,weather:string,season:Season,sun:T.DirectionalLight,fill:T.HemisphereLight){
  this.now=now
  const minute=Math.floor(now/60000)
  if(this.minute!==minute||this.prev!==weather+season){
   this.minute=minute;this.prev=weather+season
   this.sky=skyAt(now,weather,season)
  }
  const s=this.sky
  sun.color.copy(colors.noon).lerp(colors.gold,s.amber*.8).lerp(colors.moon,s.dark).lerp(colors.mist,s.mist*.8)
  sun.intensity=s.sun
  fill.color.copy(colors.horizon).lerp(colors.sky,s.dark).lerp(colors.blue,s.mist*.22)
  fill.groundColor.copy(colors.soil).lerp(colors.cool,Math.min(1,s.dark+.22*s.mist))
  fill.intensity=s.fill
  this.phase.value.set(this.reduced?.matches?0:t,s.lamps,s.shade,s.rain?1:0)
  this.surfaces.prepare(s,!!this.reduced?.matches)
 }
 // 보행 중 매 프레임 깊이 패스를 다시 그리지 않는다. 사방에 여유를 두고 4m 간격으로 이동한다.
 render(r:T.WebGLRenderer,p:Point,view:SightLine=quarterView){
  if(r.getContext().isContextLost())return
  if(!this.renderer){
   this.renderer=r
   r.domElement.addEventListener('webglcontextrestored',this.clear)
  }
  this.surfaces.render(r,p,view,this.sky)
  const scale=this.art.range
  if(scale>9){this.visible.value=0;this.plane=0;return}
  const half=scale<=1.1?18:scale<2.6?36:scale<4.5?68:104
  const step=half<=18?4:10
  const x=step*Math.round(p.x/step),z=step*Math.round(p.z/step)
  if(this.plane===half&&x===this.center.x&&z===this.center.z)return
  this.center.set(x,riseAt(x,z),z)
  this.plane=half
  const c=this.camera
  c.left=c.bottom=-half;c.right=c.top=half
  c.position.copy(this.center).addScaledVector(depthDirection,129)
  c.lookAt(this.center)
  c.updateProjectionMatrix();c.updateMatrixWorld()
  this.sunMatrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
  this.space.value.set(1/size,half/size,x,z)
  for(const obj of this.art.lightBlockers()){
   if(!(obj instanceof T.Mesh)||obj.matrixAutoUpdate)continue
   const geo=obj.geometry as T.BufferGeometry
   let proxy=this.pool.get(geo)
   if(!proxy){
    proxy=new T.Mesh(geo,this.matte)
    proxy.matrixAutoUpdate=false
    this.pool.set(geo,proxy)
   }
   this.casters.add(proxy)
  }
  this.visible.value=this.casters.children.length?1:0
  const old=r.getRenderTarget()
  try{
   r.setRenderTarget(this.target)
   r.render(this.casters,c)
  }finally{
   r.setRenderTarget(old)
   this.casters.clear()
  }
 }
 static casts(key:MaterialKey){return caster.has(key)}
 bind(mat:T.Material,key:MaterialKey){
  if(!(mat instanceof T.MeshLambertMaterial))return
  const was=mat.onBeforeCompile,source=mat.customProgramCacheKey()
  const pane=glass.has(key),wall=caster.has(key)
  const kind=weatherKind(key)
  mat.customProgramCacheKey=()=>source+'-gs2-sun-v3-'+(pane?key:wall?'wall':'floor')+kind
  mat.onBeforeCompile=(shader,r)=>{
   was.call(mat,shader,r)
   if(kind)Object.assign(shader.uniforms,this.surfaces.uniforms)
   Object.assign(shader.uniforms,{citySun:{value:this.depth},cityLightMatrix:{value:this.sunMatrix},
    cityPhase:this.phase,cityEnabled:this.visible,cityGrid:this.space})
   const varying='varying vec3 cityPos;\n'+(pane?'varying float cityLot;\n':'')
   shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 cp=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     cp=instanceMatrix*cp;
    #endif
    cityPos=(modelMatrix*cp).xyz;
    ${pane?'cityLot=townLot;':''}
   `)
   shader.fragmentShader=varying+`
    ${kind?weatherUniforms:''}
    uniform highp sampler2DShadow citySun;
    uniform mat4 cityLightMatrix;
    uniform vec4 cityPhase,cityGrid;
    uniform float cityEnabled;
   `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 wn=normalize(inverseTransformDirection(normal,viewMatrix));
    float skyFacing=max(wn.y,0.);
    float lit=abs(dot(wn,vec3(-.291,.858,.423)));
    float dim=0.;
    if(cityEnabled>.5){
     vec3 q=(cityLightMatrix*vec4(cityPos,1.)).xyz*.5+.5;
     float edge=1.-smoothstep(.39,.49,max(abs(q.x-.5),abs(q.y-.5)));
     if(edge>.001&&lit>.14){
      q.z-=(.004+cityGrid.y*(.85+1.85*(1.-lit)/max(.25,lit)))/239.8;
      vec2 stepUV=vec2(cityGrid.x*.7,0.);
      float clearSun=.25*(texture(citySun,q+stepUV.xyy)+texture(citySun,q-stepUV.xyy)
       +texture(citySun,q+stepUV.yxy)+texture(citySun,q-stepUV.yxy));
      dim=edge*(1.-clearSun)*smoothstep(.14,.34,lit);
     }
    }
    vec2 cloud=cityPos.xz*vec2(.117,.081)-cityPhase.x*vec2(.076,.038);
    float haze=smoothstep(.58,1.98,sin(cloud.x+cloud.y*.45)+sin(cloud.y-cloud.x*.31)+.4*sin(2.23*cloud.x));
    outgoingLight*=1.-cityPhase.z*(.115*haze+dim*${wall?'vec3(.45,.385,.286)':'vec3(.26,.214,.145)'});
    ${surfaceResponse(kind)}
    ${pane?`
    float band=sin(dot(cityPos,vec3(.42,.68,-.45))+sin(cityPos.y*.87)*.48+cityPhase.x*.058);
    float skyTint=smoothstep(-.35,.93,band)*(.72+.28*skyFacing);
    // facade.ts의 4열 2행 창 아틀라스. 실제 창 한 칸 전체가 같은 점등 상태를 가진다.
    vec2 cell=vMapUv*vec2(4.,2.);
    vec2 tile=floor(cell);
    vec2 uvPane=fract(cell);
    float paneLight=fract(sin(dot(vec3(tile,cityLot),vec3(.713,2.772,.157)))*412.753);
    float mask=1.;
    ${key==='windows'?`
     float variant=mod(tile.x,4.)+4.*(1.-mod(tile.y,2.));
     float gap=variant==3.?63.:34.;
     vec2 px=vec2(uvPane.x,1.-uvPane.y)*384.;
     vec2 margin=min(px-vec2(gap,58.),vec2(384.-gap,271.)-px);
     mask=smoothstep(0.,9.,min(margin.x,margin.y));
     float frame=fract((px.x-gap)/(384.-gap)*(mod(variant,3.)==0.?3.:4.));
     mask*=.18+.82*smoothstep(.009,.06,min(frame,1.-frame));
     mask*=.24+.76*smoothstep(2.,7.,abs(px.y-131.));
     mask*=1.-.54*smoothstep(182.,205.,px.y);
     mask*=1.-smoothstep(.33,.57,diffuseColor.r);
    `:`
     vec2 margin=min(uvPane,1.-uvPane);
     mask=smoothstep(.0,.045,min(margin.x,margin.y))*(1.-.8*skyFacing);
    `}
    outgoingLight+=mask*vec3(.06,.112,.14)*skyTint*(1.-dim*.85)*(1.-cityPhase.y);
    vec3 bulb=mix(vec3(.59,.251,.064),vec3(.48,.44,.29),smoothstep(.73,1.,paneLight));
    float curtain=.52+.48*smoothstep(.08,.84,uvPane.y);
    outgoingLight+=mask*bulb*curtain*smoothstep(.35,.7,paneLight)*cityPhase.y;
    `:''}
    #include <opaque_fragment>
   `)
  }
 }
}
