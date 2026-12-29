import {Mesh,MeshLambertMaterial,DoubleSide,MathUtils} from 'three'
import type {TownArt} from './art'
import {deckEnd,deckTop,railPromenade,roadStart} from './railDeck'
import {eastRamp,roadHeight} from '../field/shared/roadDeck'
import {TAU,feature,segments,underpasses,type MapData} from './map'
import {Paint,corners,point,ring,shade,sun,type V} from './paint'
import {frame} from './scenery'
import {bench,fence,goal,lamp} from './street'

const ivory=0xfff5dc,teal=0x357b72,iron=0x465764,blue=0x245f9b,gold=0xf6bf59
const bookColors=[0xe58450,0x597daad,0x479e86,0xf3bb5a,0xc25345,0x506273]

/** 실제 도서관 외곽에 게임용 필로티와 책 조형물을 보탠다. */
function library(art:TownArt){
  const x=26.15,z=577.15,w=frame(art,x,z,.00495,19.19)
  const tile=art.brush(x,z,'tile'),p=w.p
  tile.floor(x,-.007,579.3,22.8,4.48,0xecdec5)
  for(const s of [-1,1]){
    w.box(s*5.45,3.992,.28,.615,7.994,.682,0xb85e44)
    w.skin(s*5.45,.076,.629,.602,7.871,0xd47455,true,0x824332)
    w.box(s*5.45,3.878,.651,.732,.171,.137,ivory)
    w.box(s*5.45,.19,.481,.832,.398,.817,0xae9074)
    w.box(s*2.78,1.585,2.025,.311,3.17,.312,teal)
    w.box(s*2.78,.287,2.024,.423,.575,.43,0xc8af87)
    w.box(s*2.78,2.745,2.025,.358,.183,.353,gold)
    const [u,v]=w.xy(s*2.78,2.025)
    art.walk.solid.box(u,v,.36,.36)
  }
  w.panel(0,1.548,.21,5.34,3.107,iron)
  for(let j=-2;j<=2;j++){
    w.glass(j*1.042,1.658,.237,.97,2.75,j+3)
    w.box(j*1.042,1.48,.264,1.023,.083,.067,teal)
    w.box(j*1.042+.51,1.613,.291,.068,2.955,.104,ivory)
  }
  w.mat(0,1.07,3.992,1.085,0x3c7c71)
  w.box(0,.045,.332,5.21,.071,.49,0xc5b7a7)
  w.box(0,.069,.558,5.241,.042,.073,0xf6dbb5)
  w.box(0,1.548,.293,.065,2.874,.093,ivory)
  w.box(0,2.627,.282,5.168,.087,.121,ivory)
  for(const s of [-1,1]){
    w.box(s*.099,1.173,.381,.058,.638,.086,0xd09e58)
    w.box(s*1.623,1.582,.263,1.937,.037,.02,0xabc4af)
    w.box(s*2.78,2.351,2.273,.262,.468,.144,0x45565a)
    w.box(s*2.78,2.347,2.356,.183,.354,.113,0xffe2a1)
    w.box(s*2.78,2.607,2.294,.328,.068,.236,gold)
    w.box(s*2.78,2.098,2.294,.317,.064,.233,0x3e515b)
    w.panel(s*2.091,1.82,.262,.741,.636,0xf9f2d8)
    w.panel(s*2.091,2.007,.27,.705,.201,teal)
    w.text(s>0?'자료실':'책나눔',s*2.091,2,.277,.504,.135,ivory)
    for(let j=0;j<3;j++)w.panel(s*2.091,1.618+j*.081,.279,.331+j*.116,.031,0x808979)
    for(let j=0;j<5;j++)w.box(s*(3.397+j*.397),.321,.241,.388,.632,.419,0xb27153,0x7d5243)
    w.box(s*4.192,.661,.248,2.038,.119,.583,0xe5bf86)
  }
  w.box(0,3.119,1.21,7.22,.249,2.593,teal)
  w.box(0,3.296,1.21,7.376,.113,2.623,ivory)
  for(let j=0;j<10;j++)w.box((j-4.5)*.708,3.369,1.126,.044,.051,2.234,0xdcb98a)
  w.box(0,2.937,2.281,5.434,.064,.139,0xffe6a7)
  w.box(0,3.397,2.489,7.443,.824,.198,0x2b655f)
  w.box(0,3.833,2.502,7.458,.089,.265,gold)
  w.text('덕이도서관',0,3.414,2.603,3.919,.664,ivory)
  for(const j of [-4,-3,3,4]){
    const v=j*.119+(j>0?2.447:-2.447)
    w.box(v,3.399,2.604,.1,j%2?.358:.456,.045,j%2?0xdb9760:gold)
  }
  for(let j=0;j<7;j++){
    const u=-4.523+j*.633,h=1.3+(j%4)*.396,c=bookColors[j%6]
    w.box(u,h*.5+4.13,.171,.52,h,.414,c)
    for(const y of [4.27,4.347,4.13+h-.212])w.box(u,y,.385,.535,.041,.025,ivory)
  }
  for(let j=0;j<13;j++)w.box(-5.2+j*.867,7.808,.176,.849,.243,.416,j%3===0?0xecac57:teal)
  w.shadow(0,1.451,5.848,2.449)
  // 실물 책처럼 표지와 책등을 두고 페이지 끝을 휘게 만든다.
  const book=frame(art,33.117,580.183,.32,2.68)
  const b=book.p
  b.post(book.x,book.z,-.03,.248,1.43,0xd2b28c,14,1.329)
  b.post(book.x,book.z,.211,.125,1.312,0xffe5b9,14)
  book.box(0,.66,0,1.48,.705,.909,teal)
  book.text('책의 숲',0,.688,.462,.862,.236,ivory)
  for(const s of [-1,1]){
    const page=(t:number,d:number,height:number)=>book.at(s*t*1.347,1.169+Math.sin(t*2.568)*.223+.134*t+height-.375*d,d+.067)
    for(let j=0;j<12;j++){
      const a=j/12,v=(j+1)/12
      for(const y of [-.123,.042])b.quad(page(a,-.879,y),page(v,-.879,y),page(v,.879,y),page(a,.879,y),y>0?0xffefb9:0xb7653f)
      for(const edge of [-.88,.88]) {
        b.quad(page(a,edge,-.14),page(v,edge,-.14),page(v,edge,.041),page(a,edge,.041),0xf4d393)
        b.beam(page(a,edge,-.148),page(v,edge,-.148),.069,.069,0xac4f38)
        b.beam(page(a,edge,-.044),page(v,edge,-.044),.014,.015,0xc7a474)
      }
      if(j===11)b.quad(page(v,-.878,-.146),page(v,.877,-.146),page(v,.877,.042),page(v,-.878,.042),0xddb880)
      if(j>1&&j<10)for(let k=0;k<6;k++){
        const d=-.52+k*.176
        if(k===0||k===5&&j>7)continue
        b.beam(page(a,d,.054),page(v,d,.054),.016,.025,0xb8945c)
      }
      if(j>=3&&j<=8)b.beam(page(a,-.561,.049),page(v,-.561,.049),.016,.071,teal)
    }
  }
  b.beam(book.at(.122,1.501,-.756),book.at(.132,.905,.956),.082,.019,0xd46242)
  b.beam(book.at(.132,.905,.956),book.at(.132,.625,.981),.082,.019,0xd46242)
  book.shadow(0,0,2.045,1.916)
  art.walk.solid.dot(book.x,book.z,1.391)
  lamp(art,40.079,580.587,1)
  bench(art,18.037,580.651,.2)
}

