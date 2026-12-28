import { DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshLambertMaterial, RepeatWrapping } from 'three'

// 한 장의 RGBA에 종이 섬유·고무 입자·잉크의 농도·책등 직조 무늬를 따로 담는다.
function createSurface(){
  const size=256,buf=new Uint8Array(size*size*4)
  let state=17
  const rand=()=>((state=Math.imul(1664525,state)+1013904223|0)>>>0)/4294967296
  const grain=Float32Array.from({length:size*size},rand)
  const noise=(x:number,y:number)=>grain[(x&255)+((y&255)<<8)]
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(x+y*size)*4
    let fibre=0
    for(let k=-4;k<=4;k++)fibre+=noise(x+k,y+(k>>2))
    buf[i]=Math.min(255,Math.max(0,128+46*(fibre-4.5)+51*(rand()-.5)))
    buf[i+1]=Math.round(255*rand())
    buf[i+2]=Math.round(255*(noise(x+3,y)+noise(x+8,y)+noise(x+2,y+2))/3)
    buf[i+3]=Math.round(128+66*Math.sin(x*Math.PI*.5)*Math.cos(y*Math.PI*.5)+51*(rand()-.5))
  }
  const map=new DataTexture(buf,size,size)
  map.name='문구함 표면 · 종이와 고무'
  map.wrapS=map.wrapT=RepeatWrapping
  map.magFilter=LinearFilter
  map.minFilter=LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}
let materialUsers=0
let surface:DataTexture|undefined
const iris=`
  float ringLight(float p,float w){return exp(-p*p/(w*w));}
  float dotLight(vec2 p,vec2 center,float radius){
    float d=length((p-center)*vec2(1.,1.139));
    float aa=clamp(fwidth(d),.009,.28);
    return 1.-smoothstep(radius-aa,radius+aa,d);
  }
  vec3 irisColour(vec3 ink,vec2 p){
    float r=length(p);
    vec3 edge=vec3(.012,.009,.034);
    float light=1.-smoothstep(-.69,.38,p.y);
    vec3 hue=mix(edge,ink*1.147,light);
    float rays=texture2D(map,vec2(atan(p.y,p.x+.00001)*.15916,r*.147)).r;
    hue*=.819+.347*rays;
    hue+=(ink*.827+vec3(.27,.16,.093))*light*ringLight(r-.721,.166);
    hue=mix(hue,edge,smoothstep(.76,.949,r));
    hue=mix(hue,edge*.684,dotLight(p,vec2(.011,.093),.612));
    hue+=vec3(.087,.093,.174)*ringLight(p.y-.473+.272*p.x*p.x,.232)*(1.-smoothstep(.489,1.,r));
    float gleam=dotLight(p,vec2(-.348,.394),.243)+dotLight(p,vec2(-.059,.581),.079);
    gleam+=dotLight(p,vec2(.398,-.353),.108)*.873;
    return mix(hue,vec3(1.,1.,.99),clamp(gleam,0.,1.));
  }
`

// 한 관절에 매인 부품별 법선은 비균일 스케일을 보정한다. 광택은 모든 종류가 공유한다.
export function stationery(){
  const mat=new MeshLambertMaterial({vertexColors:true,map:surface??=createSurface()})
  materialUsers++
  mat.addEventListener('dispose',()=>{if(--materialUsers===0)surface?.dispose()})
  mat.name='문구함 · 색칠과 재질'
  const hit={value:0},warning={value:0}
  mat.customProgramCacheKey=()=>'gs2-stationery-1'
  mat.onBeforeCompile=s=>{
    s.uniforms.gsHit=hit
    s.uniforms.gsWarning=warning
    const varying='varying float surfaceKind; varying vec3 localP; varying vec2 eyeUv;\n'
    s.vertexShader='attribute float finishType; attribute vec4 brush;'+varying+s.vertexShader
      .replace('#include <skinbase_vertex>',`
        surfaceKind=finishType;
        localP=position;
        eyeUv=brush.xy;
        mat4 part=bindMatrixInverse*getBoneMatrix(skinIndex.x);
      `)
      .replace('#include <skinnormal_vertex>',`
        mat3 axes=mat3(part);
        vec3 sq=vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2]));
        objectNormal=axes*(objectNormal/max(sq,vec3(1e-9)));
      `)
      .replace('#include <skinning_vertex>','transformed=(part*vec4(transformed,1.)).xyz;')
    s.fragmentShader='uniform float gsHit; uniform float gsWarning;'+varying+s.fragmentShader
      .replace('#include <map_fragment>','')
      .replace('void main() {',iris+'\nvoid main() {')
      .replace('#include <opaque_fragment>',`
        vec3 base=diffuseColor.rgb;
        float sun=smoothstep(-.36,.61,dot(normal,vec3(-.51,.586,.61)));
        float edge=1.-clamp(normal.z,0.,1.);
        float rim=edge*edge*smoothstep(-.53,.411,normal.y);
        float gloss=max(0.,dot(normal,vec3(-.361,.521,.773)));
        vec3 tint=base*mix(vec3(.461,.466,.671),vec3(1.153,1.139,1.092),sun);
        vec3 colour=mix(outgoingLight,tint,.691)*(.764+.236*smoothstep(.0,.48,normal.z));
        vec2 sheet=vec2(localP.x+.676*localP.z,localP.y-.471*localP.z);
        vec4 fiber=texture2D(map,sheet*3.39)-.5;
        if(abs(surfaceKind-9.)<.4){
          colour=irisColour(base,eyeUv);
        }else if(abs(surfaceKind-2.)<.4){
          colour=base;
        }else if(abs(surfaceKind-4.)<.4){
          colour*=.813+.297*smoothstep(-.315,.106,normal.y)+.19*fiber.r;
          colour+=vec3(.73,.658,.51)*(pow(gloss,35.)+.277*pow(gloss,8.));
          colour+=vec3(.265,.247,.223)*rim;
          colour+=vec3(.24,.182,.116)*ringLight(normal.y+.289,.122);
        }else if(abs(surfaceKind-5.)<.4){
          float light=pow(gloss,53.);
          float band=normal.x+.288*normal.y;
          float streak=ringLight(band+.519,.087)*smoothstep(.02,.33,normal.y);
          float edgeGlint=ringLight(band-.72,.096)*smoothstep(-.7,.194,normal.y);
          colour=mix(colour,vec3(.291,.779,.962),.641*rim);
          colour+=vec3(.689,.839,.999)*(.907*light+.42*streak+.311*edgeGlint);
        }else{
          colour+=vec3(.051,.067,.088)*rim;
          if(surfaceKind<.5)colour*=1.+.209*fiber.g+.111*fiber.b;
          else if(surfaceKind<1.5)colour*=1.+.176*fiber.r+.162*fiber.b;
          else if(surfaceKind<3.5)colour*=1.+.27*fiber.a+.171*fiber.r;
          else colour+=vec3(.137,.126,.099)*pow(gloss,33.);
          if(surfaceKind>9.5)colour+=vec3(.491,.347,.206)*pow(gloss,61.);
        }
        colour+=gsWarning*(.161+.289*rim)*vec3(1.,.27,.014);
        outgoingLight=mix(colour,vec3(1.,.794,.521),gsHit*.807);
        #include <opaque_fragment>
      `)
  }
  return {mat,hit,warning}
}
