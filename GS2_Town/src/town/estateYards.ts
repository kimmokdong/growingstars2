import type {Garden} from './foliage'
import {barrier,garage,guardHouse,marker} from './pilotEntry'
import {arbor,lockers,recycling} from './pilotObjects'
import {charger,swings,wisteria} from './pilotCommons'
import {parked} from './pilotParking'
import {bikePort} from './bikePort'
import {lamp} from './street'

type Lot=[kind:string,x:number,z:number,w:number,d:number]
export type Estate={town:string,n:number,lots:Lot[],links:number[][]}

// 각 마당은 원본 건물과 분리된 게임 시설이다. 보행 판정, 그림자, 실루엣은 8단지와 같은 경로로 등록한다.
export function estateYards(g:Garden,estates:Estate[]){
 const a=g.art,prior=a.architecture
 const plots=estates.flatMap(e=>e.lots)
 const byCell=new Map<number,Lot[]>()
 for(const lot of plots){
  const [,x,z,w,d]=lot
  for(let i=Math.floor((x-w)/16);i<=Math.floor((x+w)/16);i++)for(let j=Math.floor((z-d)/16);j<=Math.floor((z+d)/16);j++){
   const k=i+j*512
   if(!byCell.has(k))byCell.set(k,[])
   byCell.get(k)!.push(lot)
  }
 }
 for(const [kind,seeds] of g.plants)g.plants.set(kind,seeds.filter(q=>
  !byCell.get(Math.floor(q.x/16)+512*Math.floor(q.z/16))?.some(([,x,z,w,d])=>Math.abs(x-q.x)<w&&Math.abs(z-q.z)<d)))
 a.architecture=true
 try{
  for(const {town,n,lots,links} of estates){
   for(const [x,z,u,v,w] of links){
    const curb=a.brush(x,z,'bare',54),tile=a.brush(x,z,w>3?'road':'brick',54)
    curb.stripe([x,z],[u,v],-.031,w+.26,0xbbaa91)
    tile.stripe([x,z],[u,v],-.028,w,w>3?0x849393:0xefd8b4)
   }
   const theme=[0x2a8677,0xb2694d,0x437e9d,0x74689c][n%4]
   for(const [kind,x,z,w,d] of lots){
    const p=a.brush(x,z,'building',38)
    const ground=a.brush(x,z,'tile',44)
    const seed=Math.abs(x*17+z*13)
    if(kind!=='recycle'&&kind!=='swings'){
      const park=kind==='charging'
      p.floor(x,-.024,z,w*2,d*2,park?0xe5d4a8:0xbfa885)
      const base=park?a.brush(x,z,'road',46):ground
      base.floor(x,-.021,z,w*2-.25,d*2-.23,park?0x7a8789:n%2?0xe8d4b6:0xe1d8bf)
      for(let i=1;i<w*2;i++)p.floor(x-w+i,-.017,z+d-.09,.91,.128,i%3?0xf7edda:0xcb9966)
    }
    switch(kind){
     case 'entry':
      marker(g,x-3.54,z-.45,town,String(n))
      guardHouse(a,x+1.84,z-1.1)
      barrier(a,x+5,z+.7)
      lamp(a,x-6.27,z+2.52,.96)
      break
     case 'court':
      arbor(g,x,z);wisteria(a,x,z)
      lamp(a,x+3.51,z-2.7,.93)
      break
     case 'garage':garage(g,x,z);break
     case 'swings':swings(a,x,z);break
     case 'parcel':lockers(a,x,z);a.shelters.push({x,z,rx:1.35,rz:.52,top:2.4});break
     case 'recycle':recycling(a,x,z);a.shelters.push({x,z,rx:2.48,rz:.94,top:2.5});break
     case 'bikes':
      bikePort(p,x,z,theme)
      a.walk.solid.box(x,z,5,2.24)
      a.shelters.push({x,z,rx:2.71,rz:1.36,top:2.77})
      a.shadow(x,z,3,1.78)
      break
     case 'charging':
      charger(a,x-1.51,z-3.27)
      p.floor(x-1.51,-.019,z+.11,2.823,5.12,0x54a799)
      for(let i=-1;i<=1;i++)p.floor(x+i*3.02,-.013,z+.11,.097,5.28,0xfffae0)
      for(const side of [-1,1]){
       const u=x+side*1.51
       for(const dir of [-1,1])p.box(u+dir*.66,.05,z-2.28,.54,.16,.196,0x283e49)
       if(side>0||seed%3)parked(a,u,z+.16,[side<0?'compact':seed%2?'suv':'sedan',
        [0xf3b35c,0x528096,0xf7f1d6,0xa34a45,0x6bc8be][(seed+side+5)%5],side>0&&seed%3?Math.PI:0])
      }
      break
    }
    if(w>=3.5&&kind!=='garage'){
     for(let j=0;j<8;j++){
      const u=x+(j-3.5)*.54,v=z-d+.18+.09*Math.sin(j)
      g.place('low',u,v,.69+.12*Math.sin(j),-.033,j*1.41,.8)
      g.bloom(u,v+.099,.82,(n+j)%4,.044)
     }
    }
   }
  }
 }finally{a.architecture=prior}
 a.root.userData.yards=plots.length
}
