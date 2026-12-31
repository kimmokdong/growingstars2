import type {Feature} from './map.ts'
import type {Wall} from './buildings.ts'
import {mix,shade,sun} from './paint.ts'

// 단지 안에서는 석재와 창틀의 색을 공유하고, 동마다 입면의 리듬과 옥탑은 다르게 둔다.
const palettes=[
  [0xffedd7,0x547f85,0x9b7256,0x90ada5],
  [0xf5f0dd,0x577969,0xc47f55,0xb7b597],
  [0xf7e6d3,0x9b6550,0x557489,0xb9a598],
  [0xe3edec,0x486987,0xc79160,0x92a9b5],
  [0xf9e4c7,0xa85d4d,0x5a8073,0xc1b099],
  [0xefeadd,0x526e81,0xa77469,0x97afa3]
]
const cream=0xfff2db,iron=0x415a67
const residence=new Set(['apartments','residential','house'])
const street=new Set(['commercial','retail','office','yes'])
export function blockStyle(b:Feature){
  const [x,z,r,d]=b.bounds
  const family=(z+d<-780?0:z+d<360?2:4)+(x+r>100?1:0)
  const [base,a,c,sheet]=palettes[family]
  const seed=Math.abs(b.id),form=seed%4
  const ink=b.plaza?.color??(form%2?a:c)
  const wall=mix(base,form<2?cream:ink,[.09,.4,.15,.055][form])
  const roof=mix(sheet,[0x547984,0xced4bc,0x778b77,0xc18668][form],.41)
  return {form,seed,wall,ink,roof,home:residence.has(b.kind),shop:street.has(b.kind)}
}

// 매장 입구는 중앙 점포와 바깥쪽 진열창 사이에 둔다.
function marketWall(w:Wall,b:Feature,index:number){
  const h=b.height,width=w.width,front=index===b.plaza?.edge
  const teal=0x234955,gold=0xffbd36,metal=0xe5e2d2
  const top=h-.46,bottom=3.57,span=top-bottom
  const count=Math.ceil(width/4.6),pitch=width/count
  for(let i=0;i<count;i++){
    const u=(i+.5-count/2)*pitch
    const c=[0xe6dfce,0xf6efda,0xd8d9cc][(i+index)%3]
    w.panel(u,(bottom+top)/2,.16,pitch-.046,span,shade(c,.23))
    for(let j=0;j<3;j++)w.panel(u,bottom+(j+.5)*span/3,.177,pitch-.085,span/3-.055,c)
    if(i%2===0&&(!front||Math.abs(u-pitch/2)>16))projection(w,u-pitch/2+.22,.26,bottom,span,.56,i%4?metal:teal)
  }
  w.box(0,top-.12,.24,width,.33,.46,teal)
  w.box(0,top+.16,.26,width,.16,.51,gold)
  if(!front)return
  for(const side of [-1,1]){
    const u=side*21.9,low=side===1?.12:3.65,height=top-low
    w.box(u,low+height/2,.25,9.6,height,.45,teal)
    for(let j=0;j<4;j++){
      const a=u+(j-1.5)*2.25
      w.glass(a,low+height/2,.49,2.16,height-.42,j+1,0xbedee7)
      w.box(a-1.12,low+height/2,.58,.12,height,.23,metal)
      if(side===1){
        w.glass(a,1.54,.68,2.13,2.81,j,0xc6e7ef)
        w.box(a-1.12,1.5,.73,.103,2.98,.17,teal)
        w.panel(a,1.33,.71,2.08,.15,gold)
      }
    }
    for(let j=1;j<4;j++)w.box(u,low+j*height/4,.53,9.2,.119,.18,metal)
    for(const d of [-1,1]){
      w.box(u+d*4.72,low+height/2,.62,.43,height,.82,gold)
      w.box(u+d*4.72,low+height/2,1.04,.21,height-.15,.073,cream)
    }
    w.box(u,3.68,.85,9.83,.29,1.56,teal)
    w.box(u,3.86,.88,9.93,.1,1.64,gold)
    w.box(u,3.61,1.64,9.51,.066,.053,cream)
  }
  // 가까운 점포의 간판과 같은 자리에 원거리용 상호를 붙인다.
  w.box(0,9.96,.227,30.3,2.88,.195,teal)
  w.box(0,8.51,.29,30.4,.14,.36,gold)
  w.text(b.plaza!.title,0,10.42,.335,15.6,1.88,cream)
  for(const d of [-1,1]){
    w.panel(d*12,10.42,.337,2.68,1.98,gold)
    w.text('e',d*12,10.42,.348,1.12,1.91,teal)
    w.box(d*14.78,9.94,.38,.15,2.65,.15,cream)
    for(let j=0;j<6;j++)w.panel(d*(j*2.42+1.2),8.73,.337,2.08,.092,0xffe0a3)
  }
  for(let i=0;i<10;i++)w.glass((i-4.5)*2.98,7.46,.208,2.86,1.87,i,0xa7d6dd)
}

