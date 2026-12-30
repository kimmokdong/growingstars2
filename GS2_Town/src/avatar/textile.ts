import * as w from './weave.ts'

// 확대 화면 전용. 옷본에서 펼친 좌표와 솔기까지의 거리는 미터 단위다.
// 높이장의 화면 미분을 시점 공간에 투영해서 굽은 면과 움직이는 관절에서도 광원이 이어진다.
export const textile=`
#ifdef GS_PORTRAIT
float gsPleat(float d,float width){
  float u=d/width;
  return exp(-u*u);
}
// 당기는 방향의 넓은 능선과 접힌 곳의 짧은 골을 한 쌍씩 놓는다.
float gsTuck(float d,float r){
  return gsPleat(d,r)-.72*gsPleat(d+r*1.24,r*.59);
}
float gsSew(float x,float along,float w){
  float dash=abs(fract(along*101.)-.5);
  float aa=min(.24,fwidth(along)*53.);
  return gsPleat(x,w)*(1.-smoothstep(.32-aa,.34+aa,dash));
}
vec3 gsRelief(vec3 p,vec3 n,float height){
  vec3 r=cross(dFdy(p),n),s=cross(n,dFdx(p));
  float det=dot(dFdx(p),r);
  vec3 slope=(r*dFdx(height)+s*dFdy(height))*sign(det)/max(abs(det),1e-10);
  return normalize(n-slope*min(1.,.64/max(.001,length(slope))));
}
vec3 gsTailored(vec3 base,vec3 lit,vec3 n,vec3 p){
  bool skirt=gsBrush.w< -5.5;
  vec2 uv=skirt?(gsTangent.xy+vec2(0.,1.))*vec2(.56,.115):gsBrush.xy;
  float id=skirt?${w.skirt}.:gsBrush.z, y=skirt?uv.y:gsBrush.w, u=uv.x, a=abs(u);
  bool wool=id<1.5, leather=id>1.5&&id<2.5, rib=id>2.5&&id<3.5;
  bool jersey=abs(id-4.)<.5||abs(id-7.)<.5;
  bool denim=id>4.5&&id<8.5&&!jersey;
  bool fleece=abs(id-${w.fleece}.)<.5||abs(id-${w.jogger}.)<.5||abs(id-${w.hood}.)<.5;
  bool knit=abs(id-${w.diamond}.)<.5, cotton=abs(id-${w.cotton}.)<.5;
  bool nylon=abs(id-${w.nylon}.)<.5, duck=abs(id-${w.canvas}.)<.5;
  bool plush=abs(id-${w.fur}.)<.5, velvet=abs(id-${w.velvet}.)<.5, felt=abs(id-${w.felt}.)<.5;
  bool plate=abs(id-${w.steel}.)<.5, braid=abs(id-${w.braid}.)<.5;
  bool band=abs(id-${w.strap}.)<.5, mesh=abs(id-${w.mesh}.)<.5;
  bool shoe=abs(id-${w.rubber}.)<.5||abs(id-${w.soles}.)<.5;
  bool work=abs(id-${w.overall}.)<.5||abs(id-${w.twill}.)<.5;
  bool pad=abs(id-${w.padding}.)<.5;
  bool cord=abs(id-${w.cord}.)<.5;
  bool sleeve=leather;
  leather=leather||abs(id-${w.leather}.)<.5;
  rib=rib||abs(id-${w.sock}.)<.5;
  // 모직은 보풀과 엇갈린 날실, 면은 좁은 V자 고리, 데님은 사선 능직이다.
  float scale=wool?5.3:leather?8.1:rib?3.5:jersey?6.35:fleece?4.15:duck?3.63:felt?4.6:
    plush?2.77:mesh?3.04:cotton?7.62:nylon?9.2:velvet?6.7:5.8;
  // 통 둘레 0.504m에 걸쳐 날실과 색 얼룩이 정수 번 감겨 등 쪽 두 UV가 일치한다.
  bool tube=denim&&id<6.5;
  float lap=u/.504;
  vec4 yarn=texture2D(gsSwatch,vec2(tube?3.*lap:u*scale,uv.y*scale))-.5;
  float speck=texture2D(gsSwatch,vec2(tube?lap:u*1.73,uv.y*1.73)).b-.5;
  float stepSize=max(length(dFdx(uv)),length(dFdy(uv)));
  float fine=1.-smoothstep(.0016,.0047,stepSize);
  float diagonal=cos((tube?99.*6.2831853*lap:1230.*u)-885.6*uv.y+.45*yarn.b);
  float ribs=cos(u*872.665);
  float grain=wool?.69*yarn.b+.53*yarn.r+.21*speck:leather?.31*yarn.b+.16*speck:
    rib?.38*ribs*fine+.4*yarn.r:jersey?.84*yarn.r+.39*yarn.b+.18*speck:
    .28*diagonal*fine+.36*yarn.r+.41*yarn.b+.12*speck;
  float groove=0.,stitch=0.,wear=0.,fold=0.;
  float warp=uv.y;
  if(id>8.5||skirt){
    vec2 grid=fract(vec2(u*18.+warp*14.,u*18.-warp*14.))-.5;
    float quilt=gsPleat(min(abs(grid.x),abs(grid.y)),.057);
    if(fleece||felt||plush||velvet){
      grain=(plush?1.26:.76)*yarn.b+.37*yarn.r+.51*speck;
      if(plush)grain+=.26*cos(1150.*u+13.*yarn.b+36.*warp)*fine;
      if(velvet)grain+=.14*sin(393.*u+.71*yarn.b)*fine;
      if(abs(id-${w.hood}.)<.5){
        groove=gsPleat(warp-.148,.003)+.32*gsPleat(warp-.173,.004);
        stitch=gsSew(warp-.155,u,.0011);
        fold=.67*sin(126.*warp+3.7*sin(26.*u))*gsPleat(warp-.169,.055);
      }
    }else if(knit||pad){
      // 마름모 짜임은 솟게, 안감 누비는 눌리게 한다.
      grain=.58*yarn.r+.27*yarn.b+.19*cos(617.*u+1.9*cos(470.*warp))*fine;
      fold=(knit?1.44:-.8)*quilt;
      groove=(knit?.33:.7)*gsPleat(min(abs(grid.x),abs(grid.y))-.085,.029);
      stitch=.74*quilt*gsSew(0.,warp,.001);
    }else if(duck||cotton||skirt){
      grain=(duck?.94:.57)*yarn.r+(skirt?.67:.29)*yarn.b+.22*speck;
      if(skirt){
        float pressed=cos(56.1*u);
        fold+=.58*pressed*(1.-smoothstep(.093,.23,warp));
        groove=.52*gsPleat(warp-.012,.0024);
        stitch=gsSew(warp-.018,u,.0011);
      }
    }else if(nylon){
      grain=.28*yarn.r+.16*yarn.b;
      if(abs(warp-y)<.031&&y>.055&&y<.43){
        float seam=min(abs(y-.12),min(abs(y-.221),abs(y-.316)));
        groove=gsPleat(seam,.003);
        stitch=gsSew(seam-.003,u,.001);
        fold=.51*sin(571.*u+50.*y)*gsPleat(seam,.013);
      }
    }else if(plate||braid){
      grain=plate?.52*(texture2D(gsSwatch,uv*vec2(.45,10.)).r-.5)+.14*yarn.b:.47*diagonal*fine;
      groove=.73*gsPleat(y-.04,.032);
      wear=.21*gsPleat(y-.92,.063);
    }else if(work){
      if(abs(id-${w.twill}.)<.5){
        float crease=warp-.052-.022*cos(u*47.);
        fold=.7*gsTuck(crease,.016)*gsPleat(a-.099,.091);
        groove=.61*gsPleat(warp-.016,.0024);
      }else{
        groove=.38*gsPleat(warp-.006,.002);
      }
      stitch=gsSew(warp-.009,u,.001);
    }else if(band||cord){
      grain=(cord?.48*cos(1834.*u+666.*warp):.36*cos(1640.*u))*fine+.58*yarn.r;
      if(band)stitch=gsSew(a-.017,warp,.0011);
    }else if(mesh){
      grain=.71*yarn.b+.23*yarn.r-.52*max(0.,cos(821.*u)*cos(768.*warp))*fine;
      stitch=.53*gsSew(a-.058,warp,.00091);
    }else if(shoe){
      grain=.21*yarn.b;
      if(id>30.)grain+=.32*cos(349.*u)*gsPleat(y-.21,.24);
    }
  }
  if(denim){
    if(id<6.5){
      float seam=u-.122;
      groove=gsPleat(seam,.0031)+.54*gsPleat(u+.122,.0027);
      stitch=gsSew(abs(seam)-.0044,uv.y,.00093);
      wear=.26*gsPleat(seam,.011);
      float knee=gsPleat(uv.y,.063);
      wear+=.211*knee*gsPleat(u,.067);
      float theta=6.2831853*lap;
      float side=sin(theta),face=cos(theta);
      float rear=smoothstep(.18,.95,-face);
      float dart=warp-.014+.029*side+.014*face;
      fold=1.48*gsTuck(dart,.016)*gsPleat(u-.044,.069);
      fold+=1.04*gsTuck(warp+.044-.037*side,.011)*gsPleat(u+.057,.042);
      fold+=rear*(1.42*gsTuck(warp+.021+.025*side,.013)
        +.85*gsTuck(warp-.027-.015*side,.009)*gsPleat(side-.28,.53));
      if(id<5.5){
        wear+=.12*gsPleat(y-.202,.019);
      }else{
        float cuff=1.-smoothstep(.058,.069,y);
        float tuck=y-.107+.021*side-.013*face;
        fold=fold*(1.-cuff)+1.34*gsTuck(tuck,.016)*gsPleat(side+.24,.82)*smoothstep(.035,.091,-warp);
        groove+=.68*gsPleat(y-.055,.0023);
        wear+=.27*gsPleat(y-.053,.012)+.23*gsPleat(y-.02,.009);
        stitch+=gsSew(y-.048,lap*51./101.,.001);
      }
    }else if(y>.45){
      float d=min(.046-a,min(uv.y,.089-uv.y));
      groove=gsPleat(d,.002)+.53*gsPleat(uv.y-.074,.002);
      stitch=gsSew(d-.004,a+uv.y,.001)+gsSew(uv.y-.079,u,.001);
      wear=.29*gsPleat(d,.008);
    }else if(y>.15){
      stitch=gsSew(abs(u-.008)-.005,uv.y,.00094);
      wear=.23;
    }
  }else if(wool||abs(id-4.)<.5||((fleece||cotton||duck||felt||velvet)&&y>.035&&y<.467&&abs(id-${w.hood}.)>.5)){
    float offset=y-.093+.015*sin(u*32.)+.007*sin(61.*u+1.2);
    float under=y-.282-.043*cos(21.*u);
    fold=.93*gsPleat(offset,.034)*sin(121.*offset)+
      1.2*gsPleat(under,.049)*gsPleat(a-.201,.073)*sin(123.*under);
    groove=gsPleat(a-.231,.0026);
    stitch=.62*gsSew(a-.226,uv.y,.001);
    if(jersey){
      float drape=y-.212-.69*a+.009*cos(u*41.);
      fold+=1.37*gsPleat(drape,.045)*gsPleat(a-.105,.078)*sin(109.*drape);
      fold+=.93*sin(132.*offset+2.2)*gsPleat(offset-.024,.042);
      groove+=.52*gsPleat(y-.023,.002);
      stitch+=gsSew(abs(y-.017)-.0025,u,.00087);
    }
  }else if(sleeve||jersey){
    float offset=y+.022*sin(32.*u+.41);
    if(sleeve){
      fold=1.32*gsTuck(y+.38*u-.009,.017)*gsPleat(u+.024,.063);
      fold+=.74*gsTuck(offset+.036,.012)*gsPleat(u-.067,.048);
      fold+=.94*gsTuck(y+.112-.022*cos(24.*u),.016)*gsPleat(u+.049,.072);
    }else{
      groove=gsPleat(y-.022,.0019);
      stitch=gsSew(abs(y-.017)-.0027,u,.00096);
    }
    float inset=a-.143+.016*smoothstep(.081,.202,y);
    groove+=gsPleat(inset,.0022);
    stitch+=.72*gsSew(inset-.004,uv.y,.00091);
  }
  stitch*=1.-smoothstep(.0014,.0039,stepSize);
  float h=(rib?.00056:leather?.00016:jersey?.00065:plush?.00079:mesh?.00056:.00037)*grain+
    (jersey?.00121:.00101)*fold-.00061*groove+.00039*stitch;
  vec3 m=gsRelief(p,n,h);
  float key=dot(m,vec3(-.537,.528,.658));
  float sun=smoothstep(-.53,.89,key);
  float rim=pow(1.-clamp(m.z,0.,1.),2.);
  vec3 dye=base*(1.+wear)+wear*vec3(.037,.045,.052);
  vec3 col=mix(lit,dye*mix(vec3(.385,.405,.487),vec3(1.15,1.14,1.103),sun),.76);
  col*=.92+.107*key+.124*sun;
  col*=1.+(wool?.47:leather?.22:rib?.43:jersey?.475:plush?.61:.44)*grain+.097*fold-.34*groove;
  if(jersey)col*=.837;
  if(sleeve)col*=vec3(.97,.99,1.033);
  vec3 thread=denim?vec3(.77,.481,.227):min(vec3(1.),base*1.56+.07);
  col=mix(col,thread*(.55+.6*sun),stitch*(denim?.79:.53));
  float nap=plush?.258:velvet?.184:fleece?.107:wool||felt?.108:leather||plate||shoe?.014:rib?.066:jersey?.062:.051;
  float gloss=max(0.,dot(m,normalize(vec3(-.37,.51,.858))));
  float shine=plate?.47:braid?.32:nylon?.119:shoe?.074:leather?.085:denim?.036:wool?.013:rib?.029:.021;
  if(velvet)col*=.78+.26*smoothstep(-.32,.51,m.y);
  if(plate||braid)col*=.79+.44*smoothstep(-.11,.06,m.y)+.29*rim;
  col+=vec3(.99,.985,1.)*(nap*rim*(.85+grain)+shine*pow(gloss,plate?37.:leather||nylon?24.:9.));
  // 밝은 소매의 유광 부분이 흰색으로 날아가지 않도록 하이라이트만 부드럽게 압축한다.
  float peak=max(col.r,max(col.g,col.b));
  col/=1.+(leather?.61:.42)*max(0.,peak-.632);
  return col;
}
#endif
`
