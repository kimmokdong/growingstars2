import * as THREE from 'three'
import {Paint,shade,type V} from './paint'
import {TAU,type MapData} from './map'
import type {Garden} from './foliage'
import type {TownArt} from './art'
import {bench,lamp} from './street'

const navy=0x254c57,mint=0x349188,cream=0xfff1ce,honey=0xffba3b,red=0xce5343,oak=0xc4844c

function bed(g:Garden,x:number,z:number,w:number,d:number,tint:number){
 const art=g.art
 const p=art.brush(x,z)
 art.shadow(x,z,w*.71,d*.72)
 art.walk.solid.box(x,z,w,d)
 p.box(x,.18,z,w,.39,d,tint,0,shade(tint))
 p.box(x,.394,z,w+.075,.094,d+.075,cream)
 p.box(x,.45,z,w-.1,.044,d-.1,0x765141)
 const n=Math.floor(Math.max(w,d)*3)
 for(let i=0;i<n;i++){
   const t=(i+.5)/n-.5,s=(i%2-.5)*.26
   const a=x+(w>d?t*w:s),b=z+(w>d?s:d*t)
   const shrubs=g.bed(a,b)
   shrubs.leaves(a,.568,b,.24,.179,.23,[0x549950,0x77b348,0x86be50][i%3],i*2.4)
   shrubs.card('bloom',a+.053,.725,b,.231,.221,i*2.4,.51,[0xff835f,0xffe9b6,0xffb544,0xec6b83][i%4])
 }
}

function station(g:Garden){
 const art=g.art
 const x=626,z=-566,p=art.brush(x,z)
 const stone=art.brush(x,z,'tile')
 stone.disk(x,-.013,z,3.38,3.38,0xe0c69c,40)
 p.disk(x,-.011,z,2.89,2.89,navy,40)
 stone.disk(x,-.009,z,2.77,2.77,0xf2dfb9,40)
 for(let i=0;i<16;i++){
   const a=i*TAU/16
   p.floor(x+2.59*Math.sin(a),-.006,z+2.59*Math.cos(a),.08,i%4?.18:.35,mint,a)
 }
 art.walk.preferred.dot(x,z,3.5)
 art.walk.solid.dot(x,z,.69)
 art.shadow(x,z,.93,.93)
 for(const [y,h,r,c] of [[0,.22,.71,navy],[.22,.24,.55,mint],[.46,.11,.46,honey],[.57,2.81,.17,navy],[2.98,.18,.28,honey]])p.post(x,z,y,h,r,c,12)
 p.box(x,3.76,z,1.65,1.78,.52,navy)
 p.box(x,4.64,z,1.89,.153,.73,honey)
 p.box(x,4.77,z,1.66,.143,.6,mint)
 p.ellipsoid(x,4.99,z,.176,.176,.176,honey)
 for(const side of [-1,1]){
   const v=z+side*.32
   p.ellipsoid(x,3.8,v,.757,.757,.09,cream,24,10)
   for(let j=0;j<12;j++){
     const a=j*TAU/12
     p.box(x+.578*Math.sin(a),3.8+.578*Math.cos(a),v+.071*side,.059,.084,.041,j%3?navy:red)
   }
   const h=v+.1*side
   p.rod([x-.28,4.01,h],[x,3.8,h],.049,navy)
   p.rod([x,3.8,h],[x+.27,4.21,h],.04,navy)
   p.ellipsoid(x,3.8,h,.089,.089,.063,red)
 }
 p.box(x,2.33,z,2.68,.75,.296,mint)
 p.box(x,2.706,z,2.75,.066,.35,cream)
 for(const side of [-1,1]){
   p.panel(x,2.33,z+side*.19,2.62,.69,0,mint)
   art.sign('야당역',x,2.33,z+side*.206,2.04,.65,side===1?0:Math.PI)
 }
 for(const u of [623.84,628.01])bed(g,u,-564.4,1.34,.63,mint)
 bench(art,625.94,-563.51,Math.PI)
 bed(g,632.24,-565.1,.76,3.41,navy)
 // 역 앞 자전거 거치대
 for(let j=0;j<3;j++){
   const u=624.48+j*.82,v=-568.78
   for(const s of [-1,1]){
     const b=v+.57*s
     for(let i=0;i<12;i++){
       const at=(a:number):V=>[u,.309+.287*Math.sin(a),b+.287*Math.cos(a)]
       p.rod(at(i*TAU/12),at((i+1)*TAU/12),.044,navy,5)
     }
     p.rod([u,.31,b],[u,.92,b-.22*s],.043,[red,mint,honey][j])
     p.rod([u,.31,v],[u,.31,b],.032,navy)
     p.rod([u,.31,v],[u,.82,b-.22*s],.034,[red,mint,honey][j])
   }
   p.box(u,.95,v+.35,.16,.08,.29,navy)
   p.box(u,1.02,v-.35,.54,.069,.078,navy)
   art.walk.solid.box(u,v,.5,1.79)
   art.shadow(u,v,.39,1.12)
 }
}

