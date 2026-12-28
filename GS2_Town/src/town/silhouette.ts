import * as T from 'three'
import {blocksSight,type SightLine} from './cover'
import type {Feature} from './map'
import type {TownArt} from './art'

/** 건물은 본래 깊이로 그린다. 캐릭터 주변 3.6m만 따로 그려 이미 그려진 벽보다
 * 뒤에 있는 캐릭터 픽셀에만 색을 입힌다. 화면 전체 복사나 GPU 읽기는 없다. */
export function makeSilhouette(features:Feature[],signs:TownArt['hangingSigns']=[],shelters:TownArt['shelters']=[]){
 const buildings=features.filter(f=>f.layer==='building')
 const n=192,depth=new T.DepthTexture(n,n,T.UnsignedIntType)
 const target=new T.WebGLRenderTarget(n,n,{depthTexture:depth})
 const mask=new T.Scene(),overlay=new T.Scene(),camera=new T.OrthographicCamera()
 mask.matrixWorldAutoUpdate=false
 const solid=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
 mask.overrideMaterial=solid
 const center=new T.Vector3(),offset=new T.Vector2(),extent=new T.Vector2()
 const material=new T.ShaderMaterial({
   uniforms:{bias:{value:0},avatarDepth:{value:depth},offset:{value:offset},extent:{value:extent}},
   depthWrite:false,depthFunc:T.GreaterDepth,
   vertexShader:`
    varying vec2 pos;
    uniform vec2 offset,extent;
    void main(){
      pos=uv;
      gl_Position=vec4(offset+position.xy*extent,0.,1.);
    }`,
   fragmentShader:`
    uniform float bias;
    uniform sampler2D avatarDepth;
    varying vec2 pos;
    void main(){
      float d=texture2D(avatarDepth,pos).x;
      bool rim=d>.99999;
      if(rim){
        for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)
          d=min(d,texture2D(avatarDepth,pos+vec2(float(i),float(j))*(2.4/192.)).x);
        if(d>.99999)discard;
      }
      gl_FragDepth=d-bias;
      gl_FragColor=vec4(rim?vec3(1.,.81,.32):vec3(.012,.087,.115),1.);
      #include <colorspace_fragment>
    }`
 })
 const plane=new T.Mesh(new T.PlaneGeometry(2,2),material)
 plane.frustumCulled=false
 overlay.add(plane)
 return {
  active:false,
  draw(renderer:T.WebGLRenderer,main:T.OrthographicCamera,root:T.Object3D,view:SightLine){
   // 벽 바깥의 간판과 시선이 겹칠 때도 실제로 가려진 픽셀만 아래 깊이 검사로 판별한다.
   this.active=root.visible&&(shelters.some(s=>{
     // 현재 카메라의 좌우·깊이 방향에 시설의 직사각형을 투영한다. 최종 판정은 화면의 깊이로 한다.
     const x=s.x-root.position.x,z=s.z-root.position.z,d=x*view.x+z*view.z
     const breadth=s.rx*Math.abs(view.z)+s.rz*Math.abs(view.x)+.75
     const reach=s.rx*Math.abs(view.x)+s.rz*Math.abs(view.z)+.75
     return Math.abs(x*view.z-z*view.x)<breadth&&d>-reach&&d<reach+s.top*view.slope
   })||signs.some(s=>{
     const x=s.x-root.position.x,z=s.z-root.position.z,d=x*view.x+z*view.z
     return Math.abs(x*view.z-z*view.x)<s.half+.62&&
       d>(s.base-1.9)*view.slope-.5&&d<s.top*view.slope+.55
   })||buildings.some(b=>blocksSight(b,root.position,view,.65,b.height+(b.kind==='church'||b.id===878663716?10:b.id===1019634976?5.7:2.5))))
   if(!this.active)return
   center.copy(root.position);center.y+=.82;center.project(main)
   offset.set(center.x,center.y)
   material.uniforms.bias.value=.19/(main.far-main.near)
   camera.copy(main)
   const m=camera.projectionMatrix.elements
   extent.set(1.8*m[0],1.8*m[5])
   m[0]/=extent.x;m[5]/=extent.y
   m[12]=(m[12]-center.x)/extent.x;m[13]=(m[13]-center.y)/extent.y
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   const saved=renderer.getRenderTarget(),clear=renderer.autoClear,reset=renderer.info.autoReset
   // 원래 부모와 스킨의 월드 행렬을 바꾸지 않고 직전 프레임의 자세를 참조한다.
   mask.children.push(root)
   try{
    renderer.info.autoReset=false
    renderer.setRenderTarget(target);renderer.autoClear=true
    renderer.render(mask,camera)
    renderer.setRenderTarget(saved);renderer.autoClear=false
    renderer.render(overlay,main)
   }finally{
    mask.children.length=0
    renderer.setRenderTarget(saved);renderer.autoClear=clear;renderer.info.autoReset=reset
   }
  },
  dispose(){target.dispose();solid.dispose();material.dispose();plane.geometry.dispose()}
 }
}