// 같은 재질 배치 안에 얇은 돌출면만 추가한다. 보이지 않는 뒷면은 만들지 않는다.
function projection(w:Wall,u:number,span:number,y:number,h:number,d:number,color:number){
  const f=(s:number,t:number,v:number)=>w.at(u+s*span*.5,y+t*h,v)
  const low=shade(color,.34)
  w.p.quad(f(-1,0,d),f(1,0,d),f(1,1,d),f(-1,1,d),color,undefined,[low,low,color,color])
  w.p.quad(f(-1,1,d),f(1,1,d),f(1,1,0),f(-1,1,0),sun(color))
  w.p.quad(f(-1,0,0),f(1,0,0),f(1,0,d),f(-1,0,d),low)
  for(const s of [-1,1])w.p.quad(f(s,0,d),f(s,0,0),f(s,1,0),f(s,1,d),low,undefined,[low,shade(color,.47),low,color])
}

// 보행 시점에는 창 너머로 떨어진 실제 난간과 바깥에 걸린 이불이 보인다.
function balcony(w:Wall,u:number,y:number,d:number,span:number,key:number){
  const width=Math.min(span-.24,3.34),front=d+.41
  w.box(u,y+.059,d+.212,width+.147,.149,.489,cream,shade(cream,.32))
  w.box(u,y+.934,front,width+.087,.067,.083,iron)
  for(const dir of [-1,1])w.box(u+dir*width*.5,y+.934,d+.209,.043,.067,.409,iron)
  for(let j=0;j<=8;j++)w.panel(u+width*(j/8-.5),y+.528,front,.035,.794,iron)
  if(key%3!==1){
    const x=u+(key%2?.15:-.15)*width,cloth=[0xf6c983,0x8bc4c1,0xdd927d,0x93b0d0][key%4]
    w.box(x,y+.602,front,width*.46,.79,.127,cloth,shade(cloth,.17))
    for(const dy of [.308,.374,.876])w.panel(x,y+dy,front+.069,width*.46,.032,cream)
  }
}

/** 같은 창 텍스처를 꺾인 돌출창에도 이어 붙인다. 짧은 날개는 한 칸, 긴 날개는 일부 창만 묶는다. */
export function upperFront(w:Wall,b:Feature,index:number,bays:number,first:number,top:number,mode:'core'|'shell'|'detail'='shell'){
  const core=mode==='core'
  const {form,seed,wall,ink,home,shop}=blockStyle(b)
  if(b.base||(!home&&!shop)||b.levels<2||top-first<1.2||w.width<5.8)return
  const side=(index+seed)%2===0?1:-1
  const u=w.width/2
  if(shop){
    if(b.id===471689284){
      if(mode!=='detail')marketWall(w,b,index)
      return
    }
    // 실제 간판이 있는 면은 처마만 입체화해 제목과 돌출 간판을 모두 살린다.
    const signed=b.plaza?.edge===index||b.frontage?.faces.some(f=>f.edge===index)
    if(w.width<8)return
    const length=(w.width-.2)*[.53,.96,.74,.36][form]
    const x=side*(w.width-length-.2)*.5
    projection(w,x,length,b.height-.33,.25,.58+form*.083,ink)
    if(signed||b.plaza?.sides||b.id===933635319||b.id===471689284||b.id===878663716)return
    const bottom=Math.max(3.76,first),height=top-bottom
    if(height<1.45)return
    if(form%2){
      // 깊은 창턱과 세로 루버가 있는 석재 외벽.
      const n=Math.min(5,Math.max(2,Math.floor(w.width/5.3)))
      for(let j=1;j<n;j++)projection(w,(j/n-.5)*w.width,.25,bottom,height,.55,form===1?sun(ink,.35):wall)
    }else{
      const size=Math.min(4.26,w.width*.33),at=side*(u-size*.5-.12)
      projection(w,at,size,bottom,height,.44,ink)
      w.glass(at,bottom+height*.5,.461,size-.42,height-.36,seed+index,0xbedbe6)
      w.panel(at,bottom+height*.5,.49,.11,height-.17,cream)
      for(let j=1;j<b.levels-1;j++)w.panel(at,bottom+height*j/(b.levels-1),.49,size-.16,.15,cream)
    }
    return
  }
  if(bays<2)return
  // 공동 현관 위의 유리 덮개와 실측한 동 번호판의 위치는 항상 비워 둔다.
  if(b.kind==='apartments')first=Math.max(first,2.76)
  const count=b.levels-1,unit=(w.width-(core?.21:.29))/bays,step=(top-first)/count
  const signRight=!!b.surveyed&&w.width>10
  const left=core?(index%2===0&&!signRight?1:0):(index%3===0?1:0)
  const right=core&&index%2===0&&signRight?1:0
  const free=bays-left-right
  if(!free)return
  const block=(from:number,n:number,sign:number)=>{
    const x=(from+n*.5-bays*.5)*unit,span=n*unit-.07
    const d=[.84,.6,.92,.73][form],color=mix(ink,wall,form===2?.45:.22)
    const border=form===3?.22:.125
    if(mode!=='shell'&&step>1.77&&(seed+index+from)%4!==3){
      const key=seed+index+from
      balcony(w,x+sign*(n-1)*unit*.5,first+key%Math.min(2,count)*step,d,unit,key)
    }
    if(mode==='detail')return
    const windows=w.art.brush(w.x,w.z,'windows',core?48:55)
    projection(w,x,span,first,top-first+.085,d,color)
    // 각 층의 커튼, 유리 색, 실외기는 같은 세로줄이 이어지지 않게 배치한다.
    const pane=(span-border*2)*.5,vp=d+.017
    for(let j=0;j<count;j++){
      const key=seed+index*11+from*3+j*(j+2)
      const a=(key%4)*.25,v=((key>>2)&1)*.5
      const y=first+j*step
      const glass=[0xf6f6e9,0xd6e4e8,0xffe7ce,0xe6e6d8][(key>>1)&3]
      // 윗층의 처마 아래는 살짝 어둡게 하여 기존 창 아틀라스에 접촉 그림자를 입힌다.
      const low=y+.045,high=y+step-.045,shadow=shade(glass,.163)
      windows.quad(w.at(x-pane,low,vp),w.at(x+pane,low,vp),w.at(x+pane,high,vp),w.at(x-pane,high,vp),glass,
        [[a,v],[a+n/4,v],[a+n/4,v+.5],[a,v+.5]],[glass,glass,shadow,shadow])
      if(form===0||form===2&&j%2===0){
        w.panel(x,y+.065,d+.063,span+.06,.18,j%2?cream:color)
        w.p.quad(w.at(x-span*.5,y+.155,d+.07),w.at(x+span*.5,y+.155,d+.07),w.at(x+span*.5,y+.155,d),w.at(x-span*.5,y+.155,d),cream)
      }
    }
    if(form===1||form===3)w.panel(x+sign*(span-border)*.5,(first+top)*.5,d+.026,border*.6,top-first,cream)
    w.panel(x,top+.021,d+.046,span+.08,.169,cream)
  }
  const n=Math.min(free,form===2?3:form===0||form===1?2:1)
  if(free>=7&&form!==2){
    block(left,n,-1)
    block(bays-right-n,n,1)
    if(form===3&&free>=9)block(left+Math.floor(free*.5)-1,2,side)
  }else block(left+(form===2?Math.floor((free-n)*.5):side>0?free-n:0),n,side)
}

