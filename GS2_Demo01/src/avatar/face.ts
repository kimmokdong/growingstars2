import { eyeColors, hairColors, skinTone, type Expression, type Look } from './options.ts'
import { EYE, INK, SKIN, Tailor, mixTone, tone, type XYZ } from './shape.ts'

const tau=2*Math.PI
const sq=(n:number)=>n*n
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x))
const ease=(t:number)=>t*t*(3-2*t)
type Contour = [y:number,rx:number,rz:number,center:number]

// 턱과 볼의 모양은 서로 다르되 눈가의 곡률을 연속으로 이어 준다.
function profile(kind:number) {
  const round=kind===1, slim=kind===2
  const shape: Contour[] = [
    [.017,.065,.086,.232],
    [.036,round?.366:slim?.228:.282,.345,.244],
    [.075,round?.598:slim?.442:.526,.512,.209],
    [.152,round?.781:slim?.631:.708,.66,.166],
    [.244,round?.849:slim?.748:.816,.741,.133],
    [.372,round?.893:slim?.798:.853,.784,.104],
    [.504,round?.882:slim?.818:.847,.791,.075],
    [.639,.823,.786,.032],[.776,.719,.69,.009],[.916,.413,.461,-.039],[.966,.035,.035,-.053],
  ]
  function ring(y:number) {
    let k=0
    while(k<shape.length-2 && y>shape[k+1][0]) k++
    const a=shape[Math.max(0,k-1)],b=shape[k],c=shape[k+1],d=shape[Math.min(shape.length-1,k+2)]
    const dy=c[0]-b[0],t=clamp((y-b[0])/dy),t2=t*t
    const value=(i:number)=>b[i]+(c[i]-b[i])*ease(t)
      + (c[i]-a[i])*(t2*t-2*t2+t)*dy/(c[0]-a[0])
      + (d[i]-b[i])*(t2*t-t2)*dy/(d[0]-b[0])
    return [value(1),value(2),value(3)]
  }
  return ring
}

interface Features { open:number; gaze:number; smile:number; focus:number; joy:number }
const poseValues: Record<Expression,[number,number,number]> = {
  neutral:[0,0,0], smile:[1,0,0], focus:[0,1,0], joy:[1,0,1]
}

