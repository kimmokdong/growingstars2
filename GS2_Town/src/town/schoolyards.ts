import {campusGate} from './campuses'
import type {TownArt} from './art'
import {type MapData,type Pair} from './map'
import {point,offset,shade} from './paint'

/** 교문 기둥과 담장은 클라이언트와 서버가 공유하는 같은 선분에서 만든다. */
export function schoolyards(art:TownArt,data:MapData){
 for(const f of data.features){
   const gate=campusGate(f)
   if(!gate)continue
   const {center:[x,z],yaw,field}=gate
   const ivory=0xfff0cd,accent=field.color
   for(const [a,b] of gate.fence){
     const p=art.brush(...a,'solid',50)
     const n=Math.max(1,Math.ceil(Math.hypot(a[0]-b[0],a[1]-b[1])/4.5))
     p.beam(point(a,.16),point(b,.16),.31,.38,0xbb9074)
     p.beam(point(a,.37),point(b,.37),.37,.085,ivory)
     for(const y of [.57,1.09])p.beam(point(a,y),point(b,y),.074,.09,accent)
     for(let i=0;i<n;i++){
       const px=a[0]+(b[0]-a[0])*i/n,pz=a[1]+(b[1]-a[1])*i/n
       p.box(px,.73,pz,.18,.79,.18,accent)
       p.box(px,1.15,pz,.225,.09,.225,ivory)
       for(let j=1;j<5;j++)p.post(px+(b[0]-a[0])*j/(5*n),pz+(b[1]-a[1])*j/(5*n),.4,.7,.035,0x63827c,4)
     }
   }
   const p=art.brush(x,z),tiles=art.brush(x,z,'tile')
   const start=gate.step(f.id===641490973?-6.25:-3.6)
   tiles.stripe(start,gate.step(6),-.013,6.8,0xf3ddbb)
   const inner=gate.step(5.8),dirt=art.brush(x,z,'sand')
   const dist=Math.hypot(inner[0]-field.center[0],inner[1]-field.center[1])
   if(dist>1){
     const end:Pair=[inner[0]+.78*(field.center[0]-inner[0]),inner[1]+.78*(field.center[1]-inner[1])]
     dirt.stripe(inner,end,-.0303,5.7,0xdbc092)
     tiles.stripe(inner,end,-.0296,5.32,0xecd8b4)
   }
   for(const s of [-1,1]){
     const [u,v]=offset(x,z,3.8*s,0,yaw)
     p.box(u,1.17,v,.93,2.4,.97,0xd19777,yaw,0x925d51)
     for(const y of [.15,.44,2.13,2.38])p.box(u,y,v,1.06,.125,1.11,ivory,yaw)
     p.box(u,2.56,v,.72,.29,.72,accent,yaw)
     p.box(u,2.82,v,.51,.27,.51,0xffe7a1,yaw)
     p.box(u,3,v,.67,.085,.67,accent,yaw)
     const [a,b]=offset(x,z,3.18*s,-1.3,yaw)
     tiles.floor(a,-.011,b,.26,9.24,0xbd7458,yaw)
     // 열린 문짝을 담장 쪽으로 접어 보행로를 비운다.
     const [gx,gz]=offset(u,v,2.1*s,-.37,yaw)
     for(const y of [.21,1.44])p.box(gx,y,gz,3.05,.105,.1,accent,yaw)
     for(let j=-6;j<=6;j++){
       const [tx,tz]=offset(gx,gz,j*.238,0,yaw)
       p.box(tx,.84,tz,.077,1.34,.068,accent,yaw)
     }
   }
   const face=Math.cos(yaw)<0?yaw+Math.PI:yaw
   const [a,b]=offset(x,z,6.21,0,face)
   p.box(a,1.17,b,4.04,1.48,.49,0xb77860,face)
   for(const h of [.49,1.92])p.box(a,h,b,4.18,.14,.65,ivory,face)
   for(const dir of [face,face+Math.PI]){
     const [tx,tz]=offset(a,b,0,.27,dir)
     p.box(tx,1.24,tz,3.75,.94,.11,accent,dir)
     const [u,v]=offset(tx,tz,0,.065,dir)
     art.sign(f.kind,u,1.24,v,Math.min(3.42,.506*f.kind.length),.58,dir,ivory)
   }
   if(Math.abs(Math.cos(yaw))<.3){
     p.box(a,2.51,b,3.29,.95,.27,accent)
     art.sign(f.kind,a,2.55,b+.147,2.85,.57,0,ivory)
   }
   // 경기장 선과 골대는 장변 방향에 맞춘다.
   const [cx,cz]=field.center
   const sand=art.brush(cx,cz,'sand',42),lines=art.brush(cx,cz,'bare',42),posts=art.brush(cx,cz)
   const at=(u:number,v:number)=>offset(cx,cz,u,v,field.yaw)
   const w=field.w/2,d=field.d/2
   const mark=(a:Pair,b:Pair,y=-.015,c=0xfff5d5,t=.118)=>lines.stripe(a,b,y,t,c,.045)
   sand.floor(cx,-.026,cz,field.w+4.8,field.d+3.7,0xe6bd88,field.yaw)
   for(let k=0;k<10;k++){
     const [u,v]=at((k-4.5)*field.w/10,0)
     sand.floor(u,-.024,v,field.w/10,field.d,k%2?0xeec998:0xe9c28e,field.yaw)
   }
   mark(at(0,-d),at(0,d))
   lines.disk(cx,-.012,cz,.18,.18,ivory)
   for(let i=0;i<40;i++){
     const q=(j:number)=>at(3.33*Math.cos(j*Math.PI/20),3.33*Math.sin(j*Math.PI/20))
     mark(q(i),q(i+1))
   }
   for(const s of [-1,1]){
     mark(at(-w,s*d),at(w,s*d))
     mark(at(s*w,-d),at(s*w,d))
     mark(at(s*(w-5),-5.5),at(s*(w-5),5.5))
     for(const k of [-1,1])mark(at(s*(w-5),k*5.5),at(s*w,k*5.5))
     const goal=(v:number,dep=0)=>at(s*(w+dep),v)
     for(const k of [-2.47,2.47]){
       posts.post(...goal(k),0,2,.075,0xfffdf3)
       posts.beam(point(goal(k),2),point(goal(k,1.17),.04),.066,.066,ivory)
     }
     posts.beam(point(goal(-2.47),2),point(goal(2.47),2),.147,.15,0xfffdf3)
     for(let i=-6;i<=6;i++)posts.beam(point(goal(.38*i),1.98),point(goal(.38*i,1.17),.04),.018,.018,0xe1e7db)
     for(let i=1;i<=5;i++)posts.beam(point(goal(-2.47,i*.22),2-i*.37),point(goal(2.47,i*.22),2-i*.37),.022,.022,0xe1e7db)
     mark(goal(-2.47,1.17),goal(2.47,1.17),-.011,shade(0xe6bd88,.28),.18)
   }
 }
}
