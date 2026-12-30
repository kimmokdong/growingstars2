import {Group,type Bone} from 'three'
import {arc,fibers,variation} from './fibers.ts'
import {HAIR,Tailor,tone} from './shape.ts'
import type {Look} from './options.ts'

const pi=Math.PI
function smooth(a:number,b:number,x:number){
  const t=Math.max(0,Math.min(1,(x-a)/(b-a)))
  return t*t*(3-2*t)
}

// 상체 좌표에서의 뒷머리 중심과 양옆. 후드와 가방 안쪽으로 들어가는 머리도 같은 등선을 쓴다.
const heights=[.83,.76,.7,.64,.59,.55,.52,.49,.46,.43,.4,.37,.34,.31,.28,.25,.22,.19,.15,.11]
// 5차 두피의 뒷면에 묻힌 뿌리에서 시작한다. 뒤통수 아래에서 더 부풀지 않도록
// 목덜미를 지난 뒤 등판으로 돌아오고, 천 위에는 얇은 가닥의 높이만 남긴다.
const bare=[.058,.096,.126,.14,.136,.136,.136,.135,.135,.136,.137,.138,.138,.137,.136,.135,.135,.137,.141,.151]
const outerShirt=[0,0,.004,.016,.029,.039,.052,.068,.087,.099,.101,.101,.1,.099,.098,.098,.1,.104,.109,.118]
function section(values:number[],y:number){
  let j=0
  while(j<heights.length-2&&y<heights[j+1])j++
  const h=heights[j]-heights[j+1],v=Math.max(0,Math.min(1,(heights[j]-y)/h))
  const slope=(n:number)=>{
    const a=Math.max(n-1,0),b=Math.min(n+1,heights.length-1)
    return (values[b]-values[a])/(heights[a]-heights[b])
  }
  return values[j]+(values[j+1]-values[j])*v*v*(3-2*v)+h*v*(1-v)*((1-v)*slope(j)-v*slope(j+1))
}

