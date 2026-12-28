import { Vector3, type Bone } from 'three'
import { hairColors, type Look } from './options.ts'
import { HAIR, METAL, Tailor, mixTone, tone, type XYZ } from './shape.ts'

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
  const nx=t.low?6:t.studio?22:12,ny=t.low?6:t.studio?23:13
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
    const radius=r*(1+.054*Math.sin(5*theta+.73*v))
    const p=Math.cos(theta)*width*radius,q=Math.sin(theta)*radius
    return [x+a.x*p+b.x*q,y+a.y*p+b.y*q,z+a.z*p+b.z*q]
  },0,(u,v)=>[u*1.217,v*1.47,1,0])
}

export function makeHair(t:Tailor,head:Bone,spine:Bone,look:Look){
  t.at(head)
  t.material=HAIR
  const base=hairColors[look.hairColor]
  const soft=tone(base,.748),mid=tone(base,1.132)
  const low=t.low,studio=t.studio
  const short=look.hair===0, split=look.hair===1, curls=look.hair===2
  const bob=look.hair===3, pony=look.hair===4, long=look.hair===5
  const crown=short?.081:split?.014:pony?-.056:long?-.078:.025
  const peak=1.012
  const count=curls?13:pony?12:10
  // 이마, 관자놀이, 귀 위, 목덜미까지 하나의 곡선으로 연결한 헤어라인.
  function hairline(theta:number){
    const x=Math.abs(theta)
    const side=smooth(.865,1.26,x)
    if(bob||long){
      const y=bob?.676+.016*Math.sin(theta*4):.728+.028*Math.sin(theta*2+.634)
      const hem=bob?.054+.024*Math.sin(8*theta+.49):.023+.062*Math.cos(theta*5)
      return mix(y,hem,smooth(.731,1.076,x))
    }
    const front=curls?.668-.031*Math.cos(theta*14-.21):short?.712+.034*Math.sin(theta*4+.052):.726+.023*Math.cos(theta*4)
    const fringe=mix(front,.364+.014*Math.cos(5*theta),side)
    const ear=.073*bump(x-pi*.499,.224)
    const nape=pony?.205+.029*Math.cos(theta*4):.196+.019*Math.cos(theta*9+.177)+.018*Math.sin(theta*6)
    return mix(fringe+ear,nape,smooth(1.654,2.095,x))
  }

  // 머리 모양의 곡률을 먼저 정하고, 가르마와 헤어라인 사이를 감싸는 방향으로 잔결을 놓는다.
  function sphere(angle:number,y:number,offset:number):XYZ{
    const lower=bob||long?Math.max(.436,y):y
    const k=(lower-.478)/(peak-.478)
    const radius=Math.sqrt(Math.max(0,1-k*k))
    const fall=bob||long?smooth(.505,.075,y):0
    const x=crown*smooth(.731,peak,y)
    const r=radius+offset
    const d=Math.cos(angle)
    return [x+Math.sin(angle)*r*(.987+.038*fall),y,d*r*(.996+.038*fall)-.067-.047*fall]
  }

  function shell(u:number,v:number):XYZ{
    const theta=(u-.5)*tau
    const bottom=hairline(theta)
    const y=mix(bottom,peak,1-(1-v)**1.89)
    const front=smooth(2.21,.57,Math.abs(theta))
    const flow=short?.376:split?.164:pony?-.231:long?-.197:.092
    const twist=flow*smooth(.531,peak,y)*front+.177*Math.sin(2*theta)*Math.sin(v*pi)
    const curlPhase=theta*count+1.143*Math.sin(3*theta+3*v)+.962*Math.sin(7.62*v-.38)
    const w=curls?.067:.022
    const rise=(.012+w*Math.cos(curlPhase)+.013*Math.cos(curlPhase*2))*(1-v)
    const thick=(pony?.008:.035)*(1-v)
    const pos=sphere(theta+twist,y,rise+thick)
    if(curls)pos[1]+=(.027+.029*Math.cos(curlPhase))*Math.sin(pi*v)
    return pos
  }

  const nx=low?36:studio?108:64,ny=low?7:studio?18:11
  t.surface((u,v)=>{
    const theta=(u-.5)*tau
    const mod=Math.cos(theta*count+1.143*Math.sin(3*theta+3*v)+.962*Math.sin(7.62*v-.38))
    return tone(base,.642+.456*smooth(-.01,.47,v)+.099*mod*(1-v))
  },nx,ny,shell,0,(u,v)=>[u*4,v*1.314,1,0])
  // 가장자리 아래의 색은 한 톤 눌러 귀와 목이 맞닿는 틈을 메운다.
  t.surface(soft,nx,low?1:3,(u,v)=>{
    const [x,y,z]=shell(u,0)
    const r=.644+.356*v
    return [r*x,y+(.057-.075*Math.sin(pi*v))*(1-v),r*z]
  },0,(u,v)=>[u*4,v,1,0])

  // 한 다발의 가로 단면을 둥글게 감아, 이마 쪽 끝이 얇아져도 옆에서 열린 틈이 보이지 않게 한다.
  let tuftID=0
  function tuft(color:string,nodes:Knot[],fine=false){
    if(fine&&low)return
    const n=low?6:studio?(fine?14:18):10,m=low?4:studio?(fine?13:16):9
    const path=Array.from({length:m+1},(_,i)=>spline(nodes,i/m))
    const id=tuftID++
    t.surface((u,v)=>{
      const f=Math.cos((u-.5)*tau)
      return tone(color,(.774+.228*f+.113*smooth(.01,.34,v))*(1-.04*Math.cos(3*tau*u)))
    },n,m,(u,v)=>{
      const [theta,y,w,r]=path[Math.round(v*m)]
      const a=(u-.5)*tau, k=Math.sin(a)
      const depth=Math.cos(a)*Math.max(.001,r)
      const tip=bump(v-.071,.094)
      const width=Math.max(0,w)+.019*tip*Math.min(1,v*18)
      const dy=(.012*k*k+.009*k)*Math.sin(v*pi)+.016*k*k*tip
      const tuck=.028*smooth(.679,1,v)
      return sphere(theta+width*k,Math.min(peak,y+dy),depth+.025*Math.sin(pi*v)-.012*v-tuck)
    },0,(u,v)=>[id*.34+.169*Math.sin(tau*(u-.5)),.878*v,1,0])
  }
  if(short){
    tuft(base,[[-.953,.458,.004,.003],[-.864,.61,.162,.064],[-.678,.764,.241,.094],[-.47,.893,.252,.069],[-.026,.991,.007,.006]])
    tuft(mid,[[-.821,.553,.003,.002],[-.548,.653,.156,.078],[-.329,.764,.297,.112],[-.106,.893,.321,.094],[.233,.986,.015,.005]])
    tuft(base,[[-.333,.608,.003,.003],[-.141,.669,.191,.109],[.059,.756,.24,.119],[.087,.867,.204,.089],[.193,.968,.015,.007]])
    tuft(mid,[[.693,.519,.002,.001],[.643,.661,.196,.078],[.541,.752,.309,.112],[.372,.86,.298,.089],[.287,.962,.017,.005]])
    tuft(base,[[.367,.603,.001,.003],[.39,.698,.129,.112],[.307,.812,.149,.128],[.228,.902,.132,.067],[.123,.953,.005,.005]],true)
  }else if(curls) {
    for(let i=-2;i<=2;i++){
      const theta=i*.381
      const d=.014+.017*Math.sin(i*3.81+.277),w=.176+.036*Math.cos(i*5.294)
      tuft(i%2?mid:base,[[theta+.081,.598+d,.008,.001],[theta-.038,.622+d,w*.777,.067],
        [theta-.117,.687+d,w*1.322,.118],[theta-.029,.778+d,w*1.431,.136],
        [theta+.076,.874,w*1.171,.098],[theta,.981,.01,.004]])
    }
  }else if(bob){
    for(let i=-2;i<=2;i++){
      const theta=i*.304
      const h=.622+.021*Math.sin(4*i)
      tuft(i%2?mid:base,[[theta+.052,h,.006,.004],[theta-.018,h+.019,.117,.047],
        [theta-.051,.701,.178,.091],[theta-.033,.843,.197,.08],[theta+.161,.953,.005,.004]])
    }
  }else{
    const part=split?.051:pony?-.163:-.221
    for(const side of [-1,1]){
      tuft(side<0?base:mid,[[side*.929,split?.466:.371,.003,.002],[side*.857,.576,.175,.065],
        [side*.638,.733,.267,.109],[side*.353+part*.59,.875,.31,.089],[part,.983,.012,.002]])
      tuft(side>0?base:mid,[[side*.739,split?.53:.498,.004,.002],[side*.531,.662,.169,.108],
        [side*.224+part*.721,.778,.223,.146],[side*.156+part*.79,.883,.172,.083],[part,.961,.001,.002]])
    }
    if(pony)tuft(base,[[.017,.559,.003,.001],[-.042,.631,.053,.054],[-.019,.711,.081,.077],
      [-.067,.813,.104,.122],[-.135,.927,.003,.006]])
  }
  for(const side of [-1,1]){
    if(bob||long){
      tuft(mid,[[side*.958,.054,.012,.001],[side*1.064,.162,.187,.091],[side*1.027,.369,.21,.119],
        [side*.98,.641,.212,.118],[side*.832,.811,.242,.105],[side*.566,.922,.01,.004]])
      tuft(base,[[side*1.421,bob?.019:-.018,.008,.006],[side*1.44,.096,.289,.045],
        [side*1.435,.447,.347,.112],[side*1.321,.698,.313,.105],[side*1.066,.917,.015,.002]])
    }else{
      tuft(base,[[side*1.217,.258,.002,.002],[side*1.186,.417,.164,.065],[side*1.147,.653,.199,.081],
        [side*.987,.802,.205,.074],[side*.656,.923,.01,.01]])
      tuft(soft,[[side*1.007,.394,.004,.004],[side*.983,.532,.138,.082],
        [side*.861,.683,.204,.118],[side*.744,.813,.186,.083],[side*.692,.913,.014,.005]],true)
      tuft(base,[[side*1.788,.246,.002,.001],[side*1.817,.354,.159,.048],
        [side*1.749,.539,.224,.066],[side*1.588,.713,.226,.053],[side*1.49,.913,.007,.003]],true)
      tuft(base,[[side*2.207,.178,.003,.002],[side*2.195,.323,.211,.057],
        [side*2.136,.513,.256,.088],[side*2.116,.745,.236,.073],[side*2.292,.924,.019,.002]],true)
    }
  }
  if(pony) {
    t.material=METAL
    const pin=t.joint('별 머리핀',head,.743,.674,.717)
    pin.rotation.y=.683
    t.oval('#e1a232',[0,0,-.029],[.096,.044,.078],9,6)
    t.star('#ac621f',0,-.007,.026,.152,1,.652)
    t.star('#ffce46',0,0,.038,.143,1,.652)
    if(!low)t.oval('#fff3bb',[-.019,.016,.063],[.022,.014,.018])
  }

  const tail=t.joint('묶음머리',head,0,.692,-.925)
  if(pony) {
    t.material=HAIR
    stream(t,base,[[.011,.017,.161,.116],[-.039,.112,-.158,.187],[-.096,.1,-.381,.285],
      [-.143,-.035,-.557,.31],[-.151,-.326,-.643,.259],[-.167,-.683,-.739,.161],[-.096,-.827,-.959,.041],
      [-.072,-.868,-1.043,.002]],[1,0,0],1.172)
    t.material=METAL
    t.oval('#f36d8b',[0,.091,-.097],[.276,.167,.131],12,7)
    for(const side of [-1,1])t.oval('#ff9ca1',[side*.227,.151,-.084],[.197,.121,.134],10,6)
  }
  const curtain=t.joint('긴 머리',spine,0,.55,-.152)
  if(long){
    t.material=HAIR
    const satchel=look.bag===0||look.bag===1
    const depth=satchel?1:look.bag===2?.792:.526
    const split=satchel?1:look.bag===2?.867:.538
    for(const side of [-1,1]){
      stream(t,base,[[side*.047,.164,.073,.001],[side*.063,.086,-.039,.087],
        [side*.069,-.069,-.166*depth,.089],[side*.135*split,-.204,-.232*depth,.074],
        [side*.176*split,-.32,-.237*depth,.053],[side*.185*split,-.413,-.203*depth,.034],
        [side*.167*split,-.449,-.178*depth,.002]],[1,0,0],1.489)
      stream(t,mixTone(base,mid,.426),[[side*.116,.112,.104,.001],[side*.175,.022,.03,.068],
        [side*.213,-.106,-.087*depth,.048],[side*.238,-.252,-.151*depth,.041],
        [side*.205,-.371,-.168*depth,.002]],[1,0,0],.976)
    }
  }
  return {tail,curtain}
}
