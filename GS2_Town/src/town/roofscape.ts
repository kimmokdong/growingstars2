import {inside,segments,squaredToSegment,type Pair,type Feature} from './map.ts'
import {offset,point,shade,mix,sun,type Paint} from './paint.ts'
import {blockStyle} from './blockStyle.ts'
import {Box3,Mesh} from 'three'
import {TownArt} from './art'
import {membrane,roofArea,roofKits} from './roofKits'

const sheet=[0xa6b8ae,0xbfb8a9,0x94ada8,0xadbbc0,0x90ab9b,0xc7b7a5]
export const roofing=(b:Feature)=>{
 const style=blockStyle(b)
 if(style.shop&&b.id!==471689284&&style.form===1)return 0x55967a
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
 const ivory=0xfff1d8,frame=shade(ink,.43),metal=0xb3c6c5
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
 // 판금 접합부와 채광 덮개, 배수관을 옥탑 경사면에 맞춘다.
 for(let i=1;i<strips;i+=2){
   const u=(2*i/strips-1)*cap
   p.beam(tile(u,-1.74),tile(u,1.74),.053,.053,sun(ink,.39))
 }
 const hatch=-cap+1.21
 const cover=(u:number,v:number,h:number)=>{
   const a=tile(hatch+u,v)
   a[1]+=h
   return a
 }
 for(const s of [-1,1]){
   p.quad(cover(s*.83,-.99,0),cover(s*.83,.89,0),cover(s*.83,.89,.19),cover(s*.83,-.99,.19),frame)
   p.quad(cover(-.83,s*.94-.05,0),cover(.83,s*.94-.05,0),cover(.83,s*.94-.05,.19),cover(-.83,s*.94-.05,.19),frame)
 }
 p.quad(cover(-.83,.89,.19),cover(.83,.89,.19),cover(.83,-.99,.19),cover(-.83,-.99,.19),ivory)
 for(const s of [-1,1]){
   const u=s*.39
   p.quad(cover(u-.34,.81,.206),cover(u+.34,.81,.206),cover(u+.34,-.91,.206),cover(u-.34,-.91,.206),
     0x568da0,undefined,[0x3a7189,0x50839a,0xb3d6dd,0x8eafc1])
 }
 // 긴 옥탑 한쪽에는 집열판을 경사에 맞추고 양 끝에 배관을 감는다.
 if(cap>4.4&&form!==3){
   const left=-cap+2.76,right=form===2?-.16:cap-2.17
   const panel=(u:number,v:number,y=.127)=>{
     const a=tile(u,v)
     a[1]+=y
     return a
   }
   const front=form===2?.74:.35,back=-1.19
   for(const v of [front,back])p.beam(panel(left,v),panel(right,v),.087,.142,metal)
   for(const u of [left,right])p.beam(panel(u,front),panel(u,back),.089,.136,ivory)
   const count=Math.ceil((right-left)/.67)
   for(let j=0;j<count;j++){
     const a=left+j*(right-left)/count,c=left+(j+1)*(right-left)/count
     p.quad(panel(a,front),panel(c,front),panel(c,back),panel(a,back),0x43738b,undefined,
       [0x325471,0x416780,0x81aeb9,0x638fa4])
     if(j)p.beam(panel(a,front),panel(a,back),.042,.077,metal)
   }
   for(const d of [-.21,.21]){
     const v=(front+back)/2+d*(front-back)
     p.quad(panel(left,v,.14),panel(right,v,.14),panel(right,v+.028,.14),panel(left,v+.028,.14),0xaccbd1)
   }
   p.beam(panel(right,back),panel(right+.44,back),.13,.11,ivory)
   p.beam(panel(right+.44,back),panel(right+.44,.25),.124,.114,ivory)
   p.beam(panel(right+.44,.25),panel(right+.44,.25,-.025),.124,.124,frame)
 }
 const end=cap-.91
 for(const v of [-.83,.21]){
   const [a,l]=pos(end,v),y=tile(end,v)[1]
   p.post(a,l,y-.12,.48,.27,frame,8)
   p.post(a,l,y+.36,.1,.39,ivory,8,.33)
   p.disk(a,y+.47,l,.21,.21,0x758e8c,8)
 }
 for(const d of [-.34,.34]){
   box(end+d,rise*.5+.23,1.775,.072,rise+.46,.085,ivory)
   box(end+d,rise+.48,1.62,.074,.071,.397,ivory)
 }
 for(let i=.26;i<rise+.4;i+=.314)box(end,i,1.775,.73,.061,.069,frame)
 const u=Math.min(.63,cap-2.08)
 box(u,rise*.5,1.58,1.23,rise,.105,frame)
 box(u,rise*.47,1.649,1.055,rise*.92,.068,0x588489)
 box(u+.334,rise*.46,1.71,.067,.19,.059,0xffc45a)
 box(u,rise-.024,1.79,1.52,.117,.522,ivory)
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

// 난간 폭은 외벽 안쪽으로만 잡는다. 중정은 반대 방향으로 감싼다.
export function roofRim(p:Paint,b:Feature,h:number,base:number){
 for(const ring of [b.xy,...(b.holes??[])]){
   let sign=0
   segments(ring,true,([x,z],[u,v])=>sign+=x*v-z*u)
   const side=(ring===b.xy?1:-1)*Math.sign(sign)
   const normal=([x,z]:Pair,[u,v]:Pair):Pair=>{
     const len=Math.hypot(x-u,z-v)||1
     return [side*(z-v)/len,side*(u-x)/len]
   }
   const inset=ring.map((a,i):Pair=>{
     const m=normal(ring[(i+ring.length-1)%ring.length],a),n=normal(a,ring[(i+1)%ring.length])
     const k=.25/Math.max(.48,1+m[0]*n[0]+m[1]*n[1])
     return [a[0]+(m[0]+n[0])*k,a[1]+(m[1]+n[1])*k]
   })
   segments(ring,true,(a,d,i)=>{
     const u=inset[i],v=inset[(i+1)%ring.length]
     const top=h+.29
     const len=Math.hypot(d[0]-a[0],d[1]-a[1])
     if(len>3.5){
       const c=(d[0]-a[0])/len,s=(d[1]-a[1])/len
       const q=(t:number,r:number):Pair=>[a[0]+c*t-side*s*r,a[1]+s*t+side*c*r]
       const draw=(r:number,w:number,y:number,color:number)=>p.stripe(q(.86,r),q(len-.86,r),h+y,w,color)
       if(clearRoof(b,...q(.89,.74),.56)&&clearRoof(b,...q(len-.89,.74),.56)){
         draw(.576,.62,.012,shade(base,.3))
         draw(.371,.084,.014,shade(base,.58))
         draw(.907,.092,.015,sun(base,.41))
         if(len>8)for(let j=0;j<Math.ceil(len/14);j++){
           const t=(j+.5)*len/Math.ceil(len/14),[x,z]=q(t,.585)
           if(!clearRoof(b,x,z,.54))continue
           const yaw=Math.atan2(-s,c)
           p.floor(x,h+.018,z,.814,.57,0x45575a,yaw)
           for(let k=-2;k<=2;k++)p.floor(...point(q(t+.139*k,.585),h+.02),.063,.51,0xb8c1b8,yaw)
         }
       }
     }
     p.quad(point(a,h-.01),point(d,h-.01),point(d,top),point(a,top),0xe2dace)
     p.quad(point(a,top),point(d,top),point(v,top),point(u,top),0xfff3d8)
     p.quad(point(u,h+.22),point(v,h+.22),point(v,h),point(u,h),shade(base,.39))
     p.quad(point(u,h+.22),point(v,h+.22),point(v,top),point(u,top),0xe7deca)
   })
 }
}

type Roof={b:Feature;h:number;base:number;rim:boolean}
type Batch={bounds:Box3;roofs:Roof[]}
const districts=new WeakMap<TownArt,Map<string,Batch>>()

// 먼 옥상은 외곽만 등록한다. 시야에 들어온 구역은 건물 가림 번호를 보존한 채 한 번에 그린다.
export function roofDetails(art:TownArt,b:Feature,h:number,base:number,rim:boolean){
 if(!art.data?.boundary||art.sample||art.parent||!art.architecture||b.id===642080883){
   paintRoof(art.brush(...b.xy[0],'solid',54),b,h,base,rim)
   return
 }
 let blocks=districts.get(art)
 if(!blocks)districts.set(art,blocks=new Map())
 const [l,t,r,d]=b.bounds,x=(l+r)/2,z=(t+d)/2
 const key=Math.floor(x/38)+'/'+Math.floor(z/38)
 let block=blocks.get(key)
 if(!block){
   const bounds=new Box3(),roofs:Roof[]=[]
   blocks.set(key,block={bounds,roofs})
   art.defer(bounds,{create:()=>{
     const detail=new TownArt(art.data,art.walk,true,art)
     detail.architecture=true
     for(const {b,h,base,rim} of roofs){
       detail.footprint(b)
       paintRoof(detail.brush(x,z,'solid',38),b,h,base,rim)
     }
     const mesh=new Mesh(detail.brush(x,z,'solid',38).build(),art.material('building'))
     mesh.name='동네 옥상 · '+key
     mesh.receiveShadow=mesh.userData.sunCast=true
     mesh.matrixAutoUpdate=false
     return mesh
   }})
 }
 block.roofs.push({b,h,base,rim})
 const {min,max}=block.bounds
 min.set(Math.min(min.x,l),Math.min(min.y,h-.05),Math.min(min.z,t))
 max.set(Math.max(max.x,r),Math.max(max.y,h+4),Math.max(max.z,d))
}

function paintRoof(p:Paint,b:Feature,h:number,base:number,rim:boolean){
 let yaw=0,best=0
 segments(b.xy,true,(a,d)=>{
   const l=Math.hypot(a[0]-d[0],a[1]-d[1])
   if(l>best){best=l;yaw=Math.atan2(a[1]-d[1],d[0]-a[0])}
 })
 if(rim)roofRim(p,b,h,base)
 if(b.base||b.height<3||best<4)return
 if(rim&&b.kind==='house'&&hipRoof(p,b,h))return
 if(Math.cos(yaw)<0)yaw+=Math.PI
 if(b.kind==='train_station')yaw=Math.PI/2-.254
 const [l,t,r,d]=b.bounds,cx=(l+r)/2,cz=(t+d)/2,seed=Math.abs(b.id)
 const church=b.kind==='church'||b.id===878663716
 const {home,shop,form}=blockStyle(b)
 const site=!church&&b.id!==1019634976&&(home||shop&&b.levels>1)?roofSite(b):undefined
 if(site)skyline(p,b,h,base,site)
 if(roofArea(b)>=90)membrane(p,b,h,base,yaw)
 if(roofArea(b)>=120&&b.id!==878663716&&b.id!==1019634976){
   if(roofKits(p,b,h,base,yaw,site,clearRoof)||site)return
   // 폭이 좁은 동에는 작은 점검구만 놓는다.
   for(let i=l+1;i<r;i+=.8)for(let j=t+1;j<d;j+=.8){
     if(!clearRoof(b,i,j,1.32))continue
     p.floor(i,h+.025,j,1.72,1.72,shade(base,.4),yaw)
     p.box(i,h+.21,j,1.46,.39,1.46,0x88a5aa,yaw)
     p.box(i,h+.43,j,1.58,.068,1.58,0xfff1d6,yaw)
     return
   }
 }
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
