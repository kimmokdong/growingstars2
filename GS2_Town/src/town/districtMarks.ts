import {InstancedMesh,Mesh} from 'three'
import {riseAt} from './terrain'
import type {TownArt} from './art'
import {at,inside,lakeStops,lakeWalks,landmarks,TAU,type MapData,type Pair,type Point} from './map'
import {mix,offset,point,shade,sun,Paint,type V} from './paint'
import {frame} from './scenery'

const cream=0xfff4d6,teal=0x1e615c,gold=0xfac153,ink=0x244452
type Mark={id:string;main:number;accent:number;badge:Pair;hero:Pair;flags:Pair[]}
// 정류장 기준으로 보도 밖의 잔디 가장자리를 먼저 살핀다.
export const marks:Mark[]=[
 {id:'bus0',main:gold,accent:teal,badge:[-3.01,-4.25],hero:[-4.73,3.7],flags:[[-5.88,1.6],[-1.71,-4.11]]},
 {id:'bus1',main:0x57c8ec,accent:teal,badge:[3.18,-1.58],hero:[4.75,-2.99],flags:[[2.41,-2.86],[4.12,1.21]]},
 {id:'bus2',main:0xef8b37,accent:cream,badge:[.85,3.09],hero:[-4.83,1.44],flags:[[-6.14,2.6],[4.46,1.42]]},
 {id:'bus3',main:0x98ca51,accent:0xef6041,badge:[1.14,3.91],hero:[3.66,4.08],flags:[[3.2,-2.62],[5.49,3.45]]},
 {id:'bus4',main:0x3987c3,accent:0xd3e5e8,badge:[3.41,-.82],hero:[5.05,-2.67],flags:[[1.96,2.28],[5.64,.71]]},
 {id:'bus5',main:0x304874,accent:0xf69836,badge:[1.94,2.14],hero:[4.37,1.16],flags:[[4.78,3.31],[5.89,-2.49]]},
 {id:'bus7',main:0xf290b2,accent:0x54a268,badge:[2.84,2.38],hero:[-2.59,-2.55],flags:[[3.68,-2.4],[4.87,1.49]]},
 {id:'bus8',main:gold,accent:0x244973,badge:[5.21,-1.86],hero:[3.24,-3.41],flags:[[6.66,.41],[-4.75,-2.43]]}
]

function hiddenPine(art:TownArt,x:number,z:number){
 return (Math.hypot(x-387.35,z+1110.77)<.25||Math.hypot(x-805.39,z+1301.26)<.25)&&art.walk.walkable(x,z,.1)
}

// 길과 시설은 읽기만 하고 새 장식 사이의 여유 폭은 이 목록에 기록한다.
function spaces(art:TownArt,data:MapData,stop:Point){
 const used:{x:number;z:number;r:number}[]=[]
 const {walk}=art
 const free=(x:number,z:number,r:number)=>{
   if(!walk.walkable(x,z,r)||walk.preferred.contains(x,z,r)||art.shopPaving.contains(x,z,r))return false
   if(art.shelters.some(s=>!hiddenPine(art,s.x,s.z)&&Math.hypot(Math.max(0,Math.abs(x-s.x)-s.rx),Math.max(0,Math.abs(z-s.z)-s.rz))<r))return false
   if(walk.solid.crossing.contains(x,z,r)||walk.solid.road.contains(x,z,r+.45))return false
   if(used.some(q=>Math.hypot(q.x-x,q.z-z)<q.r+r))return false
   if(data.pads.some(p=>x>p.bounds[0]-r&&x<p.bounds[2]+r&&z>p.bounds[1]-r&&z<p.bounds[3]+r))return false
   if([...landmarks,...lakeWalks].some(q=>!q.id.startsWith('bus')&&Math.hypot(q.x-x,q.z-z)<q.radius+r))return false
   return !data.features.some(f=>(f.layer==='playground'||f.layer==='pitch')&&
     x>f.bounds[0]-r&&x<f.bounds[2]+r&&z>f.bounds[1]-r&&z<f.bounds[3]+r&&inside(f.xy,x,z))
 }
 const place=(target:Pair,r:number)=>{
   for(let n=0;n<=8;n++){
     for(let i=0;i<(n?16:1);i++){
       const a=i*TAU/16,x=stop.x+target[0]+n*.5*Math.cos(a),z=stop.z+target[1]+n*.5*Math.sin(a)
       if(Math.hypot(x-stop.x,z-stop.z)<1.67+r||!free(x,z,r))continue
       used.push({x,z,r})
       return [x,z] as Pair
     }
   }
 }
 return {place,free,used}
}

