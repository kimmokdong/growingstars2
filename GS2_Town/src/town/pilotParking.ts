import type {TownArt} from './art'
import {detailPilot,type Pair} from './map.ts'
import {type Paint,corners,offset,point,shade,sun,type V} from './paint.ts'

const ink=0x253746,rubber=0x222b39,metal=0xc3d3da,ivory=0xfff8df,amber=0xffbc44
type Body='compact'|'sedan'|'suv'|'shuttle'|'van'|'truck'
type Vehicle=[Body,number,number]

/** 세단·경차·SUV를 같은 차체 단면으로 그린다. 앞쪽은 로컬 +Z. */
export function parked(art:TownArt,x:number,z:number,vehicle:Vehicle){
 drawVehicle(art.brush(x,z,'building'),x,z,vehicle,art)
}

// 차체와 주행 중 램프가 같은 폭·길이·어깨 높이를 쓴다. 앞쪽은 로컬 +Z이다.
export function vehicleSize(type:Body){
 const suv=type==='suv',mini=type==='compact'
 const shuttle=type==='shuttle',truck=type==='truck',long=shuttle||truck||type==='van'
 const w=long?.908:suv?.901:mini?.782:.856,l=long?2.196:suv?2.157:mini?1.762:2.045
 const shoulder=truck?.864:long?1.042:suv?1.025:mini?.904:.862,top=truck?1.804:long?1.879:suv?1.654:mini?1.49:1.416
 return {suv,mini,shuttle,truck,long,w,l,shoulder,top}
}

