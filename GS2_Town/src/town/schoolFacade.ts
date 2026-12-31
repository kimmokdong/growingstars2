import type {TownArt} from './art'
import type {Wall} from './buildings'
import type {Feature,Pair} from './map'
import {offset,point,shade,sun,type Paint,type V} from './paint'
import {easternWing} from './pilotSchoolWalls'
import {floorHeight as F,schoolWings,schoolPassage} from './pilotSchoolPlan'
import {roofDetails} from './roofscape'

const brick=0xf0bf96,ochre=0xeacf82,olive=0xc4be66,red=0xbf4836,coal=0x4b4b50
const ivory=0xfff2d7,steel=0xcdd7d4,ink=0x30404a,teal=0x216568
const fins=[0xe45e52,0x457bc8,0xffcc2c,0xf06436,0x20656a]
type Front=(a:Pair,b:Pair)=>Wall

// 1층과 위층은 창틀과 난간이 다르다. 같은 창 안에서는 그림이 끊기지 않게 유리 한 장을 나눈다.
function bay(w:Wall,u:number,j:number,width:number,h=1.78,d=.062,c=olive,cy=j*F+1.86,rail=j>0){
 const n=width>2.1?4:2
 w.panel(u,cy+.035,d,width+.19,h+.17,0x694c3c)
 w.panel(u,cy,d+.018,width+.06,h+.06,c)
 w.glass(u,cy,d+.032,width-.135,h-.124,Math.round(u*13)+3*j,0xd0ece2)
 for(let i=1;i<n;i++)w.panel(u+width*(i/n-.5),cy,d+.052,i===n/2?.086:.057,h,c)
 w.panel(u,cy+.093*h,d+.056,width,.081,c)
 w.box(u,cy-h*.5-.066,d+.036,width+.22,.12,.238,0xeae1c9,0xab9e8e)
 if(rail){
  for(const y of [-.38,-.16])w.panel(u,cy+h*y,d+.166,width+.08,.047,ink)
  for(const s of [-1,1])w.panel(u+s*(width*.5-.048),cy-h*.316,d+.165,.054,h*.389,ink)
 }
}