function terrace(art:TownArt,x:number,z:number,color:number){
 const p=art.brush(x,z)
 art.shadow(x,z,1.41,1.43,0,true)
 art.walk.solid.dot(x,z,.55)
 p.post(x,z,0,2.73,.043,navy)
 p.post(x,z,.73,.08,.566,oak,14)
 for(let j=0;j<12;j++){
   const at=(a:number):V=>[x+1.27*Math.sin(a),2.24,z+1.27*Math.cos(a)]
   const a=at(j*TAU/12),b=at((j+1)*TAU/12),c=j%2?cream:color
   p.tri([x,2.72,z],a,b,c)
   p.quad(a,b,[b[0],2.12,b[2]],[a[0],2.12,a[2]],shade(c,.09))
 }
 p.ellipsoid(x,2.76,z,.09,.083,.09,honey)
 for(const s of [-1,1]){
   const b=z+s*.89
   p.post(x,b,0,.44,.157,navy)
   p.post(x,b,.44,.093,.28,color)
   p.box(x,.69,b+s*.23,.49,.42,.087,color)
   art.walk.solid.dot(x,b,.283)
   p.post(x+.29*s,z,.81,.204,.077,cream,8,.092)
   p.post(x+.29*s,z,1.014,.022,.094,navy)
 }
}

function movies(g:Garden){
 const art=g.art
 const x=523.94,z=-563.95,p=art.brush(x,z)
 art.walk.solid.box(x,z,2.16,1.19)
 art.shadow(x,z,1.65,1.13)
 p.box(x,.57,z,2.1,1.16,1.19,red)
 for(let j=-4;j<=4;j++)p.box(x+j*.22,.58,z+.611,.114,1.016,.046,cream)
 for(const side of [-1,1]){
   p.box(x+side*.99,1.63,z,.084,1.56,.976,navy)
   p.box(x+side*.99,1.61,z+.512,.087,1.55,.084,honey)
 }
 p.box(x,1.18,z,2.35,.117,1.42,navy)
 p.box(x,1.8,z-.45,2.02,1.19,.074,0x6a4035)
 p.box(x,2.56,z,2.56,.651,1.56,red)
 art.sign('팝콘',x,2.56,z+.793,.84,.55)
 for(const h of [2.251,2.91]){
   p.box(x,h,z,2.63,.085,1.59,honey)
   for(let i=-6;i<=6;i++)p.ellipsoid(x+.19*i,h,z+.8,.047,.047,.047,cream,6,3)
 }
 for(const s of [-1,0,1]){
   const a=x+s*.52
   p.post(a,z+.253,1.24,.36,.137,cream,9,.195)
   p.post(a,z+.253,1.38,.119,.177,red)
   for(let j=0;j<8;j++)p.ellipsoid(a+.106*Math.sin(j),1.602+.04*(j%2),z+.253+.106*Math.cos(j),.083,.074,.083,j%2?honey:cream,6,3)
 }
 for(let i=0;i<11;i++){
   const u=521+i*1.47,v=-566.6+i*.146
   p.floor(u,.005,v,.81,.81,navy,-.099)
   for(let j=0;j<10;j++){
     const at=(k:number):V=>[u+(k%2?.143:.33)*Math.sin(k*Math.PI/5),.007,v-(k%2?.143:.33)*Math.cos(k*Math.PI/5)]
     p.tri([u,.007,v],at(j+1),at(j),honey)
   }
 }
 bed(g,531.8,-562.82,3.42,.72,red)
 bench(art,528.9,-562.62,Math.PI)
}

