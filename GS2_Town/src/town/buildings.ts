import {civicBuilding,civicFront} from './civic'
import {roofDetails,roofing} from './roofscape'
import {apartmentTrim} from './apartments'
import retail from './retail.json'
import {storefront} from './shopfront'
import {smallShops,plazaWall,sideSigns} from './pilotStreet'
import { type TownArt } from './art'
import { hypot, inside, segments, type Feature, type Pair } from './map'
import { corners, mix, offset, Paint, point, shade, sun, type V } from './paint'
import {detailPilot} from './map.ts'
import {blockStyle,upperFront,windowLife} from './blockStyle'
import {easternWing,entranceRunner,upperStep} from './pilotSchoolWalls'

const cream=0xffedd2, ivory=0xfff6e6, clay=0xcd6854, sky=0x7ac3cb, teal=0x347274
const blue=0x426a82, pane=0x628c9f, stone=0xb2aa98, goldTrim=0xf4b760
const railColor=0x536d74
const accents=[0x44847e,0xd27156,0xf8b957,0x547d9e,0xc9727a,0x86a858]
const palettes=[0xf8e3c0,0xe5dfd1,0xf0dcc1,0xe6e6d6,0xead1b7]

/** 로컬 가로축은 벽을 따라가고 깊이축은 바깥쪽을 향한다. */
export class Wall {
  readonly x:number
  readonly z:number
  readonly yaw:number
  readonly width:number
  readonly p:Paint
  constructor(readonly art:TownArt,a:Pair,b:Pair) {
    this.x=(a[0]+b[0])/2; this.z=(a[1]+b[1])/2
    this.width=hypot(a[0]-b[0],a[1]-b[1])
    this.yaw=Math.atan2(a[1]-b[1],b[0]-a[0])
    this.p=art.brush(this.x,this.z)
  }
  xy(u:number,v:number):Pair{return offset(this.x,this.z,u,v,this.yaw)}
  at(u:number,y:number,v:number):V{return point(this.xy(u,v),y)}
  /** 벽의 부착 위치에서 남쪽(+Z)을 바라보는 돌출 간판 면을 만든다. */
  southFace(u:number,v:number,width:number){
    const [x,z]=this.xy(u,v)
    return new Wall(this.art,[x-width/2,z],[x+width/2,z])
  }
  box(u:number,y:number,v:number,w:number,h:number,d:number,c:number,low=c) {
    const [x,z]=this.xy(u,v)
    this.p.box(x,y,z,w,h,d,c,this.yaw,low)
  }
  panel(u:number,y:number,v:number,w:number,h:number,c:number) {
    const [x,z]=this.xy(u,v)
    this.p.panel(x,y,z,w,h,this.yaw,c)
  }
  wood(u:number,y:number,v:number,w:number,h:number,c:number) {
    const [x,z]=this.xy(u,v)
    this.art.brush(x,z,'schoolwood',40).panel(x,y,z,w,h,this.yaw,c)
  }
  text(s:string,u:number,y:number,v:number,w:number,h:number,col:number) {
    const [x,z]=this.xy(u,v)
    this.art.sign(s,x,y,z,w,h,this.yaw,col)
  }
  shadow(u:number,v:number,w:number,d:number) {
    const [x,z]=this.xy(u,v)
    this.art.shadow(x,z,w,d,this.yaw)
  }
  /** 발 디딤판의 얇은 프레임과 고무 홈은 평면에 합쳐 보행 높이를 유지한다. */
  mat(u:number,v:number,w:number,d:number,c:number,y=.009){
    const [x,z]=this.xy(u,v)
    this.p.floor(x,y,z,w,d,shade(c,.54),this.yaw)
    this.p.floor(x,y+.003,z,w-.058,d-.053,c,this.yaw)
    const n=Math.max(3,Math.round(d/.086))
    for(let j=0;j<n;j++){
      const [a,b]=this.xy(u,v+(j+.5-n/2)*(d-.066)/n)
      this.p.floor(a,y+.006,b,w-.131,.023,j%2?shade(c,.413):sun(c,.113),this.yaw)
    }
  }
  /** 모서리와 바닥은 조금 어둡게 칠하고 벽돌은 미터 단위로 연속해서 붙인다. */
  skin(u:number,y:number,v:number,w:number,h:number,c:number,brick:boolean,base=c,shadeTop=0){
    if(h<=0||w<=0)return
    const m=this.art.brush(this.x,this.z,brick?'masonry':'stonework',48)
    const tile=brick?2.38:2.84
    const f=(x:number)=>[u-w/2,u-w/2+x,u+w/2-x,u+w/2]
    const xs=f(Math.min(w*.24,brick?.34:.25))
    const ys=h>2?[y,y+.35,y+h-.119,y+h]:[y,y+h]
    const top=shade(c,shadeTop)
    const tint=h>2?[shade(base,.21),base,c,top]:[base,top]
    for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
      const x0=xs[i-1],x1=xs[i],y0=ys[j-1],y1=ys[j]
      const intensity=(col:number,k:number)=>k===0||k===3?shade(col,.095):col
      m.quad(this.at(x0,y0,v),this.at(x1,y0,v),this.at(x1,y1,v),this.at(x0,y1,v),c,
        [[x0/tile,y0/tile],[x1/tile,y0/tile],[x1/tile,y1/tile],[x0/tile,y1/tile]],
        [intensity(tint[j-1],i-1),intensity(tint[j-1],i),intensity(tint[j],i),intensity(tint[j],i-1)])
    }
  }
  glass(u:number,y:number,v:number,w:number,h:number,variant:number,c=0xffffff) {
    const [x,z]=this.xy(u,v)
    const col=Math.abs(variant)%4,row=Math.abs(variant>>2)%2
    const a=col/4+.002,b=(col+1)/4-.002,j=row/2+.003,k=(row+1)/2-.003
    this.art.brush(x,z,'glass',36).panel(x,y,z,w,h,this.yaw,c,[[a,j],[b,j],[b,k],[a,k]])
  }
  window(u:number,y:number,w:number,h:number,mullions:number,variant:number,large=false,detail=true) {
    const frame=large?0x405f71:0xfff7e5
    const apron=large?0x9da9a8:0xf6e1c5
    this.panel(u+.024,y-.063,.022,w+.24,h+.29,0xb4947a)
    this.panel(u,y,.032,w+.176,h+.17,0xffecd1)
    this.panel(u,y,.041,w+.047,h+.066,0x5c635d)
    this.glass(u,y,.047,w-.061,h-.055,variant)
    const mid=y+h*.183
    if(detail){
      for(const s of [-1,1]) {
        this.box(u+s*w*.5,y,.096,.074,h+.121,.165,frame,shade(frame,.16))
        this.box(u,y+s*h*.5,.091,w+.123,.084,.153,frame)
      }
      this.box(u,y+h/2+.09,.078,w+.283,.091,.199,apron)
      this.box(u,y-h/2-.099,.142,w+.28,.103,.333,apron,shade(apron,.18))
      this.box(u,y-h/2-.056,.15,w+.298,.041,.367,ivory)
    }else{
      for(const s of [-1,1])this.panel(u+s*w*.5,y,.07,.061,h+.05,frame)
      this.panel(u,y-h/2-.048,.08,w+.173,.09,apron)
    }
    for(let i=1;i<mullions;i++){
      const x=u-w/2+w*i/mullions
      this.panel(x+.028,y,.068,.074,h-.011,0x546975)
      this.panel(x,y,.09,.051,h+.03,frame)
      if(detail&&i===Math.ceil(mullions/2))this.box(x,y,.091,.066,h+.047,.073,frame)
    }
    this.panel(u,mid-.038,.104,w,.071,0x46606b)
    if(detail)this.box(u,mid,.12,w+.036,.063,.068,frame)
    else this.panel(u,mid,.12,w+.033,.051,frame)
  }
}

