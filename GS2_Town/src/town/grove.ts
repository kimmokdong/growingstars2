import * as THREE from 'three'
import {TAU,random} from './map.ts'
import {paintGroundPlants} from './plantAtlas.ts'
import {paintSprigs} from './groveLeaves.ts'

let shared:THREE.CanvasTexture|undefined
let users=0

/** 작은 잎·껍질·암석 결을 한 장의 중성 명암 지도로 만든다. GLB의 원본 색과 이끼는 그대로 남긴다. */
function atlas(){
  const canvas=document.createElement('canvas')
  canvas.width=1024;canvas.height=1024
  const c=canvas.getContext('2d')!
  const rand=random(803478)
  c.fillStyle='#808080';c.fillRect(0,0,1024,1024)
  paintSprigs(c)
  // 나뭇잎의 난수와 무관하게 기존 바위·이끼 무늬와 수피 자리 유지.
  for(let i=0;i<580*8;i++)rand()
  c.save();c.beginPath();c.rect(0,512,512,256);c.clip()
  // 세로 결 사이의 어두운 틈과 밝은 껍질 모서리.
  for(let i=0;i<157;i++){
    const x=rand()*512,y=497+rand()*251,h=24+rand()*127
    const d=rand()*12-6,k=rand()*4.61+.722
    const stroke=(dx:number,col:string,w:number)=>{
      c.beginPath();c.moveTo(x+dx,y)
      c.bezierCurveTo(x+d+dx,y+h*.351,x-.469*d+dx,y+h*.561,x+d*.92+dx,y+h)
      c.strokeStyle=col;c.lineCap='round';c.lineWidth=w;c.stroke()
    }
    stroke(0,'rgba(64,58,61,.747)',k*1.465)
    stroke(k*.74,'rgba(203,184,164,.799)',k*.572)
    if(i%4===0){
      c.beginPath();c.ellipse(x-2,y+11,2.6,6.877,d*.062,0,TAU)
      c.strokeStyle='rgba(79,67,51,.693)';c.lineWidth=.871;c.stroke()
    }
  }
  // 밝은 수피가 사용하는 오른쪽 구간에 짧게 갈라진 가로 무늬를 둔다.
  for(let j=0;j<45;j++){
    const x=393+rand()*87,y=522+rand()*229,w=2.135+rand()*12.4
    c.strokeStyle=j%6?'#30302f99':'#463629c3'
    c.lineWidth=.633+rand()*1.21
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+w*.47,y+.765,x+w,y-.264);c.stroke()
  }
  c.restore()
  c.save();c.beginPath();c.rect(0,768,512,256);c.clip()
  for(let i=0;i<34;i++){
    const y=748+9*i+(rand()-.48)*6,dx=rand()*6
    const layer=(offset:number,width:number,col:string)=>{
      c.beginPath()
      for(let x=-2;x<=518;x+=5){
        const base=y+offset+Math.sin(x*.036+dx)*1.971+Math.cos(x*.019)*6.1+.04*(x-128)+rand()*.951
        c.lineTo(x,base)
      }
      c.strokeStyle=col;c.lineWidth=width;c.stroke()
    }
    const w=.364+rand()*2.194
    layer(0,w,'#4f45425e')
    layer(-w,w*.711,'#cfc6ac8a')
  }
  // 넓은 광물 얼룩과 군데군데 남은 지의류는 작은 자갈에서도 보이게 크기를 다르게 섞는다.
  for(let i=0;i<130;i++){
    const x=rand()*512,y=768+rand()*256,r=5+rand()*23
    const patina=c.createRadialGradient(x,y,1,x,y,r)
    patina.addColorStop(0,i%4===0?'#79905595':i%2?'#51454b7a':'#cec6a886')
    patina.addColorStop(1,'#80808000')
    c.fillStyle=patina;c.fillRect(x-r,y-r,2*r,2*r)
    for(let j=0;j<12;j++){
      const a=j*2.4,t=r*rand(),w=1+rand()*4
      c.fillStyle=i%4===0?'#879d56ae':j%2?'#3d384075':'#f3f0d087'
      c.beginPath()
      c.ellipse(x+Math.cos(a)*t,y+Math.sin(a)*t,w,w*.73,a,0,TAU)
      c.fill()
    }
  }
  for(let i=0;i<6920;i++){
    c.fillStyle=i%3?'#3934484f':'#ece5bc80'
    const k=.517+rand()*2.734
    c.fillRect(rand()*512,768+rand()*256,k,k*.686)
  }
  c.restore()
  paintGroundPlants(c)
  const map=new THREE.CanvasTexture(canvas)
  map.flipY=false;map.anisotropy=2;map.name='마을과 창밖 정원 · 잎맥과 수피와 돌결'
  return map
}