type Area=ReturnType<typeof spaces>
// 지면 높이는 구역 메시를 합칠 때 한 번만 반영한다.
function lakeBay(art:TownArt,stop:Point,east:boolean,area:Area){
 const yaw=east?.61:0
 const [x,z]=offset(stop.x,stop.z,east?-3.58:.74,east?-1.22:-2.64,0)
 const w=frame(art,x,z,yaw,2.75),p=w.p
 const tone=east?0x285979:teal
 const y=0
 const posts=[-1.24,1.24]
 if(!posts.every(u=>area.free(...w.xy(u,0),.26)))return
 for(const u of posts){
   const [a,b]=w.xy(u,0),ground=0
   area.used.push({x:a,z:b,r:.32})
   p.post(a,b,ground-.02,2.26,.064,teal,8)
   p.post(a,b,ground-.01,.21,.127,ink,8,.09)
   p.post(a,b,ground+2.21,.085,.095,gold,8,.065)
   art.shadow(a,b,.29,.23)
 }
 w.box(0,y+1.91,0,2.81,.6,.16,tone,ink)
 w.box(0,y+2.23,0,2.87,.074,.19,gold)
 w.text(east?'호수 동쪽 셔틀':'호수공원 셔틀',0,y+1.91,.095,2.53,.466,cream)
 const u=-1.24
 p.rod(w.at(u,y+2.48,-.06),w.at(u,y+2.48,.085),.339,cream,16)
 p.rod(w.at(u,y+2.48,.085),w.at(u,y+2.48,.1),.29,tone,16)
 w.text('B',u,y+2.49,.115,.36,.47,cream)
 w.box(-u,y+1.03,0,.77,1.01,.12,cream)
 w.box(-u,y+1.41,.077,.76,.24,.05,tone)
 w.text('셔틀',-u,y+1.41,.115,.51,.204,cream)
 w.panel(-u-.21,y+.94,.072,.033,.6,teal)
 for(let j=0;j<5;j++){
   const h=y+.68+j*.13
   w.panel(-u-.21,h,.082,.094,.074,j===2?gold:teal)
   w.panel(-u+.067,h,.079,.303,.035,0x67827f)
 }
 const seat=area.place(east?[-3.32,1.63]:[3.39,-.08],1.13)
 if(seat){
   const b=frame(art,...seat,east?1.28:-.5,1.98),h=0
   for(const d of [-.72,.72])b.box(d,h+.24,0,.13,.48,.51,teal)
   for(let j=0;j<3;j++)b.box(0,h+.48,(j-1)*.19,1.95,.1,.176,j%2?0xb57442:0xd59958)
   for(const d of [-.79,.79])b.box(d,h+.72,-.27,.095,.64,.1,teal)
   b.box(0,h+.89,-.27,1.99,.231,.09,0xe6ad6c)
   art.shadow(...seat,1.17,.56,b.yaw)
 }
 const pot=area.place(east?[-2.86,.08]:[2.68,-1.64],.5)
 if(pot){
   const [a,b]=pot,h=0
   p.post(a,b,h-.02,.48,.31,0xc5784a,10,.42)
   p.post(a,b,h+.42,.079,.445,cream,10,.46)
   for(let j=0;j<5;j++){
     const t=j*TAU/5,px=a+.21*Math.sin(t),pz=b+.21*Math.cos(t)
     p.post(px,pz,h+.5,.29,.19,0x5d9a58,6,.1)
     p.disk(px,h+.8,pz,.108,.115,j%2?0xffc16c:0xffe5dd,6)
   }
   art.shadow(a,b,.56,.53)
 }
}

