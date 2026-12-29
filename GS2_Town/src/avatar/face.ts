import { eyeColors, pigment, skinTone, type Expression, type Look } from './options.ts'
import { EYE, INK, SKIN, Tailor, mixTone, tone, type XYZ } from './shape.ts'

const tau=2*Math.PI
const sq=(n:number)=>n*n
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x))
const ease=(t:number)=>t*t*(3-2*t)
type Contour = [y:number,rx:number,rz:number,center:number]

// 턱끝부터 관자놀이까지 한 줄씩 폭을 정한다. 광대 아래가 잘록하게 꺾이지 않도록
// 입 양옆의 볼륨을 남기고 눈높이까지 완만하게 넓힌다.
const chinY=.011, faceHeight=.966-chinY
// 저사양의 한정된 단면을 턱과 입, 코끝에 먼저 배치한다.
const liteHeights=[chinY,.053,.095,.144,.208,.253,.34,.435,.54,.675,.824,.966]
const outlines=[
  // 턱끝  턱밑  턱선  입 아래  입가   볼    광대   눈가   관자놀이
  [.082,.186,.304,.446,.555,.632,.682,.722,.758], // 달걀형
  [.092,.214,.346,.492,.607,.676,.713,.745,.774], // 동그란형
  [.073,.151,.256,.386,.495,.581,.644,.696,.742], // 갸름한형
  [.074,.165,.278,.417,.542,.638,.692,.717,.753], // 복숭아형
  [.075,.165,.281,.448,.576,.642,.673,.712,.753], // 부드러운 턱선
  [.088,.201,.327,.48,.607,.693,.719,.729,.762],  // 통통한 볼
]
function profile(kind:number,girl:boolean) {
  const w=outlines[kind]??outlines[0]
  const shape: Contour[] = [
    [chinY,w[0],.089,.463],
    [.02,w[1],.187,.505],
    [.045,w[2],.318,.452],
    [.085,w[3],.469,.319],
    [.144,w[4],.599,.218],
    [.217,w[5],.718,.124],
    [.308,w[6],.774,.093],
    [.411,w[7],.789,.072],
    [.528,w[8],.79,.055],
    [.639,.808,.786,.032],[.776,.719,.69,.009],[.916,.413,.461,-.039],[.966,.035,.035,-.053],
  ]
  function ring(y:number) {
    let k=0
    while(k<shape.length-2 && y>shape[k+1][0]) k++
    const a=shape[Math.max(0,k-1)],b=shape[k],c=shape[k+1],d=shape[Math.min(shape.length-1,k+2)]
    const dy=c[0]-b[0],t=clamp((y-b[0])/dy),t2=t*t
    const value=(i:number)=>b[i]+(c[i]-b[i])*ease(t)
      + (c[i]-a[i])*(t2*t-2*t2+t)*dy/(c[0]-a[0])
      + (d[i]-b[i])*(t2*t-t2)*dy/(d[0]-b[0])
    const jaw=(girl?-.011:.006)*Math.exp(-sq((y-.091)/.151))
    return [value(1)+jaw,value(2),value(3)+.029*Math.exp(-sq((y-.118)/.144))]
  }
  return ring
}

interface Features { open:number; gaze:number; smile:number; focus:number; joy:number }
const poseValues: Record<Expression,[number,number,number]> = {
  neutral:[0,0,0], smile:[1,0,0], focus:[0,1,0], joy:[1,0,1]
}

