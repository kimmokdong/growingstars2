import { Vector3, type Bone } from 'three'
import guides from './locks.json' with {type:'json'}
import { pigment, type Look } from './options.ts'
import { headpiece } from './costumes.ts'
import { CLOTH, HAIR, METAL, Tailor, tone, type XYZ } from './shape.ts'

const pi=Math.PI,tau=pi*2
const sat=(n:number)=>Math.min(1,Math.max(n,0))
const mix=(a:number,b:number,t:number)=>a*(1-t)+b*t
const smooth=(a:number,b:number,x:number)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const bump=(x:number,w:number)=>Math.exp(-((x/w)**2))
type Knot=[number,number,number,number]

function spline(nodes:Knot[],v:number):Knot{
  const u=sat(v)*(nodes.length-1)
  const i=Math.min(nodes.length-2,Math.floor(u)),k=u-i
  const a=nodes[Math.max(i-1,0)],b=nodes[i],c=nodes[i+1],d=nodes[Math.min(i+2,nodes.length-1)]
  const at=(j:number)=>b[j]+.5*k*(c[j]-a[j]+k*(2*a[j]-5*b[j]+4*c[j]-d[j]+k*(-a[j]+3*b[j]-3*c[j]+d[j])))
  return [at(0),at(1),at(2),at(3)]
}

// 묶음머리와 긴 머리는 움직이는 관절을 따라 굵기가 달라지는 입체 단면을 이어 만든다.
function stream(t:Tailor,color:string,nodes:Knot[],axis:XYZ,width:number){
  const nx=t.low?6:t.studio?15:12,ny=t.low?6:t.studio?17:13
  const fixed=new Vector3(...axis).normalize()
  const rings=Array.from({length:ny+1},(_,i)=>{
    const v=i/ny,[x,y,z,r]=spline(nodes,v)
    const [ax,ay,az]=spline(nodes,v-.012),[bx,by,bz]=spline(nodes,v+.012)
    const d=new Vector3(bx-ax,by-ay,bz-az).normalize()
    const b=new Vector3().crossVectors(d,fixed).normalize(),a=new Vector3().crossVectors(b,d)
    return {x,y,z,r:Math.max(0,r),a,b}
  })
  t.surface((u,v)=>tone(color,.911+.105*Math.cos(u*tau*4)-.157*v),nx,ny,(u,v)=>{
    const {x,y,z,r,a,b}=rings[Math.round(v*ny)]
    const theta=tau*u+.413*v
    const radius=r*(1+(t.studio?.078:.042)*Math.sin(5*theta+.73*v))
    const p=Math.cos(theta)*width*radius,q=Math.sin(theta)*radius
    return [x+a.x*p+b.x*q,y+a.y*p+b.y*q,z+a.z*p+b.z*q]
  },0,(u,v)=>[u*1.217,v*1.47,1,-1])
}