export function makeFace(t: Tailor, look: Look) {
  const skin=skinTone, hair=hairColors[look.hairColor], iris=eyeColors[look.eyeColor]
  const edge=mixTone('#2b1c2b',hair,.106)
  const blush=mixTone(skin,'#fb5450',.53)
  const brow=mixTone(tone(hair,.447),'#462535',.167)
  const ring=profile(look.face)
  const small=look.nose===0, lite=t.low
  const length=small?.123:.167
  const bulge=(x:number,y:number)=> {
    const nose=(small?.075:.102)*Math.exp(-sq(x/.128)-sq((y-.268)/.062))
      + (small?.029:.052)*Math.exp(-sq(x/.096)-sq((y-.35)/length))
    const lip=.025*Math.exp(-sq(x/.203)-sq((y-.156)/.067))
    const cheek=.039*Math.exp(-sq((Math.abs(x)-.496)/.179)-sq((y-.258)/.128))
    return nose+lip+cheek
  }
  const segments=lite?20:t.studio?80:40,rows=lite?11:t.studio?42:23
  const stride=(segments+1)*2
  const contour=new Float32Array(stride*(rows+1))
  // 얼굴을 수식으로 추정하는 대신 실제 그려진 삼각형에 표정 정점을 붙인다.
  // 좌우로 두 행 사이를 탐색하고 각 사각형의 대각선이 가르는 두 면 중 하나를 택한다.
  function surfaceZ(x:number,y:number) {
    const row=clamp((y-.017)*rows/.949,0,rows-.00001)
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
    const y=.017+.949*v
    const [w,d,z]=ring(y)
    const a=(u-.5)*tau,x=w*Math.sin(a)
    return [x,y,z+d*Math.cos(a)+(Math.abs(a)<Math.PI/2?bulge(x,y):0)]
  }
  t.material=SKIN
  const cheekColors=Array.from({length:21},(_,i)=>mixTone(skin,blush,i/20))
  function skinTint(u:number,v:number) {
    if(Math.abs(u-.5)>.26)return skin
    const [x,y]=head(u,v)
    const blush=Math.exp(-sq((Math.abs(x)-.531)/.192)-sq((y-.239)/.059))
    const nose=.426*Math.exp(-sq(x/.123)-sq((y-.256)/.055))
    const c=cheekColors[Math.round(20*clamp(blush+nose))]
    const lid=.147*Math.exp(-sq((Math.abs(x)-.341)/.211)-sq((y-.477)/.059))
    const nostril=.231*Math.exp(-sq(x/.103)-sq((y-.213)/.027))
    const noseLight=.151*Math.exp(-sq((x+.027)/.064)-sq((y-.288)/.026))
    const warm=.036*Math.exp(-sq((Math.abs(x)-.412)/.29)-sq((y-.26)/.094))
    const wave=.025*Math.cos(x*7+.31)+.011*Math.sin(x*14.7)
    const underHair=.324*ease(clamp((y-.475+wave)/.182))
    const chin=.227*ease(clamp((.132-y)/.117))
    const jaw=.079*ease(clamp((Math.abs(x)-.624)/.272))
    return tone(c,1-.02*Math.round(50*(lid+nostril+underHair+chin+jaw-noseLight-warm)))
  }
  t.surface(skinTint,segments,rows,(u,v)=>{
    const p=head(u,v)
    const i=Math.round(v*rows)*stride+Math.round(u*segments)*2
    contour[i]=p[0];contour[i+1]=p[2]
    return p
  })
  for (const side of [-1,1]) {
    const x=side*(look.face===1?.864:look.face===2?.787:.818)
    t.oval(skin,[x,.297,.004],[.155,.121,.146],lite?6:t.studio?20:11,lite?4:t.studio?12:7)
    if(!lite) {
      t.oval(mixTone(skin,'#be534b',.388),[x+side*.094,.301,.061],[.064,.078,.074],t.studio?14:8,t.studio?10:5)
      t.oval(skin,[x+side*.076,.262,.089],[.056,.048,.052],8,4)
      const shadow=mixTone(skin,'#76392b',.332)
      t.material=INK
      t.surface(shadow,8,2,(u,v)=>{
        const a=(u*2-1)
        return project(side*.04+a*.017,.239+.004*(a*side)**2+Math.sqrt(1-a*a)*(v-.5)*.008,.009)
      })
      if(t.studio){
        // 작은 볼 반사광을 코끝보다 부드럽게 둔다.
        for(let i=0;i<2;i++){
          const cx=side*(.528+i*.048),cy=.244+i*.011
          t.surface(mixTone(skin,'#ffefcd',i===0?.498:.346),7,3,(u,v)=>{
            const a=u*2-1
            return project(cx+a*(i===0?.014:.008),cy+(v-.5)*Math.sqrt(1-a*a)*(i===0?.01:.006),.0045)
          })
        }
      }
      t.material=SKIN
    }
  }

  const f:Features={open:1,gaze:0,smile:0,focus:0,joy:0}
  // 눈의 각 층은 얼굴 곡면을 따르며, 같은 눈꺼풀 경계로 깜빡임과 시선 이동을 제한한다.
  t.material=INK
  const steps=lite?8:t.studio?32:18
  const eyeType=look.eyes
  const w=[.185,.204,.199][eyeType]
  const h=[.112,.092,.101][eyeType]
  for(const side of [-1,1]) {
    const centerX=side*(look.face===1?.351:look.face===2?.312:.336)
    const centerY=.379
    function center(u:number) {
      return centerY+([.004,.034,-.024][eyeType]+.026*f.focus)*u*side+.032*f.joy*(1-u*u)
        +.012*f.smile+(.016-.015*u*u)*(1-f.open)
    }
    const spread=(u:number)=>h*Math.sqrt(Math.max(0,1-sq(u)))*(1-.149*f.focus-.174*f.joy)*f.open
    const round=(u:number,y:number)=>.0036+.0119*Math.max(0,1-sq(u)-sq((y-center(u))/h))
    function eyePoint(u:number,y:number,bias:number) {
      const x=centerX+w*u
      const inner=.006*ease(clamp((.216-Math.abs(x))/.109))
      return project(x,y,round(u,y)+inner+bias)
    }
    const eyeHeight=(a:number,v:number)=>center(a)+spread(a)*(2*v-1)
    const rx=eyeType===1?.131:.14,ry=h*1.084
    // 흰자부터 홍채 안쪽의 잔결, 반사광까지 하나의 볼록한 안구 위에 맺힌다.
    // 눈꺼풀이 닫혀도 홍채의 크기는 그대로 두고 드러난 부분만 표시한다.
    t.material=EYE
    t.surface(iris,steps,lite?3:t.studio?10:6,(u,v)=>{
      const a=2*u-1
      return eyePoint(a,eyeHeight(a,v),0)
    },1,(u,v)=>{
      const a=2*u-1
      return [(w*a-f.gaze+.006*side)/rx,(eyeHeight(a,v)-centerY-.004-.012*f.smile)/ry,u,v]
    })
    t.material=INK
    const lidTop=(a:number)=>center(a)+spread(a)
    t.surface((_u,v)=>mixTone(edge,'#563042',v*.256),steps,2,(u,v)=>{
      const a=2*u-1
      const width=(1-sq(a))*.019+.009+.009*side*a+.006*f.focus
      return eyePoint(a,lidTop(a)+(v-.483)*width,.0047)
    },1)
    if(!lite){
      t.surface(edge,8,2,(u,v)=>{
        const k=side>0?u:1-u,a=(.91+k*.208)*side
        const y=lidTop(.91*side)-.026*k+.012*k*k
        return eyePoint(a,y+(v-.459)*(.021+.007*k)*(1-k),.005)
      },1)
      t.surface(mixTone(edge,'#854640',.254),steps,2,(u,v)=>{
        const a=2*u-1
        return eyePoint(a,center(a)-spread(a)+(v-.5)*(.004+.0045*a*side+.005*a*a),.0043)
      },1)
      t.surface(mixTone(skin,'#954944',.292),steps,2,(u,v)=>{
        const a=(u*2-1)*.785
        return project(centerX+a*w,lidTop(a)+(.028+.002*side*a)+(v-.5)*.004*(1-sq(2*u-1))*f.open,.005)
      },1)
    }
    // 두 눈썹은 표정에 따라 안쪽과 바깥쪽의 높이가 다르게 움직인다.
    t.surface(brow,steps,2,(u,v)=>{
      const a=2*u-1
      const curve=[.036,.009,.019][look.brows]*(1-a*a)
      const tilt=([-.014,.007,.049][look.brows]+f.focus*.056)*a*side
      const y=.535+curve+tilt-.019*f.focus+.021*f.joy+.012*f.smile
      const ry=[.014,.018,.021][look.brows]*(1-.43*side*a)*Math.sqrt(Math.max(.01,1-a*a))
      return project(centerX+a*.161,y+ry*(2*v-1),.005)
    },2)
  }

  const lips=mixTone('#642432',skin,.081)
  const lower=mixTone(skin,'#f6776a',.452)
  const mouthWidth=()=>[.113,.139,.148][look.mouth]+.025*f.smile+.018*f.joy-.022*f.focus
  function lipArc(a:number) {
    return .157 + ([.026,.004,.037][look.mouth]+.019*f.smile-.022*f.focus)*sq(a)
      +.008*f.smile+.002*f.joy+.008*f.focus
  }
  const opening=(a:number)=>Math.pow(Math.max(0,1-a*a),.8)*(.014+.027*f.smile+.05*f.joy)
  t.surface((_u,v)=>mixTone(skin,lower,v),steps,2,(u,v)=>{
    const a=2*u-1
    return project(a*mouthWidth(),lipArc(a)-opening(a)*.68-(1-v)*(1-a*a)*.024,.003)
  },2)
  t.surface((_u,v)=>mixTone(lips,'#632633',v*.48),steps,4,(u,v)=>{
    const a=2*u-1
    return project(a*mouthWidth(),lipArc(a)+(v-.71)*opening(a),.006)
  },2)
  if(!lite)t.surface('#f88b86',steps,3,(u,v)=>{
    const a=(2*u-1)*.68,bump=1-(2*u-1)**2
    return project(a*mouthWidth(),lipArc(a)-.605*opening(a)+bump*v*(.012*f.smile+.024*f.joy),.009)
  },2)

  if(!lite)t.surface('#fff6ed',steps,2,(u,v)=>{
    const a=(2*u-1)*.786,bump=1-(2*u-1)**2
    return project(a*mouthWidth(),lipArc(a)+.241*opening(a)-bump*(1-v)*.019*f.joy,.009)
  },2)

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