/** 가까이에서만 보이는 창가에 천 차양, 작은 화단 또는 외부 덧창을 건다. */
export function windowLife(w:Wall,b:Feature,index:number,slot:number,u:number,sill:number,width:number){
  const {seed,home,shop,ink}=blockStyle(b)
  if((!home&&!shop)||width<1.6||b.base||b.id===878663716)return
  const key=(seed+index*7+slot*17)%11
  if(key>=5)return
  const span=Math.min(2.74,width-.16)
  if(key<=1&&sill+1.83<b.height/b.levels){
    const tint=key===0?ink:0xb26449
    const y=sill+1.77
    const at=(x:number,v:number)=>w.at(u+x*span,y-v*.43,.17+v*.65)
    for(let i=0;i<7;i++){
      const a=i/7-.5,c=(i+1)/7-.5,color=i%2?cream:tint
      w.p.quad(at(a,1),at(c,1),at(c,0),at(a,0),color)
      w.panel(u+span*(a+c)*.5,y-.487,.82,span/7,.115,shade(color,.16))
    }
    for(const s of [-.5,.5])w.p.tri(at(s,0),at(s,1),w.at(u+s*span,y-.43,.17),shade(tint,.25))
  }else if(key===2){
    for(const side of [-1,1]){
      const x=u+side*(width*.5-.205)
      w.box(x,sill+.72,.181,.32,1.39,.08,ink,shade(ink))
      for(let k=0;k<7;k++)w.panel(x,sill+.133+k*.191,.235,.263,.073,sun(ink,.36))
    }
  }else{
    const x=u+span*(key%2?.18:-.18),y=sill-.052
    w.box(x,y,.265,1.11,.194,.227,key%2?0xab6349:0x517f77,0x83553d)
    w.box(x,y+.09,.265,1.17,.052,.254,0xf4d3a6)
    for(let j=-2;j<=2;j++){
      const at=x+j*.191,t=y+.25+Math.cos(seed+j*7)*.042
      w.p.tri(w.at(at-.17,t+.06,.296),w.at(at,y+.083,.28),w.at(at+.165,t,.347),j%2?0x477554:0x749452)
      w.panel(at,t+.042,.316,.089,.078,(seed+j)%2?0xffb64e:0xffdacd)
    }
  }
}
