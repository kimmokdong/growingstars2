import type {TownArt} from './art'
import type {Wall} from './buildings'
import type {V} from './paint'
import {crossings,type RailLine} from './railMotion'

const metal=0x456177,blue=0x215184,teal=0x40bcaf,milk=0xf6f2df,wall=0xd2dedb,iron=0x304352

/** 야당역의 선로와 만나는 양쪽 입면. 광장 쪽 기존 출입구와 이동 경계는 유지한다. */
export function stationEnd(w:Wall,h:number){
 const r=w.width/2,opening=4.53
 w.skin(0,4.84,0,w.width,h-4.84,wall,false,0xb2c3cf)
 for(const s of [-1,1]){
  const u=s*(r+opening)/2
  w.skin(u,-.06,0,r-opening,4.93,wall,false,0xa3b5c0)
  w.box(u,.273,.081,r-opening,.55,.17,metal)
  w.glass(u,2.39,.013,2.76,2.55,2,0xabdaed)
  for(const x of [-1.44,0,1.44])w.box(u+x,2.39,.114,.135,2.72,.24,milk)
  for(const y of [1.06,3.67])w.box(u,y,.114,3.04,.115,.28,metal)
  w.box(s*(opening+.23),2.51,.25,.56,5.04,.7,0x9fbac2,0x546a7d)
  w.box(s*(opening+.23),.58,.332,.59,1.17,.69,blue)
  // 터널 안쪽 어두운 벽면과 승강장 끝. 양쪽 구멍으로 반대편 초지가 다 보이지 않게 한다.
  w.box(s*(opening+.04),2.339,-12.6,.16,4.84,25.23,0x445363,0x243344)
  w.box(s*4.087,.312,-12.7,.792,.68,25.22,0x687b83)
  w.box(s*3.83,.662,-12.68,.157,.028,25.24,0xf8ca66)
  for(let j=0;j<7;j++){
   const v=-.55-3.85*j
   w.box(s*4.351,2.55,v,.261,4.49,.424,0x647986)
   w.box(s*4.27,3.758,v-1.2,.19,.141,1.97,0xffe5a2)
  }
 }
 w.box(0,4.831,-12.64,9.3,.309,25.64,iron)
 w.box(0,4.952,.563,w.width+.16,.462,1.27,blue)
 w.box(0,4.777,1.222,w.width+.24,.097,.139,teal)
 w.box(0,11.63,.117,w.width+.05,.538,.252,blue)
 w.box(0,11.948,.148,w.width+.12,.138,.327,milk)
 for(let i=-4;i<=4;i++){
  const u=i*w.width/9
  w.glass(u,8.831,.041,w.width/9-.073,4.71,i+6,0xa0cce0)
  w.box(u-w.width/18,8.831,.118,.088,4.84,.222,0xf1ead3)
 }
 for(const y of [6.39,9.71,11.187])w.box(0,y,.115,w.width,.17,.29,metal)
 w.box(0,6.986,.372,11.57,2.21,.471,blue)
 w.box(0,5.947,.591,11.65,.218,.206,teal)
 w.text('야당역',-1.13,7.083,.622,4.095,1.246,milk)
 w.text('Yadang',3.137,7.01,.623,2.896,.69,0xe0f3f3)
 w.p.rod(w.at(-4.504,7.078,.57),w.at(-4.504,7.078,.68),.807,0xa5e2bf,24)
 w.text('K328',-4.504,7.078,.69,1.336,.545,0x164851)
}

export function stationRoof(art:TownArt,h:number){
 // 아치형 채광창. 옥상 기계실 서쪽, 두 선로 사이의 중앙축을 따른다.
 const x=657.73,z=-542,p=art.brush(x,z,'solid',48),yaw=-.254
 const at=(a:number,d:number,t=0):V=>{
  const u=4.14*Math.sin(a)
  return [x+u*Math.cos(yaw)+d*Math.sin(yaw),h+.22+1.69*Math.cos(a)+t,z+d*Math.cos(yaw)-u*Math.sin(yaw)]
 }
 for(const center of [-12,1,14]){
  const a=center-5.88,b=center+5.88
  for(let i=0;i<12;i++){
   const j=Math.PI*(i/12-.5),k=j+Math.PI/12
   p.quad(at(j,a),at(j,b),at(k,b),at(k,a),i===7||i===8?0x91bdd1:i%2?0x6da2bc:0x679cb8)
   for(let r=0;r<=4;r++)p.beam(at(j,a+r*2.94,.044),at(k,a+r*2.94,.044),.166,.15,r%4?0x95c3ce:milk)
   if(i%3===0)p.beam(at(j,a,.04),at(j,b,.04),.094,.11,milk)
   for(const end of [a,b])p.tri(at(j,end),at(k,end),at(0,end,-1.69),metal)
  }
 }
 for(const side of [-1,1]){
  p.beam(at(side*Math.PI/2,-18.25),at(side*Math.PI/2,20.28),.5,.49,milk)
  for(let i=-9;i<=9;i++){
   const d=i*2.66
   const from=at(side*Math.PI/2,d,-.121)
   const to:V=[from[0]+4.46*side,from[1],from[2]+1.15*side]
   p.beam(from,to,.118,.137,0x6393ac)
  }
 }
}

// 2D로 포장된 다른 교차부에서는 짧은 덮개 안으로 열차가 내려간다.
// 야당과선교 밑에는 시야를 가리는 덮개를 설치하지 않는다.
export function railTunnels(art:TownArt,lines:RailLine[]){
 if(lines.length!==2)return
 for(const [z0,width] of crossings)for(const d of [-1,1]){
  const z=z0+d*(width+19)
  const a=lines[0].byZ(z),b=lines[1].byZ(z),x=(a.x+b.x)/2
  const yaw=lines[0].frame(a.s).yaw
  const p=art.brush(x,z,'solid',36)
  const box=(u:number,y:number,v:number,w:number,h:number,l:number,c:number,lo=c)=>
   p.box(x+u*Math.cos(yaw)+d*v*Math.sin(yaw),y,z+d*v*Math.cos(yaw)-u*Math.sin(yaw),w,h,l,c,yaw,lo)
  box(0,3.123,0,8.47,.46,26,0x899ca7,iron)
  box(0,3.373,0,8.08,.093,25.83,0x6a8186)
  for(const s of [-1,1]){
   box(s*4.036,1.49,0,.368,3.18,26,0xadc1bc,0x52676a)
   box(s*4.064,3.378,0,.231,.294,26,0xc8d1ca)
   for(let i=0;i<7;i++)box(s*4.126,1.68,4.16*i-12.46,.326,3.336,.476,0xc4c9ba,0x76858e)
   box(s*4.07,1.4,13,.627,2.91,.517,0xb6c7c5,0x576b76)
   for(let j=0;j<3;j++)box(s*4.07,.528+.29*j,13.25,.626,.123,.056,0xffc144)
  }
  for(let i=0;i<7;i++)box(0,3.416,4.16*i-12.46,8.13,.062,.13,0xc3c7b9)
  box(0,3.207,13.022,8.92,.672,.603,metal)
  box(0,3.336,13.325,8.3,.136,.07,teal)
 }
}
