import { Vector3, type Bone } from 'three'
import { longHair } from './longHair.ts'
import guides from './locks.json' with {type:'json'}
import { pigment, type Look } from './options.ts'
import { headpiece } from './costumes.ts'
import { CLOTH, HAIR, METAL, Tailor, headDepth, tint, tone, type XYZ } from './shape.ts'
import { arc, fibers, groom, variation } from './fibers.ts'

const pi=Math.PI,tau=pi*2
const sat=(n:number)=>Math.min(1,Math.max(n,0))
const mix=(a:number,b:number,t:number)=>a*(1-t)+b*t
const smooth=(a:number,b:number,x:number)=>{const t=sat((x-a)/(b-a));return t*t*(3-2*t)}
const bump=(x:number,w:number)=>Math.exp(-((x/w)**2))
type Knot=[number,number,number,number]
const ponyHeight=.602
const ponyRoot=headDepth(ponyHeight,-1.005)

// 이웃한 다발은 파장과 위상이 조금씩 달라 같은 높이에 반사 띠가 몰리지 않는다.
function bobPhase(theta:number,y:number){
  return (.389-y)*(17.93+1.12*Math.sin(3*theta+.2))+.46*Math.sin(5*theta+.6)+.16*Math.cos(9*theta)
}

// 이마 가운데의 볼륨을 가장 크게 두고 눈썹 쪽 끝은 피부에 가깝게 흘린다.
// 과하게 뜬 부분만 완만하게 누르므로 겹쳐 빗은 두 가닥의 앞뒤 순서가 유지된다.
function dress(t:Tailor,head:Bone,look:Look,collar?:Bone){
  const cut=look.hair
  const open=cut===5||cut===7||cut===8||cut===10||cut===12||cut===14
  const rootLight=cut===9?.122/(.033+tint(pigment('hairColor',look.hairColor)).r):0
  // 겉면을 덮는 잔가닥까지 같은 위치에서 밝기를 바꿔 짧은 뿌리와 가르마를 잇는다.
  function shade(x:number,y:number,z:number){
    if(cut===9){
      const phase=bobPhase(Math.atan2(x,z+.09),y)
      // 가르마의 가는 밝은 결 양쪽에 뿌리 그늘을 둔다. 바깥 다발도 같은 선에서 갈라진다.
      const part=smooth(.589,.754,y)*smooth(.016,.28,z)
      const dx=x-(.146+.122*z)
      const root=part*((1.08+rootLight)*bump(dx,.018)-.47*bump(dx,.05))
      return 1+root+smooth(.46,.19,y)*(.11+.26*Math.sin(phase+.57))
    }
    if(cut===13){
      const flank=smooth(.438,.049,z)*smooth(-.962,-.489,z)
      const fade=smooth(.693,.503,y+.029*Math.sin(9*z+2*x))
      return 1+1.21*flank*fade
    }
    const center=.036+.04*Math.sin(7*y)
    return 1+.56*bump(x-center,.043)*smooth(.127,.496,z)*smooth(.584,.751,y)
  }
  t.dressHair(head,(x,y,z)=>{
    const a=Math.abs(x)
    if(cut===0){
      const crest=smooth(.616,.962,y)
      x-=.192*crest*(1-smooth(-.21,.54,x))
      y+=.051*crest*(1-smooth(-.141,.711,x))
    }else if(cut===1){
      // 가르마는 앞머리 가닥 사이에만 낸다. 정수리 높이에는 골을 만들지 않는다.
      const part=smooth(.334,.72,z)*smooth(.979,.76,y)
      x+=.061*Math.tanh(8*x)*part*smooth(.484,.673,y)
      y+=.022*smooth(.528,.966,y)*a
    }else if(cut===2){
      // 두피와 잔가닥에 같은 위상으로 S자를 그린다. 가마 쪽에서는 진폭을 없애고
      // 이마·관자놀이·목덜미로 갈수록 다발마다 다른 쪽으로 끝이 돌아간다.
      const angle=Math.atan2(x,z+.067)
      const ring=smooth(.18,.616,Math.hypot(x,z+.067))
      const phase=14.3*(y-.48)+1.18*Math.sin(3*angle+.43)+.42*Math.sin(6*angle)
      const turn=ring*smooth(1,.782,y)*(.076*Math.sin(phase)+.021*Math.sin(phase*1.42+angle*4))
      const ripple=.021*Math.sin(angle*9+Math.sin(phase))+.013*Math.cos(phase+angle*5)
      const curl=ring*smooth(.32,.688,y)
      const c=Math.cos(turn),s=Math.sin(turn),depth=z+.067
      const ox=x
      x=(c*x+s*depth)*(1+curl*(.051+ripple))
      z=(c*depth-s*ox)*(1+curl*(.041+ripple*.61))-.067
      y+=smooth(.569,.859,y)*(.042+.007*ring*Math.cos(12*x-6*z))
    }else if(cut===13){
      // 투블록의 아래층을 귀 위에서 머리에 붙이고 윗머리는 둥근 폭 안에 둔다.
      const sides=smooth(.531,.872,a)*smooth(.786,.532,y)
      // 2라운드의 모발 안쪽 반경까지 보존하고 바깥으로 뜬 가닥만 눕힌다.
      x*=1+.031*sides
      const edge=.829+.053*smooth(.503,.696,y)-2.18*Math.max(0,y-.594)**2
      if(Math.abs(x)>edge)x=Math.sign(x)*(edge+.056*Math.tanh((Math.abs(x)-edge)/.056))
      y+=.064*smooth(.682,.978,y)
      x+=.034*smooth(.671,.962,y)
    }
    if(z>.33&&y>.27&&y<1.142){
      const part=open?.043*smooth(.93,.68,y):0
      const arch=cut===14?1.66*Math.max(0,y-.62)**2:2.23*Math.max(0,y-.59)**2
      const h=.948-.032*smooth(.643,.421,y)-arch-part
      const dome=h-.434*x*x-.279*x**4
      const thick=cut===15?.086:cut===14?.124:.047
      const excess=z-dome+thick
      const face=smooth(.34,.65,z)*smooth(.882,.543,a)*smooth(.286,.435,y)*smooth(1.142,.963,y)
      if(excess>0)z+=face*.86*(thick*Math.tanh(excess/thick)-excess)
    }

    if(cut!==3&&cut!==5&&cut!==9){
      const ear=smooth(-.64,-.164,z)*smooth(.589,.178,z)
      // 귀를 감싸는 두께를 줄이되 귀 뒤에서 갑자기 깎인 단면이 생기지 않게 한다.
      const tuck=(cut>=12?.033:.113)*ear*smooth(.76,.397,y)
      x*=1-tuck
    }
    if(cut===4){
      // 매듭 아래쪽도 두피 곡률을 따라 목덜미로 들어간다.
      z-=.061*bump(y-.432,.134)*smooth(-.32,-.872,z)
    }
    if(collar){
      // 단발은 속면·잔가닥까지 한 장처럼 휜다. y는 턱에서 정수리까지의 비율이다.
      const wave=cut===9,hood=look.top===0
      const rear=smooth(.23,-.56,z)
      const nape=smooth(.23,-.83,z)
      const side=smooth(.35,.9,a)
      const lower=smooth(.448,.105,y)
      if(wave){
        // 옆은 어깨에 닿을 만큼 내리고, 뒤는 후드 입구 또는 목을 향해 감는다.
        const padded=look.top===5||look.top===11
        const tuck=hood?.179*rear:(padded?.124:.059)*nape
        y+=(-.196+tuck)*lower
        // 가는 끝을 어깨선 바로 위로 모으되 길이 차와 진행 방향은 남긴다.
        const hem=(hood||padded?-.076:-.091)+tuck
        if(y<hem)y=hem+.039*Math.tanh((y-hem)/.039)
        const theta=Math.atan2(x,z+.09)
        const phase=bobPhase(theta,y)
        const bend=smooth(.49,.25,y)
        const curl=Math.sin(phase)
        const loose=smooth(.17,-.093,y)
        // 광대 아래 두 번의 큰 굽이. 뒤에서는 깊이 대신 옆 방향으로 결을 보낸다.
        const width=.062+.064*curl+.027*loose*Math.cos(7*theta+phase*.46)
        x+=bend*(side*Math.sign(x)*width+.048*nape*Math.sin(phase+.54))
        z+=bend*(.045*Math.sin(phase+.62)*side*smooth(-.57,.13,z)-.029*nape)
        z+=nape*(.031*loose-.038*bump(y-.445,.173)-.012*bump(y-.147,.114))
      }else{
        // 턱 앞으로 길게 떨어지던 끝을 같은 선 안에 모으고 뒤로 갈수록 조금씩 올린다.
        y+=lower*(-.059+.055*nape+(hood?.043*rear:0)+.58*(.112-y))
        x*=1-.032*smooth(.406,.105,y)-.066*smooth(.206,.021,y)
        z+=nape*(.066*smooth(.29,.07,y)-.041*bump(y-.444,.175))
      }
    }
    return [x,y,z]
  },collar,cut===1||cut===9||cut===13?shade:undefined,cut===9?.294:undefined)
}

