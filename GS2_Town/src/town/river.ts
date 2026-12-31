import * as THREE from 'three'
import type {TownArt} from './art'
import {banks,brookDeck,detailPilot,fullTown,WATER_LEVEL,random,segments,type Feature,type Pair} from './map'
import {Paint, corners, point, sun, type V} from './paint'
import {lakeLevel} from './waterBridges'
import {shoreDetails} from './shoreDetails'
import {turfColor} from './textures'

// 외곽과 섬에서 5m 안쪽만 거리를 기록한다. 호수 중앙은 같은 값으로 채운다.
function shoreline(lakes:Feature[]){
 const rings=lakes.flatMap(f=>[f.xy,...f.holes??[]])
 if(!rings.length)return
 let west=Infinity,east=-Infinity,north=Infinity,south=-Infinity
 for(const ring of rings)for(const [x,z] of ring){
  west=Math.min(west,x);east=Math.max(east,x)
  north=Math.min(north,z);south=Math.max(south,z)
 }
 const step=Math.max(.5,(east-west)/4092,(south-north)/4092)
 west-=step;north-=step
 const w=Math.ceil((east-west)/step)+2,h=Math.ceil((south-north)/step)+2
 const data=new Uint8Array(w*h).fill(255)
 // 육지 쪽 한 칸까지 음수 거리를 남겨도 물가에서 정확히 0으로 보간된다.
 for(const lake of lakes)for(const ring of [lake.xy,...lake.holes??[]]){
  let area=0
  segments(ring,true,(a,b)=>area+=a[0]*b[1]-b[0]*a[1])
  const sign=(ring===lake.xy?1:-1)*Math.sign(area)
  segments(ring,true,([ax,az],[bx,bz])=>{
   const dx=bx-ax,dz=bz-az,len=Math.hypot(dx,dz)
   if(!len)return
   const ux=dx/len,uz=dz/len
   const top=Math.max(0,Math.ceil((Math.min(az,bz)-north-5)/step))
   const bottom=Math.min(h-1,Math.floor((Math.max(az,bz)-north+5)/step))
   const left=Math.min(ax,bx)-west-5,right=Math.max(ax,bx)-west+5
   // 긴 사선도 해안 양옆 5m 안에서만 살핀다.
   for(let j=top;j<=bottom;j++){
    const z=north+j*step-az
    const mid=uz?ax-west+z*ux/uz:0,span=uz?5/Math.abs(uz):Infinity
    const start=Math.max(0,Math.ceil(Math.max(left,mid-span)/step))
    const end=Math.min(w-1,Math.floor(Math.min(right,mid+span)/step))
    for(let i=start;i<=end;i++){
     const x=west+i*step-ax,s=x*ux+z*uz,d=sign*(z*ux-x*uz)
     const along=Math.max(-s,s-len,0)
     const dist=along?(d<0?-1:1)*Math.sqrt(along*along+d*d):d
     if(dist< -1)continue
     const k=i+j*w
     if(Math.abs(dist)*42<Math.abs(data[k]-45))data[k]=Math.round(45+dist*42)
    }
   }
  })
 }
 const tex=new THREE.DataTexture(data,w,h,THREE.RedFormat)
 tex.magFilter=tex.minFilter=THREE.LinearFilter
 tex.needsUpdate=true
 return {tex,box:new THREE.Vector4(west-step/2,north-step/2,1/(step*w),1/(step*h))}
}