function courses(w:Wall,n:number,bottom=0,base=true){
 const h=n*F
 w.skin(0,bottom,0,w.width,h-bottom,brick,true,0xe4af81,.12)
 for(let j=2;j<=n;j++){
  w.box(0,j*F-.38,.039,w.width,.212,.136,ochre,0xbc884d)
  w.panel(0,j*F-.49,.046,w.width,.058,0x9c5836)
 }
 if(bottom<F){
  w.box(0,F-.35,.073,w.width,.87,.24,0x56545a,0x37383f)
  w.box(0,F+.092,.086,w.width,.118,.283,0x686463)
  if(base)w.box(0,.164,.067,w.width,.34,.158,0x9c9184)
  for(let u=1.23;u<w.width;u+=1.72)w.panel(u-w.width/2,F-.35,.2,.023,.847,0x383c40)
 }
}
function drain(w:Wall,u:number,h:number){
 w.p.rod(w.at(u,.1,.284),w.at(u,h-.63,.284),.065,steel,7)
 w.box(u,h-.57,.26,.284,.279,.29,steel,0x728488)
 for(let y=1;y<h-.9;y+=F)w.box(u,y,.24,.19,.073,.26,0x768386)
}
function curtain(w:Wall,u:number,low:number,high:number,width:number,depth:number,n:number,rows:number){
 const h=high-low
 w.box(u,(high+low)*.5,depth-.075,width,h,.18,ink)
 for(let j=0;j<rows;j++)for(let i=0;i<n;i++){
  const x=u+width*((i+.5)/n-.5),y=low+h*(j+.5)/rows
  const rw=width/n-.056,rh=h/rows-.064
  const u0=u-width/2,at=(dx:number,dy:number)=>w.at(x+dx*rw,y+dy*rh,depth+.036)
  const uv=(dx:number,dy:number):[number,number]=>[.003+((x-u0+dx*rw)/width)*.244,.005+((y-low+dy*rh)/h)*.49]
  w.art.brush(w.x,w.z,'glass',36).quad(at(-.5,-.5),at(.5,-.5),at(.5,.5),at(-.5,.5),
   (j+i)%4?0xbde3ed:0xcfeeea,[uv(-.5,-.5),uv(.5,-.5),uv(.5,.5),uv(-.5,.5)])
 }
 for(let i=0;i<=n;i++)w.box(u+width*(i/n-.5),(high+low)*.5,depth+.034,.056,h,.088,ink)
}
function jointed(w:Wall,u:number,y:number,d:number,b:number,h:number,t:number,col:number){
 w.box(u,y,d-t/2,b,h,t,col,shade(col,.13))
 const n=Math.ceil(b/1.56),m=Math.ceil(h/1.2),line=shade(col,.29)
 for(let i=1;i<n;i++)w.panel(u+b*(i/n-.5),y,d+.009,.024,h,line)
 for(let j=1;j<m;j++)w.panel(u,y+h*(j/m-.5),d+.01,b,.025,line)
}
// 금속 루버의 명암은 얇은 두 줄로 묶고, 색 기둥은 실제로 창보다 돌출시킨다.
function louvres(w:Wall,u:number,b:number,lo:number,hi:number,d:number){
 w.panel(u,(lo+hi)/2,d,b,hi-lo,0x586471)
 const n=Math.round((hi-lo)/.14)
 for(let i=0;i<n;i++)w.panel(u,lo+(i+.5)*(hi-lo)/n,d+.012,b,.052,0xb2bfbe)
}
function frame(w:Wall,u:number,b:number,first:number,colors:number[],trim:number){
 const lo=first*F-.48,hi=(first+3)*F+.18,h=hi-lo,mid=(hi+lo)/2
 const inner=b-1.68,step=inner/(colors.length+1)
 w.box(u,mid,.12,b-.12,h-.3,.37,0x3e5159)
 for(let j=0;j<3;j++){
  const y=(first+j)*F+1.76
  louvres(w,u,inner,y-2.06,y-.8,.32)
  for(let i=0;i<=colors.length;i++){
   bay(w,u-inner/2+(i+.5)*step,first+j,step-.33,1.51,.34,olive,y)
  }
 }
 louvres(w,u,inner,hi-1.49,hi-.77,.32)
 for(const s of [-1,1]){
  jointed(w,u+s*(b-.839)/2,mid,.934,.84,h,.9,trim)
  jointed(w,u,mid+s*(h-.87)/2,.935,inner,.87,.905,trim)
 }
 colors.forEach((c,i)=>{
  const x=u-inner/2+step*(i+1)
  w.box(x,mid,.608,.693,h-1.72,.652,c,shade(c,.18))
  w.panel(x-.31,mid,.94,.061,h-1.74,sun(c,.33))
 })
}