function flag(p:Paint,x:number,z:number,mark:Mark,side:number){
 const h=0
 p.post(x,z,h-.03,.28,.14,ink,7,.11)
 p.post(x,z,h+.22,2.21,.052,teal,7)
 p.post(x,z,h+2.4,.13,.091,gold,8,.054)
 const v=(u:number,y:number,d=0):V=>[x+side*u,h+y,z+d]
 p.beam(v(0,2.26),v(.71,2.26),.07,.067,gold)
 p.quad(v(.04,2.22),v(.68,2.22),v(.68,1.46,.12),v(.04,1.46,.12),mark.main)
 const badge=mark.id==='bus2'?teal:cream
 p.tri(v(.04,1.46,.12),v(.68,1.46,.12),v(.36,1.21,.18),mark.accent)
 p.quad(v(.04,1.59,.107),v(.68,1.59,.107),v(.68,1.51,.12),v(.04,1.51,.12),cream)
 // 양쪽 천 위에 같은 문양을 올린다.
 for(const s of [-1,1]){
   const surface=(a:number,b:number,d:number):V=>{
     const y=1.903+b*.335
     return v(.365+a*.319,y,(2.22-y)*.12/.76+s*(.009+d*.021))
   }
   p.quad(surface(-.89,.858,-.22),surface(.89,.858,-.22),surface(.89,-.858,-.22),surface(-.89,-.858,-.22),badge)
   symbol(p,mark,surface,true)
 }
}

