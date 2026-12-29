import {Wall} from './buildings'
import type {TownArt} from './art'
import type {Feature,Pair} from './map'

type Style='eco'|'cafe'|'water'|'guide'|'cloud'|'books'|'picnic'|'studio'
type House={
 style:Style;title:string;front:number;x:number;z:number
 wall:number;frame:number;accent:number;roof:number
}

// 명칭이 없던 네 곳은 게임 안의 제안 시설이다. 원본 지도·검수 기록에는 이름을 쓰지 않는다.
// 입구의 선분 번호와 중점을 함께 대조해 다른 윤곽으로 바뀐 경우 별도 외관을 적용하지 않는다.
const houses:Record<number,House>={
 [-100505]:{style:'eco',title:'에코토리움',front:11,x:-92.52,z:-1108.58,wall:0xe6e2bf,frame:0x27594e,accent:0xa3bc66,roof:0x85a362},
 [-100508]:{style:'cafe',title:'수변카페',front:1,x:110.14,z:-1294.83,wall:0xf7ebd7,frame:0x304654,accent:0xc58351,roof:0xdab583},
 [-100528]:{style:'water',title:'아쿠아프라자',front:29,x:431.44,z:-1417.98,wall:0xd9eded,frame:0x275d78,accent:0x3eacba,roof:0x93c8cf},
 [-100532]:{style:'guide',title:'들숲 안내소',front:4,x:845.17,z:-1324.69,wall:0xead6ae,frame:0x214f40,accent:0xc88944,roof:0x789782},
 [-100541]:{style:'cloud',title:'유비파크 · 놀이구름',front:1,x:433.35,z:-1622.61,wall:0xffe9bf,frame:0x33658e,accent:0xfab559,roof:0x87c2d9},
 [-100542]:{style:'books',title:'숲속 작은도서관',front:2,x:653.45,z:-1577.34,wall:0xd88d68,frame:0x474559,accent:0xf4bd64,roof:0xb2795b},
 [-100544]:{style:'picnic',title:'소풍 매점',front:13,x:534.11,z:-1644.8,wall:0xffe8b9,frame:0x206958,accent:0xea7156,roof:0xb4bf82},
 [-100546]:{style:'studio',title:'구름공방',front:3,x:459.14,z:-1717.03,wall:0xffdeb0,frame:0x70506b,accent:0xe69058,roof:0xd3b68b}
}
const cream=0xfff5db,wood=0xb27851,iron=0x334648
const rainbow=[0xf17369,0xffad54,0xffdb6e,0x71ba94,0x54acd2,0x977cc8]

// 등록된 사옥과 양수장은 기존 층수·외관·용도를 그대로 두고 식별할 수 있게 한다.
export function publicPlaque(art:TownArt,b:Feature,i:number,u:Pair,v:Pair){
 const pump=b.id===-100545&&i===0&&b.name==='한국농어촌공사 운정양수장'
 const office=b.id===-100543&&i===11&&b.name==='한국토지주택공사 파주사업본부'
 if(!pump&&!office||b.frontage||b.plaza)return
 const w=new Wall(art,u,v),y=b.height-.28
 w.box(0,y,.374,11.4,1.17,.52,pump?0x286985:0x385964)
 w.text(b.name,0,y,.65,9.7,.833,cream)
 if(pump)for(const s of [-1,1]){
  w.box(s*6.5,y-1.63,.21,3.13,2.5,.42,iron)
  for(let j=0;j<9;j++)w.box(s*6.5,y-2.62+j*.25,.45,3,.12,.19,0xa7bec5)
 }
}

export function parkHouse(b:Feature){
 const h=houses[b.id]
 if(!h||b.layer!=='building'||b.base||b.frontage||b.plaza||b.holes?.length)return
 const a=b.xy[h.front],d=b.xy[(h.front+1)%b.xy.length]
 if(!a||!d||Math.hypot((a[0]+d[0])/2-h.x,(a[1]+d[1])/2-h.z)>.06)return
 if(b.name&&b.name!==h.title&&!(h.style==='cloud'&&b.name==='유비파크'))return
 return h
}