function northFace(w:Wall){
 courses(w,5)
 const at=(x:number)=>x-w.width/2+1.781
 curtain(w,at(.6),.29,5*F-.19,4.69,.274,5,14)
 for(let j=0;j<5;j++){
  for(let i=0;i<3;i++)bay(w,at(5.34+i*4.64),j,i===0?2.81:3.49,1.83,.077,j?olive:red)
  if(j<2)for(let i=0;i<5;i++)bay(w,at(19.02+4.34*i),j,3.33,1.82,.078,j?olive:red)
 }
 for(const x of [3.17,38.48])w.box(at(x),1.47,.099,.388,3.02,.207,coal)
 for(const x of [16.53,38.02])drain(w,at(x),5*F)
 frame(w,at(27.85),21.49,2,fins,ivory)
 // 계단실 앞의 경사로와 두 줄 난간. 기존 화단 안쪽에 맞춘다.
 const ramp=(x:number,y:number,d:number)=>w.at(at(x),y+.09+.081*(4.68-x),d+.97)
 for(const d of [.35,1.07]){
  w.p.beam(ramp(-1.44,-.25,d),ramp(4.68,-.25,d),.105,.55,0xb7b3a6)
  for(let i=0;i<=16;i++){
   const x=-1.44+i*.3825
   w.p.beam(ramp(x,.02,d),ramp(x,.89,d),.038,.038,steel)
  }
  w.p.beam(ramp(-1.44,.9,d),ramp(4.68,.9,d),.062,.065,steel)
 }
 w.art.walk.solid.segment(w.xy(at(-1.44),1.68),w.xy(at(4.68),1.68),.41)
 w.p.quad(ramp(-1.44,0,.36),ramp(-1.44,0,1.07),ramp(4.68,0,1.07),ramp(4.68,0,.36),0xcac7be)
}
function cornerBox(w:Wall,u:number,b:number,glassAt:number,small:number[]){
 const bottom=F*2-.26,top=F*4+.045
 jointed(w,u,(top+bottom)/2,.93,b,top-bottom,1.02,0xd4d1c8)
 for(const x of small)for(let j=2;j<=3;j++)bay(w,x,j,1.56,1.46,.968,0x565e61)
 const width=b>10?5.16:3.92
 w.box(glassAt,(top+bottom)/2,1.026,width+.62,top-bottom-.82,.317,red,0x9b3731)
 curtain(w,glassAt,bottom+.72,top-.72,width,1.198,4,4)
}
function southFace(w:Wall){
 courses(w,4)
 const at=(x:number)=>x-w.width/2+51.612
 for(let j=0;j<4;j++){
  for(let i=0;i<11;i++){
   const x=-49.28+4.33*i
   if((j>=1&&i<3)||(j>=2&&i>=8)||(!j&&i===7))continue
   bay(w,at(x),j,3.22)
  }
 }
 for(let i=0;i<=11;i++)if(i%3===0||i===11)w.box(at(-51.35+i*4.31),1.5,.108,.56,3.03,.251,coal)
 // 남서쪽 1층은 창 밑만 벽돌을 남기고 기둥 사이의 상인방도 짙은 화강석이다.
 for(let i=0;i<3;i++){
  const u=at(-49.28+4.33*i)
  w.box(u,2.876,.079,4.33,.215,.174,coal)
  w.box(u+1.91,1.46,.08,.526,2.93,.186,coal)
 }
 const door=at(-18.96)
 curtain(w,door,.296,2.974,2.82,.211,4,2)
 for(let i=0;i<3;i++)w.box(door,.056+i*.104,.63-i*.149,3.42-i*.16,.123,1.38-i*.298,0xc3bbae)
 for(const x of [-37.68,-25.56,-4.03])drain(w,at(x),4*F)
 frame(w,at(-44.02),13.87,1,[fins[0],fins[2],fins[1]],teal)
 cornerBox(w,w.width/2-6.67,14.87,w.width/2-3.29,[at(-14.84)])
}
function column(p:Paint,x:number,z:number,h:number){
 p.post(x,z,0,h,.321,0xd2ccc1,12,.309)
 p.post(x,z,.009,.149,.392,0x93918c,12,.354)
 for(const y of [.16,1.22,2.28,h-.15])p.post(x,z,y,.031,.328,0x959893,12)
}
function mainEntrance(a:TownArt,door:Wall,west:Feature){
 const {width,depth}=schoolPassage(west)
 curtain(door,0,.327,2.53,10.34,.197,10,2)
 // 두 짝 출입문, 손잡이와 실내등이 비치는 고창. 절단 높이 아래에 문틀 전체가 남는다.
 for(const s of [-1,1]){
  const u=s*.618
  door.box(u,1.358,.292,1.229,2.082,.109,ink)
  door.glass(u,1.35,.362,1.094,1.893,2,0xffd396)
  door.panel(u,1.199,.378,1.102,.105,0xb9ddce)
  door.panel(u,.453,.382,1.104,.124,steel)
  for(const y of [1.02,1.694])door.box(s*.157,y,.427,.062,.073,.139,ink)
  door.box(s*.157,1.357,.512,.061,.765,.062,0xffe3a0)
  for(let i=0;i<3;i++){
   const x=s*(1.88+i*1.292)
   door.panel(x,2.232,.257,1.141,.239,0xffdf93)
   door.panel(x,2.27,.261,.815,.054,0xfff6d3)
  }
  a.sun?.lamp(...door.xy(s*1.53,.55),2.29)
 }
 door.box(0,2.451,.371,2.89,.197,.526,ink)
 door.box(0,2.423,.642,2.692,.092,.033,0xffdc7a)
 for(let i=0;i<3;i++){
  const front=depth-i*.427
  door.box(0,.061+i*.118,front/2,width-i*.16,.12,front,0xc9c4b7,0x817e78)
  door.box(0,.105+i*.118,front,width-i*.16,.042,.058,0xeee7d9)
  const length=i===2?front:.419
  for(let j=-5;j<=5;j++)door.p.floor(...door.at(j*.963,.126+i*.118,front-length/2),.017,length,0x938d84,door.yaw)
 }
 door.mat(0,3.292,3.76,1.76,0x9e4a33,.015)
 door.mat(0,3.292,3.55,1.58,0x35434b,.024)
}
function passage(a:TownArt,wall:Front,west:Feature){
 const [nw,ne]=west.xy
 const door=wall(nw,ne),p=door.p,h=F-.792
 const {room:[end,lip],ceiling,columns}=schoolPassage(west)
 p.poly(ceiling,h,0xbabdb6)
 p.poly(ceiling,h+.068,0x767c79)
 for(let j=0;j<13;j++)p.floor(-8.65,h-.006,-5.91+j*1.27,12.4,.027,0x797e7a,-.0366)
 for(let j=0;j<10;j++)p.floor(-14.19+1.29*j,h-.009,1.82,.028,15.87,0x797e7a,-.0366)
 for(const x of [-11,-6,-2.8])for(const z of [-3.58,1.5,6.39])p.disk(x,h-.019,z,.158,.158,0xffefbf,10)
 for(const [x,z] of columns){
  // 기둥은 제각기 가림을 검사한다. 바로 뒤에 선 학생만 보이도록 받침 높이까지 내린다.
  a.footprint({...west,xy:[[x-.32,z-.32],[x+.32,z-.32],[x+.32,z+.32],[x-.32,z+.32]],
   bounds:[x-.33,z-.33,x+.33,z+.33],height:2.57,levels:1,piloti:false,column:true} as Feature)
  const post=a.brush(x,z)
  column(post,x,z,2.57)
  post.disk(x,.265,z,.317,.317,0xc4bdb1,12)
  a.footprint(west)
  a.brush(x,z).post(x,z,2.57,h-2.57,.309,0xd2ccc1,12)
 }
 const rear=wall(lip,end)
 rear.skin(0,0,0,rear.width,h,brick,true)
 // 바깥쪽 처마는 천장과 함께 걷힌다. 동쪽 입구는 턱이 없는 보행로다.
 const lipWall=wall(lip,ne),u=lipWall.width/2-8.32
 lipWall.box(u,h+.076,.422,5.39,.224,1.36,0x464952)
 lipWall.box(u,h+.182,.422,5.46,.075,1.42,steel)
 lipWall.box(u,h-.01,1.123,5.21,.075,.052,0xffda74)
 for(const v of [-1,1])lipWall.box(u+v*2.56,h-.047,.496,.074,.058,1.24,0xffda74)
 lipWall.box(u,h+.231,.994,5.41,.059,.239,0xffd06b)
 for(const s of [-1,1])lipWall.box(u+s*2.615,h+.225,.368,.12,.063,1.099,0xffcf68)
 a.sun?.awning(-8.69,2,13.1,16.4,-.0366)
}
function eastSide(w:Wall,north:boolean){
 // 동쪽 면의 로컬 +u는 북쪽. 북단 1층은 필로티로 비워 둔다.
 const n=north?7:4,b=w.width,step=b/n
 courses(w,4,north?F-.79:0,!north)
 const open=north?16.72:0
 if(north){
  const len=b-open
  w.skin(-open/2,0,0,len,F-.79,brick,true)
  w.box(-open/2,.16,.064,len,.32,.17,0x99958b)
 }
 for(let i=0;i<n;i++){
  const u=b/2-(i+.5)*step
  for(let j=0;j<4;j++){
   if(!j&&b/2-u<open||north&&j>=2&&i<2)continue
   if(!north&&i>=2&&j>=2)continue
   bay(w,u,j,step-.89)
  }
  if(b/2-u>open)w.box(u-step/2+.105,1.48,.105,.426,3.01,.244,coal)
 }
 if(north){
  const x=b/2-4.46
  jointed(w,x,3.04*F,.643,8.95,6.72,.695,0x3c5972)
  for(let i=-1;i<=1;i++)for(let j=2;j<4;j++)bay(w,x+i*2.82,j,2.29,1.54,.682)
  drain(w,b/2-17.24,4*F)
 }else cornerBox(w,-b/2+4.011,9.84,-b/2+2.69,[-b/2+6.56])
}
function gymFace(w:Wall,front:boolean){
 const b=w.width,top=3.5*F,h=top-F+.45,y=top-h/2,p=w.p
 if(front){
  // 급식실 창은 기둥보다 안쪽에 물리고 양끝은 측벽으로 닫는다.
  const recess=-1.95
  w.skin(0,0,recess,b,F,brick,true)
  for(let i=0;i<8;i++){
   const u=(i-3.5)*(b-1.22)/8
   bay(w,u,0,(b-1.22)/8-.118,2.52,recess+.07,0x902e29,1.68)
   if(i%2===0||i===7)column(p,...w.xy(i===7?b/2-.57:u-1.06,-.32),F-.41)
  }
  p.floor(...w.at(0,F-.45,-.926),b,2.12,0xb9bbb4,w.yaw)
  for(const s of [-1,1])w.box(s*(b/2-.18),1.64,-.94,.362,3.32,2.04,0xaaa9a2)
  for(let i=0;i<3;i++)w.box(-.64,.053+.099*i,-1.08-.106*i,5.14,.106,1.64-.212*i,0xbab9af)
 }else{
  w.skin(0,0,0,b,F,brick,true)
  for(let i=-3;i<=3;i++)bay(w,i*3.71,0,2.36,1.59)
 }
 w.box(0,y,.01,b,h,.25,0x68717a)
 louvres(w,0,b-1.36,F-.43,top,.154)
 for(let j=0;j<2;j++)for(let i=0;i<8;i++){
  const x=(i-3.5)*(b-3.06)/8
  bay(w,x,j,(b-3.06)/8-(i===3||i===4?.351:.18),1.04,.202,olive,F+2.43+3.42*j,false)
 }
 for(const s of [-1,1]){
  jointed(w,s*(b-.89)*.5,y,.48,.89,h,.693,steel)
  jointed(w,0,y+s*(h-.89)*.5,.481,b-1.78,.89,.69,steel)
 }
}
function annex(w:Wall){
 const b=w.width
 w.skin(0,0,0,b,F,brick,true)
 w.box(0,F-.932,.026,b,.14,.127,ochre)
 for(const s of [-1,1]){
  const u=s*(b/2-2.38)
  bay(w,u,0,3.27,1.61,.095,olive,1.58)
  w.box(u,2.56,.298,3.78,.157,.732,0x235546)
  w.box(u,2.47,.639,3.81,.139,.09,0x356d51)
 }
 w.text('슬기누리마당',0,2.14,.101,5.21,.718,0x22396d)
 w.box(0,2.67,.236,5.41,.097,.581,0x2f5945)
}
function simple(w:Wall,n:number,windows:boolean,base=0){
 w.skin(0,base,0,w.width,n*F-base,brick,true,0xe0af89,.11)
 if(!windows)return
 const count=Math.floor(w.width/4.49)
 for(let j=0;j<n;j++){
  if(j*F+.58<base)continue
  w.box(0,(j+1)*F-.46,.059,w.width,.145,.153,ochre)
  for(let i=0;i<count;i++){
   const u=((i+.5)/count-.5)*w.width
   if(i%5===2&&j===0)continue
   if(n===5&&!j&&Math.abs(u-(w.width/2-5.56))<3.56)continue
   // 북·서면은 실루엣을 유지한 평면 창틀로 묶는다.
   const b=i%4===2?1.316:2.97,h=i%4===1?1.13:1.56,y=j*F+1.86,c=!j&&n===5?red:olive
   w.panel(u,y,.054,b+.14,h+.14,c)
   w.glass(u,y,.074,b,h,i+2*j,0xc5dfd4)
   w.panel(u,y,.09,.083,h,c)
   w.panel(u,y+.108,.091,b,.07,c)
   if(j)w.panel(u,y-h*.292,.119,b,.055,ink)
  }
 }
}
function cap(art:TownArt,b:Feature,color:number,skip:number[]=[],terrace=false){
 const h=b.height,r=b.xy
 const p=art.brush(...r[0],'building',48)
 art.brush(...r[0],'roof',48).poly(r,h-.083,color)
 for(let i=0;i<r.length;i++){
  if(skip.includes(i))continue
  const a=r[i],d=r[(i+1)%r.length]
  const beam=(y:number,width:number,height:number,c:number)=>p.beam(point(a,h+y),point(d,h+y),width,height,c)
  beam(-.059,.27,.378,terrace?brick:0xc6bea6)
  beam(.151,.325,.083,terrace?ochre:ivory)
  if(terrace){
   beam(1.08,.061,.069,steel);beam(.33,.048,.044,ink)
   const n=Math.ceil(Math.hypot(d[0]-a[0],d[1]-a[1])/.335)
   const yaw=Math.atan2(a[1]-d[1],d[0]-a[0])
   for(let k=0;k<=n;k++)p.panel(a[0]+k*(d[0]-a[0])/n,h+.635,a[1]+k*(d[1]-a[1])/n,.057,.89,yaw,0xaab8b7)
  }
 }
}
function solar(p:Paint,x:number,z:number,h:number,n:number){
 for(let row=-1;row<=1;row++)for(let i=0;i<n;i++){
  const at=(u:number,v:number,rise=0)=>point(offset(x,z,(i-(n-1)/2)*2.058+u,row*2.15+v,-.0366),h+.258-.198*v+rise)
  const c=i%3?0x416989:0x375975
  p.quad(at(-1,-1),at(1,-1),at(1,1),at(-1,1),c,undefined,[sun(c,.19),c,shade(c,.25),c])
  for(let j=-2;j<=2;j++)p.quad(at(-1,j*.49,.009),at(1,j*.49,.009),at(1,j*.49+.021,.009),at(-1,j*.49+.021,.009),0x98b3c2)
  for(const s of [-1,1]){
   p.quad(at(s,-1,.015),at(s,1,.015),at(s*.955,1,.015),at(s*.955,-1,.015),0xc4d1d5)
   if(!i||i===n-1||i%3===1)p.quad(at(s*.8,-.88),at(s*.86,-.88),at(s*.86,-.88,-.523),at(s*.8,-.88,-.523),ink)
  }
 }
}
function gymRoof(p:Paint,h:number){
 const pt=(u:number,v:number,dy=0)=>point(offset(-34.47,-16.29,u,v,-.0366),h-.041+1.296*(1-Math.abs(u)/13.22)+dy)
 for(const d of [-1,1]){
  p.quad(pt(0,-13.68),pt(d*13.22,-13.68),pt(d*13.22,13.68),pt(0,13.68),0xe0e8df)
  for(let i=-13;i<=13;i++)p.beam(pt(0,i,.013),pt(d*13.22,i,.013),.056,.05,0xb2c2bf)
  for(const v of [-13.68,13.68]){
   p.tri(pt(0,v),pt(d*13.22,v),pt(0,v,-1.296),0xabbdbc)
   p.beam(pt(0,v),pt(d*13.22,v),.18,.16,ivory)
  }
 }
 p.beam(pt(0,-13.68,.02),pt(0,13.68,.02),.51,.18,0x9fb6b9)
}

