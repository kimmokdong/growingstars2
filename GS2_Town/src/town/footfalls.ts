import * as T from 'three'
import type {TownArt} from './art'
import {inside,type MapData} from './map.ts'
import {gradeX,gradeZ,riseAt} from './terrain.ts'
import {deckHeight,deckPitch} from './railDeck.ts'
import type {Sunlight} from './sunlight'

// 새 발자국은 지지발이 바뀌는 순간에만 생긴다. 제자리 동작·셔틀·장면 전환은 제외한다.
export function contact(state:{x:number;z:number;time:number;side:number},x:number,z:number,time:number,side:number){
 const dt=time-state.time,d=Math.hypot(x-state.x,z-state.z)
 state.x=x;state.z=z;state.time=time
 const landed=side!==state.side&&side!==0
 state.side=side
 return landed&&dt>0&&dt<.24&&d>.12*dt&&d<Math.min(1.4,dt*8+.08)
}

const capacity=40,limit=108
function attribute(geo:T.BufferGeometry,key:string,count:number){
 const a=new T.InstancedBufferAttribute(new Float32Array(count*4),4).setUsage(T.DynamicDrawUsage)
 geo.setAttribute(key,a)
 return a
}
function plane(width:number){
 return new T.PlaneGeometry(width,width).rotateX(-Math.PI/2)
}

// 한 사람을 다시 렌더링하지 않고 현재 관절을 바닥에 투영한 뒤 몸·다리·팔의 합집합을 한 번만 칠한다.
function shadows(sun:Sunlight){
 const g=plane(1)
 const pairs=['body','knees','shoes','wrists','elbows','shoulders']
 const attrs=pairs.map(k=>attribute(g,k,capacity)),scale=attribute(g,'density',capacity),cap=attribute(g,'cap',capacity)
 const varying=pairs.map(k=>'varying vec4 v'+k+';').join('\n')
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{cityNoise:sun.surfaces.uniforms.cityNoise,weather:sun.surfaces.state,...sun.surfaces.cover},
  vertexShader:`
   ${pairs.map(k=>'attribute vec4 '+k+';').join('\n')}
   ${varying}
   attribute vec4 density,cap;
   varying vec2 ground;
   varying vec3 site;
   varying vec4 canopy;
   varying vec2 shade;
   void main(){
    ${pairs.map(k=>'v'+k+'='+k+';').join('\n')}
    ground=position.xz*density.w+density.xy;
    site=(instanceMatrix*vec4(position,1.)).xyz;
    canopy=cap;
    shade=density.zw;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:sun.surfaces.roofTest+`
   ${varying}
   uniform sampler2D cityNoise;
   uniform vec4 weather;
   varying vec2 ground;
   varying vec3 site;
   varying vec4 canopy;
   vec2 local;
   varying vec2 shade;
   float limb(vec2 a,vec2 b,float radius){
    vec2 v=b-a,q=local-a;
    return length(q-v*clamp(dot(q,v)/max(.0001,dot(v,v)),0.,1.))-radius;
   }
   float side(vec2 top,vec2 elbow,vec2 wrist,vec2 knee,vec2 foot,float s){
    return min(min(limb(top,elbow,.072*s),limb(elbow,wrist,.062*s)),
      min(limb(vbody.xy,knee,.091*s),limb(knee,foot,.073*s)));
   }
   void main(){
    local=ground;
    float pool=0.;
    if(shade.x<0.){
     vec4 grain=texture2D(cityNoise,site.xz/15.8);
     pool=smoothstep(.504,.668,dot(grain,vec4(.38,.4,.18,.12))-.04);
     if(pool<.01||exposedToSky(site)<.56)discard;
     local+=(grain.ba-.5)*(.324-.16*pool);
    }
    float s=shade.y/(shade.x<0.?3.85:3.35);
    float edge=min(length(local-vbody.zw)-.228*s,limb(vbody.xy,mix(vbody.xy,vbody.zw,.72),.173*s));
    edge=min(edge,side(vshoulders.xy,velbows.xy,vwrists.xy,vknees.xy,vshoes.xy,s));
    edge=min(edge,side(vshoulders.zw,velbows.zw,vwrists.zw,vknees.zw,vshoes.zw,s));
    if(shade.x<0.){
     float cloth=length(local-canopy.xy)-canopy.z;
     float cover=1.-smoothstep(-.028,.065,cloth);
     vec3 reflected=mod(floor(vec3(canopy.w)/vec3(65536.,256.,1.)),256.)/255.;
     vec3 color=mix(vec3(.047,.117,.16),reflected*(.79-.34*weather.z),cover);
     float depth=1.-smoothstep(-.029,.06,min(edge,cloth));
     gl_FragColor=vec4(color,-shade.x*pool*depth);
     return;
    }
    float opacity=(1.-smoothstep(-.026,.052,edge))*shade.x;
    gl_FragColor=vec4(.075,.115,.19,opacity);
   }`
 })
 const mesh=new T.InstancedMesh(g,m,capacity)
 mesh.name='걸음에 따른 햇그늘'
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=mesh.visible=false
 return {mesh,attrs,scale,cap}
}
function footprints(sun:Sunlight){
 const g=plane(1),stamp=attribute(g,'stamp',limit)
 const m=new T.ShaderMaterial({
  transparent:true,depthWrite:false,
  uniforms:{clock:{value:0},weather:sun.surfaces.state,...sun.surfaces.cover},
  vertexShader:`
   attribute vec4 stamp;
   varying vec4 mark;
   varying vec3 site;
   varying vec2 local;
   void main(){
    mark=stamp;site=instanceMatrix[3].xyz;
    local=position.xz;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:sun.surfaces.roofTest+`
   varying vec4 mark;
   varying vec3 site;
   varying vec2 local;
   uniform float clock;
   uniform vec4 weather;
   void main(){
    float age=clamp((clock-mark.x)/mark.y,0.,1.);
    if(mark.z>0.&&exposedToSky(site)<.5)discard;
    vec3 color;
    float alpha;
    if(mark.z>1.5){
     float r=length(local);
     float arc=abs(r-.078-.391*age);
     float second=abs(r-.266*age);
     float breaker=.74+.26*sin(73.*local.x-27.*local.y+9.*age);
     alpha=(1.-smoothstep(.001,.031,min(arc,second*1.42)))*breaker*(1.-age)*.88;
     color=vec3(.77,.92,1.);
    }else{
     vec2 p=local;
     p.x*=mark.w;
     float toe=length((p-vec2(.012,.139))*vec2(1.33,1.))-.216;
     float heel=length((p-vec2(-.014,-.193))*vec2(1.26,1.))-.152;
     float sole=min(toe,heel);
     float depth=(1.-smoothstep(-.02,.037,sole));
     float rim=(1.-smoothstep(.017,.065,abs(sole)))*(1.-depth);
     float tread=.82+.18*smoothstep(-.4,.03,sin(68.*p.y+4.*abs(p.x)));
     alpha=(depth*tread*.54+rim*.58)*(1.-smoothstep(.19,1.,age));
     vec3 base=mark.z>.5?vec3(.29,.44,.56):vec3(.4,.239,.11);
     color=mix(vec3(.92,.96,1.),base,depth);
     if(mark.z<.5)alpha*=.70;
    }
    gl_FragColor=vec4(color*(1.-weather.z*.43),alpha);
   }`
 })
 const mesh=new T.InstancedMesh(g,m,limit)
 mesh.name='발자국과 물방울';mesh.renderOrder=-.4
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.frustumCulled=mesh.visible=false
 return {mesh,stamp}
}

