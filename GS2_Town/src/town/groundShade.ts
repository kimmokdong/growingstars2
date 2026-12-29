import type {BufferGeometry,Matrix4} from 'three'
import type {TownArt} from './art'
import type {UV} from './paint'
import {rockGroup} from './rockGarden.ts'
import {random,TAU} from './map'

const dx=4.75/14,dz=-6.9/14,angle=Math.atan2(-dz,dx)
const cells=Array.from({length:16},(_,i)=>{
  const u=(i%4)/4,v=Math.floor(i/4)/4
  return [[u,v],[u+.25,v],[u+.25,v+.25],[u,v+.25]] as UV[]
})

// 한 장에 접지부, 줄기, 수관과 풀 포기의 반그늘을 그린다. 잎 틈은 빛이 통하게 비운다.
export function shadeAtlas(c:CanvasRenderingContext2D){
  const rng=random(74152)
  for(let i=0;i<16;i++){
    c.save()
    c.translate(128+256*(i%4),128+256*Math.floor(i/4))
    const oval=(x:number,y:number,w:number,h:number,a:number,opacity:number,core=.4)=>{
      c.save()
      c.translate(x,y);c.rotate(a);c.scale(w,h)
      const gr=c.createRadialGradient(0,0,0,0,0,1)
      gr.addColorStop(0,'#fff');gr.addColorStop(core,'#ffffffcc');gr.addColorStop(1,'#ffffff00')
      c.globalAlpha=opacity;c.fillStyle=gr;c.fillRect(-1,-1,2,2)
      c.restore()
    }
    if(i<4)oval(0,0,123,123,0,[.92,.56,.64,.48][i],[.24,.78,.58,.3][i])
    else{
      const grass=i>=12
      oval(0,0,97,93,0,grass?.43:.39,.47)
      for(let j=0;j<(grass?24:17);j++){
        const a=j*2.4+i,r=grass?24+30*rng():47+26*rng()
        oval(Math.cos(a)*r,Math.sin(a)*r,grass?44+20*rng():34+rng()*16,grass?6+9*rng():26+16*rng(),a,grass?.24:.32,.53)
      }
      if(!grass){
        for(let j=0;j<540;j++){
          const a=rng()*TAU,r=53+53*rng()
          oval(Math.cos(a)*r,Math.sin(a)*r,4+8*rng(),3+5*rng(),a+rng(),.25)
        }
        c.globalCompositeOperation='destination-out'
        for(let j=0;j<220;j++){
          const a=rng()*TAU,r=Math.sqrt(rng())*107
          oval(Math.cos(a)*r,Math.sin(a)*r,3+9*rng(),3+5*rng(),a+rng(),.38+rng()*.5)
        }
      }
    }
    c.restore()
  }
}

export function imprint(art:TownArt,x:number,z:number,rx:number,rz:number,yaw=0,cell=0){
  art.brush(x,z,'plantShade',48).floor(x,.005,z,rx*2,rz*2,0x1f303a,yaw,cells[cell])
}

export function canopyShade(art:TownArt,x:number,z:number,h:number,r:number,yaw:number){
  const y=h*.68,t=Math.hypot(dx,dz)*y
  const variant=Math.abs(Math.floor(x*11+z*17))%8
  imprint(art,x,z,.225*h,.19*h,yaw,3)
  imprint(art,x,z,.089*h,.081*h,yaw)
  imprint(art,x+dx*y*.49,z+dz*y*.49,t*.69,.054*h,angle,1)
  imprint(art,x+dx*y,z+dz*y,r*1.26,r*1.19,yaw,4+variant)
}

const tall=['oak','apple','cherry','birch','sapling','pine']
const stone=['granite','slate','split','river']
const flower=['low','bush','white','lemon','lilac','pink','ferns','grass','reed','hydrangea','border','rose']
// 1차 배치 뒤 도로와 건물 때문에 제거된 식물은 그늘도 남기지 않는다.
export function plantedShade(art:TownArt,name:string,geo:BufferGeometry,m:Matrix4){
  const e=m.elements,x=e[12],z=e[14],k=Math.hypot(e[0],e[2]),yaw=Math.atan2(-e[2],e[0])
  if(!geo.boundingBox)geo.computeBoundingBox()
  const {min,max}=geo.boundingBox!,w=(max.x-min.x)*k*.5,d=(max.z-min.z)*k*.5,h=max.y*e[5]
  if(tall.includes(name)){
    canopyShade(art,x,z,h,Math.max(h*.27,(w+d)*.49),yaw)
  }else if(name==='stone'){
    for(const [u,y,v,rx,ry,rz] of rockGroup){
      const lift=k*(y+ry)*.4
      imprint(art,x+e[0]*u+e[8]*v+dx*lift,z+e[2]*u+e[10]*v+dz*lift,k*rx*1.46,k*rz*1.46,yaw,2)
    }
    imprint(art,x-.11*e[0]-.2*e[8],z-.11*e[2]-.2*e[10],.42*k,.39*k,yaw,13)
  }else if(stone.includes(name)){
    imprint(art,x+dx*h*.32,z+dz*h*.32,w*1.39,d*1.39,yaw,2)
  }else if(flower.includes(name)){
    const variant=Math.abs(Math.floor(x*31+z*29))%4
    imprint(art,x,z,w*.89,d*.89,yaw)
    imprint(art,x+dx*h*.49,z+dz*h*.49,w*1.45,d*1.45,yaw,12+variant)
  }
}
