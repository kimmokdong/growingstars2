import type {TownArt} from './art'
import type {Walking} from './walk.ts'
import type {V} from './paint'
import {segments,type MapData,type Pair,type Feature} from './map.ts'
import {exposed} from './surfaces.ts'

// 잔디(-.042) 위, 보도 가장자리(-.0359)와 아스팔트(-.030) 아래에 수면을 둔다.
export const lakeLevel=-.0385
type Span={f:Feature;a:Pair;b:Pair}

// 기본 수련과 사용자가 옮긴 수련에 같은 여유 폭을 둔다. 중앙분리대와 보도도 비운다.
export function lotusFits(walk:Walking,x:number,z:number,k:number){
 return walk.solid.water.contains(x,z)&&!walk.solid.road.contains(x,z,3+k)&&
  !walk.solid.bridge.contains(x,z,.6+k)&&!walk.preferred.contains(x,z,.3+k)
}

// 차선이나 산책로 전체가 아니라 물 위와 양안의 짧은 접속부만 추린다.
// 보행교 태그가 빠진 호수·하천 산책로도 같은 구간을 그리기와 통행 판정에 사용한다.
export function waterSpans(data:MapData,solid:Walking['solid']){
 const spans:Span[]=[]
 const waters=data.features.filter(f=>f.layer==='lake'||f.layer==='water')
 for(const f of data.features){
  if(f.restricted||f.tunnel||f.crossing)continue
  const road=f.layer==='road'
  if(!(road&&f.bridge||f.layer==='path'&&['path','footway'].includes(f.kind)))continue
  const [x,z,u,v]=f.bounds
  if(!waters.some(w=>{
   const [l,t,r,b]=w.bounds,pad=(w.width||0)*.5+2
   return x<=r+pad&&u>=l-pad&&z<=b+pad&&v>=t-pad
  }))continue
  segments(f.xy,false,(a,b)=>{
   // 진입구에 급격한 단차가 남지 않도록 물을 약간 지나 육지까지 판재를 이어 준다.
   exposed(a,b,(x,z)=>!solid.water.contains(x,z,road?1.6:.75)||
    (!road&&!f.bridge&&solid.road.contains(x,z,f.width*.5+.3)),(start,end)=>{
     spans.push({f,a:start,b:end})
     if(!road&&!f.bridge)solid.bridge.segment(start,end,f.width*.5)
    })
  })
 }
 return spans
}

