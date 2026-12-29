import * as T from 'three'

// 움직이는 생물의 실제 깊이와 크기를 기준으로 앞뒤 초점을 잡는다.
// 따로 깊이 렌더를 하지 않아 물고기의 지느러미와 날갯짓도 같은 시각의 모습이다.
export function macro(renderer:T.WebGLRenderer){
 const target=new T.WebGLRenderTarget(1,1,{depthBuffer:true})
 target.texture.colorSpace=T.SRGBColorSpace
 target.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType)
 const size=new T.Vector2()
 const uniforms={
  frame:{value:target.texture},depth:{value:target.depthTexture},pixel:{value:new T.Vector2()},
  focus:{value:1},subject:{value:1},range:{value:new T.Vector2()},strength:{value:0}
 }
 const screen=new T.OrthographicCamera(-1,1,1,-1,0,1)
 const plane=new T.PlaneGeometry(2,2)
 const material=new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,
  vertexShader:`
   varying vec2 st;
   void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
  `,
  fragmentShader:`
   varying vec2 st;
   uniform sampler2D frame,depth;
   uniform vec2 range,pixel;
   uniform float focus,subject,strength;
   float distanceAt(vec2 uv){
    return range.x*range.y/(range.y-texture2D(depth,uv).x*(range.y-range.x));
   }
   void main(){
    float z=distanceAt(st);
    float softness=smoothstep(.68*subject,2.45*subject+1.,abs(z-focus));
    vec3 c=texture2D(frame,st).rgb;
    if(softness>.05){
     float weight=1.;
     vec2 axis=vec2(1.,0.);
     for(int i=1;i<=16;i++){
      axis=mat2(-.737369,.675490,-.675490,-.737369)*axis;
      vec2 p=st+axis*sqrt(float(i)/16.)*strength*softness*pixel;
      // 배경의 밝은 부분을 살리고 초점에 맞은 실루엣이 배경으로 번지지 않게 한다.
      float gate=smoothstep(.39,.94,abs(distanceAt(p)-focus)/subject);
      vec3 s=texture2D(frame,p).rgb;
      float w=gate*(.91+dot(s,vec3(.26,.54,.2)));
      c+=w*s;weight+=w;
     }
     c/=weight;
    }
    vec2 r=st-.5;
    c*=1.025-.29*dot(r,r);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
   }
  `
 })
 const quad=new T.Mesh(plane,material)
 quad.frustumCulled=false
 return {
  draw(scene:T.Scene,camera:T.PerspectiveCamera,point:T.Vector3,radius:number){
   renderer.getDrawingBufferSize(size)
   target.setSize(size.x,size.y)
   uniforms.pixel.value.set(1/size.x,1/size.y)
   uniforms.range.value.set(camera.near,camera.far)
   const d=camera.position.distanceTo(point)
   uniforms.focus.value=d
   uniforms.subject.value=radius
   uniforms.strength.value=Math.min(5.5,size.y*.0053)*T.MathUtils.smoothstep(radius/d,.125,.30)
   renderer.setRenderTarget(target)
   try{renderer.render(scene,camera)}finally{renderer.setRenderTarget(null)}
   renderer.render(quad,screen)
  },
  dispose(){target.dispose();plane.dispose();material.dispose()}
 }
}