export function* schoolFacade(art:TownArt,b:Feature,WallClass:typeof Wall){
 const {north,west,south,terrace,gym}=schoolWings(b)
 const batches=new Set<Paint>()
 const wall:Front=(a,d)=>{
  const face=new WallClass(art,a,d,1.19)
  batches.add(face.p)
  return face
 }
 const edge=(part:Feature,i:number)=>wall(part.xy[(i+1)%part.xy.length],part.xy[i])
 const roof=0x90a9a0
 const start=(part:Feature)=>{
  art.footprint(part)
  return art.brush(...part.xy[0],'building',48)
 }
 const pn=start(north)
 northFace(edge(north,5))
 for(let i=1;i<=3;i++)easternWing(edge(north,i),i+8,north.height,5)
 simple(edge(north,4),5,false)
 const back=edge(north,0)
 simple(back,5,true)
 // 뒤편 주차장에서 체육관 연결부까지 완만하게 올라가는 난간.
 const rear=back.width/2-5.56
 curtain(back,rear,.05,3.08,3.91,.225,5,2)
 back.box(rear,3.17,.976,4.81,.275,2.18,ochre,0x876741)
 for(const d of [-1,1]){
  const x=rear+1.553*d
  const pt=(v:number,y:number)=>back.at(x,y+.506-.103*v,v)
  back.p.beam(pt(.32,-.273),pt(4.84,-.273),.155,.687,0xaca797)
  back.p.beam(pt(.32,.898),pt(4.84,.898),.065,.067,steel)
  for(let j=0;j<=12;j++)back.p.beam(pt(.34+j*.37,0),pt(.34+j*.37,.895),.043,.041,steel)
 }
 back.p.quad(back.at(rear-1.54,.475,.32),back.at(rear+1.54,.475,.32),back.at(rear+1.54,.009,4.84),back.at(rear-1.54,.009,4.84),0xc7c3b6)
 for(const x of [rear-5.92,rear-26.91,rear-49.18])drain(back,x,5*F)

 simple(edge(north,6),5,false)
 mainEntrance(art,edge(north,6),west)
 simple(edge(north,7),5,false)
 simple(edge(north,8),5,true)
 simple(edge(north,9),5,false)
 cap(art,north,roof)
 solar(pn,26,-13.62,north.height,10)
 roofDetails(art,{...north,xy:[[-14,-22],[13,-21],[13,-15],[-14,-16]],bounds:[-14,-22,13,-15]},north.height-.083,roof,false)
 yield
 // 계단탑은 본관보다 한 층 더 높아 따로 가림을 계산한다.
 const sw=north.xy[6],step=(u:number,v:number)=>offset(...sw,u,v,-.0366)
 const tower:Feature={...north,xy:[step(.04,-6.52),step(5.01,-6.52),step(5.01,-.03),step(.04,-.03)],height:6*F,levels:6,base:5,bounds:[-2,-13,4,-6]}
 start(tower)
 for(let i=0;i<4;i++)simple(edge(tower,i),6,false,north.height-.11)
 cap(art,tower,roof)
 yield
 start(west)
 eastSide(edge(west,1),true)
 const inner=edge(west,3)
 simple(inner,4,true,F-.79)
 const sealed=wall(schoolPassage(west).room[0],west.xy[3])
 simple(sealed,1,true)
 passage(art,wall,west)
 cap(art,west,roof,[0,2])
 yield
 const ps=start(south)
 southFace(edge(south,4))
 eastSide(edge(south,3),false)
 simple(edge(south,0),4,true)
 simple(edge(south,1),4,true)
 simple(edge(south,5),4,true)
 // 이웃 동이 가려져도 안쪽 단면이 뚫려 보이지 않는다.
 const seam=edge(south,2)
 seam.skin(0,0,-.021,seam.width,4*F,brick,true)
 // 청록색 테두리가 서쪽 모서리까지 돌아가는 짧은 면.
 const flank=edge(south,5)
 flank.box(flank.width/2-2.18,1.473,.105,4.36,2.973,.236,coal)
 flank.box(flank.width/2-1.94,.532,.244,3.17,.931,.081,brick)
 bay(flank,flank.width/2-1.94,0,3.17,1.53,.25)
 jointed(flank,flank.width/2-1.11,2.5*F-.15,.477,2.41,3*F+.645,.581,teal)
 cap(art,south,roof,[2])
 solar(ps,-27.97,32.42,south.height,12)
 yield
 start(terrace)
 annex(edge(terrace,0))
 for(const i of [1,3])simple(edge(terrace,i),1,true)
 cap(art,terrace,0xb4b7ab,[2],true)
 yield
 const pg=start(gym)
 gymFace(edge(gym,4),true)
 gymFace(edge(gym,1),false)
 simple(edge(gym,0),3.5,false)
 simple(edge(gym,2),3.5,false)
 cap(art,gym,0xb2c0bb,[3])
 gymRoof(pg,gym.height)
 // 이 타일에 나중에 합쳐지는 주차장과 옥외 시설에는 건물의 가림 번호를 넘기지 않는다.
 for(const p of batches)p.lot(0)
 art.footprint()
}
