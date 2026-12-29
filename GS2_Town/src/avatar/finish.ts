import { DataTexture, DepthTexture, LinearFilter, LinearMipmapLinearFilter, MeshDepthMaterial,
  MeshLambertMaterial, RepeatWrapping, SkinnedMesh, Vector2, Vector4, WebGLRenderTarget,
  type Group, type OrthographicCamera, type Scene, type WebGLRenderer } from 'three'

// 확대용 옷감 셰이더로 그리기 직전, 같은 포즈의 앞면 깊이만 기록한다.
// 카드·월드에는 추가 렌더 타깃이 생기지 않으며 교실 배경이 접촉 그림자에 섞이지 않는다.
const depthMap={value:null as DepthTexture|null},lens={value:new Vector4(0,0,0,0)}
export function studioLight(){
  const depth=new MeshDepthMaterial({colorWrite:false})
  const buffer=new WebGLRenderTarget(1,1,{depthTexture:new DepthTexture(1,1)})
  const screen=new Vector2()
  function draw(g:WebGLRenderer,scene:Scene,camera:OrthographicCamera,root:Group){
    const mesh=root.children[0] as SkinnedMesh
    const surface=mesh.material
    g.getDrawingBufferSize(screen)
    const scale=Math.min(1,1280/Math.max(screen.x,screen.y))
    buffer.setSize(Math.max(1,Math.round(screen.x*scale)),Math.max(1,Math.round(screen.y*scale)))
    const previous=g.getRenderTarget()
    try{
      mesh.material=depth
      g.setRenderTarget(buffer)
      g.render(root,camera)
      g.setRenderTarget(previous)
      mesh.material=surface
      depthMap.value=buffer.depthTexture
      lens.value.set(1/screen.x,1/screen.y,camera.right-camera.left,camera.far-camera.near)
      g.render(scene,camera)
    }finally{
      mesh.material=surface
      if(g.getRenderTarget()!==previous)g.setRenderTarget(previous)
      depthMap.value=null
      lens.value.w=0
    }
  }
  return {draw,dispose(){buffer.dispose();depth.dispose()}}
}

