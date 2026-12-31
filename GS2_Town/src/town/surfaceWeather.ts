import * as T from 'three'
import type {MaterialKey} from './textures'
import type {Sky} from './daylight'
import type {Point} from './map'
import type {SightLine} from './cover'
import type {TownArt} from './art'
import {random} from './map.ts'

// 포장 이음매와 상관없이 같은 좌표에는 같은 물이 고인다. 저주파부터 모래알까지
// 한 번만 만들고, 멀리서는 작은 밉맵으로 읽어 눈과 잔물결이 깜빡이지 않게 한다.
function grain(){
 const size=256,seed=random(7381),data=new Uint8Array(size*size*4)
 const smooth=(v:number)=>v*v*(3-2*v)
 for(let j=0;j<4;j++){
  const n=[8,24,71,256][j],values=Float32Array.from({length:n*n},seed)
  for(let v=0;v<size;v++){
   const z=v*n/size,y=Math.floor(z),a=y*n,b=((y+1)%n)*n,t=smooth(z-y)
   for(let u=0;u<size;u++){
    const x=u*n/size,i=Math.floor(x),k=(i+1)%n,s=smooth(x-i)
    data[(u+v*size)*4+j]=Math.round(255*((values[a+i]*(1-s)+values[a+k]*s)*(1-t)+(values[b+i]*(1-s)+values[b+k]*s)*t))
   }
  }
 }
 const tex=new T.DataTexture(data,size,size)
 tex.wrapS=tex.wrapT=T.RepeatWrapping
 tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter
 tex.magFilter=T.LinearFilter
 tex.needsUpdate=true
 return tex
}

// 반사 방향으로 보이는 가까운 건물과 나무만, 이동할 때 작은 지도에 한 번 그린다.
// 원래 장면의 위치·재질·부모는 건드리지 않는다. 움직이는 사람과 차는 여기에 굽지 않는다.
const nearbyTrees=new Set(['oak','apple','cherry','birch','sapling','bush'])
const fixtures=new Set(['tea','shade','market','arch','van','car','truck'])
const roofTest=`
 uniform sampler2D cityRoof;
 uniform vec4 roofBox;
 float exposedToSky(vec3 p){
  vec2 delta=(p.xz-roofBox.xy)*roofBox.z;
  float top=texture2D(cityRoof,vec2(delta.x,-delta.y)+.5).r*64.-4.;
  float mask=roofBox.w*(1.-smoothstep(.43,.5,max(abs(delta.x),abs(delta.y))));
  return 1.-mask*smoothstep(.26,1.12,top-p.y);
 }
`
const projection=`
 uniform sampler2D cityMirror;
 uniform vec4 mirrorBox;
 uniform vec2 mirrorSlope;
 vec3 reflectedCity(vec3 p,vec2 distortion,vec3 sky){
  vec2 uv=.5+(p.xz+mirrorSlope*p.y-mirrorBox.xy+distortion)*mirrorBox.z;
  vec2 margin=abs(uv-.5);
  float strength=mirrorBox.w*(1.-smoothstep(.39,.49,max(margin.x,margin.y)));
  vec4 sampleCity=texture2D(cityMirror,uv);
  return sky+strength*(sampleCity.rgb-sky*sampleCity.a);
 }
`