function schoolDoor(w:Wall,photo=false) {
  const u=(29-w.x)/Math.cos(w.yaw)
  const {p,art}=w
  const [frontX,frontZ]=w.xy(u,.387)
  art.sun?.display({x:frontX,z:frontZ,width:4.24,yaw:w.yaw,height:2.47,tint:0xffda91})
  w.box(u,1.59,.036,5.76,3.24,.24,0xf3d7ad)
  w.panel(u,1.27,.18,4.18,2.54,0x365461)
  w.glass(u,2.46,.198,4.017,.225,7,0xc7e5ec)
  w.box(u,2.576,.23,4.101,.046,.092,cream)
  w.box(u,2.339,.23,4.101,.053,.114,cream)
  w.box(u,.057,.386,4.27,.104,.35,0xc7c3b9)
  w.box(u,.119,.377,4.23,.026,.332,ivory)
  for(const s of [-1,1]){
    for(const col of [0,1]){
      const i=u+s*(.525+col*1.02)
      const c=col===0?0x67a2ad:0x5a8e9a
      w.box(i,1.16,.195,.99,2.29,.085,0xf0eddd)
      w.glass(i,1.286,.249,.907,1.915,col===0?2:6,photo?(col===0?0x5ae6ba:0x6ed7b5):col===0?0xb6ebef:0xabc8d5)
      w.box(i,.773,.266,.92,.059,.041,0xf6e9d0)
      w.box(i,1.933,.267,.92,.05,.046,0xece8e0)
      w.box(i,.25,.259,.933,.095,.029,0xaac4bf)
      if(col===0)w.box(i+s*.466,1.219,.269,.058,2.211,.066,photo?railColor:ivory)
      if(!col){
        w.box(u+s*.166,1.08,.327,.056,.57,.07,0xe0af62)
        for(const y of [.83,1.33])w.box(u+s*.166,y,.29,.049,.06,.13,stone)
      }
    }
    w.box(u+s*2.44,1.6,.28,.62,3.28,.42,clay)
    w.skin(u+s*2.44,.065,.494,.619,3.208,0xf88969,true,0xcd6047)
    w.box(u+s*2.44,.217,.427,.707,.366,.25,0xe5ccaa)
    w.box(u+s*2.44,.413,.408,.748,.072,.338,cream)
    w.box(u+s*2.44,1.565,.524,.411,.646,.076,0x3b7374)
    w.box(u+s*2.44,1.493,.577,.303,.345,.041,0xffedbc)
    w.box(u+s*2.44,1.683,.582,.316,.036,.051,goldTrim)
    for(const sy of [1.416,1.488,1.556])w.panel(u+s*2.44,sy,.6,.21,.014,0xb97c53)
    const [x,z]=w.xy(u+s*2.32,1.1)
    w.box(u+s*2.32,1.34,1.1,.29,2.72,.29,cream,0xe9cba1)
    for(const y of [.16,2.53]){
      w.box(u+s*2.32,y,1.1,.4,.32,.4,stone)
      w.box(u+s*2.32,y+.17,1.1,.44,.065,.44,ivory)
    }
    art.walk.solid.dot(x,z,.205)
    w.shadow(u+s*2.32,1.1,.49,.47)
    // 낮은 점자 유도판과 현관 양옆의 돌 화분 받침.
    const a=u+s*3.55
    w.box(a,.17,.78,1.16,.36,.88,0xcba885,0xa6846a)
    w.box(a,.37,.78,1.25,.11,.97,0xffe5ba)
    w.box(a,.431,.78,1.07,.03,.79,0x805b43)
    w.shadow(a,.79,1.18,.92)
    const [u0,v0]=w.xy(a,.78)
    art.walk.solid.box(u0,v0,1.24,.98)
  }
  // 유리 캐노피, 동판 둘레와 학교명.
  w.box(u,2.72,.7,5.58,.165,1.45,0x477980)
  w.box(u,2.815,.64,5.68,.05,1.32,0x91c5bd)
  for(let j=-4;j<4;j++){
    const a=u+j*.672+.026,b=a+.621
    p.quad(w.at(a,2.846,.03),w.at(b,2.846,.03),w.at(b,2.846,1.231),w.at(a,2.846,1.231),
      sky,undefined,[0x79a6a9,0x769eaa,0xacd5cd,0xb8e1d7])
    const y=.53-j*.032
    p.quad(w.at(a,2.849,y),w.at(b,2.849,y-.198),w.at(b,2.849,y+.043),w.at(a,2.849,y+.239),0xb8ddd6)
    w.box((a+b)/2,2.875,.158,.574,.052,.083,0x688987)
  }
  for(let i=-4;i<=4;i++)w.box(u+i*.672,2.86,.62,.053,.075,1.22,0xd3ebe0)
  for(const i of [-1,1])w.box(u+i*2.86,2.72,.66,.14,.24,1.39,cream)
  // 살짝 뒤로 기울인 교명판은 쿼터뷰에서도 글자 높이가 유지된다.
  const signPoint=(u0:number,t:number,d=0)=>w.at(u0,2.55+.62*t,1.64-.49*t+d)
  p.quad(signPoint(u-2.91,0),signPoint(u+2.91,0),signPoint(u+2.91,1),signPoint(u-2.91,1),0x246568)
  w.box(u,3.17,1.14,5.91,.066,.15,0xffde9a)
  w.box(u,2.55,1.63,5.91,.065,.145,0xeeb868)
  art.brush(29,-4,'ink',36).quad(signPoint(u-1.61,.064,.01),signPoint(u+1.61,.064,.01),
    signPoint(u+1.61,.935,.01),signPoint(u-1.61,.935,.01),ivory,art.letters.uv('운정초등학교'))
  for(const s of [-1,1]){
    p.tri(signPoint(u+2.91*s,0),signPoint(u+2.91*s,1),w.at(u+2.91*s,2.58,1.06),teal)
    const tip=(t:number)=>w.at(u+2.11*s,2.86+t*.79,1.395+t*.9)
    p.rod(tip(.005),tip(.05),.195,0xf7cf6c,16)
    p.rod(tip(.05),tip(.058),.153,0x295f66,16)
    const star=(i:number)=>{
      const a=i*Math.PI/5,r=i%2?.061:.143
      return w.at(u+2.11*s+Math.sin(a)*r,2.911+Math.cos(a)*r*.793,1.458-Math.cos(a)*r*.62)
    }
    for(let j=0;j<10;j++)p.tri(tip(.073),star(j),star(j+1),j%2?0xfff3bf:0xffd067)
  }
  const [x,z]=w.xy(u,1)
  art.shadow(x,z,3.69,1.71,w.yaw)
  art.shadow(x,z,3.44,2.09,w.yaw)
  const floor=art.brush(x,z,'bare')
  for(const side of [-1,1]){
    for(let k=0;k<2;k++){
      const width=1.121-k*.057
      w.box(u+side*1.713,.031+k*.061,.924-k*.178,width,.066,1.02-k*.361,0xc6b9a9)
      w.box(u+side*1.713,.068+k*.061,1.448-k*.358,width,.026,.05,0xf1dec6)
    }
  }
  if(photo)return entranceRunner(w,u)
  const [fx,fz]=w.xy(u,.66)
  floor.floor(fx,-.002,fz,2.301,.78,0x627c77,w.yaw)
  for(let j=-9;j<=9;j++){
    const [a,b]=w.xy(u+j*.118,.667)
    floor.floor(a,-.0014,b,.022,.735,0x758d86,w.yaw)
  }
  for(let j=0;j<10;j++){
    const [a,b]=w.xy(u,1.21+j*.036)
    floor.floor(a,-.001,b,2.14,.022,j%2?0xe8b650:0xffcf6d,w.yaw)
  }
}