function joints(root:T.Object3D){
 const bones:T.Bone[]=[]
 root.traverse(c=>{if(c instanceof T.Bone)bones.push(c)})
 const pair=(name:string)=>bones.filter(b=>b.name===name)
 const points=[...pair('골반'),...pair('머리'),...pair('종아리'),...pair('운동화'),...pair('손'),...pair('팔꿈치'),...pair('소매')]
 return {points,x:0,z:0,time:-1,side:0}
}
const slope=(x:number,z:number)=>gradeX(x,z)+Math.tan(deckPitch(x,z))
const level=(x:number,z:number)=>riseAt(x,z)+deckHeight(x,z)
function incline(m:T.Matrix4,x:number,z:number){
 const e=m.elements,a=slope(x,z),b=gradeZ(x,z)
 e[1]=a*e[0]+b*e[2];e[9]=a*e[8]+b*e[10]
 return m
}
type Peer={avatar:{root:T.Object3D}}
export function footfalls(art:TownArt,data:MapData,sun:Sunlight,neighbors?:T.Group){
 const people=new WeakMap<T.Object3D,ReturnType<typeof joints>>()
 const sand=data.features.filter(f=>f.layer==='pitch'&&f.kind!=='basketball')
 const shade=shadows(sun),tracks=footprints(sun)
 const stamps=Array.from({length:limit},()=>({start:-Infinity,duration:0,side:0,matrix:new T.Matrix4()}))
 const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
 const matrix=new T.Matrix4(),pair=new T.Vector4()
 art.root.add(shade.mesh,tracks.mesh)
 let time=0,kind=-1,next=0,enabled=false,vx=0,vz=0
 const clear=()=>{
  for(const s of stamps)s.start=-Infinity
  shade.mesh.visible=tracks.mesh.visible=false
 }
 art.animators.push((t,_,view)=>{
  time=t
  vx=view.x*view.slope;vz=view.z*view.slope
  const mode=sun.sky.snow?1:sun.sky.rain?2:0
  const show=art.range<2.35&&!art.inspection
  if(kind!==mode||enabled&&!show)clear()
  enabled=show
  kind=mode
 })
 function draw(root:T.Object3D,alpha=1){
  if(!root.visible||alpha<.035||shade.mesh.count>=capacity)return
  const {x,z}=root.position
  if(Math.abs(x-art.focus.x)+Math.abs(z-art.focus.z)>21)return
  let gait=people.get(root)
  if(!gait){gait=joints(root);people.set(root,gait)}
  const {points}=gait
  if(points.length!==12)return
  root.updateWorldMatrix(true,true)
  const size=root.scale.y,y=level(x,z)
  const left=points[4].matrixWorld.elements,right=points[5].matrixWorld.elements
  const side=Math.min(left[13],right[13])>y+.118*size||Math.abs(left[13]-right[13])<.024*size?0:left[13]<right[13]?-1:1
  if(contact(gait,x,z,time,side)&&alpha>.59&&(!reduced?.matches||kind!==2)){
   const foot=side<0?left:right
   const u=foot[12]+foot[8]*.041,v=foot[14]+foot[10]*.041
   const valid=kind>0?!sun.roofs.contains(u,v):sand.some(f=>u>=f.bounds[0]&&v>=f.bounds[1]&&u<=f.bounds[2]&&v<=f.bounds[3]&&inside(f.xy,u,v))
   if(valid&&!art.walk.solid.water.contains(u,v,.085)&&!art.walk.solid.road.contains(u,v)){
    const s=stamps[next]
    next=(next+1)%limit
    s.start=time;s.side=side;s.duration=kind===1?12:kind===2?.49:4.75
    const span=(kind===2?.65:.4)*size
    s.matrix.makeRotationY(Math.atan2(foot[8],foot[10])).scale(vector.set(span,1,span))
    incline(s.matrix,u,v).setPosition(u,level(u,v)+.004,v)
   }
  }
  const {dark,mist,amber}=sun.sky
  // 비가 고이는 상가와 차도에서는 같은 관절을 카메라 쪽으로 뒤집는다. 잔디·모래에는 잔상도 남기지 않는다.
  const mirror=kind===2&&!sun.roofs.contains(x,z)&&
   (art.shopPaving.contains(x+vx,z+vz)||art.walk.solid.road.contains(x+vx,z+vz))
  const power=mirror?-.46*alpha:alpha*(1-.76*mist)*(1-.87*dark)*.34
  if(Math.abs(power)<.055)return
  const k=(1+.5*amber)/14,dx=mirror?vx:4.75*k,dz=mirror?vz:-6.9*k
  const i=shade.mesh.count++
  const umbrella=mirror?root.getObjectByName('동네 우산'):undefined
  if(umbrella?.visible){
   vector.set(0,.972,0).applyMatrix4(umbrella.matrixWorld)
   shade.cap.setXYZW(i,vector.x-x+(vector.y-y)*dx,vector.z-z+(vector.y-y)*dz,.548*size,umbrella.userData.cloth)
  }else shade.cap.setXYZW(i,0,0,-1,0)
  for(let j=0;j<points.length;j+=2){
   const a=points[j].matrixWorld.elements,b=points[j+1].matrixWorld.elements
   pair.set(a[12]-x+(a[13]-y)*dx,a[14]-z+(a[13]-y)*dz,b[12]-x+(b[13]-y)*dx,b[14]-z+(b[13]-y)*dz)
   shade.attrs[j/2].setXYZW(i,pair.x,pair.y,pair.z,pair.w)
  }
  const w=(mirror?3.85:3.35)*size,s=.83*size*dx,q=.83*size*dz
  shade.scale.setXYZW(i,s,q,power,w)
  incline(matrix.makeScale(w,1,w),x,z)
  matrix.setPosition(x+s,y+.009+s*slope(x,z)+q*gradeZ(x,z),z+q)
  shade.mesh.setMatrixAt(i,matrix)
 }
 const vector=new T.Vector3()
 function frame(hero:T.Object3D,peers:Iterable<Peer>){
  if(!enabled)return
  shade.mesh.count=0
  draw(hero)
  for(const peer of peers)draw(peer.avatar.root)
  if(neighbors)for(const child of neighbors.children){
   if(child.visible)draw(child,child.userData.opacity??1)
  }
  const count=shade.mesh.count
  shade.mesh.visible=count>0
  if(count){
   shade.mesh.instanceMatrix.needsUpdate=shade.scale.needsUpdate=shade.cap.needsUpdate=true
   for(const a of shade.attrs)a.needsUpdate=true
  }
  let n=0
  for(const s of stamps){
   if(time<s.start||time>=s.start+s.duration||reduced?.matches&&kind===2)continue
   tracks.stamp.setXYZW(n,s.start,s.duration,kind,s.side)
   tracks.mesh.setMatrixAt(n++,s.matrix)
  }
  tracks.mesh.count=n;tracks.mesh.visible=n>0
  if(n){
   tracks.mesh.instanceMatrix.needsUpdate=tracks.stamp.needsUpdate=true
   tracks.mesh.material.uniforms.clock.value=time
  }
 }
 return {frame,clear}
}
