import {schoolPaving} from './schoolGrounds'
import {Surfaces,exposed} from './surfaces'
import {environmentPilot,TAU,TOWN_RADIUS, hypot, segments, type MapData,type Feature, type Pair, type Polyline} from './map'
import {makeWater} from './river'
import {roadDetails} from './roadDetails'
import {turfColor} from './textures'
import {campusGate} from './campuses'
import {paintWaterBridges} from './waterBridges'
import {deckStart,deckEnd,railLanes,laneZ,roadStart} from './railDeck'
import {crossings} from './railMotion'
import retail from './retail.json'
import { Paint, mix, point, sun, corners, type UV } from './paint'
import type { TownArt } from './art'

type Ribbon={outer?:number;edges?:Set<number>;wear?:'tires'|'grass'}
function ribbon(p:Paint,path:Pair[],width:number,y:number,color:number,shift=0,closed=false,{outer,edges,wear}:Ribbon={}) {
  if(path.length<2)return
  const normal=(a:Pair,b:Pair):Pair=>{
    const u=b[0]-a[0],v=b[1]-a[1],r=Math.max(.001,hypot(u,v))
    return [-v/r,u/r]
  }
  const pts=path.map((a,i)=>{
    const n=i>0?normal(path[i-1],a):closed?normal(path[path.length-1],a):normal(a,path[1])
    const b=i<path.length-1?normal(a,path[i+1]):closed?normal(a,path[0]):n
    const f=Math.max(.71,1+n[0]*b[0]+n[1]*b[1])
    const u=(n[0]+b[0])/f,v=(n[1]+b[1])/f
    // 교차부는 길에 가까운 쪽이 위로 오게 해 두 마모 자국을 잇는다.
    const at=(r:number)=>point([a[0]+u*r,a[1]+v*r],wear==='grass'&&Math.abs(r)>Math.abs(shift)?y-.0028:y)
    return [at(shift+width*.5),at(shift-width*.5)]
  })
  segments(path,closed,(from,to,i)=>{
    if(edges&&!edges.has(i))return
    const a=pts[i],b=pts[(i+1)%pts.length]
    // 차도는 진행 방향과 중심선에서 떨어진 거리를 UV에 담는다.
    let uv:UV[]|undefined
    if(wear==='tires'&&hypot(to[0]-from[0],to[1]-from[1])>width*1.6){
      const half=width*.5
      uv=[[2,half],[2,-half],[4,-half],[4,half]]
    }else if(wear==='grass'){
      const u=shift>0?0:1,start=-1-i/(path.length-1),end=-1-(i+1)/(path.length-1)
      uv=[[u,start],[1-u,start],[1-u,end],[u,end]]
    }
    p.quad(a[0],a[1],b[1],b[0],color,uv,outer===undefined?undefined:
      shift>0?[outer,color,color,outer]:[color,outer,outer,color])
  })
}

