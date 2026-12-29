import * as THREE from 'three'
import { type TownArt } from './art'
import {playSites,siteKeys} from './playSites'
import {themed} from './neighborhoodPlay'
import { bench } from './street'
import {hypot, lerp, segments, TAU, environmentPilot, type Pad, type Pair} from './map'
import {Paint,corners,offset,point,mix,shade,sun,type V} from './paint'

const lemon=0xffcf4d,red=0xe8614b,sea=0x30a89c,mint=0x79d6b7,navy=0x3b5776
const blue=0x498ac3,pink=0xee8ea2,orange=0xff934b,cream=0xfff2d6,rail=0x5d717c
const bark=0xad7052,honey=0xf5b464,leaf=0x68ab5a
const front=Math.PI*.25

export class Device {
  readonly p:Paint
  constructor(readonly art:TownArt,readonly x:number,readonly z:number,readonly yaw:number=front) {
    this.p=art.brush(x,z)
  }
  xy(u:number,v:number):Pair {return offset(this.x,this.z,u,v,this.yaw)}
  at(u:number,y:number,v:number):V {return point(this.xy(u,v),y)}
  child(u:number,v:number,turn=0){return new Device(this.art,...this.xy(u,v),this.yaw+turn)}
  box(u:number,y:number,v:number,w:number,h:number,d:number,c:number,low=c) {
    const [x,z]=this.xy(u,v)
    this.p.box(x,y,z,w,h,d,c,this.yaw,low)
  }
  oval(u:number,y:number,v:number,w:number,h:number,d:number,c:number,n=9,m=5){
    const [x,z]=this.xy(u,v)
    this.p.ellipsoid(x,y,z,w,h,d,c,n,m,this.yaw)
  }
  post(u:number,v:number,h:number,r:number,c:number,y=-.03,n=9){
    const [x,z]=this.xy(u,v)
    this.p.post(x,z,y,h,r,c,n)
  }
  shade(u:number,v:number,w:number,d:number){
    this.art.shadow(...this.xy(u,v),w,d,this.yaw)
  }
  block(u:number,v:number,w:number,d:number){
    this.art.walk.solid.polygon(corners(...this.xy(u,v),w,d,this.yaw))
  }
  rock(u:number,v:number,r:number){
    this.art.walk.solid.dot(...this.xy(u,v),r)
  }
  ring(u:number,v:number,r:number,thick:number,c:number,y=-.003) {
    const [x,z]=this.xy(u,v)
    const p=this.art.brush(x,z,'rubber')
    const n=Math.max(24,Math.round(TAU*r/.26))
    const q=(j:number,r:number)=>this.at(u+r*Math.cos(TAU*j/n),y,v+r*Math.sin(TAU*j/n))
    for(let i=0;i<n;i++)p.quad(q(i,r),q(i+1,r),q(i+1,r-thick),q(i,r-thick),c)
  }
  platform(h:number,c:number,accent:number,covered:boolean){
    tower(this,h,c,accent,covered?1:-1,true,-1)
    steps(this,h,-1,accent)
  }
  swings(c:number,seat:number){swing(this,c,seat)}
  spring(c:number,variant:number){rocker(this,c,variant)}
  spot(u:number,v:number,r:number,c:number,y=-.012) {
    const [x,z]=this.xy(u,v)
    this.art.brush(x,z,'rubber').disk(x,y,z,r,r,c,Math.max(14,Math.ceil(r*14)))
  }
}

function roof(d:Device,level:number,c:number,kind:number) {
  const {p}=d
  const sides=kind===0?4:kind===1?8:10
  const scale=kind===0?1.31:1.055
  const peak=kind===0?.54:.64
  const tip=(i:number,r:number,y:number)=>{
    const a=i*TAU/sides+(kind===0?TAU/8:0)
    return d.at(Math.cos(a)*r,level+y,Math.sin(a)*r)
  }
  for(let i=0;i<sides;i++){
    const a=tip(i,scale,0),b=tip(i+1,scale,0),e=tip(i,scale,-.114),f=tip(i+1,scale,-.114)
    const tint=kind===1&&i%2?cream:i%2?sun(c,.16):c
    p.quad(a,b,f,e,shade(c,.18))
    p.tri(e,f,d.at(0,level-.058,0),shade(c,.27))
    if(kind===2) {
      p.quad(a,b,tip(i+1,.63,.29),tip(i,.63,.29),tint)
      p.tri(tip(i,.63,.29),tip(i+1,.63,.29),d.at(0,level+peak,0),sun(tint,.15))
    } else p.tri(a,b,d.at(0,level+peak,0),tint)
    p.rod(a,b,.032,lemon,5,.032,false)
  }
  d.post(0,0,.21,.038,navy,level+peak-.044)
  d.oval(0,level+peak+.15,0,.096,.101,.096,lemon,8,4)
  if(kind===0){
    p.tri(d.at(.022,level+peak+.105,0),d.at(.442,level+peak+.044,.06),d.at(.022,level+peak-.032,0),lemon)
  }
}

