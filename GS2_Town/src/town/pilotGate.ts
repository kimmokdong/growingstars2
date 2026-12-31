import type {TownArt} from './art'
import type {Pair} from './map'
import {corners,offset,point,shade} from './paint'

const iron=0x253644,green=0x78a94a,mint=0xaacc54,pale=0xe5e3d4
// 보도 쪽과 교정 쪽에 한 벌의 양면 철망을 공유한다. 보행 경계는 원본 fenceSegments 그대로다.
export function wireFence(a:TownArt,b:Pair,e:Pair){
 // 자전거 보관소 사이의 후문은 열린 문짝으로 표현한다. 부지 밖 경계 판정은 유지한다.
 if(b[1]>49&&b[0]<-50&&e[0]>0){
   const at=(x:number):Pair=>[x,b[1]+(e[1]-b[1])*(x-b[0])/(e[0]-b[0])]
   wireFence(a,b,at(-16.88));wireFence(a,at(-12.86),e);return
 }
 const dx=e[0]-b[0],dz=e[1]-b[1],length=Math.hypot(dx,dz)
 const high=b[0]>6&&b[1]>16&&e[0]>49&&e[1]>6
 const top=high?4.85:1.775
 const n=Math.max(1,Math.round(length/2.36)),yaw=Math.atan2(-dz,dx),w=length/n
 const at=(i:number):Pair=>[b[0]+dx*i/n,b[1]+dz*i/n]
 for(let i=0;i<n;i++){
   const [x,z]=at(i+.5),p=a.brush(x,z)
   p.box(x,.092,z,w,.225,.251,0xcac7b9,yaw,0x948c7a)
   p.box(x,.225,z,w,.062,.27,0xe3decc,yaw)
   for(const y of high?[.325,1.775,3.286,top]:[.325,1.065,top])p.box(x,y,z,w,.042,.056,green,yaw)
   // 가는 선은 얇은 판으로 그려 멀리서도 하늘과 나무 사이가 보이게 한다.
   const rows=high?27:15
   for(let j=1;j<rows;j++)if(high?j%9:j!==7)p.panel(x,.325+j*(top-.325)/rows,z,w,high?.021:.014,yaw,green)
   for(let j=1;j<16;j++){
     const [u,v]=at(i+j/16)
     p.panel(u,(top+.325)/2,v,high?.021:.017,top-.315,yaw,j%4?green:mint)
   }
   for(const [u,v] of [at(i),...(i===n-1?[e]:[])]){
     p.box(u,(top+.225)/2,v,high?.122:.082,top-.074,high?.122:.084,green,yaw,0x31654f)
     p.box(u,top+.083,v,high?.138:.102,.059,high?.138:.105,mint,yaw)
     p.box(u,.306,v,.148,.095,.131,0x657a68,yaw)
   }
   a.shadow(x,z,w*.78,.29,yaw)
 }
}

