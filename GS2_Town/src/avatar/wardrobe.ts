import { Bone } from 'three'
import { makeFace } from './face.ts'
import { makeHair } from './hair.ts'
import { makeTools } from './tools.ts'
import { bag } from './bag.ts'
import { skinTone, pigment, type Look } from './options.ts'
import { shoes as makeShoes } from './shoes.ts'
import { Tailor, CLOTH, RIB, SKIN, mixTone, tone } from './shape.ts'
import { cut, hill, lerp, sat, stitch, tau } from './fabric.ts'
import { arm, size, torso } from './shirt.ts'

const sock='#fffcf5'
const pants=['#21355f','#2c465c','#363159','#3c6496']

function skirt(t:Tailor,look:Look,pelvis:Bone){
  const waist=t.joint('허리',pelvis)
  const k=pigment('bottomColor',look.bottomColor,pants[look.bottom])
  t.material=CLOTH
  t.rows(k,[[-.086,.128,.096],[-.054,.154,.117],[.021,.146,.111],[.076,.12,.087]],t.low?8:16,.813)
  if(look.bottom!==2)return ()=>0
  t.joint('주름치마',waist)
  const n=t.low?20:t.studio?60:40,rows=t.low?5:t.studio?12:8
  const fold=4
  let seated=false,lift=0
  // 천을 한 덩어리로 회전시키면 뒷단이 좌판을 뚫는다. 허릿단은 고정한 채 앞단만
  // 허벅지에 따라 들어 올리고 앉을 때는 옆·뒷단을 좌판 위에 펴 준다.
  const ring=Array.from({length:n+1},(_,i)=>{
    const a=tau*(i/n-.5),x=Math.sin(a),z=Math.cos(a)
    const front=sat((z-.25)/.573)
    return {x:Math.sign(x)*Math.abs(x)**.763,z:Math.sign(z)*Math.abs(z)**.739,
      seatX:Math.sign(x)*Math.abs(x)**.452,seatZ:Math.sign(z)*Math.abs(z)**.461,
      front:front*front*(3-2*front),crease:Math.cos(a*10),wave:Math.sin(3*a+.27)}
  })
  t.surface((u,v)=>{
    const crease=ring[Math.round(u*n)].crease
    const hem=v>0&&v<.16?1.519:1
    if(t.studio&&v>=2/12&&v<=3/12)return mixTone(k,'#ffefc1',.58+.1*crease)
    return tone(k,(.97+.331*crease*(1-v))*(1.1-.358*v)*hem)
  },n,rows,(u,v)=>{
    if(t.studio)v=v>4/12?.113+(v-4/12)*.887*1.5:[0,.042,.049,.081,.113][Math.round(v*12)]
    const {x,z,seatX,seatZ,front,crease,wave}=ring[Math.round(u*n)]
    const r=1+(t.studio?.055:.039)*crease*(1-v)
    const stand=-.195-.007*wave-.004*crease
    const sit=-.079+.126*front+.0018*crease
    const bend=seated?1:lift*sat(.453+.919*z)
    const y=lerp(lerp(stand,sit,bend),.063,v)+.046*front*bend*Math.sin(Math.PI*v**.798)
    const sx=lerp((.179+.004*Math.sin(Math.PI*v))*seatX,.143*x,v**2)
    const sz=lerp(.069+.209*seatZ,.106*z,v**1.39)
    const depth=lerp(.178,.106,v)*z+.025*(1-v)*front
    return [lerp((.211-.067*v)*x,sx,bend)*r,y,lerp(depth,sz,bend)*r]
  },fold)
  return (sit:boolean,hip:number)=>{
    const next=sit?1:Math.round(sat((hip-.287)/1.349)*16)/16
    if(sit===seated&&next===lift)return 0
    seated=sit;lift=next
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
  if(long&&t.studio){
    // 실이 걸리는 포켓의 곡선도 바지와 동일한 원단 단면에 맞춘다.
    const cloth=cut(t,k,[[-upper-.043,.001,.001],[-upper-.036,w*.83,w*.83],
      [-upper,w*.962,w*1.012],[-upper+.027,w*1.016,w*1.047],[-upper+.05,w*1.116,w*1.081],
      [-upper*.713,w*1.174,w*1.15],[-.12,w*1.132,w*1.146],[-.081,w*1.108,w*1.185],
      [-.028,w*1.102,w*1.218],[.033,w*1.079,w*1.218],[.035,.001,.001]],{
      n:m,round:.788,fold:(a,y)=>.0045*Math.sin(71*y+2.7*Math.sin(a))*hill(y+upper-.037,.053),
      tint:(a,y)=>1-.36*hill(y+.016,.058)-.15*hill(y+upper,.032)+.066*Math.cos(4*a)})
    const pocket=(v:number,offset:number)=>cloth.at(side*(.242+.986*v),-.014-.067*Math.sin(v*1.54)+offset,.003)
    const rim=Array.from({length:9},(_,i)=>pocket(i/8,0))
    t.lock(tone(k,.51),rim,rim.map(()=>.004),.83,[0,0,1])
    stitch(t,thread,0,1,10,u=>pocket(u,-.006),.0016)
    stitch(t,thread,-upper+.003,-.017,18,y=>cloth.at(side*1.322,y,.0026),.00136)
  }else if(long) {
    t.rows(k,[[-upper-.042,w*.735,w*.774],[-upper,w*.964,w*1.015],[-upper*.713,w*1.18,w*1.15],[.033,w*1.092,w*1.228]],m,.774)
  } else {
    t.rows(skinTone,[[-upper-.051,w*.058,w*.057],[-upper-.046,w*.369,w*.352],
      [-upper-.031,w*.661,w*.637],[-upper,w*.774,w*.749],[-upper*.79,w*.838,w*.803],
      [-upper*.447,w*.917,w*.899,0,0,.891]],m)
    t.material=CLOTH
    t.rows(k,[[-upper*.731,w*1.15,w*1.16],[-upper*.616,w*1.205,w*1.244],[.034,w*1.077,w*1.242]],m,.794)
    if(!t.low)t.rows(tone(k,1.31),[[-upper*.733,w*1.153,w*1.167],[-upper*.66,w*1.201,w*1.235]],m,.79)
  }
  if(!t.low&&look.bottom!==2&&!(t.studio&&long)){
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
    t.rows(k,[[hem-.014,.045,.048,0,0,.66],[hem+.004,.051,.054],
      [hem+.017,w*width*inner,w*width*inner,0,0,.79],[hem+.028,w*width*1.052*inner,w*width*1.077*inner],
      [-.042,w*width,w*width,-.002],[.009,w*1.013,w*.983],[.041,w*.668,w*.65]],m,.844)
    if(t.studio){
      const band=wide?mixTone(k,'#cfdbec',.19):tone(k,.668)
      t.material=wide?CLOTH:RIB
      const start=hem+(wide&&!boot&&!high?.008:0)
      const end=start+(wide?.057:.045)
      const cuff=cut(t,band,[[start+.012,w*width*.953,w*width*.965],[start+.016,w*width*1.067,w*width*1.065],
        [end-.005,w*width*1.06,w*width*1.068],[end,w*width*1.054,w*width*1.052],
        [end+.002,w*width*.922,w*width*.927]],{n:m,round:.812,tint:(_,y)=>1-.266*hill(y-end,.004)})
      stitch(t,thread,-2.131,2.131,21,a=>cuff.at(a,end-.008,.0017),.0014)
      t.material=CLOTH
      if(end<-.049)stitch(t,thread,end,-.047,10,y=>{
        const f=sat((y-hem-.028)/(-.042-hem-.028))
        return [side*w*width*.943*lerp(1.052*inner,1,f),y,w*width*.364*lerp(1.077*inner,1,f)-.002*f]
      },.00139)
    }
  } else {
    t.material=SKIN
    t.rows(skinTone,[[boot||high?hem-.016:-lower*.758,w*.566,w*.563],[boot?hem+.009:-lower*.487,w*.684,w*.677,-.004],
      [-lower*.336,w*.739,w*.733,-.008],[-.022,w*.729,w*.701,-.004],[.004,w*.734,w*.721],
      [.032,w*.499,w*.478],[.044,w*.113,w*.107]],m)
    t.material=RIB
    if(!boot){
      t.rows(sock,[[hem-.023,w*.615,w*.65],[-lower*.542,w*.718,w*.748]],m)
      if(!t.low)t.rows('#4965a2',[[-lower*.609,w*.724,w*.751],[-lower*.567,w*.726,w*.761]],m)
      if(t.studio)t.rows(tone(k,1.15),[[-lower*.655,w*.718,w*.744],[-lower*.633,w*.718,w*.744]],m)
    }
  }
  const foot=t.joint('운동화',shin,0,-lower)
  makeShoes(t,foot,look.shoes,side,look.shoesColor?pigment('shoesColor',look.shoesColor):undefined)
  return {thigh,shin,foot,upper,lower}
}

export function makeRig(look:Look,lite:boolean,studio:boolean){
  const t=new Tailor(lite,studio)
  const pelvis=t.joint('골반',undefined,0,size.hip)
  const spine=t.joint('상체',pelvis)
  torso(t,look)
  const pack=bag(t,look,pelvis,spine)
  const pleats=skirt(t,look,pelvis)
  const head=t.joint('머리',spine,0,1.45-size.head-size.hip,.018)
  head.scale.set(size.width,size.head,size.depth)
  const face=makeFace(t,look)
  const {tail,curtain}=makeHair(t,head,spine,look)
  const legs=[-1,1].map(s=>leg(t,look,pelvis,s))
  const arms=[-1,1].map(s=>arm(t,look,spine,s))
  const gear=makeTools(t,look,arms[0].hand)
  return {...t.finish(),size,pelvis,spine,...pack,pleats,head,face,tail,curtain,legs,arms,...gear}
}
export type Rig=ReturnType<typeof makeRig>