function slide(d:Device,h:number,c:number,scale=1) {
  const {p}=d
  const fn=(a:number,u:number,y:number)=>{
    const t=a/12
    const v=.642+2.61*scale*t
    const f=t<.8?(1-Math.cos(t/.8*Math.PI))*.5:1
    return d.at(u,h-(h-.19)*f+y,v)
  }
  for(let i=0;i<12;i++){
    const color=i<3?sun(c,.14):c
    p.quad(fn(i,-.383,.015),fn(i,.383,.015),fn(i+1,.383,.015),fn(i+1,-.383,.015),color)
    p.quad(fn(i,-.375,-.072),fn(i,.375,-.072),fn(i+1,.375,-.072),fn(i+1,-.375,-.072),shade(c,.23))
    for(const s of [-1,1]){
      const a=.386*s
      const rim=(j:number)=>.145+.12*Math.max(0,1-j/6)
      p.quad(fn(i,a,-.07),fn(i,a,rim(i)),fn(i+1,a,rim(i+1)),fn(i+1,a,-.07),shade(c,.07))
      p.rod(fn(i,a,rim(i)),fn(i+1,a,rim(i+1)),.054,sun(c,.26),7,.054,false)
    }
  }
  p.rod(fn(12,-.39,0),fn(12,.39,0),.065,c,9)
  for(const s of [-1,1]){
    const foot=fn(11,s*.264,-.07)
    p.rod(foot,[foot[0],0,foot[2]],.058,navy,7)
    p.rod(d.at(s*.45,h+.49,.621),d.at(s*.396,h+.26,.9),.047,c,7)
  }
  d.shade(0,1.86*scale,.706,2.16*scale)
  d.block(0,.643+1.305*scale,.81,2.61*scale)
}

function tower(d:Device,h:number,c:number,secondary:number,top:number,withSlide:boolean,exit=-1) {
  const {p}=d
  d.shade(0,0,1.41,1.21)
  d.block(0,0,1.39,1.36)
  d.box(0,h-.078,0,1.47,.154,1.465,navy)
  for(let i=-3;i<=3;i++)d.box(i*.207,h+.013,0,.195,.034,1.44,i%2?honey:sun(honey,.16))
  for(const u of [-.634,.634])for(const v of [-.634,.634]){
    d.post(u,v,top>=0?h+1.43:h+.82,.075,secondary)
    d.post(u,v,.29,.103,navy,-.024)
    d.post(u,v,.124,.087,lemon,h+.041)
    d.oval(u,h+.77,v,.093,.105,.093,secondary)
  }
  for(const side of [-1,1]){
    if(side===exit)continue
    p.rod(d.at(side*.638,h+.69,-.615),d.at(side*.638,h+.69,.615),.055,secondary,8)
    for(let i=-2;i<=2;i++)d.post(side*.638,i*.207,.63,.035,c,h+.03)
  }
  d.box(0,h+.369,-.64,1.23,.63,.095,c)
  if(!withSlide){
    d.box(0,h+.357,.642,1.237,.619,.114,c,shade(c,.12))
    const window=(r:number,t:number,color:number)=>p.rod(d.at(0,h+.349,.701),d.at(0,h+.349,t),r,color,14)
    window(.254,.731,cream);window(.193,.742,navy);window(.138,.753,blue)
    d.oval(-.054,h+.403,.759,.045,.045,.022,cream,6,4)
  } else slide(d,h,c)
  if(top>=0)roof(d,h+1.473,c,top)
}

function steps(d:Device,h:number,side:number,c:number){
  const n=6
  for(let j=0;j<n;j++){
    const u=(.78+(n-1-j)*.21)*side
    const y=(j+1)*h/n
    d.box(u,y-.063,0,.244,.11,.87,j%2?sun(c,.16):c)
    if(j%2===0)for(const s of [-1,1])d.post(u,s*.383,y+.5,.037,navy)
  }
  for(const s of [-1,1]){
    d.p.rod(d.at(side*1.94,.576,s*.409),d.at(side*.639,h+.59,s*.409),.052,lemon,8)
    d.p.beam(d.at(side*1.94,.043,s*.365),d.at(side*.652,h-.058,s*.365),.082,.108,navy)
  }
  d.shade(side*1.28,0,1.2,.77)
  d.block(side*1.27,0,1.38,.99)
}

