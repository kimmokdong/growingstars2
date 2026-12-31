import * as weave from './weave.ts'
import { Bone } from 'three'
import { makeFace } from './face.ts'
import { makeHair } from './hair.ts'
import { makeTools } from './tools.ts'
import { bag } from './bag.ts'
import { skinTone, pigment, type Look } from './options.ts'
import { shoes as makeShoes } from './shoes.ts'
import { Tailor, CLOTH, RIB, SKIN, mixTone, tint, tone } from './shape.ts'
import { cut, hill, lerp, sat, stitch, tau, SEAT, THIGH, SHIN } from './fabric.ts'
import { arm, size, torso } from './shirt.ts'

const sock='#fffcf5'
const pants=['#21355f','#2c465c','#363159','#3c6496']

function skirt(t:Tailor,look:Look,pelvis:Bone){
  const waist=t.joint('허리',pelvis)
  const k=pigment('bottomColor',look.bottomColor,pants[look.bottom])
  t.material=CLOTH
  if(t.low&&look.bottom!==3){
    t.rows(k,[[-.081,.099,.075],[-.023,.154,.113],[.076,.12,.087]],6,.861,false,look.bottom===1?weave.jogger:weave.twill)
  }else if(look.bottom===3){
    // 뒤판은 바지통 사이에서 둥글게 끝낸다. 평평한 마감 면을 엉덩이 밖에 남기지 않는다.
    cut(t,k,[[-.084,.061,.034,.006],[-.071,.106,.069,.004],[-.044,.139,.092,.002],
      [-.011,.15,.107],[.027,.143,.107],[.069,.123,.087]],{n:t.low?8:t.studio?20:12,round:.882,
        panel:[SEAT,.808],tint:(_,y)=>1-.32*hill(y,.034)})
  }else{
    if(look.bottom===2)t.rows(k,[[-.086,.128,.096],[-.054,.154,.117],[.021,.146,.111],[.099,.12,.087]],t.low?8:16,.813)
    else t.rows(k,[[-.081,.062,.037],[-.051,.133,.089],[-.005,.151,.111],[.076,.12,.087]],
      t.low?8:16,.891,false,look.bottom===1?weave.jogger:weave.twill)
  }
  if(look.bottom!==2)return ()=>0
  t.joint('주름치마',waist)
  // 안감은 밑단의 밝은 줄무늬를 포함하지 않은 원래 염색 색상을 쓴다.
  const lining=tint(k)
  // 열 주름의 산과 골을 유지하면서 겉감과 안감을 같은 격자로 표현한다.
  const n=t.low?20:40,rows=t.low?4:t.studio?9:6
  const fold=4
  // 첫 대기 자세에서도 양면이 공유하는 법선을 바깥쪽으로 맞춘다.
  let seated:boolean|undefined,left=0,right=0
  const ring=Array.from({length:n+1},(_,i)=>{
    const a=tau*(i/n-.5),x=Math.sin(a),z=Math.cos(a)
    return {x:Math.sign(x)*Math.abs(x)**.674,z:Math.sign(z)*Math.abs(z)**.684,
      crease:Math.cos(a*10),wave:Math.sin(3*a+.27)}
  })
  // 앞판의 양쪽은 각각 같은 쪽 허벅지 위에 놓고 가운데 주름에서만 높은 다리를 따른다.
  // 뒷판은 골반 아래로 늘어뜨리되, 뒤로 뻗은 다리와 의자에 닿을 때만 들어 올린다.
  t.surface((u,v)=>{
    const crease=ring[Math.round(u*n)].crease
    const hem=v>0&&v<2/rows?1.519:1
    if(t.studio&&v>=2/rows&&v<=3/rows)return mixTone(k,'#ffefc1',.58+.1*crease)
    return tone(k,(.97+.286*crease*(1-v))*(1.1-.27*v)*hem)
  },n,rows,(u,v)=>{
    const {x,z,crease,wave}=ring[Math.round(u*n)]
    const row=Math.round(v*rows)
    const s=1-(t.studio?row>4?.113+(row-4)*.887/(rows-4):[0,.042,.049,.081,.113][row]:v)
    const same=x<0?left:right,side=sat((Math.abs(x)-.092)/.827)
    const hip=lerp(Math.max(left,right),same,side*side*(3-2*side))
    const bend=sat((hip-.19)/1.298)
    const forward=sat((z+.077)/.882),front=forward*forward*(3-2*forward)
    const back=sat(-Math.min(left,right)*1.8)
    const r=s*(1+.025*crease)
    const tuck=(1-s)**7
    // 한쪽 무릎만 올라온 자세에서 낮은 쪽 앞주름을 그 다리에 붙인다.
    // 허리에서는 폭을 유지하고 밑단으로 갈수록 옆과 앞을 함께 접는다.
    const kneel=seated?0:sat((Math.max(left,right)-1.12)/.34)*sat((Math.min(left,right)-.14)/.24)
    const foldIn=kneel*(1-bend)*s*s
    const width=.166+(seated?.014:.031)*r-.017*tuck-.024*foldIn
    const drift=.004*wave+.002*crease
    const base=-.186-drift
    const drop=seated?-.08:base+.027*bend
    const raised=seated?.053-drift:lerp(base,.069-drift,bend**1.4)
    const drape=seated?0:front*sat((hip-1.147)/.133)*Math.max(.016*kneel,.013*sat((1.45-hip)/.18))
    const end=lerp(drop,raised,front)-drape
    const rise=front*(seated?1:bend)
    const y=lerp(.001+.071*rise,end,s)+rise*(.016*Math.sin(Math.PI*s)+.009*(1-s**6))+
      tuck*(.018+.004*front)
    const frontZ=lerp(.161,.247,bend)+(seated?.033:0)
    const rearZ=.135+.087*back
    const depth=.123+((z>0?frontZ:rearZ)-.123)*r-.011*tuck-.033*foldIn*front
    return [x*width,y,z*depth]
  },fold,()=>[lining.r,lining.g,lining.b,-6])
  return (sit:boolean,a:number,b:number)=>{
    if(sit===seated&&a===left&&b===right)return 0
    seated=sit;left=a;right=b
    return fold
  }
}

