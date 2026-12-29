import * as T from 'three'
import type {Asset} from './kit.ts'

// 창가의 넓은 빛을 여러 방향에서 나눠 비추고 평균을 낸다. 잎 사이 그늘과 부드러운 그림자가 여기서 나온다.
export class Studio{
 renderer:T.WebGLRenderer
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(20,1,.5,60)
 private key=new T.DirectionalLight(0xfff1dc,1)
 private sky=new T.DirectionalLight(0xe6f0ff,1)
 private env?:T.Texture
 private a:T.WebGLRenderTarget
 private sum:T.WebGLRenderTarget[]
 private quad:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
 private qs=new T.Scene()
 private qc=new T.OrthographicCamera(-1,1,1,-1,0,1)
 count=0
 private w=2;private h=2
 constructor(canvas?:HTMLCanvasElement,preserve=false){
  this.renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:false,preserveDrawingBuffer:preserve,powerPreference:'high-performance'})
  const r=this.renderer;r.shadowMap.enabled=true;r.shadowMap.type=T.PCFShadowMap;r.localClippingEnabled=true;r.setClearColor(0,0)
  for(const l of [this.key,this.sky]){
   l.castShadow=true;l.shadow.mapSize.set(1536,1536);l.shadow.bias=-.0004;l.shadow.normalBias=.007;l.shadow.radius=1.5
   this.scene.add(l,l.target)
  }
  const plane=new T.Mesh(new T.PlaneGeometry(30,30),new T.ShadowMaterial({opacity:.42,color:0x2a2a1c}));plane.rotation.x=-Math.PI/2;plane.position.y=-.882;plane.receiveShadow=true;this.scene.add(plane)
  const half={type:T.HalfFloatType,depthBuffer:true,samples:0},acc={type:T.FloatType,depthBuffer:false,minFilter:T.NearestFilter,magFilter:T.NearestFilter} as const
  this.a=new T.WebGLRenderTarget(2,2,half);this.sum=[new T.WebGLRenderTarget(2,2,acc),new T.WebGLRenderTarget(2,2,acc)]
  this.quad=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({depthTest:false,depthWrite:false,transparent:true,premultipliedAlpha:true,blending:T.NoBlending,
   uniforms:{cur:{value:null},old:{value:null},k:{value:1},show:{value:0},exposure:{value:1.22}},
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`uniform sampler2D cur,old;uniform float k,show,exposure;varying vec2 v;
   vec3 tone(vec3 x){x*=exposure;float l=max(max(x.r,x.g),x.b);float s=.72,d=1.-s;if(l<s)return x;float n=1.-d*d/(l+d-s);x*=n/l;float g=1.-1./(.15*(l-n)+1.);return mix(x,vec3(n),g);}
   vec3 enc(vec3 c){return mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));}
   void main(){vec4 c=texture2D(cur,v);if(show<.5){c.rgb=min(c.rgb,vec3(6.));gl_FragColor=mix(texture2D(old,v),c,k);return;}
    float a=clamp(c.a,0.,1.);vec3 q=a>0.?c.rgb/a:vec3(0.);q=enc(tone(q));gl_FragColor=vec4(q*a,a);}`}))
  this.quad.frustumCulled=false;this.qs.add(this.quad)
 }
 light(a:Asset){
  const {w,h}=a.head,d=a.raw!,f=new Uint16Array(w*h*4)
  for(let i=0;i<w*h;i++){const e=2**(d[i*4+3]-128)/255,y=(i/w|0),o=((h-1-y)*w+i%w)*4;for(let k=0;k<3;k++)f[o+k]=T.DataUtils.toHalfFloat(d[i*4+k]*e);f[o+3]=15360}
  const t=new T.DataTexture(f,w,h,T.RGBAFormat,T.HalfFloatType);t.mapping=T.EquirectangularReflectionMapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
  const p=new T.PMREMGenerator(this.renderer);this.env=p.fromEquirectangular(t).texture;p.dispose();t.dispose()
  this.scene.environment=this.env;this.scene.environmentRotation.y=2.4
 }
 size(w:number,h:number,ratio=1){
  this.renderer.setPixelRatio(ratio);this.renderer.setSize(w,h,false);this.w=Math.round(w*ratio);this.h=Math.round(h*ratio)
  for(const t of [this.a,...this.sum])t.setSize(this.w,this.h);this.count=0
 }
 reset(){this.count=0}
 // 한 번 부를 때마다 빛 방향 하나를 더한다.
 step(){
  const n=this.count,r=this.renderer,h=(i:number,b:number)=>{let f=1,x=0;while(i>0){f/=b;x+=f*(i%b);i=i/b|0}return x}
  const i=n+1,a=h(i,2),b=h(i,3),c=h(i,5),d=h(i,7)
  // 큰 창에서 들어오는 빛
  const q=a*Math.PI*2,s=Math.sqrt(b)*1.5;this.key.position.set(-4.6+Math.cos(q)*s,7.2+Math.sin(q)*s*.6,5.2+Math.sin(q)*s);this.key.intensity=2.35
  // 하늘과 벽에서 돌아오는 빛
  const u=c*Math.PI*2,y=n?Math.sqrt(1-d*.94):.9,e=Math.sqrt(1-y*y);this.sky.position.set(Math.cos(u)*e*9,Math.max(.12,y)*9,(Math.sin(u)*e+.18)*9);this.sky.intensity=1.75
  for(const l of [this.key,this.sky]){l.target.position.set(this.aim.x,this.aim.y,0);l.position.add(l.target.position);const v=l.shadow.camera,k=this.reach;v.left=v.bottom=-k;v.right=v.top=k;v.near=.5;v.far=22;v.updateProjectionMatrix()}
  this.scene.environmentIntensity=1.9
  this.camera.setViewOffset(this.w,this.h,h(i,2)-.5,h(i,3)-.5,this.w,this.h)
  r.setRenderTarget(this.a);r.clear();r.render(this.scene,this.camera)
  const m=this.quad.material.uniforms;m.cur.value=this.a.texture;m.old.value=this.sum[n%2].texture;m.k.value=1/(n+1);m.show.value=0
  r.setRenderTarget(this.sum[(n+1)%2]);r.render(this.qs,this.qc);this.count++
 }
 aim=new T.Vector3();reach=2.4
 frame(){
  const r=this.renderer,m=this.quad.material.uniforms;m.cur.value=this.sum[this.count%2].texture;m.old.value=null;m.show.value=1
  r.setRenderTarget(null);r.clear();r.render(this.qs,this.qc)
 }
 dispose(){this.env?.dispose();this.a.dispose();for(const t of this.sum)t.dispose();this.quad.geometry.dispose();this.quad.material.dispose();this.renderer.dispose();this.renderer.forceContextLoss()}
}
