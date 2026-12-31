import type { Bone } from 'three'
import { eyeColors, pigment, skinTone, type Expression, type Look } from './options.ts'
import { EYE, INK, SKIN, Tailor, headDepth, mixTone, tone, type XYZ } from './shape.ts'

const tau=2*Math.PI
const sq=(n:number)=>n*n
const clamp=(x:number,a=0,b=1)=>Math.min(b,Math.max(a,x))
const ease=(t:number)=>t*t*(3-2*t)
type Contour = [y:number,rx:number,rz:number,center:number]

// 턱끝부터 관자놀이까지 정면 실루엣을 정한다. 사선의 볼과 귀 아래 턱선은
// 따로 잡아 둥근 볼이 턱에서 갑자기 끊어지지 않게 한다.
const chinY=.011, faceHeight=.966-chinY
// 저사양의 한정된 단면을 턱과 입, 코끝에 먼저 배치한다.
const liteHeights=[chinY,.068,.105,.144,.208,.253,.29,.379,.493,.646,.824,.966]
const outlines=[
  // 턱끝  턱밑  턱선  입 아래  입가   볼    광대   눈가   관자놀이
  [.042,.109,.213,.342,.472,.607,.677,.697,.756], // 달걀형
  [.049,.133,.247,.378,.521,.651,.706,.721,.764], // 동그란형
  [.035,.087,.171,.278,.404,.539,.63,.665,.732],  // 갸름한형
  [.04,.106,.196,.307,.448,.611,.687,.702,.758],   // 복숭아형
  [.046,.114,.223,.361,.497,.599,.656,.686,.749], // 부드러운 턱선
  [.058,.141,.261,.399,.548,.682,.723,.732,.77],  // 통통한 볼
]
function profile(kind:number,girl:boolean) {
  const w=outlines[kind]??outlines[0]
  const shape: Contour[] = [
    [chinY,w[0],.038,.635],
    [.02,w[1],.094,.626],
    [.045,w[2],.204,.554],
    [.085,w[3],.354,.426],
    [.144,w[4],.508,.3],
    [.217,w[5],.641,.18],
    [.308,w[6],.742,.095],
    [.411,w[7],.774,.07],
    [.528,w[8],.791,.074],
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
    const jaw=(girl?-.012:.009)*Math.exp(-sq((y-.114)/.131))
    return [value(1)+jaw,value(2),value(3)+.022*Math.exp(-sq((y-.128)/.137))]
  }
  return ring
}

interface Features { open:number; gaze:number; smile:number; focus:number; joy:number; calm:number }
const poseValues: Record<Expression,[number,number,number]> = {
  neutral:[0,0,0], smile:[1,0,0], focus:[0,1,0], joy:[1,0,1]
}

