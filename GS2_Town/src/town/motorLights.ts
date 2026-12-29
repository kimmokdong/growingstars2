import * as T from 'three'
import type {Car} from '../field/shared/traffic'
import type {Sky} from './daylight'
import type {vehicleSize} from './pilotParking'

// 한 차의 밑그늘, 전·후등, 빛이 닿은 노면, 뒷바퀴 물보라를 묶는다.
// 깊이 검사를 유지하므로 반대편 램프가 차체를 뚫거나 학생 위로 비치지 않는다.
function geometry(){
 const pos:number[]=[],uv:number[]=[],index:number[]=[]
 function sheet(which:number,side=0,front=0){
  const k=pos.length/3
  for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
   pos.push(which,side,front);uv.push(u,v)
  }
  index.push(k,k+1,k+2,k,k+2,k+3)
 }
 sheet(0)
 for(const side of [-1,1]){
  sheet(1,side,1);sheet(1,side,-1)
  sheet(2,side,1);sheet(2,side,-1)
  sheet(3,side,-1)
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(index)
 return geo
}

export function motorLights(capacity:number,sizes:ReturnType<typeof vehicleSize>[]){
 const geo=geometry()
 const shape=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 const drive=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute('bodySize',shape);geo.setAttribute('drive',drive)
 const state=new T.Vector4(),reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 const mat=new T.ShaderMaterial({
  side:T.DoubleSide,forceSinglePass:true,transparent:true,depthWrite:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,
  uniforms:{state:{value:state}},
  vertexShader:`
   attribute vec4 bodySize,drive;
   uniform vec4 state;
   varying vec4 field;
   varying vec4 beam;
   varying vec2 size;
   void main(){
    float mode=position.x,s=position.y,d=position.z;
    float w=bodySize.x,l=bodySize.y;
    float stop=drive.x,wet=state.y;
    float power=d>0.?state.x:max(stop,state.x*.48);
    vec3 anchor=vec3(0.,.014,0.);
    vec2 sheet=vec2(0.);
    field=vec4(uv,mode,d);
    beam=vec4(power,wet,stop,drive.y);
    size=bodySize.xy;
    if(mode<.5){
     anchor.xz=uv*(size+vec2(1.12,1.39));
     field.xy=anchor.xz;
     vec2 away=vec2(.339,-.493)*bodySize.w;
     beam.xy=vec2(dot(instanceMatrix[0].xz,away),dot(instanceMatrix[2].xz,away));
    }else if(mode<1.5){
     anchor=vec3(s*(w-.31),bodySize.z-.225,d*(l+.081));
     sheet=uv*vec2(.65,.56)*min(1.,power*4.);
    }else if(mode<2.5){
     float farSide=.5+.5*uv.y;
     float distance=d>0.?5.27:1.96;
     anchor.z=d*(l+farSide*distance);
     field.x=uv.x*(.54+farSide*(d>0.?1.36:.41));
     anchor.x=s*(w-.31)+field.x*min(1.,power*4.);
    }else{
     float spray=wet*drive.y;
     anchor.z=-l+.62-1.69*(.5+.5*uv.y);
     anchor.x=s*(w-.12)+uv.x*spray*.32;
     anchor.y+=.07*(1.+uv.y);
    }
    vec4 mv=modelViewMatrix*instanceMatrix*vec4(anchor,1.);
    gl_Position=projectionMatrix*(mv+vec4(sheet,0.,0.));
   }`,
  fragmentShader:`
   uniform vec4 state;
   varying vec4 field;
   varying vec4 beam;
   varying vec2 size;
   float roundBox(vec2 p,vec2 halfSize){
    vec2 d=abs(p)-halfSize+.26;
    return length(max(d,0.))+min(max(d.x,d.y),0.)-.26;
   }
   void main(){
    vec2 uv=field.xy;
    float mode=field.z;
    if(mode<.5){
     float contact=1.-smoothstep(-.19,.28,roundBox(uv,size));
     float projected=1.-smoothstep(-.09,.13,roundBox(uv-beam.xy*.71,size-vec2(.094,.18)));
     float a=max(contact*.58,projected*.34*state.z);
     gl_FragColor=vec4(vec3(.038,.068,.1)*a,a);
     return;
    }
    float strength=beam.x,wet=beam.y,r=dot(uv,uv),t=.5+.5*uv.y;
    bool front=field.w>0.;
    vec3 lamp=front?vec3(1.,.891,.64):vec3(1.,.082,.032);
    if(mode<1.5){
     float glow=.38*exp(-4.5*r)+.93*exp(-54.*(uv.x*uv.x*.42+uv.y*uv.y*2.1));
     lamp*=glow*strength;
    }else if(mode<2.5){
     uv.x/=.54+t*(front?1.36:.41);
     float cone=exp(-3.95*uv.x*uv.x)*(1.-smoothstep(.05,1.,t));
     float spot=1.-smoothstep(.0,.89,length(uv*vec2(1.,.8)));
     lamp*=strength*(front?.414:.267)*(.87+.43*wet)*(.66*cone+.21*spot)*smoothstep(.0,.11,t);
    }else{
     float mist=exp(-3.3*uv.x*uv.x)*(1.-t)*smoothstep(0.,.18,t);
     float spray=sin(uv.y*15.+state.w*18.+uv.x*8.)+sin(uv.y*12.+uv.x*21.-state.w*17.);
     lamp=vec3(.64,.85,.98)*wet*beam.w*mist*(.23+.08*spray);
    }
    gl_FragColor=vec4(lamp,0.);
   }`
 })
 const mesh=new T.InstancedMesh(geo,mat,capacity)
 mesh.name='차량 · 전조등과 제동등'
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=false
 mesh.renderOrder=-.25
 function put(c:Car,m:T.Matrix4){
  const i=mesh.count++,s=sizes[c.model]
  shape.setXYZW(i,s.w,s.l,s.shoulder,s.top)
  drive.setXYZW(i,c.braking?1:0,reduced?.matches?0:Math.min(1,c.speed/5),0,0)
  mesh.setMatrixAt(i,m)
 }
 function light(sky:Sky,time:number){
  state.set(Math.max(sky.lamps,sky.rain?.63:sky.snow?.5:0),sky.rain?1:0,sky.shade,time%1000)
  if(mesh.count)for(const a of [shape,drive]){
   a.clearUpdateRanges();a.addUpdateRange(0,mesh.count*4);a.needsUpdate=true
  }
 }
 return {mesh,put,light}
}
