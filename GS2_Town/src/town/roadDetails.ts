import type {TownArt} from './art'
import {random,segments,squaredToSegment,type Feature} from './map'
import {gameCrossings} from './crossings'
import {offset} from './paint'
import {Space} from './walk'

export function roadDetails(art:TownArt,roads:Feature[]){
 const marks=new Space()
 for(const {a,b,width} of art.data.crossings??gameCrossings)marks.segment(a,b,width/2+1.8)
 for(const f of art.data.features)if(f.crossing)segments(f.xy,false,(a,b)=>marks.segment(a,b,f.width/2+1.8))
 for(const f of roads){
  if(f.closed||f.width<5||f.kind==='service'||f.kind==='turning_circle')continue
  const rng=random(f.id^31037),half=f.width/2
  segments(f.xy,false,(a,b)=>{
   const dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz)
   if(len<15)return
   const yaw=Math.atan2(-dz,dx)
   for(let d=6+rng()*6;d<len-6;d+=13+rng()*12){
    const side=rng()<.5?-1:1,kind=rng()
    const drain=kind<.44&&f.sidewalk
    const [x,z]=offset(...a,d,side*(drain?half-.24:Math.min(1.56,half-.92)),yaw)
    if(marks.contains(x,z,1.4)||art.walk.solid.crossing.contains(x,z,2))continue
    if(roads.some(g=>g!==f&&x>=g.bounds[0]-g.width*.5-2&&x<=g.bounds[2]+g.width*.5+2&&
     z>=g.bounds[1]-g.width*.5-2&&z<=g.bounds[3]+g.width*.5+2&&g.xy.some((p,i)=>
      i>0&&squaredToSegment(x,z,...g.xy[i-1],...p)<(g.width*.5+2)**2)))continue
    const p=art.brush(...f.xy[0],'bare',95)
    if(drain){
     p.floor(x,-.022,z,.86,.36,0x596669,yaw)
     for(let i=-3;i<=3;i++){
      const [u,v]=offset(x,z,i*.105,0,yaw)
      p.floor(u,-.021,v,.037,.31,0x8f9793,yaw)
     }
    }else if(kind<.74){
     p.disk(x,-.028,z,.43,.43,0x657074,18)
     p.disk(x,-.027,z,.385,.385,0x919695,18)
     p.disk(x,-.026,z,.337,.337,0x727d7f,18)
     for(let i=-2;i<=2;i++){
      const [u,v]=offset(x,z,i*.108,0,yaw)
      p.floor(u,-.025,v,.031,i?.36:.49,0x909696,yaw)
     }
    }else{
     p.floor(x,-.029,z,1.88,1.04,0x78878b,yaw)
     for(const s of [-1,1]){
      const [u,v]=offset(x,z,0,s*.52,yaw)
      p.floor(u,-.028,v,1.87,.024,0x687679,yaw)
     }
    }
   }
  })
 }
}
