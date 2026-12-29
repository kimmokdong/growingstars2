import {inside,segments,squaredToSegment,type Pair,type Feature} from './map.ts'
import {offset,point,shade,mix,sun,type Paint} from './paint.ts'
import {blockStyle} from './blockStyle.ts'
import type {TownArt} from './art'

const sheet=[0xa6b8ae,0xbfb8a9,0x94ada8,0xadbbc0,0x90ab9b,0xc7b7a5]
export const roofing=(b:Feature)=>{
 const style=blockStyle(b)
 return b.kind==='school'?0x8ba69d:style.home||style.shop?style.roof:sheet[Math.abs(b.id)%sheet.length]
}

// 장비 묶음과 접지 그림자가 들어가는 원 전체를 검사한다. 중정이나 오목한 모서리를 가로지르지 않는다.
export function clearRoof(b:Feature,x:number,z:number,r:number){
 if(!inside(b.xy,x,z)||b.holes?.some(h=>inside(h,x,z)))return false
 let fits=true
 for(const ring of [b.xy,...(b.holes??[])])segments(ring,true,(a,d)=>{
   if(squaredToSegment(x,z,...a,...d)<r*r)fits=false
 })
 return fits
}
function equipment(p:Paint,x:number,z:number,h:number,yaw:number,model:number,base:number){
 const pos=(u:number,v:number)=>offset(x,z,u,v,yaw)
 const box=(u:number,y:number,v:number,w:number,d:number,t:number,c:number)=>{
   const [a,b]=pos(u,v);p.box(a,h+y,b,w,t,d,c,yaw,shade(c,.22))
 }
 const patch=(u:number,y:number,v:number,w:number,d:number,c:number)=>{
   const [a,b]=pos(u,v);p.floor(a,h+y,b,w,d,c,yaw)
 }
 const iron=0x465861,alloy=0xacbabb,cream=0xf1ebd9
 patch(.22,.016,-.23,4.52,2.97,shade(base,.26))
 patch(.04,.028,-.07,4.27,2.72,shade(base,.4))
 box(0,.112,0,4.09,2.53,.17,0xc8c9bb)
 if(model===0){
   // 이중 팬 실외기. 상부 팬 날개와 보호망, 전면 흡입구, 연결 배관.
   box(-.38,.63,-.1,2.86,1.67,.89,0xdedfd2)
   box(-.38,1.1,-.1,2.94,1.74,.118,cream)
   for(const u of [-1.08,.32]){
     const [a,b]=pos(u,-.1)
     p.disk(a,h+1.165,b,.636,.636,alloy,16)
     p.disk(a,h+1.175,b,.562,.562,iron,16)
     for(let j=0;j<6;j++){
       const t=j*Math.PI/3
       const q=(k:number,r:number)=>[a+Math.cos(t+k)*r,h+1.185,b+Math.sin(t+k)*r] as [number,number,number]
       p.quad(q(0,.06),q(.94,.46),q(.35,.49),q(-.5,.14),0x8b9ea2)
     }
     for(let i=-2;i<=2;i++)patch(u,1.19,-.1+i*.18,1.16-Math.abs(i)*.135,.025,0xbdc8bf)
     p.disk(a,h+1.2,b,.135,.135,cream,10)
     const [tx,tz]=pos(u,.746)
     p.panel(tx,h+.64,tz,1.25,.62,yaw,iron)
     for(let j=0;j<5;j++)p.panel(tx,h+.4+j*.11,tz,1.25,.046,yaw,alloy)
   }
   box(1.51,.49,-.39,.66,1.1,.6,alloy)
   for(const v of [.49,.78]){
     box(1.49,.342,v,.98,.107,.107,cream)
     box(1.93,.226,v,.107,.109,.33,0x7e9393)
   }
 }else if(model===1){
   // 건물 앞쪽을 향하는 경사진 집광판과 셀 경계.
   for(const u of [-1.6,1.6])box(u,.5,-.83,.106,.128,.69,iron)
   const top=(u:number,v:number,y=0)=>point(pos(u,v),h+.63-v*.29+y)
   p.quad(top(-2,1.23),top(2,1.23),top(2,-1.23),top(-2,-1.23),0xdae4dd)
   for(let j=0;j<5;j++){
     const k=(j-2)*.783
     p.quad(top(k-.367,1.16,.012),top(k+.367,1.16,.012),top(k+.367,-1.16,.012),top(k-.367,-1.16,.012),0x30597c,undefined,[0x335776,0x315778,0x7099ab,0x527997])
   }
   for(let i=-3;i<=3;i++)p.beam(top(-1.96,i*.28,.023),top(1.96,i*.28,.023),.016,.016,0xa5c6ce)
 }else if(model===2){
   box(0,1,0,3.86,2.32,1.88,mix(base,cream,.61))
   box(0,2,0,4.12,2.57,.155,cream)
   patch(0,2.085,0,3.87,2.32,shade(base,.08))
   box(-.8,.96,1.169,1.19,.082,1.84,iron)
   box(-.8,.93,1.22,1,.045,1.65,0x6a8c92)
   box(-.49,.87,1.274,.074,.058,.21,cream)
   for(let i=0;i<5;i++)box(.92,.91+i*.126,1.18,1.17,.077,.067,iron)
   for(const u of [-1.25,1.27]){
     const [a,b]=pos(u,-.57)
     p.post(a,b,h+2.09,.27,.18,0x7b8e94)
     p.post(a,b,h+2.36,.087,.28,cream)
   }
 }else{
   for(const u of [-.97,.97]){
     const [a,b]=pos(u,0)
     p.post(a,b,h+.19,1.21,.79,0xb1c2be,12)
     for(const y of [.29,1.28])p.post(a,b,h+y,.067,.814,0x718d90,12)
     p.post(a,b,h+1.39,.24,.81,0xe4e3cd,12,.3)
     p.post(a,b,h+1.63,.135,.315,iron,12)
   }
 }
}