function mart(g:Garden){
 const art=g.art
 const p=art.brush(-787,-231)
 // 서로 포개진 손수레. 바퀴, 바구니, 손잡이의 색을 분리한다.
 for(let i=0;i<4;i++){
   const x=-783.8+i*.66,z=-229.66
   for(const s of [-1,1]){
     const b=z+s*.34
     for(const k of [-1,1]){
       const a=x+k*.442
       p.ellipsoid(a,.11,b,.111,.111,.062,navy)
       p.rod([a,.187,b],[a,.93,b],.027,0x8aa8ae)
     }
     p.rod([x-.48,.213,b],[x+.48,.213,b],.044,navy)
     for(let j=0;j<=4;j++)p.box(x,.454+.119*j,b,1.01,.029,.033,0xaac7ce)
     for(let j=-2;j<=2;j++)p.box(x+.158*j,.7,b,.024,.46,.028,0x809ea8)
   }
   p.box(x,.46,z,.95,.067,.687,0x819cac)
   p.box(x-.44,.96,z,.118,.111,.83,honey)
   art.shadow(x,z,.778,.537)
 }
 art.walk.solid.box(-782.81,-229.66,3.13,.78)
 for(let i=0;i<3;i++){
   const x=-792.6+1.07*i,z=-229.44
   p.box(x,.38,z,.99,.74,.8,oak,0,shade(oak))
   for(let j=0;j<3;j++)p.box(x,.21+.21*j,z+.42,.97,.039,.054,0x845839)
   for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
     p.ellipsoid(x+a*.27,.819+.07*Number(!a&&!b),z+b*.225,.141,.145,.142,[0xe96246,0xf9aa2c,0xa5cb53][i],7,4)
     p.post(x+a*.27,z+b*.225,.935,.072,.019,0x547345)
   }
   art.shadow(x,z,.7,.63)
 }
 art.walk.solid.box(-791.53,-229.44,3.14,.89)
 for(const x of [-789.7,-784.1]){
   p.post(x,-227.12,0,.83,.114,navy)
   p.post(x,-227.12,.61,.176,.119,honey)
   art.walk.solid.dot(x,-227.12,.118)
 }
 for(const x of [-790.76,-783.24])bed(g,x,-225.16,2.7,.79,navy)
 lamp(art,-781.3,-225.6,.91)
}