function symbol(p:Paint,mark:Mark,surface:(u:number,v:number,d:number)=>V,flag=false){
 const {main,accent,id}=mark
 const polygon=(color:number,path:Pair[],layer=0)=>{
   const front=path.map(([u,v])=>surface(u,v,layer))
   const center=front.reduce<V>((a,b)=>[a[0]+b[0]/path.length,a[1]+b[1]/path.length,a[2]+b[2]/path.length],[0,0,0])
   for(let i=0;i<path.length;i++)p.tri(center,front[i],front[(i+1)%path.length],color)
 }
 const oval=(color:number,u:number,v:number,a:number,b:number,layer=0)=>polygon(color,
   Array.from({length:flag?7:12},(_,i)=>[u+a*Math.cos(i*TAU/(flag?7:12)),v+b*Math.sin(i*TAU/(flag?7:12))]),layer)
 const star=(u:number,v:number,r:number,c:number)=>polygon(c,Array.from({length:10},(_,i)=>{
   const a=i*TAU/10+Math.PI/2,d=r*(i%2?.51:1)
   return [u+Math.cos(a)*d,v+Math.sin(a)*d]
 }),.14)
 if(id==='bus0'){
   polygon(main,[[-.57,-.38],[.27,.5],[.53,.26],[-.31,-.62]])
   polygon(0xef936b,[[.27,.5],[.47,.69],[.71,.44],[.53,.26]],.012)
   polygon(cream,[[-.57,-.38],[-.31,-.62],[-.74,-.78]],.012)
   polygon(ink,[[-.66,-.58],[-.54,-.69],[-.74,-.78]],.034)
   star(.342,-.354,.324,accent)
 }else if(id==='bus1'){
   polygon(main,[[0,.82],[.45,.16],[.61,-.17],[.51,-.52],[.22,-.72],[-.21,-.72],[-.5,-.52],[-.61,-.17],[-.45,.16]])
   polygon(accent,[[-.57,-.14],[-.29,-.38],[.14,-.4],[.56,-.12],[.43,-.53],[.19,-.69],[-.21,-.69],[-.49,-.52]],.045)
   oval(cream,-.21,.01,.098,.177,.135)
 }else if(id==='bus2'){
   for(const side of [-1,1]){
     polygon(main,[[0,.08],[side*.75,.25],[side*.72,-.48],[0,-.65]])
     polygon(cream,[[0,.07],[side*.55,.27],[side*.65,.2],[side*.63,-.36],[0,-.56]],.08)
     polygon(0xf4b86f,[[side*.18,-.12],[side*.53,.01],[side*.53,-.043],[side*.18,-.17]],.2)
   }
   star(0,.56,.28,gold)
 }else if(id==='bus3'){
   for(let j=0;j<4;j++){
     const a=j*TAU/4,c=Math.cos(a),s=Math.sin(a)
     const q=(u:number,v:number):Pair=>[c*u-s*v,s*u+c*v]
     polygon(j%2?accent:main,[q(0,0),q(.73,-.23),q(.53,.56),q(.23,.37)])
     polygon(j%2?0xbb4032:0x649c42,[q(0,0),q(.73,-.23),q(.23,.37)],.07)
   }
   oval(gold,0,0,.14,.14,.15)
 }else if(id==='bus4'||id==='bus8'){
   const whale=id==='bus8',body=whale?accent:main
   polygon(body,[[-.61,.11],[-.46,.39],[-.11,.53],[.29,.46],[.54,.22],[.58,-.07],[.27,-.26],[-.24,-.26]])
   polygon(body,[[-.44,.12],[-.81,.56],[-.65,.11],[-.8,-.23]],.02)
   polygon(whale?0xa1e1dc:accent,[[-.34,-.12],[.09,-.119],[.55,-.014],[.36,-.2],[.02,-.27]],.08)
   if(whale){
     oval(cream,.289,.19,.089,.098,.13)
     polygon(ink,[[.29,.003],[.401,-.035],[.534,.037],[.47,-.066],[.376,-.091]],.17)
   }
   oval(whale?0x0e2638:ink,.3,.21,.061,.061,.18)
   for(const s of [-1,1])polygon(whale?0x539cac:0x51adbb,[[s*.03,-.51],[s*.36,-.31],[s*.69,-.4],[s*.47,-.6],[s*.16,-.68]])
   if(whale)for(const s of [-1,1]){
     polygon(0x50bdce,[[.02,.42],[s*.028,.66],[s*.16,.78],[s*.24,.74],[s*.115,.647]],.06)
     oval(0x50bdce,s*.207,.662,.066,.073,.13)
   }
   else polygon(accent,[[-.36,.26],[-.07,.68],[.18,.52],[-.17,.18]],.03)
 }else if(id==='bus5'){
   polygon(main,[[-.52,-.39],[-.49,.49],[-.28,.68],[.28,.68],[.49,.49],[.52,-.39],[.36,-.55],[-.36,-.55]])
   polygon(accent,[[-.52,.54],[-.3,.75],[.3,.75],[.52,.54]],.07)
   polygon(0xb5e2e8,[[-.39,.46],[.39,.46],[.39,.04],[-.39,.04]],.13)
   for(const s of [-1,1]){
     oval(gold,s*.28,-.23,.1,.1,.14)
     polygon(ink,[[s*.24,-.51],[s*.45,-.51],[s*.48,-.69],[s*.29,-.69]])
   }
 }else{
   for(const s of [-1,1]){
     polygon(accent,[[0,-.43],[s*.49,-.24],[s*.79,-.29],[s*.48,-.58],[s*.13,-.68]])
     polygon(0xe45b87,[[0,-.42],[s*.49,-.16],[s*.73,.21],[s*.29,.11]],.02)
     polygon(main,[[0,-.43],[s*.38,.12],[s*.38,.58],[s*.1,.34]],.07)
   }
   polygon(0xffc4cd,[[0,-.44],[-.23,.13],[0,.75],[.23,.13]],.16)
   oval(gold,0,-.34,.18,.103,.29)
 }
}