function school(art:TownArt,b:Feature,w:Wall,edge:number){
  const main=b.id===642080883,portal=main&&edge===13
  if(detailPilot&&main&&edge>=9&&edge<=11)return easternWing(w,edge,b.height,b.levels)
  const h=b.height/b.levels
  const facade=b.id===643634171?0xdf9b64:main?0xe3795b:0xc17a57
  const columns=Math.max(1,Math.round(w.width/3.55))
  const step=w.width/columns
  const bottom=b.base*h
  if(!b.base){
    w.box(0,.268,.077,w.width,.54,.19,0xb8ac99,0x907d67)
    w.skin(0,.018,.175,w.width,.501,0xe5cdb1,false,0xb2927b)
    w.box(0,.521,.102,w.width,.05,.246,0xf3dab8)
  }
  for(let level=b.base;level<b.levels;level++){
    const y=h*level
    w.box(0,y+h-.28,.105,w.width+.04,.44,.27,facade)
    w.skin(0,y+h-.508,.243,w.width,.442,0xf48b6a,true,0xde6448)
    w.box(0,y+h-.51,.148,w.width+.03,.036,.266,0xbc5a42)
    w.box(0,y+h-.04,.15,w.width+.12,.092,.41,ivory)
    if(w.width<1.8)continue
    for(let i=0;i<columns;i++){
      const u=step*(i+.5)-w.width/2
      if(portal&&level===0&&Math.abs(w.xy(u,0)[0]-29)<4.4)continue
      const size=Math.max(.68,step-.6)
      w.window(u,y+1.86,size,1.83,4,i+level*3+edge,false,main&&(portal||level===0))
      if(main&&level===1&&portal&&i%4===1){
        for(let j=0;j<5;j++)w.panel(u+(j-2)*.39,y+1.32,.11,.216,.292,[0xeab758,0xb2ce9a,0xdd947f,0x8bbdbe,0xe4dda8][j])
      }
    }
  }
  w.box(-w.width*.5+.105,bottom+(b.height-bottom)*.5,.095,.26,b.height-bottom,.22,0xeab790)
  if(portal)schoolDoor(w,detailPilot)
}