// 사진지도의 운정초 보행통행로와 거리뷰를 참고한 열린 상태. 문짝과 돌기둥은 기존 충돌선에 맞춘다.
export function photoGate(a:TownArt){
 const x=51.06,c=3.95,p=a.brush(x,c,'building')
 for(const s of [-1,1]){
   const z=c+s*2.51
   a.walk.solid.box(x,z,.86,.86)
   a.shelters.push({x:x+.8,z,rx:1.73,rz:.9,top:3.18})
   a.shadow(x,z,1.08,1.04)
   a.shadow(x-.26,z-.19,1.51,1.1)
   p.box(x,.084,z,.956,.205,.952,0x727985)
   p.box(x,.956,z,.861,1.615,.856,0x62656b,0,0x393f49)
   for(const y of [.45,.885,1.32]){
     p.box(x,y,z,.87,.117,.866,0xe1e0d6,0,0xaaaeb0)
     p.box(x,y+.065,z,.876,.018,.87,0xd3d2c8)
   }
   p.box(x,1.799,z,.875,.08,.877,0x848c92)
   p.box(x,2.319,z,.672,1.002,.702,0x98aab7,0,0x647886)
   p.box(x+.336,2.33,z,.052,.965,.648,0x829dab)
   // 두 처마 사이를 비워 입구에서 학생이 가려지지 않게 한다.
   const v=z+s*.139
   p.box(x,2.796,v,1.352,.106,1.72,iron)
   p.box(x,2.956,v,1.434,.244,1.8,0x556d80,0,0x38485b)
   p.box(x,3.094,v,1.472,.059,1.846,0x8d9ea6)
   p.box(x,3.131,v,1.329,.022,1.698,0x748e9e)
   for(const side of [-1,1]){
     p.box(x+.691*side,2.922,v,.082,.071,1.81,0x90abb9)
     p.box(x+side*.241,3.147,v,.026,.029,1.712,0x97adba)
     for(const sign of [-1,1])p.post(x+.534*side,v+.713*sign,3.142,.018,.031,0x516c7a,6)
   }
   for(const side of [-1,1])p.post(x+.49*side,v,2.719,.034,.096,0xffda80)
   const b:Pair=[x+.35,z-.23*s],e:Pair=[x+2.42,z-.088*s]
   a.walk.solid.segment(b,e,.067)
   const angle=Math.atan2(b[1]-e[1],e[0]-b[0]),length=Math.hypot(e[0]-b[0],e[1]-b[1])
   const local=(u:number,h:number,d=0)=>point(offset(...b,u,d,angle),h)
   // 접힌 문짝의 바퀴 아래에만 금속 가이드를 깐다. 학생 통행부와 점자판을 건드리지 않는다.
   p.floor(...local(length/2,-.007),length+.055,.368,0xb4ae9d,angle)
   p.floor(...local(length/2,.001),length,.169,0x37434a,angle)
   for(const d of [-1,1])p.floor(...local(length/2,.005,d*.097),length,.033,0x99afba,angle)
   const n=s>0?2:3,w=length/n
   for(let j=0;j<n;j++){
     const u=(j+.5)*w
     for(const y of [.147,1.403])p.box(...local(u,y),w,.095,.139,iron,angle)
     for(const side of [-1,1]){
       p.box(...local(u+side*(w/2-.019),.782),.045,1.248,.127,iron,angle)
       p.box(...local(u+side*(w/2-.115),.782),.029,1.219,.092,iron,angle)
       // 틈이 보이는 측면과 검정 프레임, 바퀴 축과 은색 허브
       for(let k=1;k<=7;k++)p.box(...local(u+side*(w/2-.077),.21+.141*k),.073,.016,.044,0x566573,angle)
     }
     for(let k=0;k<6;k++){
       const color=k%2?0xa55340:0xb45f44
       p.box(...local(u,.289+.193*k),w-.253,.185,.093,color,angle,shade(color,.23))
     }
     const t=u+w*.23
     p.rod(local(t,.075,-.068),local(t,.075,.068),.081,iron,10)
     p.rod(local(t,.075,-.075),local(t,.075,.075),.034,pale,8)
   }
   a.shadow(x+1.41,z-.17,1.422,.231,angle)
 }
 const sx=52.43,sz=-1.02,yaw=1.101
 const pos=(v:number,h:number)=>point(offset(sx,sz,0,v,yaw),h)
 p.box(sx,.576,sz,3.01,1.178,.412,0x646d74,yaw,0x414c56)
 p.box(sx,.183,sz,3.113,.111,.478,0xc9c9bd,yaw)
 p.box(sx,1.21,sz,3.17,.14,.508,0x90a1a7,yaw)
 p.box(...pos(.215,.713),2.87,.733,.074,0x253f50,yaw)
 a.sign('운정초등학교',...pos(.265,.73),2.52,.532,yaw,0xffd77d)
 a.walk.solid.polygon(corners(sx,sz,3.17,.511,yaw))
 a.shadow(sx,sz,2.35,.78,yaw)
}
