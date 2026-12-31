import * as T from 'three'
import type {TownArt} from './art'
import {banks,random,segments,TAU,WATER_LEVEL,type Feature,type Pair} from './map'
import {Paint} from './paint'
import {riseAt} from './terrain'
import {lakeLevel} from './waterBridges'

type Site={x:number;z:number;dx:number;dz:number;h:number;seed:number}
const cell=(x:number,z:number)=>Math.floor(x/16)+4096*Math.floor(z/16)

function reeds(){
 const p=new Paint(),rng=random(597)
 for(let i=0;i<13;i++){
  const a=i*2.4,u=Math.cos(a),v=Math.sin(a),h=.48+rng()*.65
  const x=u*.085,z=v*.085,color=i%2?0x779c42:0x447c48
  p.quad([x-.036*v,-.12,z+.036*u],[x+.036*v,-.12,z-.036*u],
   [x+.28*u+.023*v,h*.62,z+.28*v-.023*u],[x+.28*u-.023*v,h*.62,z+.28*v+.023*u],
   color,undefined,[color,color,0xabc452,0x93b444])
  p.tri([x+.28*u-.023*v,h*.62,z+.28*v+.023*u],[x+.28*u+.023*v,h*.62,z+.28*v-.023*u],
   [x+.42*u,h*.83,z+.42*v],0xbfd569)
 }
 for(const x of [-.1,.09]){
  const h=x<0?1.14:.91
  p.rod([x,-.1,0],[x+.05,h,0],.016,0x819737,4,.012,false)
  p.rod([x+.045,h-.22,0],[x+.05,h,0],.044,0x9a5732,6,.031)
 }
 return p
}

export function shoreDetails(art:TownArt,lakes:Feature[],streams:Feature[]){
 const sites=new Map<number,Site[]>()
 const add=(ring:Pair[],closed:boolean,h:number)=>{
  let left=1.2
  segments(ring,closed,(a,b)=>{
   const len=Math.hypot(b[0]-a[0],b[1]-a[1])
   if(!len)return
   const dx=(b[0]-a[0])/len,dz=(b[1]-a[1])/len
   while(left<len){
    const x=a[0]+dx*left,z=a[1]+dz*left,k=cell(x,z)
    const seed=Math.imul(Math.round(x*10),73856093)^Math.imul(Math.round(z*10),19349663)
    const list=sites.get(k)??[]
    list.push({x,z,dx,dz,h,seed})
    sites.set(k,list)
    left+=4+random(seed)()*6
   }
   left-=len
  })
 }
 for(const lake of lakes)for(const r of [lake.xy,...lake.holes??[]])add(r,true,lakeLevel)
 for(const f of streams){
  const sides=banks(f)
  for(const i of [0,1])add(sides.map(p=>p[i]),false,WATER_LEVEL)
 }
 const stone=new Paint()
 stone.ellipsoid(0,0,0,.26,.19,.21,0xfff9ec,8,4)
 const mat=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
 art.sun!.bind(mat,'solid')
 const layers=[reeds(),stone].map((p,i)=>{
  const m=new T.InstancedMesh(p.build(),mat,160)
  m.name=i?'물가의 둥근 돌':'물가의 부들'
  m.frustumCulled=false
  m.count=0
  art.root.add(m)
  return m
 })
 const matrix=new T.Matrix4(),color=new T.Color(),scale=new T.Vector3()
 let cx=Infinity,cz=Infinity,range=0
 art.animators.push((_,pos)=>{
  const x=Math.round(pos.x/4)*4,z=Math.round(pos.z/4)*4
  if(x===cx&&z===cz&&range===art.range)return
  cx=x;cz=z;range=art.range
  for(const m of layers)m.count=0
  if(range<=2.5){
   const radius=16*range
   for(let u=x-radius;u<x+radius+16;u+=16)for(let v=z-radius;v<z+radius+16;v+=16){
    for(const s of sites.get(cell(u,v))??[]){
     if((s.x-x)**2+(s.z-z)**2>radius*radius)continue
     const rng=random(s.seed),count=3+Math.floor(rng()*5)
     const group=[]
     for(let i=0;i<count;i++){
      const along=(i-(count-1)/2)*.32,across=(rng()-.5)*.54
      const a=s.x+s.dx*along-s.dz*across,b=s.z+s.dz*along+s.dx*across
      const reed=i<2&&count>3,pad=reed?.53:.32
      if(art.walk.preferred.contains(a,b,1.2+pad)||art.paving.contains(a,b,pad)||
       art.walk.solid.bridge.contains(a,b,pad)||art.walk.solid.road.contains(a,b,pad))continue
      group.push({a,b,reed})
     }
     if(group.length<3)continue
     for(const [i,{a,b,reed}] of group.entries()){
      const m=layers[reed?0:1]
      if(m.count>=m.instanceMatrix.count)continue
      matrix.makeRotationY(rng()*TAU).scale(scale.setScalar(.58+rng()*.56))
      matrix.setPosition(a,riseAt(a,b)+s.h,b)
      m.setMatrixAt(m.count,matrix)
      m.setColorAt(m.count++,color.setHex(reed?0xffffff:[0x9d9782,0xc2b59d,0x8b938b][i%3]))
     }
    }
   }
  }
  for(const m of layers){
   m.visible=m.count>0
   if(m.visible){
    m.instanceMatrix.needsUpdate=true
    m.instanceColor!.needsUpdate=true
   }
  }
 })
}