/** 두 수계는 지면을 실제로 잘라 내고 그 아래에 수면과 수변 사면을 둔다. */
export function makeWater(art:TownArt,features:Feature[]) {
  const holes:Pair[][]=[]
  const streams=features.filter(f=>f.layer==='water')
  const lakes=features.filter(f=>f.layer==='lake')
  const shore=art.sun&&shoreline(lakes)
  if(shore){
    art.disposeCallbacks.push(()=>shore.tex.dispose())
    shoreDetails(art,lakes,streams)
  }
  const clock={value:0}
  const rain={value:0}
  const surfaces=art.sun?.surfaces
  const water=new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{clock,rain,...surfaces?.uniforms,coast:{value:shore?.tex??null},bounds:{value:shore?.box??null},
      deep:{value:new THREE.Color(0x409fb5)},edge:{value:new THREE.Color(0x79cbb8)},sun:{value:new THREE.Color(0xe2fff7)}},
    vertexShader:[
      'varying vec2 flow;',
      'varying float bank;',
      'void main(){',
      'flow=position.xz;',
      'bank=uv.x;',
      'gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);',
      '}'
    ].join('\n'),
    fragmentShader:[
      surfaces?.reflection??'',
      'varying vec2 flow;',
      'varying float bank;',
      'uniform float clock,rain;',
      'uniform vec4 weather;',
      'uniform vec3 deep,edge,sun;',
      'uniform sampler2D coast;',
      'uniform vec4 bounds;',
      'float hash(vec2 p){',
      'vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));',
      'q+=dot(q,q.yzx+33.33);',
      'return fract((q.x+q.y)*q.z);',
      '}',
      'float noise(vec2 p){',
      'vec2 j=floor(p),f=fract(p);',
      'f=f*f*(3.-2.*f);',
      'return mix(mix(hash(j),hash(j+vec2(1,0)),f.x),mix(hash(j+vec2(0,1)),hash(j+vec2(1)),f.x),f.y);',
      '}',
      'void main(){',
      'vec2 p=flow;',
      'float side=abs(bank*2.-1.);',
      ...(shore?[
       'if(bank<0.)side=clamp((1.-texture2D(coast,(p-bounds.xy)*bounds.zw).r)*255./210.,0.,1.);'
      ]:[]),
      'float fade=1.-smoothstep(.04,.22,max(fwidth(p.x),fwidth(p.y)));',
      'float cloud=noise(p*.031+vec2(.012,.006)*clock);',
      'float tide=noise(p*.43+vec2(.034,-.027)*clock);',
      'vec2 uv=vec2(p.x+.24*p.y,p.y-.24*p.x);',
      'float rip=noise(uv*vec2(.63,1.74)+vec2(.12,-.15)*clock+tide*.62);',
      'float swell=noise(uv*vec2(.29,.71)+vec2(-.043,.065)*clock);',
      'float bankLight=smoothstep(.18,.92,side+.12*(tide-.5));',
      'vec3 color=mix(deep,edge,bankLight);',
      'color*=.79+.4*cloud+.24*(swell-.5)+.17*(rip-.5)*fade;',
      ...(surfaces?[
       `vec3 surfacePoint=vec3(p.x,bank<0.?${lakeLevel}:${WATER_LEVEL},p.y);`,
       'vec2 bend=vec2(rip-.5,swell-.5)*(.16+.74*fade);',
       'vec3 reflection=reflectedCity(surfacePoint,bend,mix(deep,sun,.12+.16*cloud));',
       'color=mix(color,reflection,(.19+.14*side)*(1.-.44*rain));'
      ]:[]),
      // 반짝임은 물결의 밝은 쪽에만 짧은 호로 모인다.
      'vec2 grid=uv*vec2(1.18,1.65)+vec2(.038,.027)*clock+vec2(.16*tide,.19*swell);',
      'vec2 cell=floor(grid);',
      'float seed=hash(cell);',
      'vec2 q=fract(grid)-.5-(vec2(seed,hash(cell+17.))-.5)*.32;',
      'float arch=abs(q.y+1.3*q.x*q.x+.29*q.x*(tide-.5));',
      'float glint=(1.-smoothstep(.01,.054,arch))*(1.-smoothstep(.07,.14+.13*seed,abs(q.x)));',
      'float cluster=smoothstep(.54,.76,swell*.64+tide*.36)*smoothstep(.39,.7,seed);',
      'color=mix(color,sun,glint*cluster*fade*(.27+.24*rip)*(1.-.78*rain));',
      'if(rain>.5 && fade>.02){',
      ' vec2 grid=p*1.66;',
      ' vec2 seed=vec2(hash(floor(grid)),hash(floor(grid)+17.));',
      ' float phase=fract(clock*(1.23+seed.y*.64)+seed.x*7.);',
      ' float span=length(fract(grid)-.5-(seed-.5)*.42);',
      ' float circle=abs(span-phase*.32);',
      ' float second=abs(span-phase*.32+.09);',
      ' color=mix(color,sun,.45*fade*(1.-smoothstep(.004,.042,min(circle,second*1.86)))*(1.-phase));',
      '}',
      ...(shore?[
       'if(bank<0. && side>.55){',
       ' float dist=(1.-side)*5.;',
       ' float grain=noise(p*13.);',
       ' float shelf=noise(p*.081+vec2(4.,0.))+.22*(noise(p*.39)-.5);',
       ' float width=1.3*smoothstep(.411,.81,shelf)*(.91+.09*noise(p*2.8));',
       ' float rim=width-dist+.045*(grain-.5);',
       ' float sand=smoothstep(-.033,.046,rim)*smoothstep(.04,.21,width);',
       ' vec3 wet=mix(vec3(.48,.33,.2),vec3(.81,.64,.4),smoothstep(.012,.135,rim));',
       ' wet*=.88+.16*grain+.09*noise(p*3.);',
       ' vec2 bed=uv*vec2(4.6,5.8)+.47*noise(p*1.9);',
       ' vec2 id=floor(bed);',
       ' float rock=hash(id+9.);',
       ' vec2 pebble=fract(bed)-.5-.53*(vec2(hash(id),hash(id+4.))-.5);',
       ' float radius=.065+.158*rock*rock;',
       ' float stone=1.-smoothstep(radius-.024,radius+.036,length(pebble*vec2(.87,1.23)));',
       ' float gravel=smoothstep(.49,.72,noise(p*1.54)+.24*(hash(id+6.)-.5));',
       ' wet=mix(wet,vec3(.61,.53,.42)*(.5+.53*hash(id+11.)-pebble.y),stone*gravel*fade);',
       ' wet*=mix(vec3(1.),vec3(.24,.32,.5),weather.z);',
       ' wet*=1.-.21*rain;',
       ' wet=mix(wet,vec3(.82,.9,.94),weather.y*.78);',
       ' color=mix(color,wet,sand);',
       ' float root=.025+.093*noise(p*3.)+.068*grain*grain;',
       ' float fringe=1.-smoothstep(root-.018,root+.024,dist);',
       ' vec3 grass=vec3(.149,.34,.079)*(.8+.45*grain)*mix(vec3(1.),vec3(.24,.32,.5),weather.z);',
       ' color=mix(color,grass,fringe*(1.-weather.y));',
       ' float wave=abs(dist-max(width,.09)-.09-.056*sin(clock*.72+tide*8.));',
       ' float foam=(1.-smoothstep(.008,.048,wave))*smoothstep(.43,.69,noise(p*1.54)+.13*(grain-.5));',
       ' color=mix(color,sun,foam*.75*fade);',
       '}'
      ]:[]),
      'gl_FragColor=vec4(color,1.);',
      '#include <tonemapping_fragment>',
      '#include <colorspace_fragment>',
      '}'
    ].join('\n')
  })
  for(const f of streams) {
    const bank=banks(f)
    const ring=[...bank.map(p=>p[0]),...bank.map(p=>p[1]).reverse()]
    holes.push(ring)
    const surface=new Paint(0,true),cliff=art.brush(f.xy[0][0],f.xy[0][1],'bare',50)
    const h=WATER_LEVEL
    for(let i=0;i<bank.length-1;i++){
      const a=bank[i],b=bank[i+1]
      surface.quad(point(a[0],h),point(a[1],h),point(b[1],h),point(b[0],h),0xffffff,[[0,0],[1,0],[1,1],[0,1]])
      for(const j of [0,1]){
        cliff.quad(point(a[j],h-.15),point(b[j],h-.15),point(b[j+2],-.016),point(a[j+2],-.016),0x7e8469,undefined,
          [0x475f51,0x475f51,0xa7ad7e,0xb3b27f])
        cliff.quad(point(a[j],h-.1),point(a[j],-.042),point(b[j],-.042),point(b[j],h-.1),0x879078)
      }
    }
    cliff.sides(ring,h-.14,-.048,0x767e60,0x494a38)
    const m=new THREE.Mesh(surface.build(),water)
    m.name=f.name||'남서쪽 작은 물길'
    art.add(m)
  }
  // 호수의 섬을 제외해 산책로가 물에 덮이지 않게 한다. 보행교는 수면보다 높다.
  for(const lake of lakes){
    const surface=new Paint(0,true)
    surface.poly(lake.xy,lakeLevel,0xffffff,lake.holes)
    const geometry=surface.build()
    const uv=geometry.getAttribute('uv')
    for(let j=0;j<uv.count;j++)uv.setX(j,shore?-1:.5)
    const mesh=new THREE.Mesh(geometry,water)
    mesh.name=lake.name||'운정호수공원 수면'
    art.add(mesh)
  }
  const reduced=detailPilot||art.sun?matchMedia('(prefers-reduced-motion: reduce)'):null
  let last:import('./daylight').Sky|undefined
  const tint=new THREE.Color()
  art.animators.push(t=>{
    clock.value=reduced?.matches?0:t%9000
    const sky=art.sun?.sky
    if(!sky)return
    rain.value=sky.rain&&!reduced?.matches?1:0
    if(last===sky)return
    last=sky
    const u=water.uniforms
    u.deep.value.setHex(0x409fb5).lerp(tint.setHex(0x648ba1),sky.mist).lerp(tint.setHex(0x19385c),sky.dark)
    u.edge.value.setHex(0x79cbb8).lerp(tint.setHex(0xd2bd87),sky.amber*.42).lerp(tint.setHex(0x315d76),sky.dark)
    u.sun.value.setHex(0xe2fff7).lerp(tint.setHex(0xffc376),sky.amber).lerp(tint.setHex(0x84bfe8),sky.dark)
  })
  // 원본 하천 중심선이 지도 바깥으로 이어지므로 대지 끝도 더 멀리 둔다.
  art.brush(0,0,'grass',900).poly(corners(0,0,4610,4610),-.047,turfColor,holes)
}