// ㄱ자 동의 가운데는 건물 밖일 수 있어 긴 변부터 양쪽 안착면을 검사한다.
// 폭 4.2m 안의 구조물을 2m 간격, 반지름 2.4m의 겹치는 원으로 완전히 감싼다.
export function roofSite(b:Feature){
 const edges:{a:Pair;d:Pair;length:number}[]=[]
 segments(b.xy,true,(a,d)=>{
   const length=Math.hypot(a[0]-d[0],a[1]-d[1])
   if(length>=9)edges.push({a,d,length})
 })
 const {form}=blockStyle(b)
 for(const {a,d,length} of edges.sort((p,q)=>q.length-p.length).slice(0,4)){
   const yaw=Math.atan2(a[1]-d[1],d[0]-a[0])
   const span=Math.min(length-4,[11,8,13,9][form])
   const shift=(length-span-4)*[.27,-.34,.06,-.22][form]
   for(const v of [4.26,-4.26,3.09,-3.09]){
     const [x,z]=offset((a[0]+d[0])*.5,(a[1]+d[1])*.5,shift,v,yaw)
     const count=Math.ceil(span/2),samples:Pair[]=[]
     for(let j=0;j<=count;j++){
       const q=offset(x,z,(j/count-.5)*span,0,yaw)
       if(!clearRoof(b,...q,2.4))break
       samples.push(q)
     }
     if(samples.length===count+1)return {x,z,yaw,span,samples}
   }
 }
}

