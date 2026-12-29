import {banks,brookDeck,discoveryPaths,inside,lakeStops,landmarks,random,segments,TAU,type Feature,type MapData,type Pair} from './map.ts'
import type {TownArt} from './art'
import {lakeSpots} from './lakePlan.ts'
import {openGarden,onLilyDeck,patch} from './planting.ts'
import {entryIslands} from './estateDrive.ts'
import {inPlaySite} from './playSites.ts'
import {Space,type Walking} from './walk.ts'

export const drifts=['azalea','aster','buttercup','woodruff','sedge'] as const
export type Drift=typeof drifts[number]
type Habitat='school'|'yard'|'park'|'verge'|'bank'
type Sow=(kind:Drift,x:number,z:number,size:number,yaw:number,height:number,tint:number)=>void
type Fixtures=Pick<TownArt,'shelters'|'lobbies'|'parkDoors'|'yardPaving'>
const colors=[0xffefcf,0xfffde8,0xf4ffef,0xe5fcfa]

// 같은 구간에는 주된 꽃색 하나를 이어 심고 풀숲이 덜 자란 틈에 다른 종이 섞인다.
const beds:Record<Habitat,Drift[]>={
  school:['buttercup','azalea','aster','buttercup','woodruff'],
  yard:['azalea','azalea','woodruff','aster','woodruff'],
  park:['woodruff','aster','buttercup','woodruff','aster'],
  verge:['woodruff','buttercup','woodruff','azalea','sedge'],
  bank:['aster','sedge','sedge','woodruff','sedge']
}

// 교통과 시설의 충돌 자료에는 쓰지 않는 식재 전용 공간. 보도·자전거길과
// 수업·관찰 지점은 중심이 아니라 군락의 바깥 잎까지 닿지 않게 비운다.
export function plantingClearance(data:MapData,features:Feature[],fixtures?:Fixtures){
  const clear=new Space()
  for(const f of features){
    // 차도에서 보행 안길로 전환된 단지도 양쪽 보도 폭을 남긴다.
    if(f.layer==='road'&&!f.tunnel||f.layer==='path'&&(f.sidewalk||f.restricted||f.kind==='cycleway')||f.layer==='rail'){
      const w=f.layer==='rail'?2.04:f.width*.5+(f.sidewalk?2.62:.4)
      segments(f.xy,f.closed,(a,b)=>clear.segment(a,b,w))
    }else if(f.layer==='pitch'||f.layer==='playground'||f.layer==='building'&&f.base){
      clear.polygon(f.xy,.35)
    }else if(f.layer==='node'&&(f.kind==='bus_stop'||f.kind==='crossing')){
      clear.dot(...f.xy[0],f.kind==='bus_stop'?3.4:2)
    }
  }
  for(const {x,z,rx,rz} of fixtures?.shelters??[])clear.box(x,z,rx*2,rz*2)
  for(const {front,sides} of fixtures?.lobbies??[])for(const p of sides)clear.segment(front,p,.84)
  for(const {at,width} of fixtures?.parkDoors??[])clear.dot(...at,width)
  for(const pad of data.pads)clear.polygon(pad.xy,.4)
  for(const [x,z,w,d] of entryIslands)clear.box(x,z,w,d)
  for(const m of lakeSpots)clear.dot(m.x,m.z,m.radius+.7)
  for(const m of [...landmarks,...lakeStops,brookDeck]){
    clear.dot(m.x,m.z,Math.max(m.id.startsWith('bus')?3.5:2,m.radius+.95))
    if(m.trail)clear.segment([m.x,m.z],[m.trail.x,m.trail.z],1.52)
  }
  for(const {mark,start} of discoveryPaths())clear.segment([start.x,start.z],[mark.x,mark.z],1.05)
  // 교내 포장과 텃밭, 역 광장과 교량 접근부는 잔디색 바닥 위에도 놓인다.
  clear.box(0,-37,105,22)
  clear.box(-34,10.8,38,26.2)
  clear.segment([-51,-33],[-53,43],1.92)
  clear.segment([-54,42],[6,44],2.05)
  clear.segment([4.6,44],[4.6,-2.6],1.95)
  clear.box(-46.5,46.4,21,7)
  clear.box(-55.2,39,4.5,19)
  clear.box(632,-567,15.5,16.5)
  clear.box(583,-133,17,10)
  clear.box(114,-188,16,7)
  return clear
}

/** 기존 수목과 시설이 확정된 뒤에만 호출한다. 별개 난수와 간격 표를 사용해
 * 사람이 다닐 수 있는 지점이나 조경 편집본의 좌표가 달라지지 않는다. */