// 한 장의 256² 질감 지도에 직조 무늬, 방향성 머릿결, 미세 입자, 시보리를 따로 담는다.
// 모든 학생이 공유하고 mipmap으로 축소하므로 쿼터뷰에서 무늬가 떨리지 않는다.
function makeSwatch(){
  const edge=256,bytes=new Uint8Array(edge*edge*4),tau=Math.PI*2
  let seed=76317
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
  const locks=Array.from({length:edge},()=>random()-.5)
  const blend=(f:number)=>Math.round(255*Math.max(0,Math.min(1,.5+f)))
  for(let j=0;j<edge;j++)for(let i=0;i<edge;i++){
    const u=i/edge*tau,v=j/edge*tau,offset=(j*edge+i)*4
    const n=random()-.5
    // V자 코와 그 아래의 가는 실, 서로 섞인 가닥마다 조금씩 다른 농도.
    const rib=Math.cos(u*32)
    const bend=Math.sin(v*36-.96*rib)
    bytes[offset]=blend(.189*rib+.157*bend+.073*Math.cos(v*64+u*32)+.173*n)
    bytes[offset+1]=blend(.313*locks[i]+.117*Math.sin(u*13+Math.sin(v*2)*.48)
      +.127*Math.cos(u*31+v)+.089*Math.sin(u*67+v*2)+.069*n)
    bytes[offset+2]=blend(n*.716+.093*Math.cos(u*21+v*41))
    bytes[offset+3]=blend(.268*Math.sin(u*44)+.129*Math.sin(u*88)+.084*bend+.063*n)
  }
  const map=new DataTexture(bytes,edge,edge)
  map.name='학생 공용 원단과 머릿결'
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

const varyings=`
  varying float vFinish;
  varying vec4 gsBrush;
  varying vec3 gsLocal;
`
const paint=`
  uniform sampler2D gsSwatch;
  #ifdef GS_PORTRAIT
    uniform sampler2D gsDepth;
    uniform vec4 gsLens;
    float gsContact(vec3 n){
      if(gsLens.w<.01)return 1.;
      vec2 uv=gl_FragCoord.xy*gsLens.xy;
      vec2 pixel=gsLens.xy/(gsLens.z*gsLens.x);
      float cover=0.;
      vec2 axis=vec2(.813,.582);
      for(int i=0;i<20;i++){
        float t=(float(i)+.5)/20.;
        float r=.002+.046*t*t;
        vec2 off=r*axis;
        float dz=(gl_FragCoord.z-texture2D(gsDepth,uv+off*pixel).r)*gsLens.w;
        vec3 delta=vec3(off,dz);
        float dist=length(delta);
        float occ=clamp((dot(n,delta)-.0011)/dist-.07,0.,1.);
        cover+=occ*(1.-smoothstep(.021,.094,dist))*(1.+.42*axis.y);
        axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
      }
      return clamp(1.-.107*cover,.408,1.);
    }
  #endif
  float gsGlow(float d,float w){return exp(-(d*d)/(w*w));}
  float gsDisc(vec2 p,vec2 center,vec2 radius){
    float r=length((p-center)/radius);
    float aa=clamp(fwidth(r),.026,.87);
    return 1.-smoothstep(1.-aa,1.+aa,r);
  }
  vec3 gsIris(vec3 base,vec4 uv){
    vec2 p=uv.xy;
    float r=length(p);
    float aa=clamp(fwidth(r),.008,.38);
    float inside=1.-smoothstep(.992-aa,1.+aa,r);
    float lift=1.-smoothstep(-.87,.62,p.y);
    vec3 white=mix(vec3(1.,.949,.901),vec3(.529,.418,.469),smoothstep(.49,1.,uv.w));
    white*=1.-.121*smoothstep(.73,1.,abs(uv.z*2.-1.));
    vec3 limbus=mix(vec3(.017,.009,.025),base,.127);
    vec3 core=mix(limbus,base*1.041+vec3(.011,.006,.007),lift);
    float theta=atan(p.y,p.x+.000001);
    float radial=texture2D(gsSwatch,vec2(theta*.15915,r*.341)).g-.5;
    core*=1.+.532*radial;
    vec3 gold=base*1.8+vec3(.299,.174,.084);
    core+=gold*gsGlow(r-.731,.159)*lift*(.115+.14*radial);
    core=mix(limbus,core,1.-smoothstep(.815-aa*.5,.973+aa*.39,r));
    vec3 pupil=mix(vec3(.009,.006,.024),base,.037);
    core+=lift*lift*vec3(.119,.074,.035)+base*.53*lift;
    core=mix(core,pupil,gsDisc(p,vec2(0.,.115),vec2(.476,.64)));
    core=mix(core,limbus,.58*smoothstep(.16,.61,p.y));
    float arc=gsGlow(r-.778,.043)*smoothstep(.31,.737,-p.y)*smoothstep(-.73,.082,p.x);
    core+=vec3(.149,.092,.07)*arc;
    core+=vec3(.025,.019,.041)*gsGlow(p.y-.53+.269*p.x*p.x,.237)*(.826-.364*p.x);
    core+=vec3(.049,.034,.034)*gsGlow(length(p-vec2(-.371,.423)),.336);
    float spark=gsDisc(p,vec2(-.414,.357),vec2(.208,.176));
    spark+=gsDisc(p,vec2(.446,-.47),vec2(.094,.079))*.93;
    spark+=gsDisc(p,vec2(-.161,.526),vec2(.054,.048))*.82;
    core=mix(core,vec3(1.,.993,.958),clamp(spark,0.,1.));
    return mix(white,core,inside);
  }
  vec3 gsHair(vec3 base,vec3 original,vec3 n,float sun,float edge){
    // 빗은 방향으로 휘어지는 가닥과 그 위를 가로지르는 넓고 부드러운 반사광.
    vec2 uv=gsBrush.z>.5?gsBrush.xy:vec2(gsLocal.x*.84,gsLocal.y);
    uv.x+=.0073*sin(uv.x*6.+uv.y*5.18)+.0017*sin(uv.y*12.42);
    float grain=texture2D(gsSwatch,uv).g-.5;
    float streak=texture2D(gsSwatch,uv*vec2(.37,.92)).g-.5;
    float facing=smoothstep(.09,.84,n.z);
    float falloff=clamp(.59+.61*sun+.127*n.y,.26,1.489);
    vec3 baseLight=mix(original,base*falloff,.681);
    float rim=pow(edge,2.11)*smoothstep(-.361,.424,n.y);
    float h=clamp(dot(n,vec3(-.341,.564,.742)),0.,1.);
    float gleam=pow(h,7.4);
    float ridge=max(gsBrush.w,0.);
    float fall=gsLocal.y-.78+.058*gsLocal.x*gsLocal.x+.043*gsLocal.x;
    float path=gsBrush.w<-.5?gsBrush.y-.47:fall;
    path-=.039*streak+.018*ridge;
    float band=gsGlow(path,.058+.033*gleam);
    float part=gsGlow(path+.019,.017+.018*ridge);
    float sheen=band*(.074+.565*gleam)+.29*gleam+part*(.114+.299*ridge)*facing;
    float thread=(.58*grain+.36*streak)*(.61+sheen*.94);
    // 길게 이어지는 결 위에 가늘고 끊기는 빛을 더한다.
    float wisps=sin(uv.x*328.+1.4*sin(uv.y*6.+uv.x*21.));
    thread+=.058*wisps*(.6+.4*ridge)*facing;
    vec3 colour=baseLight*(1.+thread);
    vec3 glint=mix(vec3(.083,.108,.174),vec3(.231,.165,.132),smoothstep(-.034,.086,base.r-base.b));
    colour+=glint*(sheen*(.776+1.047*streak+.919*grain)+.504*rim);
    #ifdef GS_PORTRAIT
      // 가닥 방향은 U가 같은 점들을 잇는 접선이다. 반사광이 머리의 회전을 따라 흐른다.
      vec3 axis=normalize(cross(n,vec3(dFdx(gsBrush.x),dFdy(gsBrush.x),0.))+vec3(1e-7));
      vec3 halfWay=normalize(vec3(-.29,.41,.84));
      float strand=dot(axis,halfWay);
      float tilt=dot(n,halfWay);
      float silk=gsGlow(strand-.16*tilt+.041*grain,.19);
      float halo=gsGlow(strand+.08*tilt,.33);
      float bright=smoothstep(.31,.96,tilt)*smoothstep(.1,.61,n.z);
      float light=(silk*.61+halo*.28)*bright*(.83+.73*grain+.48*streak);
      colour+=mix(glint,vec3(.36,.37,.49),.33)*light*.57;
      colour*=.812+.263*ridge+.181*grain+.112*streak;
      colour+=glint*.51*rim;
    #endif
    colour*=.753+.247*smoothstep(.011,.223,n.z);
    colour+=base*.062*facing;
    return max(vec3(.001),colour);
  }
  vec3 gsFabric(vec3 base,vec3 original,vec3 n,float daylight,float edge){
    vec2 thread=vec2(gsLocal.x+.671*gsLocal.z,gsLocal.y-.357*gsLocal.z);
    vec4 paper=texture2D(gsSwatch,thread*6.84);
    float cloth=paper.r-.5;
    float fluff=paper.b-.5;
    float rib=paper.a-.5;
    float rim=edge*edge*smoothstep(-.56,.42,n.y);
    vec3 ambient=base*mix(vec3(.393,.405,.57),vec3(1.163,1.157,1.112),daylight);
    vec3 colour=mix(original,ambient,.718);
    colour*=.691+.309*smoothstep(.035,.42,n.z);
    colour+=vec3(.078,.089,.124)*rim;
    float diffuse=cloth*.249+fluff*.072;
    if(vFinish>5.5&&vFinish<6.5)diffuse=rib*.332+cloth*.091;
    if(vFinish>6.5&&vFinish<7.5)diffuse=fluff*.163+cloth*.273;
    if(vFinish>7.5||vFinish>3.5&&vFinish<4.5)diffuse=fluff*.049;
    colour*=1.+diffuse;
    #ifdef GS_PORTRAIT
      if(vFinish<.5||vFinish>5.5&&vFinish<7.5){
        float nap=texture2D(gsSwatch,thread*vec2(3.91,4.86)).r-.5;
        float seam=texture2D(gsSwatch,vec2(atan(gsLocal.x,gsLocal.z+.00001)*.318,gsLocal.y*3.)).a-.5;
        float fuzz=vFinish>5.5&&vFinish<6.5?seam*.47:nap*.26;
        float fleck=texture2D(gsSwatch,thread*.93).b-.5;
        colour*=1.+fuzz+.21*fluff+.17*fleck;
        colour+=vec3(.041,.04,.056)*pow(edge,3.)*(.8+nap);
        colour*=mix(vec3(.759,.774,.837),vec3(1.04,1.018,1.),smoothstep(-.65,.66,n.y-.36*n.x));
      }
      if(vFinish>7.5){
        float glint=max(0.,dot(n,vec3(-.27,.41,.87)));
        colour+=vec3(.118,.137,.175)*pow(glint,18.)+vec3(.071,.074,.096)*rim;
      }
    #endif
    if(vFinish>3.5&&vFinish<4.5){
      float hs=clamp(dot(n,vec3(-.347,.558,.754)),0.,1.);
      colour+=vec3(.592,.526,.488)*(pow(hs,38.)+.24*pow(hs,6.));
    }
    return colour;
  }
`

let sharedSwatch:DataTexture|undefined
const materials=new Map<boolean,MeshLambertMaterial>()
export function skinMaterial(studio=false){
  const existing=materials.get(studio)
  if(existing)return existing
  const swatch=sharedSwatch??=makeSwatch()
  const mat=new MeshLambertMaterial({vertexColors:true})
  mat.name=studio?'학생 확대 셰이딩':'학생 공용 셰이딩'
  mat.customProgramCacheKey=()=>studio?'gs2-student-portrait':'gs2-student-fabric'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gsSwatch={value:swatch}
    if(studio){
      shader.uniforms.gsDepth=depthMap
      shader.uniforms.gsLens=lens
    }
    shader.vertexShader='attribute float finishType; attribute vec4 brush;'+varyings+shader.vertexShader
      .replace('#include <skinbase_vertex>',`
        vFinish=finishType;
        gsBrush=brush;
        gsLocal=position;
        mat4 joint=bindMatrixInverse*getBoneMatrix(skinIndex.x);
      `)
      .replace('#include <skinnormal_vertex>',`
        mat3 axes=mat3(joint);
        vec3 sq=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
        // 앞머리가 머리통에 합류하는 부분만 셸의 법선에 맞춰 광택을 연결한다.
        if(finishType>2.5&&finishType<3.5&&brush.z>1.5){
          vec3 dome=normalize(vec3(position.x,(position.y-.478)*3.507,position.z+.067));
          objectNormal=normalize(mix(objectNormal,dome,.811*smoothstep(.739,.941,position.y)));
        }
        objectNormal=axes*(objectNormal/max(sq,vec3(1e-9)));
      `)
      .replace('#include <skinning_vertex>', 'transformed=(joint*vec4(transformed,1.)).xyz;')
    shader.fragmentShader=(studio?'#define GS_PORTRAIT\n':'')+varyings+paint+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float sun=dot(normal,vec3(-.537,.528,.658));
        float edge=1.-clamp(normal.z,0.,1.);
        float daylight=smoothstep(-.37,.746,sun);
        if(vFinish>.5&&vFinish<1.5){
          vec3 skin=diffuseColor.rgb*mix(vec3(.757,.537,.562),vec3(1.089,1.061,1.073),daylight);
          outgoingLight=mix(outgoingLight,skin,.89);
          outgoingLight*=mix(.796,1.,smoothstep(.021,.348,normal.z));
          outgoingLight+=vec3(.092,.061,.048)*edge*edge*smoothstep(-.28,.41,normal.y);
        }else if(vFinish>1.5&&vFinish<2.5){
          outgoingLight=diffuseColor.rgb;
        }else if(vFinish>2.5&&vFinish<3.5){
          outgoingLight=gsHair(diffuseColor.rgb,outgoingLight,normal,sun,edge);
        }else if(vFinish>4.5&&vFinish<5.5){
          outgoingLight=gsIris(diffuseColor.rgb,gsBrush);
        }else{
          outgoingLight=gsFabric(diffuseColor.rgb,outgoingLight,normal,daylight,edge);
        }
        #ifdef GS_PORTRAIT
          float shade=gsContact(normal);
          if(vFinish>4.5&&vFinish<5.5)shade=mix(1.,shade,.29);
          outgoingLight*=mix(vec3(shade),vec3(1.),vFinish>.5&&vFinish<1.5?vec3(.21,.047,.014):vec3(.022,.045,.14));
        #endif
        #include <opaque_fragment>
      `)
  }
  materials.set(studio,mat)
  return mat
}