function skyline(p:Paint,b:Feature,h:number,base:number,site:NonNullable<ReturnType<typeof roofSite>>){
 const {x,z,yaw,span}=site
 const {form,ink,wall,shop}=blockStyle(b)
 const pos=(u:number,v:number)=>offset(x,z,u,v,yaw)
 const at=(u:number,y:number,v:number)=>point(pos(u,v),h+y)
 const box=(u:number,y:number,v:number,w:number,t:number,d:number,c:number)=>{
   const [a,l]=pos(u,v);p.box(a,h+y,l,w,t,d,c,yaw,shade(c,.24))
 }
 const ivory=0xfff1d8,frame=shade(ink,.43)
 p.floor(x,h+.015,z,span,4.16,shade(base,.2),yaw)
 p.floor(x,h+.024,z,span-.38,3.87,shade(base,.46),yaw)
 if(shop||form===1){
   // 상가의 옥상 테라스. 나무 데크 양쪽에 낮은 화단이 있고 그늘 아래에는 벤치가 놓인다.
   const wide=span-.54,half=wide*.5,center=(form%2?1:-1)*wide*.177
   box(0,.12,0,wide,.198,3.43,0xb78057)
   for(let j=-6;j<=6;j++){
     const [a,l]=pos(0,j*.238)
     p.floor(a,h+.229,l,wide-.03,.028,0x875f49,yaw)
   }
   for(const side of [-1,1]){
     const end=side*(half-.46)
     box(end,.387,0,.857,.351,3.32,ivory)
     for(let j=-2;j<=2;j++){
       const height=.37+.11*((j+form+2)%3)
       box(end,.56+height*.5,.603*j,.749,height,.61,[0x668955,0x90aa62,0x477969][(j+2+form)%3])
     }
     box(center,.493,side*.724,wide*.31,.209,.423,0xe0ad70)
     for(const s of [-1,1])box(center+s*wide*.17,1.173,side*1.073,.126,1.936,.126,frame)
     box(center,2.1,side*1.073,wide*.42,.153,.136,frame)
   }
   const canopy=wide*.437
   for(let j=0;j<9;j++){
     const a=center+(j/9-.5)*canopy,c=a+canopy*.097
     p.quad(at(a,2.186,1.237),at(c,2.186,1.237),at(c,2.186,-1.237),at(a,2.186,-1.237),j%2?ivory:sun(ink,.27))
   }
   return
 }
 // 계단실과 환기창, 한쪽으로 솟은 금속 지붕. 동마다 다른 면으로 향한다.
 const wide=span-.97,rise=[1.96,1.79,1.35,2.37][form]
 box(0,rise*.5,0,wide,rise,2.98,wall)
 for(const s of [-1,1]){
   const [a,l]=pos(0,s*1.5)
   p.panel(a,h+rise*.532,l,wide-.52,rise*.434,yaw,frame)
   const count=Math.ceil(wide/1.42)
   for(let j=0;j<count;j++){
     const [a,l]=pos(((j+.5)/count-.5)*(wide-.52),1.516*s)
     p.panel(a,h+rise*.544,l,(wide-.52)/count-.088,rise*.32,yaw,j%2?0x6595a3:0x86b2be)
   }
   box((wide*.5-.19)*s,(rise+.049)*.5,0,.401,rise+.049,3.113,ink)
 }
 const cap=span*.5-.28,tilt=form===3?.96:form===2?.26:.49
 const tile=(u:number,v:number)=>at(u,rise+.087+(1.79-v)*tilt/3.58,v)
 for(const s of [-1,1]){
   const u=cap*s
   p.quad(at(u,rise,-1.79),at(u,rise,1.79),tile(u,1.79),tile(u,-1.79),ivory)
   p.quad(at(-cap,rise,1.79*s),at(cap,rise,1.79*s),tile(cap,1.79*s),tile(-cap,1.79*s),ink)
 }
 const strips=Math.ceil(cap*2/.74)
 for(let j=0;j<strips;j++){
   const a=(2*j/strips-1)*cap,c=(2*(j+1)/strips-1)*cap
   p.quad(tile(a,1.79),tile(c,1.79),tile(c,-1.79),tile(a,-1.79),j%2?ink:sun(ink,.112))
 }
 for(const s of [-1,1])p.beam(tile(-cap,s*1.79),tile(cap,s*1.79),.122,.14,ivory)
}

// 작은 주택에서 테두리 안쪽이 한 점에서 모두 보일 때만 빗면을 만든다.
// 평면이 오목해 중앙에서 보이지 않는 면이나 중정이 있으면 원래 평지붕을 쓴다.
function hipRoof(p:Paint,b:Feature,h:number){
 if(b.holes?.length||b.xy.length<3)return false
 const n=b.xy.length
 const center=b.xy.reduce<Pair>((m,a)=>[m[0]+a[0]/n,m[1]+a[1]/n],[0,0])
 const winding=new Set<number>()
 segments(b.xy,true,([x,z],[u,v])=>winding.add(Math.sign((center[0]-x)*(v-z)-(center[1]-z)*(u-x))))
 if(winding.size>1||winding.has(0))return false
 const {form}=blockStyle(b)
 const color=[0x80574a,0x547278,0x9c503c,0x50647b][form]
 const rise=Math.min(2.4,Math.min(b.bounds[2]-b.bounds[0],b.bounds[3]-b.bounds[1])*.191)
 const top=point(center,h+.3+rise)
 segments(b.xy,true,(a,d,i)=>{
   const left=point(a,h+.263),right=point(d,h+.263)
   const fill=i%2?color:sun(color,.12)
   p.tri(left,right,top,fill,[shade(fill,.28),shade(fill,.28),sun(fill)])
   p.beam(left,top,.122,.122,sun(color,.21))
   const line=(s:number)=>point([a[0]+s*(d[0]-a[0]),a[1]+s*(d[1]-a[1])],h+.274)
   const count=Math.ceil(Math.hypot(a[0]-d[0],a[1]-d[1])/.72)
   for(let j=1;j<count;j++)p.tri(line(j/count-.006),line(j/count+.006),top,sun(fill,.24))
 })
 return true
}

