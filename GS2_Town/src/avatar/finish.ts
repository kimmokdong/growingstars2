import { textile } from './textile.ts'
import { CustomBlending, DataTexture, DepthTexture, LinearFilter, LinearMipmapLinearFilter, MeshDepthMaterial, OneFactor, OneMinusSrcAlphaFactor,
  MeshLambertMaterial, RepeatWrapping, SkinnedMesh, Vector2, Vector4, WebGLRenderTarget,
  type Group, type OrthographicCamera, type Scene, type WebGLRenderer } from 'three'

// 얇은 띠 하나에 몇 올씩 엇갈리는 끝을 둔다. 픽셀보다 가늘면 빗금을 뚫지 않고
// 면적을 평균해 이마와 투명 캔버스 위에서 같은 농도로 보이게 한다.
const fringeMask=`
  float gsFeather(vec4 b){
    float s=abs(b.w),t=b.y;
    float line=b.x*83.+.17*sin(b.z*18.4+t*6.8+b.w*.74);
    float fine=1.-smoothstep(.105,.651,fwidth(line));
    float fork=sin(6.283*line)*.049+sin(2.52*line)*.027;
    float reach=.998-.079*s*s+.024*sin(b.z*37.1)+fork*fine;
    float tip=smoothstep(.57,.983,t);
    float density=(1.-smoothstep(reach-.11,reach+.029,t))*(1.-.184*tip);
    float edge=1.-smoothstep(.564-.326*tip,1.032-.227*tip,s);
    float strand=mix(.887,.497+.503*smoothstep(-.77,.875,cos(line*6.283)),fine);
    // 거의 옆으로 보이는 한 올은 한 픽셀에 담기는 실제 폭만큼만 가린다.
    float area=1.-.886*smoothstep(.72,2.35,fwidth(b.w));
    return smoothstep(.008,.132,t)*mix(1.,strand,tip)*edge*density*area;
  }
`
const scalp=`
  bool gsLong(vec4 brush){
    return abs(brush.z-2.5)<.02||brush.z>=5.;
  }
  bool gsScalp(vec4 brush){
    return brush.z>.5&&brush.z<4.&&(brush.z>1.5||abs(brush.w+1.)>.02);
  }
`
// 확대용 옷감 셰이더로 그리기 직전, 같은 포즈의 앞면 깊이만 기록한다.
// 카드·월드에는 추가 렌더 타깃이 생기지 않으며 교실 배경이 접촉 그림자에 섞이지 않는다.
const depthMap={value:null as DepthTexture|null},lens={value:new Vector4(0,0,0,0)}
export function studioLight(){
  const depth=new MeshDepthMaterial({colorWrite:false})
  depth.onBeforeCompile=shader=>{
    shader.vertexShader='attribute vec4 brush; attribute float finishType; varying vec4 gsBrush;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','gsBrush=finishType==3.?brush:vec4(0.);\n#include <begin_vertex>')
    shader.fragmentShader='varying vec4 gsBrush;\n'+fringeMask+shader.fragmentShader
      .replace('void main() {','void main() { if(gsBrush.z>=3.&&gsFeather(gsBrush)<.43)discard;')
  }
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
  varying vec3 gsTangent;
  ${scalp}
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
      // 고정된 방향의 샘플이 이마와 목에 단차를 남기지 않도록 픽셀마다 나선을 살짝 돌린다.
      float jitter=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec2 axis=vec2(cos(6.283*jitter),sin(6.283*jitter));
      for(int i=0;i<20;i++){
        float t=(float(i)+jitter)/20.;
        float r=.0018+.042*t*t;
        vec2 off=r*axis;
        float dz=(gl_FragCoord.z-texture2D(gsDepth,uv+off*pixel).r)*gsLens.w;
        vec3 delta=vec3(off,dz);
        float dist=length(delta);
        float occ=clamp((dot(n,delta)-.00086)/dist-.085,0.,1.);
        cover+=occ*(1.-smoothstep(.018,.088,dist))*(1.+.28*axis.y);
        axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
      }
      return exp(-.096*cover);
    }
  #endif
  float gsGlow(float d,float w){return exp(-(d*d)/(w*w));}
  float gsDisc(vec2 p,vec2 center,vec2 radius){
    float r=length((p-center)/radius);
    float aa=clamp(fwidth(r),.026,.87);
    return 1.-smoothstep(1.-aa,1.+aa,r);
  }
  vec3 gsIris(vec3 base,vec4 uv,vec3 n){
    vec2 p=uv.xy;
    float r=length(p);
    float aa=clamp(fwidth(r),.008,.38);
    float inside=1.-smoothstep(.992-aa,1.+aa,r);
    // 안구 가장자리의 둥근 음영, 안쪽 눈물샘과 윗눈꺼풀 그늘.
    float lift=1.-smoothstep(-.911,.374,p.y);
    float edge=smoothstep(.45,1.,abs(2.*uv.z-1.));
    float shade=.946-.419*smoothstep(.584,.957,uv.w)-.127*edge-.106*(1.-n.z);
    vec3 white=mix(vec3(.994,.935,.862),vec3(.587,.347,.324),edge*.363+.312*gsGlow(uv.z,.117));
    vec3 limbus=mix(vec3(.011,.008,.023),base,.056);
    vec3 core=mix(limbus,base*1.89+vec3(.016,.009,.006),.043+.957*lift);
    float theta=atan(p.y,p.x+.000001);
    float radial=texture2D(gsSwatch,vec2(theta*.15915+.006*sin(5.*r),r*.341)).g-.5;
    core*=1.+.729*radial;
    core+=(base+vec3(.202,.143,.059))*gsGlow(r-.649-.076*radial,.093)*(.039+.718*lift);
    core=mix(core,limbus,smoothstep(.761-aa*.5,.909+aa*.39,r));
    core=mix(core,vec3(.009,.005,.018),gsDisc(p,vec2(0.,.026),vec2(.462,.561)));
    vec3 eye=mix(white,core,inside)*shade;
    vec2 glow=p+vec2(.227,.161)*n.xy;
    // 둥근 각막에 맺히는 창문과 하늘. 홍채 위의 빛은 고개 각도에 따라 이동한다.
    eye+=vec3(.047,.065,.096)*gsGlow(glow.y-.366+.212*glow.x*glow.x,.156)*inside;
    float spec=gsDisc(glow,vec2(-.387,.291),vec2(.15,.126));
    spec+=gsDisc(glow,vec2(-.134,.398),vec2(.046,.047))*.913;
    spec+=gsDisc(glow,vec2(.48,-.516),vec2(.087,.063))*.827;
    eye+=vec3(.113,.123,.14)*gsGlow(length(glow-vec2(-.377,.291)),.193)*inside;
    eye+=vec3(.163,.143,.136)*gsGlow(uv.w-.052,.038)*gsGlow(uv.z-.416,.241);
    return mix(eye,vec3(1.,.985,.944),clamp(spec,0.,1.)*inside);
  }
  // 빛이 피부 안쪽으로 번지는 구간을 파장별로 조금 다르게 잡는다.
  vec3 gsSkin(vec3 base,vec3 lit,vec3 n,float sun,float edge){
    vec3 wrap=clamp(vec3(.43,.32,.295)+sun*vec3(.57,.68,.705),0.,1.);
    vec3 irradiance=vec3(.32,.329,.387)+vec3(.73,.796,.799)*wrap;
    irradiance+=vec3(.065,.089,.146)*(.53+.47*n.y);
    vec3 colour=mix(base*irradiance,lit,.078);
    float back=max(0.,dot(n,vec3(.87,.213,-.446)));
    float bounce=max(0.,dot(n,vec3(.816,-.298,.491)));
    colour+=vec3(.165,.191,.235)*back*back+vec3(.041,.039,.044)*bounce;
    float facing=gsBrush.w;
    float gloss=.025;
    float grain=0.;
    if(gsBrush.z>.5){
      vec2 q=gsLocal.xy*vec2(.465,1.);
      float x=abs(q.x),y=q.y;
      // 가까운 머리카락의 가장자리에는 짧은 접촉 그림자, 그 밑으로는 옅은 반그림자.
      float gap=gsBrush.x-y;
      float brow=(.63*(1.-smoothstep(-.021,.057,gap))+.37*(1.-smoothstep(-.013,.137,gap)))
        *facing*smoothstep(.347,.46,y);
      #ifndef GS_PORTRAIT
        brow*=.32;
      #endif
      float cheek=gsGlow(length(vec2(x-.198,(y-.305)*1.23)),.093)*facing;
      float nose=gsGlow(length(vec2(q.x*1.28,y-.249)),.042)*facing;
      float eyes=gsGlow(x-gsBrush.y*.465,.101)*facing;
      float orbit=eyes*gsGlow(y-.37,.054);
      float chin=gsGlow(x,.117)*gsGlow(y-.074,.038)*facing;
      // 코끝과 볼에는 얇은 혈색을, 아래눈꺼풀과 관자놀이에는 푸른 반사광을 남긴다.
      colour*=mix(vec3(1.),vec3(.711,.548,.538),brow);
      colour*=vec3(.964,.988,1.075);
      colour*=1.+vec3(.029,-.048,-.007)*(cheek+.73*nose);
      colour*=1.-vec3(.063,.103,.107)*orbit;
      colour+=vec3(.051,.047,.061)*chin;
      colour+=vec3(.053,.049,.043)*cheek;
      float ridge=gsGlow(q.x,.028)*gsGlow(y-.341,.112)*facing;
      gloss+=.067*nose+.049*cheek+.021*ridge+.033*orbit;
      #ifdef GS_PORTRAIT
        // 모공 크기의 결, 그보다 넓은 혈색, 반사광에만 나타나는 미세 요철을 분리한다.
        vec2 uv=vec2(atan(gsLocal.x,gsLocal.z+.04)*.392,y);
        vec2 pores=uv*2.32;
        grain=texture2D(gsSwatch,pores).b-.5;
        float tissue=texture2D(gsSwatch,uv*.515).b-.5;
        float blush=texture2D(gsSwatch,uv*.141).b-.5;
        float scatter=texture2D(gsSwatch,uv*.042).b-.5;
        vec2 bump=vec2(texture2D(gsSwatch,pores+vec2(.00391,0.)).b,
                       texture2D(gsSwatch,pores+vec2(0.,.00391)).b)-(.5+grain);
        n=normalize(n+vec3(bump*(.078+.102*nose+.057*cheek),0.));
        colour*=1.+grain*.086+tissue*.053+vec3(.026,.112,.102)*(blush+.67*scatter);
        float freckles=smoothstep(.233,.362,tissue+.23*grain);
        colour*=1.-vec3(.099,.132,.125)*freckles*(cheek+.57*nose);
        // 눈 아래에는 얇은 반사 띠와 부드러운 그늘이 서로 겹친다.
        float under=y-.327-.025*pow(min(abs(x-.147)/.089,1.),2.);
        colour+=vec3(.061,.051,.043)*(gsGlow(under+.009,.009)-gsGlow(under+.018,.011))*eyes;
        colour+=vec3(.086,.049,.051)*nose*gsGlow(y-.253,.009);
        colour-=vec3(.096,.081,.063)*gsGlow(y-.232+.021*q.x,.011)*gsGlow(q.x-.006,.026)*facing;
        colour-=vec3(.063,.049,.038)*gsGlow(y-.119,.009)*gsGlow(q.x,.057)*facing;
      #endif
    }
    float key=max(0.,dot(n,vec3(-.29,.337,.895)));
    float wet=max(0.,dot(n,vec3(-.214,.21,.954)));
    float shine=gloss*(.684*pow(key,21.)+.71*pow(wet,66.))*(1.+grain);
    float fuzz=pow(edge,3.)*(.592+.408*n.y)*(1.+grain);
    return max(vec3(.001),colour+shine+vec3(.171,.096,.077)*fuzz);
  }
  vec3 gsFeature(vec3 base,vec3 n,float sun){
    float light=.79+.27*sun;
    if(gsBrush.z<.5)return base*light;
    float x=gsBrush.x,y=gsBrush.y;
    if(gsBrush.z<1.5){
      float hair=texture2D(gsSwatch,vec2(.395*x-y*(.062-.051*x),y*.24)).g-.5;
      float feather=.24*pow(abs(2.*y-1.),2.)+.29*gsGlow(x+1.,.181);
      return mix(base*(.79+1.29*hair),vec3(.582,.313,.221),clamp(feather+.06+.57*hair,0.,1.))*light;
    }
    if(gsBrush.z<2.5){
      float sheen=gsBrush.w>0.?gsGlow(y-.46,.23):gsGlow(y-.81,.095);
      vec3 lid=base*vec3(.926,.883,.959)*(.893+.148*sun);
      if(gsBrush.w<0.)lid+=vec3(.062,.082,.106)*(1.-y);
      return lid+.092*sheen*(1.-x*x);
    }
    if(gsBrush.z>5.5)return base*(.88+.19*sun);
    if(gsBrush.z>4.5){
      float fall=gsBrush.w>.5?.17+.322*gsGlow(x+1.,.263):.294;
      #ifndef GS_PORTRAIT
        if(gsBrush.w>.5)base=mix(base,vec3(.285,.117,.076),.48);
      #endif
      return mix(base,vec3(.497,.238,.157),fall*pow(abs(y*2.-1.),2.))*light;
    }
    float soft=(1.-x*x)*gsGlow(y-.52,.293);
    vec3 lip=base*vec3(1.,.957,1.082)*(.802+.247*sun);
    float lines=texture2D(gsSwatch,vec2(.414*x+.013*y,y*.284)).g-.5;
    lip*=1.+.147*lines;
    if(gsBrush.w<0.){
      lip+=vec3(.113,.091,.086)*soft*gsGlow(x+.092,.549);
      lip+=vec3(.168,.122,.131)*gsGlow(y-.64,.141)*gsGlow(x+.186,.34)*max(0.,.591+3.412*lines);
    }else{
      lip+=vec3(.119,.103,.072)*gsGlow(y-.929,.126)*gsGlow(x+.269,.402);
    }
    return lip;
  }
  vec3 gsHair(vec3 base,vec3 original,vec3 n,float sun,float edge){
    bool card=gsBrush.z>=3.;
    float drape=gsLong(gsBrush)?1.:0.;
    float cap=gsScalp(gsBrush)||drape>.5?smoothstep(.296,.604,gsLocal.y):0.;
    // 양갈래는 좌우가 서로 반대로 빗겨도 뒤 가르마를 가로지르는 광택은 한 띠로 이어진다.
    if(gsBrush.w< -1.5&&gsBrush.x>.05)cap=max(cap,1.-smoothstep(-.594,-.113,gsLocal.z));
    float crown=cap*smoothstep(.653,.829,gsLocal.y);
    vec2 uv=gsBrush.z>.5?gsBrush.xy:vec2(gsLocal.x*.84,gsLocal.y);
    vec2 sideburn=uv;
    float fringe=0.;
    if(gsBrush.w< -1.5){
      // 머리끈을 향한 구면 좌표를 픽셀에서 구해 정점이 성긴 뒷머리에도 결이 꺾이지 않는다.
      float part=.031*sin(14.*gsLocal.y+.6)*(1.-smoothstep(.12,.59,abs(gsLocal.x)));
      vec3 p=normalize(vec3(gsBrush.x>.05?abs(gsLocal.x+part):gsLocal.x,(gsLocal.y-.478)*1.8726,gsLocal.z+.067));
      vec3 tie=normalize(vec3(gsBrush.xy,gsBrush.w+2.));
      vec3 side=normalize(cross(tie,vec3(.002,1.,0.)));
      float angle=atan(dot(p,cross(tie,side)),dot(p,side)+.00001);
      uv=vec2(.939*angle,1.-dot(p,tie));
      uv.x+=.041*sin(5.*uv.y+angle*3.)*smoothstep(.01,.672,uv.y);
      // 앞머리 아래로 드러난 관자놀이의 결은 귀를 지나며 서서히 묶음 방향으로 돌아간다.
      float frame=atan(abs(gsLocal.x),gsLocal.z+.067);
      float root=gsLocal.y;
      sideburn=vec2(.686*frame+.149*root*root+.013*sin(4.*root+frame*3.),root);
      fringe=1.-smoothstep(.919,1.646,frame+.14*root);
    }
    // 큰 다발을 따라가는 색의 층, 중간 크기의 다발과 그 사이를 헤집고 나오는 가는 결.
    float bend=.0048*sin(uv.x*16.8+uv.y*5.18)+.0015*sin(uv.y*12.42+uv.x*41.);
    uv.x+=card?.44*bend:bend;
    float fiber=texture2D(gsSwatch,uv*vec2(1.54,.39)).g-.5;
    float lock=texture2D(gsSwatch,uv*vec2(.316,.594)).g-.5;
    if(gsBrush.w< -1.5){
      fiber=mix(fiber,texture2D(gsSwatch,sideburn*vec2(1.54,.39)).g-.5,fringe);
      lock=mix(lock,texture2D(gsSwatch,sideburn*vec2(.316,.594)).g-.5,fringe);
    }
    // 가마 주변에서는 다발별 UV를 같은 각도장에 겹쳐 가르마로 모인다.
    float turn=atan(gsLocal.x-.058,gsLocal.z+.141)+.396*(1.-gsLocal.y);
    vec2 roots=vec2(turn*.47746+.041*sin(turn*3.+gsLocal.y*6.),gsLocal.y*.48);
    float fleck=texture2D(gsSwatch,roots).g-.5;
    // 긴 머리는 두피와 등판의 서로 다른 전개도가 만난다. 뒷머리 아래에서는
    // 동일한 가로 좌표를 사용해 정수리의 결이 어깨를 지나 끝까지 이어지게 한다.
    float backFlow=0.;
    if(drape>.5){
      float spread=smoothstep(.438,.936,gsLocal.y);
      float course=gsLocal.x*(1.+.612*spread)+.034*sin(gsLocal.x*5.+gsLocal.y*3.2)+.029*sin(3.28*gsLocal.y);
      vec2 strand=vec2(.947*course,.53*gsLocal.y);
      backFlow=(1.-smoothstep(-.63,-.21,gsLocal.z))*(1.-smoothstep(.61,.86,gsLocal.y));
      backFlow*=1.-smoothstep(.735,1.063,abs(gsLocal.x));
      fiber=mix(fiber,texture2D(gsSwatch,strand).g-.5,backFlow);
      lock=mix(lock,texture2D(gsSwatch,strand*vec2(.49,1.04)).g-.5,backFlow);
    }
    fiber=mix(fiber,fleck,crown);
    lock*=1.-.81*crown;
    float grain=1.044*fiber+.509*lock+.174*fleck*cap;
    // 실제로 빗은 방향을 따라 두 반사 띠가 나란히 흐른다. 끝에서 색을 빼고
    // 빛이 통과하는 바깥쪽 머리에는 따뜻한 색을 남긴다.
    vec3 axis=normalize(gsTangent+vec3(.00001));
    vec3 H=normalize(vec3(-.395,.438,.808));
    float tilt=dot(n,H);
    float tangent=dot(axis,H)*sign(axis.y+.00001);
    float line=mix(tangent,(H.y-n.y*max(.5,tilt))*1.18,cap*.947);
    line=mix(line,.388+.157*tangent,drape*(1.-cap)*.827);
    float mask=smoothstep(-.13,.93,tilt)*smoothstep(.035,.52,n.z);
    float ridge=mix(card?1.-abs(gsBrush.w):max(0.,gsBrush.w),.731,max(cap,backFlow*.82));
    float shift=.084*fiber+.103*lock+.041*fleck*cap;
    float silk=gsGlow(line-.106*tilt+shift,.124);
    float silk2=gsGlow(line+.193*tilt+.59*shift,.268);
    float rim=pow(edge,2.8)*smoothstep(-.52,.54,n.y+.31*n.x)*(1.-.59*drape);
    float fall=.38+.822*smoothstep(-.48,.92,sun)+.072*n.y;
    vec3 diffuse=mix(base*fall,original,.172);
    vec3 pigment=mix(vec3(.054,.065,.099),vec3(.153,.105,.073),smoothstep(-.029,.09,base.r-base.b));
    float brightness=clamp(.556+dot(base,vec3(.26,.51,.23))*1.43,.55,1.09);
    vec3 colour=diffuse*(1.+grain*.978)*(.849+.165*ridge);
    vec3 reflection=mix(pigment,vec3(.206,.204,.226),.421);
    float shine=mask*(.69*silk+.317*silk2+.162*max(0.,tilt))*(.9+.33*ridge)*(1.-.249*cap);
    colour+=reflection*brightness*shine*max(.18,1.+1.54*grain);
    colour+=(pigment+.062*base)*rim*(.59+.71*brightness)*(1.+grain);
    #ifdef GS_PORTRAIT
      float narrow=texture2D(gsSwatch,uv*vec2(2.71,.791)).g-.5;
      float fine=texture2D(gsSwatch,vec2(uv.x*1.89,.17+.032*uv.y)).b-.5;
      float breakup=(1.014*narrow+.496*fine)*(1.-.83*crown)*(1.-.65*backFlow)*(1.-.94*fringe);
      colour*=1.+breakup*(.78+.493*silk);
      colour+=reflection*gsGlow(line-.14*tilt+shift+.134*fine,.059)*(.26+breakup)*mask*(1.-.704*cap);
      if(card)colour*=mix(.936+.073*gsBrush.y,1.,backFlow);
    #endif
    float value=smoothstep(.072,.453,dot(base,vec3(.33,.42,.25)));
    colour*=1.-value*vec3(.15,.105,.032);
    if(gsScalp(gsBrush)){
      float root=gsGlow(gsLocal.y-.87,.072);
      colour*=1.-(.14+.167*value)*root;
    }
    // 귀 둘레와 단발 안쪽은 바깥 다발에 가려지는 그늘이다. 단면을 따라 밝은 띠를 내지 않는다.
    if(gsBrush.z<1.5&&abs(gsBrush.w+.75)<.02){
      colour=base*(.57+.34*gsBrush.y+.19*sun)*(1.+.67*grain);
    }
    return max(vec3(.001),colour);
  }
  vec3 gsFabric(vec3 base,vec3 original,vec3 n,float daylight,float edge){
    vec2 thread=gsLocal.xy;
    // 교실에서는 기존 한 번의 샘플만 사용하고 원단별 결 방향은 유지한다.
    if(gsBrush.z>.5&&gsBrush.w> -5.)thread=gsBrush.xy;
    if(vFinish<.5&&gsBrush.w< -5.5)thread=gsTangent.xy*vec2(.56,.115);
    vec4 paper=texture2D(gsSwatch,thread*6.84);
    float cloth=paper.r-.5;
    // 치마의 양면은 겉으로 향하는 법선을 공유한다. 안감에는 겉감 테두리의
    // 흰 반사광이나 금색 자수를 넣지 않고 선택한 색과 직물 결만 남긴다.
    if(vFinish<.5&&gsBrush.w< -5.5&&n.z<=.035){
      return gsBrush.rgb*(.19+.085*daylight+.042*cloth);
    }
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
  if(studio){
    // 얼굴과 안쪽 머리를 먼저 그린 같은 메시 위에 잔머리만 부드럽게 포갠다.
    // MSAA의 샘플 마스크와 알파를 이중으로 적용하지 않는다.
    mat.blending=CustomBlending
    mat.blendSrc=OneFactor
    mat.blendDst=OneMinusSrcAlphaFactor
  }
  mat.name=studio?'학생 확대 셰이딩':'학생 공용 셰이딩'
  mat.customProgramCacheKey=()=>studio?'gs2-student-portrait-weave7':'gs2-student-fabric-weave6'
  mat.onBeforeCompile=shader=>{
    shader.uniforms.gsSwatch={value:swatch}
    if(studio){
      shader.uniforms.gsDepth=depthMap
      shader.uniforms.gsLens=lens
    }
    shader.vertexShader='attribute float finishType; attribute vec4 brush; attribute vec3 hairFlow;'+varyings+shader.vertexShader
      .replace('#include <skinbase_vertex>',`
        vFinish=finishType;
        gsBrush=brush;
        gsLocal=position;
        mat4 joint=getBoneMatrix(skinIndex.x);
        if(skinWeight.y>0.)joint=joint*skinWeight.x+getBoneMatrix(skinIndex.y)*skinWeight.y;
        joint=bindMatrixInverse*joint;
      `)
      .replace('#include <skinnormal_vertex>',`
        mat3 axes=mat3(joint);
        vec3 sq=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
        // 두피와 그 위의 가닥을 같은 타원체에 빗는다. 묶음·등에 늘어진 머리에는 적용하지 않는다.
        if(finishType==3.&&(gsScalp(brush)||gsLong(brush))){
          vec3 dome=normalize(vec3(position.x*1.11,(position.y-.478)*4.52,
            (position.z+.037-.146*smoothstep(.573,.913,position.y))*(1.+.63*smoothstep(.084,.447,-position.z))));
          float blend=brush.z>=3.?.677:brush.z>1.5?.405:.139;
          if(brush.w< -1.5&&brush.x>.05)blend=mix(.958,blend,smoothstep(-.615,-.174,position.z));
          if(gsLong(brush)){
            float fall=smoothstep(.211,.531,position.y);
            dome=normalize(mix(vec3(.67*position.x,-.09,position.z),dome,fall));
            blend=mix(.75,.974,smoothstep(.092,.386,position.y));
          }
          objectNormal=normalize(mix(objectNormal,dome,blend+(.969-blend)*smoothstep(.459,.782,position.y)));
        }
        // 웃을 때만 열리는 치아·혀의 면은 중립 자세에서 넓이가 0이다.
        // 최초 법선이 없는 곳만 전방을 쓰면 검게 깨지지 않는다.
        if(finishType==2.&&dot(objectNormal,objectNormal)<.000001)objectNormal=vec3(0.,0.,1.);
        gsTangent=mat3(modelViewMatrix)*axes*hairFlow;
        if(finishType==0.&&brush.w< -5.5)gsTangent=hairFlow;
        if(finishType==3.&&brush.w< -1.5){
          vec3 p=normalize(vec3(position.x,(position.y-.478)*1.8726,position.z+.067));
          vec3 tie=normalize(vec3(brush.x*sign(position.x+.00001),brush.y,brush.w+2.));
          gsTangent=mat3(modelViewMatrix)*axes*((tie-p*dot(tie,p))*vec3(1.,.534,.97));
        }
        objectNormal=axes*(objectNormal/max(sq,vec3(1e-9)));
      `)
      .replace('#include <skinning_vertex>', 'transformed=(joint*vec4(transformed,1.)).xyz;')
    // 한두 화소에 그려지는 중립 입선은 양 끝을 조금 넓히고 중앙 두께를 보존한다.
    if(!studio)shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      if(finishType==2. && brush.z==6. && brush.w>.5){
        float small=1.-smoothstep(.26,.82,abs(projectionMatrix[1][1]));
        float a=brush.x*brush.x;
        transformed.x*=1.+.18*small;
        transformed.y+=small*(.014*a+.022*(brush.y-.5)*(1.-.75*a));
      }
    `)
    shader.fragmentShader=(studio?'#define GS_PORTRAIT\n'+fringeMask:'')+varyings+paint+(studio?textile:'')+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        float coverage=1.;
        float sun=dot(normal,vec3(-.537,.528,.658));
        float edge=1.-clamp(normal.z,0.,1.);
        float daylight=smoothstep(-.37,.746,sun);
        if(vFinish>.5&&vFinish<1.5){
          outgoingLight=gsSkin(diffuseColor.rgb,outgoingLight,normal,sun,edge);
        }else if(vFinish>1.5&&vFinish<2.5){
          outgoingLight=gsFeature(diffuseColor.rgb,normal,sun);
        }else if(vFinish>2.5&&vFinish<3.5){
          #ifdef GS_PORTRAIT
            if(gsBrush.z>=3.){
              coverage=gsFeather(gsBrush);
              if(coverage<.032)discard;
            }
          #endif
          outgoingLight=gsHair(diffuseColor.rgb,outgoingLight,normal,sun,edge);
        }else if(vFinish>4.5&&vFinish<5.5){
          outgoingLight=gsIris(diffuseColor.rgb,gsBrush,normal);
        #ifdef GS_PORTRAIT
        }else if((gsBrush.z>.5&&gsBrush.w> -5.)||(vFinish<.5&&gsBrush.w< -5.5&&normal.z>.035)){
          outgoingLight=gsTailored(diffuseColor.rgb,outgoingLight,normal,-vViewPosition);
        #endif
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
    if(studio)shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',
      '#include <colorspace_fragment>\n gl_FragColor*=coverage;')
  }
  materials.set(studio,mat)
  return mat
}