// 건물을 따라 흐르는 띠창. 장변의 나무 차양살, 책등, 색유리를 장소별로 다르게 나눈다.
function bays(w:Wall,b:Feature,h:House,i:number){
 const {frame,style,accent}=h
 const woodFin=style==='guide'||style==='eco'||style==='cafe'
 const count=Math.max(1,Math.round(w.width/(woodFin?3.1:4.4)))
 const step=(w.width-.52)/count,storey=b.height/b.levels
 for(let j=0;j<count;j++){
  const u=(j+.5-count/2)*step
  const tint=rainbow[(i+j)%6]
  const color=style==='studio'||style==='cloud'?tint:woodFin?wood:frame
  for(let f=0;f<b.levels;f++){
   const y=f*storey
   const sill=style==='guide'?.82:style==='books'?.62:.34
   const height=storey-sill-.62
   const width=step*(style==='books'?.73:.92)
   w.panel(u,y+sill+height/2,.028,width+.1,height+.15,frame)
   w.glass(u,y+sill+height/2,.044,width-.09,height-.08,j+f+i)
   w.panel(u,y+sill+height/2,.059,.086,height,frame)
   w.panel(u,y+sill+height*.74,.062,width,.067,frame)
   if(style==='books'||style==='studio'){
    // 색상 패널은 벽에 부착해 보행면에 기둥이 생기지 않는다.
    w.box(u-step*.43,y+storey*.49,.13,step*.124,storey-.16,.26,tint)
    for(const d of [.43,.61])w.panel(u-step*.43,y+d,.267,step*.102,.063,cream)
   }
  }
  if(woodFin||style==='water'||style==='cloud'){
   w.box(u-step/2,.5*b.height,.16,woodFin?.15:.24,b.height-.27,.34,color)
   if(woodFin)w.box(u-step/2+.24,b.height*.72,.19,.075,b.height*.43,.41,color)
  }
 }
 for(let f=1;f<b.levels;f++){
  const y=f*storey
  w.box(0,y-.09,.18,w.width,.34,.5,frame)
  w.box(0,y+.11,.21,w.width+.06,.118,.62,accent)
 }
}

function entry(w:Wall,h:House){
 const {frame,accent,style}=h
 const width=style==='cloud'?13:style==='water'?9:6.6
 const door=style==='cloud'?5:2.65
 const canopy=style==='cloud'?2.85:1.65
 // 원본 윤곽점이 시계·반시계로 섞여 있으므로, 방향이 정리된 입면의 바깥을 기준으로 포장한다.
 const depth=style==='cloud'?4.8:3.36,span=width+.8
 const tile=w.art.brush(w.x,w.z,'tile',40),[x,z]=w.xy(0,depth*.5)
 tile.floor(x,-.026,z,span,depth,0xc89e73,w.yaw)
 tile.floor(x,-.023,z,span-.4,depth-.36,0xf3dbb1,w.yaw)
 for(const side of [-1,1]){
  const [p,q]=w.xy((span/2-.56)*side,depth*.5)
  tile.floor(p,-.021,q,.27,depth-.53,h.accent,w.yaw)
 }
 w.art.parkDoors.push({at:[x,z],width:style==='cloud'?3.65:2.15})
 // 입구 전면은 일반 창에서 돌출된 깊은 현관으로 덮는다.
 w.box(0,1.44,.24,width,2.89,.45,frame)
 for(const s of [-1,1]){
  w.glass(s*door*.25,1.35,.478,door*.5-.07,2.56,3)
  w.box(s*.135,1.16,.526,.044,.56,.076,0xffc977)
  const u=s*(width+door)/4
  w.wood(u,1.39,.476,(width-door)/2-.28,2.7,0xe0b484)
  w.box(u,2.16,.54,.46,.24,.164,cream)
  w.box(u,2.294,.54,.542,.078,.214,frame)
 }
 w.mat(0,1.14,door+.34,.87,frame)
 w.box(0,2.79,canopy/2,width+.42,.19,canopy,accent)
 w.box(0,3.176,canopy-.092,width+.32,.79,.22,frame)
 w.text(h.title,0,3.174,canopy+.03,Math.min(width-.5,h.title.length*.64),.664,cream)
 if(style==='guide'){
  // 산책 안내도와 방향 표식
  w.panel(-2.31,1.28,.495,1.46,1.13,0xf8e8bb)
  w.panel(-2.42,1.23,.502,1.02,.77,0x8bbb7a)
  w.panel(-2.46,1.35,.509,.39,.45,0x64aac9)
  w.p.beam(w.at(-2.83,1.22,.523),w.at(-1.84,1.51,.523),.039,.045,cream)
  w.text('산책길',2.29,1.37,.508,1.35,.47,frame)
 }
 if(style==='picnic'||style==='cafe'){
  const awning=style==='picnic'?8.3:4.4
  for(const s of [-1,1]){
   const u=s*(width*.5+awning*.5+.43)
   for(let k=0;k<13;k++){
    const l=u+(k/13-.5)*awning,r=l+awning/13,c=k%2?cream:accent
    w.p.quad(w.at(l,2.94,.16),w.at(r,2.94,.16),w.at(r,2.55,1.54),w.at(l,2.55,1.54),c)
    w.panel((l+r)*.5,2.456,1.54,r-l,.192,c)
   }
   w.box(u,.984,.226,awning,.142,.52,wood)
   if(style==='picnic')for(let j=0;j<9;j++)w.box(u+(j-4)*.49,1.21,.32,.282,.32,.198,rainbow[j%6])
  }
 }
}