// 편집기 차종은 원점에서 한 번 구워 공유한다. 배치별 충돌과 그림자는 환경 레이어가 담당한다.
export function drawVehicle(p:Paint,x:number,z:number,[type,paint,yaw]:Vehicle,art?:TownArt){
 const {suv,mini,shuttle,truck,long,w,l,shoulder,top}=vehicleSize(type)
 const r=long?.316:suv?.334:mini?.269:.304,roof=mini?ivory:paint
 art?.shelters.push({x,z,rx:w+.298,rz:l+.107,top:top+.112})
 const xy=(a:number,b:number)=>offset(x,z,a,b,yaw)
 const at=(a:number,y:number,b:number)=>point(xy(a,b),y)
 const box=(a:number,y:number,b:number,width:number,h:number,d:number,c:number)=>{
  const [u,v]=xy(a,b)
  // 마을의 투영 그림자는 위에서 모든 삼각형을 찍는다. 옆면과 윗면으로 닫힌 실루엣을 남긴다.
  const edge=corners(u,v,width,d,yaw)
  p.sides(edge,y-h/2,y+h/2,c,shade(c,.2))
  p.floor(u,y+h/2,v,width,d,c,yaw)
 }
 // 차체에 붙은 얇은 장식은 바깥 면에만 색을 입힌다.
 const trim=(a:number,y:number,b:number,width:number,h:number,d:number,c:number)=>{
  if(h<width&&h<d&&Math.abs(a)+width/2<w){
   const [u,v]=xy(a,b)
   p.floor(u,y+h/2,v,width,d,c,yaw)
  }else if(width<d){
   const u=a+Math.sign(a)*width/2
   p.quad(at(u,y-h/2,b-d/2),at(u,y-h/2,b+d/2),at(u,y+h/2,b+d/2),at(u,y+h/2,b-d/2),c)
  }else{
   const [u,v]=xy(a,b+Math.sign(b)*d/2)
   p.panel(u,y,v,width,h,yaw,c)
  }
 }
 // 모서리를 둥글린 차체의 범퍼, 어깨선과 경사진 유리창을 서로 다른 단면으로 잇는다.
 function ring(y:number,a:number,back:number,front:number,f:number){
   const pts:Pair[]=[[-a+f,-back],[a-f,-back],[a-.22*f,-back+.22*f],[a,-back+f],
    [a,front-f],[a-.22*f,front-.22*f],[a-f,front],[-a+f,front],
    [-a+.22*f,front-.22*f],[-a,front-f],[-a,-back+f],[-a+.22*f,-back+.22*f]]
   return pts.map(([u,v])=>at(u,y,v))
 }
 function band(lo:V[],hi:V[],bottom:number,upper=bottom){
  for(let i=0;i<lo.length;i++){
   const j=(i+1)%lo.length
   p.quad(lo[i],lo[j],hi[j],hi[i],bottom,undefined,[bottom,bottom,upper,upper])
  }
 }
 const lid=(a:V[],c:number)=>p.poly(a.map(([u,,v])=>[u,v]),a[0][1],c)
 const sill=ring(.316,w*.986,l-.04,l-.042,.283)
 const hip=ring(shoulder-.139,w,l,l,.272)
 const hood=ring(shoulder,w-.064,l-.098,l-.143,.254)
 band(ring(.182,w-.084,l-.104,l-.092,.267),sill,ink,shade(paint,.67))
 band(sill,hip,shade(paint,.25),paint);band(hip,hood,paint,sun(paint,.23));lid(hood,paint)
 // 적재함이 있는 소형 화물차와 창이 긴 승합차는 차창만 바꾸지 않고 단면 자체를 나눈다.
 const rear=truck?-.44:long?l-.128:mini||suv?l-.23:l-.61,nose=truck?1.919:long?1.59:mini?.988:1.154
 const a=w-.09,b=w-(long?.154:.222),rz=rear-(truck?.073:long?.158:mini||suv?.224:.541),fz=nose-(truck?.328:mini?.50:.637)
 const windows=ring(shoulder+.043,a,rear,nose,.171),glass=ring(top-.067,b,rz,fz,.135)
 band(ring(shoulder,a+.023,rear+.049,nose+.056,.168),windows,ink)
 band(windows,glass,long?0x22394b:0x223b50,long?0x4e757e:0x628998)
 const crown=ring(top,b-.036,rz-.05,fz-.054,.146)
 band(glass,crown,roof,sun(roof,.28));lid(crown,roof)
 for(const i of [0,1,6,7])p.beam(windows[i],glass[i],.066,.076,paint)
 if(long){
  for(const s of [-1,1]){
   const bar=(q:number,width:number,color:number)=>p.beam(at(s*(a+.008),shoulder+.039,q),at(s*(b+.007),top-.054,q),width,.069,color)
   if(!truck){
    for(const q of [-1.31,-.37,.589])bar(q,.112,ink)
    bar(.695,.054,paint)
    trim(s*(w-.02),shoulder-.206,-.346,.062,.048,2.429,shade(paint,.31))
    trim(s*(w+.002),shoulder-.126,.374,.065,.051,.231,metal)
   }
   box(s*(b-.14),top+.037,(fz-rz)/2,.048,.063,rz+fz-.191,sun(roof,.49))
  }
  if(truck){
   // 3면 폴딩 적재함. 칸막이와 짐끈, 인쇄 없는 종이상자로 생활 풍경을 남긴다.
   const tray=-.857
   box(0,shoulder+.004,tray,1.64,.035,2.359,0x7e9294)
   for(let i=-3;i<=3;i++)trim(i*.206,shoulder+.024,tray,.044,.023,2.276,metal)
   for(const side of [-1,1]){
    box(side*.845,shoulder+.173,tray,.067,.385,2.382,paint)
    box(side*.845,shoulder+.376,tray,.087,.033,2.401,metal)
    for(const v of [-1.959,-.921,.235])trim(side*.884,shoulder+.173,v,.027,.408,.064,metal)
    for(const y of [.113,.226])trim(side*.882,shoulder+y,tray,.02,.023,2.318,sun(paint,.365))
   }
   box(0,shoulder+.18,-2.05,1.766,.384,.08,paint)
   box(0,shoulder+.391,-2.053,1.769,.037,.091,metal)
   box(0,1.32,.366,1.719,.056,.054,metal)
   for(const u of [-.717,.717])box(u,1.258,.373,.048,.683,.062,metal)
   for(const [u,v,h,c] of [[-.348,-.223,.641,0xcc8e58],[.332,-.433,.526,0xeebf79],[-.36,-1.029,.443,0xe3bc8b]]){
    box(u,shoulder+.039+h/2,v,.619,h,.688,c)
    trim(u,shoulder+.042+h,v,.1,.013,.677,0xf2d59f)
    box(u,shoulder+h,v+.346,.107,.139,.011,0xf2d59f)
    trim(u+.141,shoulder+.043+h,v+.177,.118,.014,.163,ivory)
   }
  }else{
   box(0,top+.064,-.824,.921,.098,.827,shade(roof,.23))
   box(0,top+.128,-.824,.837,.067,.743,ivory)
   for(let j=-2;j<=2;j++)trim(0,top+.166,-.824+.103*j,.62,.021,.048,0x8b9ca0)
  }
  if(shuttle){
   // 학원 이름을 임의로 만들지 않고 통학 표지와 어린이 승하차등만 넣는다.
   for(const s of [-1,1]){
    for(const end of [-1,1])for(let j=0;j<2;j++){
     const [u,v]=xy(s*(b-.166-.161*j),end===1?fz-.241:-rz+.213)
     const lamp=j?0xffb22c:0xcf573b
     p.rod([u,top,v],[u,top+.056,v],.082,ink,4,.082,false)
     p.rod([u,top+.056,v],[u,top+.135,v],.071,lamp,5,.052,false)
     p.disk(u,top+.135,v,.052,.052,lamp,5)
    }
    trim(s*w,shoulder-.094,-.512,.033,.103,2.897,0x344553)
    trim(s*w,shoulder-.158,.788,.054,.064,.217,metal)
   }
   box(0,top+.107,fz-.191,1.043,.221,.216,ink)
   art?.sign('어린이',...at(0,top+.115,fz-.069),.727,.179,yaw,0xffdf73)
   box(0,shoulder+.256,-rear-.039,.937,.317,.071,0xfad256)
   art?.sign('통학차량',...at(0,shoulder+.256,-rear-.085),.838,.258,yaw+Math.PI,ink)
  }
 }
 // 앞유리 반사 띠. 기울어진 유리 면 위에서만 보인다.
 const pane=(u:number,t:number):V=>at(u*(a-.172+(b-a+.037)*t),shoulder+.046+(top-shoulder-.11)*t,nose+.006+(fz-nose)*t)
 for(const [u,d] of [[-.633,.146],[-.449,.046],[.66,.092]])
  p.quad(pane(u,.04),pane(u+d,.04),pane(u+d+.223,.953),pane(u+.223,.953),0x7ba6b1)
 // 뒷유리 열선과 와이퍼, 보닛의 좁은 반사광은 차 방향이 달라도 차종을 쉽게 구별하게 한다.
 const back=(u:number,t:number)=>at(u*(a-.171+(b-a+.036)*t),shoulder+.049+(top-shoulder-.11)*t,-rear-.012+(rear-rz)*t)
 for(let j=1;j<=5;j++)p.quad(back(-.953,j*.145),back(.953,j*.145),back(.953,j*.145+.019),back(-.953,j*.145+.019),0x7d989d)
 p.beam(back(-.66,.09),back(.286,.2),.026,.024,ink)
 for(const u of [-.64,.19])p.beam(pane(u,.037),pane(u+.542,.12),.025,.023,ink)
 p.quad(at(-w*.57,shoulder+.006,nose+.08),at(-w*.43,shoulder+.006,nose+.08),
   at(-w*.27,shoulder+.006,l-.221),at(-w*.44,shoulder+.006,l-.221),sun(paint,.173))
 const grille=long?.724:suv?.812:.732
 box(0,.518,l-.015,grille,.212,.064,ink)
 for(const y of [.478,.55])trim(0,y,l+.021,grille-.072,.019,.018,metal)
 box(0,.689,l-.014,.126,.056,.056,ivory)
 for(const s of [-1,1]){
   box(0,.335,s*(l-.04),w*1.59,.081,.084,shade(paint,.62))
   trim(0,.391,s*(l+.014),.428,.122,.026,0xecf3eb)
   trim(0,.392,s*(l+.031),.254,.028,.009,0x526069)
   box(s*(w-.313),shoulder-.249,l-.021,.336,.151,.075,ink)
   trim(s*(w-.31),shoulder-.226,l+.022,.285,.094,.029,0xfff6c1)
   trim(s*(w-.18),shoulder-.261,l+.03,.048,.117,.029,amber)
   box(s*(w-.314),shoulder-.233,-l+.014,.362,.193,.074,0xad3540)
   trim(s*(w-.304),shoulder-.246,-l-.031,.24,.041,.028,0xffb07b)
   if(!long)p.beam(at(s*a,shoulder+.032,-.26),at(s*b,top-.043,-.265),.086,.066,ink)
   const mirror=truck?1.479:long?1.112:.73
   p.beam(at(s*(w-.023),shoulder-.165,mirror),at(s*(w+.09),shoulder+.067,mirror-.006),.055,.054,ink)
   box(s*(w+.098),shoulder+.091,mirror,.171,long?.191:.113,.154,paint)
   trim(s*(w+.098),shoulder+.091,mirror-.081,.13,long?.138:.073,.013,metal)
  trim(s*(w-.299),.552,-l-.052,.171,.02,.015,0xffd3a5)
  p.beam(at(s*(w+.006),shoulder-.137,-l+.347),at(s*(w+.006),shoulder-.137,l-.36),.014,.027,sun(paint,.46))
  for(const q of truck?[.903]:long?[-1.641,-.81,.139,.891]:[-1.1,.006]){
   const b0=at(s*(a+.007),shoulder+.05,q),b1=at(s*(b+.007),top-.077,q+.116)
   p.quad(b0,b1,at(s*(b+.007),top-.077,q+.252),at(s*(a+.007),shoulder+.05,q+.136),0x78a5b4)
  }
  if(!truck)p.beam(at(s*w,.32,-.228),at(s*w,shoulder-.134,-.228),.012,.016,shade(paint,.42))
  p.beam(at(s*(w-.351),shoulder+.008,nose+.068),at(s*(w-.293),shoulder+.008,l-.246),.014,.016,shade(paint,.22))
   for(const q of truck?[.947]:[-.943,-.027])trim(s*w,shoulder-.179,q,.028,.048,.182,metal)
   if(suv)box(s*(b-.076),top+.041,(fz-rz)/2,.053,.088,rz+fz-.25,0x718187)
   for(const v of [-l+.657,l-.672]){
    const hub=(out:number)=>at(s*(w+out),r,v)
    const rim=(j:number,extra:number)=>at(s*(w+.012),r+(r+extra)*Math.sin(j*Math.PI/9),v+(r+extra)*Math.cos(j*Math.PI/9))
    for(let j=0;j<9;j++)p.quad(rim(j,.007),rim(j+1,.007),rim(j+1,.061),rim(j,.061),suv?ink:shade(paint,.41))
    // 같은 축에 포개진 원통 대신 타이어 한 개와 휠의 동심 원판을 쓴다.
    p.rod(hub(-.167),hub(.023),r,rubber,12)
    const wheelFace=(out:number,radius:number,color:number,n:number)=>{
     const edge=(i:number)=>at(s*(w+out),r+radius*Math.sin(i*2*Math.PI/n),v+radius*Math.cos(i*2*Math.PI/n))
     for(let i=0;i<n;i++)p.tri(hub(out),edge(i),edge(i+1),color)
    }
    wheelFace(.041,r*.673,metal,12)
    wheelFace(.045,r*.506,ink,10)
    for(let j=0;j<5;j++){
     const t=j*Math.PI*.4
     const spoke=(len:number,d:number)=>at(s*(w+.06),r+len*Math.sin(t)+d*Math.cos(t),v+len*Math.cos(t)-d*Math.sin(t))
     p.quad(spoke(0,-.022),spoke(r*.531,-.022),spoke(r*.531,.022),spoke(0,.022),metal)
    }
    if(detailPilot){
     wheelFace(.075,r*.219,0x91a9b4,7)
     wheelFace(.083,r*.129,ink,6)
    }
    art?.shadow(...xy(s*(w-.02),v),.278,.45,yaw)
   }
 }
 if(detailPilot){
  // 전조등과 후미등 안에 광원을 나누고 사이드 스커트와 리어 스포일러를 더한다.
  for(const s of [-1,1]){
   trim(s*(w-.348),shoulder-.247,l+.046,.213,.021,.013,0xf9f7e5)
   trim(s*(w-.297),shoulder-.276,-l-.044,.334,.022,.018,0xff7158)
   trim(s*(w-.241),.372,l+.022,.16,.056,.018,0xabc7ce)
   box(s*(w-.041),.264,-.02,.048,.074,2*l-2.109,ink)
   if(!long){
    const start=at(s*a,shoulder+.036,.325),end=at(s*b,top-.068,.193)
    p.beam(start,end,.034,.035,0x41606a)
    p.beam(at(s*a,shoulder+.038,-.911),at(s*b,top-.091,-.814),.034,.053,ink)
   }
  }
  trim(0,.611,l+.017,grille-.041,.015,.026,metal)
  trim(0,.325,l+.022,grille,.061,.024,ink)
  if(!truck){
   p.beam(at(-b*.846,top-.045,-rz-.042),at(b*.846,top-.045,-rz-.042),.109,.036,roof)
   p.beam(at(-.136,top-.061,-rz-.042),at(.136,top-.061,-rz-.042),.128,.02,0xe45845)
  }
 }
 if(!mini&&!long){
  trim(0,top+.008,(fz-rz)*.5,.933,.015,.655,ink)
  trim(0,top+.018,(fz-rz)*.5,.862,.009,.591,0x406275)
  trim(0,top+.025,(fz-rz)*.5-.203,.849,.011,.053,0x5b8490)
 }
 box(0,top+.048,-rz+.105,.069,.099,.141,shade(roof,.32))
 if(!art)return
 art.shadow(x,z,w*1.56,l*1.22,yaw)
 art.shadow(x,z,w*1.13,l*1.05,yaw)
 art.walk.solid.polygon(corners(x,z,w*2,l*2-.08,yaw))
}