/** 그리기 호출은 그대로 두고 재질당 명암 텍스처 조회 한 번을 추가한다. */
export function surfaceDetail(mat:THREE.Material,g:THREE.BufferGeometry,rock=false){
  if(typeof document==='undefined')return
  const uv=g.getAttribute('uv'),pos=g.getAttribute('position'),col=g.getAttribute('color')
  if(!uv||!pos||!col)return
  const a=new Float32Array(uv.count*2)
  const limit=(value:number)=>THREE.MathUtils.clamp(value,.012,.988)
  for(let i=0;i<uv.count;i++){
    const u=uv.getX(i),v=uv.getY(i)
    if(rock){
      a[2*i]=limit(.512+pos.getX(i)*.531+pos.getZ(i)*.212)
      a[2*i+1]=.75+.25*limit(.27+pos.getY(i)*.805+pos.getZ(i)*.328+pos.getX(i)*.112)
    }else if(u>=2){
      a[2*i]=u-2;a[2*i+1]=v
      uv.setXY(i,.235,.731)
    }else if(v>.51){
      a[2*i]=.987;a[2*i+1]=.742
    }else{
      a[2*i]=limit(u*1.144);a[2*i+1]=.5+.25*limit(v*1.951)
    }
  }
  g.setAttribute('groveUv',new THREE.BufferAttribute(a,2))
  groveSurface(mat,rock)
}

// 일반 잎 모델과 원경 카드가 같은 텍스처·알파 경계·역광 처리를 공유한다.
export function groveSurface(mat:THREE.Material,rock=false){
  if(typeof document==='undefined')return
  const map=shared??=atlas()
  users++
  const release=()=>{
    mat.removeEventListener('dispose',release)
    if(--users===0){map.dispose();shared=undefined}
  }
  mat.addEventListener('dispose',release)
  if(!rock)mat.alphaTest=.423
  const key=mat.customProgramCacheKey(),before=mat.onBeforeCompile
  mat.customProgramCacheKey=()=>key+(rock?'-grove-rock-3':'-grove-leaves-3')
  mat.onBeforeCompile=(shader,renderer)=>{
    before.call(mat,shader,renderer)
    shader.uniforms.groveTexture={value:map}
    shader.vertexShader='attribute vec2 groveUv; varying vec2 texGrove;\n'+shader.vertexShader
      .replace('#include <uv_vertex>','#include <uv_vertex>\ntexGrove=vec2(groveUv.x*.5,groveUv.y);')
    // 갈색 새잎은 초록색에 곱하면 검어지므로 원래의 밝기 차만 가져온다. 목질과 열매는 그대로 둔다.
    if(!rock)shader.vertexShader=shader.vertexShader.replace('#include <color_vertex>',String.raw`#include <color_vertex>
      #if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR)
        if (instanceColor.g < .36 && instanceColor.r > instanceColor.g + .15) {
          bool foliage = groveUv.y < .5 || (groveUv.x > 1. && groveUv.y < .75);
          vColor.rgb = foliage && color.g > color.r && color.g > color.b
              ? instanceColor.rgb * dot(color.rgb, vec3(.82, 2.8, .38))
              : color.rgb;
        }
      #endif`)
    shader.fragmentShader='uniform sampler2D groveTexture; varying vec2 texGrove;\n'+shader.fragmentShader
      .replace('#include <map_fragment>',rock?'#include <map_fragment>\ndiffuseColor.rgb*=.29+1.407*texture2D(groveTexture,texGrove).rgb;':
        String.raw`#include <map_fragment>
        vec4 grain = texture2D(groveTexture,texGrove);
        diffuseColor.a *= grain.a;
        // 솔잎은 원본의 색 공간을 유지하고 그 밖의 잎은 중성 명암으로 읽는다.
        bool needle = texGrove.x>.5 && texGrove.x<.75 && texGrove.y<.25;
        diffuseColor.rgb *= needle ? grain.rgb * grain.rgb : .238 + 1.518 * grain.rgb / (.416+.584*grain.a);`)
    // 잎은 어느 방향에서 보든 위쪽 빛을 받아 아래로 일부 투과한다.
    if(!rock)shader.fragmentShader=shader.fragmentShader.replace('#include <normal_fragment_begin>',
      '#include <normal_fragment_begin>\nif((texGrove.y<.5 || (texGrove.x>.5 && texGrove.y<.75)) && !gl_FrontFacing) normal *= -1.;')
  }
}