// 각 건물의 정면 좌표계를 이용해 오목한 지붕 안으로 채광창과 파고라를 물린다.
function lantern(w:Wall,y:number,u:number,v:number,width:number,depth:number,rise:number,tint:number){
 const y0=y+.52
 w.box(u,y+.24,v,width,.53,depth,iron)
 for(const s of [-1,1]){
  const side=u+s*width/2
  w.p.quad(w.at(side,y0,v-depth/2),w.at(side,y0,v+depth/2),
   w.at(u,y0+rise,v+depth/2),w.at(u,y0+rise,v-depth/2),tint)
  w.p.tri(w.at(u-width/2,y0,v+s*depth/2),w.at(u+width/2,y0,v+s*depth/2),w.at(u,y0+rise,v+s*depth/2),0x9ed5db)
  for(let j=0,n=Math.ceil(depth/2.2);j<=n;j++){
   const z=v+(j/n-.5)*depth
   w.p.beam(w.at(side,y0,z),w.at(u,y0+rise,z),.108,.115,cream)
  }
 }
 w.box(u,y0+rise,v,.16,.13,depth+.17,cream)
}

function pergola(w:Wall,y:number,u:number,v:number,width:number,depth:number){
 for(const s of [-1,1]){
  for(const t of [-1,1])w.box(u+s*(width/2-.31),y+1.3,v+t*(depth/2-.28),.18,2.6,.18,iron)
  w.box(u,y+2.58,v+s*(depth/2-.28),width,.19,.18,iron)
  w.box(u,y+.33,v+s*1.28,width-.82,.6,.53,wood)
 }
 w.box(u,y+.455,v,width*.77,.91,.95,wood)
 for(let j=0,n=Math.ceil(width/.455);j<n;j++)w.box(u+((j+.5)/n-.5)*width,y+2.76,v,.28,.21,depth,0xe5b078)
}

function cloud(w:Wall,y:number,u:number,v:number,scale:number){
 for(const [a,b,r] of [[-1.56,.17,1.01],[1.31,.12,1.17],[0,.64,1.46]]){
  w.p.ellipsoid(...w.at(u+a*scale,y+b*scale,v),r*scale,r*.89*scale,r*scale,0xfff8ec,12,7)
 }
}

function playRoof(w:Wall,y:number){
 // 양옆 구름에서 무지개 띠가 올라오는 가족 문화시설의 상징 조형물
 for(const s of [-1,1]){
  lantern(w,y,s*36,-16,26,19,3.4,0x6aafc9)
  cloud(w,y+1.12,s*16,-7,2.65)
  cloud(w,y+1.45,s*7,1.1,1.58)
 }
 for(const [i,c] of rainbow.entries()){
  const r=16.9-i*1.08
  const pt=(j:number)=>w.at(r*Math.cos(j*Math.PI/32),y+r*.68*Math.sin(j*Math.PI/32),-7)
  for(let j=0;j<32;j++)w.p.beam(pt(j),pt(j+1),1.7,1.24,c)
 }
 for(let j=-3;j<=3;j++)w.box(j*1.92,6.86,.72,1.84,6.67,1.4,rainbow[j+3]??rainbow[0])
}