// 사진지도와 같은 두 주차열. 기존 학교 펜스와 체육관 벽을 침범하지 않도록 간격만 압축한다.
export function campusParking(a:TownArt){
 const yaw=-.0244,p=a.brush(0,-39,'bare',50),asphalt=a.brush(0,-39,'road',50)
 const at=(u:number,v:number)=>offset(-49,-46.61,u,v,yaw)
 const paint=(u:number,v:number,w:number,d:number,c:number,y=-.007)=>p.floor(...point(at(u,v),y),w,d,c,yaw)
 asphalt.poly([at(-2,-.64),at(99,-.64),at(99,16.72),at(33,16.72),at(33,13),at(-2,13)],-.021,0x929b9e)
 // 서쪽 끝 비어 있던 후면 여유 폭에 두 면을 추가하고 기존 주차열은 보존한다.
 for(const u of [35.6,39.28]){
  const v=13.67
  paint(u,v,3.64,5.25,ivory,-.012)
  paint(u,v,3.48,5.05,0x397fb6,-.01)
  const mark=(x:number,z:number)=>at(u+x,v+z)
  p.disk(...point(mark(-.236,-.891),-.004),.165,.165,ivory,12)
  const line=(a:number,b:number,c:number,d:number)=>p.stripe(mark(a,b),mark(c,d),-.005,.125,ivory,.044)
  line(-.24,-.61,-.119,.18);line(-.15,-.22,.312,-.22);line(-.119,.18,.47,.18)
  line(.47,.18,.717,.696);line(.717,.696,.896,.629)
  for(let i=0;i<19;i++){
   const t=(i+2)*Math.PI/12,r=t+Math.PI/12
   line(-.279+.5*Math.cos(t),.397+.5*Math.sin(t),-.279+.5*Math.cos(r),.397+.5*Math.sin(r))
  }
  for(const s of [-1,1])paint(u+s*.859,v+2.125,.571,.139,ink,-.005)
 }
 const occupied=[[1,2,5,6,7,11,12,13,16,19,20,21,25,27,30,31,33],[1,3,4,8,9,11,14,15]]
 if(detailPilot){
  occupied[0].push(3,8,10,15,22,28,32)
  occupied[1].push(2,6,12)
 }
 const palette=[0xf4f2e7,0x416175,0xd6d9d7,0xa95848,0xe6eadf,0x638887,0x37517b,0xf5efd1]
 for(const row of [0,1]){
  const count=row?17:35,begin=row?47:0,v=2.67+11.04*row,dir=row?1:-1
  paint(begin+count*1.35,v+dir*2.556,count*2.7,.09,ivory)
  for(let j=0;j<=count;j++){
   const u=begin+2.7*j
   paint(u,v,.083,5.117,ivory)
   if(j===count)break
   const [x,z]=at(u+1.35,v)
   const brush=a.brush(x,z)
   for(const s of [-1,1]){
    const xy=at(u+1.35+s*.648,v+dir*1.923)
    brush.box(...point(xy,.051),.53,.139,.163,ink,yaw)
    brush.floor(...point(xy,.124),.235,.163,amber,yaw)
   }
   if(occupied[row].includes(j)){
    const id=j+row*2
    const service:Vehicle|undefined=!detailPilot?undefined:row===1&&j===4?['van',0xeae5dc,yaw+Math.PI]:row===0&&j===20?['van',0x506f7f,yaw]:undefined
    parked(a,x+.07*Math.sin(j),z+.117*Math.sin(j*2.31),service??[id%5===2?'suv':id%3===0?'compact':'sedan',palette[id%8],
       yaw+Math.PI*((j+row)%3===0?1-row:row)+.026*Math.sin(4*j)])
   }
  }
 }
 for(let i=0;i<18;i++)paint(1.21+5.35*i,8.21,2.12,.078,ivory)
 for(const x of [8,39,70,91]){
  paint(x,6.96,1.48,.146,ivory)
  p.poly([at(x-.67,6.53),at(x-.67,7.39),at(x-1.35,6.96)],-.006,ivory)
 }
 for(let i=0;i<9;i++)paint(46-1.35,5.67+1.156*i,2.87,.521,ivory)
 for(let i=0;i<29;i++){
  const xy=at(-.38+i*3.394,-.302)
  p.box(...point(xy,.064),3.362,.167,.292,0xe4d8c7,yaw)
 }
}