/** 차로와 보행로 사이에 경계석·갓길·포장 띠를 둔다. 폭은 추정값이다. */
function road(art:TownArt,f:Feature,data:MapData,plan?:Surfaces) {
  if(f.tunnel)return
  // 입체 상판 양끝까지만 지면 포장을 연장한다. 강과 철길에 아래 차선이 겹치지 않는다.
  if(f.id===402146075&&f.bridge&&f.xy.length===3){
    const [a,b,c]=f.xy,west=roadStart(data)
    if(a[0]>deckEnd&&b[0]<deckEnd&&b[0]>west&&c[0]<west){
      const at=(u:Pair,v:Pair,x:number):Pair=>[x,u[1]+(x-u[0])*(v[1]-u[1])/(v[0]-u[0])]
      road(art,{...f,xy:[a,at(a,b,deckEnd-.1)],bridge:false},data,plan)
      road(art,{...f,xy:[at(b,c,west+.1),c],bridge:false},data,plan)
      return
    }
  }
  const [x,z]=f.xy[0],p=art.brush(x,z,'road',95),paint=art.brush(x,z,'bare',95)
  const w=f.width
  const high=f.kind==='trunk'||f.kind==='trunk_link'
  if(plan&&f.sidewalk)for(const s of [-1,1]){
    ribbon(art.brush(x,z,'concrete',95),f.xy,.48,-.0353,0xcabc9f,s*(w*.5+2.36),f.closed,{outer:0xa6c286})
    ribbon(paint,f.xy,.38,-.033,0xaea896,s*(w*.5+.41),f.closed,{outer:0xded7be})
  }
  if(f.sidewalk)ribbon(art.brush(x,z,'tile',95),f.xy,w+4.4,-.034,0xe6ddc7)
  ribbon(art.brush(x,z,'concrete',95),f.xy,w+.45,-.032,high?0xbebfbe:0xcacac4)
  const asphalt=f.kind==='service'?0x949e9e:high?0x79888f:0x859399
  ribbon(p,f.xy,w,-.03,asphalt,0,f.closed,{wear:'tires'})
  if(plan)plan.paint(paint,f)
  else if(f.kind!=='service')for(const line of [f.xy]){
    for(const n of [-1,1]){
      ribbon(paint,line,.105,-.025,high?0xf6f2db:0xf8cb65,n*(w/2-.27))
      ribbon(paint,line,.16,-.024,0x626d76,n*(w/2-.095))
    }
    if(!high&&w>5.5)ribbon(paint,line,.135,-.02,0xf4c459)
    if(high||w>=10)segments(line,false,(a,b)=>{
      const u=b[0]-a[0],v=b[1]-a[1],d=hypot(u,v)
      if(d<3)return
      for(let i=1.45;i<d-1.45;i+=7.5){
        const x=a[0]+u*i/d,z=a[1]+v*i/d
        if(!data.boundary&&hypot(x,z)>TOWN_RADIUS+45)continue
        const n=high?0:2.9
        paint.floor(x-v*n/d,-.019,z+u*n/d,2.8,.135,0xf8f5da,Math.atan2(-v,u))
        if(n)paint.floor(x+v*n/d,-.019,z-u*n/d,2.8,.135,0xf8f5da,Math.atan2(-v,u))
      }
    })
  }
  for(const [u,v] of [f.xy[0],f.xy[f.xy.length-1]])if(data.boundary||hypot(u,v)<TOWN_RADIUS+45)
    p.disk(u,-.026,v,w/2,w/2,asphalt)
}

function path(art:TownArt,line:Polyline,style:'school'|'main'|'branch'|'bike',plan?:Surfaces){
  const [x,z]=line.xy[0],w=line.width
  const tile=art.brush(x,z,style==='branch'?'concrete':style==='school'?'tile':'brick',45)
  const trim=art.brush(x,z,'bare',45)
  const c=style==='school'?0xf9ebd6:style==='main'?0xf2dfbd:style==='bike'?0xb78e7c:0xe8d8b9
  const k=style==='branch'?-.012:style==='main'?-.010:style==='school'?-.008:-.014
  if(plan){
    // 보행 포장 전체를 차도 아래에 두고 지나가는 길의 경계석만 끊는다.
    segments(line.xy,false,(a,b)=>art.paving.segment(a,b,w*.5+.105))
    const level=-.0338+(k+.014)*.18,earth=style==='branch'
    const shoulder=art.brush(0,0,'grass',900)
    for(const side of [-1,1])ribbon(shoulder,line.xy,.85,-.0359,turfColor,side*(w*.5+.425),false,{wear:'grass'})
    ribbon(trim,line.xy,w+.21,-.0351,earth?0xdbca9e:0xdbcdb1)
    ribbon(tile,line.xy,w,level,c)
    for(const [x,z] of [line.xy[0],line.xy.at(-1)!]){
      tile.disk(x,level,z,w/2,w/2,c)
    }
    plan.edging(trim,line,level+.00012,earth)
    return
  }
  ribbon(trim,line.xy,w+.21,-.018,0x948773)
  ribbon(trim,line.xy,w+.15,-.016,0xd9ccaa)
  ribbon(tile,line.xy,w,k,c)
  for(const p of [line.xy[0],line.xy[line.xy.length-1]]){
    trim.disk(p[0],-.016,p[1],w*.5+.06,w*.5+.06,0xd8c7a2)
    tile.disk(p[0],k,p[1],w*.5,w*.5,c)
  }
  if(style==='branch'){
    // 모래색 보행로 가장자리에 얇은 어깨선을 두어 벽돌·보도블록 길과 잇는다.
    for(const side of [-1,1]){
      ribbon(trim,line.xy,.113,k+.001,0xcbad89,side*(w/2-.065))
      ribbon(trim,line.xy,.04,k+.0011,0xf7e6c8,side*(w/2-.15))
    }
  }else{
    for(const s of [-1,1]){
      ribbon(trim,line.xy,.075,k+.0006,sun(c,.38),s*(w/2-.24))
      ribbon(tile,line.xy,.155,k+.001,style==='main'?0xd7ae84:0xd69672,s*(w/2-.1))
    }
  }
}