function station(art:TownArt){
  const w=frame(art,638.15,-566.204,-1.833,12.8)
  const p=w.p
  const tile=art.brush(w.x,w.z,'tile')
  tile.floor(632.41,-.013,-566.89,11.35,13.61,0xdde0cf,-.259)
  for(const u of [-4.071,4.071]){
    w.box(u,2.74,-.861,1.04,5.56,3.281,0xa6b8c4)
    for(let j=0;j<11;j++)w.box(u,.273+j*.485,.779,1.045,.043,.048,0x6a7d94)
    w.box(u,5.649,-.379,1.239,.231,3.572,blue)
    w.box(u,2.041,.755,.774,.81,.149,0x33669d)
    w.text('1',u,2.071,.834,.497,.683,ivory)
    const [x,z]=w.xy(u,-.464)
    art.walk.solid.polygon(corners(x,z,1.05,2.421,w.yaw))
  }
  w.box(0,2.068,.19,7.168,4.19,.341,0x2d4c68)
  for(let j=-3;j<=3;j++){
    w.glass(j,1.964,.391,.926,3.441,j+3,0x85c7db)
    w.box(j,1.321,.445,.984,.126,.072,0x557d9c)
    w.box(j+.49,1.951,.432,.077,3.7,.116,0xcbd9d4)
    w.box(j,3.281,.452,1.027,.083,.143,0xccd6db)
  }
  w.mat(0,2.477,6.367,.894,0x42687d)
  for(const s of [-1,1]){
    w.box(s*1.542,1.866,.526,.074,3.27,.164,0xc2d3d5)
    w.box(s*2.572,1.83,.54,.067,3.141,.146,0xa2b9be)
    for(const v of [-1,1]){
      w.box(s*1.542+v*.115,1.292,.61,.054,.721,.08,0xffd777)
      w.box(s*1.542+v*.482,1.548,.481,.826,.044,.064,0xc4dfd9)
    }
    w.box(s*2,2.288,.65,2.99,.386,.147,0x29757e)
    w.text('↑   타는 곳',s*2,2.302,.735,1.545,.284,ivory)
    w.box(s*4.071,3.484,.863,.587,.729,.184,0x41657c)
    w.box(s*4.071,3.463,.962,.452,.407,.193,0xffe9a8)
    w.box(s*4.071,3.859,.971,.607,.084,.32,0x315775)
    w.p.rod(w.at(s*2.768,1.041,.624),w.at(s*2.768,.846,1.862),.037,0xa0b9b4,7)
    for(const d of [.668,1.768])w.box(s*2.768,.492,d,.069,.934,.057,0x78909b)
  }
  w.panel(0,1.793,.516,.719,.983,0xe3eacb)
  w.panel(0,2.109,.538,.674,.265,0x427f95)
  for(const s of [-1,1])w.text(s<0?'←':'→',s*.152,2.132,.552,.212,.253,0xfff6dc)
  for(let j=0;j<4;j++)w.panel(0,1.533+j*.087,.546,j%2?.268:.447,.03,teal)
  for(let i=0;i<4;i++){
    w.box(0,.169-i*.042,.486+i*.396,6.997,.082,.43,0xc6bbb2)
    w.box(0,.211-i*.042,.675+i*.396,6.997,.022,.049,0xfaf5d7)
  }
  // 완만한 곡선의 캐노피와 유리 면의 금속 테두리.
  const arc=(t:number,v:number,h=0):V=>w.at(5.55*Math.sin(t),4.71+1.386*Math.cos(t)+h,v)
  for(let i=0;i<32;i++){
    const a=-Math.PI/2+i*Math.PI/32,b=a+Math.PI/32
    p.quad(arc(a,-4.823),arc(b,-4.823),arc(b,3.278),arc(a,3.278),i%2?0x4b84b5:0x467fb0)
    for(const d of [-4.8,-3.48,-1.647,.55,3.28])p.beam(arc(a,d),arc(b,d),.106,.119,d===3.28?0xe1e8dd:0x29608c)
    p.quad(arc(a,3.242,-.268),arc(b,3.242,-.268),arc(b,3.242),arc(a,3.242),blue)
  }
  for(const s of [-1,1]){
    w.box(s*5.388,2.398,2.752,.347,4.821,.321,0x49779a)
    w.box(s*5.388,.346,2.752,.511,.714,.493,0xa8a79b)
    const [x,z]=w.xy(s*5.388,2.752)
    art.walk.solid.dot(x,z,.312)
    w.box(s*5.381,4.766,-.621,.246,.323,7.714,blue)
    w.p.beam(w.at(s*5.38,3.524,2.754),w.at(s*4.157,5.376,2.754),.142,.14,0xd9e2d9)
  }
  w.box(0,4.521,3.108,8.468,1.213,.248,0x274c80)
  w.box(0,5.114,3.156,8.58,.098,.291,0x61c3c2)
  w.box(0,3.914,3.158,8.58,.078,.294,ivory)
  w.text('야당역',-.16,4.56,3.239,3.065,.815,0xffffff)
  w.text('Yadang',2.599,4.561,3.24,1.729,.409,0xdaeae3)
  p.rod(w.at(-2.99,4.568,3.234),w.at(-2.99,4.568,3.268),.457,0x9ed2b2,20)
  w.text('K328',-2.992,4.578,3.284,.728,.316,0x164851)
  p.rod(w.at(0,5.546,3.221),w.at(0,5.546,3.377),.413,blue,24)
  p.rod(w.at(0,5.546,3.379),w.at(0,5.546,3.406),.351,ivory,24)
  for(let j=0;j<12;j++){
    const a=j*TAU/12
    p.beam(w.at(.29*Math.cos(a),5.546+.29*Math.sin(a),3.418),w.at(.327*Math.cos(a),5.546+.327*Math.sin(a),3.418),.021,.019,iron)
  }
  p.beam(w.at(0,5.546,3.425),w.at(-.143,5.652,3.425),.043,.038,0x2d4e69)
  p.beam(w.at(0,5.546,3.432),w.at(.109,5.776,3.432),.032,.03,0x2d4e69)
  for(let j=0;j<17;j++){
    const [x,z]=w.xy(-1.5,2.1+j*.314)
    tile.floor(x,-.002,z,.355,.291,0xf1bb51,w.yaw)
  }
  w.shadow(0,1.427,8.45,4.51)
  w.shadow(0,1.883,6.981,3.48)
  const [q,v]=w.xy(6.71,4.115)
  bench(art,q,v,w.yaw)
  // 검수판 광장에서는 횡단하는 보행선 북쪽 자전거 거치대 끝에 둔다.
  if(art.data.boundary)lamp(art,626.62,-573.98,1.03)
  else lamp(art,626.57,-571.28,1.03)
}