function arch(d:Device,w:number,h:number,c:number,c2:number) {
  const {p}=d
  const n=12
  const curve=(i:number,v:number)=>d.at(Math.cos(i/n*Math.PI)*w,Math.sin(i/n*Math.PI)*h,v)
  for(let i=0;i<n;i++) {
    for(const v of [-.433,.433])p.rod(curve(i,v),curve(i+1,v),.054,c,8,.054,false)
    if(i>0)p.rod(curve(i,-.45),curve(i,.45),.04,i%2?c2:lemon,8)
  }
  d.shade(0,0,w*1.42,.88)
  d.block(0,0,w*2,.88)
}

function footbridge(d:Device,w:number,h:number,c:number) {
  const n=Math.ceil(w/.243)
  const sag=(t:number)=>-.192*Math.sin(t*Math.PI)
  const loc=(i:number,y:number,z:number)=>d.at((i/n-.5)*w,h+y+sag(i/n),z)
  for(let i=0;i<n;i++){
    d.box(((i+.5)/n-.5)*w,h+sag((i+.5)/n)-.035,0,w/n-.021,.11,.955,i%2?honey:0xde975d)
    for(const side of [-.461,.461]){
      d.p.rod(loc(i,.654,side),loc(i+1,.654,side),.036,c,6,.036,false)
      d.p.rod(loc(i,.047,side),loc(i,.654,side),.018,cream,5,.018,false)
      d.p.rod(loc(i,.35,side),loc(i+1,.35,side),.016,cream,5,.016,false)
    }
  }
  d.block(0,0,w,.98)
  d.shade(0,0,w*.81,.87)
}

/** 두 좌석의 높이와 줄 길이가 고정되도록 회전축을 상단 가로대에 둔다. */
function swing(d:Device,c:number,seat:number) {
  const {p,art}=d
  p.rod(d.at(-1.99,2.32,0),d.at(1.99,2.32,0),.077,navy,9)
  for(const s of [-1,1]){
    const u=1.76*s
    for(const v of [-.917,.917]){
      p.rod(d.at(u,.02,v),d.at(u,2.39,0),.077,c,8)
      d.post(u,v,.202,.095,navy)
      d.shade(u,v,.31,.32)
    }
    p.rod(d.at(u,1.17,-.47),d.at(u,1.17,.47),.044,seat,7)
    d.oval(u,2.347,0,.143,.14,.137,lemon)
    d.block(u,0,.187,1.97)
    const q=new Paint()
    const tint=s===1?seat:orange
    q.box(0,-1.832,0,.576,.088,.278,tint,0,shade(tint))
    for(const side of [-1,1]) {
      q.rod([side*.25,0,0],[side*.25,-1.806,0],.017,rail,6)
      q.rod([side*.25,-1.64,0],[side*.25,-1.782,0],.032,lemon,7)
      q.rod([side*.25,-.04,0],[side*.25,.029,0],.059,orange,8)
    }
    const mesh=new THREE.Mesh(q.build(),art.material('solid'))
    mesh.position.set(...d.at(s*.75,2.32,0))
    mesh.rotation.order='YXZ'
    mesh.rotation.y=d.yaw
    art.add(mesh,16)
    art.animators.push(t=>{if(mesh.visible)mesh.rotation.x=(s===1?.08:.041)*Math.cos(t*2.4+s)})
    d.shade(s*.75,0,.623,.427)
    d.block(s*.75,0,.63,.58)
  }
}

