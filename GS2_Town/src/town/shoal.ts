import * as T from 'three'
import type {TownArt} from './art'
import {TAU,WATER_LEVEL,type MapData} from './map.ts'
import {lakeLevel} from './waterBridges.ts'
import {Paint,type V} from './paint.ts'
import {minnow,swimSites} from './swimming.ts'

function fish(){
 const b=new Paint()
 const ranks=[[.213,.007,.011],[.172,.043,.044],[.096,.065,.078],[0,.059,.073],[-.093,.039,.047],[-.161,.013,.027]]
 const ring=(i:number,j:number):V=>{
  const [z,x,y]=ranks[i],a=j*TAU/10
  return [x*Math.cos(a),y*Math.sin(a),z]
 }
 for(let i=1;i<ranks.length;i++)for(let j=0;j<10;j++){
  const color=[0x82b6ac,0x426c72,0x2d515b,0x335f63,0x65a59d,0xa9c3ae,0xd9ccb1,0xe9d7c7,0xe1d7be,0xbdd7c7][j]
  b.quad(ring(i-1,j),ring(i,j),ring(i,j+1),ring(i-1,j+1),color)
 }
 for(const side of [-1,1]){
  const tip:V=[side*.039,.084*side,-.279]
  const root:V=[0,0,-.143],middle:V=[0,0,-.236]
  b.tri(root,middle,tip,0x466976)
  b.tri(root,tip,middle,0x446971)
  b.tri([.044*side,.018,.094],[.112*side,-.01,-.021],[.032*side,-.022,.018],0x749d94)
  b.ellipsoid(.042*side,.025,.154,.014,.014,.016,0x10282d,6,4)
 }
 b.tri([0,.057,.042],[.019,.115,-.067],[0,.021,-.105],0x365957)
 return b.build()
}

export function shoals(art:TownArt,data:MapData){
 const sites=swimSites(data)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const motion=sites.map(()=>({alert:0,extra:0}))
 const geo=fish(),pulse=new T.InstancedBufferAttribute(new Float32Array(32*4),4)
 pulse.setUsage(T.DynamicDrawUsage);geo.setAttribute('pulse',pulse)
 const mat=new T.ShaderMaterial({
  transparent:true,depthWrite:false,vertexColors:true,
  uniforms:{time:{value:0},light:{value:1}},
  vertexShader:`
   attribute vec4 pulse;
   varying vec4 tint;
   uniform float time,light;
   void main(){
    float t=time*pulse.z+pulse.x;
    vec3 body=position;
    float rear=1.-smoothstep(-.28,.11,body.z);
    body.x+=.067*rear*rear*sin(t+9.1*body.z);
    body.y+=.007*rear*cos(t*.83);
    vec4 pt=instanceMatrix*vec4(body,1.);
    float depth=.141+.062*sin(t*.13)+pulse.y-pt.y;
    // 굴절 때문에 물속에서는 실제보다 얕아 보인다. 수면 바로 앞에 깊이 값을 두어 둑과 다리가 가린다.
    vec2 dir=vec2(viewMatrix[0].z,viewMatrix[2].z)/max(.47,viewMatrix[1].z);
    pt.xz+=dir*depth*.68;
    pt.xz+=vec2(.009,.004)*sin(time*2.72+pt.z*12.+pt.x*7.);
    pt.y=pulse.y+.003;
    float gleam=pow(.5+.5*cos(time*2.05+pt.x*11.+pt.z*5.4),7.);
    vec3 scale=mix(color.rgb,vec3(.033,.237,.273),.21+depth*.69);
    tint=vec4((scale+.098*gleam)*light,pulse.w*(.88-1.19*depth));
    gl_Position=projectionMatrix*modelViewMatrix*pt;
   }`,
  fragmentShader:`
   varying vec4 tint;
   void main(){
    gl_FragColor=tint;
    #include <colorspace_fragment>
   }`
 })
 const mesh=new T.InstancedMesh(geo,mat,pulse.count)
 mesh.name='얕은 물의 물고기 떼'
 mesh.frustumCulled=mesh.visible=false
 mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
 mesh.renderOrder=-.8
 art.root.add(mesh)
 const m=new T.Matrix4(),scale=new T.Vector3()
 let last=0
 art.animators.push((time,p)=>{
  const sky=art.sun!.sky,dt=Math.max(0,Math.min(time-last,.09))
  last=time
  mesh.count=0;mesh.visible=false
  if(art.range>2.5||sky.season==='winter')return
  const stay=reduced.matches,t=stay?0:time
  mat.uniforms.time.value=t
  mat.uniforms.light.value=1-.73*sky.dark-.17*sky.mist
  const range=13*art.range+4
  for(let j=0;j<sites.length;j++){
   const site=sites[j],state=motion[j]
   if(Math.abs(site.x-p.x)>range||Math.abs(site.z-p.z)>range)continue
   const phase=t*(.27+.042*(j%4))+j*3.19+state.extra
   const q=minnow(site,phase,0)
   const y=site.lake?lakeLevel:WATER_LEVEL
   if(!stay){
    const rush=Math.hypot(q.x-p.x,q.z-p.z)<2.87
    state.alert+=((rush?.57:0)-state.alert)*(1-Math.exp(-dt*(rush?4:1.3)))
    state.extra=(state.extra+state.alert*dt)%TAU
   }
   for(let i=0;i<4+j%3&&mesh.count<pulse.count;i++){
    const {x,z,yaw}=i?minnow(site,phase,i):q
    const k=site.scale*(i?.62+.226*Math.sin(j*5.12+i*1.87)**2:1)
    const beat=8.34+(j*3+i)%4
    const seed=j*7.24+i*1.65+state.extra*17
    const alpha=sky.rain?.57:sky.dark>.65?.43:.82
    m.makeRotationY(yaw).scale(scale.setScalar(k)).setPosition(x,y,z)
    pulse.setXYZW(mesh.count,seed,y,beat,alpha)
    mesh.setMatrixAt(mesh.count++,m)
   }
  }
  if(mesh.count){
   mesh.visible=true
   mesh.instanceMatrix.needsUpdate=pulse.needsUpdate=true
  }
 })
}