// Blender의 베지어 중심선을 따라 납작한 단면을 회전한다. 두상의 국소 축척을 보정해
// 옆에서 볼 때 결이 둥글게 이어지고 가닥별로 하이라이트가 어긋나게 한다.
function comb(t:Tailor,id:number,base:string,tail:boolean){
  const cropped=id>=12,detail=t.studio&&!t.low
  if(!detail&&!tail&&!cropped)return
  const locks=guides[id].filter(curve=>!!curve[0]===tail)
  for(const [j,curve] of locks.entries()){
    // 묶은 머리 자체와 컷의 윤곽은 멀리서도 남긴다. 잔결부터 덜어낸다.
    if(!detail){
      if(tail&&j>=(t.low?3:5))continue
      if(cropped&&!t.low&&j>=locks.length-9&&id!==12)continue
      if(cropped&&t.low){
        const spikes=id===15&&j>=14&&j<19
        if(!spikes&&j>=(id===12?14:id===15?6:8))continue
      }
    }
    const n=(curve.length-1)/4
    const pts=Array.from({length:n},(_,i)=>new Vector3(curve[1+i*4],curve[2+i*4]*2.15,curve[3+i*4]*1.13))
    // 뻗치는 끝이 두상 법선과 평행해져도 가로 단면이 뒤집히지 않도록 폭 방향을 이어 간다.
    let prev:Vector3|undefined
    const frames=pts.map((p,i)=>{
      const d=pts[Math.min(i+1,n-1)].clone().sub(pts[Math.max(i-1,0)]).normalize()
      const normal=new Vector3(p.x,p.y-1.02,p.z+.07)
      const side=tail?new Vector3(1,0,0).addScaledVector(d,-d.x).normalize():new Vector3().crossVectors(d,normal).normalize()
      if(cropped&&prev){
        const last=prev.clone().addScaledVector(d,-d.dot(prev)).normalize()
        if(last.dot(side)<0)side.negate()
        side.lerp(last,.72).normalize()
      }
      prev=side
      return {side,up:normal.crossVectors(side,d),r:curve[4+i*4]}
    })
    const tint=tail?[1.07,.92,1.12,1.19,.97,1.21,1.03,1.18,.94][j]:[.94,1.24,1.065,.88,1.19][j%5]
    const nx=detail?(tail?8:cropped?9:7):t.low?4:6
    const ny=detail?n-1:t.low?(tail?6:4):tail?10:8
    const depth=tail?.823:cropped?.652:.53
    t.surface((u,v)=>tone(base,tint*(.817+.238*Math.cos(u*tau)+.161*Math.sin(v*pi)-.12*v)),nx,ny,(u,v)=>{
      const i=Math.round(v*(n-1)),{side,up,r}=frames[i]
      const p=pts[i].clone().addScaledVector(side,r*Math.sin(u*tau)).addScaledVector(up,r*depth*Math.cos(u*tau))
      return [p.x,p.y/2.15,p.z/1.13]
    },0,(u,v)=>[j*.183+(tail||cropped?.115:.068)*Math.sin(u*tau),v,tail?1:2,tail?-1:Math.max(0,Math.cos(u*tau))])
  }
}

// 두 갈래 모두 같은 관절을 받되 묶는 위치를 귀 뒤에 잡아 머리를 돌릴 때도 매듭이 떨어지지 않는다.
function twins(t:Tailor,base:string){
  for(const s of [-1,1]){
    t.material=HAIR
    stream(t,base,[
      [s*.719,-.018,.048,.104],[s*.943,.041,-.068,.109],[s*1.127,.029,-.115,.168],
      [s*1.212,-.081,-.156,.209],[s*1.207,-.225,-.179,.184],
      [s*1.186,-.353,-.239,.123],[s*1.241,-.432,-.232,.069],[s*1.368,-.462,-.123,.002],
    ],[0,0,1],1.139)
    if(!t.low)t.lock(tone(base,1.052),[
      [s*1.001,.004,-.074],[s*1.249,-.033,-.024],[s*1.304,-.127,.004],
      [s*1.245,-.231,.027],[s*1.206,-.322,-.043],[s*1.29,-.393,-.084],
    ],[.02,.074,.112,.077,.044,.001],.638,[0,0,1])
    // 한 겹의 리본을 접어 양쪽 고리와 삐져나온 끝을 만든다.
    t.material=CLOTH
    const x=s*1.028,y=.05,z=.131
    for(const d of [-1,1]){
      t.lock(d<0?'#f24f64':'#fb6f80',[
        [x,y,z],[x+s*.039,y+.061*d,z+.054],[x+s*.093,y+.118*d,z+.008],
        [x+s*.086,y+.131*d,z-.053],[x+s*.041,y+.085*d,z-.102],[x,y,z-.112],
      ],[.026,.099,.134,.127,.091,.024],.437,[0,0,1])
    }
    if(!t.low){
      t.lock('#ea425c',[[x,y,z-.013],[x+s*.121,y-.017,z+.02],[x+s*.206,y-.056,z+.045],
        [x+s*.252,y-.138,z+.026]],[.019,.051,.054,.015],.349,[0,0,1])
    }
    t.material=METAL
    t.oval('#ffb631',[x,y,z+.051],[.087,.053,.08],t.studio?14:8,t.studio?7:4)
    if(!t.low)t.star('#fff4be',x,y,z+.129,.069,1,.59)
  }
}