export function longHair(t:Tailor,head:Bone,spine:Bone,collar:Bone,look:Look,base:string){
  const {bag}=look,hood=look.top===0,studio=t.studio,low=t.low
  const tucked=hood||bag!==3
  const cape=look.top===8||look.top===9
  const curtain=new Group()
  curtain.position.set(bag===2?.124:0,bag===2?.281:bag===4?.349:.392,-.142)
  spine.add(curtain)
  const ends=t.joint('긴 머리',curtain)
  ends.position.copy(head.position).sub(curtain.position)
  ends.scale.copy(head.scale)
  t.material=HAIR

  // 정수리에서 어깨로 이어지는 얇은 타원 단면이다. 깊이는 마지막에 한 번만 계산해
  // 같은 위치에 닿는 속머리와 잔가닥 양쪽에 동일한 곡률과 관절 무게를 준다.
  const width=(y:number)=>.034+.139*smooth(.838,.646,y)+.016*smooth(.621,.428,y)-.018*smooth(.32,.118,y)
  // 후드 안에서 뭉치는 안쪽의 가닥만 얇게 한다.
  const pressure=(y:number)=>hood?smooth(.692,.472,y)*smooth(.245,.427,y):0
  const volume=(y:number)=>.018+.033*smooth(.825,.685,y)-.014*smooth(.61,.38,y)-.023*smooth(.341,.179,y)-.022*pressure(y)
  const hem=(u:number)=>.214+.049*u*u+.014*Math.sin(8*u-.41)+.011*Math.sin(19*u+.27)
  const nx=low?16:studio?40:24,ny=hood?(low?8:studio?14:11):low?10:studio?20:14
  t.surface((u,v)=>tone(base,.987-.15*v*v+.055*Math.cos(u*pi*22+.417*v)),
    nx,ny,(u,v)=>{
      const a=(u-.5)*pi*2,x=Math.sin(a),r=.5+.5*Math.cos(a)
      const y=.832+(hem(x)-.832)*v
      const form=smooth(0,.126,v)*smooth(1.013,.86,v)
      const sway=Math.sin(3.61*x+v*4.97)*.012*v*v
      const tip=smooth(.824,1,v)
      return [x*width(y)*(1-.094*tip)+sway,y+.022*tip,-.002-r*volume(y)*form*(1+.067*Math.sin(17*x-4*v))]
    },0,(u,v)=>[u*2.23,v,2.5,-1])

  // 등쪽 겉가닥은 서로 다른 높이에서 끝난다. 안쪽은 둥글게 이어져 움직일 때도 비지 않는다.
  const locks=low?5:studio?(tucked?31:35):12
  for(let j=0;j<locks;j++){
    const seed=4141+97*j,f=variation(seed),r=variation(seed+1)
    const main=j<(low?5:studio?15:9),thin=studio&&j%3===1&&!main
    const part=main?(j+.21+.56*f)/(low?5:studio?15:9)*2-1:2*f-1
    const end=hem(part)-.038-.063*r
    const spread=main?(low?.067:studio?.032:.044):thin?.0024:.011
    const wave=(variation(seed+2)-.5)*.039
    fibers(t,tone(base,.961+variation(seed+3)*.154),seed,spread*(.825+.369*f),v=>{
      const root=.783+.033*f
      const y=root+(end-root)*v
      const x=part*width(y)+wave*Math.sin(5.52*v+2.23*part)*v+.014*Math.sin(v*6.19+seed)*v**3
      const depth=volume(y)*(.517+.488*Math.sqrt(1-part*part))+(.014-.009*pressure(y))*Math.sin(pi*v)
      // 같은 높이에서 일제히 두피를 뚫고 나오지 않도록 가마 쪽을 따라 층별로 올린다.
      const roots=(.011*r-.016)*smooth(.69,.76,y)*(1-.813*part*part)
      return [x,y,-.003-depth*(.856+.245*f)-.008*Math.sin(v*8+seed)*v-roots]
    },{steps:low?6:studio?main?16:12:10,normal:[0,0,-1],body:true})
  }
  // 귀 뒤의 머리를 어깨 옆으로 비스듬히 넘긴다. 턱에서 끊어지는 경계가 생기지 않게
  // 이 층의 안쪽은 귀 뒤로, 바깥쪽은 등판을 덮는 면에 섞인다.
  const front=t.vertexCount
  function temple(s:number,u:number){
    const depth=hood?.07:.123
    const forward=smooth(.626,1,u)
    const collarEase=(cape||look.top===11)?.034*forward:0
    const rear=smooth(.38,0,u)
    const hem=.411+(hood?.076*smooth(.69,0,u):0)+.038*Math.sin(pi*u)+.028*rear+.013*Math.sin(23*u+.8*s)-.024*forward
    return arc([s*.105,.795,.088*u-.049],[s*(.183+.018*u),.639,.142*u-.073],
      [s*(.203-.029*u),.539,.159*u-.103+.021*forward],
      [s*(.197-.045*forward-.009*rear),hem,-depth+(.136+depth)*u+collarEase])
  }
  for(const s of [-1,1]){
    const steps=studio?7:low?2:4
    const curves=Array.from({length:steps+1},(_,i)=>temple(s,i/steps))
    t.surface((u,v)=>tone(base,.883+.095*Math.sin(21*u+v)),steps,low?4:studio?10:7,(u,v)=>
      curves[Math.round((s>0?u:1-u)*steps)](v),0,(u,v)=>[u*.68,v,2.5,-1])
  }
  if(!low)for(const s of [-1,1])for(let j=0;j<(studio?8:4);j++){
    const seed=8277+11*j+s,shift=variation(seed)
    const t0=(j+.5)/(studio?8:4),curve=temple(s,t0)
    fibers(t,tone(base,.791+.283*shift),seed,j%3===2?.005:.018,v=>{
      const [x,y,z]=curve(v)
      return [x+s*(.006+.01*shift)*Math.sin(pi*v),y-(.017+.046*shift)*v**4,z-.018*v**4]
    },
      {body:true,normal:[s,0,-.58],steps:studio?11:7})
  }
  // 귀 앞쪽에서 아래턱을 지나 어깨 앞에 얹히는 층은 고개를 돌릴 때 끝보다 뿌리가 먼저 움직인다.
  if(!low)for(const s of [-1,1]){
    // 옆머리 안쪽에도 한 겹을 남긴다. 반대쪽 뺨을 넘어 볼 때 가느다란 띠만 남지 않게 한다.
    const path=arc([s*.118,.734,.072],[s*.174,.638,.113],[s*.163,.472,.111],[s*.124,.396+.009*s,.14])
    t.surface((u,v)=>tone(base,.861+.095*Math.cos(6*pi*u)-.095*v),studio?6:5,studio?9:6,(u,v)=>{
      const [x,y,z]=path(v),angle=2*pi*u
      const w=((tucked?.019:.014)+.012*Math.sin(pi*v))*smooth(1.028,.62,v)
      return [x+w*Math.cos(angle),y-.006*Math.cos(angle)*v**3,z+w*.638*Math.sin(angle)]
    },0,(u,v)=>[u*.28,v,2.5,-1])
  }
  for(const s of [-1,1])for(let j=low?0:2;j<(low?1:studio?tucked?11:9:5);j++){
    const seed=5123+17*j+s,f=variation(seed),w=variation(seed+1)
    const end=.341+.117*f+.011*s,x=.118+.043*w
    const path=arc([s*.089,.772,.072],[s*(.148+.023*w),.661,.069+.057*f],
      [s*(.151+.024*f),.475,.069+.054*w],[s*x,end,.113+.027*f])
    fibers(t,tone(base,.767+.392*w),seed,low?.029:j<4?.021:j<8?.009:.0027,path,
      {body:true,normal:[s*.643,0,1],steps:low?6:studio?14:8})
  }

  t.hairRoots(collar,head,ends,(x,y,z,i)=>{
    if(i>=front)return [z,0]
    const a=Math.abs(x),outer=Math.min(1,a/.18)**2
    // 반팔·맨등의 승인된 곡선과 뿌리 무게는 옷차림에 관계없이 같다.
    const length=smooth(.632,.477,y)
    const thinning=(1-.31*length)*(.94-.33*smooth(.65,.35,y))
    const thickness=(.021+.002*smooth(.601,.679,y))*thinning
    const chord=(low?.009:0)*smooth(.813,.761,y)*smooth(.693,.766,y)
    z=-thickness*Math.tanh(-z/.048)-chord*(1-outer)
    const extraLayer=cape&&!low?.007*smooth(.11,.022,a)*smooth(.288,.345,y)*smooth(.444,.386,y):0
    const back=section(bare,y)*(1-outer)+section(outerShirt,y)*outer+extraLayer
    const free=z-back
    if(!tucked||y>=.61)return [free,smooth(.36,.162,y)]
    if(hood){
      // 후드의 가장 높은 테두리는 53cm다. 모발을 목 쪽으로 모아 안쪽 접힘 위에서 마친다.
      const lift=y>.54?y:.54-.070*(1-Math.exp((y-.54)/.070))
      const u=smooth(.571,.47,lift),inside=smooth(.532,.47,lift)
      const center=section(bare,lift)+.008*smooth(.61,.546,y)-.009*inside
      const edge=section(outerShirt,lift)-.019*u
      const depth=center*(1-outer)+edge*outer
      const spread=x*(1-.552*u)
      const roll=smooth(.533,.495,lift)*smooth(.49,1,outer)
      return [z*(1-.81*inside)-depth+.024*roll,0,lift+.002*outer,undefined,spread]
    }
    // 가방과 등이 만나는 선에서 뒷가닥을 끝낸다. 앉을 때는 그 밑으로 가려졌던 길이만 풀린다.
    const thick=cape||look.top===11
    const rim=bag===2?.294:bag===4?(thick?.398:.362):thick?.405:.398
    if(y>rim+.086)return [free,0]
    const h=rim+.086,at=h-.086*(1-Math.exp((y-h)/.086))
    const press=smooth(h,rim-.094,y)
    const depth=section(bare,at)*(1-outer)+section(outerShirt,at)*outer
    // 누빔 재킷 가운데의 볼록한 등솔기와 반팔의 얇은 등판을 구분한다.
    const quilt=look.top===5&&bag===4?.002*smooth(.069,.028,a):0
    const padding=thick?.009*smooth(.46,.398,at):(quilt-.009)*smooth(h,rim,at)
    // 양쪽 끝은 어깨끈 뒤로 모이고 가운데는 가방 안쪽 경계에 닿는다.
    const roll=smooth(.31,.81,outer)*smooth(h,rim,at)
    return [z*(1-.91*press)-depth-padding+.012*roll,0,at+.012*roll,free]
  })
  return curtain
}