// 소리천 아치교, 야당과선교, 분수와 꽃등섬 쪽 난간은 이미 전용 모형이 있다.
const built=new Set([643634231,402146075,933635261,933635264,476098893,-806])
const teal=0x2f696b,brass=0xd99a52,bone=0xf9e3b8,deep=0x365365
export function paintWaterBridges(art:TownArt){
 for(const {f,a,b} of art.walk.waterSpans){
  if(built.has(f.id))continue
  const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
  const c=dx/len,s=dz/len,yaw=Math.atan2(-s,c)
  const pos=(d:number,w:number):Pair=>[a[0]+c*d-s*w,a[1]+s*d+c*w]
  const at=(d:number,w:number,h:number):V=>[a[0]+c*d-s*w,h,a[1]+s*d+c*w]
  const p=art.brush(...a,'bare',55),half=f.width*.5
  const road=f.layer==='road',divided=road&&f.name==='경의로'
  const roadside=f.id===768068055||f.id===768068071
  if(!road&&!f.bridge){
   // 산책로와 호안이 엇갈리는 부분을 잔교로 잇는다. 갈림길은 난간으로 막지 않는다.
   p.stripe(a,b,-.019,f.width+.22,0x936d50)
   const board=art.brush(...a,'timber',55)
   board.stripe(a,b,-.014,f.width,0xe9bd88)
   for(const [x,z] of [a,b]){
    p.disk(x,-.02,z,half+.11,half+.11,0x936d50,12)
    board.disk(x,-.015,z,half,half,0xe9bd88,12)
   }
  }
  if(!road){
   for(let d=.3;d<len;d+=.46){
    const [x,z]=pos(d,0)
    p.floor(x,f.bridge?-.001:-.012,z,.022,f.width-.18,0xb98c67,yaw)
   }
  }
  if(len<.56||!road&&!f.bridge)continue
  // 햇살 방향으로 물 위에 부드러운 접지 음영을 준다. 보도와 상판보다 낮게 둔다.
  const shade=art.brush(...a,'shade',110)
  const w=half+(road&&f.sidewalk?2.5:.12)
  for(const side of [-1,1]){
   const offset=side*w
   const start=pos(0,offset),end=pos(len,offset)
   shade.stripe([start[0]+.41,start[1]-.6],[end[0]+.41,end[1]-.6],lakeLevel+.0014,3.7,0x183849,1.4)
  }
  for(const side of [-1,1]){
   // 경의로 양쪽은 보행 데크의 바깥 난간과 차도 쪽 가드레일을 한 조로 만든다.
   if(roadside&&(f.id===768068055?side===1:side===-1))continue
   const roadEdge=road&&!divided&&f.sidewalk?half+2.15:half
   const w=side*(road?roadEdge+.18:half+.012)
   // 다른 데크가 만나는 갈림길과 차도에는 난간이 가로놓이지 않게 한다.
   const conflict=(x:number,z:number)=>art.walk.preferred.contains(x,z,-.04)||art.walk.solid.road.contains(x,z,.01)
   exposed(pos(0,w),pos(len,w),conflict,(q,r)=>{
    const size=Math.hypot(r[0]-q[0],r[1]-q[1])
    if(size<.85)return
    const lo=(q[0]-a[0])*c+(q[1]-a[1])*s,hi=lo+size
    const rail=(y:number,width:number,h:number,color:number)=>
     p.beam(at(lo,w,y),at(hi,w,y),width,h,color)
    const median=divided&&side===-1
    const top=median?.59:road?.74:.96,n=Math.ceil(size/(road?3.2:2.16))
    rail(-.085,road?.36:.21,.214,road?0xbdc8be:0x84583f)
    rail(.13,road?.254:.105,.155,road?0x88999b:deep)
    rail(top*.57,.068,.068,road?0xafbec0:teal)
    rail(top,.142,.102,road?0x4b747c:brass)
    for(let i=0;i<=n;i++){
     const [x,z]=pos(lo+i*size/n,w)
     p.box(x,top*.5,z,.112,top+.09,.116,road?deep:teal,yaw)
     if(i%3===0||i===n)p.box(x,top+.089,z,.183,.113,.181,i%2?brass:bone,yaw)
     if(!road&&i<n)for(const k of [.25,.5,.75]){
      const [u,v]=pos(lo+(i+k)*size/n,w)
      p.box(u,.55,v,.042,.767,.049,teal,yaw)
     }
    }
    // 경의로에서 떨어진 호수 양쪽 보행교는 각각 청록·적갈색의 얕은 아치로 구분한다.
    if((f.id===932811387||f.id===1099639151)&&size>25){
     const arch=(i:number)=>at(lo+size*i/n,w+side*.185,.08+3.73*Math.sin(Math.PI*i/n))
     for(let i=0;i<n;i++){
      p.beam(arch(i),arch(i+1),.256,.298,f.id===932811387?0x31827e:0xc76847)
      if(i>0&&i%2)p.beam(at(lo+size*i/n,w+side*.185,.012),arch(i),.065,.066,deep)
     }
    }
    // 교량 외측 조명 기둥은 주행·보행선 사이의 경계석에만 놓는다.
    if(divided&&!median)for(let d=lo+3;d<hi-1;d+=16){
     const [x,z]=pos(d,w)
     p.post(x,z,.06,.6,.146,deep,6)
     p.post(x,z,.56,3.62,.083,teal,7,.061)
     p.beam(at(d,w,3.7),at(d,w-side*.49,4.2),.077,.085,teal)
     p.beam(at(d,w,4.17),at(d,w-side*1.46,4.26),.104,.113,deep)
     const [u,v]=pos(d,w-side*1.4)
     p.box(u,4.16,v,.277,.132,.698,0xffeca2,yaw)
     p.box(u,4.251,v,.301,.098,.743,deep,yaw)
    }
   })
  }
 }
}