// 교실 현관과 같은 따뜻한 타일을 상가의 바깥선을 따라 잇는다. 이 층은 차도와 횡단 표시 아래에만 깐다.
// 도로, 물길, 건물 충돌이나 플레이어 경로에는 관여하지 않는다.
type ShopWall={edge:number;stores:string[][]}
const shops:Record<number,{faces:ShopWall[]}>=retail
function shopLane(art:TownArt,b:Feature,roads:Feature[],borders:(()=>void)[]){
  const entry=b.frontage??shops[b.id]
  if(b.base||!entry?.faces.length)return
  const [x,z]=b.xy[0],tiles=art.brush(x,z,'tile',95)
  let area=0
  segments(b.xy,true,(a,c)=>area+=a[0]*c[1]-a[1]*c[0])
  const side=area>0?-1:1,edge=b.kind==='commercial'||b.kind==='retail'?3.48:2.95
  segments(b.xy,true,(a,c)=>art.shopPaving.segment(a,c,edge))
  // 서로 맞붙는 두 블록은 같은 UV 좌표, 같은 색으로 이어진다.
  ribbon(tiles,b.xy,edge+.18,-.0378,0xe3d8c6,side*(edge-.18)/2,true)
  // 이어진 상가 정면은 모서리의 접점을 공유한다.
  const joined=entry.faces.length>1?new Set(entry.faces.map(f=>f.edge)):undefined
  if(joined){
    ribbon(tiles,b.xy,4.98,-.03696,0xe3d8c6,side*2.49,true,{edges:joined})
    ribbon(tiles,b.xy,.22,-.03678,0xcda77e,side*4.87,true,{edges:joined})
  }
  if(b.id===1182992142&&b.plaza){
    // 단지 안길에서 동쪽 상가의 두 코너로 이어지는 짧은 보행로.
    for(const [u,v,t] of [[26.1,-110.53,-99.35],[37.8,-103.25,-99.16]]){
      const a:Pair=[u,v],c:Pair=[u,t]
      art.shopPaving.segment(a,c,1.64)
      art.walk.preferred.segment(a,c,1.52)
      tiles.stripe(a,c,-.0375,3.28,0xe3d8c6)
    }
  }
  for(const f of entry.faces){
    const a=b.xy[f.edge],c=b.xy[(f.edge+1)%b.xy.length]
    if(!a||!c)continue
    const dx=c[0]-a[0],dz=c[1]-a[1],width=hypot(dx,dz)
    if(width<3.35)continue
    const mx=(a[0]+c[0])/2,mz=(a[1]+c[1])/2,nx=-side*dz/width,nz=side*dx/width
    const yaw=Math.atan2(-dz,dx)
    const rect=(w:number,d:number,at:number,y:number,color:number,shift=0)=>
      tiles.floor(mx+at*nx+shift*dx/width,y,mz+at*nz+shift*dz/width,w,d,color,yaw)
    const span=Math.min(width,7.32*f.stores.length)
    let curb=Infinity
    // 가게 너머로 바라보는 방향의 가까운 보도만 연결한다. 꺾인 모서리에서 뒤편 도로를 고르지 않는다.
    for(const r of roads){
      const [l,t,h,k]=r.bounds
      if(mx<l-26||mz<t-26||mx>h+26||mz>k+26)continue
      segments(r.xy,r.closed,(p,q)=>{
        const u=q[0]-p[0],v=q[1]-p[1],den=nx*v-nz*u
        if(Math.abs(den)<.72*hypot(u,v)||!den)return
        const s=((p[0]-mx)*nz-(p[1]-mz)*nx)/den
        if(s<0||s>1)return
        const d=((p[0]-mx)*v-(p[1]-mz)*u)/den
        if(d>0)curb=Math.min(curb,d-r.width/2-(r.sidewalk?2.2:0))
      })
    }
    // 진열창을 지나 걷는 폭을 확보하고, 도로가 먼 곳은 나무 사이에 녹지를 남긴다.
    const depth=curb<=8.8?Math.max(3.48,curb+.58):4.98
    const length=Math.min(width+edge*2,span+3.5)
    art.shopPaving.polygon(corners(mx+nx*depth*.5,mz+nz*depth*.5,length,depth,yaw))
    if(!joined)rect(length,depth,depth*.5,-.03696,0xe3d8c6)
    const gap=curb>8.8&&curb<16?3.3:0
    if(gap){
      art.shopPaving.polygon(corners(mx+nx*(depth+curb)*.5,mz+nz*(depth+curb)*.5,gap,curb-depth+1,yaw))
      rect(gap,curb-depth+1,(curb+depth)/2,-.03695,0xe3d8c6)
    }
    // 맞닿은 포장판의 바깥쪽에만 테두리를 남긴다.
    if(!joined)borders.push(()=>{
      const at=(d:number):Pair=>[mx+nx*(depth-.11)+dx*d/width,mz+nz*(depth-.11)+dz*d/width]
      exposed(at(-length/2),at(length/2),(u,v)=>art.shopPaving.contains(u+nx*.18,v+nz*.18),
        (a,b)=>tiles.stripe(a,b,-.03678,.22,0xcda77e))
    })
    // 목재 쇼윈도 앞에는 얇은 적갈색 테두리와 보도블록 무늬를 넣는다.
    rect(span,.23,2.923,-.03568,0xc39270)
    rect(span,.044,2.854,-.03528,0xffedce)
    for(let i=0;i<=f.stores.length;i++){
      const off=(i/f.stores.length-.5)*span
      rect(.37,.36,2.92,-.03494,0xeed7ae,off)
      rect(.19,.18,2.92,-.0346,0x997a63,off)
    }
  }
}