export class SurfaceWeather {
 readonly state={value:new T.Vector4()}
 private noise={value:grain()}
 private box={value:new T.Vector4()}
 private slope={value:new T.Vector2()}
 private mirror=new T.WebGLRenderTarget(384,384,{depthBuffer:true})
 private roof=new T.WebGLRenderTarget(384,384,{format:T.RedFormat})
 private roofBox={value:new T.Vector4()}
 private heightInk=new T.ShaderMaterial({
  side:T.DoubleSide,
  vertexShader:`
   varying float height;
   void main(){
    vec4 p=vec4(position,1.);
    #ifdef USE_INSTANCING
     p=instanceMatrix*p;
    #endif
    height=(modelMatrix*p).y;
    gl_Position=projectionMatrix*modelViewMatrix*p;
   }`,
  fragmentShader:`
   varying float height;
   void main(){gl_FragColor=vec4((height+4.)/64.,0.,0.,1.);}
  `
 })
 private scene=new T.Scene()
 private eye=new T.OrthographicCamera(-35,35,35,-35,.1,120)
 private ink=new T.ShaderMaterial({
  side:T.DoubleSide,vertexColors:true,
  uniforms:{mirrorBox:this.box,mirrorSlope:this.slope,weather:this.state},
  vertexShader:`
   uniform vec4 mirrorBox;
   uniform vec2 mirrorSlope;
   varying vec3 tint;
   varying float height;
   void main(){
    vec4 p=vec4(position,1.);
    tint=color.rgb;
    #ifdef USE_INSTANCING
     p=instanceMatrix*p;
    #endif
    #ifdef USE_INSTANCING_COLOR
     tint*=instanceColor;
    #endif
    p=modelMatrix*p;
    height=p.y;
    vec2 screen=(p.xz+mirrorSlope*height-mirrorBox.xy)*mirrorBox.z*2.;
    gl_Position=vec4(screen,height*.05-.97,1.);
   }`,
  fragmentShader:`
   varying vec3 tint;
   varying float height;
   uniform vec4 weather;
   void main(){
    if(height<.08)discard;
    vec3 color=tint*mix(vec3(.72,.8,.86),vec3(.12,.17,.32),weather.z);
    gl_FragColor=vec4(color,1.);
   }`
 })
 readonly cover={cityRoof:{value:this.roof.texture},roofBox:this.roofBox}
 readonly uniforms={...this.cover,cityMirror:{value:this.mirror.texture},mirrorBox:this.box,mirrorSlope:this.slope,weather:this.state,cityNoise:this.noise}
 readonly reflection=projection
 readonly roofTest=roofTest
 private lastDark=-1
 private lastSeason=''
 private shore=new T.Vector3(Infinity,0,0)
 private nearWater=false
 private previousColor=new T.Color()
 constructor(private art:TownArt){
  this.mirror.texture.name='운정 · 물에 비친 거리'
  this.roof.texture.name='운정 · 지붕과 차양 높이'
  this.scene.overrideMaterial=this.ink
  this.scene.matrixWorldAutoUpdate=false
  this.eye.position.y=50
  this.eye.rotation.x=-Math.PI/2
  art.disposeCallbacks.push(()=>{
   this.ink.dispose();this.noise.value.dispose();this.mirror.dispose()
   this.heightInk.dispose();this.roof.dispose()
  })
 }
 invalidate(){this.box.value.w=this.roofBox.value.w=0}
 prepare(sky:Sky,still:boolean){
  this.state.value.set(sky.rain?1:0,sky.snow?1:0,sky.dark,still?0:1)
 }
 render(renderer:T.WebGLRenderer,p:Point,view:SightLine,sky:Sky){
  const box=this.box.value,slope=this.slope.value,range=this.art.range
  if(range>3.5){this.invalidate();return}
  const wet=sky.rain||sky.snow,roof=this.roofBox.value
  const step=range<=1.1?4:8,x=Math.round(p.x/step)*step,z=Math.round(p.z/step)*step
  if(!sky.rain&&(this.shore.x!==x||this.shore.y!==range||this.shore.z!==z)){
   this.shore.set(x,range,z)
   this.nearWater=this.art.walk.solid.water.contains(x,z,13*range+step*.72)
  }
  const mirror=sky.rain||this.nearWater
  if(!mirror)box.w=0
  if(!wet)roof.w=0
  if(!mirror&&!wet)return
  const factor=range<=1.1?1/30:range<=2.3?1/58:1/92
  const dx=view.x*view.slope,dz=view.z*view.slope
  const coverNeeded=wet&&(!roof.w||roof.x!==x||roof.y!==z||roof.z!==factor)
  const mirrorNeeded=mirror&&(!box.w||x!==box.x||z!==box.y||box.z!==factor||Math.abs(slope.x-dx)+Math.abs(slope.y-dz)>=.008||
   Math.abs(this.lastDark-sky.dark)>=.03||this.lastSeason!==sky.season)
  if(!coverNeeded&&!mirrorNeeded)return
  this.eye.position.set(x,50,z)
  const list=this.scene.children
  for(const obj of this.art.lightBlockers())list.push(obj)
  for(const obj of this.art.root.children){
   if(obj.visible&&!obj.userData.far&&fixtures.has(obj.userData.garden))list.push(obj)
  }
  const extent=(half:number)=>{
   this.eye.left=this.eye.bottom=-half
   this.eye.right=this.eye.top=half
   this.eye.updateProjectionMatrix()
  }
  const prev=renderer.getRenderTarget(),alpha=renderer.getClearAlpha()
  renderer.getClearColor(this.previousColor)
  try{
   renderer.setClearColor(0,0)
   if(coverNeeded){
    // 수직으로 본 높이 지도. 정류장과 처마 아래에는 눈·빗물·빗방울이 들어가지 않는다.
    roof.set(x,z,factor,1)
    extent(.5/factor)
    this.scene.overrideMaterial=this.heightInk
    renderer.setRenderTarget(this.roof)
    renderer.render(this.scene,this.eye)
   }
   if(mirrorNeeded){
    slope.set(dx,dz);box.set(x,z,factor,1)
    this.lastDark=sky.dark;this.lastSeason=sky.season
    for(const obj of this.art.root.children){
     if(obj.visible&&nearbyTrees.has(obj.userData.flora)&&!obj.userData.far)list.push(obj)
    }
    extent(1/factor)
    this.scene.overrideMaterial=this.ink
    renderer.setRenderTarget(this.mirror)
    renderer.render(this.scene,this.eye)
   }
  }finally{
   renderer.setClearColor(this.previousColor,alpha)
   renderer.setRenderTarget(prev)
   list.length=0
  }
 }
 // 눈은 카드 전체를 하얗게 칠하지 않고 새순과 잎의 빛이 닿는 면에만 남긴다.
 foliage(mat:T.Material){
  if(!(mat instanceof T.MeshLambertMaterial))return
  const was=mat.onBeforeCompile,key=mat.customProgramCacheKey()
  mat.customProgramCacheKey=()=>key+'-canopy-snow'
  mat.onBeforeCompile=(shader,r)=>{
   was.call(mat,shader,r)
   shader.uniforms.foliageWeather=this.state
   shader.fragmentShader='uniform vec4 foliageWeather;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(foliageWeather.y>.0){
     float up=inverseTransformDirection(normal,viewMatrix).y;
     float luma=dot(diffuseColor.rgb,vec3(.24,.65,.11));
     float frost=smoothstep(.055,.48,luma)*smoothstep(-.12,.62,up);
     vec3 white=mix(vec3(.82,.93,1.),vec3(.15,.23,.38),foliageWeather.z);
     outgoingLight=mix(outgoingLight,white*(.68+.32*luma),frost*.83);
    }
    outgoingLight*=1.-foliageWeather.x*.11;
    #include <opaque_fragment>
   `)
  }
 }
}

export function weatherKind(key:MaterialKey){
 if(key==='grass')return 'lawn'
 if(key==='sand')return 'soil'
 if(key==='road')return 'asphalt'
 if(key==='tile'||key==='brick'||key==='concrete'||key==='planks'||key==='rubber'||key==='timber')return 'paving'
 if(key==='bare')return 'paint'
 if(key==='solid'||key==='building'||key==='roof')return 'cap'
 return ''
}

export const weatherUniforms=`
 uniform vec4 weather;
 uniform sampler2D cityNoise;
`+projection+roofTest

// 경사면과 처마는 위를 향하는 면만 대상이다. 횡단보도·차선·운동장 표시는 눈에 묻지 않는다.
export function surfaceResponse(kind:ReturnType<typeof weatherKind>){
 if(!kind)return ''
 const hard=kind==='asphalt'||kind==='paving',lawn=kind==='lawn',soil=kind==='soil'
 const cover={lawn:'1.',soil:'.92',asphalt:'.3',paving:'.69',paint:'.14',cap:'.96'}[kind]
 return `
 if(skyFacing>.45){
  vec2 floorXZ=cityPos.xz;
  vec4 grain=texture2D(cityNoise,floorXZ/15.8);
  float flake=dot(grain,vec4(.38,.32,.18,.12));
  ${soil||hard?`
   float detail=texture2D(cityNoise,floorXZ.yx*.181).a;
   outgoingLight*=.94+.11*flake+.07*(detail-.44);
  `:''}
  ${kind==='asphalt'?`
   if(vMapUv.x>1.5){
    float across=abs(vMapUv.y);
    float track=abs(mod(across,3.2)-1.6);
    float worn=1.-smoothstep(.08,.43,abs(track-.78)+.08*(grain.g-.5));
    float clear=1.-smoothstep(.48,.88,abs(vMapUv.x-3.));
    outgoingLight*=1.+.075*worn*clear;
   }
  `:''}
  ${lawn?`
   vec2 fieldUV=floorXZ*mat2(.643,-.766,.766,.643);
   vec4 field=texture2D(cityNoise,fieldUV/246.);
   vec4 patches=texture2D(cityNoise,fieldUV/33.+.025*field.gb);
   float light=smoothstep(.19,.8,field.r*.74+field.g*.26);
   float moss=smoothstep(.33,.73,patches.r*.61+patches.g*.26+grain.b*.13);
   outgoingLight*=mix(vec3(.6,.74,.92),vec3(1.11,1.06,.87),light);
   outgoingLight*=mix(vec3(.83,.93,1.06),vec3(1.21,1.1,.78),moss);
   outgoingLight*=1.+.096*(patches.b-.5);
   vec2 bladeUV=fieldUV/18.4+patches.gb*.036;
   vec3 blades=texture2D(map,bladeUV).rgb;
   outgoingLight*=.85+.26*blades;
   outgoingLight*=.86+.19*grain.b+.09*grain.a;
   if(vMapUv.y<0.){
    float wear=grain.r*.39+grain.g*.31+grain.b*.23+grain.a*.07;
    float tip=1.-smoothstep(.42,.5,abs(vMapUv.y+1.5));
    float edge=smoothstep(.34,.66,wear)*smoothstep(.17,.94,vMapUv.x+.5*(wear-.5));
    outgoingLight*=mix(vec3(1.),vec3(2.24,1.19,1.57),edge*.88*tip);
   }
  `:''}
  if(weather.y>.0){
   float coat=smoothstep(.42,.98,skyFacing)*${cover};
   coat*=(.48+.52*smoothstep(.22,.54,flake))*exposedToSky(cityPos);
   vec3 top=mix(vec3(.82,.903,.96),vec3(.121,.196,.33),weather.z);
   float soft=.78+.19*grain.g+.08*grain.a;
   top*=soft*(1.-.23*dim);
   outgoingLight=mix(outgoingLight,top,coat);
  }else if(weather.x>.0){
   ${hard?`
   float film=flake+.08*(grain.g-.5);
   float pools=smoothstep(.52,.68,film);
   float rim=1.-smoothstep(.0,.021,abs(film-.591));
   vec2 grid=floorXZ*1.48;
   vec4 dice=texture2D(cityNoise,(floor(grid)+.5)/256.);
   vec2 drop=fract(grid)-.5-(dice.ba-.5)*vec2(.32,.37);
   float age=fract(cityPhase.x*(1.19+.36*dice.b)+dice.a*7.);
   float ring=length(drop)-age*.32;
   float ripple=weather.w*(1.-age)*(1.-smoothstep(.002,.042,abs(ring)))*smoothstep(.25,.72,dice.a);
   vec3 sky=mix(vec3(.39,.544,.676),vec3(.058,.113,.22),weather.z);
   vec2 bend=(grain.ba-.5)*mix(.46,.078,pools)+drop*ripple*1.4;
   vec3 reflection=reflectedCity(cityPos,bend,sky);
   vec3 wet=outgoingLight*(.57+.07*grain.r);
   float spec=(.074+pools*${kind==='asphalt'?'.27':'.38'})*(1.-dim*.22);
   vec3 rainLight=mix(wet,reflection,spec)+sky*(.06*rim+.46*ripple*(.24+pools));
   outgoingLight=mix(outgoingLight,rainLight,exposedToSky(cityPos));
   `:lawn||soil?`
   outgoingLight*=.68+.17*flake;
   `:`
   outgoingLight*=1.-(.16-.11*flake)*exposedToSky(cityPos);
   `}
  }
 }
 `
}