// 둥근 받침 위에 각 동네의 물건을 입체로 올린다.
function ornament(art:TownArt,p:Paint,m:Mark,x:number,z:number){
 const v=(a:number,b:number,c=0):V=>[x+a,b,z+c]
 const ball=(a:number,b:number,c:number,w:number,h:number,d:number,col:number,n=10,k=6)=>
   p.ellipsoid(x+a,b,z+c,w,h,d,col,n,k)
 const tube=(from:V,to:V,r:number,color:number,end=r,n=8)=>p.rod(from,to,r,color,n,end)
 const {id,main,accent}=m
 p.post(x,z,-.02,.21,.59,teal,12,.54)
 p.post(x,z,.18,.17,.51,cream,12,.43)
 p.post(x,z,.34,.074,.45,gold,12)
 if(id==='bus0'){
   // 육각 연필의 금속 테와 지우개, 앞뒤로 볼록한 별.
   const along=(t:number)=>v(-.64+t*.94,.48+t*1.23,.17-t*.42)
   tube(along(0),along(.092),.016,ink,.086)
   tube(along(.092),along(.244),.086,0xffdeb4,.183)
   tube(along(.244),along(.96),.186,main,.186,8)
   tube(along(.96),along(1.11),.193,0xb1ccc9,.193,10)
   for(const t of [.966,1.061])tube(along(t),along(t+.033),.202,cream)
   tube(along(1.11),along(1.24),.183,0xf27762,.168,10)
   ball(.52,2.003,-.35,.163,.121,.16,0xf27762)
   tube(v(-.16,.4),v(-.16,1.12),.093,teal)
   const star=(i:number,r:number,d:number)=>{
     const t=i*TAU/10+Math.PI*.55,k=i%2?.54:1
     return v(.29+Math.cos(t)*r*k,.92+Math.sin(t)*r*k*.83+d*.56,.28-Math.sin(t)*r*k*.56+d*.83)
   }
   for(const s of [-1,1])for(let j=0;j<10;j++){
     p.quad(star(j,.55,0),star(j+1,.55,0),star(j+1,.47,s*.105),star(j,.47,s*.105),0xe79b28)
     p.tri(star(j,.47,s*.105),star(j+1,.47,s*.105),star(0,0,s*.248),j%2?0xffdb55:0xffec90)
   }
 }else if(id==='bus1'){
   const water=0x339cc5
   p.post(x,z,.411,.085,.52,water,16,.57)
   for(let i=0;i<16;i++){
     const a=(j:number)=>v(.59*Math.cos(j*TAU/16),.55+.04*Math.cos(j*TAU/4),.55*Math.sin(j*TAU/16))
     tube(a(i),a(i+1),.054,i%4?0x9be9ef:cream,.057,5)
   }
   const profile=[[.47,.19],[.59,.45],[.87,.58],[1.14,.54],[1.42,.395],[1.68,.22],[2.15,0]]
   for(let j=1;j<profile.length;j++){
     const [y,r]=profile[j-1],[top,end]=profile[j]
     const point=(y:number,r:number,i:number)=>v(r*Math.cos(i*TAU/12),y,-.17*(y-.72)+r*Math.sin(i*TAU/12))
     for(let k=0;k<12;k++){
       const c=mix(water,0x93f2ff,(j-1)/6),light=mix(main,0xabf6ff,j/6)
       p.quad(point(y,r,k),point(y,r,k+1),point(top,end,k+1),point(top,end,k),c,undefined,[c,c,light,light])
     }
   }
   ball(-.23,1.39,.231,.081,.159,.086,0xeafffa,8,5)
   ball(-.35,1.146,.312,.049,.049,.048,cream,7,4)
   for(const s of [-1,1])ball(s*.699,.71,.12,.082,.137,.086,main,8,4)
 }else if(id==='bus2'){
   // 책등에서 양쪽으로 휘는 종이와 겹친 단면.
   p.post(x,z,.4,.46,.136,teal,8)
   for(const s of [-1,1]){
     const page=(t:number,d:number,k:number)=>v(s*t*.77,.84+.218*t+.088*Math.sin(Math.PI*t)+k-.49*d,d)
     for(let j=0;j<6;j++){
       const a=j/6,b=(j+1)/6
       for(const k of [-.102,.035,.061,.19]){
         const col=k<0?main:k===.061?0xe7bd76:cream
         p.quad(page(a,-.49,k),page(b,-.49,k),page(b,.49,k),page(a,.49,k),col)
         for(const d of [-.49,.49])p.quad(page(a,d,k),page(b,d,k),page(b,d,k-(k===.061?.026:.132)),page(a,d,k-(k===.061?.026:.132)),col)
         if(j===5)p.quad(page(1,-.49,k),page(1,.49,k),page(1,.49,k-.136),page(1,-.49,k-.136),col)
       }
       if(j>0&&j<5)for(let i=0;i<3;i++){
         const d=-.19+i*.162
         p.quad(page(a,d,.201),page(b,d,.201),page(b,d+.037,.201),page(a,d+.037,.201),i===0?main:0xcc995d)
       }
     }
   }
   tube(v(0,1.02,-.33),v(0,1.68,-.35),.045,gold)
   ball(0,1.727,-.35,.271,.284,.271,0xffcc50)
   ball(-.081,1.85,-.167,.085,.084,.081,0xffffdd)
   for(let i=0;i<7;i++){
     const t=i*TAU/7
     const ray=(r:number)=>v(r*Math.cos(t),1.715+r*Math.sin(t)*.79,-.35-r*Math.sin(t)*.61)
     tube(ray(.324),ray(.467),.037,gold,.023,6)
   }
 }else if(id==='bus3'){
   p.post(x,z,.41,.95,.091,teal,9,.062)
   const wheel=new Paint()
   for(let i=0;i<4;i++){
     const a=i*TAU/4,c=Math.cos(a),s=Math.sin(a)
     const point=(t:number,k:number):V=>{
       const u=.071+.69*t-.21*k*t,v=.04-.28*t+(.21+.56*t)*k
       return [c*u-s*v,s*u+c*v,.045+.231*Math.sin(k*Math.PI)*t-.2*k*k+.15*t*t]
     }
     for(let j=0;j<5;j++){
       const a=j/5,b=(j+1)/5,col=i%2?accent:main
       wheel.quad(point(0,a),point(1,a),point(1,b),point(0,b),j===4?shade(col,.21):j===1?sun(col,.23):col)
     }
     wheel.tri([0,0,.12],point(1,1),point(.61,.56),i%2?0xff9c55:0xd1ec83)
   }
   wheel.ellipsoid(0,0,.142,.174,.174,.12,gold,10,5)
   wheel.ellipsoid(0,0,.243,.076,.076,.04,cream,8,4)
   const rotor=new Mesh(wheel.build(),art.material('solid'))
   rotor.name='오름공원 바람개비'
   rotor.position.set(x,1.36+riseAt(x,z),z+.082)
   rotor.rotation.x=-.63
   rotor.rotation.z=.16
   art.add(rotor)
   const reduced=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)')
   let last=0
   art.animators.push(t=>{
     const step=Math.min(.1,Math.max(0,t-last))
     last=t
     if(rotor.parent&&!reduced?.matches)rotor.rotation.z+=step*(.51+.16*Math.sin(t*1.26))
   })
 }else if(id==='bus5'){
   const yaw=-.54
   const pt=(a:number,b:number,c:number)=>point(offset(x,z,a,c,yaw),b)
   const box=(a:number,b:number,c:number,w:number,h:number,d:number,col:number)=>p.box(...pt(a,b,c),w,h,d,col,yaw,shade(col,.27))
   for(let j=-2;j<=2;j++)box(0,.455,j*.323,1.14,.105,.147,0x965e41)
   for(const s of [-1,1])box(.351*s,.543,0,.094,.107,1.66,0x84a5ac)
   box(0,.815,0,.815,.184,1.32,0x345b6d)
   for(const s of [-1,1])for(const c of [-.432,.062,.458]){
     tube(pt(.344*s,.732,c),pt(.487*s,.732,c),.181,ink,.181,10)
     tube(pt(.482*s,.732,c),pt(.51*s,.732,c),.105,accent,.105,9)
   }
   box(0,1.143,0,.866,.66,1.38,main)
   box(0,1.01,0,.898,.093,1.399,accent)
   for(const s of [-1,1]){
     box(0,1.384,.69*s,.831,.471,.046,ink)
     box(0,1.397,.722*s,.709,.334,.039,0x9edbeb)
     for(const k of [-1,1]){
       box(.439*s,1.381,k*.294,.044,.39,.51,0x99cad8)
       tube(pt(k*.262,1.041,.68*s),pt(k*.262,1.041,.765*s),.081,cream)
     }
   }
   box(0,1.656,0,1.021,.137,1.53,accent)
   box(0,1.752,0,.884,.074,1.421,0xffb95d)
   box(0,1.815,-.15,.499,.093,.51,cream)
   for(let j=-1;j<=1;j++)box(0,1.866,-.15+.106*j,.388,.027,.044,ink)
 }else if(id==='bus7'){
   ball(0,.542,0,.713,.165,.662,accent)
   for(let j=0;j<3;j++)for(let k=0;k<8-j;k++){
     const t=TAU*(k+j*.46)/(8-j)
     const petal=(a:number,s:number):V=>{
       const r=.088+a*(.82-j*.25),d=s*(.015+.263*Math.sin(a*Math.PI))
       return v(r*Math.cos(t)-d*Math.sin(t),.565+a*(.22+j*.16)+a*a*(.35+.135*j)+.108*s*s*Math.sin(a*Math.PI),r*Math.sin(t)+d*Math.cos(t))
     }
     for(let i=0;i<4;i++)for(const side of [-1,1]){
       const a=i/4,b=(i+1)/4
       const c=mix(0xffdbce,0xdf4484,a*.84+.07*j),tip=mix(c,0xc83477,.2)
       p.quad(petal(a,0),petal(a,side),petal(b,side),petal(b,0),c,undefined,[c,sun(c,.25),sun(tip,.19),tip])
     }
   }
   ball(0,1.41,0,.227,.221,.227,gold)
 }else{
   swimmer(p,x,z,id==='bus8')
 }
}