function leg(t:Tailor,look:Look,pelvis:Bone,side:number){
  const m=t.low?6:t.studio?20:10
  const upper=(size.hip-size.ankle)*.51+.006
  const lower=(size.hip-size.ankle)*.49+.006
  const w=size.torso*.446,k=pigment('bottomColor',look.bottomColor,pants[look.bottom])
  const wide=look.bottom===3,long=look.bottom===1||wide
  const thigh=t.joint('허벅지',pelvis,side*(w+.006))
  t.material=long?CLOTH:SKIN
  const thread=mixTone(k,wide?'#ffc77c':'#dce0e5',wide?.39:.16)
  const knee=w*(wide?1.046:long?.935:.739),depth=knee*(long?1.047:1.021)
  const round=long?.815:1
  let edge:number
  if(long){
    // 실이 걸리는 포켓의 곡선도 바지와 동일한 원단 단면에 맞춘다.
    const cloth=cut(t,k,t.studio?[
      [-upper,knee,depth,.004],[-upper+.032,knee*1.027,depth*1.026,.002],[-upper+.057,w*1.094,w*1.085],
      [-upper*.713,w*1.174,w*1.15],[-.12,w*1.132,w*1.146],[-.081,w*1.108,w*1.185],
      [-.028,w*1.102,w*1.218],...(wide?[[.005,.071,.076],[.026,.056,.059],[.041,.036,.034],[.047,.001,.001]] as [number,number,number][]:
      [[.033,w*1.079,w*1.218],[.035,.001,.001]] as [number,number,number][])]:[
      [-upper,knee,depth,.004],[-upper+.045,knee*1.068,depth*1.05],[-upper*.646,w*1.16,w*1.153],[.033,w*1.092,w*1.228]
    ],{n:m,round,panel:wide?[THIGH,side*.504,-upper]:[weave.jogger,side*.446,-upper],
      fold:(a,y)=>{
        const bend=y+upper-.045-.017*Math.sin(a)
        const kneeFold=(.0039*hill(bend,.024)-.0023*hill(bend-.028,.017))*sat((y+upper)/.032)
        if(!wide)return kneeFold
        const crease=y+.109+.033*side*Math.sin(a)
        return kneeFold*(1.32-.48*Math.cos(a))+.0035*hill(crease,.02)-.003*hill(crease+.026,.018)
      },
      tint:(a,y)=>1-.36*hill(y+.016,.058)+.055*Math.cos(4*a)*sat((y+upper)/.042)
        +(wide?.098*hill(y+upper,.068)*Math.cos(a):0)})
    edge=cloth.first
    if(t.studio){
      const pocket=(v:number,offset:number)=>cloth.at(side*(.242+.986*v),-.014-.067*Math.sin(v*1.54)+offset,wide?.002:.003)
      if(wide)t.surface((_,v)=>tone(k,v<.5?.48:1.27),12,2,
        (u,v)=>pocket(side>0?u:1-u,(v-.5)*.007))
      else{
        const rim=Array.from({length:9},(_,i)=>pocket(i/8,0))
        t.lock(tone(k,.51),rim,rim.map(()=>.004),.83,[0,0,1])
      }
      stitch(t,thread,0,1,10,u=>pocket(u,-.006),.0016)
      if(!wide)stitch(t,thread,-upper+.012,-.017,18,y=>cloth.at(side*1.322,y,.0026),.00136)
    }
    if(wide&&!t.low){
      // 뒷주머니 아래쪽을 오각으로 접고 입구에 두께를 둔다. 옆선과 같은 허벅지 관절을 따른다.
      const back=(u:number,v:number):[number,number,number]=>{
        const x=(.5-u)*.092+side*.008
        const y=lerp(-.152+.016*Math.abs(u*2-1),-.063,v)
        const p=cloth.at(Math.PI-Math.asin(x/.082),y,.003+.003*hill(v-.85,.17))
        p[2]-=.005*v*v
        return p
      }
      t.surface((_,v)=>tone(k,v===1?1.36:v>.63?.87:1.06),t.studio?8:4,t.studio?5:3,back,0,
        (u,v)=>[(u-.5)*.092,v*.089,SEAT,v+.5])
      for(const a of [.88,2.49]){
        // 벨트 고리 위와 아래는 바지에 붙이고 가운데만 약간 띄운다.
        t.surface((_,v)=>tone(k,v===0||v===1?.68:1.14),2,4,
          (u,v)=>cloth.at(side*a+(u-.5)*.194,-.042+.036*v,.0017+.0008*Math.sin(v*Math.PI)),
          0,(u,v)=>[u*.016,v*.036,SEAT,.2])
      }
    }
  } else {
    edge=cut(t,skinTone,[[-upper,knee,depth,.004],[-upper+.024,w*.753,w*.762,.004],
      [-upper+.052,w*.788,w*.792,.001],[-upper*.447,w*.917,w*.899,0,0,.891]],{n:m}).first
    t.material=CLOTH
    if(look.bottom===2){
      // 치마 아래 속바지는 허벅지에 붙이고 겉옷의 굵은 단은 넣지 않는다.
      t.rows(k,[[-.137,.068,.068],[-.105,.067,.067],[.022,.065,.062]],m)
    }else{
      t.rows(k,[[-upper*.731,w*1.15,w*1.16],[-upper*.616,w*1.205,w*1.244],[.034,w*1.077,w*1.242]],m,.794,false,weave.twill)
      if(!t.low)t.rows(tone(k,1.31),[[-upper*.733,w*1.153,w*1.167],[-upper*.66,w*1.201,w*1.235]],m,.79,false,weave.twill)
    }
  }
  if(!t.low&&look.bottom!==2&&!wide&&!(t.studio&&long)){
    const seam=tone(k,1.65)
    t.link(seam,[side*w*1.101,-.019,.009],[side*w*1.164,-upper*.677,.01],.004,.004,5)
    if(t.studio){
      const welt=tone(k,.62)
      t.lock(welt,[[side*.023,-.025,.087],[side*.053,-.047,.072],[side*.076,-.079,.043]],
        [.002,.005,.002],.7,[0,0,1])
      stitch(t,thread,-1.06,1.06,14,a=>[w*1.2*Math.sign(a)*Math.abs(Math.sin(a))**.794,-upper*.688,w*1.225*Math.cos(a)**.794],.0015)
    }
  }
  const shin=t.joint('종아리',thigh,0,-upper)
  const boot=look.shoes===3,high=look.shoes===1
  const hem=-lower+(boot?.141:high?.086:.043)
  if(long) {
    const width=wide?1.148:1.014
    // 높은 신발은 통 안에 밑단을 넣고 신발과 함께 움직이는 종아리에서 끝낸다.
    const inner=t.studio?.929:1
    // 접은 데님은 안쪽 통을 두 겹으로 겹치지 않는다. 되접힌 선에서 종아리로 바로 이어진다.
    const roll=wide&&t.studio
    const start=hem+(wide&&!boot&&!high?.008:0)
    const end=start+(wide?.057:.045)
    const turn=end+.002,lip:[number,number,number]=[turn,w*width*.922,w*width*.927]
    const socket:[number,number,number,number?,number?,number?][]=[[hem-.014,.045,.048,0,0,.66],[hem+.004,.051,.054]]
    const calf=cut(t,k,[...(roll?[lip]:[...socket,
      [hem+.017,w*width*inner,w*width*inner,0,0,.79],[hem+.028,w*width*1.052*inner,w*width*1.077*inner]
    ] as typeof socket),
      ...(wide&&t.studio&&!high&&!boot?[
        [hem+.073,w*width,w*width*1.016,-.003],[hem+.094,w*width*1.018,w*width*1.018,-.004],
        [hem+.117,w*width*.989,w*width*1.011,-.004]
      ] as [number,number,number,number][]:[]),
      [roll&&boot?-.044:-.076,w*width,w*width*1.019,-.005],[-.036,knee*1.026,depth*.991,-.001],[0,knee,depth,.004]],
      {n:m,round,panel:wide?[SHIN,side*.504,hem]:[weave.jogger,side*.446,hem],
        tint:wide?(a,y)=>1+.098*hill(y,.068)*Math.cos(a):undefined,fold:(a,y)=>{
        const crease=.0037*hill(y+.038+.012*Math.sin(a),.018)*sat(-y/.024)
        if(!wide)return crease
        if(roll&&y<=turn)return 0
        const u=y-turn-.029+.016*Math.cos(a+.6)
        return crease*(1-.59*Math.cos(a))+(.0048*hill(u,.021)-.0026*hill(u-.028,.013))*sat(-y/.064)*sat((y-turn)/.016)
      }})
    t.joinEdges(edge,calf.last,m)
    if(t.studio){
      const band=wide?mixTone(k,'#cfdbec',.19):tone(k,.668)
      t.material=wide?CLOTH:RIB
      const cuff=cut(t,band,[...(wide?socket:[]),[start+.012,w*width*.953,w*width*.965],[start+.016,w*width*1.067,w*width*1.065],
        [end-.005,w*width*1.06,w*width*1.068],[end,w*width*1.054,w*width*1.052],
        lip],{n:m,round:wide?round:.812,panel:wide?[SHIN,side*.504,start]:[3,.44,start],
          tint:(_,y)=>1-.266*hill(y-end,.004)})
      if(wide)t.joinEdges(cuff.last,calf.first,m)
      if(!wide)stitch(t,thread,-2.131,2.131,21,a=>cuff.at(a,end-.008,.0017),.0014)
      t.material=CLOTH
      if(!wide&&end<-.049)stitch(t,thread,end,-.047,10,y=>{
        const f=sat((y-hem-.028)/(-.042-hem-.028))
        return [side*w*width*.943*lerp(1.052*inner,1,f),y,w*width*.364*lerp(1.077*inner,1,f)-.002*f]
      },.00139)
    }
  } else {
    t.material=SKIN
    const calf=cut(t,skinTone,[[boot||high?hem-.016:-lower*.758,w*.566,w*.563],
      [boot?hem+.009:-lower*.487,w*.684,w*.677,-.004],[-lower*.336,w*.737,w*.747,-.006],
      [-.049,w*.721,w*.71,-.004],[-.023,w*.717,w*.722,.001],[0,knee,depth,.004]],{n:m})
    t.joinEdges(edge,calf.last,m)
    t.material=RIB
    if(!boot){
      t.rows(sock,[[hem-.023,w*.615,w*.65],[-lower*.542,w*.718,w*.748]],m,1,false,weave.sock)
      if(!t.low)t.rows('#4965a2',[[-lower*.609,w*.724,w*.751],[-lower*.567,w*.726,w*.761]],m)
      if(t.studio)t.rows(tone(k,1.15),[[-lower*.655,w*.718,w*.744],[-lower*.633,w*.718,w*.744]],m)
    }
  }
  // 부츠 위로 접은 바짓단은 종아리에 고정한다. 깊은 찌르기에서도 밑단이 발등 쪽으로 밀리지 않는다.
  t.bend(edge,shin,(_,y,z)=>{
    const cuff=boot&&long?sat((y+.049)/.036):1
    return .5*sat(1-Math.abs(y)/(.079+.28*z))**1.3*cuff
  })
  const foot=t.joint('운동화',shin,0,-lower)
  makeShoes(t,foot,look.shoes,side,look.shoesColor?pigment('shoesColor',look.shoesColor):undefined)
  return {thigh,shin,foot,upper,lower}
}

