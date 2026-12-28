import type {Wall} from './buildings'
import {shade} from './paint'

const brass=0xe1ac55,brick=0xe2976c,stone=0xe4ddd0,ink=0x29415d
export const upperStep=3.54

// 사진 지도 '학교 이름이 있는 벽과 유리 모서리'. 도로에서 보이는 동쪽 두 벽에만 입힌다.
export function easternWing(w:Wall,edge:number,h:number,levels:number){
 const width=w.width,fl=h/levels
 const {p}=w
 w.skin(0,.01,.02,width,h-.12,brick,true,0xc78360,.12)
 for(let j=1;j<=levels;j++){
   w.box(0,j*fl-.137,.068,width,.117,.141,0xf6c881,0xb87656)
 }
 w.box(0,h-.174,.105,width+.05,.33,.207,stone,0xd2b49a)
 w.box(0,.27,.077,width,.58,.158,0x897b70)
 if(edge===9){
   // 4층까지 이어지는 계단실 유리 커튼월. 어두운 알루미늄 끝선, 수평 트랜섬, 환기창.
   const u=-width*.221,size=width*.485
   w.box(u,h/2,.16,size+.152,h-.22,.263,ink)
   for(let j=0;j<levels*2;j++)for(let i=0;i<3;i++){
     const x=u+(i-1)*size/3,y=(j+.5)*fl*.5
     w.glass(x,y,.321,size/3-.044,fl*.5-.063,i+j*3,j%2?0x9aebdc:0x9dd4dd)
     w.box(x,y-fl*.25,.362,size/3,.051,.088,0x56707b)
     if(j%2&&i===1){
       w.panel(x,y-.47,.348,size/3-.103,.765,ink)
       w.glass(x,y-.458,.368,size/3-.187,.673,2,0xa0f3dc)
       w.box(x,y-.827,.42,size/3-.064,.044,.154,0x6a8a8d)
     }
   }
   for(let j=0;j<4;j++)w.box(u+(j-1.5)*size/3,h*.5,.371,.058,h-.13,.102,0x425a67)
   for(const s of [-1,1]){
     const x=u+s*(size*.5+.162)
     w.box(x,h/2,.194,.294,h,.428,0xbc7559)
     w.skin(x,.18,.417,.293,h-.226,0xed9870,true)
   }
   for(let j=0;j<levels;j++)w.window(width*.241,j*fl+1.91,2.289,1.574,3,j,true)
   w.box(u,h+.126,.192,size+.68,.328,.769,stone)
   return
 }
 if(edge===11){
   w.box(0,fl-.342,.226,width,.693,.521,0x475667)
   for(let j=0;j<levels;j++)w.window(0,j*fl+1.71,1.988,1.476,3,j)
   return
 }
 // 창 없는 벽돌 면에 채도가 다른 원형 장식과 세로 글자의 입체 그림자를 따로 그린다.
 w.box(-width*.5+.359,h*.5,.145,.719,h,.348,stone,0xbaa990)
 for(let j=0;j<levels;j++){
   const u=width*.5-.98
   w.window(u,j*fl+1.94,1.248,1.317,2,j)
   w.box(u,j*fl+2.657,.132,1.49,.109,.236,brass)
   for(let k=0;k<3;k++)w.panel(-width*.5+.359,(j+k/3)*fl,.322,.702,.019,0xa99b8d)
 }
 const cx=-1.58,cy=h*.75
 function disk(u:number,y:number,r:number,c:number,d:number){
   p.rod(w.at(u,y,.039),w.at(u,y,d),r,shade(c,.32),24)
   p.rod(w.at(u,y,d),w.at(u,y,d+.029),r,c,24)
 }
 disk(cx-.551,cy+.529,.847,0x6fb7e6,.139)
 disk(cx+1.591,cy-.659,.679,0x43b5a3,.137)
 disk(cx+1.321,cy+.453,.183,0xe78854,.161)
 disk(cx-1.506,cy-.41,.186,0x43876e,.162)
 for(const [x,y,r,c] of [[cx,cy,.86,0x29497a],[cx,cy,1.059,0x315991],[cx,cy,1.264,0x4571af],[cx+1.421,cy-.448,.343,0x24645f]]){
   const at=(i:number,k:number)=>w.at(x+k*Math.cos(i*Math.PI/16),y+k*Math.sin(i*Math.PI/16)*.852,.216)
   for(let i=0;i<32;i++)p.quad(at(i,r),at(i+1,r),at(i+1,r-.093),at(i,r-.093),c)
 }
 const name=(s:string,x:number,y:number,size:number,c:number)=>{
   w.text(s,x+.065,y-.086,.097,size*s.length,size*1.18,0x653922)
   w.text(s,x,y,.145,size*s.length,size*1.18,c)
 }
 name('푸른꿈',-1.164,cy-2.346,1.177,0xffdb66)
 for(const [i,ch] of [...'운정초등학교'].entries())name(ch,1.389,cy+.94-i*1.278,1.083,0x163b75)
 w.box(0,fl-.449,.17,width+.082,.86,.36,0x4d565e,0x3f454a)
 w.box(0,fl-.066,.249,width+.18,.091,.361,0x727e80)
 w.text('운정초등학교 병설유치원',-.63,fl-.503,.364,4.972,.432,0xfdd57a)
 for(const u of [-2.384,.321]){
   w.window(u,1.435,1.782,1.584,3,7)
   for(const s of [-1,1])w.box(u+s*.908,1.435,.176,.1,1.728,.088,0xb14f3f)
 }
}

// 2019년 매트 설치 사진에 보이는 검정 고무판과 빨간 테두리. 바닥 높이는 손대지 않는다.
export function entranceRunner(w:Wall,u:number){
 const [x,z]=w.xy(u,1.376),p=w.art.brush(x,z,'bare')
 p.floor(x,.002,z,2.234,1.314,0x393d44,w.yaw)
 p.floor(x,.004,z,2.172,1.246,0xcd493f,w.yaw)
 p.floor(x,.006,z,1.981,1.051,0x2b3134,w.yaw)
 for(let i=-10;i<=10;i++){
   const [a,b]=w.xy(u,1.376+i*.048)
   p.floor(a,.009,b,1.947,.016,0x555d5f,w.yaw)
 }
 for(const s of [-1,1]){
   const x=u+s*1.539
   w.panel(x,1.359,.327,.752,.565,0x395365)
   w.panel(x,1.359,.334,.707,.51,0xfaffef)
   w.panel(x,1.52,.339,.632,.101,s<0?0x4976a6:0x339575)
   for(let k=0;k<3;k++)w.panel(x,1.205+k*.069,.343,.524,.026,0x9dada9)
 }
}
