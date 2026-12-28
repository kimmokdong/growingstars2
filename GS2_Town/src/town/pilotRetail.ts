import type {Wall} from './buildings'
import type {TownArt} from './art'
import {type V,shade,sun} from './paint'

const ink=0x273844,rubber=0x232c33,milk=0xfff2d4,mint=0x39a694,red=0xce4831
const chrome=0xb6ced1,brass=0xf1b452,green=0x246663

/** 동측 점포의 기존 진열 위치를 사용한다. 가격과 실제 거래 품목은 표기하지 않는다. */
export function counter(w:Wall,u:number,market:boolean,left:boolean){
 const p=w.p
 const color=market?green:0xa95130,trim=market?0x66c5bb:0xef9d49
 w.box(u,.096,.329,1.58,.17,.373,ink)
 w.box(u,.465,.328,1.69,.62,.4,color,shade(color,.2))
 w.box(u,.812,.324,1.79,.088,.462,brass)
 for(const s of [-1,1])w.box(u+.795*s,.484,.532,.046,.626,.054,trim)
 w.panel(u,.507,.532,1.366,.376,milk)
 w.text(market?(left?'시원한 음료':'오늘의 간식'):(left?'따끈한 어묵':'쌀떡볶이'),u,.517,.542,1.144,.245,color)
 if(market){
   if(left){
     for(const j of [0,1]){
       const y=.864+j*.395
       w.box(u,y,.334,1.712,.043,.404,milk)
       w.box(u,y,.542,1.726,.066,.031,mint)
       for(let i=-3;i<=3;i++){
         const a=u+.222*i,c=[0xfca442,0x7bbc63,0x4792d4,0xdd5f5a][Math.floor((i+3)/2+j)%4]
         const [x,z]=w.xy(a,.33)
         p.post(x,z,y+.025,.228,.078,c,7)
         p.post(x,z,y+.073,.108,.082,sun(c,.52),7)
         p.post(x,z,y+.253,.062,.078,c,7,.039)
         p.post(x,z,y+.314,.04,.044,milk,6)
       }
     }
     for(const i of [-1,1])w.box(u+.826*i,1.228,.194,.034,.807,.043,chrome)
   }else{
     for(let j=-1;j<=1;j++){
       const a=u+j*.542
       w.box(a,.925,.32,.482,.139,.37,trim)
       for(let k=-1;k<=1;k++){
         const b=a+.144*k,c=[0xef8554,0xedb648,0x689d78][j+1]
         w.box(b,1.12+.038*(k&1),.341,.128,.303,.187,c,shade(c,.15))
         w.panel(b,1.14,.439,.111,.137,milk)
         w.panel(b,1.14,.441,.087,.033,c)
       }
       w.panel(a,1.004,.532,.476,.077,green)
     }
   }
 }else{
   for(const s of [-1,1]){
     const b=u+.408*s
     w.box(b,.945,.318,.748,.154,.358,chrome,0x6f7c7f)
     w.box(b,1.025,.318,.679,.018,.29,left?0xb87637:0xc63e24)
     for(let j=-2;j<=2;j++){
       const v=b+j*.117
       if(left){
         const tip=w.at(v+.023*j,1.475,.31)
         p.rod(w.at(v,1.008,.31),tip,.012,0xecc477,5)
         for(let i=0;i<4;i++)w.box(v+.011*i*j,1.061+i*.054,.309,.089,.042,.107+.028*(i%2),i%2?0xe9ae57:0xfee3a6)
       }else{
         for(const q of [-1,1])p.rod(w.at(v-.048,1.071,.313+q*.071),w.at(v+.059,1.07,.335+q*.071),.035,j%2?0xffac54:0xe97d35,6)
       }
     }
   }
   for(const i of [-1,1]){
     w.box(u+.846*i,1.194,.49,.038,.705,.038,ink)
     w.box(u+.846*i,1.484,.305,.048,.062,.417,chrome)
   }
   w.box(u,1.537,.305,1.765,.054,.432,trim)
   for(let i=-4;i<=4;i++)w.box(u+i*.191,1.519,.537,.185,.101,.05,i%2?red:milk)
 }
}