// 잔물결과 노가 달린 작은 배. 선체를 수면 위로 띄우고 실제 보행교 판정과 겹치지 않게 둔다.
function skiff(art:TownArt,x:number,z:number){
 const p=art.brush(x,z)
 p.disk(x,-.018,z,2,.949,0x4599a4,24)
 const n=16
 const at=(i:number,r:number,y:number):V=>{
   const a=i*TAU/n,t=Math.cos(a)
   return [x+1.67*t*r,y+.119*t*t,z+.68*Math.sin(a)*r]
 }
 for(let i=0;i<n;i++){
   p.quad(at(i,.74,-.14),at(i+1,.74,-.14),at(i+1,1,.316),at(i,1,.316),red)
   p.quad(at(i,1,.316),at(i+1,1,.316),at(i+1,.915,.314),at(i,.915,.314),cream)
   p.quad(at(i,.915,.314),at(i+1,.915,.314),at(i+1,.724,.05),at(i,.724,.05),oak)
   p.tri(at(i,.737,.04),at(i+1,.737,.04),[x,.05,z],0x98673e)
 }
 for(const dir of [-1,1]){
   p.box(x+.576*dir,.282,z,.26,.083,1.12,0xf2c784)
   p.rod([x+dir*.5,.347,z-.35],[x+dir*1.03,.46,z+.922],.032,oak,6)
   p.box(x+dir*1.03,.46,z+.922,.179,.055,.503,honey,.4*dir)
 }
}
function lilies(g:Garden,x:number,z:number){
 const art=g.art
 const p=art.brush(x,z)
 for(let i=0;i<14;i++){
   const u=x+Math.sin(i*2.4)*Math.sqrt(i)*.376,v=z+.28*Math.cos(i*2.4)*Math.sqrt(i)
   if(!art.walk.solid.water.contains(u,v,0)||art.walk.solid.bridge.contains(u,v,.34))continue
   g.bed(u,v).card('lotus',u,-.009+.0007*i,v,.552,.381,i*.3,0,i%2?0x72ad61:0x4c926a)
   if(i%4)continue
   for(let j=0;j<5;j++){
     const a=j*TAU/5
     p.ellipsoid(u+.056*Math.cos(a),.045,v+.056*Math.sin(a),.049,.064,.043,i%3?cream:0xf69ba6,5,3)
   }
   p.ellipsoid(u,.09,v,.044,.06,.044,honey,5,3)
 }
}