function pitch(art:TownArt,f:Feature) {
  const [x,z]=f.xy[0]
  const school=f.id===1182378857
  const key=f.kind==='basketball'?'rubber':'sand'
  art.brush(x,z,key).poly(f.xy,-.029,f.kind==='basketball'?0x72baad:school?0xefd3a3:0xe5bc88)
  if(school&&!environmentPilot){
    const paint=art.brush(30,29,'bare')
    art.brush(6,23,'sand').floor(6.2,-.028,24,2.32,46,0xefd3a3)
    // 축구장의 골대 2개와 맞물리게 운동장 안쪽에 터치 라인을 그린다.
    const c=0xfff3d8
    for(const z of [15,29.5,44])paint.floor(30,-.015,z,34,.085,c)
    for(const x of [13,47])paint.floor(x,-.015,29.5,.085,29,c)
    for(const k of [-1,1]){
      const z=29.5+14.5*k
      paint.floor(30,-.015,z-k*4,11,.09,c)
      for(const x of [24.5,35.5])paint.floor(x,-.015,z-k*2,.09,4,c)
      paint.disk(30,-.013,z-k*5,.12,.12,c)
      for(const x of [13,47]){
        const u=x===13?1:-1
        for(let j=0;j<8;j++){
          const at=(a:number):Pair=>[x+u*.72*Math.cos(a*TAU/32),z-k*.72*Math.sin(a*TAU/32)]
          paint.stripe(at(j),at(j+1),-.014,.075,c,.01)
        }
      }
    }
    paint.disk(30,-.013,29.5,.17,.17,c)
    for(let j=0;j<64;j++){
      const at=(i:number):Pair=>[30+4.8*Math.cos(i*TAU/64),29.5+4.8*Math.sin(i*TAU/64)]
      paint.stripe(at(j),at(j+1),-.014,.09,c,.006)
    }
    // 서쪽 그늘과 벤치로 이어지는 징검 포장.
    for(let j=0;j<24;j++) {
      const x=5.5+Math.sin(j*.33)*.17,z=1.2+j*1.82
      art.brush(x,z,'tile').floor(x,-.017,z,1.7,1.74,mix(0xede3c7,0xe2d6ba,j%2),-.008)
    }
  }
}