export function makeFace(t: Tailor, look: Look, collar:Bone) {
  const skin=skinTone, hair=pigment('hairColor',look.hairColor), iris=eyeColors[look.eyeColor]
  const edge=mixTone('#231622',hair,.024)
  const girl=look.type===1
  const blush=mixTone(skin,'#df4d55',girl?.383:.324)
  const brow=mixTone(tone(hair,.52),'#523133',.217)
  const ring=profile(look.face,girl)
  const lite=t.low
  const length=[.094,.124,.087,.077][look.nose]
  const noseWidth=[.058,.062,.078,.049][look.nose]
  const eyeX=ring(.376)[0]*.462,eyeY=.371
  // 3/4에서 안구가 뜨지 않게 눈길을 따라 오목한 안와를 만들고, 콧방울·인중·턱을 잇는다.
  const bulge=(x:number,y:number)=> {
    const side=Math.abs(x)
    const arch=[.034,.061,.029,.018][look.nose]*Math.exp(-sq(x/.10)-sq((y-.301)/length))
    const tip=[.053,.066,.062,.045][look.nose]*Math.exp(-sq(x/(noseWidth*1.34))-sq((y-.248)/.034))
    const wings=.012*Math.exp(-sq((side-noseWidth)/.046)-sq((y-.231)/.022))
    const socket=-.026*Math.exp(-sq((side-eyeX)/.216)-sq((y-eyeY-.009)/.058))
    const ridge=.01*Math.exp(-sq((side-eyeX)/.224)-sq((y-.457)/.053))
    const cheek=.027*Math.exp(-sq((side-.42)/.204)-sq((y-.284)/.082))
    const chin=.011*Math.exp(-sq(x/.174)-sq((y-.067)/.034))
    const upper=.018*Math.exp(-sq(x/.146)-sq((y-.157)/.024))
    const lower=.016*Math.exp(-sq(x/.125)-sq((y-.124)/.021))
    const dimple=-.021*Math.exp(-sq((side-.164)/.072)-sq((y-.157)/.043))
    return arch+tip+wings+socket+ridge+cheek+chin+upper+lower+dimple
  }
  const segments=lite?(look.face===4?20:16):t.studio?72:40,rows=lite?liteHeights.length-1:t.studio?42:22
  const stride=(segments+1)*2
  const contour=new Float32Array(stride*(rows+1))
  // 단면 곡률과 각도를 행·열마다 한 번만 계산한다. 그린 좌표는 피부색과 표정에서도 재사용한다.
  function section(y:number){
    const [width,depth,z]=ring(y)
    const jaw=ease(clamp((y-.021)/.162))*ease(clamp((.444-y)/.168))
    const plane=.3*Math.exp(-sq((y-.383)/.262))
    return {width,depth,z,y,jaw,plane}
  }
  const latitudes=Array.from({length:rows+1},(_,i)=>{
    // 모발 안으로 숨는 두피보다 입술, 코끝과 눈 주변에 더 많은 단면을 배치한다.
    const v=i/rows,y=lite?liteHeights[i]:chinY+faceHeight*(v*.623+.377*v**5)-.0058*Math.exp(-sq((v-.024)/.023))*Math.min(1,v/.024)
    return section(y)
  })
  const direction=(a:number)=>({x:Math.sin(a),z:Math.cos(a),front:ease(clamp((Math.PI*.5-Math.abs(a))/.41))})
  const longitudes=Array.from({length:segments+1},(_,i)=>{
    const angle=(i/segments-.5)*tau
    const a=angle-(lite?.178:.242)*Math.sin(2*angle)*Math.exp(-sq(angle/1.06))
      -(!lite?.062*Math.sin(4*angle)*Math.exp(-sq(angle/.324)):0)+.049*Math.sin(2*angle)**3
    return direction(a)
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
    const row=latitudes[i],arc=longitudes[j]
    // 가장 낮은 고리는 수평이 아니다. 앞은 턱끝을 지나고 양옆은 귀밑,
    // 뒤는 후두부를 감싼다. 아래쪽 정점은 턱밑 면에도 고르게 나눈다.
    const lift=.264*((1-arc.z)*.5)**1.274
    const gain=clamp(1-(row.y-chinY)/(.001+1.737*lift))
    const ring=gain>0?section(row.y+lift*gain**1.45):row
    // 45도에서 보이는 먼 쪽 볼의 선과 가까운 쪽 턱뼈의 선은 서로 다른 위치를 지난다.
    // 이마와 눈 앞면을 넓히고 눈꼬리부터 관자놀이로 감으며 귀 밑에서 아래턱 폭을 줄인다.
    const back=ease(clamp((.041-arc.z)/.842))
    const x=ring.width*arc.x*(1-.229*back*ring.jaw)
    const plane=ring.plane*sq(arc.x)*Math.max(0,arc.z)
    const z=headDepth(ring.y,ring.z+ring.depth*(arc.z+plane+.169*ring.jaw*arc.x**4)+(arc.front>0?bulge(x,ring.y)*arc.front:0))
    contour[i*stride+j*2]=x
    contour[i*stride+j*2+1]=z
    return [x,ring.y,z]
  }
  t.material=SKIN
  const cheekColors=Array.from({length:21},(_,i)=>mixTone(skin,blush,i/20))
  function skinTint([x,y,z]:XYZ,shade:number) {
    const front=ease(clamp((z-.319)/.278))
    const blush=.914*Math.exp(-sq((Math.abs(x)-.443)/.205)-sq((y-.29)/.072))
    const nose=.816*Math.exp(-sq(x/.149)-sq((y-.251)/.041))
    const c=cheekColors[Math.round(20*clamp(blush+nose)*front)]
    const mouthShadow=.046*Math.exp(-sq((Math.abs(x)-.181)/.068)-sq((y-.169)/.019))
    const lid=.093*Math.exp(-sq((Math.abs(x)-eyeX)/.204)-sq((y-.421)/.045))
    const nostril=.112*Math.exp(-sq(x/.086)-sq((y-.224)/.015))
    const noseLight=.074*Math.exp(-sq(x/.063)-sq((y-.257)/.023))
    const bridge=.018*Math.exp(-sq(x/.063)-sq((y-.322)/.057))
    const warm=.048*Math.exp(-sq((Math.abs(x)-.401)/.276)-sq((y-.259)/.078))
    const chin=.083*ease(clamp((.086-y)/.08))
    const lowerLip=.118*Math.exp(-sq(x/.147)-sq((y-.109)/.016))
    const jaw=.086*ease(clamp((Math.abs(x)-.339)/.315))*ease(clamp((.299-y)/.218))
    const temples=.099*ease(clamp((Math.abs(x)-.5)/.228))
    const light=front*(lid+nostril+chin+lowerLip+mouthShadow-noseLight-warm-bridge)
    return tone(c,1-.008*Math.round(125*(light+temples+jaw+shade)))
  }
  // 턱선부터 옷깃 안쪽까지 하나의 삼각망이다. 턱밑은 비스듬히 안으로 들어가고
  // 귀 뒤에서 목빗근이 시작되며 뒤통수는 목덜미 쪽으로 길게 내려온다.
  const neckRows=lite?4:t.studio?10:6
  const joinRow=lite?1:t.studio?5:2
  const neck=longitudes.map((_,j)=>{
    const [x,y,z]=head(j/segments,0)
    const phi=.837*Math.atan2(x*1.114,z+.06)+.163*(j/segments-.5)*tau
    const s=Math.sin(phi),c=Math.cos(phi)
    const front=Math.max(0,c),back=Math.max(0,-c),side=s*s
    const top=.002+.037*side+.066*back
    const hollow=.022*front+.011*back
    const crest=.018*Math.exp(-sq((Math.abs(phi)-1.66)/.48))
    const upper=head(j/segments,joinRow/rows)
    const above=head(j/segments,(joinRow+1)/rows)
    // 입 아래에서 얼굴의 기울기를 연장한다. 턱뼈에서 갑자기 방향이 꺾이지 않는다.
    const reflect=.89*ease(clamp((.97-front)/.43))-.22*back
    const extend=joinRow*.918
    const tangent=(a:number,i:number)=>a+reflect*(upper[i]+extend*(upper[i]-above[i])-a)
    const jaw:XYZ=[tangent(x,0),tangent(y-.015*front,1),tangent(z+.018*front,2)]
    const knots:XYZ[]=[
      [2*upper[0]-jaw[0],2*upper[1]-jaw[1],2*upper[2]-jaw[2]],upper,jaw,
      [x*(.806+.108*back),y-.039-.046*back+.048*front,-.048+(z+.048)*(.766+.152*back)],
      [s*(.288+.015*side+crest),top+.048-.016*front,-.054+c*(.312-.047*back)+hollow],
      [s*(.243+crest),top,-.061+c*(.248+.003*back)+hollow],
      [s*.237,-.025+.043*back,-.062+c*(.251-.011*back)],
      [s*.248,-.069,-.068+c*.256],
      [s*.295,-.134,-.08+c*.278],
      [s*.398,-.181,-.088+c*.311],
    ]
    return {knots,front,back,side}
  })
  const total=rows+neckRows,index=(v:number)=>Math.round(v*total)-neckRows
  const neckPoint=(u:number,v:number):XYZ=>{
    const row=index(v)
    if(row>=joinRow)return head(u,row/rows)
    const {knots}=neck[Math.round(u*segments)]
    // 균일 3차 B 스플라인으로 턱밑의 각과 목 앞 오목한 부분을 둥글게 잇는다.
    const p=row>0?1-row/joinRow:1-row/neckRows*7
    const j=Math.floor(p),f=p-j,g=1-f
    const a=knots[j],b=knots[j+1],c=knots[Math.min(j+2,9)],d=knots[Math.min(j+3,9)]
    const at=(i:number)=>(g**3*a[i]+(4-6*f*f+3*f**3)*b[i]+(4-6*g*g+3*g**3)*c[i]+f**3*d[i])/6
    return [at(0),at(1),at(2)]
  }
  let point:XYZ
  t.surface((u,v)=>{
    const row=index(v)
    const {front,back,side}=neck[Math.round(u*segments)]
    const k=row>0?-.165*row/joinRow:-row/neckRows
    const shade=(.037+.238*front+.072*side-.019*back)*ease(clamp((k+.26)/.61))
      +.149*Math.exp(-sq((k-.381)/.279))*(front+.29*side)+.202*ease(clamp((k-.737)/.254))
    return skinTint(point,shade)
  },segments,total,(u,v)=>(point=neckPoint(u,v)),0,()=>[0,eyeX,1,ease(clamp((point[2]-.314)/.26))],
    {bone:collar,weight:(_u,v)=>ease(clamp((-index(v)/neckRows-.09)/.717)),
      soften:{radius:lite?1:t.studio?6:3,amount:(y,z)=>.822*ease(clamp((.339-y-.248*Math.max(0,z))/.114))}})
  const templeWidth=ring(.357)[0]
  for (const side of [-1,1]) {
    // 볼 쪽을 열어 둔 C자 귓바퀴. 위쪽에서 말린 연골은 아래에서 귓불로 풀린다.
    const profile=lite?[[0,-.052],[1,.047],[.81,.082],[0,.047]]:[
      [0,-.058],[.76,-.016],[.976,.028],[1,.052],[.923,.072],[.824,.077],
      [.705,.076],[.579,.077],[.451,.076],[.321,.074],[.217,.071],[.116,.068],[0,.067]]
    let earShade=0
    t.surface(()=>mixTone(skin,'#a54231',earShade),lite?5:t.studio?24:12,profile.length-1,(u,v)=>{
      const [r,d]=profile[Math.round(v*(profile.length-1))]
      const h=r*Math.sin(tau*u),back=side*r*Math.cos(tau*u)
      const lobe=ease(clamp((-h-.34)/.47)),cheek=ease(clamp((.13-back)/.83))
      const path=back*(1+.121*h-.056*lobe)+.154*h-.075*(1-r)
      const inside=ease(clamp((v-.173)*6))
      const open=ease(clamp((back+.69+.47*h)/.75))
      const curl=Math.exp(-sq((r-.829+.038*h)/.148))*open*(1-lobe)
      const fold=Math.exp(-sq((back-.319+.23*h+.57*h*h)/.203)-sq((h-.087)/.46))
      const canal=Math.exp(-sq((back+.127)/.346)-sq((h+.118)/.293))
      const tragus=Math.exp(-sq((back+.461)/.216)-sq((h+.112)/.201))
      const rise=.053*curl+.026*fold-.021*canal+.037*tragus-.043*cheek
      const lift=d+inside*(rise*(1-lobe)+(.103-d-.029*cheek)*lobe)
      earShade=clamp(.082+inside*(.33*canal+.092*lobe-.081*curl-.047*fold))
      return [side*(templeWidth+.842*lift+.052*path+.018*h-.014*lobe),
        .362+.109*h,.038+.533*lift-.12*path]
    })
  }
  const f:Features={open:1,gaze:0,smile:0,focus:0,joy:0,calm:0}
  // 눈의 각 층은 얼굴 곡면을 따르며, 같은 눈꺼풀 경계로 깜빡임과 시선 이동을 제한한다.
  t.material=INK
  const steps=lite?6:t.studio?24:14
  const eyeType=look.eyes
  const w=[.194,.199,.195,.186,.201,.193][eyeType]
  const h=[.052,.046,.049,.03,.043,.058][eyeType]*(girl?1.048:.966)
  for(const side of [-1,1]) {
    const centerX=side*eyeX
    const centerY=eyeY
    function center(u:number) {
      const tilt=([.007,.011,.002,-.004,.021,.004][eyeType]+.014*f.focus)*(1-.82*f.joy)
      const curve=.003+.006*f.smile+.018*f.joy-.013*(1-f.open)
      return centerY+(tilt*(1-.47*f.calm)-.004*f.calm)*u*side+curve*(1-sq(u))+.009*f.smile
    }
    const spread=(u:number)=>h*Math.pow(Math.max(0,1-sq(u)),eyeType===5?.563:.686)*(1+.135*u*side)*(1-.226*f.focus-.118*f.smile-.941*f.joy)*f.open
    const round=(u:number,y:number)=>.0042+.023*Math.max(0,1-sq(u)-.61*sq((y-center(u))/h))
    function eyePoint(u:number,y:number,bias:number) {
      const x=centerX+w*u
      const inner=.0028*ease(clamp((.216-Math.abs(x))/.109))
      return project(x,y,round(u,y)+inner+bias)
    }
    // 교실에서는 아래 눈꺼풀만 내려 앞머리와 윗눈꺼풀 사이의 여백을 보존한다.
    const eyeHeight=(a:number,v:number)=>center(a)+spread(a)*(2*v-1-(eyeType===1?.039:.009)*(1-v)*f.calm)
    const rx=[.111,.102,.11,.094,.099,.118][eyeType],ry=rx*.564
    // 흰자부터 홍채 안쪽의 잔결, 반사광까지 하나의 볼록한 안구 위에 맺힌다.
    // 눈꺼풀이 닫혀도 홍채의 크기는 그대로 두고 드러난 부분만 표시한다.
    t.material=EYE
    t.surface(iris,steps,lite?2:t.studio?7:5,(u,v)=>{
      const a=2*u-1
      return eyePoint(a,eyeHeight(a,v),0)
    },1,(u,v)=>{
      const a=2*u-1
      const lookUp=.009+.012*f.smile+.012*f.joy
      const scale=1+.094*f.calm
      return [(w*a-f.gaze+.009*side)/(rx*scale),(eyeHeight(a,v)-centerY-lookUp+.006*f.calm)/(ry*scale),side*(u-.5)+.5,v]
    })
    t.material=INK
    const lidTop=(a:number)=>center(a)+spread(a)
    const lidBottom=(a:number)=>eyeHeight(a,0)
    t.surface((_u,v)=>mixTone(edge,'#64352f',v*.23),steps,1,(u,v)=>{
      const a=2*u-1
      const width=(1-sq(a))*(girl?.0088:.0068)+.0056+.0047*side*a+.0021*f.focus
      return eyePoint(a,lidTop(a)+(v-.407)*width,.0071)
    },1,(u,v)=>[side*(u*2-1),v,5,1])
    if(!lite){
      // 위아래 눈꺼풀은 안구와 닿는 곳이 두껍고 피부 쪽으로 갈수록 얕아진다.
      const warmLid=mixTone(skin,'#ac5244',.276)
      t.surface((_u,v)=>mixTone(warmLid,skin,.76*v),steps,3,(u,v)=>{
        const a=2*u-1
        const y=lidTop(a)+(1-a*a)*(.007+(.017+.016*(1-f.open))*v)
        return eyePoint(a,y,.0018+.0026*Math.sin(v*Math.PI))
      },1,(u,v)=>[side*(u*2-1),v,2,1])
      t.surface((_u,v)=>mixTone(skin,'#bd6458',.289*v),steps,3,(u,v)=>{
        const a=2*u-1
        return eyePoint(a,lidBottom(a)-(1-a*a)*(.009*(1-v)-.0003),.0017+.0031*v)
      },1,(u,v)=>[side*(u*2-1),v,2,-1])
      t.surface(mixTone(skin,'#8a463b',.627),steps,1,(u,v)=>{
        const a=(u*2-1)*.668-side*.129
        return eyePoint(a,lidTop(a)+(.02+.003*a*side)*Math.sqrt(1-a*a)+(v-.5)*.0028*(1-sq(2*u-1))*f.open,.007)
      },1,(u,v)=>[u*2-1,v,5,0])
      // 눈꼬리 한쪽만 두껍게 시작했다가 가늘어지며, 아래는 선의 가운데를 비운다.
      t.surface(edge,7,2,(u,v)=>{
        const k=side>0?u:1-u
        const a=side*(.786+k*(girl?.389:.332))
        const y=lidTop(side*.786)+(.009*k*k-.01*k+.019*(v-.42)*(1-k))*f.open
        return eyePoint(a,y,.009)
      },1)
      t.surface(mixTone(edge,'#8f5543',.327),12,1,(u,v)=>{
        const a=(2*u-1)*.252+.679*side
        return eyePoint(a,lidBottom(a)+(v-.563)*.0053*(1-sq(2*u-1))*f.open,.0076)
      },1)
      // 눈꼬리가 들린 눈에서도 속눈썹의 뿌리가 위 눈꺼풀을 따라가도록 한다.
      for(let i=0;i<(t.studio?(girl?6:3):2);i++)t.surface(edge,1,3,(u,v)=>{
        const a=side*(.829-.062*i+.014*Math.cos(i*7.7))+(u-.5)*.056*(1-.993*v)
        const y=lidTop(a)+.001+v*(girl?.009:.006)*(.66+.62*v-.038*i+.099*Math.sin(i*3.72))*f.open
        return eyePoint(a+side*(.171-.016*i)*v,y,.008+.007*v)
      },1)
    }
    // 두 눈썹은 표정에 따라 안쪽과 바깥쪽의 높이가 다르게 움직인다.
    t.surface(brow,steps,lite?1:3,(u,v)=>{
      const a=2*u-1
      const curve=[.013,.004,.008,.021,.006][look.brows]*(1-a*a)*(1+.224*a*side)
      const tilt=([-.002,.003,.019,-.014,.009][look.brows]*(1-.36*f.joy)+f.focus*.025)*a*side
      const y=.461+curve+tilt*(1-.65*f.calm)+.003*f.calm*(1-side*a)-.013*f.focus+.013*f.joy+.008*f.smile
      const ry=[.0066,.008,.009,.005,.011][look.brows]*(girl?.727:1)*(1-.218*side*a)*Math.sqrt(Math.max(.003,1-a*a))
      return project(centerX+a*.198,y+ry*(2*v-1),.005+.004*(1-sq(2*v-1)))
    },2,(u,v)=>[side*(2*u-1),v,1,0])
  }

  const lips=t.studio?'#884842':'#ad5043'
  const lower=mixTone(skin,'#d95556',.502)
  const mouthWidth=()=>[.147,.153,.156,.122,.185][look.mouth]+.054*f.smile+.044*f.joy-.018*f.focus+.006*f.calm
  function lipArc(a:number) {
    const corner=sq(a)*(.887+.113*sq(a))
    return .147-.001*f.calm + ([.009,.002,.015,.006,.021][look.mouth]+.022*f.smile-.018*f.focus+.017*f.calm)*corner
      +.011*f.smile+.004*f.joy+.007*f.focus-.0008*Math.cos(a*6)*(1-corner)*(1-f.smile)
  }
  const opening=(a:number)=>Math.pow(Math.max(.028,1-a*a),.702)*(.0041+.031*f.smile+.027*f.joy+.011*f.calm)
  t.surface((_u,v)=>mixTone(skin,lower,.32+.68*v),steps,lite?1:4,(u,v)=>{
    const a=2*u-1
    return project(a*mouthWidth(),lipArc(a)-opening(a)*.68-(1-v)*(1-a*a)**.86*.019,.0031+.006*(1-sq(2*v-1)))
  },2,(u,v)=>[2*u-1,v,3,-1])
  t.surface((_u,v)=>mixTone(skin,'#b74d4a',.526-.493*v),steps,lite?1:4,(u,v)=>{
    const a=2*u-1
    const rise=(1-a*a)*(.0085+.0053*Math.exp(-sq((Math.abs(a)-.31)/.202)))
    return project(a*mouthWidth(),lipArc(a)+opening(a)*.26+v*rise,.0032+.005*(1-sq(2*v-1)))
  },2,(u,v)=>[2*u-1,v,3,1])
  t.surface((_u,v)=>mixTone(lips,t.studio?'#451920':'#8e3332',v),steps,2,(u,v)=>{
    const a=2*u-1
    return project(a*mouthWidth(),lipArc(a)+(v-.71)*opening(a),.006+.003*f.calm)
  },2,t.studio?undefined:(u,v)=>[2*u-1,v,6,f.calm])
  if(!lite)t.surface('#e57a77',steps,2,(u,v)=>{
    const a=(2*u-1)*.68,bump=1-(2*u-1)**2
    return project(a*mouthWidth(),lipArc(a)-.605*opening(a)+bump*v*(.012*f.smile+.024*f.joy),.009)
  },2)

  if(!lite)t.surface((u,v)=>mixTone('#fff9ed','#b9807f',.647*sq(2*u-1)+.241*v),steps,2,(u,v)=>{
    const a=(2*u-1)*.82,bump=1-(2*u-1)**2
    return project(a*mouthWidth(),lipArc(a)+.241*opening(a)-bump*(1-v)*(.017*f.smile+.007*f.joy),.009)
  },2)

  if(t.studio)for(const side of [-1,1]){
    t.surface(mixTone(skin,'#923c3a',.689),5,2,(u,v)=>{
      const a=2*u-1
      return project(side*mouthWidth()+a*.008,lipArc(1)+.001+.0016*side*a+(v-.5)*Math.sqrt(1-a*a)*.005,.0058)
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
    f.calm=expression==='neutral'&&!t.studio?1:0
    f.smile=smile;f.focus=focus;f.joy=joy;f.gaze=gaze;f.open=open
    return update
  }
}