function spline(nodes:Knot[],v:number):Knot{
  const u=sat(v)*(nodes.length-1)
  const i=Math.min(nodes.length-2,Math.floor(u)),k=u-i
  const a=nodes[Math.max(i-1,0)],b=nodes[i],c=nodes[i+1],d=nodes[Math.min(i+2,nodes.length-1)]
  const at=(j:number)=>b[j]+.5*k*(c[j]-a[j]+k*(2*a[j]-5*b[j]+4*c[j]-d[j]+k*(-a[j]+3*b[j]-3*c[j]+d[j])))
  return [at(0),at(1),at(2),at(3)]
}

// 사과 머리와 양갈래는 묶은 곳을 따라 굵기가 달라지는 입체 단면을 잇는다.
function stream(t:Tailor,color:string,nodes:Knot[],axis:XYZ,width:number,side=0){
  const nx=t.low?6:t.studio?10:9,ny=t.low?6:t.studio?16:11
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
  if(t.low||!side)return
  for(let k=0;k<(t.studio?15:5);k++){
    const seed=5023+k*133+side*29
    const factor=variation(seed),part=variation(seed+1)-.5
    const theta=tau*k*.382+.37*side
    const angle=(u:number)=>theta+part*1.282*Math.sin(u*pi)
    const thick=[.046,.021,.009][k%3]
    const normal=(u:number):XYZ=>{
      const {a,b}=rings[Math.round(ny*u)],turn=angle(u)
      const p=Math.cos(turn),q=Math.sin(turn)
      return [a.x*p+b.x*q,a.y*p+b.y*q,a.z*p+b.z*q]
    }
    fibers(t,tone(color,.871+variation(seed+2)*.498),seed,thick*(.714+.526*factor),u=>{
      const {x,y,z,r,a,b}=rings[Math.round(ny*u)]
      const t=angle(u),tail=u**4
      const spread=.035*Math.sin(pi*u)*(.48+factor)
      const w=r*(1.017+.066*Math.cos(7*u+seed))+spread+.052*tail
      const p=Math.cos(t)*w*width,q=Math.sin(t)*w
      return [x+a.x*p+b.x*q+part*.169*tail,
        y+a.y*p+b.y*q-.042*(.123+factor)*tail,
        z+a.z*p+b.z*q+.034*Math.sin(u*8+seed)*u*u-.059*tail]
    },{steps:ny,normal})
  }
}