function apartments(art:TownArt,b:Feature,w:Wall,index:number,num:number) {
  const h=b.height,step=h/b.levels
  const first=step*.88
  const hi=num>=800
  const style=art.data.boundary?blockStyle(b):undefined
  const accent=style?style.ink:hi?[0x608b99,0x6b8972,0x667790,0xaaa177][num%4]:accents[(num+1)%accents.length]
  const paint=style?style.wall:hi?[0xe4ebdf,0xecf0e4,0xd5e1e6][num%3]:palettes[(num+2)%palettes.length]
  const wide=w.width>7.1
  const side=!wide&&w.width>4
  const stories=b.levels
  const count=Math.max(1,Math.round(w.width/3.45))
  const win=art.brush(w.x,w.z,'windows',48)
  if(w.width>3.1){
    const [x,z]=w.xy(0,.026)
    const u0=((num+index)%4)/4,v0=(num+index)%2*.5,u1=u0+count/4,v1=v0+(stories-1)*.5
    win.panel(x,(h+first-.14)/2,z,w.width-.21,h-first-.23,w.yaw,sun(paint,.37),
      [[u0,v0],[u1,v0],[u1,v1],[u0,v1]])
    if(index%3!==0){
      const rim=wide?.24:.13
      for(let j=2;j<stories;j++){
        const band=(j===stories-2||j%7===4)&&index%3===1
        w.box(0,j*step-.1,.096,w.width-.21,band?.23:.14,rim,band?mix(accent,ivory,.25):0xe9dfd3)
      }
    }
    const length=w.width/count
    for(let j=1;j<count;j++){
      w.box(-w.width/2+j*length,h/2,.085,.14,h-.21,.155,ivory)
    }
    if(style)upperFront(w,b,index,count,first+.304,h-.38,'core')
    if(wide||side) {
      const n=Math.max(1,Math.round(w.width/4.45))
      for(let j=0;j<n;j++){
        const u=(j+.5)*w.width/n-w.width/2
        const size=w.width/n-.89
        if(j===0&&wide&&(index%2===1||b.surveyed&&w.width>10)){
          apartmentTrim(w,b,index)
          if(b.surveyed)art.shopPaving.segment(w.xy(u,.1),w.xy(u,5.2),2.45)
        } else if(size>1.5){
          w.window(u,1.44,Math.min(size,2.9),1.39,3,j+num)
          if(style)windowLife(w,b,index,j,u,.745,Math.min(size,2.9))
        }
      }
    }
  } else if(w.width>1.6) {
    for(let j=1;j<stories;j++)w.panel(0,(j+.55)*step,.043,.86,step*.49,blue)
  }
  const base=0xb0a395
  w.box(0,.2,.051,w.width,.4,.155,base,shade(base))
  w.skin(0,0,.138,w.width,.383,0xc8bba5,false,0x9e9185)
  w.box(0,.423,.092,w.width,.066,.236,0xe2d6bf)
  w.box(0,first-.09,.079,w.width,.22,.178,0xd6b799)
  w.box(0,h-.346,.114,w.width,.137,.286,mix(accent,ivory,.39))
  if(w.width>6&&index%2===1){
    for(const s of [-1,1]) {
      const u=s*(w.width/2-.18)
      w.box(u,1.45,.123,.326,2.89,.236,0xe6ded2)
      w.skin(u,.08,.249,.334,2.826,mix(accent,ivory,.61),true)
    }
  }
  if(w.width>=4.2&&index%2===0&&(!b.surveyed||w.width>6)) {
    const u=b.surveyed&&w.width>10?w.width*.5-1.26:-w.width*.5+1.26
    w.box(u,.5*h,.1,1.54,h,.178,mix(accent,ivory,.27))
    w.box(u+.76,.5*h,.187,.085,h,.04,ivory)
    w.box(u-.76,.5*h,.187,.085,h,.04,ivory)
    if(index%4===0){
      for(let k=2;k<b.levels-2;k++){
        if(Math.abs(k/b.levels-.78)<.12)continue
        w.panel(u,k*step,.207,.97,step*.567,0x527082)
        w.panel(u,k*step,.217,.043,step*.573,ivory)
      }
    }
    w.box(u,h*.78,.19,2.35,3.75,.27,0xf1e7d8)
    if(b.surveyed){
      w.panel(u,h*.78,.342,2.28,3.59,accent)
      w.text('한빛',u,h*.78+.96,.36,1.32,.49,ivory)
      w.box(u,h*.78-.96,.37,1.27,.094,.045,0xffcb73)
    }
    w.text(b.number,u,h*.78,b.surveyed?.366:.346,2.2,1.32,b.surveyed?ivory:0x415a69)
    if(w.width>8&&!b.surveyed) {
      w.box(u,1.56,.22,.91,.73,.15,teal)
      w.text(b.number,u,1.56,.32,.78,.42,ivory)
      w.box(u,2.088,.208,.543,.062,.213,railColor)
      w.box(u,2.025,.259,.39,.061,.133,0xffefb4)
    }
  }
}