function track(art:TownArt,f:Feature){
  const [x,z]=f.xy[0]
  const base=art.brush(x,z,'concrete',86),steel=art.brush(x,z,'bare',86)
  const paired=!!art.data.boundary&&(f.id===402146071||f.id===402156758)
  // 복선의 덮개 사이에서는 원래의 지상 도로와 보도만 남긴다.
  const hidden=(z:number)=>paired&&crossings.some(([center,w])=>Math.abs(z-center)<w+10)
  const pieces:Pair[][]=[[f.xy[0]]]
  segments(f.xy,false,(a,b)=>{
    if(paired){
      const breaks=crossings.flatMap(([z,w])=>[z-w-10,z+w+10])
        .filter(z=>(z-a[1])*(z-b[1])<0).sort((u,v)=>(u-v)*(b[1]-a[1]))
      for(const z of breaks){
        const p:Pair=[a[0]+(z-a[1])*(b[0]-a[0])/(b[1]-a[1]),z]
        pieces.at(-1)!.push(p)
        pieces.push([p])
      }
    }
    pieces.at(-1)!.push(b)
  })
  for(const line of pieces){
    if(hidden((line[0][1]+line.at(-1)![1])/2))continue
    ribbon(base,line,paired?4.75:3.95,-.034,0x978b85)
    for(const side of [-1,1]){
      ribbon(steel,line,.165,-.014,0x45535a,side*.728)
      ribbon(steel,line,.065,-.010,0xc8c9bc,side*.728)
    }
  }
  segments(f.xy,false,(a,b)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],d=hypot(dx,dz)
    for(let i=.41;i<d;i+=.84){
      const u=a[0]+dx*i/d,v=a[1]+dz*i/d
      if(hidden(v))continue
      if(!art.data.boundary&&hypot(u,v)>TOWN_RADIUS+32)continue
      const p=art.brush(u,v,'bare',40)
      p.floor(u,-.018,v,.225,2.63,0x6c5347,Math.atan2(-dz,dx))
      if(!art.data.boundary&&f.id===402146071&&i%28<.84&&(v< -252||v> -230)){
        const x=u+3.56
        p.box(x,2.952,v,.183,5.92,.177,0x64727b)
        p.box(x-3.56,5.757,v,7.467,.223,.193,0x64727b)
      }
    }
  })
}

function crossing(art:TownArt,f:Feature) {
  if(f.crossing==='unmarked')return
  segments(f.xy,false,(a,b)=>{
    const dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)
    if(l<.5)return
    const p=art.brush(a[0],a[1],'bare',42)
    p.stripe(a,b,-.019,f.width+.24,0x717d86,.12)
    const n=Math.max(1,Math.round(l/.79))
    for(let j=0;j<n;j++){
      const t=(j+.5)/n
      p.floor(a[0]+dx*t,-.011,a[1]+dz*t,.43,f.width,0xfff7df,Math.atan2(-dz,dx))
    }
  })
}