export function makeFace(t: Tailor, look: Look) {
  const skin=skinTone, hair=pigment('hairColor',look.hairColor), iris=eyeColors[look.eyeColor]
  const edge=mixTone('#2b1c2b',hair,.106)
  const girl=look.type===1
  const blush=mixTone(skin,'#ff7185',girl?.347:.245)
  const brow=mixTone(tone(hair,.396),'#452635',.311)
  const ring=profile(look.face,girl)
  const lite=t.low
  const length=[.132,.165,.123,.104][look.nose]
  const bulge=(x:number,y:number)=> {
    const side=Math.abs(x)
    const arch=[.017,.041,.014,.009][look.nose]*Math.exp(-sq(x/.105)-sq((y-.325)/length))
    const tip=[.046,.069,.062,.032][look.nose]*Math.exp(-sq(x/(look.nose===2?.14:.087))-sq((y-.243)/.038))
    const wings=.008*Math.exp(-sq((side-.075)/.061)-sq((y-.229)/.031))
    const socket=-.004*Math.exp(-sq((side-.32)/.217)-sq((y-.413)/.057))
    const ridge=.004*Math.exp(-sq((side-.336)/.225)-sq((y-.491)/.044))
    const cheek=.018*Math.exp(-sq((side-.398)/.242)-sq((y-.225)/.113))
    const chin=.006*Math.exp(-sq(x/.275)-sq((y-.041)/.044))
    const upper=.01*Math.exp(-sq(x/.212)-sq((y-.168)/.025))
    const lower=.009*Math.exp(-sq(x/.185)-sq((y-.134)/.024))
    const dimple=-.006*Math.exp(-sq((side-.195)/.069)-sq((y-.176)/.029))
    return arch+tip+wings+socket+ridge+cheek+chin+upper+lower+dimple
  }
  const segments=lite?20:t.studio?80:40,rows=lite?liteHeights.length-1:t.studio?42:23
  const stride=(segments+1)*2
  const contour=new Float32Array(stride*(rows+1))
  // 단면 곡률과 각도를 행·열마다 한 번만 계산한다. 그린 좌표는 피부색과 표정에서도 재사용한다.
  const latitudes=Array.from({length:rows+1},(_,i)=>{
    const v=i/rows,y=lite?liteHeights[i]:chinY+faceHeight*v*(.68+.32*v)
    const [width,depth,z]=ring(y)
    return {width,depth,z,y}
  })
  const longitudes=Array.from({length:segments+1},(_,i)=>{
    const angle=(i/segments-.5)*tau,a=angle-.178*Math.sin(2*angle)
    return {x:Math.sin(a),z:Math.cos(a),front:ease(clamp((Math.PI*.5-Math.abs(a))/.41))}
  })
  // 얼굴을 수식으로 추정하는 대신 실제 그려진 삼각형에 표정 정점을 붙인다.
  // 좌우로 두 행 사이를 탐색하고 각 사각형의 대각선이 가르는 두 면 중 하나를 택한다.
  function surfaceZ(x:number,y:number) {
    // 실제 단면 사이의 비율로 투영해야 낮은 정밀도에서도 눈과 입이 피부에 붙는다.
    let lo=0,hi=rows
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(latitudes[mid].y<=y)lo=mid
      else hi=mid
    }
    const j=lo*stride,v=clamp((y-latitudes[lo].y)/(latitudes[hi].y-latitudes[lo].y))
    let left=segments/4,right=left*3
    while(right-left>1){
      const m=(left+right)>>1,i=j+m*2
      if(contour[i]*(1-v)+contour[i+stride]*v<=x)left=m
      else right=m
    }
    let i=j+left*2
    const diagonal=contour[i+2]*(1-v)+contour[i+stride]*v
    let z=contour[i+3]*(1-v)+contour[i+stride+1]*v
    if(x>diagonal)i+=stride
    z+=(x-diagonal)*(contour[i+3]-contour[i+1])/(contour[i+2]-contour[i])
    return z
  }
  const project=(x:number,y:number,bias=.008):XYZ=>[x,y,surfaceZ(x,y)+bias]
  const head=(u:number,v:number):XYZ=>{
    const i=Math.round(v*rows),j=Math.round(u*segments)
    const ring=latitudes[i],arc=longitudes[j],x=ring.width*arc.x
    const z=ring.z+ring.depth*arc.z+(arc.front>0?bulge(x,ring.y)*arc.front:0)
    contour[i*stride+j*2]=x
    contour[i*stride+j*2+1]=z
    return [x,ring.y,z]
  }
  t.material=SKIN
  const cheekColors=Array.from({length:21},(_,i)=>mixTone(skin,blush,i/20))
  function skinTint(u:number,v:number) {
    if(Math.abs(u-.5)>.26)return skin
    const i=Math.round(v*rows), x=contour[i*stride+Math.round(u*segments)*2],y=latitudes[i].y
    const blush=.868*Math.exp(-sq((Math.abs(x)-.438)/.224)-sq((y-.235)/.085))
    const nose=.234*Math.exp(-sq(x/.106)-sq((y-.246)/.038))
    const c=cheekColors[Math.round(20*clamp(blush+nose))]
    const mouthShadow=.046*Math.exp(-sq((Math.abs(x)-.181)/.068)-sq((y-.169)/.019))
    const lid=.122*Math.exp(-sq((Math.abs(x)-.34)/.242)-sq((y-.445)/.042))
    const nostril=.134*Math.exp(-sq(x/.088)-sq((y-.218)/.016))
    const noseLight=.099*Math.exp(-sq((x+.021)/.066)-sq((y-.263)/.026))
    const bridge=.021*Math.exp(-sq((x+.02)/.061)-sq((y-.353)/.086))
    const warm=.048*Math.exp(-sq((Math.abs(x)-.401)/.276)-sq((y-.259)/.078))
    const wave=.025*Math.cos(x*7+.31)+.011*Math.sin(x*14.7)
    const underHair=.291*ease(clamp((y-.498+wave)/.166))
    const chin=.168*ease(clamp((.062-y)/.083))
    const lowerLip=.084*Math.exp(-sq(x/.179)-sq((y-.108)/.018))
    const jaw=.039*ease(clamp((Math.abs(x)-.415)/.275))*ease(clamp((.305-y)/.177))
    return tone(c,1-.016*Math.round(62.5*(lid+nostril+underHair+chin+jaw+lowerLip+mouthShadow-noseLight-warm-bridge)))
  }
  t.surface(skinTint,segments,rows,head)
  const templeWidth=ring(.357)[0]
  for (const side of [-1,1]) {
    const x=side*templeWidth
    if(lite)t.oval(skin,[x,.357,.077],[.163,.098,.127],6,4)
    else {
      // 귓바퀴와 안쪽 주름을 같은 단면에 두어 고개를 돌려도 겹친 가장자리가 보이지 않는다.
      const earBase=side*.941,dx=Math.sin(earBase),dz=Math.cos(earBase)
      let earShade=0
      // 귀 바깥쪽에 정점을 모은 뒤 비스듬한 그릇처럼 파고 안쪽에 짧은 연골을 세운다.
      t.surface(()=>mixTone(skin,'#8a3629',earShade),t.studio?24:14,t.studio?13:10,(u,v)=>{
        const lat=(v-.5)*Math.PI,lon=(u-.5)*tau,a=lon-.421*Math.sin(lon)
        const h=Math.sin(lat),d=Math.cos(lat)
        const back=Math.sin(a)*d*side,front=Math.cos(a)*d
        const across=back-.06-.078*h,rise=h-.054
        const radius=Math.hypot(across/.729,rise/.716)
        const visible=ease(clamp(front*2.7)),bowl=1-ease(clamp((radius-.438)/.404))
        const helix=Math.exp(-sq((radius-.904)/.184))
        const fold=Math.exp(-sq((across+.064+.381*rise-.25*Math.cos(5*rise))/.124)-sq(rise/.32))
        const relief=visible*(.109*helix-.31*bowl+.177*fold)
        earShade=visible*clamp(.642*bowl+.153*Math.exp(-sq((radius-.601)/.11))-.312*fold)
        return [x+.163*(dx*(front+relief)+dz*side*back)+side*.025*h,
          .357+.098*h,.077+.127*(dz*(front+relief)-dx*side*back)]
      })
      const shadow=mixTone(skin,'#8b4144',.51)
      t.material=INK
      t.surface(shadow,8,2,(u,v)=>{
        const a=(u*2-1)
        return project(side*.018+a*.018,.228+.0031*a*side+Math.sqrt(1-a*a)*(v-.5)*.0045,.004)
      })
      if(t.studio){
        // 볼 위에만 짧고 옅은 빗금을 넣는다.
        for(const k of [-1,0,1])t.surface(mixTone(skin,'#f37870',.53),4,1,(u,v)=>{
          const a=u*2-1
          return project(side*(.449+.043*k)+a*.012,.261+.003*k+.009*a+(v-.5)*Math.sqrt(1-a*a)*.0034,.0045)
        })
      }
      t.material=SKIN
    }
  }

  const f:Features={open:1,gaze:0,smile:0,focus:0,joy:0}
  // 눈의 각 층은 얼굴 곡면을 따르며, 같은 눈꺼풀 경계로 깜빡임과 시선 이동을 제한한다.
  t.material=INK
  const steps=lite?8:t.studio?32:18
  const eyeType=look.eyes
  const w=[.225,.239,.231,.217,.229,.215][eyeType]*.957
  const h=[.075,.063,.071,.049,.065,.079][eyeType]*(girl?1.025:.97)
  for(const side of [-1,1]) {
    const centerX=side*templeWidth*.464
    const centerY=.359
    function center(u:number) {
      const tilt=([.008,.018,.015,-.005,.027,.003][eyeType]+.013*f.focus)*(1-.634*f.joy)
      return centerY+tilt*u*side+(.009+.003*f.smile+.002*f.joy)*(1-sq(u))+.009*f.smile+(.008-.015*u*u)*(1-f.open)
    }
    const spread=(u:number)=>h*Math.pow(Math.max(0,1-sq(u)),eyeType===0?.575:.643)*(1+.066*u*side)*(1-.168*f.focus-.087*f.smile-.983*f.joy)*f.open
    const round=(u:number,y:number)=>.0036+.0127*Math.max(0,1-sq(u)-sq((y-center(u))/h))
    function eyePoint(u:number,y:number,bias:number) {
      const x=centerX+w*u
      const inner=.0039*ease(clamp((.216-Math.abs(x))/.109))
      return project(x,y,round(u,y)+inner+bias)
    }
    const eyeHeight=(a:number,v:number)=>center(a)+spread(a)*(2*v-1)
    const rx=[.147,.134,.145,.129,.14,.154][eyeType]*.957,ry=[.081,.073,.082,.061,.077,.089][eyeType]*.97
    // 흰자부터 홍채 안쪽의 잔결, 반사광까지 하나의 볼록한 안구 위에 맺힌다.
    // 눈꺼풀이 닫혀도 홍채의 크기는 그대로 두고 드러난 부분만 표시한다.
    t.material=EYE
    t.surface(iris,steps,lite?3:t.studio?10:6,(u,v)=>{
      const a=2*u-1
      return eyePoint(a,eyeHeight(a,v),0)
    },1,(u,v)=>{
      const a=2*u-1
      const lookUp=.009+.009*f.smile+.008*f.joy
      return [(w*a-f.gaze+.005*side)/rx,(eyeHeight(a,v)-centerY-lookUp)/ry,u,v]
    })
    t.material=INK
    const lidTop=(a:number)=>center(a)+spread(a)
    t.surface((_u,v)=>mixTone(edge,'#563042',v*.256),steps,2,(u,v)=>{
      const a=2*u-1
      const width=(1-sq(a))*(girl?.015:.012)+.0051+.0045*side*a+.0027*f.focus
      return eyePoint(a,lidTop(a)+(v-.483)*width,.0047)
    },1)
    if(!lite){
      t.surface(edge,8,2,(u,v)=>{
        const k=side>0?u:1-u,a=(.86+k*(girl?.289:.216))*side
        const y=lidTop(.86*side)-.013*k+.015*k*k
        return eyePoint(a,y+(v-.459)*(.016+.006*k)*(1-k),.005)
      },1)
      t.surface(mixTone(edge,'#dca681',.923),steps,2,(u,v)=>{
        const a=2*u-1
        return eyePoint(a,center(a)-spread(a)+(v-.5)*(.0017+.0014*a*side+.002*a*a),.0043)
      },1)
      t.surface(mixTone(skin,'#954944',.22),steps,2,(u,v)=>{
        const a=(u*2-1)*.785
        return project(centerX+a*w,lidTop(a)+(.021+.002*side*a)+(v-.5)*.004*(1-sq(2*u-1))*f.open,.005)
      },1)
    }
    // 두 눈썹은 표정에 따라 안쪽과 바깥쪽의 높이가 다르게 움직인다.
    t.surface(brow,steps,2,(u,v)=>{
      const a=2*u-1
      const curve=[.016,.006,.012,.025,.009][look.brows]*(1-a*a)*(1-.149*a*side)
      const tilt=([-.009,.005,.023,-.017,.012][look.brows]*(1-.36*f.joy)+f.focus*.025)*a*side
      const y=.466+curve+tilt-.012*f.focus+.013*f.joy+.008*f.smile
      const ry=[.009,.011,.013,.007,.016][look.brows]*(girl?.792:1)*(1-.511*side*a)*Math.sqrt(Math.max(.01,1-a*a))
      return project(centerX+a*.191,y+ry*(2*v-1),.005)
    },2)
  }

  const lips=mixTone('#642432',skin,.081)
  const lower=mixTone(skin,'#cf695e',.485)
  const mouthWidth=()=>[.156,.172,.199,.119,.218][look.mouth]+.037*f.smile+.03*f.joy-.023*f.focus
  function lipArc(a:number) {
    const corner=sq(a)*(.887+.113*sq(a))
    return .149 + ([.024,.004,.028,.018,.037][look.mouth]+.016*f.smile-.021*f.focus)*corner
      +.009*f.smile+.004*f.joy+.007*f.focus-.001*Math.cos(a*6)*(1-corner)
  }
  const opening=(a:number)=>Math.pow(Math.max(0,1-a*a),.57)*(.008+.036*f.smile+.037*f.joy)
  t.surface((_u,v)=>mixTone(skin,lower,v),steps,2,(u,v)=>{
    const a=2*u-1
    return project(a*mouthWidth(),lipArc(a)-opening(a)*.68-(1-v)*(1-a*a)*.013,.0035)
  },2)
  t.surface((_u,v)=>mixTone(lips,'#632633',v*.48),steps,4,(u,v)=>{
    const a=2*u-1
    return project(a*mouthWidth(),lipArc(a)+(v-.71)*opening(a),.006)
  },2)
  if(!lite)t.surface('#f88b86',steps,3,(u,v)=>{
    const a=(2*u-1)*.68,bump=1-(2*u-1)**2
    return project(a*mouthWidth(),lipArc(a)-.605*opening(a)+bump*v*(.012*f.smile+.024*f.joy),.009)
  },2)

  if(!lite)t.surface((u,v)=>mixTone('#fff9ed','#b9807f',.379*sq(2*u-1)+.093*v),steps,2,(u,v)=>{
    const a=(2*u-1)*.82,bump=1-(2*u-1)**2
    return project(a*mouthWidth(),lipArc(a)+.241*opening(a)-bump*(1-v)*(.016*f.smile+.005*f.joy),.009)
  },2)

  if(t.studio)for(const side of [-1,1]){
    t.surface(mixTone(skin,'#923c3a',.689),5,2,(u,v)=>{
      const a=2*u-1
      return project(side*mouthWidth()+a*.011,lipArc(1)+.001+.0016*side*a+(v-.5)*Math.sqrt(1-a*a)*.008,.0058)
    },2)
  }

  let previous=''
  return (expression:Expression,time:number,offset=0)=>{
    const [smile,focus,joy]=poseValues[expression]
    const clock=time+offset
    const blink=Math.abs((clock%3.841)-2.872)
    const open=.025+.975*ease(clamp((blink-.022)/.084))
    const gaze=lite?0:Math.round((.012*Math.sin(clock*1.723)+.007*Math.sin(clock*.881)+.003*Math.sin(clock*4.97))*500)/500
    const update=previous!==expression?3:(open!==f.open||gaze!==f.gaze?1:0)
    previous=expression
    f.smile=smile;f.focus=focus;f.joy=joy;f.gaze=gaze;f.open=open
    return update
  }
}