/** 흔들기구의 자세를 작은 코일 중심에 맞춘다. */
function rocker(d:Device,c:number,variant:number) {
  const {p}=d
  d.rock(0,0,.45)
  d.shade(0,0,.48,.85)
  d.post(0,0,.074,.19,navy)
  const coil=(i:number)=>d.at(.093*Math.cos(i*TAU/7),.06+i*.009,.093*Math.sin(i*TAU/7))
  for(let j=0;j<32;j++)p.rod(coil(j),coil(j+1),.024,rail,5,.024,false)
  d.oval(0,.486,0,.225,.155,.485,c,11,5)
  d.oval(0,.61,-.095,.185,.046,.231,navy)
  d.oval(0,.746,.285,.171,.202,.164,c)
  d.oval(0,.88,.321,.214,.186,.201,c,11,6)
  p.rod(d.at(-.274,.727,.18),d.at(.274,.727,.18),.03,navy,8)
  p.rod(d.at(-.339,.383,.184),d.at(.339,.383,.184),.043,navy,8)
  if(variant%3===0){
    d.oval(0,.855,.534,.148,.054,.116,orange)
    d.oval(0,.967,.307,.093,.143,.084,lemon)
  }else if(variant%3===1) {
    d.oval(0,.833,.466,.139,.109,.083,cream)
    d.oval(0,.89,.534,.046,.036,.038,navy,7,4)
  }else {
    d.oval(0,.824,.466,.125,.092,.103,sun(c,.48))
    d.oval(0,.841,.563,.05,.039,.031,navy,7,4)
  }
  for(const s of [-1,1]){
    d.oval(s*.149,.924,.452,.04,.048,.034,0x382d39,8,5)
    d.oval(s*.153,.943,.48,.013,.016,.012,ivory,6,3)
    d.oval(s*.193,.841,.38,.027,.037,.046,pink,6,4)
    if(variant%3!==0){
      const h=variant%3===1?.17:.09
      d.oval(s*.111,1.021,.282,.063,h,.061,c,7,4)
      d.oval(s*.111,1.045,.318,.036,h*.68,.026,pink,7,4)
    }
    d.oval(s*.184,.486,.007,.082,.089,.203,sun(c,.33),7,4)
    d.oval(s*.274,.727,.18,.05,.05,.05,lemon,7,4)
  }
  d.oval(0,.617,-.391,.084,.134,.087,sun(c,.2))
}

const ivory=0xfffaef

function pyramid(d:Device) {
  const p=d.p
  d.shade(0,0,2.1,1.71)
  d.post(0,0,2.62,.115,navy)
  d.oval(0,2.65,0,.174,.184,.18,lemon)
  const n=6
  const pos=(j:number,r:number)=>d.at(1.86*r*Math.cos(j*TAU/n),2.54-2.39*r,1.86*r*Math.sin(j*TAU/n))
  for(let i=0;i<n;i++){
    const q=pos(i,1)
    p.post(q[0],q[2],-.025,.253,.115,navy)
    p.rod(q,d.at(0,2.59,0),.036,red,7)
    for(let j=1;j<7;j++){
      const r=j/7
      const a=pos(i,r),b=pos(i+1,r)
      p.rod(a,b,.022,j%2?blue:lemon,6)
      p.ellipsoid(...a,.057,.057,.057,j%2?lemon:sea,6,3)
      if(j>=2){
        const mid=(j:number):V=>{
          const a=pos(i,j/7),b=pos(i+1,j/7)
          return [(a[0]+b[0])*.5,a[1],(a[2]+b[2])*.5]
        }
        p.rod(mid(j),mid(j+1),.02,cream,5)
      }
    }
  }
  d.rock(0,0,1.7)
}

function aerial(d:Device) {
  const {p}=d
  for(const u of [-5,5]) {
    for(const v of [-.93,.93]){
      p.rod(d.at(u,0,v),d.at(u,2.92,0),.105,blue,9)
      d.post(u,v,.35,.14,navy)
    }
    d.oval(u,2.97,0,.179,.187,.188,lemon)
    d.block(u,0,.235,2.15)
    d.shade(u,0,.91,1.7)
    for(let k=0;k<3;k++)d.box(u-Math.sign(u)*(k*.271+.38),.243-k*.06,0,.269,.463-k*.12,1.12,k%2?honey:orange)
    d.block(u-Math.sign(u)*.61,0,.87,1.14)
  }
  const cable=(i:number)=>d.at(10*(i/18-.5),2.81-.221*Math.sin(Math.PI*i/18),0)
  for(let j=0;j<18;j++)p.rod(cable(j),cable(j+1),.026,navy,7)
  d.box(0,2.587,0,.337,.166,.158,lemon)
  d.post(0,0,2.08,.031,rail,.473)
  d.post(0,0,.142,.228,red,.408)
  p.rod(d.at(-.268,1.54,0),d.at(.268,1.54,0),.037,lemon,8)
  d.rock(0,0,.26)
  d.shade(0,0,.52,.46)
}