export function makeRig(look:Look,lite:boolean,studio:boolean){
  const t=new Tailor(lite,studio)
  const pelvis=t.joint('골반',undefined,0,size.hip)
  const spine=t.joint('상체',pelvis)
  torso(t,look)
  const legs:ReturnType<typeof leg>[]=[]
  if(look.bottom===2){
    t.bend(0,spine,(_,y)=>sat((.361-y)/.307),(x,z)=>{
      const high=Math.max(-legs[0].thigh.rotation.x,-legs[1].thigh.rotation.x)
      return .099*sat((high-.32)/1.12)*sat((z+.018)/.091)
    })
  }
  const pack=bag(t,look,pelvis,spine)
  const pleats=skirt(t,look,pelvis)
  // 두 관절은 정지 상태에서 같은 좌표계를 쓴다. 옷깃 안만 상체에 고정하고
  // 턱으로 올라갈수록 고개의 회전을 더 많이 받는다.
  const collar=t.joint('목선',spine,0,1.45-size.head-size.hip,.018)
  collar.scale.set(size.width,size.head,size.depth)
  const head=t.joint('머리',spine,0,collar.position.y,collar.position.z)
  head.scale.copy(collar.scale)
  const face=makeFace(t,look,collar)
  const {tail,curtain}=makeHair(t,head,spine,look,collar)
  t.fitHead(head)
  t.fringeShade(head,look.hair,look.top===0)
  for(const s of [-1,1])legs.push(leg(t,look,pelvis,s))
  const arms=[-1,1].map(s=>arm(t,look,spine,s))
  const gear=makeTools(t,look,arms[0].hand)
  return {...t.finish(),size,pelvis,spine,...pack,pleats,head,face,tail,curtain,legs,arms,...gear}
}
export type Rig=ReturnType<typeof makeRig>