type StreetFace={edge:number;stores:string[][];upper:string[][]}
type StreetEntry={title:string;faces:StreetFace[]}
export const streets:Record<number,StreetEntry>=retail

/** 넓은 상가의 빈 벽에만 두는 낮은 창가 화분. 벽 가까이 고정해 보행로를 비워 둔다. */
function flowerBox(w:Wall,center:number,seed:number){
  const length=1.17+seed%3*.156
  const body=seed%2?0xb87446:0x50776c
  w.box(center,.232,.132,length,.236,.244,body,shade(body,.31))
  w.box(center,.336,.14,length+.063,.052,.29,0xe1ab75,0xae7045)
  w.box(center,.363,.147,length-.066,.016,.223,0x6f4931)
  for(const s of [-1,1])w.box(center+s*length*.349,.127,.124,.09,.195,.231,0x654a3c)
  const tint=[0xf57c67,0xffcb54,0xffedd1,0xf3939f]
  // 두께가 있는 잎과 작은 꽃송이를 벽 메시 한 개에 함께 굽는다.
  for(let i=0;i<6;i++){
    const u=center+(i-2.5)*length*.157,h=.49+((i*7+seed)%5)*.028
    for(const s of [-1,1]){
      const base=w.at(u,.354,.13),tip=w.at(u+.147*s,h-.024,.234)
      const mid=w.at(u+.049*s,h-.059,.27)
      const c=(i+s)%2?0x69984b:0x4e8755
      w.p.tri(base,mid,tip,c,[shade(c,.42),c,0xb2cc64])
      w.p.tri(base,tip,w.at(u+.079*s,h+.024,.153),c,[shade(c,.39),sun(c,.16),sun(c,.09)])
    }
    if((i+seed)%3!==0){
      const bud=tint[(seed+Math.floor(i/2))%4]
      const [x,z]=w.xy(u,h*.4)
      w.p.disk(x,h-.008,z,.089,.078,bud,7,w.yaw)
      w.p.disk(x,h+.004,z,.038,.036,0xfab441,5,w.yaw)
      w.p.quad(w.at(u-.058,h+.002,.278),w.at(u-.036,h-.077,.234),w.at(u+.036,h-.077,.234),w.at(u+.058,h+.002,.278),bud)
    }
  }
}

