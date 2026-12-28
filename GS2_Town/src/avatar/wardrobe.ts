import { Bone } from 'three'
import { makeFace } from './face.ts'
import { makeHair } from './hair.ts'
import { makeTools } from './tools.ts'
import { bag } from './bag.ts'
import { skinTone, pigment, type Look } from './options.ts'
import { shoes as makeShoes } from './shoes.ts'
import { Tailor, CLOTH, RIB, SKIN, tone } from './shape.ts'
import { lerp,sat,tau } from './fabric.ts'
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
  const n=t.low?20:t.studio?60:40,rows=t.low?5:8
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
    const hem=v>0&&v<.22?1.519:1
    return tone(k,(.97+.223*crease*(1-v))*(1.1-.358*v)*hem)
  },n,rows,(u,v)=>{
    const {x,z,seatX,seatZ,front,crease,wave}=ring[Math.round(u*n)]
    const r=1+.039*crease*(1-v)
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
  if(long) {
    t.rows(k,[[-upper-.042,w*.735,w*.774],[-upper,w*.964,w*1.015],[-upper*.713,w*1.18,w*1.15],[.033,w*1.092,w*1.228]],m,.774)
  } else {
    t.rows(skinTone,[[-upper-.051,w*.058,w*.057],[-upper-.046,w*.369,w*.352],
      [-upper-.031,w*.661,w*.637],[-upper,w*.774,w*.749],[-upper*.79,w*.838,w*.803],
      [-upper*.447,w*.917,w*.899,0,0,.891]],m)
    t.material=CLOTH
    t.rows(k,[[-upper*.731,w*1.15,w*1.16],[-upper*.616,w*1.205,w*1.244],[.034,w*1.077,w*1.242]],m,.794)
    if(!t.low)t.rows(tone(k,1.31),[[-upper*.733,w*1.153,w*1.167],[-upper*.66,w*1.201,w*1.235]],m,.79)
  }
  if(!t.low&&look.bottom!==2)t.link(tone(k,2.26),[side*w*1.129,-.019,.016],[side*w*1.176,-upper*.677,.019],.007,.009,5)
  const shin=t.joint('종아리',thigh,0,-upper)
  if(long) {
    if(wide)t.rows(k,[[-lower+.002,w*1.21,w*1.29],[-lower+.023,w*1.24,w*1.31],[-lower*.49,w*1.16,w*1.19],[.013,w*1.03,w*1.044],[.043,w*.76,w*.73]],m,.84)
    else t.rows(k,[[-lower+.027,w*.69,w*.776],[-lower+.071,w*.918,w*.912],[-lower*.325,w*1.028,w*1.056,-.005],[.008,w*.983,w*.948],[.041,w*.636,w*.588]],m)
    if(!wide)t.rows(tone(k,.712),[[-lower+.013,.043,.051],[-lower+.068,.055,.059]],m)
  } else {
    t.material=SKIN
    t.rows(skinTone,[[-lower*.758,w*.566,w*.563],[-lower*.487,w*.684,w*.677,-.004],
      [-lower*.336,w*.739,w*.733,-.008],[-.022,w*.729,w*.701,-.004],[.004,w*.734,w*.721],
      [.032,w*.499,w*.478],[.044,w*.113,w*.107]],m)
    t.material=RIB
    t.rows(sock,[[-lower,w*.657,w*.731],[-lower*.569,w*.688,w*.71]],m)
    if(!t.low)t.rows('#4965a2',[[-lower*.654,w*.694,w*.725],[-lower*.616,w*.696,w*.721]],m)
  }
  const foot=t.joint('운동화',shin,0,-lower)
  makeShoes(t,look.shoes,side,look.shoesColor?pigment('shoesColor',look.shoesColor):undefined)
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