function pitch(art:TownArt){
  const x=126.66,z=742.32
  const p=art.brush(x,z,'bare'),grass=art.brush(x,z,'grass')
  const w=0xfff6db
  for(let j=0;j<12;j++)grass.floor(x,-.021,z+(j-5.5)*3.421,23.075,3.426,j%2?0x64bb78:0x5daf71)
  const box=(x0:number,z0:number,width:number,depth:number)=>{
    const a=corners(x0,z0,width,depth)
    segments(a,true,(a,b)=>p.stripe(a,b,-.016,.118,w,.044))
  }
  box(x,z,20.4,36.75)
  p.floor(x,-.016,z,20.41,.117,w)
  p.disk(x,-.014,z,.187,.187,w)
  segments(ring(x,z,3.81,3.81,40),true,(a,b)=>p.stripe(a,b,-.014,.119,w,.019))
  for(const j of [-1,1]){
    box(x,z+j*15.229,12.11,6.292)
    box(x,z+j*16.966,7.462,2.813)
    p.disk(x,-.013,z+j*13.56,.146,.146,w)
    goal(art,j,x,z+j*18.375)
    fence(art,[x-11.54,z+j*21.117],[x+11.53,z+j*21.117],false)
    art.walk.solid.segment([x-11.54,z+j*21.117],[x+11.53,z+j*21.117],.12)
    for(const s of [-1,1]){
      const u=x+12.35*s,v=z+j*16.51
      const q=art.brush(u,v)
      q.post(u,v,0,6.4,.106,iron,9,.079)
      q.box(u,6.18,v,1.928,.655,.348,0x384d5b)
      for(let i=-2;i<=2;i++)q.box(u+i*.356,6.18,v+.189,.292,.491,.069,0xfff4ba)
      art.walk.solid.dot(u,v,.149)
    }
  }
  for(let i=0;i<6;i++)bench(art,111.775,z-6.75+2.7*i,Math.PI*.5,i%2?teal:0xe6ae57)
  const w0=frame(art,106.91,739.815,-.47,2.91)
  w0.box(0,1.351,0,3.069,.792,.176,teal)
  w0.text('덕이근린공원',0,1.351,.093,2.662,.49,ivory)
  w0.box(0,1.807,0,3.27,.129,.354,gold)
  for(const u of [-1.276,1.276])w0.box(u,.735,0,.124,1.491,.138,iron)
  art.walk.solid.segment(w0.xy(-1.39,0),w0.xy(1.39,0),.11)
}

