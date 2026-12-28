import type {TownArt} from './art'
import type {V} from './paint'
import {districtCrossings} from './crossings'

// 학교 앞 880314068번 도로의 폭과 게임 횡단보도를 따른다. 표지와 부속물은 시범 연출이다.
const ink=0x32464e,pale=0xfff8de,safety=0xffc636,orange=0xef6933,steel=0x91a7aa
const axis=(z:number)=>67.034-(z+21.077)*.0125
const yaw=.0125
function drain(a:TownArt,x:number,z:number){
 const p=a.brush(x,z,'bare')
 p.floor(x,-.018,z,.421,.814,0xb3aca0,-yaw)
 p.floor(x,-.016,z,.368,.766,0x425457,-yaw)
 p.floor(x,-.014,z,.29,.691,0x293d3e,-yaw)
 for(let i=-4;i<=4;i++)p.floor(x-i*.001,-.012,z+i*.076,.318,.033,i%2?0x829597:0x778b8e,-yaw)
 p.floor(x,-.011,z,.046,.714,0x617475,-yaw)
}
function manhole(a:TownArt,x:number,z:number){
 const p=a.brush(x,z,'bare')
 for(const [i,c] of [0x675f58,0x989486,0x38474b,0x627175].entries()){
   const r=[.406,.379,.353,.329][i]
   p.disk(x,-.017+i*.002,z,r,r,c,24)
 }
 for(let j=0;j<16;j++){
   const k=j*Math.PI/8,u=Math.cos(k),v=Math.sin(k)
   p.floor(x+.245*u,-.009,z+.245*v,.044,.068,0x42555a,-k)
 }
 p.disk(x,-.008,z,.163,.163,0x81908e,12)
 p.disk(x,-.007,z,.132,.132,0x526569,12)
 for(const s of [-1,1])p.floor(x+s*.067,-.006,z,.052,.094,0x849695,-.67)
}
function bollard(a:TownArt,x:number,z:number){
 const p=a.brush(x,z)
 p.post(x,z,-.04,.083,.122,ink)
 p.post(x,z,.04,.68,.079,orange,9,.073)
 for(const h of [.454,.582])p.post(x,z,h,.069,.081,pale,9)
 p.post(x,z,.72,.027,.08,0xff9850)
 a.shadow(x,z,.233,.164)
 a.walk.solid.dot(x,z,.093)
}
function guard(a:TownArt,x:number,z:number,n:number){
 const p=a.brush(x,z),step=1.43
 for(let j=0;j<=n;j++){
   const v=z-step*j,u=x+yaw*step*j
   p.post(u,v,-.04,1.016,.064,ink)
   p.post(u,v,.897,.157,.085,safety)
   p.post(u,v,0,.127,.131,0x637173)
   p.post(u,v,.714,.075,.068,pale)
   if(j===n)continue
   for(const y of [.264,.871])p.beam([u,y,v],[u+step*yaw,y,v-step],.065,.075,y>.5?safety:ink)
   for(let k=1;k<=6;k++)p.post(u+k*.0026,v-step*k/7,.275,.632,.018,0x66817c,5)
   if(j%2===0){
     p.box(u,.562,v-step*.5,.089,.36,.45,safety,-yaw)
     p.box(u+.047,.562,v-step*.5,.008,.243,.33,ink,-yaw)
     for(const s of [-1,1])p.box(u+s*.05,.56,v-step*.5,.014,.093,.24,pale,-yaw)
   }
 }
 a.walk.solid.segment([x,z],[x+n*step*yaw,z-n*step],.082)
}
function schoolSign(a:TownArt,x:number,z:number){
 const p=a.brush(x,z,'building')
 p.post(x,z,-.05,2.602,.061,steel)
 p.post(x,z,0,.787,.085,safety)
 p.post(x,z,0,.113,.181,ink)
 p.box(x,2.181,z,1.264,1.33,.102,ink)
 p.panel(x,2.181,z+.054,1.206,1.267,0,safety)
 const tri=(r:number,y:number,c:number,v:number)=>p.tri([x-r,y-r*.56,v],[x+r,y-r*.56,v],[x,y+r*1.09,v],c)
 tri(.52,2.235,0xc74439,z+.061);tri(.397,2.235,0xfff3b5,z+.066)
 // 표지판의 두 아이는 몸통, 손, 발을 따로 그려 작은 화면에서도 형태가 남도록 한다.
 for(const [u,k] of [[-.071,1],[.108,.73]]){
   const at=(i:number,j:number):V=>[x+u+i*k,2.046+j*k,z+.075]
   p.ellipsoid(...at(.029,.307),.04*k,.041*k,.014,ink,7,3)
   p.beam(at(.016,.247),at(-.014,.118),.077*k,.042,ink)
   for(const d of [-1,1]){
     p.beam(at(-.014,.136),at(.095*d,.01),.038*k,.033,ink)
     p.beam(at(.02,.214),at(.096*d,.157),.029*k,.023,ink)
   }
 }
 p.panel(x,1.754,z+.059,1.19,.316,0,ink)
 a.sign('어린이보호구역',x,1.754,z+.075,1.076,.185,0,pale)
 a.walk.solid.dot(x,z,.144)
 a.shadow(x,z,.46,.33)
 a.shelters.push({x,z,rx:.65,rz:.12,top:2.85})
}
function mirror(a:TownArt,x:number,z:number){
 const p=a.brush(x,z,'building')
 p.post(x,z,-.038,2.405,.06,orange)
 p.post(x,z,0,.094,.173,ink)
 for(const h of [.21,.44,.67])p.post(x,z,h,.126,.064,pale)
 const y=2.206
 p.ellipsoid(x,y,z,.48,.48,.129,orange,18,7)
 p.ellipsoid(x,y,z+.064,.421,.421,.109,ink,18,7)
 p.ellipsoid(x,y,z+.102,.386,.386,.105,0x97bdc6,18,7)
 // 볼록거울 하단에 도로와 수풀 색을 작게 반사한다.
 p.ellipsoid(x,y-.124,z+.164,.308,.13,.051,0x507477,12,5)
 p.ellipsoid(x-.11,y+.183,z+.183,.141,.046,.022,0xe2fffa,10,4,-.12)
 p.ellipsoid(x+.084,y-.151,z+.21,.108,.037,.012,0xf2dfaa,8,3)
 for(let j=0;j<8;j++){
   const at=(i:number):V=>[x+Math.cos(.24+i*.33)*.475,y+Math.sin(.24+i*.33)*.475,z+.083]
   p.beam(at(j),at(j+1),.048,.153,0xff893e)
 }
 a.walk.solid.dot(x,z,.125)
 a.shadow(x,z,.328,.185)
 a.shelters.push({x,z,rx:.5,rz:.22,top:2.7})
}
export function roadside(a:TownArt){
 // 출입구 정면, 횡단보도 양쪽 끝, 차도 가장자리의 흰 선은 비운다.
 for(const q of districtCrossings.filter(f=>f.road===880314068)){
   const z=(q.a[1]+q.b[1])*.5
   if(z< -90||z> -7)continue
   for(const d of [-1,1]){
     const v=z+d*(q.width*.5+.74)
     for(const s of [-1,1]){
       const x=axis(v)+s*3.514
       if(a.walk.walkable(x,v,.17)&&!a.walk.preferred.contains(x,v,.17))bollard(a,x,v)
       drain(a,axis(v+d*.906)+s*2.812,v+d*.906)
     }
   }
 }
 for(const z of [-24.3,-49.2,-71.5])manhole(a,axis(z)+1.512,z)
 const p=a.brush(67,-17,'bare')
 // 단속 정보가 아닌 어린이 보호구역의 게임용 노면 도색.
 for(const [s,z] of [[-1,-15.15],[1,-26.77]]){
   const x=axis(z)+s*1.567
   p.floor(x,-.023,z,2.64,4.69,0xb16854,-yaw)
   p.disk(x,-.019,z,1.013,1.564,0xfff3d6,32)
   p.disk(x,-.017,z,.91,1.39,0xc5503f,32)
   p.disk(x,-.015,z,.783,1.238,0xfff0d1,32)
   for(const j of [-1,1])a.brush(x,z,'ink').floor(x-s*j*.32,-.009,z,.672,1.376,ink,s===1?Math.PI:0, a.letters.uv(j===-1?'3':'0'))
   for(const d of [-1,1])p.floor(x-d*.026,-.017,z+d*2.15,2.28,.091,0xffecc3,-yaw)
 }
 guard(a,63.387,-12.15,3)
 guard(a,63.59,-24.66,3)
 schoolSign(a,62.42,-12.62)
 mirror(a,62.45,-4.18)
}