export function makeHair(t:Tailor,head:Bone,spine:Bone,look:Look){
  t.at(head)
  t.material=HAIR
  const base=pigment('hairColor',look.hairColor)
  const soft=tone(base,.801),mid=tone(base,1.094)
  const low=t.low,studio=t.studio
  const apple=look.hair===8,wave=look.hair===9,buns=look.hair===10,comma=look.hair===11
  const short=look.hair===0, split=look.hair===1||apple, curls=look.hair===2
  const bob=look.hair===3||wave, pony=look.hair===4, long=look.hair===5
  const twin=look.hair===6,swept=look.hair===7||comma
  const cropped=look.hair>=12
  const crown=short?.081:split?.014:pony?-.056:long?-.078:swept?.138:.025
  const peak=1.012
  const count=curls?13:pony?12:10
  // 이마, 관자놀이, 귀 위, 목덜미까지 하나의 곡선으로 연결한 헤어라인.
  function hairline(theta:number){
    const x=Math.abs(theta)
    const side=smooth(.801,1.173,x)
    if(cropped){
      const front=[.764,.659,.753,.719][look.hair-12]+.021*Math.cos(5*theta-.37)
      const fade=mix(front,.39,smooth(.602,1.145,x))+.117*bump(x-1.55,.249)
      const nape=[.338,.247,.279,.213][look.hair-12]+.012*Math.cos(7*theta)+.006*Math.sin(21*theta)
      return mix(fade,nape,smooth(1.598,2.41,x))
    }
    if(bob||long){
      const y=bob?.653+.014*Math.sin(theta*5):.787+.048*Math.cos((theta+.184)*3)
      const hem=bob?.064+.022*Math.sin(7*theta+.49)-.023*Math.cos(4*theta):.017+.031*Math.cos(theta*5)
      // 가방 손잡이 위의 목덜미만 짧게 정리하고 옆머리는 원래 길이로 남긴다.
      const nape=(long?.164:.128)*smooth(1.765,2.727,x)
      return mix(y,hem+nape,smooth(.674,1.183,x))
    }
    const front=swept?.736+.111*bump(theta-.326,.359)+.018*Math.sin(theta*4.47):
      twin?.63-.032*Math.cos(theta*6.528-.37):
      curls?.672-.021*Math.cos(theta*14-.21):short?.633+.039*Math.sin(theta*4+.061):
      pony?.559+.014*Math.cos(theta*11.2-.128):.716+.064*Math.cos(theta*3.47)
    const fringe=mix(front,.366+.015*Math.cos(5*theta),side)
    const ear=.14*bump(x-pi*.504,.254)
    const nape=pony?.205+.016*Math.cos(theta*4):.193+.014*Math.cos(theta*9+.177)+.017*Math.sin(theta*6)
    return mix(fringe+ear,nape,smooth(1.654,2.095,x))
  }

  // 머리 모양의 곡률을 먼저 정하고, 가르마와 헤어라인 사이를 감싸는 방향으로 잔결을 놓는다.
  function sphere(angle:number,y:number,offset:number):XYZ{
    const lower=bob||long?Math.max(.436,y):y
    const k=(lower-.478)/(peak-.478)
    const radius=Math.sqrt(Math.max(0,1-k*k))
    const fall=bob||long?smooth(.505,.075,y):0
    const x=crown*smooth(.731,peak,y)
    const folded=bob||long?.086*smooth(.244,.024,y):0
    const r=radius+offset-folded+(wave?.091*Math.cos(13*y+angle*4)*fall*(1-smooth(1.6,2.4,Math.abs(angle))):0)
    const d=Math.cos(angle)
    return [x+Math.sin(angle)*r*(.987+.038*fall),y,d*r*(.996+.038*fall)-.067-.047*fall]
  }

  // 머리끈 방향을 축으로 삼아 두상 표면에 빗어 올린 결을 새긴다.
  function pulled(theta:number,y:number){
    const k=(y-.478)/(peak-.478),r=Math.sqrt(Math.max(0,1-k*k))
    const a=Math.atan2(.882*k+.471*r*Math.cos(theta),.012+r*Math.abs(Math.sin(theta)))
    return a+.177*Math.sin(theta*2)*Math.sin(2.13*a)
  }
  function shell(u:number,v:number):XYZ{
    const theta=(u-.5)*tau
    const bottom=hairline(theta)
    const y=mix(bottom,peak,1-(1-v)**1.89)
    const front=smooth(2.21,.57,Math.abs(theta))
    const flow=swept?.361:short?.376:split?.164:pony?-.231:long?-.197:.092
    const twist=flow*smooth(.531,peak,y)*front+.177*Math.sin(2*theta)*Math.sin(v*pi)
    const curlPhase=theta*count+1.143*Math.sin(3*theta+3*v)+.962*Math.sin(7.62*v-.38)
    const back=pony?smooth(.95,1.86,Math.abs(theta)):0
    const w=curls?.043:cropped?.009:.021
    const parting=swept?.043*bump(theta-.218+.152*v,.092):0
    const wavelet=w*Math.cos(curlPhase)+.008*Math.cos(curlPhase*2)
    const rise=(.012+mix(wavelet,back?.029*Math.sin(pulled(theta,y)*16):0,back)-parting)*(1-v)
    const clip=cropped?(.039+.09*smooth(.9,1.47,Math.abs(theta)))*smooth(.9,.54,y):0
    const tuck=pony?.094*smooth(1.31,2.41,Math.abs(theta))*smooth(.67,.254,y):0
    const thick=(pony?.009:.032)*(1-v)-(cropped?.039:.081+.026*Math.sin(theta*8))*smooth(.148,0,v)-clip-tuck
    const pos=sphere(theta+twist*(1-back),y,rise+thick)
    if(curls)pos[1]+=(.027+.029*Math.cos(curlPhase))*Math.sin(pi*v)
    return pos
  }

  const nx=low?27:studio?96:64,ny=low?7:studio?17:11
  t.surface((u,v)=>{
    const theta=(u-.5)*tau
    const mod=Math.cos(theta*count+1.143*Math.sin(3*theta+3*v)+.962*Math.sin(7.62*v-.38))
    if(cropped){
      const fade=smooth(.9,1.49,Math.abs(theta))*(1-smooth(.02,.27,v))
      return tone(base,.734+.365*smooth(.12,.56,v)+.067*mod+.419*fade)
    }
    return tone(base,.642+.456*smooth(-.01,.47,v)+.099*mod*(1-v))
  },nx,ny,shell,0,(u,v)=>{
    if(pony){
      // 뒷면에서는 세로로 내린 결 대신 머리끈을 향하는 곡선을 따른다.
      const theta=(u-.5)*tau,back=smooth(.78,1.713,Math.abs(theta))
      const y=mix(hairline(theta),peak,1-(1-v)**1.89)
      const strand=2+Math.sign(theta)*(1.114-.72*pulled(theta,y))
      return [mix(u*4,strand,back),v*1.314+.16*back,1,0]
    }
    return [u*4,v*1.314,1,0]
  })
  // 가장자리 아래의 색은 한 톤 눌러 귀와 목이 맞닿는 틈을 메운다.
  t.surface(soft,nx,low?1:3,(u,v)=>{
    const [x,y,z]=shell(u,0)
    const r=.676+.324*Math.sin(pi*v*.5)
    return [r*x,y+.093*(1-v)**2-.036*Math.sin(pi*v),r*z]
  },0,(u,v)=>[u*4,v,1,0])

  if(cropped){
    comb(t,look.hair,base,false)
    headpiece(t,head,look.top,look.hair,pigment('topColor',look.topColor))
    const tail=t.joint('묶음머리',head,0,.692,-.925)
    const curtain=t.joint('긴 머리',spine,0,.55,-.152)
    return {tail,curtain}
  }

  // 한 다발의 가로 단면을 둥글게 감아, 이마 쪽 끝이 얇아져도 옆에서 열린 틈이 보이지 않게 한다.
  let tuftID=0
  function tuft(color:string,nodes:Knot[],fine=false){
    if(fine&&low)return
    const n=low?6:studio?(fine?9:13):9,m=low?4:studio?(fine?9:12):8
    const path=Array.from({length:m+1},(_,i)=>{
      const v=i/m
      return spline(nodes,v*(.528+.472*smooth(0,.341,v)))
    })
    const id=tuftID++,rounded=Math.abs(nodes[0][0])<.855&&!fine&&nodes[0][1]>.438
    t.surface((u,v)=>{
      const f=Math.cos((u-.5)*tau)
      // 다발의 곡선을 따라 밝은 결이 서로 다른 위치에서 가늘게 이어진다.
      const stripe=tau*(u*4+v*.17+.048*Math.cos(v*6+id))
      return tone(color,(.746+.223*f+.133*smooth(.01,.34,v))*(1+.095*Math.cos(stripe)+.059*Math.sin(2*stripe)))
    },n,m,(u,v)=>{
      const row=Math.round(v*m),[theta,y,w,r]=path[row]
      const prev=path[Math.max(0,row-1)],next=path[Math.min(m,row+1)]
      const turn=(next[0]-prev[0])*.56
      const slope=turn/Math.hypot(turn,Math.max(.01,next[1]-prev[1]))
      const a=(u-.5)*tau, k=Math.sin(a)
      // 끝으로 갈수록 가로 폭과 두께를 함께 줄여 각지거나 둥글게 잘린 단면을 피한다.
      const tip=1-smooth(.012,.291,v)
      const softEnd=(rounded?(curls||bob?.086:.067):fine?.02:.019)*tip*Math.sqrt(v/.176)
      const depth=Math.cos(a)*(Math.max(.001,r)*(.883-.216*tip)+softEnd*.272)
      const width=Math.max(.001,w)*(1-.37*tip)+softEnd*.41
      const curve=slope*(rounded?.132:.162)*width*(1-smooth(.41,.811,v))
      const lift=rounded?.015*k*k*Math.sin(v*pi)**.68:.005*k*k*tip*Math.min(1,v*13)
      const dy=(.019*k*k+.004*k)*Math.sin(v*pi)+lift-curve*k
      // 귀에 닿는 다발은 아래로 갈수록 관자놀이 쪽으로 감아, 옆모습에서 붕 뜨지 않게 한다.
      const temple=smooth(.53,1.08,Math.abs(theta))*(1-smooth(1.46,1.82,Math.abs(theta)))
      const tuck=.041*smooth(.637,.951,v)+.025*tip+(.022+.042*temple)*(1-smooth(.012,.477,v))
      return sphere(theta+width*k,Math.min(peak,y+dy),depth+.023*Math.sin(pi*v)-.009*v-tuck)
    },0,(u,v)=>[id*.34+.153*Math.sin(tau*(u-.5)),.878*v,2,Math.max(0,Math.cos((u-.5)*tau))])
  }
  // 머리카락 끝은 이마나 귓가 쪽으로 흐르고 뿌리 쪽으로 촘촘하게 모인다.
  if(!low&&!studio&&!pony){
    for(let i=0;i<18;i++){
      const angle=i*tau/18+.07*Math.sin(5*i)
      const root=angle>pi?angle-tau:angle
      const start=Math.abs(root)<1.17?.77:Math.max(.35,hairline(root))
      const tilt=.083*Math.sin(i*2.11)+(swept?.112:.029)
      // 머리카락의 가는 결은 얇은 띠로 그려 삼각형 수를 제한한다.
      t.surface(tone(base,i%2?1.38:.74),1,studio?10:6,(u,v)=>{
        const a=root+tilt*Math.sin(v*2.9)+(u-.5)*.028*Math.sin(v*pi)
        const y=mix(start,.983,v)
        return sphere(a,y,.05*(1-v)+.01)
      })
    }
  }
  if(apple||buns)for(const s of apple?[0]:[-1,1]){
    const x=s*.67,z=apple?-.28:-.397,y=apple?1.026:.879
    t.oval(base,[x,y,z],apple?[.261,.148,.238]:[.326,.185,.31],low?6:10,low?4:7)
    if(!low)for(let i=0;i<5;i++){
      const a=i*1.257
      t.oval(tone(base,.8+i*.096),[x+Math.cos(a)*.118,y+.024,z+Math.sin(a)*.134],[.186,.159,.19],studio?9:6,studio?6:4)
    }
    t.material=CLOTH
    t.oval(apple?'#72d1ac':'#ef8f9b',[x,y-.091,z+.167],[.22,.045,.122],low?5:8,low?3:4)
    if(!low)t.oval('#ffd899',[x+.055,y-.086,z+.266],[.064,.04,.055],8,4)
    t.material=HAIR
    if(apple&&!low)stream(t,mid,[[0,1.07,z,.083],[.16,1.214,z,.089],[.4,1.187,z+.12,.031],[.47,1.124,z+.15,.001]],[0,0,1],1)
  }
  if(wave)for(const side of [-1,1])for(let i=0;i<(low?1:3);i++){
    const a=side*(1.043+i*.26)
    tuft(i%2?mid:base,[[a-.12*side,.047,.002,.015],[a+.07*side,.158,.116,.162],[a-.066*side,.334,.14,.109],[a+.09*side,.62,.175,.124],[a,.921,.01,.01]])
  }
  if(comma){
    tuft(mid,[[.097,.563,.001,.004],[-.124,.572,.085,.11],[-.28,.682,.156,.166],[-.22,.83,.248,.124],[.124,.989,.01,.012]])
    tuft(base,[[.768,.38,.003,.003],[.684,.589,.159,.089],[.393,.797,.223,.128],[.134,.986,.002,.005]])
    tuft(soft,[[-.835,.44,.003,.003],[-.763,.68,.206,.12],[-.469,.806,.194,.162],[.076,.968,.003,.002]])
  }else if(short){
    // 옆으로 넘긴 앞머리의 아래쪽은 눈썹과 가까운 둥근 S자, 위쪽은 가르마로 모인다.
    tuft(base,[[-.957,.389,.004,.003],[-.843,.537,.169,.071],[-.706,.724,.249,.101],[-.47,.893,.259,.069],[-.026,.991,.007,.006]])
    tuft(mid,[[-.796,.531,.009,.004],[-.59,.57,.194,.125],[-.308,.636,.316,.157],[-.051,.787,.302,.119],[.211,.978,.014,.005]])
    tuft(base,[[-.313,.536,.011,.004],[-.117,.567,.153,.119],[.056,.652,.248,.166],[.129,.822,.235,.115],[.214,.954,.014,.007]])
    tuft(mid,[[.788,.467,.004,.001],[.678,.557,.155,.098],[.526,.676,.277,.124],[.376,.821,.275,.088],[.25,.961,.016,.006]])
    tuft(base,[[.503,.545,.004,.003],[.37,.591,.133,.124],[.271,.692,.206,.147],[.235,.847,.136,.098],[.204,.953,.005,.005]],true)
  }else if(twin||pony){
    const start=pony?-.096:.051
    for(const s of [-1,1]){
      tuft(base,[[s*.908,.32,.003,.002],[s*.876,.516,.147,.096],[s*.713,.672,.242,.136],
        [s*.521,.819,.27,.112],[s*.278,.921,.184,.072],[s*.091,.986,.003,.002]])
      tuft(s>0?mid:base,[[s*.411+start*.53,.539+.006*s,.012,.009],[s*.334+start,.591,.246,.101],[s*.243+start,.731,.299,.131],
        [s*.158+start,.862,.268,.085],[s*.062+start,.983,.007,.003]])
    }
    if(twin)tuft(mid,[[-.061,.512,.003,.004],[-.038,.583,.151,.097],[.027,.713,.236,.157],[.057,.856,.212,.096],[.094,.965,.003,.002]],true)
    else tuft(mid,[[.071,.512,.002,.001],[.01,.561,.115,.104],[-.054,.663,.174,.151],[-.107,.801,.171,.118],[-.13,.953,.004,.006]])
  }else if(swept){
    // 가르마를 기준으로 넓은 왼쪽은 길게, 오른쪽은 귀 뒤를 향해 짧게 빗는다.
    tuft(base,[[-.985,.472,.003,.004],[-.844,.604,.133,.062],[-.612,.752,.264,.092],
      [-.162,.877,.328,.09],[.249,.969,.023,.004]])
    tuft(mid,[[-.794,.546,.001,.003],[-.688,.644,.216,.089],[-.429,.743,.345,.126],
      [-.098,.85,.296,.129],[.236,.947,.019,.018]])
    tuft(base,[[-.571,.614,.003,.002],[-.347,.669,.164,.093],[-.093,.736,.238,.134],
      [.126,.837,.171,.104],[.275,.93,.003,.002]])
    tuft(mid,[[.957,.497,.003,.001],[.831,.632,.154,.068],[.651,.746,.204,.093],
      [.474,.847,.127,.079],[.387,.931,.004,.003]])
    tuft(base,[[.719,.596,.004,.003],[.584,.695,.114,.091],[.489,.791,.123,.089],
      [.419,.864,.079,.061],[.393,.929,.003,.002]],true)
  }else if(curls) {
    for(let i=-2;i<=2;i++){
      const theta=i*.358+.03*Math.cos(i*3.1)
      const d=.026+.019*Math.sin(i*3.81+.277),w=.187+.028*Math.cos(i*5.294+.515)
      const sweep=.039+.041*Math.cos(i*1.32)-i*.015
      tuft(i%2?mid:base,[[theta+sweep,.556+d,.016,.004],[theta-.009,.597+d,w*.836,.068],
        [theta-.079,.684+d,w*1.348,.115],[theta-.019,.773+d,w*1.448,.113],
        [theta+.074,.884,w*1.124,.079],[theta,.981,.01,.004]])
    }
  }else if(bob){
    for(let i=-2;i<=2;i++){
      const theta=i*.298
      const h=.571+.015*Math.sin(4*i+.173)-.013*(i/2)**2
      const sweep=.047*i-.031
      tuft(i%2?mid:base,[[theta-.048+sweep,h,.013,.004],[theta-.009+sweep,h+.059,.187,.065],
        [theta+.058,.743,.235,.098],[theta+.11,.861,.231,.078],[theta+.185,.977,.005,.004]])
    }
  }else{
    const part=split?.051:-.221
    for(const side of [-1,1]){
      tuft(side<0?base:mid,[[side*.961,split?.443:.349,.003,.002],[side*.868,.574,.159,.068],
        [side*.638,.733,.267,.109],[side*.353+part*.59,.875,.31,.089],[part,.983,.012,.002]])
      tuft(side>0?base:mid,[[side*(split?.818:.781),split?.507:.477,.004,.002],
        [side*(split?.628:.599)+part*.129,.672+.012*side,.166,.109],
        [side*.24+part*.789,.751,.272,.146],[side*.147+part*.84,.885,.218,.092],[part,.968,.001,.002]])
    }
  }
  for(const side of [-1,1]){
    if(bob||long){
      tuft(mid,[[side*.934,.039,.012,.001],[side*1.038,.166,.187,.096],[side*1.027,.369,.225,.113],
        [side*.98,.641,.212,.118],[side*.832,.811,.242,.105],[side*.566,.922,.01,.004]])
      tuft(base,[[side*1.421,bob?.019:-.018,.008,.006],[side*1.44,.096,.289,.045],
        [side*1.435,.447,.347,.112],[side*1.321,.698,.313,.105],[side*1.066,.917,.015,.002]])
    }else{
      tuft(base,[[side*1.171,.308,.002,.002],[side*1.126,.455,.146,.084],[side*1.147,.653,.211,.077],
        [side*.987,.802,.205,.074],[side*.656,.923,.01,.01]])
      tuft(soft,[[side*.992,pony?.374:.384,.003,.002],[side*1.051,.536,.127,.08],
        [side*.861,.683,.204,.118],[side*.744,.813,.186,.083],[side*.692,.913,.014,.005]],true)
      if(pony)continue
      tuft(base,[[side*1.981,.236,.002,.001],[side*1.919,.363,.161,.055],
        [side*1.749,.539,.224,.066],[side*1.588,.713,.226,.053],[side*1.49,.913,.007,.003]],true)
      if(!twin)tuft(base,[[side*2.207,.178,.003,.002],[side*2.195,.323,.211,.057],
        [side*2.136,.513,.256,.088],[side*2.116,.745,.236,.073],[side*2.292,.924,.019,.002]],true)
    }
  }
  comb(t,look.hair,base,false)
  headpiece(t,head,look.top,look.hair,pigment('topColor',look.topColor))
  if(pony) {
    t.at(head)
    t.material=METAL
    t.fixedPart([.743,.674,.717],.683,()=>{
      t.oval('#e1a232',[0,0,-.029],[.096,.044,.078],9,6)
      t.star('#ac621f',0,-.007,.026,.152,1,.652)
      t.star('#ffce46',0,0,.038,.143,1,.652)
      if(!low)t.oval('#fff3bb',[-.019,.016,.063],[.022,.014,.018])
    })
  }

  const tail=t.joint('묶음머리',head,0,twin?.63:.692,twin?-.353:-.925)
  if(twin)twins(t,base)
  if(pony) {
    t.material=HAIR
    comb(t,look.hair,base,true)
    // 실제로 다발을 감싼 천 고리. 머리끈의 단면은 머리가 올라가는 각도만큼 기울인다.
    t.material=CLOTH
    t.surface((u,v)=>tone('#ff7796',.967+.103*Math.cos(u*tau*6)+.091*Math.sin(v*tau)),
      low?8:studio?24:12,low?4:studio?7:5,(u,v)=>{
        const a=u*tau,b=v*tau,w=.066+.008*Math.sin(a*6)
        const r=.169+w*Math.cos(b),y=r*Math.sin(a),z=w*Math.sin(b)
        return [r*Math.cos(a),.075+(.906*y-.423*z)/2.15,-.121+(.423*y+.906*z)/1.13]
      })
  }
  const curtain=t.joint('긴 머리',spine,0,.55,-.152)
  if(long){
    // 뒷단이 가방 바깥으로 떨어지게 한다. 가운데는 길고, 어깨 쪽은 한 단 짧다.
    t.material=HAIR
    const depth=look.bag===3?.106:look.bag===2?.246:.292
    const locks=low?3:studio?7:4
    for(let j=0;j<locks;j++){
      const x=(j*2/(locks-1)-1)*(studio?1:.812),s=Math.abs(x),tip=.392-.087*s+.024*Math.sin((j-3)*4.3+.54)
      const wave=.018*Math.cos(2.1*(j-3))
      const dark=j%2?.818:1.028
      stream(t,tone(base,dark),[
        [.048*x,.225,.069,.006],[.091*x,.16,.053,.054],
        [.121*x,.082,.008,.068],[.14*x,-.005,-depth*.275,.074],
        [.161*x,-.098,-depth*.685,.061],[.17*x+wave*.46,-.197,-depth*.942,.046],
        [.169*x+.008,-tip+.072,-depth,.03],[.153*x+wave,-tip+.022,-depth+.009,.013],
        [.136*x+wave,-tip,-depth+.031,.001],
      ],[1,0,0],low?1.955:studio?1.278:1.656)
    }
  }
  return {tail,curtain}
}