// Blender의 베지어 중심선을 따라 납작한 단면을 회전한다. 두상의 국소 축척을 보정해
// 옆에서 볼 때 결이 둥글게 이어지고 가닥별로 하이라이트가 어긋나게 한다.
function comb(t:Tailor,id:number,base:string,tail:boolean){
  const cropped=id>=12,detail=t.studio&&!t.low
  if((!detail||id===4||id===5)&&!tail&&!cropped)return
  const locks=guides[id].filter(curve=>!!curve[0]===tail)
  for(const [j,curve] of locks.entries()){
    // 투블록과 스파이키 컷의 이마는 정수리 가이드와 분리해 아래에서 세밀하게 빗는다.
    if(id===13&&(j<8||j>=18&&j<23)||id===15&&j>=14&&j<19)continue
    // 묶은 머리 자체와 컷의 윤곽은 멀리서도 남긴다. 잔결부터 덜어낸다.
    if(!detail){
      if(tail&&j>=(t.low?3:5))continue
      if(cropped&&!t.low&&j>=locks.length-9&&id!==12)continue
      if(cropped&&t.low){
        // 정면 가닥만 남기면 교실 시점에서 뒤통수 두께가 갑자기 줄어든다.
        const back=id===15&&(j===9||j===13)||id===13&&(j===12||j===17)
        if(!back&&j>=(id===12?14:id===15?6:8))continue
      }
    }
    const n=(curve.length-1)/4
    const pts=Array.from({length:n},(_,i)=>{
      // 당겨진 뿌리에서부터 가방을 지나는 위치까지 자연스럽게 휜다.
      const v=i/(n-1)
      const flow=tail?(ponyRoot+.925)*smooth(.413,.783,v):0
      const curl=tail?.179*smooth(.814,1,v)-.036*Math.sin(11*v+3.7*j)*smooth(.417,.698,v):0
      const lift=tail?.081*Math.sin(9.42*v+.718*j)*smooth(.48,.74,v):0
      // 스포츠 컷 정수리의 짧은 끝은 앞쪽으로 누워 두피와 이어진다.
      const crop=id===12&&j>=7&&j<14?.048*smooth(.17,.88,v):0
      const fringe=id===12&&j<7?.008*smooth(.37,.923,v):0
      // 리젠트는 이마의 헤어라인에서 앞으로 살짝 일어선 후 정수리를 넘어간다.
      const swept=id===14&&j<7
      const roll=swept?Math.sin(pi*v)**1.6:0
      const side=id===14&&j>=7&&j<15
      const front=swept?1-smooth(.192,.627,v):0
      const edge=swept?.134*smooth(.304,.598,Math.abs(curve[1+i*4])):0
      const bend=side?.113+.056*Math.sin(pi*v):edge*roll
      const y=curve[2+i*4]-crop+.021*roll-.077*front*(1-v)**3-(side?.577:.23)*bend
      const z=curve[3+i*4]+fringe-flow+curl+.071*front-.074*roll
      const tuck=id===15?.096*smooth(-.78,-1.22,z):0
      return new Vector3(curve[1+i*4]*(1-bend)+lift-.021*roll,y*2.15,(z+tuck)*1.13)
    })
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
      return {side,up:normal.crossVectors(side,d),r:curve[4+i*4]*(tail?1-.463*smooth(.45,.981,i/(n-1)):1)}
    })
    const tint=tail?[1.07,.92,1.12,1.19,.97,1.21,1.03,1.18,.94][j]:[.94,1.24,1.065,.88,1.19][j%5]
    const fringe=id===12&&j<7
    const nx=detail?(tail?5:fringe?7:id===15?4:5):t.low?4:5
    const ny=detail?n-1:t.low?(tail?6:4):tail?10:7
    const depth=tail?.68:cropped?.396:.26
    if(detail&&tail){
      // 고무줄 부근에는 연결된 중심부를 남기고 어깨로 내려오면서 띠끼리 갈라지게 한다.
      // 늘어진 가닥의 폭과 법선을 매듭 → 굽은 등 → 끝 순서로 함께 회전시킨다.
      for(let k=0;k<5;k++){
        const seed=89*j+11*k+1051,d=variation(seed)-.5
        const phi=k*1.2566+.657*j
        const width=(k<2?.058:k===2?.027:k===3?.012:.006)*(.83+variation(seed+1)*.362)
        const normal=(u:number):XYZ=>{
          const {side,up}=frames[Math.round(u*(n-1))]
          const tilt=phi+d*u*1.26
          const a=Math.sin(tilt),b=Math.cos(tilt)
          return [side.x*a+up.x*b,side.y*a+up.y*b,side.z*a+up.z*b]
        }
        fibers(t,tone(base,tint*(1+d*.282)),seed,width,v=>{
          const f=v*(n-1),i=Math.min(n-2,Math.floor(f)),u=f-i
          const p=pts[i].clone().lerp(pts[i+1],u)
          const radius=mix(frames[i].r,frames[i+1].r,u)
          const lift=Math.sin(v*pi)*(.012+.039*k/4)+.084*smooth(.623,.984,v)
          const a=normal(v)
          p.x+=a[0]*(radius+lift)+d*.176*v**3
          p.y+=a[1]*(radius*.74+lift)-.181*d*v*v
          p.z+=a[2]*(radius*.736+lift)+.082*Math.sin(10*v+seed)*v*v
          return [p.x,p.y/2.15,p.z/1.13]
        },{steps:17,normal})
      }
      if(j>=4)continue
    }else if(cropped&&!t.low){
      // 짧은 컷은 옆으로 누운 가이드와 위로 세운 가이드가 섞인다.
      // 표면을 향한 쪽으로만 결을 얹고, 이마에 닿는 가장자리의 끝을 따로 갈라 준다.
      const bands=detail?(fringe?6:id===15?1:2):fringe?2:0
      const mid=pts[n>>1]
      const outward=Math.sign(frames[n>>1].up.dot(new Vector3(mid.x,mid.y-1.02,mid.z+.07)))||1
      for(let k=0;k<bands;k++){
        const seed=j*157+k*19+id*193,shift=variation(seed+1)-.5
        const flank=k%2?-1:1
        const w=(k<2?.067:k<4?.029:.009)*(.684+.577*variation(seed+3))
        const tip=.025+variation(seed+4)*.054
        const sample=(i:number,v:number)=>{
          const {r,side,up}=frames[i],s=Math.sin(pi*v)
          const spread=flank*(r*(.484+.168*k)+.038*s*shift+(fringe?.052:.09)*v**3*(.77+shift))
          const lift=outward*(r*depth*.918+.021*s+.008*v+.017*Math.cos(v*6+seed)*s*s)
          return pts[i].clone().addScaledVector(side,spread).addScaledVector(up,lift)
        }
        fibers(t,tone(base,tint*(.928+.372*shift)),seed,w,v=>{
          const at=v*(n-1),i=Math.min(n-2,Math.floor(at)),k=at-i
          const p=sample(i,v).lerp(sample(i+1,v),k)
          const end=v**3
          const u=pts[n-1].clone().sub(pts[n-2]).normalize()
          p.addScaledVector(u,end*tip)
          if(fringe){
            p.x+=shift*.067*end
            p.y-=.078*end
          }
          return [p.x,p.y/2.15,p.z/1.13]
        },{steps:detail?(fringe?11:8):6})
      }
    }else if(detail){
      // 각 다발의 곡선에서 몇 가닥만 원래 폭 바깥으로 흘린다. 뿌리와 매듭은 고정한다.
      const seed=71*j+id*97,drift=variation(seed+1)-.5
      fibers(t,tone(base,tint),seed,.009+.005*variation(seed),v=>{
        const index=v*(n-1),i=Math.min(n-2,Math.floor(index)),f=index-i
        const s=Math.sin(v*pi)
        const sample=(m:number)=>{
          const {side,up,r}=frames[m]
          const w=r*.29+.029*drift*s+.013*Math.sin(4*v+seed)*s*s
          const h=r*depth*.64+.013*s-.042*(1-s)**3
          return pts[m].clone().addScaledVector(side,w).addScaledVector(up,h)
        }
        const p=sample(i).lerp(sample(i+1),f)
        return [p.x*(1-smooth(.34,.86,Math.abs(p.x))*.109),p.y/2.15,p.z*.964/1.13]
      },{steps:14})
      continue
    }
    t.surface((u,v)=>tone(base,tint*(.817+.238*Math.cos(u*tau)+.161*Math.sin(v*pi)-.12*v)),nx,ny,(u,v)=>{
      const i=Math.round(v*(n-1)),{side,up,r}=frames[i]
      const taper=cropped?.981-(fringe?.522:id===15?.514:.193)*smooth(id===15?.385:.538,.997,v):1
      const p=pts[i].clone().addScaledVector(side,r*taper*Math.sin(u*tau)).addScaledVector(up,r*taper*depth*Math.cos(u*tau))
      if(fringe&&!t.low)p.lerp(pts[n-2],.173*v**9)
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
      [s*1.212,-.081,-.156,.187],[s*1.207,-.225,-.179,.143],
      [s*1.186,-.353,-.239,.094],[s*1.241,-.432,-.232,.042],[s*1.368,-.462,-.123,.002],
    ],[0,0,1],1.139,s)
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

// 묶음의 아랫면에서 바깥으로 돌아 정수리 쪽으로 들어가는 나선형 다발.
// 묶는 방향은 좌우가 반대이며, 중심에서 벗어난 끝 몇 가닥을 남긴다.
function coil(t:Tailor,base:string,side:number){
  const top=side===0,s=side||1
  const x=side*.679,z=top?-.268:-.397,y=top?1.026:.886
  const rx=top?.248:.304,ry=top?.131:.155,rz=top?.298:.377
  const spin=(t.low?1.039:2.397)*s
  function loop(a:number,v:number,puff=0):XYZ{
    const theta=a+spin*v+.234*Math.sin(a*2+v)
    const lat=(v-.5)*pi,d=Math.cos(lat)
    const roll=.061*Math.cos(6*a+.84*v)+.041*Math.sin(3*a+2.7*v)
    const h=Math.sin(lat)*(.978+.049*Math.cos(a*5)*d)
    const r=d*(1+roll+.047*Math.sin(v*pi*3+theta))+puff
    return [x+rx*(r*Math.sin(theta)+.111*s*h),
      y+ry*(h-.082*s*Math.sin(theta)*r-.194*smooth(.834,1,v)),
      z+rz*(r*Math.cos(theta)-h*.221)]
  }
  const nx=t.low?6:t.studio?18:12,ny=t.low?4:t.studio?11:7
  t.surface((u,v)=>tone(base,.741+.304*Math.sin(v*pi)+.145*Math.cos(u*tau*6+.684*v)),
    nx,ny,(u,v)=>loop(u*tau,v),0,(u,v)=>[u*1.184,v,1,-1])
  if(!t.low){
    const count=t.studio?12:5
    for(let j=0;j<count;j++){
      const seed=319+side*213+17*j,offset=variation(seed+2)
      const a=(j+.454*offset)/count*tau
      const at=(v:number)=>loop(a+.148*s*Math.sin(v*pi+.74*j),.047+.916*v,
        (.069+.082*offset)*Math.sin(v*pi))
      fibers(t,tone(base,.84+.423*variation(seed)),seed,[.049,.025,.011][j%3],at,{
        steps:t.studio?12:7,normal:v=>{const [u,h,w]=at(v);return [u-x,(h-y)*2.15,w-z]},
      })
    }
  }
  t.material=CLOTH
  t.oval(top?'#72d1ac':'#ef8f9b',[x,y-.088,z+.175],[.217,.043,.144],t.low?5:10,t.low?3:5)
  if(!t.low)t.oval('#ffd899',[x+.055,y-.086,z+.298],[.051,.029,.048],8,4)
  t.material=HAIR
  if(!top||t.low)return
  stream(t,tone(base,1.104),[[0,1.04,z,.056],[.118,1.157,z,.068],
    [.246,1.201,z+.026,.057],[.381,1.173,z+.064,.036],[.474,1.095,z+.051,.001]],[0,0,1],1)
  for(let j=0;j<(t.studio?13:4);j++){
    const seed=311+j*47,f=variation(seed)
    fibers(t,tone(base,.847+f*.445),seed,j%3?.017:.043,
      arc([.037,1.117,z],[.143,1.252+.041*f,z+.141],[.449,1.22,z+.167-.319*f],
        [.503+.128*(f-.5),1.018+.126*variation(seed+1),z+.117-.198*f]),
      {normal:[0,1,1],steps:t.studio?12:7})
  }
}

