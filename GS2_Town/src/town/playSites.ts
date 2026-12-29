import type {Pair,Pad,Landmark,MapData} from './map.ts'

// 현장 제보의 동 번호·보도·주차열과 대조한 한빛마을 시범판 좌표. 길이 단위는 m.
export const playSites={
 carrot:{name:'당근놀이터',x:-41.25,z:-66.42,w:8.39,d:8.39,color:0xff9c46,ink:0x976032},
 heart:{name:'하트놀이터',x:-219,z:35.43,w:16,d:11,color:0xf79795,ink:0x9c415f},
 web:{name:'거미줄놀이터',x:-273.49,z:-109.455,w:7.59,d:6.62,color:0x63b9b1,ink:0x286279},
 plane:{name:'비행기놀이터',x:192.1,z:-123.6,w:7.26,d:6.58,color:0x74c3df,ink:0x22587f},
 square:{name:'동그란광장',x:254,z:-53,w:14.6,d:14.6,color:0xe9c68d,ink:0x326957},
 ship:{name:'배놀이터',x:268,z:23,w:12.75,d:9.72,color:0x5eb9cb,ink:0x254f78},
 rope:{name:'줄놀이터',x:337,z:-79,w:11.95,d:7.43,color:0x7ac39a,ink:0x25675e}
} as const
export type Site=keyof typeof playSites
export const siteKeys=Object.keys(playSites) as Site[]
// 단지 보행로와 잇는 포장과 식재 제외 폭은 같은 선분에서 계산한다.
export const paths:Record<Site,number[][]>={
 carrot:[[-8,1,-10.4,1]],
 heart:[[14,0,21,0],[6,-11,5,-19]],
 web:[[-6.6,0,-14.8,0]],
 plane:[[0,6,1.3,12]],
 square:[[-10,-9,-16,-14],[12,-3.5,24,-7],[-13.4,4.5,-29.25,-1.6],[9.3,10.4,19,21.5]],
 ship:[[-2,-9,-2,-16],[12,1,23,1]],
 rope:[[-11.4,0,-16,0],[4,-7.1,4,-14]]
}
const access=siteKeys.flatMap(k=>paths[k].map(([u,v,x,z])=>{
 const s=playSites[k]
 return {x:s.x+u,z:s.z+v,dx:x-u,dz:z-v}
}))
export const onAccess=(x:number,z:number,r=0)=>access.some(a=>{
 const u=x-a.x,v=z-a.z
 if(Math.abs(u)>20+r||Math.abs(v)>20+r)return false
 const t=Math.max(0,Math.min(1,(u*a.dx+v*a.dz)/(a.dx*a.dx+a.dz*a.dz)))
 return (u-t*a.dx)**2+(v-t*a.dz)**2<(1.24+r)**2
})
export const inPlaySite=(x:number,z:number,h=0)=>siteKeys.some(k=>{
 const s=playSites[k]
 const u=Math.abs(x-s.x)/(s.w+h),v=Math.abs(z-s.z)/(s.d+h)
 return u<=1&&v<=1&&(k==='heart'||k==='carrot'||k==='rope'||u*u+v*v<=1)
})||onAccess(x,z,h)
// 기존 놀이터와 바로 맞닿은 자동 생성 놀이대까지 비운다.
export const retiredPlay=(x:number,z:number)=>[
 [-108,-26.7,12,9],[-79,-73.13,28,7],[-146,12.99,21,14],[-135.25,-86.2,14,11]
].some(([u,v,w,d])=>Math.abs(x-u)<=w&&Math.abs(z-v)<=d)

export function outline(k:Site,scale=1):Pair[]{
 const {x,z,w,d}=playSites[k]
 const power=k==='rope'||k==='carrot'?.32:1
 const wave=(v:number)=>Math.sign(v)*Math.pow(Math.abs(v),power)
 return Array.from({length:80},(_,i)=>{
   const a=Math.PI*i/40
   return [x+w*wave(Math.cos(a))*scale,z+d*wave(Math.sin(a))*scale]
 })
}

export const discoveries=[
 ['P1','carrot',-41.25,-60.6,'큰 당근 지붕과 초록 잎을 찾아보세요'],
 ['P2','plane',192.1,-118.5,'활주로와 프로펠러가 있는 곳'],
 ['P3','heart',-219,41.1,'분홍색 하트 안으로 풍경이 보이는 곳'],
 ['P4','web',-273.49,-104.1,'거미줄이 방사형으로 펼쳐진 곳']
] as const

export function revisePlaygrounds(core:MapData,marks:Landmark[]){
 const real=new Map(core.features.filter(f=>f.layer==='playground').map(f=>[f.id,f.xy]))
 const pads:Pad[]=core.pads.filter(p=>p.id==='P0')
 for(const key of siteKeys){
  const s=playSites[key],discovery=discoveries.find(d=>d[1]===key)
  const xy=key==='heart'&&real.has(1182992141)?real.get(1182992141)!:outline(key)
  const xs=xy.map(p=>p[0]),zs=xy.map(p=>p[1])
  pads.push({id:discovery?.[0]??key,x:s.x,z:s.z,xy,bounds:[Math.min(...xs),Math.min(...zs),Math.max(...xs),Math.max(...zs)],
   area:Math.abs(xy.reduce((sum,[x,z],i)=>sum+x*xy[(i+1)%xy.length][1]-z*xy[(i+1)%xy.length][0],0))/2,
   raw:[s.x,s.z],move:0,floor:key,reason:'한빛마을 현장 제보 반영'})
  if(!discovery)continue
  const [id,,x,z,hint]=discovery,mark=marks.find(p=>p.id===id)
  // 놀이기구를 가로지르지 않도록 마지막 직선 접근로의 방향을 정한다.
  const trail=id==='P1'?{x:x+14,z}:id==='P2'?{x:x-13,z}:id==='P3'?{x:x+16,z}:{x,z:z+11}
  if(mark)Object.assign(mark,{name:s.name,x,z,hint,trail,face:Math.atan2(s.x-x,s.z-z),photo:{x:s.x,z:s.z},
   span:key==='heart'?14:11,elevation:33,azimuth:12,aimHeight:1.36})
 }
 core.pads=pads
}