// 고래는 넓은 이마와 아래턱, 소리천 물고기는 등지느러미와 은빛 배로 구분한다.
function swimmer(p:Paint,x:number,z:number,whale:boolean){
 const at=(u:number,y:number,d:number):V=>[x+u,y,z+d]
 const body=whale?0x3374a4:0x419ac0,fin=whale?0x265583:0x2865a0
 const pearl=0xfff6db,water=0x38b6c3
 // 등 쪽으로 기울인 얼굴이 높은 카메라에서도 보인다.
 const v=(u:number,t:number,d:number)=>at(u,1.25+t*.79+d*.613+(whale?0:u*.37),-.08-t*.613+d*.79)
 const lump=(a:V,w:number,h:number,d:number,c:number,n=9)=>p.ellipsoid(...a,w,h,d,c,n,5)
 const rod=(a:V,b:V,r:number,c:number,end=r)=>p.rod(a,b,r,c,7,end)
 const shell=whale?[[-.57,.049,.135],[-.4,0,.246],[-.18,0,.399],[.092,0,.484],[.38,.018,.481],[.58,.057,.407],[.722,.065,.236],[.768,.05,.022]]:
   [[-.58,.05,.068],[-.41,.01,.21],[-.18,0,.342],[.14,0,.39],[.38,0,.338],[.62,0,.19],[.741,0,.028]]
 const skin=(i:number,k:number)=>{
   const [u,t,r]=shell[i],a=k*TAU/14
   return v(u,t+r*Math.cos(a),r*Math.sin(a)*(whale?.94:.79))
 }
 for(let j=1;j<shell.length;j++)for(let i=0;i<14;i++){
   const color=i>=5&&i<=8?pearl:i===4||i===9?0x9edce3:i===0||i===13?fin:body
   p.quad(skin(j-1,i),skin(j,i),skin(j,i+1),skin(j-1,i+1),color)
 }
 for(const s of [-1,1]){
   const d=whale?.444:.249
   lump(v(.366,.087,s*d),.078,.078,.078,0x132e46)
   lump(v(.348,.114,s*(d+.059)),.024,.025,.025,cream,6)
   if(whale){
     lump(v(.304,-.056,s*.454),.069,.038,.041,0xfa9d88)
     const smile=[[.419,-.074,.442],[.472,-.124,.395],[.561,-.13,.351],[.649,-.085,.287],[.72,-.013,.211]]
     for(let j=1;j<smile.length;j++){
       const pt=(i:number)=>v(smile[i][0],smile[i][1],s*smile[i][2])
       rod(pt(j-1),pt(j),.022,0x173447)
     }
   }
   rod(v(-.027,-.115,.31*s),v(-.277,-.338,.524*s),.142,fin,.05)
   rod(v(-.49,.026,0),v(-.712,.147*s+.11,0),.115,fin,.132)
   rod(v(-.712,.147*s+.11,0),v(-.868,.354*s+.139,-.04),.131,fin,.009)
 }
 // 물결 끝을 안쪽으로 말아 올린다.
 const wave=[[-.45,.61,.149],[-.137,.598,.199],[.224,.648,.196],[.475,.797,.164],[.561,.94,.122],[.454,1.025,.081],[.372,.977,.03]]
 for(let j=1;j<wave.length;j++){
   const pt=(i:number)=>at(wave[i][0],wave[i][1],.149)
   rod(pt(j-1),pt(j),wave[j-1][2],j>4?0x9ee7e3:water,wave[j][2])
 }
 lump(at(-.079,.705,-.095),.515,.309,.351,0x3699b8)
 if(whale){
   for(const s of [-1,1]){
     rod(v(.084,.37,0),v(.095+s*.082,.69,0),.057,0x6cd9ea,.043)
     rod(v(.095+s*.082,.69,0),v(.098+s*.207,.747,0),.048,0x6cd9ea,.031)
     lump(v(.1+s*.244,.712,0),.061,.087,.065,0xa9f0ed,7)
   }
   for(let j=0;j<3;j++){
     const u=-.79+j*.11,y=1.41+(j%2)*.187
     rod(at(-.383,.43,-.194),at(u,y,-.451),.028,0xb78b3c,.02)
     rod(at(u,y,-.451),at(u-.054,y+.198,-.51),.04,gold,.075)
     rod(at(u-.054,y+.198,-.51),at(u-.111,y+.343,-.57),.075,0xffdf8b,.006)
   }
 }else{
   rod(v(-.21,.203,0),v(-.21,.541,0),.166,fin,.046)
   for(let j=0;j<3;j++)lump(v(-.289+j*.149,.107,.259+j*.021),.052,.049,.049,0xb9e7ee,6)
 }
}

