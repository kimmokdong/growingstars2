import type {Wall} from './buildings'
import {segments,type Feature} from './map'
import {clearRoof} from './roofscape'

const fire=1019634976
const cream=0xffefd3,gold=0xfac258,red=0xc93832,glass=0x294957
function station(w:Wall){
 const n=4,cell=(w.width-1)/n
 const apron=w.art.brush(w.x,w.z,'concrete',45),paint=w.p
 const width=w.width-.5
 apron.stripe(w.xy(0,.03),w.xy(0,10.8),-.0366,width,0xcac4b7)
 apron.stripe(w.xy(0,10.5),w.xy(0,15.4),-.0366,width*.74,0xcac4b7)
 // 차고 앞 회차 공간을 와석순환로 쪽 보도에 잇는다. 보도와 횡단보도는 그 위에 유지한다.
 const start=w.xy(0,12.4)
 apron.disk(start[0],-.0368,start[1],8.4,8.4,0xcac4b7)
 apron.stripe(start,[-375,-379],-.03673,8.1,0xcac4b7)
 for(const side of [-1,1])paint.stripe([start[0]+3.62*side,start[1]],[-375+3.62*side,-379],-.03643,.16,cream)
 for(let i=0;i<=n;i++)paint.stripe(w.xy((i-2)*cell,.41),w.xy((i-2)*cell,9.85),-.0346,.114,0xfffbdf)
 for(let i=0;i<n;i++){
   const u=(i-1.5)*cell
   paint.stripe(w.xy(u-2,.49),w.xy(u+2,.49),-.0346,.24,gold)
   paint.stripe(w.xy(u,3.2),w.xy(u,7.8),-.0346,.21,cream)
   for(const s of [-1,1])paint.stripe(w.xy(u,7.8),w.xy(u+s*.82,6.48),-.0346,.23,cream)
 }
 for(let i=-11;i<=11;i++)paint.stripe(w.xy(i*.89,9.9),w.xy(i*.89+.51,10.57),-.0346,.38,i%2?gold:glass)
 w.box(0,3.5,.17,w.width,7,.36,0xddd7c7,0xa78e80)
 w.box(0,6.33,.43,w.width+.11,1.49,.55,red,0x992d2e)
 w.box(0,7.11,.46,w.width+.24,.15,.72,cream)
 w.box(0,5.46,.6,w.width+.3,.2,1.08,0x873938)
 w.text('운정 119 안전센터',0,6.34,.718,9.83,1.15,0xfffbeb)
 for(const side of [-1,1])for(let i=0;i<7;i++){
   const u=side*(6+i*.79)
   w.panel(u,6.32,.711,.79,.11,cream)
   w.panel(u,6.32+(i%2?.23:-.23),.712,.74,.34,cream)
 }
 for(let i=0;i<n;i++){
   const u=(i-1.5)*cell,open=i===1||i===2,width=cell-.47
   w.box(u,2.39,.355,width,4.76,.093,glass)
   for(const s of [-1,1]){
     const x=u+s*width*.5
     w.box(x,2.61,.54,.25,5.22,.36,cream)
     w.box(x,.45,.57,.275,.86,.39,red)
     for(let j=0;j<3;j++)w.panel(x,.24+.204*j,.78,.246,.083,gold)
   }
   w.box(u,4.98,.47,width,.56,.23,0x435b60)
   w.text('0'+(i+1),u,4.99,.601,.68,.47,cream)
   for(let j=0;j<(open?2:14);j++){
     w.panel(u,4.53-j*.335,.435,width-.27,.3,open?0xd5d9c9:0xadb8b6)
     if(j===7)for(const s of [-1,0,1])w.panel(u+s*1.4,4.53-j*.335,.446,1.28,.28,glass)
   }
   if(!open)continue
   // 차고 안쪽에 보이는 소방차의 전면만 구성해 차도에 새 충돌을 만들지 않는다.
   w.box(u,1.61,.491,3.17,2.79,.17,red)
   w.box(u,2.92,.56,3.25,.26,.29,cream)
   w.panel(u,2.22,.59,2.92,1.13,0x173443)
   w.box(u,2.24,.6,.068,1.16,.06,0xadbdbc)
   w.box(u,.58,.663,3.29,.32,.42,0xc7cbc4)
   w.box(u,1.06,.616,1.49,.61,.089,0x273e47)
   for(let j=0;j<4;j++)w.panel(u,.87+j*.124,.673,1.37,.051,0x95a6a6)
   w.text('119',u,1.46,.625,.79,.34,cream)
   for(const s of [-1,1]){
     w.box(u+s*.8,3.18,.55,1.15,.27,.3,0xff5b36)
     w.box(u+s*1.19,1.04,.64,.58,.27,.16,0xffeda5)
     w.box(u+s*1.25,.234,.45,.48,.4,.17,0x24323d)
     w.panel(u+s*.76,2.22,.601,1.31,.87,0x497587)
     w.box(u+s*1.74,2.1,.61,.14,.4,.122,0x25343b)
   }
 }
 const t=w.width*.39
 w.box(t,8.49,-2.63,3.67,3.16,3.86,red)
 w.box(t,10.09,-2.63,4.03,.26,4.12,cream)
 w.box(t,9.55,-2.63,3.74,.37,3.96,glass)
 w.text('119',t,8.39,-.681,2.45,1.52,cream)
 const [x,z]=w.xy(t,-2.63)
 w.p.post(x,z,10.19,2.37,.071,glass)
 w.p.post(x,z,12.51,.22,.137,0xff6442)
}