function walkway(art:TownArt,f:Feature){
  if(f.id===643634231)return
  const p=art.brush(...f.xy[0],'bare',55)
  const draw=(line:Pair[])=>{
    segments(line,false,(a,b)=>art.paving.segment(a,b,f.width*.5+.19))
    ribbon(p,line,f.width+.38,-.007,0x896248)
    ribbon(art.brush(...line[0],'brick',55),line,f.width,-.003,0xf0ce9b)
    for(const side of [-1,1])ribbon(p,line,.125,.001,0xfff2cc,side*f.width*.5)
  }
  const lane=railLanes.find(l=>l.id===f.id)
  if(lane){
    // 동쪽·서쪽 접근부만 지면에 두고 철로 위는 별도 경사면에 연결한다.
    const line=f.xy[0][0]<f.xy.at(-1)![0]?f.xy:f.xy.slice().reverse()
    draw([...line.filter(([x])=>x<deckStart),[deckStart+.1,laneZ(lane,deckStart+.1)]])
    draw([[deckEnd-.1,laneZ(lane,deckEnd-.1)],...line.filter(([x])=>x>deckEnd)])
    return
  }
  draw(f.xy)
  if(art.data.boundary&&(f.id===476098893||f.id===-806)){
    // 호수 보행교 난간은 통행 폭 바깥쪽에 둔다. 보행 가능 영역은 교량 데이터가 정한다.
    segments(f.xy,false,(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],d=hypot(dx,dz)
      if(d<.1)return
      for(const side of [-1,1]){
        const u=side*dz/d*f.width*.5,v=-side*dx/d*f.width*.5
        for(const h of [.35,.75])p.beam([a[0]+u,h,a[1]+v],[b[0]+u,h,b[1]+v],.102,.097,h>.5?0xe7ad68:0x457876)
        const n=Math.ceil(d/1.95)
        for(let i=0;i<n;i++){
          const x=a[0]+u+i*dx/n,z=a[1]+v+i*dz/n
          p.post(x,z,-.1,.83,.071,0x346466)
          p.box(x,.841,z,.188,.12,.188,0xffeab5)
        }
      }
    })
  }
  if(f.id===643634225||f.id===643634176){
    segments(f.xy,false,(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],l=hypot(dx,dz)
      for(const s of [-1,1]){
        const u=s*1.41*dz/l,v=-s*1.41*dx/l
        for(const h of [.36,.84])p.beam([a[0]+u,h,a[1]+v],[b[0]+u,h,b[1]+v],.138,.111,h>.5?0xdc9956:0x518978)
        for(let i=0;i<=Math.floor(l/.685);i++)p.box(a[0]+u+i*.685*dx/l,.437,a[1]+v+i*.685*dz/l,.077,.87,.077,0x437e70)
        art.walk.solid.segment([a[0]+u,a[1]+v],[b[0]+u,b[1]+v],.061)
      }
    })
  }
}