/** 지도 외곽선을 유지하고, 한 건물의 입점 후보는 여러 개의 보행자용 진열창으로 나눈다. */
export function storefrontRow(w:Wall,b:Feature,index:number){
  const entry=streets[b.id]
  const front=entry?.faces.find(f=>f.edge===index)
  if(!front||!front.stores.length||w.width<3.35||b.base)return false
  const step=b.height/b.levels
  const n=front.stores.length
  const cell=Math.min(w.width/n,7.32)
  const h=Math.min(4.23,Math.max(2.85,step-.04))
  const detailed=n<=9
  sideSigns(w,b,front.stores,front.upper.slice(0,n).map(s=>s[0]))
  for(let i=0;i<n;i++){
    const [label,type]=front.stores[i]
    const u=(i+.5-n*.5)*cell
    storefront(w,u,cell,h,label,type,b.id+index*5+i,detailed)
    if(b.levels>1&&front.upper[i]){
      const tag=front.upper[i][0]
      w.box(u,h+.525,.209,cell-.086,.923,.167,ivory)
      w.wood(u,h+.515,.303,cell-.2,.828,0xf0cda1)
      w.panel(u,h+.531,.31,cell-.312,.683,[0x477779,0x745b73,0x416994,0x996045][i%4])
      w.text(tag,u,h+.531,.327,Math.min(cell*.82,tag.length*.418),.505,ivory)
    }
  }
  if(w.width>cell*n+4.23){
    for(const side of [-1,1])flowerBox(w,(cell*n*.5+1.034)*side,b.id+index+side)
  }
  const [x,z]=w.xy(0,1.368)
  w.art.brush(x,z,'tile',44).floor(x,-.014,z,n*cell,2.843,0xefdbc1,w.yaw)
  if(b.levels>1&&entry.title&&entry.title!==front.stores[0][0]&&w.width>5.6&&!front.upper.length){
    const label=entry.title.split(' 윤선생')[0].slice(0,17)
    const width=Math.min(8.35,w.width-.45,1.07+label.length*.39)
    const y=step+.485
    w.box(0,y,.194,width,.923,.25,0x5b4737)
    w.wood(0,y,.326,width-.094,.805,0xffe4bd)
    w.panel(0,y,.336,width-.225,.693,0x23655c)
    w.text(label,0,y,.351,width-.94,.56,ivory)
    for(const side of [-1,1])w.box(side*(width*.5-.25),y,.354,.085,.113,.027,goldTrim)
  }
  return true
}