export function roofDetails(art:TownArt,b:Feature,h:number,base:number,rim:boolean){
 const p=art.brush(...b.xy[0],'solid',54)
 let yaw=0,best=0
 segments(b.xy,true,(a,d)=>{
   const l=Math.hypot(a[0]-d[0],a[1]-d[1])
   if(l>best){best=l;yaw=Math.atan2(a[1]-d[1],d[0]-a[0])}
   if(rim&&l>.22){
     p.beam(point(a,h+.095),point(d,h+.095),.23,.23,shade(base,.19))
     p.beam(point(a,h+.226),point(d,h+.226),.296,.069,0xeee9da)
   }
 })
 if(b.base||b.height<3||best<4)return
 if(rim&&b.kind==='house'&&hipRoof(p,b,h))return
 if(Math.cos(yaw)<0)yaw+=Math.PI
 const [l,t,r,d]=b.bounds,cx=(l+r)/2,cz=(t+d)/2,seed=Math.abs(b.id)
 const church=b.kind==='church'||b.id===878663716
 const {home,shop,form}=blockStyle(b)
 const site=!church&&b.id!==1019634976&&(home||shop&&b.levels>1)?roofSite(b):undefined
 if(site)skyline(p,b,h,base,site)
 const occupied:Pair[]=[]
 const cap=Math.max(1,Math.min(b.kind==='school'?8:5,Math.ceil((d-t)*(r-l)/330))-(site?2:0))
 // 먼저 배치한 옥탑, 태양광과 충돌하지 않게 장변에 평행하게 나란히 놓는다.
 const radius=Math.hypot(r-l,d-t)*.5
 const add=(u:number,v:number)=>{
   const [x,z]=offset(cx,cz,u,v,yaw)
   if(x<l||x>r||z<t||z>d||occupied.some(([a,b])=>Math.hypot(x-a,z-b)<5.84))return
   if(site?.samples.some(([a,d])=>Math.hypot(x-a,z-d)<5.6))return
   if(!clearRoof(b,x,z,3.18))return
   if(church&&z>cz-2||b.id===1019634976&&x>cx) return
   const n=occupied.length,model=n===0?(home||shop?[1,2,0,3][form]:0):n===1?(b.kind==='school'||site?1:2):[1,0,3][(seed+n)%3]
   equipment(p,x,z,h,yaw,model,base)
   const anchor=occupied.find(([a,c])=>Math.hypot(x-a,z-c)<7)
   if(anchor){
     const [a,c]=anchor,dx=x-a,dz=z-c,len=Math.hypot(dx,dz)
     const pipe=(s:number,y:number,t:number)=>point([a+dx*t-dz*s/len,c+dz*t+dx*s/len],h+y)
     // 짧은 연결부만 사용하고 양 끝의 원에 포함되지 않는 구간도 확인한다.
     if(clearRoof(b,(x+a)/2,(z+c)/2,1)){
       for(const s of [-.14,.14]){
         p.beam(pipe(s,.155,.16),pipe(s,.155,.84),.129,.129,0xe2ded1)
         for(const t of [.38,.62])p.beam(pipe(s,.051,t),pipe(s,.248,t),.082,.082,0x758486)
       }
     }
   }
   occupied.push([x,z])
 }
 // 각 건물의 기기실 주변에 모으되, 기기실 방향과 열의 길이는 동마다 다르게 둔다.
 const side=seed%2?1:-1
 for(let k=0;k<=Math.ceil(radius/6)&&occupied.length<cap;k++){
   for(let j=-k;j<=k&&occupied.length<cap;j++)for(let i=-k;i<=k&&occupied.length<cap;i++){
     if(Math.max(Math.abs(i),Math.abs(j))!==k)continue
     const z=j*6+((seed%3)-1)*2.5
     add((i*6.8+(seed%5-2)*1.48)*side,z)
     if(occupied.length<cap&&i===0&&j===0)add((6.8+(seed%5-2)*1.48)*side,z)
   }
 }
 if(!occupied.length)add(0,0)
}