function roof(w:Wall,b:Feature,h:House){
 const y=b.height-.111
 w.art.brush(w.x,w.z,'roof',48).poly(b.xy,y,h.roof)
 switch(h.style){
  case 'eco':
   lantern(w,y,4,-7.5,16,7,2.24,0x7dcbc9)
   lantern(w,y,20,-9,8,6.5,1.66,0x7dcbc9)
   lantern(w,y,33,-14,7,7,1.66,0x7dcbc9)
   break
  case 'guide':
   for(const s of [-1,1])lantern(w,y,s*9,-5.1,15.6,8.02,2.63,h.frame)
   break
  case 'cafe':
   pergola(w,y,-2.6,-19,8,6)
   for(const [u,v] of [[-4,-5],[3,-7],[4.3,-14]]){
    const [x,z]=w.xy(u,v)
    w.p.post(x,z,y,2.32,.07,iron)
    w.p.post(x,z,y+.81,.13,.82,wood,12)
    for(let j=0;j<8;j++){
     const pt=(k:number)=>w.at(u+1.83*Math.cos(k*Math.PI/4),y+2.14,v+1.83*Math.sin(k*Math.PI/4))
     w.p.tri(pt(j),pt(j+1),w.at(u,y+2.72,v),j%2?cream:0x49a39c)
     if(j%2===0)w.p.post(...w.xy(u+1.2*Math.cos(j*Math.PI/4),v+1.2*Math.sin(j*Math.PI/4)),y,.48,.25,iron)
    }
   }
   break
  case 'books':
   // 펼친 책처럼 서로 마주 보는 두 장의 지붕과 겹친 책장 단면
   for(const s of [-1,1]){
    const x=7.45*s
    for(let i=0;i<4;i++){
     const a=y+.16+i*.258
     w.p.quad(w.at(0,a,-6.5),w.at(x,a+2.5,-6.5),w.at(x,a+2.5,-.6),w.at(0,a,-.6),i?cream:h.frame)
     w.p.beam(w.at(0,a,-.6),w.at(x,a+2.5,-.6),.15,.13,i?cream:h.frame)
    }
    w.p.tri(w.at(0,y,-.7),w.at(x,y,-.7),w.at(x,y+3.31,-.7),h.frame)
   }
   lantern(w,y,-14.2,-13,9.2,9,2.3,h.frame)
   lantern(w,y,3,-30,9,8,2.3,h.frame)
   break
  case 'water':
   // 호수 곡면을 따라 두 날개로 나뉜 물결형 채광 지붕
   for(const [u,v,rx,rz] of [[1,-21,13,18],[10,-53,12,17],[18,-79,10,7],[40,-43,6,11]]){
    const [x,z]=w.xy(u,v)
    w.p.ellipsoid(x,y,z,rx,3.9,rz,0x5babbf,20,10,w.yaw)
    for(let k=0;k<12;k++){
     const a=k*Math.PI/6
     const pt=(j:number)=>w.at(u+rx*Math.cos(a)*Math.cos(j*Math.PI/16),y+3.92*Math.sin(j*Math.PI/16),v+rz*Math.sin(a)*Math.cos(j*Math.PI/16))
     for(let j=0;j<8;j++)w.p.beam(pt(j),pt(j+1),.21,.23,cream)
    }
   }
   break
  case 'picnic':
   for(const s of [-1,1])lantern(w,y,s*13,-10,15,11,1.75,h.frame)
   break
  case 'studio':
   for(const [j,[u,v]] of [[0,-9],[12,-17],[22,-27],[35,-32]].entries())
    lantern(w,y,u,v,8,8,3.51,rainbow[j])
   break
  case 'cloud':playRoof(w,y)
 }
}

export function parkFacade(w:Wall,b:Feature,h:House,i:number){
 const y=b.height
 // 호수에 걸친 아쿠아프라자에는 물속까지 이어지는 석재 기단을 둔다.
 if(h.style==='water')w.box(0,-.18,.018,w.width+.04,.92,.25,h.frame)
 w.box(0,y-.239,.076,w.width+.08,.34,.34,h.frame)
 w.box(0,y-.04,.082,w.width+.16,.128,.61,cream)
 if(w.width>1.58)bays(w,b,h,i)
 if(h.style==='cafe'){
  w.box(0,y+.91,-.21,w.width,.09,.095,iron)
  w.box(0,y+.46,-.21,w.width,.05,.062,iron)
  for(let j=0,n=Math.ceil(w.width/1.52);j<n;j++)w.box(w.width*(j/n-.5),y+.45,-.21,.076,.93,.076,iron)
 }
 if(i===h.front){
  entry(w,h)
  roof(w,b,h)
 }
}