function shop(_art:TownArt,b:Feature,w:Wall,index:number) {
  const n=Math.max(1,Math.round(w.width/5.32)),part=w.width/n,step=b.height/b.levels
  if(part<2)return
  for(let i=0;i<n;i++){
    const u=-w.width/2+(i+.5)*part
    for(let level=1;level<b.levels;level++){
      w.window(u,(level+.55)*step,part-.51,Math.min(2.15,step*.64),4,i+level+index,true,level<3)
      w.box(u,level*step+.15,.124,part,.145,.272,0xcfae8c)
    }
    if(b.id===878663716)w.panel(u,1.67,.047,part-.66,2.75,0x60878e)
    else if(streets[b.id]?.faces.find(f=>f.edge===index))w.glass(u,1.47,.054,part-.152,2.46,i)
    else w.window(u,1.41,part-.4,2.37,4,i,true)
  }
  const main=storefrontRow(w,b,index)
  if(!main&&!b.plaza&&w.width>=6&&index%2===1){
    const name=b.id===878663716?'충만한교회':b.id===642080909?'한빛키즈어린이집':streets[b.id]?.title
    if(!name)return
    w.box(0,1.33,.182,2.346,2.63,.2,0x845839)
    w.glass(0,1.38,.295,2.135,2.42,index)
    w.box(0,1.38,.327,.063,2.481,.084,cream)
    for(const dir of [-1,1])w.box(.14*dir,1.18,.372,.056,.42,.083,goldTrim)
    const width=Math.min(6.8,w.width-.26,name.length*.45+1.13)
    w.box(0,2.723,.524,width+.03,.123,1.11,cream)
    w.wood(0,3.11,.296,width,.808,0xe4bf8c)
    w.panel(0,3.11,.31,width-.13,.702,teal)
    w.text(name,0,3.125,.328,width-.5,.57,ivory)
    w.mat(0,1.21,2.031,.73,teal)
  }
}

// 2026학년도 배치도에서 5층은 북쪽 교사동 일부에만 있다. 기본 도형과 보행 판정은 그대로 둔다.
function upperWing(art:TownArt,b:Feature){
  const x=14.8,z=-15.031,a=-.0366,wide=50.5,depth=13.2
  const h=b.height,top=h+upperStep,ring=corners(x,z,wide,depth,a)
  const color=0xe8a57c
  art.shelters.push({x,z,rx:wide/2+.35,rz:depth/2+.95,top:top+.38})
  for(const [i,pos] of ring.entries()){
    const w=new Wall(art,ring[(i+1)%4],pos)
    w.skin(0,h-.31,0,w.width,upperStep+.31,color,true,0xbf7658,.1)
    w.box(0,h+.133,.124,w.width,.382,.308,0xc77853)
    w.box(0,h+.36,.141,w.width,.084,.358,cream)
    const n=i%2?3:14,pitch=w.width/n
    for(let j=0;j<n;j++)w.window(pitch*(j+.5-n/2),h+1.829,pitch-.75,1.695,4,i+j,true,false)
    w.box(0,top-.2,.082,w.width+.131,.32,.273,0xf6d5ac)
    w.box(0,top,.108,w.width+.269,.108,.415,ivory)
  }
  art.brush(x,z,'roof',48).poly(ring,top-.056,0x8ea39e)
  // 실외기는 태양광의 서쪽에 모은다. 체육관 금속 지붕 속을 뚫고 나오는 자동 배치를 피한다.
  const zone=corners(1,-15.55,19.6,10.4,a)
  roofDetails(art,{...b,xy:zone,bounds:[-9,-21,11,-10]},top-.056,0x8ea39e,false)
}