// 도로에 진입하지 않는 정차형 소품. 접지 위치를 기준으로 앞바퀴와 후륜을 구분한다.
export function delivery(a:TownArt,x:number,z:number){
 const p=a.brush(x,z,'building')
 const at=(u:number,y:number,v:number):V=>[x+u,y,z+v]
 const bar=(u:number,y:number,v:number,w:number,h:number,d:number,c:number)=>p.box(...at(u,y,v),w,h,d,c,0,shade(c,.18))
 const ball=(u:number,y:number,v:number,w:number,h:number,d:number,c:number)=>p.ellipsoid(...at(u,y,v),w,h,d,c,10,5)
 const ax=(v:number,r:number,w:number,c:number)=>p.rod(at(-w,.233,v),at(w,.233,v),r,c,14)
 for(const v of [-.571,.587]){
   ax(v,.235,.074,rubber)
   ax(v,.172,.078,0xb9bfc1)
   ax(v,.149,.08,ink)
   ax(v,.049,.105,chrome)
   for(const s of [-1,1]){
     for(let i=0;i<5;i++){
       const t=i*Math.PI*.4
       p.beam(at(s*.081,.233,v),at(s*.081,.233+Math.sin(t)*.149,v+.149*Math.cos(t)),.021,.023,chrome)
     }
     if(v>0)p.rod(at(s*.103,.238,v),at(s*.116,.721,.422),.031,ink,7)
   }
   ball(0,.461,v,.131,.075,.238,mint)
   a.shadow(x,z+v,.167,.237)
 }
 bar(0,.31,-.062,.399,.143,.79,green)
 bar(0,.389,-.016,.359,.028,.587,ink)
 for(const s of [-1,1]){
   p.beam(at(s*.129,.345,-.59),at(s*.129,.432,-.17),.081,.088,chrome)
   p.rod(at(s*.185,.287,-.736),at(s*.185,.305,-.387),.064,ink,7)
   p.beam(at(s*.123,.317,-.13),at(s*.21,.007,-.21),.033,.035,ink)
 }
 ball(0,.529,-.412,.269,.21,.414,mint)
 bar(0,.641,-.387,.463,.127,.47,milk)
 ball(0,.76,-.328,.239,.085,.313,rubber)
 bar(0,.665,-.826,.242,.081,.065,red)
 // 발판 덮개, 바람막이와 헤드램프
 p.beam(at(0,.34,.232),at(0,.92,.437),.391,.175,mint)
 ball(0,.707,.418,.238,.296,.149,mint)
 ball(0,.738,.551,.188,.191,.029,milk)
 bar(0,.867,.496,.446,.068,.042,green)
 p.rod(at(-.386,.985,.396),at(.386,.985,.396),.033,ink,8)
 for(const s of [-1,1]){
   p.rod(at(.165*s,.995,.387),at(.296*s,1.207,.441),.014,chrome,5)
   ball(.304*s,1.226,.438,.076,.051,.029,green)
   ball(.304*s,1.229,.412,.059,.041,.012,chrome)
   ball(.197*s,.941,.485,.052,.041,.043,brass)
 }
 ball(0,1.007,.424,.194,.124,.127,mint)
 ball(0,1.017,.529,.105,.086,.041,ink)
 ball(0,1.017,.549,.091,.069,.039,0xffe7a8)
 bar(0,.828,-.709,.575,.041,.505,ink)
 bar(0,1.038,-.712,.591,.404,.497,0xe58045)
 bar(0,1.236,-.712,.617,.074,.53,0xf89f4d)
 for(const s of [-1,1]){
   bar(s*.205,1.038,-.711,.035,.427,.515,ink)
   bar(s*.205,1.284,-.712,.035,.018,.524,ink)
   bar(s*.299,1.051,-.712,.015,.213,.361,milk)
   a.sign('배달',x+s*.325,1.053,z-.712,.282,.139,s*Math.PI/2,red)
 }
 bar(0,1.047,-.967,.349,.187,.026,milk)
 bar(0,1.056,-.46,.405,.192,.028,green)
 a.sign('배달',x,1.061,z-.433,.302,.143,0,milk)
 a.shadow(x,z-.086,.558,1.071)
 a.walk.solid.box(x,z-.07,.691,1.78)
 a.shelters.push({x,z,rx:.342,rz:.922,top:1.31})
}
