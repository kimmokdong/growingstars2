import { eyeColors, pigment, skinTone, type Expression, type Look } from './options.ts'
import { EYE, INK, SKIN, Tailor, mixTone, tone, type XYZ } from './shape.ts'

const tau=2*Math.PI
const sq=(n:number)=>n*n
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x))
const ease=(t:number)=>t*t*(3-2*t)
type Contour = [y:number,rx:number,rz:number,center:number]

// 귀와 광대가 만나는 곳이 가장 넓다. 턱끝을 목에서 앞으로 꺼내고
// 턱 아래에서 입술, 코밑, 눈가까지 앞쪽 윤곽이 자연스럽게 이어지도록 한다.
const chinY=-.016, faceHeight=.982
function profile(kind:number) {
  const round=kind===1, slim=kind===2
  const shape: Contour[] = [
    [chinY,.083,.089,.463],
    [-.007,round?.223:slim?.158:.206,.187,.505],
    [.025,round?.349:slim?.264:.305,.318,.452],
    [.072,round?.484:slim?.372:.425,.469,.319],
    [.139,round?.619:slim?.498:.554,.599,.218],
    [.217,round?.734:slim?.603:.668,.718,.124],
    [.308,round?.804:slim?.7:.75,.774,.093],
    [.411,round?.818:slim?.745:.784,.789,.072],
    [.528,round?.825:slim?.769:.802,.79,.055],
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
    // 3~5번은 아래턱과 볼만 조절해 관자놀이와 머리카락 접합부를 유지한다.
    const swell=kind===3?-.052*Math.exp(-sq((y-.12)/.105)):kind===4?.082*Math.exp(-sq((y-.084)/.073)):kind===5?.064*Math.exp(-sq((y-.238)/.095)):0
    return [value(1)+swell,value(2),value(3)]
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
  const blush=mixTone(skin,'#ec6268',look.type===1?.466:.34)
  const brow=mixTone(tone(hair,.396),'#452635',.311)
  const ring=profile(look.face)
  const lite=t.low
  const length=[.132,.165,.123,.104][look.nose]
  const bulge=(x:number,y:number)=> {
    const side=Math.abs(x)
    const arch=[.051,.079,.045,.038][look.nose]*Math.exp(-sq(x/.123)-sq((y-.325)/length))
    const tip=[.071,.096,.093,.051][look.nose]*Math.exp(-sq(x/(look.nose===2?.153:.118))-sq((y-.252)/.048))
    const wings=.03*Math.exp(-sq((side-.095)/.062)-sq((y-.235)/.03))
    const socket=-.035*Math.exp(-sq((side-.335)/.217)-sq((y-.413)/.057))
    const ridge=.021*Math.exp(-sq((side-.336)/.225)-sq((y-.491)/.044))
    const cheek=.024*Math.exp(-sq((side-.477)/.229)-sq((y-.283)/.068))
    const chin=.021*Math.exp(-sq(x/.275)-sq((y-.041)/.044))
    const upper=.031*Math.exp(-sq(x/.212)-sq((y-.168)/.025))
    const lower=.026*Math.exp(-sq(x/.185)-sq((y-.134)/.024))
    const dimple=-.024*Math.exp(-sq((side-.272)/.069)-sq((y-.176)/.029))
    return arch+tip+wings+socket+ridge+cheek+chin+upper+lower+dimple
  }
  const segments=lite?20:t.studio?80:40,rows=lite?11:t.studio?42:23
  const stride=(segments+1)*2
  const contour=new Float32Array(stride*(rows+1))
  // 단면 곡률과 각도를 행·열마다 한 번만 계산한다. 그린 좌표는 피부색과 표정에서도 재사용한다.
  const latitudes=Array.from({length:rows+1},(_,i)=>{
    const v=i/rows,y=chinY+faceHeight*v*(.68+.32*v)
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
    // 아래쪽에 더 촘촘하게 둔 행의 역함수. 표정의 모든 정점을 같은 면에 붙인다.
    const v0=(Math.sqrt(.68*.68+1.28*(y-chinY)/faceHeight)-.68)/.64
    const row=clamp(v0*rows,0,rows-.00001)
    const j=Math.floor(row)*stride,v=row%1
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
    const blush=Math.exp(-sq((Math.abs(x)-.504)/.243)-sq((y-.254)/.075))
    const nose=.527*Math.exp(-sq(x/.12)-sq((y-.256)/.049))
    const c=cheekColors[Math.round(20*clamp(blush+nose))]
    const mouthShadow=.184*Math.exp(-sq((Math.abs(x)-.254)/.068)-sq((y-.169)/.019))
    const lid=.219*Math.exp(-sq((Math.abs(x)-.34)/.242)-sq((y-.445)/.042))
    const nostril=.231*Math.exp(-sq(x/.159)-sq((y-.213)/.021))
    const noseLight=.099*Math.exp(-sq((x+.021)/.066)-sq((y-.263)/.026))
    const bridge=.096*Math.exp(-sq((x+.02)/.061)-sq((y-.353)/.086))
    const warm=.048*Math.exp(-sq((Math.abs(x)-.401)/.276)-sq((y-.259)/.078))
    const wave=.025*Math.cos(x*7+.31)+.011*Math.sin(x*14.7)
    const underHair=.291*ease(clamp((y-.498+wave)/.166))
    const chin=.168*ease(clamp((.062-y)/.083))
    const lowerLip=.084*Math.exp(-sq(x/.179)-sq((y-.108)/.018))
    const jaw=.111*ease(clamp((Math.abs(x)-.44)/.284))*ease(clamp((.335-y)/.145))
    return tone(c,1-.016*Math.round(62.5*(lid+nostril+underHair+chin+jaw+lowerLip+mouthShadow-noseLight-warm-bridge)))
  }
  t.surface(skinTint,segments,rows,head)
  for (const side of [-1,1]) {
    const x=side*(look.face===1?.821:look.face===2?.742:.784)
    if(lite)t.oval(skin,[x,.357,.077],[.163,.098,.127],6,4)
    else {
      // 귓바퀴와 안쪽 주름을 같은 단면에 두어 고개를 돌려도 겹친 가장자리가 보이지 않는다.
      const earBase=side*.941,dx=Math.sin(earBase),dz=Math.cos(earBase)
      let earShade=0
      // 귀 바깥쪽에 정점을 모은 뒤 비스듬한 그릇처럼 파고 안쪽에 짧은 연골을 세운다.
      t.surface(()=>mixTone(skin,'#8a3629',earShade),t.studio?30:14,t.studio?16:10,(u,v)=>{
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
      const shadow=mixTone(skin,'#76392b',.59)
      t.material=INK
      t.surface(shadow,8,2,(u,v)=>{
        const a=(u*2-1)
        return project(side*.071+a*.023,.222-.0025*a*side-.001*(a*side)**2+Math.sqrt(1-a*a)*(v-.5)*.006,.006)
      })
      if(t.studio&&look.type===0){
        // 둥근 볼의 햇빛 아래에 작은 주근깨 두 점. 눈빛보다 약한 농도로 찍는다.
        for(const k of [0,1])t.surface(mixTone(skin,'#b2644a',k?.461:.337),5,2,(u,v)=>{
          const a=u*2-1
          return project(side*(.451+.064*k)+a*.009,.268+.009*k+.006*side+(v-.5)*Math.sqrt(1-a*a)*.0076,.0045)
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
  const w=[.201,.22,.224,.213,.208,.193][eyeType]
  const h=[.052,.047,.057,.039,.05,.062][eyeType]
  for(const side of [-1,1]) {
    const centerX=side*(look.face===1?.352:look.face===2?.317:.338)
    const centerY=.381
    function center(u:number) {
      const tilt=([.008,.018,.015,-.005,.027,.003][eyeType]+.013*f.focus)*(1-.634*f.joy)
      return centerY+tilt*u*side+(.009+.003*f.smile+.002*f.joy)*(1-sq(u))+.009*f.smile+(.008-.015*u*u)*(1-f.open)
    }
    const spread=(u:number)=>h*Math.pow(Math.max(0,1-sq(u)),eyeType===0?.707:.786)*(1+.066*u*side)*(1-.123*f.focus-.073*f.smile-.169*f.joy)*f.open
    const round=(u:number,y:number)=>.0036+.0127*Math.max(0,1-sq(u)-sq((y-center(u))/h))
    function eyePoint(u:number,y:number,bias:number) {
      const x=centerX+w*u
      const inner=.0039*ease(clamp((.216-Math.abs(x))/.109))
      return project(x,y,round(u,y)+inner+bias)
    }
    const eyeHeight=(a:number,v:number)=>center(a)+spread(a)*(2*v-1)
    const rx=[.108,.106,.118,.101,.107,.114][eyeType],ry=[.057,.056,.064,.049,.059,.067][eyeType]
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
      const width=(1-sq(a))*.0105+.0038+.003*side*a+.0027*f.focus
      return eyePoint(a,lidTop(a)+(v-.483)*width,.0047)
    },1)
    if(!lite){
      t.surface(edge,8,2,(u,v)=>{
        const k=side>0?u:1-u,a=(.91+k*.185)*side
        const y=lidTop(.91*side)-.007*k+.002*k*k
        return eyePoint(a,y+(v-.459)*(.013+.006*k)*(1-k),.005)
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
      const curve=[.024,.007,.016,.032,.011][look.brows]*(1-a*a)*(1-.149*a*side)
      const tilt=([-.009,.005,.023,-.017,.012][look.brows]*(1-.36*f.joy)+f.focus*.025)*a*side
      const y=.466+curve+tilt-.012*f.focus+.013*f.joy+.008*f.smile
      const ry=[.0133,.015,.0161,.010,.020][look.brows]*(1-.455*side*a)*Math.sqrt(Math.max(.01,1-a*a))
      return project(centerX+a*.191,y+ry*(2*v-1),.005)
    },2)
  }

  const lips=mixTone('#642432',skin,.081)
  const lower=mixTone(skin,'#cf695e',.485)
  const mouthWidth=()=>[.251,.232,.268,.19,.281][look.mouth]+.018*f.smile+.013*f.joy-.043*f.focus
  function lipArc(a:number) {
    const corner=sq(a)*(.887+.113*sq(a))
    return .149 + ([.024,.004,.028,.018,.037][look.mouth]+.016*f.smile-.021*f.focus)*corner
      +.009*f.smile+.004*f.joy+.007*f.focus-.001*Math.cos(a*6)*(1-corner)
  }
  const opening=(a:number)=>Math.pow(Math.max(0,1-a*a),.57)*(.012+.04*f.smile+.029*f.joy)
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