function roof(art:TownArt,b:Feature,points:Pair[]) {
  const [x,z]=points[0],p=art.brush(x,z,'bare',42)
  const h=b.height
  const apartment=b.kind==='apartments'
  const school=b.kind==='school'
  const v=art.data.boundary?roofing(b):school?0x859e8a:apartment?0xb3c0b9:0xbebdb2
  art.brush(x,z,'roof',48).poly(points,h-.29,v,b.holes)
  const trim=art.brush(x,z,'solid',42)
  segments(points,true,(a,d)=>{
    trim.beam(point(a,h-.17),point(d,h-.17),.24,.34,school?ivory:0xe4dcd2)
    trim.beam(point(a,h-.015),point(d,h-.015),.29,.038,0xf2ebdf)
  })
  if(detailPilot&&b.id===642080883)return upperWing(art,b)
  if(art.data.boundary)return roofDetails(art,b,h-.29,v,false)
  const [u0,v0,u1,v1]=b.bounds
  let n=0
  const max=b.frontage?(b.levels>1?3:0):school?18:5
  for(let x=u0+4.2;x<u1-3.3&&n<max;x+=school?10.4:8.2)for(let z=v0+3.6;z<v1-2.2&&n<max;z+=school?8.6:6.2){
    if(!corners(x,z,5.8,3.7).every(pt=>inside(points,...pt)))continue
    const solar=(school||b.frontage)&&n%3!==1
    const height=solar?.281:.475
    p.floor(x+.18,h-.267,z-.227,5.026,3.219,shade(v,.27))
    p.box(x,h-.29+height/2,z,4.711,height,2.851,0xd7cfc3)
    p.box(x,h-.29+height,z,4.903,.11,3.06,solar?0x648688:0xece5d9)
    if(solar){
      for(let i=-2;i<=2;i++) {
        const u=x+i*.919
        p.box(u,h+.083,z,.864,.06,2.752,0x406683)
        for(let j=-3;j<=3;j++)p.box(u,h+.121,z+j*.364,.864,.023,.022,0x9bbac4)
        p.box(u,h+.121,z,.02,.023,2.752,0x85a8b9)
      }
    }else{
      for(const dir of [-1,1]){
        const u=x+dir*1.144
        p.box(u,h+.292,z,2.039,.278,2.399,0xb9b9ae)
        p.box(u,h+.447,z,2.097,.064,2.486,0xe1ded3)
        for(const t of [-.564,.564]){
          p.post(u,z+t,h+.471,.055,.507,0x849596,12)
          p.post(u,z+t,h+.522,.048,.417,0x556a70,12)
          for(let k=-2;k<=2;k++)p.box(u,h+.579,z+t+k*.14,.75,.017,.039,0xacb5aa)
        }
      }
    }
    n++
  }
}

export function entranceSample(art:TownArt){
  const wall=new Wall(art,[24,-5.13],[34,-5.13])
  wall.box(0,1.877,-.126,10,3.816,.234,0xe8c3a9)
  wall.skin(0,-.018,0,10,3.77,0xffedce,true,0xedd0bb)
  wall.box(0,3.556,.07,10.109,.388,.321,clay)
  wall.box(0,3.765,.077,10.224,.097,.447,cream)
  schoolDoor(wall)
}

export function makeBuildings(art:TownArt,selection?:number[]) {
  for(const _ of buildingParts(art,selection)){}
}

export function* buildingParts(art:TownArt,selection?:number[]) {
  art.architecture=true
  for(const [idx,b] of art.data.features.entries()){
    if(b.layer!=='building')continue
    if(selection&&!selection.includes(b.id))continue
    yield idx/art.data.features.length
    art.footprint(b)
    const points=b.xy
    const num=parseInt(b.number,10)||0
    const [x,z]=points[0]
    const p=art.brush(x,z,'solid',40)
    const style=art.data.boundary?blockStyle(b):undefined
    const color=style&&(style.home||style.shop)?style.wall:b.kind==='apartments'?palettes[num%palettes.length]:b.kind==='school'?0xffe4be:0xe8d8c0
    const bottom=b.base*b.height/b.levels
    // 실제 벽체는 각 변의 방향에 맞는 석재·벽돌 패턴으로 만든다.
    if(bottom)p.poly(points,bottom,stone)
    let signed=0
    segments(points,true,(a,d)=>signed+=a[0]*d[1]-a[1]*d[0])
    for(let i=0;i<points.length;i++){
      const a=points[i],d=points[(i+1)%points.length]
      yield
      const w=signed>0?new Wall(art,d,a):new Wall(art,a,d)
      if(w.width<.12)continue
      const schoolWall=b.kind==='school'
      const baseColor=schoolWall?b.id===642080883?0xffedce:0xf5ebda:sun(color,.2)
      w.skin(0,bottom-.045,0,w.width,b.height-.155-bottom,baseColor,schoolWall,shade(baseColor,.077),.13)
      if(!b.base&&w.width>2){
        w.shadow(0,-.24,w.width*.8,1.05)
        if(w.width>6)w.shadow(0,-.69,w.width*.84,2.43)
      }
      if(art.data.boundary&&civicFront(b,i)){
        civicBuilding(w,b)
        if(!b.plaza)continue
      }
      if(style?.shop)upperFront(w,b,i,0,b.height/b.levels,b.height-.49,'core')
      if(b.kind==='apartments')apartments(art,b,w,i,num)
      else if(b.kind==='school')school(art,b,w,i)
      else if(b.plaza?.sides&&!b.frontage?.faces.some(f=>f.edge===i))shop(art,b,w,i)
      else if(b.plaza)plazaWall(w,b,i)
      else if(b.frontage)smallShops(w,b,i)
      else shop(art,b,w,i)
    }
    yield
    roof(art,b,points)
  }
  art.footprint()
  art.architecture=false
}