const z=-133
const wood=[0xc7925c,0xc58c52,0xd39e67,0xb78659]
const frame=0x675042

export function riverDeck(art:TownArt) {
  if(fullTown){
    const {x,z}=brookDeck
    const p=art.brush(x,z,'bare'),planks=art.brush(x,z,'timber')
    p.box(x-.62,-.095,z,3.28,.15,4.38,frame)
    for(let i=0;i<13;i++){
      const u=x-2.12+i*.25
      p.box(u,-.026,z,.24,.056,4.32,wood[i%4])
      planks.floor(u,.003,z,.235,4.3,sun(wood[i%4],.08))
    }
    for(const v of [z-2.04,z+2.04]){
      for(const u of [x-2.09,x-.62,x+.85]){
        p.box(u,.33,v,.16,.77,.16,frame)
        p.box(u,.732,v,.21,.09,.21,0xf7bd5a)
      }
      p.box(x-.62,.6,v,3.04,.09,.12,0xc78144)
      p.box(x-.62,.27,v,3.04,.055,.06,0x936345)
      art.walk.solid.segment([x-2.09,v],[x+.85,v],.083)
    }
  }
  const solid=art.walk.solid
  const d=art.brush(581,z)
  const plank=art.brush(581,z,'timber')
  d.box(581.12,-.167,z,9,.272,6.48,0x81604c)
  const rng=random(715)
  for(let j=0;j<36;j++){
    const x=576.745+j*.25
    d.box(x,-.039,z,.241,.059,6.34,wood[j%4],0,frame)
    const u=(j*3+Math.floor(j/8))%8/8,v=j%3===0?1:0
    plank.floor(x,-.0067,z,.241,6.341,sun(wood[j%4],.065),0,
      [[u+.001,v],[u+.124,v],[u+.124,1-v],[u+.001,1-v]])
  }
  for(const s of [-1,1]) {
    const v=z+s*3.06
    d.box(581.12,-.008,v,9.23,.08,.215,0xe6bc86)
    for(const y of [.29,.53,.78])d.box(581.12,y,v,8.79,y===.78?.134:.068,y===.78?.185:.05,y===.78?0xaf7445:0x55656a,0,y===.78?0x784832:0x3c4454)
    d.box(581.12,.842,v-s*.083,8.77,.016,.019,0xe2ad76)
    plank.floor(581.12,.849,v,8.79,.177,0xd8a273,0,[[.014,.028],[.014,.972],[.113,.972],[.113,.028]])
    solid.segment([576.68,v],[585.55,v],.11)
    for(let j=0;j<=6;j++){
      const x=576.78+j*1.442
      d.box(x,.25,v,.175,1.226,.183,0x865942,0,0x4e4032)
      d.box(x,.819,v,.24,.116,.238,0xcf975b,0,0x885341)
      d.box(x,.899,v,.187,.052,.189,0xf3cd75,0,0xc68537)
      d.box(x,.128,v,.226,.231,.233,0x426e72,0,0x234655)
      d.box(x,.253,v,.214,.033,.226,0xb2854d)
      d.box(x,.694,v,.197,.038,.211,0x6a4a36)
      for(const y of [.141,.787]){
        const pv=v-s*(y>.5?.121:.118)
        d.rod([x,y,pv],[x,y,pv-s*.013],.034,0x544a3c,6)
        d.rod([x,y,pv-s*.013],[x,y,pv-s*.026],.024,0xe3ba71,6)
      }
      art.shadow(x,v-s*.08,.211,.251)
      if(j<6)for(let k=1;k<=3;k++)d.box(x+k*.36,.423,v,.047,.73,.053,0x5f706b)
    }
    const x=585.421
    d.post(x,v,-.248,1.356,.158,0x6e594a,10)
    d.post(x,v,1.096,.088,.172,0x3f5955,10)
    d.post(x,v,1.18,.235,.115,0xffe9ac,8)
    d.post(x,v,1.415,.16,.209,0x39736c,8,.037)
    d.box(x,.33,v,.275,.16,.29,0xe6cc89)
    solid.dot(x,v,.16)
  }
  d.box(585.53,.009,z,.139,.065,6.35,0xf5c78b)
  for(let i=0;i<6;i++)d.floor(585.53,.043,z+(i-2.5)*1.04,.029,.6,0x926b4c)
  // 4~6m 전방은 찌와 물고기를 위한 빈 수면으로 남긴다.
  for(const s of [-1,1])for(let j=0;j<12;j++){
    const x=585.61+rng()*.63,v=z+s*(3.67+rng()*3.31)
    const p=art.brush(x,v)
    p.ellipsoid(x,-.123,v,.16+rng()*.5,.18+rng()*.21,.23+rng()*.27,j%2?0x85917b:0xa2a793,7,4,j)
    for(let n=0;n<3;n++){
      const u=x-.31+rng()*.33
      const h=.36+rng()*.44
      p.beam([u,-.15,v],[u+.056,h,v],.021,.022,0x7c9b52)
      p.post(u+.054,v,h-.08,.21,.028,j%2?0x9d6e38:0xa56833,6,.025)
    }
  }
}

