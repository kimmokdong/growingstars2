import * as T from 'three'
import {Paint} from './paint.ts'
import {TAU,type Point} from './map.ts'
import {lakeLevel} from './waterBridges.ts'
import type {TownArt} from './art'

import {shallows,swimming} from './swimming.ts'

function plumage(young:boolean){
 const b=new Paint(),h=new Paint()
 const feather=young?0xffcf58:0x916242,wing=young?0xf0a930:0x644835
 b.ellipsoid(0,.061,0,.164,.139,.282,feather,11,7)
 b.ellipsoid(0,.054,.081,.154,.128,.209,young?0xffec93:0xe3bc86,10,6)
 b.rod([0,.102,-.136],[0,.184,-.366],.106,wing,8,.012)
 b.rod([0,.118,.145],[0,.252,.183],.103,young?0xffe375:0xc99a65,9,.08)
 for(const side of [-1,1]){
  b.ellipsoid(.118*side,.119,-.058,.059,.084,.192,wing,8,4,-.14*side)
  if(!young){
   b.ellipsoid(.161*side,.152,-.089,.016,.025,.092,0x436984,7,4,-.14*side)
   b.ellipsoid(.16*side,.168,-.081,.013,.012,.099,0xf4ead3,7,3,-.14*side)
  }
 }
 h.ellipsoid(0,.051,.026,.111,.119,.124,young?0xffdd66:0xcd9362,11,7)
 h.ellipsoid(0,.092,.008,.104,.084,.108,young?0xffc741:0x74503a,10,5)
 h.ellipsoid(0,.016,.166,.071,.027,.1,0xf29132,9,4)
 h.ellipsoid(0,.023,.218,.054,.018,.048,0xe47322,8,4)
 for(const side of [-1,1]){
  h.ellipsoid(.093*side,.059,.042,.019,.016,.08,young?0xd98534:0x54372b,7,4,.14*side)
  h.ellipsoid(.093*side,.07,.086,.023,.027,.023,0x1b2431,8,5)
  h.ellipsoid(.105*side,.081,.098,.008,.009,.009,0xfffbdf,5,3)
 }
 return [b.build(),h.build()]
}

export function lakeBirds(art:TownArt){
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const clock={value:0}
 const ripples=new T.ShaderMaterial({
  uniforms:{clock},transparent:true,depthWrite:false,
  vertexShader:`
   varying vec2 delta;
   void main(){
    delta=uv-.5;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`
   varying vec2 delta;
   uniform float clock;
   void main(){
    vec2 v=delta*vec2(1.48,1.);
    float d=length(v-vec2(0.,.085));
    float arc=length(v*vec2(.94,.84));
    float foam=sin(arc*75.-clock*6.+.43*sin(31.*v.x+clock*3.));
    float edge=smoothstep(.68,.98,foam)*smoothstep(.045,.155,arc)*(1.-smoothstep(.18,.395,arc));
    float shade=1.-smoothstep(.05,.19,d);
    gl_FragColor=vec4(mix(vec3(.84,1.,1.),vec3(.05,.16,.2),shade),max(.42*edge,.67*shade));
   }`
 })
 const feathers=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 function group(g:T.BufferGeometry,m:T.Material){
  const mesh=new T.InstancedMesh(g,m,20)
  mesh.visible=false;mesh.frustumCulled=false
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  mesh.name='호숫가 · '+(m===feathers?'청둥오리':'헤엄 자국')
  art.root.add(mesh)
  return mesh
 }
 const [body,head,small,chick]=[...plumage(false),...plumage(true)].map(g=>group(g,feathers))
 const wave=group(new T.PlaneGeometry(1.28,1.98).rotateX(-Math.PI/2),ripples)
 const meshes=[body,head,small,chick,wave]
 const m=new T.Object3D(),neck=new T.Object3D(),mix=new T.Matrix4()
 const tempo=shallows.map(()=>({extra:0,pace:0}))
 let last=0
 const close=(p:Point,x:number,z:number)=>Math.hypot(x-p.x,z-p.z)
 art.animators.push((time,p)=>{
  const dt=Math.min(.09,Math.max(0,time-last))
  last=time
  const t=reduced.matches?0:time
  clock.value=t
  for(const mesh of meshes)mesh.count=0
  const range=Math.min(57,12*art.range+6)
  if(art.range<4.4)for(let j=0;j<shallows.length;j++){
   const [x,z]=shallows[j],state=tempo[j]
   if(Math.abs(z-p.z)>range||Math.abs(x-p.x)>range||wave.count>15)continue
   const speed=.19+.036*(j%4)
   const phase=t*speed+2.32*j+state.extra
   const leader=swimming(j,phase,0)
   if(!reduced.matches){
    state.pace+=((close(p,leader.x,leader.z)<3.4?.53:0)-state.pace)*(1-Math.exp(-3*dt))
    state.extra=(state.extra+dt*state.pace)%TAU
   }
   const season=art.sun?.sky.season
   const family=season==='winter'?1:season==='autumn'?2:2+(j+2)%3
   for(let i=0;i<family;i++){
    const q=i?swimming(j,phase,i):leader
    const seed=2.4*j+1.75*i,k=i?season==='autumn'?.82:.56+i*.039:1.13
    const bob=t*3.23+seed
    const dip=Math.max(0,Math.cos(.77*t+seed)*8-7)
    m.position.set(q.x,lakeLevel+.008+.009*Math.sin(bob),q.z)
    m.rotation.set(.041*Math.sin(bob)+.19*dip,q.yaw,.052*Math.sin(bob*.6),'YXZ')
    m.scale.setScalar(k);m.updateMatrix()
    const b=i?small:body,h=i?chick:head
    b.setMatrixAt(b.count++,m.matrix)
    neck.position.set(0,.238-.093*dip,.186+.039*dip)
    neck.rotation.set(dip*.88+.058*Math.sin(bob),.38*Math.sin(.91*t+seed),.04)
    neck.updateMatrix()
    h.setMatrixAt(h.count++,mix.multiplyMatrices(m.matrix,neck.matrix))
    wave.setMatrixAt(wave.count++,mix.makeRotationY(q.yaw).scale(m.scale)
     .setPosition(q.x-.16*k*Math.sin(q.yaw),lakeLevel+.006,q.z-.16*k*Math.cos(q.yaw)))
   }
  }
  for(const mesh of meshes){
   mesh.visible=mesh.count>0
   if(mesh.visible)mesh.instanceMatrix.needsUpdate=true
  }
 })
}
