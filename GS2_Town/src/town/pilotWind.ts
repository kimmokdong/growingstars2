import {Vector4,type Material} from 'three'
import type {TownArt} from './art'

type Motion='tree'|'herb'|'shrub'|'bed'|'garden'|'pine'
const installed=new WeakSet<Material>()
const fields=new WeakMap<TownArt,ReturnType<typeof air>>()

// 한 마을에 한 번만 갱신한다. 시점 이동·셔틀 하차를 발걸음으로 해석하지 않는다.
function air(art:TownArt){
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  const gustTime={value:0},gustStrength={value:0},step=new Vector4(0,0,0,0)
  let last=NaN,walking=false
  art.animators.push((t,p)=>{
    const dt=t-last,dx=p.x-step.x,dz=p.z-step.y
    const active=!reduced.matches&&art.range<3.45
    const follow=active&&art.range===1&&!art.inspection
    if(follow&&walking&&dt>0&&dt<.28&&dx*dx+dz*dz<1.44){
      // 보행 속도에 맞춰 잎이 기울었다가 멈춘 뒤에는 잠시 여운을 남긴다.
      const mix=1-Math.exp(-dt*10),div=Math.max(dt*3.5,Math.hypot(dx,dz))
      step.z+=(dx/div-step.z)*mix
      step.w+=(dz/div-step.w)*mix
    }else if(!follow||!walking||dt!==0||dx||dz)step.z=step.w=0
    step.x=p.x;step.y=p.z
    last=t;walking=follow
    gustStrength.value=active?Math.min(1,(3.45-art.range)/1.14):0
    gustTime.value=active?t%12000:0
  })
  return {gustTime,gustStrength,gustStep:{value:step}}
}

// 국화·풀은 뿌리에서, 관목은 작은 가지에서, 나무는 수관에서만 흔들린다.
// 붙박이 화단에서는 잎 카드의 윗변만 움직이고 화분·돌·수련은 그대로 둔다.
const bend:Record<Motion,string>={
  herb:'smoothstep(.036,.36,position.y) * .037',
  shrub:'smoothstep(.11,.81,position.y) * .024',
  garden:'smoothstep(.135,1.14,position.y) * .029',
  tree:'smoothstep(.86,3.9,position.y * instanceMatrix[1].y) * .045',
  pine:'smoothstep(.78,3.4,position.y) * .032',
  bed:`(groveUv.y < .75 && !(groveUv.x > 1.5 && groveUv.y > .25 && groveUv.y < .5)
    ? .023 * (1. - smoothstep(.4,.98,fract(4.*groveUv.y))) : 0.)`
}
function sway(motion:Motion){
  const fixed=motion==='pine'||motion==='bed'
  const brush=motion==='herb'||motion==='shrub'
  return `
    #include <begin_vertex>
    ${fixed?'':'#ifdef USE_INSTANCING'}
    if(gustStrength > 0.) {
      float flex = ${bend[motion]};
      ${fixed?'vec2 site = position.xz;':`
      vec2 leftAxis = instanceMatrix[0].xz, forwardAxis = instanceMatrix[2].xz;
      vec2 site = instanceMatrix[3].xz + leftAxis*position.x + forwardAxis*position.z;`}
      float phase = dot(site,vec2(.28,.123));
      float swell = sin(.71*gustTime-dot(site,vec2(.061,-.13)));
      float wave = sin(1.72*gustTime-phase+.52*swell);
      float flick = sin(3.97*gustTime-2.47*phase+position.y*1.24);
      vec2 drift = vec2(.93,.35)*wave*(.69+.29*swell)+vec2(.17,-.16)*flick;
      ${brush?`
      vec2 away = site-gustStep.xy;
      float touch = 1.-smoothstep(.028,.72,dot(away,away));
      drift += touch*(gustStep.zw+away*dot(gustStep.zw,gustStep.zw)*2.65);`:''}
      drift *= flex*gustStrength;
      ${fixed?'transformed.xz += drift;':`
      transformed.xz += vec2(dot(leftAxis,drift),dot(forwardAxis,drift))/max(.01,dot(leftAxis,leftAxis));`}
    }
    ${fixed?'':'#endif'}
  `
}

// 수형이나 식재 방향이 달라도 같은 바람결을 받는다. 원경용 재질은 등록하지 않는다.
export function breeze(art:TownArt,plants:Iterable<{mat:Material;motion?:Motion}>,pine=false){
  for(const {mat,motion=pine?'pine':'garden'} of plants){
    if(installed.has(mat))continue
    installed.add(mat)
    art.sun?.surfaces.foliage(mat)
    let wind=fields.get(art)
    if(!wind)fields.set(art,wind=air(art))
    const before=mat.onBeforeCompile,key=mat.customProgramCacheKey(),code=sway(motion)
    mat.customProgramCacheKey=()=>key+'-gust-2-'+motion
    mat.onBeforeCompile=(shader,r)=>{
      before.call(mat,shader,r)
      Object.assign(shader.uniforms,wind)
      shader.vertexShader='uniform float gustTime, gustStrength;\nuniform vec4 gustStep;\n'+
        shader.vertexShader.replace('#include <begin_vertex>',code)
    }
  }
}