export function* makeGround(art:TownArt,data:MapData=art.data) {
  makeWater(art,data.features)
  const roads=data.features.filter(f=>f.layer==='road'&&!f.tunnel&&!f.bridge)
  const borders:(()=>void)[]=[]
  const plan=data.boundary?new Surfaces(data):undefined
  let at=0
  for(const f of data.features) {
    if(++at%8===1)yield at/data.features.length
    const [x,z]=f.xy[0]
    if(f.layer==='rail')track(art,f)
    if(f.layer==='parking')art.brush(x,z,'concrete',84).poly(f.xy,-.036,0xa6a7a5)
    if(f.layer==='parcel'&&f.kind==='construction')art.brush(x,z,'sand').poly(f.xy,-.04,0xc8ac8c)
    if(f.layer==='pitch')pitch(art,f)
    if(f.layer==='playground'&&!(environmentPilot&&(f.id===1182992140||f.id===1182992141)))art.brush(x,z,'rubber').poly(f.xy,-.021,0xe7a171)
    if(f.layer==='road')road(art,f,data,plan)
    if(f.layer==='building')shopLane(art,f,roads,borders)
    if(f.layer==='path'){
      if(f.crossing)crossing(art,f)
      else if(f.bridge)walkway(art,f)
      else path(art,f,f.kind==='alley'?'branch':f.kind==='cycleway'?'bike':'main',plan)
    }
    if(f.kind==='turning_circle') {
      const r=f.width/2
      art.brush(x,z,'tile').disk(x,-.034,z,r+1.72,r+1.72,0xe4d9c2,48)
      const paint=art.brush(x,z,'bare')
      paint.disk(x,-.029,z,r+.24,r+.24,0xb5b2a6,48)
      paint.disk(x,-.026,z,r-.22,r-.22,0xfad168,48)
      const p=art.brush(x,z,'road')
      p.disk(x,-.023,z,r-.35,r-.35,0x859399,48)
      p.floor(x,-.018,z-7.6,5.8,3.6,0x859399)
    }
  }
  for(const draw of borders)draw()
  if(plan){
    roadDetails(art,roads)
    // 역 광장과 벽돌길이 만나는 서쪽 경계에만 띠를 넣는다.
    const edge=corners(632.41,-566.89,11.13,13.61,-.259)
    art.brush(638.15,-566.204,'tile').stripe(edge[0],edge[3],-.0126,.22,0xc7af89)
    // 운정중 정문 보도는 셔틀 옆 벽돌길에서 끝난다.
    const school=data.features.find(f=>f.id===641490973&&f.layer==='campus')
    const gate=school&&campusGate(school)
    if(gate){
      const [x,z]=gate.step(-6.16)
      art.brush(x,z,'tile').floor(x,-.0126,z,6.8,.18,0xc9a67b,gate.yaw)
    }
  }
  paintWaterBridges(art)
  for(const t of data.trails){
    if(t.id==='G4'||t.id==='G5'||t.id==='G6'){
      // 활동 원판 내부에는 모험·채집용 잔디를 남긴다.
      const [a,b]=t.xy
      const l=hypot(b[0]-a[0],b[1]-a[1])
      const count=Math.max(0,Math.floor((l-(t.id==='G4'?3.4:6.4))/.94))
      for(let j=0;j<count;j++){
        const x=a[0]+(b[0]-a[0])*(j+.2)*.94/l,z=a[1]+(b[1]-a[1])*(j+.2)*.94/l
        art.brush(x,z,'concrete').disk(x,-.023,z,.74,.38,0xe1d5b4,9,j%2?.14:-.09)
      }
      continue
    }
    path(art,t,t.id==='G0'||t.id==='G1'?'school':'branch',plan)
  }
  if(environmentPilot){
    schoolPaving(art)
  }else{
    // 현관 앞 낮은 포장과 화단이 운동장 모래와 섞이지 않도록 한다.
    const tile=art.brush(29,-3,'tile')
    tile.floor(29,-.013,-2.66,11.2,5.85,0xf6e6c9,.0366)
    tile.floor(15,-.022,-3.35,33.6,4.57,0xe6d8bf,.0366)
    tile.floor(37,-.022,-3.48,9.15,3.65,0xe6d8bf,-.0366)
    // 현관에서 두 갈래로 나뉘는 포장길에 별 모양 모자이크를 넣는다.
    const badge=art.brush(29,.7,'bare')
    const q=(r:number,a:number):Pair=>[29+r*Math.sin(a),.7-r*Math.cos(a)]
    for(let i=0;i<32;i++){
      const a=TAU*i/32,b=TAU*(i+1)/32
      const color=i%2?0xd38b69:0xeab078
      badge.quad(point(q(2.16,a),-.005),point(q(2.16,b),-.005),point(q(1.82,b),-.005),point(q(1.82,a),-.005),color)
    }
    tile.disk(29,-.005,.7,1.825,1.825,0xffefce,32)
    badge.disk(29,-.004,.7,1.27,1.27,0x5b9590,32)
    badge.disk(29,-.003,.7,1.17,1.17,0xf7d193,32)
    for(let i=0;i<10;i++) {
      const a=i*TAU/10,b=(i+1)*TAU/10
      badge.tri([29,-.002,.7],point(q(i%2?.42:1,a),-.002),point(q(i%2?1:.42,b),-.002),i%2?0xfffbdf:0xffe4b7)
    }
  }
  for(const area of ['life','quest','battle']){
    const [x,z,r]=area==='life'?[60.7,27,3.8]:area==='battle'?[-8,69.5,7.5]:[33,69.5,8.8]
    const p=art.brush(x,z,'grass')
    p.disk(x,-.041,z,r+.45,r,0xadd185,21)
  }
}
