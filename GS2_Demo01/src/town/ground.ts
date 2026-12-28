import {TAU, hypot, segments, type Feature, type Pair, type Polyline} from './map'
import { Paint, mix, point, sun } from './paint'
import type { TownArt } from './art'

function ribbon(p:Paint,path:Pair[],width:number,y:number,color:number,shift=0,closed=false) {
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
    const at=(r:number)=>point([a[0]+u*r,a[1]+v*r],y)
    return [at(shift+width*.5),at(shift-width*.5)]
  })
  segments(path,closed,(_,__,i)=>{
    const a=pts[i],b=pts[(i+1)%pts.length]
    p.quad(a[0],a[1],b[1],b[0],color)
  })
}

/** 차로와 보행로 사이에 경계석·갓길·포장 띠를 둔다. 폭은 추정값이다. */
function road(art:TownArt,f:Feature) {
  const [x,z]=f.xy[0],p=art.brush(x,z,'road',95),paint=art.brush(x,z,'bare',95)
  const w=f.width
  const high=f.kind==='trunk'||f.kind==='trunk_link'
  if(f.sidewalk)ribbon(art.brush(x,z,'tile',95),f.xy,w+4.4,-.034,0xe5d9be)
  ribbon(art.brush(x,z,'concrete',95),f.xy,w+.45,-.032,high?0xbebfbe:0xcacac4)
  ribbon(p,f.xy,w,-.03,f.kind==='service'?0x939da3:high?0x79828d:0x828e9d,0,f.closed)
  if(f.kind!=='service'){
    for(const n of [-1,1]){
      ribbon(paint,f.xy,.105,-.025,high?0xf6f2db:0xf8cb65,n*(w/2-.27))
      ribbon(paint,f.xy,.16,-.024,0x626d76,n*(w/2-.095))
    }
    if(!high&&w>5.5)ribbon(paint,f.xy,.135,-.02,0xf4c459)
    if(high||w>=10)segments(f.xy,false,(a,b)=>{
      const u=b[0]-a[0],v=b[1]-a[1],d=hypot(u,v)
      if(d<3)return
      for(let i=1;i<d-2;i+=7.5){
        const x=a[0]+u*i/d,z=a[1]+v*i/d
        if(hypot(x,z)>346)continue
        const n=high?0:2.9
        paint.floor(x-v*n/d,-.019,z+u*n/d,2.8,.135,0xf8f5da,Math.atan2(-v,u))
        if(n)paint.floor(x+v*n/d,-.019,z-u*n/d,2.8,.135,0xf8f5da,Math.atan2(-v,u))
      }
    })
  }
  for(const [u,v] of [f.xy[0],f.xy[f.xy.length-1]])if(hypot(u,v)<342)
    p.disk(u,-.026,v,w/2,w/2,high?0x79828d:0x828e9d)
}

function path(art:TownArt,line:Polyline,style:'school'|'main'|'branch'|'bike'){
  const [x,z]=line.xy[0],w=line.width
  const tile=art.brush(x,z,style==='branch'?'concrete':style==='school'?'tile':'brick',45)
  const trim=art.brush(x,z,'bare',45)
  const c=style==='school'?0xf9ebd6:style==='main'?0xf3dcb6:style==='bike'?0xb78e7c:0xf4d9b5
  const k=style==='branch'?-.012:style==='main'?-.010:style==='school'?-.008:-.014
  ribbon(trim,line.xy,w+.21,-.018,0x948773)
  ribbon(trim,line.xy,w+.15,-.016,0xd9ccaa)
  ribbon(tile,line.xy,w,k,c)
  for(const p of [line.xy[0],line.xy[line.xy.length-1]]){
    trim.disk(p[0],-.016,p[1],w*.5+.06,w*.5+.06,0xd8c7a2)
    tile.disk(p[0],k,p[1],w*.5,w*.5,c)
  }
  if(style!=='branch'){
    for(const s of [-1,1]){
      ribbon(trim,line.xy,.075,k+.0006,sun(c,.38),s*(w/2-.24))
      ribbon(tile,line.xy,.155,k+.001,style==='main'?0xd7ae84:0xd69672,s*(w/2-.1))
    }
  }
}

function pitch(art:TownArt,f:Feature) {
  const [x,z]=f.xy[0]
  const school=f.id===1182378857
  const key=f.kind==='basketball'?'rubber':'sand'
  art.brush(x,z,key).poly(f.xy,-.029,f.kind==='basketball'?0x72baad:school?0xefd3a3:0xe5bc88)
  if(school){
    const paint=art.brush(30,29,'bare')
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

export function makeGround(art:TownArt) {
  const data=art.data
  const grass=art.brush(0,0,'grass',900)
  grass.floor(0,-.047,0,1390,1390,0xbad784)
  for(const f of data.features) {
    const [x,z]=f.xy[0]
    if(f.layer==='green'&&f.closed)grass.poly(f.xy,-.043,0xabcf79)
    if(f.layer==='parcel'&&f.kind==='construction')art.brush(x,z,'sand').poly(f.xy,-.04,0xc8ac8c)
    if(f.layer==='campus')grass.poly(f.xy,-.039,0xb5d979)
    if(f.layer==='pitch')pitch(art,f)
    if(f.layer==='playground')art.brush(x,z,'rubber').poly(f.xy,-.021,0xe7a171)
    if(f.layer==='road')road(art,f)
    if(f.layer==='path')path(art,f,f.kind==='cycleway'?'bike':'main')
    if(f.kind==='turning_circle') {
      const r=f.width/2
      art.brush(x,z,'tile').disk(x,-.034,z,r+1.72,r+1.72,0xe4d9c2,48)
      const paint=art.brush(x,z,'bare')
      paint.disk(x,-.029,z,r+.24,r+.24,0xb5b2a6,48)
      paint.disk(x,-.026,z,r-.22,r-.22,0xfad168,48)
      const p=art.brush(x,z,'road')
      p.disk(x,-.023,z,r-.35,r-.35,0x828e9d,48)
      p.floor(x,-.018,z-7.6,5.8,3.6,0x828e9d)
    }
  }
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
    path(art,t,t.id==='G0'||t.id==='G1'?'school':'branch')
  }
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
  for(const area of ['life','quest','battle']){
    const [x,z,r]=area==='life'?[60.7,27,3.8]:area==='battle'?[-8,69.5,7.5]:[33,69.5,8.8]
    const p=art.brush(x,z,'grass')
    p.disk(x,-.041,z,r+.45,r,0xb8d877,21)
  }
}