/** 소리천 아래 산책로 위로 차도를 잇고, 학생이 지나가는 지점에만 가림 효과를 적용한다. */
function coveredWalk(art:TownArt,data:MapData){
  const slots:number[]=[]
  underpasses(data,(x,z,yaw,width,depth)=>{
    slots.push(x)
    const w=frame(art,x,z,yaw,width),tile=art.brush(x,z,'tile'),h=depth/2-.24
    tile.floor(x,-.005,z,width+.22,depth+.738,0x8eb4ac,yaw)
    art.shadow(x,z,2.78,5.12,yaw)
    tile.floor(x,-.001,z,width+.159,depth+.51,0x7fb3a7,yaw)
    for(const s of [-1,1]){
      const u=(width*.5+.348)*s
      w.box(u,1.273,0,.657,2.592,depth-.774,0xc7d3c6,0x69797e)
      w.box(u,2.635,0,.75,.218,depth-.438,0x315d67)
      w.box(u-s*.226,.169,0,.433,.341,depth-.587,teal)
      w.box(u-s*.207,2.267,0,.324,.114,depth-.644,0xffde98)
      w.box(s*(width/2-.16),.009,0,.084,.016,depth+.614,ivory)
      art.walk.solid.segment(w.xy(u,-h),w.xy(u,h),.316)
      for(let j=-4;j<=4;j++)w.box(u-s*.334,1.274,j*.545,.034,1.702,.417,j%2?0x547e86:0x619488)
      const [a,b]=w.xy(0,h*s)
      const arch=frame(art,a,b,yaw+(s<0?Math.PI:0),width+.85)
      arch.box(0,2.71,0,width+1.72,.514,.47,teal,0x214e60)
      arch.box(0,3,0,width+1.786,.119,.588,ivory)
      arch.box(0,3.08,0,width+1.838,.058,.636,0x506469)
      arch.text('산책로  ↓',0,2.71,.244,1.43,.308,ivory)
      for(const side of [-1,1]){
        arch.box(side*1.665,1.226,.023,.556,2.461,.42,0xa4b8b4,0x618a8b)
        arch.box(side*1.665,.381,.254,.534,.683,.068,0x457079)
        arch.box(side*1.665,1.843,.26,.254,.467,.14,0x44606a)
        arch.box(side*1.665,1.843,.346,.151,.364,.074,0xffefae)
        arch.box(side*1.466,2.708,.237,.541,.06,.022,gold)
      }
      for(let i=-3;i<=3;i++)arch.box(i*.273,.021,.674,.213,.027,.194,0xeecd71)
    }
  })
  if(!slots.length)return
  // 보도 입구와 닿는 상판을 높여 차도가 산책로를 통과하는 것처럼 보이지 않게 한다.
  const over=feature(data,402146075)
  const z=(x:number)=>{
    const [a,b,c]=over.xy,[u,v]=x>b[0]?[a,b]:[b,c]
    return u[1]+(x-u[0])*(v[1]-u[1])/(v[0]-u[0])
  }
  slots.sort((a,b)=>a-b)
  const lo=roadStart(data),hi=deckEnd
  const ramp=data.boundary?eastRamp:11.32
  const h=(x:number)=>roadHeight(x,lo,hi,deckTop,ramp)
  const side=over.width*.5
  const point=(x:number,d:number,y=0):V=>[x,h(x)+y,z(x)+d]
  const segments=[lo,...slots.flatMap(x=>[x-1.872,x+1.872]),hi]
  for(let j=0;j<segments.length-1;j++){
    const from=segments[j],to=segments[j+1]
    // 상판 마지막 두 정점이 선로 위에서부터 기울어지지 않게 경사 시작점을 포함한다.
    const cuts=[from,...[lo+14,hi-ramp].filter(x=>x>from&&x<to),to]
    const samples=[from]
    for(let i=1;i<cuts.length;i++){
      const a=cuts[i-1],b=cuts[i],steps=Math.ceil((b-a)/2.18)
      for(let k=1;k<=steps;k++)samples.push(a+(b-a)*k/steps)
    }
    const n=samples.length-1
    const lid=j%2===1?new Paint():undefined
    for(let k=0;k<n;k++){
      const a=samples[k],b=samples[k+1],m=(a+b)/2,p=lid??art.brush(m,z(m))
      const strip=(l:number,r:number,y:number,col:number)=>p.quad(point(a,r,y),point(b,r,y),point(b,l,y),point(a,l,y),col)
      strip(-side,side,0,0x7b8b9b)
      strip(-.074,.074,.011,0xe5ae54)
      for(const s of [-1,1]){
        const q=side*s
        strip(q-s*.213,q-s*.287,.011,ivory)
        p.quad(point(a,q),point(b,q),point(b,q,-.541),point(a,q,-.541),0xacc0bc,undefined,[0xf1e9cf,0xf1e9cf,0x6a7e81,0x6a7e81])
        p.beam(point(a,q,.04),point(b,q,.04),.172,.214,0xd8d4bd)
        p.beam(point(a,q,-.344),point(b,q,-.344),.065,.098,0x397d81)
        if(a===lo||k===n-1&&j===segments.length-2)continue
        p.beam(point(a,q,.388),point(b,q,.388),.081,.106,0x45656b)
        p.beam(point(a,q,.648),point(b,q,.648),.088,.091,0x356475)
        p.box(m,h(m)+.316,z(m)+q,.092,.72,.094,0xe7e7d7)
        if(j%2===1||(m>585.3&&m<603)||(m>623.4&&m<634.3))continue
        p.quad(point(a,q*.973,-.477),point(b,q*.973,-.477),[b,-.031,z(b)+q*.973],[a,-.031,z(a)+q*.973],0x84a3a5,undefined,[0x536975,0x536975,0xa5b7b3,0xa5b7b3])
      }
    }
    if(lid){
      // 세 개의 지하 통로 바로 위만 별도 상판이다. 접근할 때 통로 폭만큼 열어
      // 강변을 걷는 학생이 차도 위로 올라온 것처럼 보이지 않게 한다.
      const mid=(from+to)/2,cz=z(mid)
      const mat=new MeshLambertMaterial({vertexColors:true,side:DoubleSide,transparent:true,forceSinglePass:true})
      const slab=new Mesh(lid.build(),mat)
      slab.name='산책로 위의 과선교'
      art.add(slab,26)
      art.animators.push((_,q)=>{
        const gap=Math.max(Math.abs(q.x-mid)-1.58,Math.abs(q.z-cz)-4.16)
        mat.opacity=MathUtils.smoothstep(gap,.15,1.55)
        slab.visible=mat.opacity>.001
      })
    }
  }
}

export function* publicSites(art:TownArt,data:MapData) {
  library(art)
  yield .32
  station(art)
  yield .64
  pitch(art)
  yield .8
  coveredWalk(art,data)
  railPromenade(art,data)
  // 다리의 정면 표지는 보행선 측면에 둔다.
  const w=frame(art,581.56,-570.743,.17,2.42)
  w.box(0,1.327,0,2.721,.673,.155,0x2f7271)
  w.text('소리천 보행교',0,1.334,.081,2.19,.421,ivory)
  w.box(0,1.71,0,2.802,.092,.202,gold)
  for(const u of [-1.18,1.18])w.box(u,.522,0,.082,1.081,.121,iron)
  art.walk.solid.segment(w.xy(-1.23,0),w.xy(1.23,0),.109)
  lamp(art,582.51,-576.74,.96)
  bench(art,584.31,-566.09,-1.28)
}