function surface(d:Device,pad:Pad) {
  const tone:Record<string,number>={sand:0xf9d79f,tangerine:0xedab73,sky:0x6fb6d5,mint:0x72c4ae,apricot:0xe89c7b}
  const sand=pad.id==='P0'
  const p=d.art.brush(d.x,d.z,sand?'sand':'rubber')
  p.poly(pad.xy,-.018,tone[pad.floor])
  segments(pad.xy,true,(a,b)=>{
    const u=b[0]-a[0],v=b[1]-a[1],n=Math.ceil(hypot(u,v)/(sand?1.3:2.2))
    const paint=d.art.brush(a[0],a[1])
    for(let i=0;i<n;i++){
      const at=(j:number):V=>[a[0]+u*j/n,.014,a[1]+v*j/n]
      paint.beam(at(i),at(i+.99),sand?.147:.109,.088,sand?i%2?bark:0xc78453:0xf9e2be)
    }
  })
}

function marquee(d:Device,theme:number[]){
  const [a,b,c]=theme
  tower(d.child(-1.79,0),1.19,a,b,2,true,1)
  tower(d.child(1.79,0),1.19,b,c,1,false,-1)
  footbridge(d,2.24,1.19,lemon)
  steps(d.child(1.79,0),1.19,1,c)
}

function schoolSand(d:Device){
  const s=d.child(-1.67,-.1)
  tower(s,1.09,red,lemon,-1,true,-1)
  steps(s,1.09,-1,sea)
  arch(d.child(2.12,.13),1.36,1.55,blue,red)
  // 1~6번 돌 디딤판이 모래 가장자리로 이어진다.
  const p=d.art.brush(d.x,d.z,'sand')
  for(let i=0;i<6;i++){
    const [x,z]=d.xy(-3.8+i*1.08,-1.91-Math.sin(i*.73)*.3)
    p.disk(x,-.013,z,.243,.232,i%2?0xe5af87:0xe2b472,9)
  }
}

function baby(d:Device){
  d.spot(-1.64,.6,3.6,0xffdc90)
  d.spot(2.56,.49,2.88,0xf89678,-.011)
  d.ring(-1.64,.6,3.42,.087,cream)
  d.ring(2.56,.49,2.68,.095,cream)
  const s=d.child(-2.09,.23)
  tower(s,1.04,sea,orange,1,true,-1)
  steps(s,1.04,-1,lemon)
  for(const [u,v,tone,animal] of [[-.05,1.43,lemon,0],[3.12,1.36,pink,1]]){
    d.spot(u,v,.924,0xf9c9ad,-.008)
    d.ring(u,v,.922,.096,ivory,-.005)
    rocker(d.child(u,v,animal===0?.84:-.79),tone,animal)
  }
  bench(d.art,-108,-34.29,0)
  bench(d.art,-112.82,-18.76,Math.PI)
}

function skyway(d:Device){
  const base=d.child(0,0,-front)
  // 공중놀이기구의 형태는 미확인이므로 낮은 매달림 장치로 양식화했다.
  for(let j=-9;j<=9;j++){
    const u=j*2.55,v=Math.sin(j*.93)*.82
    base.spot(u,v,1.74,0x8cd0dd,j%2?-.013:-.014)
    if(j%3===1)base.ring(u,v,1.57,.071,cream)
  }
  for(const s of [-1,1]) {
    d.spot(s*4.97,0,1.41,0x499ebe,-.011)
    d.ring(s*4.97,0,1.29,.105,lemon,-.007)
  }
  aerial(d)
  base.spot(-15,-1,4.7,0xe6ba7c,-.01)
  base.spot(13,-.61,4.97,0xf1cf87,-.01)
  base.ring(-15,-1,4.38,.16,cream)
  base.ring(13,-.61,4.65,.15,cream)
  swing(base.child(-15,-1,.3),lemon,blue)
  marquee(base.child(13,-.61,.19),[blue,red,lemon])
  for(const [u,v,c,t] of [[-2.4,1.95,orange,2],[2.7,1.92,lemon,0],[-11.32,-7.6,mint,1],[14.08,10.66,red,2]]){
    d.spot(u,v,.95,0xeedef7,-.008)
    rocker(d.child(u,v,u<0?.82:-.71),c,t)
  }
  // 넓은 포설 바닥 양끝에 놀이 동선을 잇는 징검 무늬.
  for(let i=0;i<9;i++)base.spot(-23+i*.66,3.58+Math.sin(i*1.35)*.48,.27,i%2?cream:lemon,-.004)
}