export function* understory(data:MapData,outer:Feature[],walk:Walking,paving:Space,sow:Sow,fixtures?:Fixtures){
  const features=data.features.concat(outer)
  const clear=plantingClearance(data,features,fixtures),spacing=new Space()
  const wet=walk.solid.water
  const bunch=(habitat:Habitat,x:number,z:number,yaw:number,rng:()=>number)=>{
    const dense=patch(x,z,12,6159)
    const bank=habitat==='bank',school=habitat==='school'
    if(!school&&dense<(bank?.17:.28))return
    const palette=beds[habitat]
    const hue=patch(x,z,25,3471)
    const main=palette[Math.min(4,Math.floor(hue*5))]
    const count=1+Math.floor((bank||school?2.7:2.25)*dense+rng())
    const spread=habitat==='park'?.99:.53
    for(let i=0;i<count;i++){
      const across=(rng()-.5)*spread,along=(i%2?-1:1)*Math.ceil(i/2)*(.84+rng()*.72)
      const u=x+Math.cos(yaw)*along-Math.sin(yaw)*across,v=z+Math.sin(yaw)*along+Math.cos(yaw)*across
      const kind=i&&rng()<.36?palette[Math.floor(rng()*5)]:main
      const size=(.71+.52*rng())*(i?.86:1)*(school?.81:1)
      const height=.8+.35*rng(),angle=TAU*rng()
      const radius=size*.99
      const tone=patch(u,v,7,9627)*.67+rng()*.33
      if(clear.contains(u,v,radius)||paving.contains(u,v,radius)||fixtures?.yardPaving?.contains(u,v,radius)||walk.preferred.contains(u,v,radius+.54)||
        spacing.contains(u,v,radius*.55)||!walk.walkable(u,v,radius)||wet.contains(u,v,radius)||
        openGarden(u,v,radius+.43)||inPlaySite(u,v,radius)||onLilyDeck(u,v,radius))continue
      spacing.dot(u,v,radius*.55)
      sow(kind,u,v,size,angle,height,colors[Math.min(3,Math.floor(tone*4))])
    }
  }
  // 선분 길이가 짧은 곡선에서도 첫 군락이 꼭짓점마다 반복되지 않도록 남은 거리를 이월한다.
  function ribbon(xy:Pair[],closed:boolean,habitat:Habitat,offset:number,gap:number,rng:()=>number){
    for(const side of [-1,1]){
      let d=rng()*gap
      segments(xy,closed,(a,b)=>{
        const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz)
        if(!length)return
        const angle=Math.atan2(dz,dx)
        while(d<length){
          const lateral=side*(offset+.98+rng()*(habitat==='bank'?.78:1.27))
          const x=a[0]+(dx*d-dz*lateral)/length,z=a[1]+(dz*d+dx*lateral)/length
          const site=habitat==='yard'&&wet.contains(x,z,3.5)?'bank':habitat
          bunch(site,x,z,angle,rng)
          d+=gap*(.63+.81*rng())
        }
        d-=length
      })
    }
  }
  // 교정의 남서쪽 담장을 따라 화단의 높이를 낮춰 저학년 캐릭터를 가리지 않는다.
  const campus=random(12379)
  for(const [a,b] of [
    [[-48,25],[-11,25]],[[-49,39],[-2,40]],[[-34,47],[3,48]],
    [[-48,27],[-48,38]],[[1.65,2],[1.65,40]],[[47,-22],[47,-3]],
    [[51,-21],[51,-3]],[[57,9],[57,48]],[[69,17],[69,54]]
  ] as [Pair,Pair][])ribbon([a,b],false,'school',0,1.83,campus)
  yield
  for(const f of features){
    if(f.tunnel||f.bridge||f.crossing||f.restricted)continue
    const rng=random(Math.imul(f.id,2654435761)^18449)
    if(f.layer==='lake')ribbon(f.xy,true,'bank',.1,2.4,rng)
    else if(f.layer==='water'&&f.kind==='brook'){
      const sides=banks(f)
      for(const i of [0,1])ribbon(sides.map(s=>s[i]),false,'bank',.19,2.1,rng)
    }else if(f.layer==='water')ribbon(f.xy,false,'bank',f.width*.5,2.72,rng)
    else if(f.layer==='road')ribbon(f.xy,f.closed,'verge',f.width*.5+(f.sidewalk?2.62:.4),5.8,rng)
    else if(f.layer==='path'&&(f.kind==='footway'||f.kind==='alley')){
      ribbon(f.xy,f.closed,'yard',f.width*.5+(f.sidewalk?2.62:.55),8.15,rng)
    }else if(f.layer==='building'&&['apartments','residential','house'].includes(f.kind)){
      ribbon(f.xy,true,'yard',1.51,5.4,rng)
    }else if((f.layer==='park'||f.layer==='green')&&f.xy.length>2){
      const [west,north,east,south]=f.bounds
      for(let u=west;u<east;u+=8.2){
        yield
        for(let v=north;v<south;v+=7.55){
          const x=u+rng()*8.2,z=v+rng()*7.55
          if(!inside(f.xy,x,z)||f.holes?.some(h=>inside(h,x,z)))continue
          bunch(wet.contains(x,z,4)?'bank':'park',x,z,rng()*TAU,rng)
        }
      }
    }else continue
    yield
  }
}