// 식재 순서와 충돌은 그대로 두고, 보이는 장식 인스턴스만 걸러 낸다.
function clearPad(art:TownArt,disks:Pair[]){
 const shrubs=new Set(['bush','low','lemon','pink','white','lilac','grass','ferns'])
 const flowers=new Set(['border','hydrangea','rose','reed'])
 for(const mesh of art.root.children){
   if(!(mesh instanceof InstancedMesh))continue
   const pine=mesh.userData.garden==='pine'
   if(!pine&&!shrubs.has(mesh.userData.flora)&&!flowers.has(mesh.userData.garden)&&!mesh.name.startsWith('운정 지피식물 · '))continue
   let version=-1
   art.animators.push((_,pos)=>{
     const buffer=mesh.instanceMatrix
     if(version===buffer.version||!mesh.visible)return
     version=buffer.version
     const nearby=disks.filter(([x,z])=>Math.abs(pos.x-x)<26*art.range&&Math.abs(pos.z-z)<26*art.range)
     if(!pine&&!nearby.length)return
     const m=buffer.array
     for(let i=0;i<mesh.count*16;i+=16){
       const x=m[i+12],z=m[i+14]
       if(pine?!hiddenPine(art,x,z):!nearby.some(([a,b])=>(x-a)**2+(z-b)**2<1.93))continue
       if(!pine&&!art.walk.walkable(x,z,.025))continue
       m.fill(0,i,i+12)
       buffer.addUpdateRange(i,12)
       buffer.needsUpdate=true
     }
     version=buffer.version
   })
 }
}