function breeze(d:Device){
  const path=d.child(0,0,-front)
  path.spot(0,-.15,9.5,0x89d2b3)
  path.ring(0,-.15,9.43,.098,cream)
  path.ring(0,-.15,8.9,.168,0x4cac98)
  d.spot(-2.58,.26,2.99,0x4badab,-.011)
  d.spot(3.75,.5,4.21,0xf1d58b,-.01)
  d.ring(-2.58,.26,2.8,.107,cream)
  swing(d.child(-2.58,.22),orange,mint)
  marquee(d.child(3.858,.42),[leaf,orange,sea])
  for(let i=0;i<8;i++)path.spot(-7.75+2.28*i,7.87+.64*Math.sin(i*1.7),.528,i%2?0xa9dfb1:0xc6ecba,-.007)
  for(const u of [-7,-3,4,8])bench(d.art,d.x+u,27.17,Math.PI)
}

function climbing(d:Device){
  d.spot(-1.94,.31,3,0xffcd85)
  d.ring(-1.94,.31,2.89,.12,cream)
  d.spot(2.71,.37,2.71,0xea815e,-.011)
  d.ring(2.71,.37,2.58,.105,cream,-.006)
  pyramid(d.child(-1.94,.31))
  swing(d.child(2.71,.37),sea,lemon)
  const far=d.child(0,0,-front)
  far.spot(-5.33,-5.32,3.89,0xeca370,-.013)
  far.ring(-5.33,-5.32,3.78,.125,cream,-.008)
  marquee(far.child(-5.33,-5.32),[orange,sea,lemon])
  for(const s of [-1,1]){
    d.spot(5.87*s,2.61,1.11,0xfde1ad,-.007)
    rocker(d.child(5.87*s,2.61,-s*.676),s>0?mint:lemon,s>0?2:0)
  }
  bench(d.art,-120.61,-85.15,-Math.PI/2)
}

export function padSample(art:TownArt,pad:Pad) {
    const d=new Device(art,pad.x,pad.z)
    surface(d,pad)
    switch(pad.id) {
      // 사진지도 시범판은 모래 경계만 공유하고 조합 놀이대와 충돌을 함께 만든다.
      case 'P0':if(!environmentPilot||art.sample)schoolSand(d);break
      case 'P1':baby(d);break
      case 'P2':skyway(d);break
      case 'P3':breeze(d);break
      case 'P4':climbing(d);break
    }
}

export type PlayItem='sandSlide'|'arch'|'swing'|'rockerDuck'|'rockerRabbit'|'rockerBear'|'aerial'|'pyramid'|'combo'|'tower'
export function playSample(art:TownArt,key:PlayItem){
  const d=new Device(art,0,0,0)
  switch(key) {
    case 'sandSlide':tower(d,1.09,red,lemon,-1,true,-1);steps(d,1.09,-1,sea);break
    case 'arch':arch(d,1.36,1.55,blue,red);break
    case 'swing':swing(d,orange,mint);break
    case 'rockerDuck':rocker(d,lemon,0);break
    case 'rockerRabbit':rocker(d,pink,1);break
    case 'rockerBear':rocker(d,orange,2);break
    case 'aerial':aerial(d);break
    case 'pyramid':pyramid(d);break
    case 'combo':marquee(d,[leaf,orange,sea]);break
    case 'tower':tower(d,1.04,sea,orange,1,true,-1);steps(d,1.04,-1,lemon);break
  }
}

export function* makePlaygrounds(art:TownArt) {
  if(environmentPilot&&art.data.boundary){
    for(const pad of art.data.pads)if(pad.id==='P0')padSample(art,pad)
    for(const [i,key] of siteKeys.entries()){
      const {x,z}=playSites[key]
      themed(new Device(art,x,z,0),key)
      yield (i+1)/9
    }
    art.root.userData.playgrounds=playSites
  }else for(const [idx,pad] of art.data.pads.entries()){
    padSample(art,pad)
    yield (idx+1)/6
  }
  // OSM의 별도 놀이터 윤곽은 등록점과 동일하다고 단정하지 않고 배경으로 구별한다.
  for(const [x,z] of [[-41.3,-66.2],[-218.4,35.7],[-62.1,-231.6]]){
    if(environmentPilot&&art.data.boundary&&z!==-231.6)continue
    const d=new Device(art,x,z)
    d.spot(0,0,3.95,0xeeb586)
    arch(d.child(-1.7,0),1.18,1.36,sea,orange)
    tower(d.child(1.32,-.1),1.02,blue,lemon,0,true,1)
    steps(d.child(1.32,-.1),1.02,1,lemon)
  }
}