export function makeHair(t:Tailor,head:Bone,spine:Bone,look:Look,collar:Bone){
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
  const gathered=pony||buns||apple||twin
  const parted=apple||long||buns||swept||look.hair===12||look.hair===14
  const crown=short?.081:split?.014:pony?-.056:long?-.078:swept?.138:.025
  const peak=1.012
  const count=curls?13:pony?12:short?9:split?11:bob?14:10
  const dandy=look.hair===13,spiky=look.hair===15

  // 이마 위의 끝선. 빗는 방향과 길이는 가닥마다 이 선을 기준으로 잡는다.
  function fringeLine(angle:number){
    const x=.943*Math.sin(angle),a=Math.abs(x)
    const side=smooth(.288,.47,a),ear=smooth(.477,.748,a)
    if(dandy)return .472+.098*sat((x+.485)/.706)-.095*smooth(.184,.483,x)
      -.033*smooth(.309,.486,-x)-.054*ear+.013*bump(x+.273,.164)
    if(short)return .484+.079*sat((.51-x)/.705)-.107*smooth(.224,.499,-x)
      -.047*smooth(.295,.494,x)-.063*ear+.008*bump(x-.294,.099)
    if(split)return .512+.042*bump(x-.018,.068)-.059*side-.061*ear
    if(curls)return .519-.066*smooth(.192,.458,a)-.051*ear
    if(pony)return .519-.062*smooth(.25,.476,a)-.082*ear
    if(twin)return .534-.224*x*x-.032*side
    if(wave)return .512+.072*bump(x-.234,.119)-.054*side-.054*ear+.018*bump(x+.257,.124)
    if(spiky)return .505-.024*x*x-.059*side-.042*ear
    return .515-.01*bump(x,.15)-.058*side-.058*ear
  }

  // 이마, 관자놀이, 귀 위, 목덜미까지 하나의 곡선으로 연결한 헤어라인.
  function hairline(theta:number){
    const x=Math.abs(theta)
    const side=smooth(.426,1.107,x)
    const ear=.354+.141*bump(x-1.468,.422)-.042*bump(x-1.032,.211)
      +.003*Math.sin(theta*9-.19)
    // 6:4 가르마·올림머리도 양 관자놀이를 완만한 활 모양으로 감싸게 한다.
    const peakY=swept?.64+.036*bump(theta-.271,.271):long?.653:apple?.662:
      buns?.644:look.hair===14?.665-.028*bump(theta+.121,.273):look.hair===12?.648:.618
    const arc=peakY-(parted?.105:.074)*Math.min(1,x*x*1.827)+.007*Math.sin(7*theta+look.hair)
      +.005*Math.cos(theta*13-.8)+.004*Math.sin(theta*23+.193)
    if(cropped){
      const fade=mix(arc,ear+(look.hair===13?.013:.009),side)
      const nape=[.269,.221,.236,.197][look.hair-12]+.009*Math.cos(7*theta)+.006*Math.sin(21*theta)
      return mix(fade,nape,smooth(1.598,2.41,x))
    }
    if(bob||long){
      const hem=wave?.107+.016*Math.sin(5*theta+.4)+.009*Math.cos(8*theta)
        :bob?.112+.008*Math.sin(6*theta+.49):.124+.036*Math.cos(theta*5)
      // 가방 손잡이 위의 목덜미만 짧게 정리하고 옆머리는 원래 길이로 남긴다.
      const nape=long?.219*smooth(1.231,2.42,x):0
      return mix(arc,hem+nape,smooth(.61,1.249,x))
    }
    const fringe=mix(arc,ear+(gathered?.006:0),side)
    const nape=gathered?.234+.016*Math.cos(theta*(twin||buns?2:3)):
      (swept?.238:short?.224:curls?.181:split?.209:.22)+.008*Math.cos(theta*9+.177)+.014*Math.sin(theta*6)
    const wisp=gathered?.009*Math.sin(17*theta)-.024*bump(x-2.814,.196):0
    return mix(fringe,nape+wisp,smooth(1.56,gathered?2.55:2.412,x))
  }

  // 머리 모양의 곡률을 먼저 정하고, 가르마와 헤어라인 사이를 감싸는 방향으로 잔결을 놓는다.
  function sphere(angle:number,y:number,offset:number):XYZ{
    const lower=bob||long?Math.max(.436,y):y
    const k=(lower-.478)/(peak-.478)
    const radius=Math.sqrt(Math.max(0,1-k*k))
    const fall=bob||long?smooth(.505,.075,y):0
    const x=crown*smooth(.731,peak,y)
    const folded=wave?.023*smooth(.236,.048,y):bob||long?.086*smooth(.244,.024,y):0
    const r=radius+offset-folded
    const d=Math.cos(angle)
    const taper=(bob||long?0:gathered?.137:.126)*smooth(.522,.176,y)
    return [x+Math.sin(angle)*r*(.943+.048*fall-taper),y,d*r*(.972+.044*fall-taper)-.067-.041*fall]
  }

  const knot=pony?[0,.235,-1.005]:twin?[.873,.215,-.384]:buns?[.652,.711,-.264]:apple?[0,.98,-.199]:undefined
  function shell(u:number,v:number):XYZ{
    const theta=(u-.5)*tau
    const bottom=hairline(theta)
    // 물결 중심부에서 세로 간격을 좁힌다. 정수리에서는 기존 둥근 돔의 밀도를 유지한다.
    const section=wave?v-mix(.091*Math.sin(pi*v)+.036*Math.sin(2*pi*v),.073*Math.sin(2*pi*v),
      smooth(2,2.73,Math.abs(theta)))*smooth(.9,1.32,Math.abs(theta)):1-(1-v)**1.89
    let y=mix(bottom,peak,section)
    // 속머리는 가닥 끝보다 위로 숨기고 귀 앞에서 비스듬히 좁힌다.
    // 단발의 옆선은 속머리와 이어져 있어 이마 쪽만 올린다.
    const fringe=parted?0:bob?smooth(.72,.51,Math.abs(theta)):smooth(1.18,.73,Math.abs(theta))
    if(fringe){
      const rim=fringeLine(theta)+(pony?.107:.074)
      y+=(rim-bottom)*fringe*smooth(.26,0,v)
    }
    const front=smooth(2.21,.57,Math.abs(theta))
    const flow=swept?.361:short?.376:split?.164:pony?-.231:long?-.197:.092
    const twist=flow*smooth(.531,peak,y)*front+.177*Math.sin(2*theta)*Math.sin(v*pi)
    const curlPhase=theta*count+1.143*Math.sin(3*theta+3*v)+.962*Math.sin(7.62*v-.38)
    const back=gathered?smooth(.8,1.54,Math.abs(theta)):0
    const w=curls?.026:cropped?.009:wave?mix(.016,.025,smooth(2,2.73,Math.abs(theta))):.02
    const parting=wave?.031*bump(theta-.226,.079)*front:swept?.043*bump(theta-.218+.152*v,.092):0
    const wavelet=w*Math.cos(curlPhase)+.008*Math.cos(curlPhase*2)
    const ridge=(.016*Math.sin(theta*7+3*v)+.011*Math.cos(theta*4+1.98*v))*Math.sin(pi*v)
    const rise=(.012+mix(wavelet,.008*Math.sin(theta*11+v*5),back)-parting)*(1-v)+ridge*(1-back)
    const clip=cropped?(.039+.09*smooth(.9,1.47,Math.abs(theta)))*smooth(.9,.54,y):0
    const tuck=(gathered?.077*back*smooth(.67,.254,y):0)+(bob||long?0:.092*smooth(1.69,2.39,Math.abs(theta))*smooth(.461,.214,y))
    const thick=(pony?.009:.022)*(1-v)-(cropped?.031:.043+.021*Math.sin(theta*8))*smooth(.168,0,v)-clip-tuck
    const hairRoot=smooth(1.054,.651,Math.abs(theta))*smooth(.276,0,v)
    const temple=.047*bump(Math.abs(theta)-.897,.256)*smooth(.813,.584,y)
    let angle=theta+twist*(1-back)
    if(wave){
      // 정수리의 한 줄에서 양쪽으로 갈라져 아래로 갈수록 넓어지는 빗살 방향.
      const center=low?tau/24:studio?3*tau/76:2*tau/54
      const dx=theta-center
      const turn=Math.asin(Math.min(.76,(.229-.2*(y-.602))/Math.max(.12,.943*Math.sqrt(1-((y-.478)/.534)**2))))
      const part=turn+dx*(.42+.68*smooth(.009,.166,Math.abs(dx)))+.094*Math.tanh(7*dx)*smooth(.93,.539,y)
      angle=mix(angle,part,smooth(.573,.721,y)*smooth(.986,.932,y)*smooth(.49,.065,Math.abs(dx)))
    }
    // 묶은 머리의 별핀 아래는 빗어 올린 다발 사이로 두피가 비치지 않게 받친다.
    const pin=pony?.058*bump(theta-.736,.245)*smooth(.864,.721,y)*smooth(.45,.566,y):0
    const inner=-.033+.029*fringe+.012*Math.sin(theta*15)
    const pos=sphere(angle,y,temple+pin+mix(rise+thick,inner,hairRoot))
    if(gathered)pos[0]*=1-.069*back*smooth(.902,.387,y)
    if(curls)pos[1]+=(.019+.013*Math.cos(curlPhase))*Math.sin(pi*v)
    return pos
  }

  // 별도 고리 대신 원래 두피의 세로 표본을 늘려 S자의 굴곡을 따라 광택을 잇는다.
  const nx=low?(wave?24:bob||long||cropped?26:22):studio?76:54
  const ny=wave?(low?13:studio?27:20):curls?(low?7:studio?18:14):low?(bob||long||cropped?6:5):studio?13:9
  t.surface((u,v)=>{
    const theta=(u-.5)*tau
    const mod=Math.cos(theta*count+1.143*Math.sin(3*theta+3*v)+.962*Math.sin(7.62*v-.38))
    if(cropped){
      const fade=smooth(.9,1.49,Math.abs(theta))*(1-smooth(.02,.27,v))
      return tone(base,.734+.365*smooth(.12,.56,v)+.067*mod+.419*fade)
    }
    const back=long?smooth(.95,1.793,Math.abs(theta)):0
    return tone(base,mix(.642,.976,back)+mix(.456,.087,back)*smooth(-.01,.47,v)+.099*mod*(1-v)*(1-.59*back))
  },nx,ny,shell,0,(u,v)=>{
    if(knot)return [knot[0],knot[1],1,.681*knot[2]-2]
    return [u*4,v*1.314,long?2.5:1,0]
  })
  // 가장자리 아래의 색은 한 톤 눌러 귀와 목이 맞닿는 틈을 메운다.
  t.surface(tone(base,.621),nx,bob?2:low?1:2,(u,v)=>{
    const [x,y,z]=shell(u,0)
    const theta=(u-.5)*tau
    const ear=bob||long?0:bump(Math.abs(theta)-1.855,.5)
    const r=1-(.282-.085*ear)*(1-Math.sin(pi*v*.5))
    const lining=bob?.32*smooth(1.13,1.76,Math.abs(theta)):0
    // 목 옆에서 보이는 안쪽 끝을 말아 넣는다. 겉머리의 물결과 옆선은 그대로 둔다.
    const inside=wave?smooth(1.97,2.44,Math.abs(theta))*Math.sin(pi*v):0
    const lip=inside*(.083+.012*Math.sin(9*theta+.55)+.006*Math.sin(17*theta))
    const temple=parted?0:bob?smooth(.72,.51,Math.abs(theta)):smooth(1.53,1.06,Math.abs(theta))
    return [r*x,y+(.068+.044*ear+lining)*(1-v)**2+(.075*temple-.023)*Math.sin(pi*v)-lip,r*z]
  },0,(u,v)=>[u*4,v*.117,1,-.75])

  if(!low){
    groom(t,look.hair,base,shell,knot)
    if(parted){
      // 올림머리의 짧은 잔털은 두피 위에 거의 눕혀 빗는다. 가르마를 기준으로 갈라지며,
      // 정면의 짧은 끝에서 관자놀이의 긴 가닥으로 이어지도록 양 끝만 더 내린다.
      const count=studio?(long?20:32):12
      for(let j=0;j<count;j++){
        const seed=15857+look.hair*233+19*j,f=variation(seed)
        const a=(j+f*.681)/count*1.816-.903,side=Math.sign(a-(swept?.237:long?-.178:0))
        const edge=smooth(.2,.809,Math.abs(a)),bend=look.hair===14?.165:side*(cropped?.062:.163)*(1+f)
        const lean=(look.hair===14?.022:.038)*variation(seed+1)+edge*.056,brush=j%3===0
        const width=studio?(brush?.015:.058)*(.674+.671*f):.071
        const end=hairline(a)-lean*(brush?1.367:.874)
        fibers(t,tone(base,.736+variation(seed+2)*.425),seed,width,v=>{
          const root=1-v,angle=a-bend*root+side*.041*Math.sin(pi*v)
          const y=end+(.916-end)*(1-v)**1.319
          return sphere(angle,y,.008+.036*Math.sin(pi*v)-.074*root**3-.013*v**5)
        },{steps:studio?10:6})
      }
    }
    // 귀 앞쪽의 짧은 잔머리. 좌우의 끝 높이와 휘는 방향을 완전히 맞추지 않는다.
    for(const s of [-1,1]){
      if(!long&&!bob){
        // 귓바퀴 뒤에서 목덜미로 휘는 곳은 짧은 속머리가 겉머리 밑으로 들어간다.
        if(studio)for(let j=0;j<8;j++){
          const id=5811+look.hair*13+j*23+s,n=variation(id),bend=variation(id+1)
          const theta=1.572+(gathered?.163:.072)*(j+n),length=(.023+.057*bend)*smooth(1.564,1.876,theta)
          const sweep=twin||buns?.28+.14*bend-.903*smooth(1.769,2.425,theta):gathered?.33+.162*bend:-.136
          const width=gathered?.007+.008*n:.015+.022*n
          fibers(t,tone(base,.728+.31*n),id,width,v=>{
            const a=Math.min(pi,theta+sweep*(1-v)+.049*Math.sin(pi*v)*bend)
            const [x,y,z]=shell(.5+s*a/tau,(twin?.123:gathered?.196:.276)*(1-v)**1.74)
            const r=.963+(gathered?.054:.082)*Math.sin(pi*v)-.096*v**3
            return [x*r,y-length*v**4,z*r-.049*bend*v**3]
          },{steps:8})
        }
        const locks=studio?(twin?6:cropped?16:10):3
        for(let j=0;j<locks;j++){
          const seed=6929+look.hair*173+j*11+s,f=variation(seed),r=variation(seed+1)
          const a=.783+.655*((j+f)/locks),round=smooth(1.102,1.411,a)
          const y=hairline(a)-(.046+.088*r)*(1-.85*round)
          const w=(j%3===0?.014:.031)*(.61+.661*f),curve=.021+.083*r
          fibers(t,tone(base,.776+f*.293),seed,w,v=>{
            const sweep=gathered?(.23+.22*f)*smooth(.945,1.329,a):0
            const angle=s*(a+sweep*(1-v)-curve*Math.sin(pi*v)+.068*(f-.56)*v*v)
            const z=.02+.031*Math.sin(pi*v)-.085*(1-v)**3-.102*sweep
            return sphere(angle,mix(.752+.075*r,y,v),z)
          },{steps:studio?10:6})
        }
      }
      const amount=studio?(gathered?6:4):1
      for(let j=0;j<amount;j++){
        const seed=419+look.hair*937+13*j+s
        const r=variation(seed),drift=variation(seed+1)
        const y=(bob||long?.049:cropped?.319:gathered?.263:.306)+r*(gathered?.133:.078)
        const z=.379+.107*drift
        const spread=j%2?.78:.826
        const weight=studio?(j?.013+.006*drift:.033):.025
        fibers(t,j%2?soft:base,seed,weight,arc([s*.614,.787,.506],
          [s*(spread+.116),.651,z+.09],[s*(spread+.02),y+.104,z-.155*drift],
          [s*(bob||long?.719:.73-.095*r),y,z+.073*r]),{steps:studio?12:6})
      }
      if(studio&&(gathered||short||bob||swept||split)){
        // 귀 앞쪽 뿌리는 겉머리 안에서 시작해 관자놀이 아래로 가늘게 흐른다.
        for(let j=0;j<(pony||bob?7:4);j++){
          const seed=3291+17*j+53*s+look.hair,offset=variation(seed)
          const tip=(bob?.011:gathered?.238:.253)+.091*offset
          const reach=.039*variation(seed+1),bend=bob?.122:.036
          fibers(t,tone(base,.754+.401*offset),seed,j<2?.025:.011+reach*.137,
            arc([s*.523,.776,.583],[s*(.786+reach),.566,.581+reach],
              [s*(.782+bend),tip+.124,.411-.137*offset],[s*(.713+.086*offset),tip,.336+.122*offset]),
            {steps:12})
        }
      }
    }
  }
  // 다발의 안쪽은 닫힌 단면으로 남기고, 바깥쪽은 같은 곡선에서 폭·길이를 달리해 빗는다.
  // 가르마에서 이마로 떨어지며 비치는 잔머리까지 한 뼈와 한 재질을 쓴다.
  let tuftID=0
  function tuft(color:string,nodes:Knot[],fine=false){
    if(fine&&low)return
    const id=tuftID++,n=low?(wave?5:4):studio?(fine?6:8):6
    const m=curls?(low?4:studio?13:10):low?(wave?4:3):studio?10:7
    const [tipAngle,tipY]=nodes[0]
    const bang=Math.abs(tipAngle)<.868&&tipY>.353
    const side=tipAngle<0?-1:1
    const onFace=bang||Math.abs(tipAngle)<1.27
    function section(v:number,k:number,round:number,drift=0,drop=0,rise=0):XYZ{
      const [angle,height,w,r]=spline(nodes,v)
      const tip=1-smooth(0,.393,v),root=smooth(.543,1,v)
      const width=Math.max(.001,w)*(.966-.242*tip)
      const angleShift=k*width*(bang?1-.365*tip:1)+drift*tip
      const depth=round*Math.max(.001,r)*((bang?.746:.687)-.154*tip)
      const lift=.018*k*k*Math.sin(v*pi)+.012*Math.sin(5*v+id)*angleShift
      const y=Math.min(peak,height+lift-drop*(drop<0?(1-v)**2:tip))
      const tuck=.095*root+(bang?.003:.021)*tip+(onFace?.014:.029)
      return sphere(angle+angleShift,y,depth+.017*Math.sin(pi*v)-tuck+rise)
    }
    const retreat=bang?.019:.008
    t.surface((u,v)=>{
      const f=Math.cos((u-.5)*tau)
      return tone(color,(.687+.242*f+.12*smooth(.01,.46,v))*(1+.081*Math.cos(tau*u*4+v+id)))
    },n,m,(u,v)=>{
      const a=(u-.5)*tau
      return section(v,Math.sin(a),Math.cos(a),0,-retreat,.008*(1-v))
    },0,(u,v)=>[id*.34+.148*Math.sin(tau*(u-.5)),.878*v,2,Math.max(0,Math.cos((u-.5)*tau))])
    if(low)return
    const strands=studio?(bang?12:fine?3:onFace?5:4):bang?3:1
    for(let j=0;j<strands;j++){
      const seed=913*look.hair+id*73+j*11
      const thin=studio&&j>=(bang?5:strands*.5),free=studio&&j===strands-1
      // 0, -한쪽, +반대쪽 순으로 채워 안쪽 다발이 새로 보이는 구간에도 틈이 남는다.
      const dist=bang&&studio?[0,-.43,.42,-.71,.72,-.21,.225,.589,-.84,.96,-.542,-.986][j]:
        (j%2?1:-1)*((j+1)>>1)/Math.ceil(strands*.5)
      const bend=1.26*dist+.19*(variation(seed)-.5)
      const reach=variation(seed+1)
      const width=(free?.006:thin?.011:studio?.039:.051)*(.71+.593*variation(seed+2))
      const offset=(bang?.076:.094)*bend+.029*(variation(seed+3)-.5)
      const fall=bang?.004*reach-.02*(1-reach):.003+.048*reach
      const drift=variation(seed+4)-.5
      const tint=.803+variation(seed+5)*.514
      fibers(t,tone(color,tint),seed,width,u=>{
        const v=(1-u)*(.868+.132*reach)
        const k=bend*(.81+.17*Math.sin(3.9*v+seed))+drift*.34*Math.sin(pi*v)
        const puff=(free?.031:thin?.022:.013)*Math.sin(pi*u)**.75
        const turn=offset+side*(bang?.004:.027)+drift*.084*Math.sin(3.43*u)
        return section(v,k,Math.sqrt(Math.max(.032,1-.93*k*k)),turn,fall,
          puff+.029*(1-smooth(0,.329,v))-.05*smooth(.62,.96,v))
      },{steps:studio?(onFace?13:10):6})
    }
  }
  // 닫힌 다발의 안쪽 면을 끝의 빗살과 잔가닥으로 나눠 쓴다.
  function bangs(edges:number[],turns:number[],part:number){
    for(const [i,turn] of turns.entries()){
      const id=tuftID++,color=i%3===1?mid:base
      const left=edges[i],right=edges[i+1],span=right-left,center=(left+right)/2
      const root=part+.37*center,seed=913*look.hair+id*73
      const nx=low?(wave?10:curls?8:6):studio?12:8
      const ny=low?2:studio?(curls?8:6):curls?6:3
      const bend=curls?.091*Math.cos(i*3.77):wave?.079*Math.cos(i*1.6):0
      function end(u:number){
        if(curls)return (.037+.006*Math.sin(4*i))*(2*u-1)**2-.012
        if(spiky)return .043*Math.abs(1-2*(u*2%1))**1.45
        return .004*Math.sin(7*u+id)
      }
      function path(angle:number,v:number,rise:number,puff:number):XYZ{
        const temple=smooth(.851,1.047,Math.abs(angle))
        const bottom=mix(fringeLine(angle),bob?.46:.49,temple)
        const height=mix(bottom,.975,v)+rise
        const h=sat((height-bottom)/(.975-bottom))
        const u=sat((angle-left)/span)
        const next=u<.5?i-1:i+1
        const edge=smooth(.19,.5,Math.abs(u-.5))
        const lean=mix(turn,turns[next]??turn,edge*.5)
        const sweep=lean*(1-(1-h)**(wave?2.3:2.85))
        const a=mix(angle-sweep+bend*(1-edge)*Math.sin(tau*h),root,smooth(.34,1,h))
        const depth=.011+.064*Math.sin(pi*h)-.118*smooth(.6,1,h)+puff-.042*temple*(1-h)**3
        return sphere(a,height,depth)
      }
      t.surface((u,v)=>tone(color,.847+.177*Math.sin(u*pi)+.055*Math.sin(15*u+id)+.081*v),
        nx,ny,(u,v)=>{
          const k=Math.round(u*nx),noise=variation(seed+17*k)
          const point=k%2===1
          const spread=1+(low?.43:.28)*Math.sin(pi*v)+(low?.124:.076)*(1-v)
          const angle=center+span*((u-.5)*spread+(noise-.5)*.61/nx)
          const veil=pony?smooth(.57,.285,Math.abs(angle)):0
          const tooth=short?.026:pony?.014+.023*veil:curls?.008:spiky?.01:.018
          const notch=low&&!spiky&&!curls?.017+.009*noise:tooth*(.37+.62*noise)
          const tip=point?.011*(noise-.5):notch
          // 교실은 첫 줄이 곧 머리끝이고, 가까이서는 그 아래로 잔가닥을 내린다.
          const hem=spiky?.001:curls?-.002:pony?.001:-.005
          const lift=low?hem:pony?.009+.041*veil:spiky?.006:curls?(studio?.012:.004):studio?.021:.009
          const rise=(tip+end(u)+lift)*(1-v)**7
          const puff=(.029*Math.sin(u*pi)-.022)*(.43+.57*Math.sin(v*pi))
          return path(angle,low&&v===.5?.32:v,rise,puff)
        },0,(u,v)=>[id*.34+.29*u,.878*v,2,Math.sin(u*pi)])
      if(low)continue
      // 긴 가닥은 정수리부터, 가는 가닥은 이마 위에서 갈라진다.
      const outer=short&&i===0
      const count=studio?(outer?5:wave?10:12):outer?1:3
      const extra=studio?2:curls?2:3
      // 폭이 다른 띠를 섞되 한 자리에 겹치지 않게 순서를 바꾼다.
      const total=count+extra,stride=total===5?3:5
      for(let j=0;j<total;j++){
        const key=seed+j*11,r=variation(key+1)
        const fine=j>=count,thin=studio&&j>=(outer?3:5)
        const width=(studio&&j===count-1?.007:fine||thin?.016:studio?.039:.051)*(.71+.593*variation(key+2))
        const u=(j*stride%total+.19+.62*variation(key))/total
        const a=mix(left,right,u)
        const fall=(spiky||curls&&!studio?.012:curls?.017:studio?.021:.016)*(r-.5)-.002+end(u)
        const steps=fine?(studio?4:6):studio?(wave?10:13):6
        fibers(t,tone(color,.825+variation(key+5)*.465),key,width,v=>{
          const f=1-v,h=(fine?.183:.87+.125*r)*f*(.24+.76*f)
          const drift=(variation(key+4)-.5)*(wave?.13:.072)*Math.sin(pi*v)
          return path(a+drift,h,fall*v**4,.009+.019*Math.sin(pi*v)-.036*f**4)
        },{steps,taper:pony?.79:bob?.56:spiky||curls?.18:.43})
      }
    }
  }
  if(cropped){
    comb(t,look.hair,base,false)
    if(dandy)bangs([-.98,-.697,-.456,-.201,.022,.24,.528,.985],[-.16,-.29,-.347,-.39,-.31,-.156,.14],.293)
    if(spiky)bangs([-.98,-.714,-.416,-.162,.068,.331,.624,.973],[-.218,-.13,-.155,-.218,-.117,.08,.167],.279)
    dress(t,head,look)
    headpiece(t,head,look.top,look.hair,pigment('topColor',look.topColor))
    return {tail:undefined,curtain:undefined}
  }
  if(apple||buns){
    const start=t.vertexCount
    for(const s of apple?[0]:[-1,1])coil(t,base,s)
    // 두피에 닿는 부분을 기준으로 묶어 올린 다발의 볼륨을 남긴다.
    if(buns)t.fit(start,(x,y,z)=>{
      // 바깥쪽 묶음의 밑면은 안으로, 위쪽은 두피 법선 방향으로 기울인다.
      const s=Math.sign(x),rise=(y-.891)*smooth(.957,.887,y)
      return [x+s*.486*rise,y+.29*(y-.806),z-.152*rise]
    })
  }
  if(comma){
    tuft(mid,[[.078,.431,.001,.004],[-.147,.485,.095,.082],[-.265,.641,.156,.136],[-.22,.83,.248,.112],[.124,.989,.01,.012]])
    tuft(base,[[.768,.38,.003,.003],[.684,.589,.159,.089],[.393,.797,.223,.128],[.134,.986,.002,.005]])
    tuft(soft,[[-.835,.44,.003,.003],[-.763,.68,.206,.12],[-.469,.806,.194,.162],[.076,.968,.003,.002]])
  }else if(short){
    bangs([-.995,-.626,-.31,-.064,.217,.527,.983],[-.095,.146,.332,.231,.338,.19],-.24)
  }else if(pony){
    bangs([-.97,-.61,-.316,-.084,.206,.54,.969],[-.173,-.064,.092,.17,.187,.145],-.293)
  }else if(twin){
    bangs([-.984,-.603,-.32,.006,.31,.576,.989],[-.134,-.139,-.083,.079,.113,.158],.053)
  }else if(swept){
    // 가르마를 기준으로 넓은 왼쪽은 길게, 오른쪽은 귀 뒤를 향해 짧게 빗는다.
    tuft(base,[[-.985,.472,.003,.004],[-.844,.604,.133,.062],[-.612,.752,.264,.092],
      [-.162,.877,.328,.09],[.249,.969,.023,.004]])
    tuft(mid,[[-.794,.407,.001,.003],[-.688,.526,.216,.089],[-.429,.643,.345,.126],
      [-.098,.85,.296,.129],[.236,.947,.019,.018]])
    tuft(base,[[-.571,.469,.003,.002],[-.347,.564,.164,.093],[-.093,.672,.238,.134],
      [.126,.837,.171,.104],[.275,.93,.003,.002]])
    tuft(mid,[[.957,.497,.003,.001],[.831,.632,.154,.068],[.651,.746,.204,.093],
      [.474,.847,.127,.079],[.387,.931,.004,.003]])
    tuft(base,[[.719,.596,.004,.003],[.584,.695,.114,.091],[.489,.791,.123,.089],
      [.419,.864,.079,.061],[.393,.929,.003,.002]],true)
  }else if(curls){
    bangs([-.98,-.596,-.266,-.056,.201,.56,.97],[-.116,.092,.088,-.037,-.123,.095],.063)
  }else if(wave){
    bangs([-.966,-.61,-.406,-.219,-.013,.243,.562,.959],[-.32,-.43,-.464,-.483,-.371,.281,.294],.262)
    // 기존 단발 옆머리의 가닥 순서를 유지한다.
    tuftID=6
  }else if(bob){
    bangs([-.965,-.599,-.388,-.141,.141,.365,.587,.967],[-.107,-.046,-.037,-.012,.011,.039,.11],.102)
  }else if(split&&!apple){
    bangs([-.981,-.583,-.28,.018,.302,.585,.987],[-.117,-.192,-.178,.171,.189,.107],.014)
  }else{
    const part=split?.051:-.221
    for(const side of [-1,1]){
      tuft(side<0?base:mid,[[side*.901,split?.361:.342,.003,.002],[side*.792,.476,.144,.068],
        [side*.638,.624,.222,.098],[side*.353+part*.59,.828,.31,.089],[part,.983,.012,.002]])
      tuft(side>0?base:mid,[[side*(split?.721:.762),split?.425:.39,.004,.002],
        [side*(split?.589:.565)+part*.129,.534+.012*side,.14,.079],
        [side*.317+part*.59,.601+.043*side,.226,.125],[side*.147+part*.84,.853,.218,.092],[part,.968,.001,.002]])
    }
  }
  for(const side of [-1,1]){
    if(bob){
      tuft(mid,[[side*1.112,wave?.064:.102,.071,.014],[side*1.091,.186,.205,.071],
        [side*1.076,.363,.225,.098],[side*.98,.641,.212,.118],[side*.832,.811,.242,.105],[side*.566,.922,.01,.004]])
    }else if(long){
      tuft(mid,[[side*.934,-.053,.012,.001],[side*1.038,.106,.187,.096],[side*1.027,.369,.225,.113],
        [side*.98,.641,.212,.118],[side*.832,.811,.242,.105],[side*.566,.922,.01,.004]])
      tuft(base,[[side*1.669,.074,.008,.006],[side*1.44,.167,.289,.045],
        [side*1.435,.447,.347,.112],[side*1.321,.698,.313,.105],[side*1.066,.917,.015,.002]])
    }else if(pony){
      tuft(base,[[side*1.059,.436,.003,.003],[side*1.049,.592,.139,.053],[side*.922,.696,.232,.071],
        [side*.816,.833,.246,.062],[side*.697,.932,.154,.054],[side*.584,.978,.003,.002]])
    }else{
      tuft(base,[[side*1.171,.308,.002,.002],[side*1.126,.455,.146,.084],[side*1.147,.653,.211,.077],
        [side*.987,.802,.205,.074],[side*.656,.923,.01,.01]])
      tuft(soft,[[side*.992,.384,.003,.002],[side*1.051,.536,.127,.08],
        [side*.861,.683,.204,.118],[side*.744,.813,.186,.083],[side*.692,.913,.014,.005]],true)
      tuft(base,[[side*1.981,.236,.002,.001],[side*1.919,.363,.161,.055],
        [side*1.749,.539,.224,.066],[side*1.588,.713,.226,.053],[side*1.49,.913,.007,.003]],true)
      if(!twin)tuft(base,[[side*2.207,.178,.003,.002],[side*2.195,.323,.211,.057],
        [side*2.136,.513,.256,.088],[side*2.116,.745,.236,.073],[side*2.292,.924,.019,.002]],true)
    }
  }
  if(!wave)comb(t,look.hair,base,false)
  // 목선과 두상은 정지 자세의 좌표계가 같으므로 모발의 무게만 나눌 수 있다.
  dress(t,head,look,bob?collar:undefined)
  headpiece(t,head,look.top,look.hair,pigment('topColor',look.topColor))
  if(pony) {
    t.at(head)
    t.material=METAL
    t.fixedPart([.684,.656,.699],.747,()=>{
      t.oval('#e1a232',[0,0,-.029],[.096,.044,.078],low?5:9,low?3:6)
      t.star('#ac621f',0,-.007,.026,.152,1,.652)
      t.star('#ffce46',0,0,.038,.143,1,.652)
      if(!low)t.oval('#fff3bb',[-.019,.016,.063],[.022,.014,.018])
    })
  }

  const tail=twin||pony?t.joint('묶음머리',head,0,twin?.598:ponyHeight,twin?headDepth(.598,-.353):ponyRoot):undefined
  if(twin&&tail){
    twins(t,base)
    // 리본의 앞뒤 면은 유지하고 뒤쪽 머리 다발의 윗선만 낮춘다.
    t.dressHair(tail,(x,y,z)=>{
      const root=smooth(-.19,.113,y)
      return [x*(1-.028*root),y-.079*root*smooth(-.791,-1.107,-Math.abs(x))+.028*smooth(-.17,-.38,y),z]
    })
  }
  if(pony) {
    t.material=HAIR
    comb(t,look.hair,base,true)
    if(tail){
      // 전신 카메라에서 올려 묶은 윗가닥이 정수리와 겹치도록 매듭 뒤의 호만 낮춘다.
      // 큰 가방을 피하는 회전과는 분리하고, 늘어지는 끝은 원래 위치에 둔다.
      t.dressHair(tail,(x,y,z)=>{
        const d=-z,bag=look.bag<2?.151*smooth(-.39,.018,y)*smooth(.026,-.147,z):0
        const c=Math.cos(bag),s=Math.sin(bag)
        // 끈 바로 뒤에서 상승한 다음 둥글게 방향을 바꾼다. 끝의 기존 가방 여유는 남긴다.
        const bend=.092*smooth(.075,.384,d)+.084*smooth(.28,.621,d)
        const root=smooth(-.692,.084,y)
        const drop=(bend+.036*smooth(.021,.221,d))*root-.089*smooth(.057,.586,d)
        return [x,c*y+s*z-drop,c*z-s*y]
      })
    }
    if(!low)t.surface((u,v)=>tone(base,.969-.27*v+.087*Math.cos(7*tau*u)),studio?22:14,studio?6:4,(u,v)=>{
      const a=-u*tau-.162*v,r=.179+.129*(1-v)**2+.009*Math.sin(7*a+.6)
      const y=r*Math.sin(a)
      return [r*Math.cos(a),-.015+.096*v+y*.327,.142-.236*v+y*.348]
    },0,(u,v)=>[1.429*u,v,1,-1])
    // 실제로 다발을 감싼 천 고리. 머리끈의 단면은 머리가 올라가는 각도만큼 기울인다.
    t.material=CLOTH
    t.surface((u,v)=>tone('#ff7796',.967+.103*Math.cos(u*tau*6)+.091*Math.sin(v*tau)),
      low?8:studio?24:12,low?4:studio?7:5,(u,v)=>{
        const a=u*tau,b=v*tau,w=.066+.008*Math.sin(a*6)
        const r=.169+w*Math.cos(b),y=r*Math.sin(a),z=w*Math.sin(b)
        return [r*Math.cos(a),.059+(.906*y-.423*z)/2.15,-.079+(.423*y+.906*z)/1.13]
      })
  }
  const curtain=long?longHair(t,head,spine,collar,look,base):undefined
  return {tail,curtain}
}