// 실제 주차장 위치를 뜻하지 않는 시범 배치. 북쪽 안길을 향해 열린 주차면과 보행로 사이에 완충 띠를 둔다.
export function parkingBays(art:TownArt){
 const rows:[number,(Vehicle|null)[]][]=[
  [106.63,[['compact',0x5ca9a3,-.029],['sedan',0xf5f1e7,Math.PI+.012],null,['suv',0x486789,.027]]],
  [124.22,[['sedan',0xa5b9c3,.014],null,['compact',0xe99a54,Math.PI-.031],['suv',0xf7f1e2,-.015]]]
 ]
 if(detailPilot){
  rows[0][1][0]=['shuttle',0xffb623,-.024]
  rows[1][1][0]=['truck',0x5487ab,.017]
   rows[1][1][1]=['compact',0xd97b63,Math.PI-.015]
  rows[1][1][3]=['van',0xede8d7,-.023]
 }
 for(const [x,spaces] of rows){
  const z=-90.88,step=2.64,width=step*spaces.length,p=art.brush(x,z)
  art.brush(x,z,'road').floor(x,-.016,z,width+.36,5.86,0x879698)
  p.floor(x,-.004,z+2.427,width,.086,ivory)
  for(let i=0;i<=spaces.length;i++)p.floor(x+(i-spaces.length/2)*step,-.005,z-.074,.076,5.07,ivory)
  for(const [i,car] of spaces.entries()){
   const u=x+(i+.5-spaces.length/2)*step
   for(const s of [-1,1]){
    p.box(u+.645*s,.061,z+1.96,.573,.148,.162,ink)
    p.box(u+.645*s,.137,z+1.96,.313,.014,.158,amber)
   }
   if(car)parked(art,u+(i%2?.028:-.043),z-.312+.056*(i%3),car)
   else{
    p.floor(u,-.006,z-1.824,1.051,.53,0x436e73)
    art.brush(u,z,'ink',36).floor(u,.004,z-1.824,.81,.429,ivory,0,art.letters.uv('방문'))
   }
  }
  for(let i=0;i<10;i++)p.box(x+(i-4.5)*width/10,.052,z+2.68,width/10-.021,.14,.222,0xe6dec9)
 }
 const x=116.14,z=-89.8,p=art.brush(x,z)
 p.box(x,.891,z,.107,1.823,.108,ink)
 p.box(x,.197,z,.296,.412,.273,0xa9b4ad)
 p.box(x,1.781,z,.956,.927,.11,ivory)
 p.panel(x,1.78,z+.061,.879,.853,0,0x356f91)
 art.sign('P',x,1.925,z+.074,.418,.588,0,ivory)
 art.sign('8단지',x,1.529,z+.074,.61,.209,0,ivory)
 art.shadow(x,z,.39,.34);art.walk.solid.dot(x,z,.154)
}