function lake(g:Garden){
 const art=g.art,p=art.brush(370,-1186)
 skiff(art,215.48,-1606.04)
 for(const [x,z] of [[215.97,-1608.41],[207.54,-1605.94],[208.01,-1613.18],[363.71,-1189.16],[373.52,-1188.97],[224.61,-1572.06]])lilies(g,x,z)
 // 호숫가 그늘 쉼터와 분수 전망 구간. 산책길 가운데와 물가 접근부는 비워 둔다.
 const deck=art.brush(370,-1184,'timber')
 for(let i=0;i<19;i++){
   const x=367.87+.414*i
   deck.floor(x,.001,-1184.46,.402,4.26,i%3?0xe7bc80:0xe0ae71)
 }
 for(const k of [-1,1])p.box(371.63,.011,-1184.46+2.12*k,7.91,.052,.082,oak)
 const sx=372.8,sz=-1186.04
 art.walk.solid.box(sx,sz,2.57,.119)
 for(const u of [-1.13,1.13]){
   p.post(sx+u,sz,0,1.37,.069,navy)
   p.post(sx+u,sz,1.37,.072,.082,honey)
 }
 p.box(sx,.974,sz,2.51,.61,.12,mint)
 p.box(sx,1.3,sz,2.57,.068,.17,cream)
 art.sign('운정호수공원',sx,.981,sz+.067,2.18,.391)
 for(let j=0;j<16;j++){
   const at=(i:number):V=>[sx+1.14+.292*Math.sin(i*TAU/16),.781+.292*Math.cos(i*TAU/16),sz+.139]
   p.rod(at(j),at(j+1),.075,j%4===0?cream:0xfa7040,6)
 }
 for(const [x,z] of [[365.14,-1186.34],[376.51,-1185.29],[365.5,-1182.77],[375.73,-1182.33]]){
   for(let i=0;i<11;i++){
     const u=x+.736*Math.sin(i*2.4),v=z+.552*Math.cos(i*1.97)
     if(art.walk.walkable(u,v,.33)&&!art.walk.preferred.contains(u,v,.53))g.place(i%3?'grass':i%2?'lilac':'white',u,v,.91)
   }
 }
 const spray=new Paint()
 for(let j=0;j<9;j++){
   const a=j*TAU/9
   let prev:V=[0,0,0]
   for(let k=1;k<=11;k++){
     const t=k/11,r=2.23*t
     const next:V=[r*Math.cos(a),7.15*t*(1-t),r*Math.sin(a)]
     spray.rod(prev,next,.06-.019*t,k%3?0x8ce8f1:0xd3ffff,5)
     prev=next
   }
   spray.ellipsoid(prev[0],.039,prev[2],.37,.062,.31,0xcdfbfa)
   spray.ellipsoid(1.81*Math.cos(a),1.91+(j%3)*.12,1.81*Math.sin(a),.062,.117,.062,0xf2ffff)
 }
 for(let j=0;j<5;j++){
   const a=j*TAU/5
   spray.rod([0,0,0],[.34*Math.cos(a),1.99+j*.19,.34*Math.sin(a)],.098,0x9ce8fb,7)
   spray.ellipsoid(.34*Math.cos(a),2.09+j*.19,.34*Math.sin(a),.126,.19,.126,0xfff9eb)
 }
 const mesh=new THREE.Mesh(spray.build(),new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide}))
 mesh.position.set(368.87,-.012,-1189.61)
 art.add(mesh)
 art.animators.push((t,pos)=>{
   if(Math.hypot(pos.x-370,pos.z+1191)<41)mesh.scale.y=.89+.12*Math.sin(t*2.79)+.08*Math.sin(t*1.3)
 })
 for(const x of [366.51,373.3]){
   for(let j=0;j<6;j++){
     const u=x+.25*j,v=-1187.12+.11*Math.sin(j)
     if(!art.walk.solid.water.contains(u,v,.09))continue
     g.rock(u,v,.46,'river')
     for(const k of [-1,1])p.rod([u,.01,v],[u+.11*k,.46+.1*(j%3),v-.076],.029,0x739c50)
   }
 }
 bench(art,373.15,-1184.39,Math.PI)
 lamp(art,374.57,-1184.41,.91)
 bench(art,221.9,-1564.66,Math.PI)
 bed(g,221.92,-1563.64,2.46,.68,mint)
 for(const [x,z,k] of [[207.66,-1609.68,1],[208.31,-1609.03,.62],[208.64,-1608.17,.61],[367,-1188,.96],[366.2,-1188.32,.57],[224,-1572,1]]){
   const q=art.brush(x,z)
   q.disk(x,-.009,z,.64*k,.466*k,0xc2f1e5)
   q.disk(x,-.006,z,.578*k,.41*k,0x61b7c4)
   q.ellipsoid(x,.116*k,z,.39*k,.233*k,.247*k,cream)
   q.ellipsoid(x-.22*k,.367*k,z,.2*k,.208*k,.201*k,honey)
   q.ellipsoid(x-.421*k,.339*k,z,.109*k,.046*k,.093*k,0xe07732)
   for(const s of [-1,1]){
     q.ellipsoid(x-.28*k,.39*k,z+s*.171*k,.028*k,.031*k,.029*k,navy)
     q.ellipsoid(x+.066*k,.162*k,z+s*.19*k,.22*k,.114*k,.096*k,honey)
   }
 }
}

export function districtDetails(g:Garden,outer:MapData){
 const art=g.art
 station(g);movies(g);mart(g);lake(g)
 terrace(art,519.22,-524.42,red)
 terrace(art,519.31,-517.24,mint)
 bed(g,520.04,-520.93,.74,2.28,navy)
 // 일반 상권에도 넓은 보도 끝에 한정해 작은 화단을 둔다. 정면 출입구와 기존 경로는 비운다.
 for(const b of [...art.data.features,...outer.features]){
   if(!b.plaza||b.plaza.address||b.id===642080908)continue
   const i=b.plaza.edge,[x,z]=b.xy[i],[u,v]=b.xy[(i+1)%b.xy.length]
   const len=Math.hypot(x-u,z-v)
   if(len<12)continue
   for(const side of [-1,1]){
     const a=x+.12*(u-x)+side*(v-z)*3.35/len,c=z+.12*(v-z)-side*(u-x)*3.35/len
     if(!art.walk.walkable(a,c,1.41)||art.walk.preferred.contains(a,c,1.52))continue
     bed(g,a,c,1.32,.68,b.plaza.color)
     break
   }
 }
}