function chapel(w:Wall,b:Feature){
 const h=b.height,slate=[0x386579,0x546080,0x3d7978][Math.abs(b.id)%3],stone=0xe1c6a3
 const width=Math.min(8.32,w.width-.52),y=Math.min(7,h*.72),r=Math.min(width*.235,y-3.88)
 if(!b.plaza){
   const tile=w.art.brush(w.x,w.z,'tile',45)
   if(b.id===1019634974||b.id===878663716){
     const dest:[number,number]=b.id===1019634974?[-450,-430]:[28,-180]
     tile.stripe(w.xy(0,3.5),dest,-.0371,3.68,0xe7d3b6)
   }
   tile.stripe(w.xy(0,0),w.xy(0,4.55),-.03677,width+.3,0xe4cdb4)
   for(const side of [-1,1])tile.stripe(w.xy((width/2-.15)*side,0),w.xy((width/2-.15)*side,4.55),-.03652,.27,0xaf7660)
   w.box(0,h/2,.215,width,h,.44,stone,0xb27f64)
   w.p.tri(w.at(-width*.5,h,.46),w.at(width*.5,h,.46),w.at(0,h+2,.46),stone)
   w.p.tri(w.at(width*.5,h,-2),w.at(-width*.5,h,-2),w.at(0,h+2,-2),stone)
   for(const s of [-1,1]){
     const a=w.at(s*(width*.5+.37),h-.17,.91),b=w.at(0,h+2.16,.91)
     w.p.quad(a,b,w.at(0,h+2.16,-2.14),w.at(s*(width*.5+.37),h-.17,-2.14),slate)
     w.p.beam(a,b,.21,.24,cream)
   }
   if(h>10){
     w.box(0,h-1.09,.56,.18,3.28,.2,cream)
     w.box(0,h-.56,.56,1.94,.18,.2,cream)
   }
   const bays=Math.max(0,Math.floor((w.width-width)/7.32))
   for(const s of [-1,1])for(let j=0;j<bays;j++){
     const u=s*(width*.5+(j+.5)*(w.width-width)/(2*bays))
     const top=h*.68
     w.box(u,h*.47,.21,2.59,h*.89,.31,stone)
     w.panel(u,(top+1.29)*.5,.39,2.06,top-1.29,glass)
     for(let k=-1;k<=1;k++){
       w.panel(u+k*.636,(top+1.47)*.5,.41,.54,top-1.47,[0x4a7783,0x789cab,0x5d7a91][(j+k+1)%3])
       w.panel(u+k*.636,top-.73,.42,.54,1.19,k?0xb07a76:0xdeaf64)
     }
     for(let i=0;i<10;i++){
       const pt=(a:number)=>w.at(u+1.075*Math.cos(a*Math.PI/10),top+1.39*Math.sin(a*Math.PI/10),.43)
       w.p.tri(w.at(u,top,.43),pt(i),pt(i+1),i%2?0x4b7482:0xc18a5f)
       w.p.beam(pt(i),pt(i+1),.137,.14,cream)
     }
     for(const h of [1.26,top,top*.57])w.box(u,h,.437,2.34,.131,.165,cream)
   }
   for(const side of [-1,1]){
     w.box((width/2-.23)*side,h/2,.495,.47,h,.51,cream)
     w.box(.815*side,1.46,.487,1.55,2.88,.19,0x754a37)
     w.panel(.815*side,1.72,.589,1.27,1.91,0x42697c)
     w.box(.18*side,1.16,.64,.069,.58,.11,gold)
     for(const k of [1,2,3])w.box(side*(width/2-.71),1.05*k,.52,.31,.15,.14,cream)
   }
   w.box(0,3.01,.91,width*.82,.21,1.32,slate)
   w.box(0,3.18,.87,width*.85,.137,1.42,cream)
   const label=({878663716:'충만한교회',1019634974:'삼마교회'} as Record<number,string>)[b.id]||b.name
   if(label){
     w.box(0,3.64,.56,width*.83,.78,.21,slate)
     w.text(label,0,3.65,.683,Math.min(width*.75,.56*label.length),.61,cream)
   }
   // 장미창의 석재 테두리와 색유리 조각.
   if(r>.61){
     const q=(i:number,k:number,v=.49)=>w.at(r*k*Math.cos(i*Math.PI/12),y+r*k*Math.sin(i*Math.PI/12),v)
     for(let i=0;i<24;i++){
       w.p.tri(w.at(0,y,.49),q(i,1),q(i+1,1),[0x528ca0,0xe7b951,0x946493,0x699da6][i%4])
       w.p.beam(q(i,1),q(i+1,1),.154,.15,cream)
       w.p.beam(q(i,.41),q(i+1,.41),.064,.065,gold)
       if(i%2===0)w.p.beam(w.at(0,y,.51),q(i,1,.51),.046,.053,glass)
     }
   }
 }
 const size=Math.min(1.96,w.width*.24)
 const u=[w.width*.29,-w.width*.29,0].find(u=>clearRoof(b,...w.xy(u,-size-1.25),size*1.42))
 if(u===undefined)return
 const v=-size-1.25
 w.box(u,h+1.61,v,2*size,3.31,2*size,stone)
 for(const j of [.31,2.86,3.22])w.box(u,h+j,v,2.18*size,.161,2.18*size,cream)
 for(const s of [-1,1]){
   w.box(u,h+1.82,v+s*size,size*1.22,1.33,.11,slate)
   w.box(u+s*size,h+1.82,v,.11,1.33,size*1.22,slate)
   for(let j=-2;j<=2;j++)w.box(u+j*.21*size,h+1.82,v+s*(size+.08),.063,1.38,.071,cream)
 }
 const tip=h+3.31+2.13*size
 for(let i=0;i<4;i++){
   const e=(k:number)=>w.at(u+size*(k%4===0||k%4===3?-1.11:1.11),h+3.32,v+size*(k%4<2?1.11:-1.11))
   w.p.tri(e(i),e(i+1),w.at(u,tip,v),slate)
   w.p.beam(e(i),w.at(u,tip,v),.085,.085,0x97b1a9)
 }
 w.box(u,tip+1.02,v,.194,2.18,.194,gold)
 w.box(u,tip+1.36,v,1.46,.18,.2,gold)
}

export function civicFront(b:Feature,i:number){
 if(b.id===fire)return i===1
 if(b.kind!=='church'&&b.id!==878663716)return false
 let area=0,best=0,index=-1
 segments(b.xy,true,(a,d)=>area+=a[0]*d[1]-a[1]*d[0])
 segments(b.xy,true,(a,d,j)=>{
   const score=(d[0]-a[0])*(area>0?-1:1)
   if(score>best){best=score;index=j}
 })
 return best>5&&i===index
}
export function civicBuilding(w:Wall,b:Feature){
 if(b.id===fire)station(w)
 else chapel(w,b)
}
