import * as T from 'three'
import {Paint} from './paint'
import {random,TAU} from './map'
import {riseAt} from './terrain'
import {deckHeight} from './railDeck'
import type {TownArt} from './art'
import type {Sunlight} from './sunlight'

// 광원 수를 늘리지 않고 실제 등기구의 높이에 맞춰 유리구와 인도 위의 밝은 부분을 그린다.
export function lanterns(art:TownArt,sun:Sunlight){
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
     float glow=${glass?'0.61*exp(-33.*fall)+.88*exp(-205.*fall)':'0.36*exp(-14.*fall)'};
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
 let px=Infinity,pz=Infinity,lastRange=0
 art.animators.push((_,p)=>{
  const range=art.range,power=sun.sky.lamps
  if(power<.01){top.visible=ground.visible=false;lastRange=0;return}
  top.material.uniforms.power.value=ground.material.uniforms.power.value=power
  if(Math.abs(p.x-px)+Math.abs(p.z-pz)<3&&range===lastRange)return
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
     top.setMatrixAt(n,m.makeScale(1.96,1,1).setPosition(x,y+height,z))
     const w=2.8+height*.95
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