export function soriBridge(art:TownArt){
  const p=art.brush(598,-574)
  const v=-573.5,mid=598.84,half=17.81
  const teal=0x358187,blue=0x33646f,gold=0xedbc64,ivory=0xfff1cb
  p.box(mid,-.17,v,half*2+.3,.265,3.41,blue)
  for(let j=0;j<122;j++) {
    const x=mid-half+(j+.5)*2*half/122
    p.box(x,-.035,v,half*2/122-.009,.053,3.33,wood[j%4])
  }
  for(const s of [-1,1]){
    const z=v+s*1.609
    p.box(mid,.012,z,half*2+.31,.12,.204,teal)
    p.box(mid,.954,z,half*2,.134,.179,ivory)
    p.box(mid,.432,z,half*2,.052,.062,blue)
    art.walk.solid.segment([mid-half,z],[mid+half,z],.083)
    for(let j=0;j<=22;j++){
      const x=mid-half+half*j/11
      p.box(x,.49,z,.103,1.063,.122,teal)
      p.post(x,z,1.025,.098,.113,gold,8)
      if(j<22)for(let k=1;k<4;k++)p.box(x+k*half/44,.47,z,.037,.93,.05,blue)
    }
    const arch=(i:number):V=>[mid-half+2*half*i/42,.008+3.89*Math.sin(Math.PI*i/42),z+s*.219]
    for(let i=0;i<42;i++){
      const a=arch(i),b=arch(i+1)
      p.beam(a,b,.227,.243,teal)
      p.beam([a[0],a[1]+.145,a[2]],[b[0],b[1]+.145,b[2]],.251,.06,ivory)
      if(i%2===1)p.beam([a[0],0,a[2]],a,.037,.04,blue)
    }
    for(const d of [-1,1]){
      const x=mid+d*half
      p.box(x,.55,z,.481,1.41,.421,0xd7b798)
      p.box(x,1.181,z,.52,.135,.52,teal)
      p.ellipsoid(x,1.395,z,.135,.171,.135,gold,8,5)
    }
  }
}