export function districtMarks(art:TownArt,data:MapData){
 const disks:Pair[]=[]
 for(const mark of marks){
   const stop=lakeStops.find(s=>s.id===mark.id)??at(mark.id)
   const area=spaces(art,data,stop)
   if(mark.id==='bus7'||mark.id==='bus8')lakeBay(art,stop,mark.id==='bus8',area)
   const p=art.brush(stop.x,stop.z)
   const badge=area.place(mark.badge,1.17)
   if(badge){
     const [x,z]=badge
     disks.push(badge)
     // 교문 쪽은 자작나무 돌무더기와 승강장 지붕 사이에 맞춘다.
     const k=mark.id==='bus0'?.935:1
     p.post(x,z,-.033,.127,1.1*k,teal,28,1.074*k)
     p.disk(x,.103,z,1.024*k,1.024*k,gold,28)
     p.disk(x,.112,z,.96*k,.96*k,mark.id==='bus2'?teal:cream,28)
     symbol(p,mark,(a,b,d)=>[x+a*k,.124+d*.12,z-b*k])
   }
   const hero=area.place(mark.hero,.94)
   if(hero){
     ornament(art,p,mark,...hero)
     art.shadow(...hero,.87,.74)
   }
   for(const target of mark.flags){
     const anchor=area.place(target,.52)
     if(anchor)flag(p,...anchor,mark,target[0]<0?-1:1)
   }
 }
 clearPad(art,disks)
}
