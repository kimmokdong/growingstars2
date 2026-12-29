import * as THREE from 'three'
import {Paint,shade,sun,type V,type UV} from './paint.ts'
import {softenStone} from './rockGarden.ts'
import {groveSurface} from './grove.ts'
import type {TownArt} from './art.ts'

const tiles={twig:0,pine:2,grass:3,reed:6,lotus:7,crown:10,bloom:11}
type Tile=keyof typeof tiles

// 나무와 풀의 잎은 불투명한 가지·화분과 한 번에 그린다. 줄기와 꽃에는 무늬를 입히지 않는다.
export class PlantPaint extends Paint {
 constructor(){super(0,true)}
 card(tile:Tile,x:number,y:number,z:number,w:number,h:number,yaw:number,tilt:number,c:number,variant=0){
  const cs=Math.cos(yaw),sn=Math.sin(yaw),half=w*.5,up=Math.sin(tilt)*h*.5,reach=Math.cos(tilt)*h*.5
  const pt=(i:number,j:number):V=>[x+cs*half*i+sn*reach*j,y+up*j,z-sn*half*i+cs*reach*j]
  const index=tile==='twig'?[0,1,4,5][variant&3]:tiles[tile]
  const uv=(i:number,j:number):UV=>[2+(index%4+.01+.98*i)*.5,(Math.floor(index/4)+.01+.98*j)*.25]
  const dark=shade(c,.18),light=sun(c,.064)
  // 윗면의 법선이 하늘을 향하고, 옆면에선 잎이 줄기에서 바깥으로 자란다.
  this.quad(pt(-1,-1),pt(-1,1),pt(1,1),pt(1,-1),c,
    [uv(0,1),uv(0,0),uv(1,0),uv(1,1)],[dark,light,light,dark])
 }
 leaves(x:number,y:number,z:number,w:number,h:number,d:number,c:number,phase:number,far=false){
  const n=far?5:9
  for(let i=0;i<n;i++){
   const a=phase+2.4*i,cap=i>=n-2,r=cap?.14:.52
   const tilt=cap?.19: i%2?.99:-.79
   this.card(far?'crown':'twig',x+w*r*Math.sin(a),y+h*(cap?.58:i%2?.09:-.16),z+d*r*Math.cos(a),
    (w+d)*(cap?.98:.86),cap?(w+d)*.91:Math.hypot(w+d,h*2)*.75,a,tilt,
    cap?sun(c,.086):i%2?c:shade(c,.14),i)
  }
 }
 blades(x:number,y:number,z:number,w:number,h:number,c:number,a:number,reed=false){
  for(let i=0;i<3;i++)this.card(reed?'reed':'grass',x,y+h*.45,z,w,h*1.09,a+i*2.094,1.08+i*.135,i===1?shade(c,.13):c)
  // 상공에서도 잎 끝이 보이도록 낮게 퍼지는 바깥 잎 한 다발을 둔다.
  this.card(reed?'reed':'grass',x,y+w*.19,z,w,w*.69,a+.52,.61,c)
 }
 override build(){
  const g=super.build(),uv=g.getAttribute('uv')
  let cards=0,stones=0
  for(let i=0;i<uv.count;i++){
   const u=uv.getX(i)
   if(u>=2){
    uv.setX(i,u-2)
    if(uv.getY(i)>=.75)stones++
    else cards++
   }
   else uv.setXY(i,1.75,.875)
  }
  if(cards||stones){
   g.setAttribute('groveUv',uv)
   g.userData.leafCards=cards/4
   if(stones)softenStone(g,true)
  }
  g.deleteAttribute('uv')
  return g
 }
}

export function plantMaterial(art:TownArt){
 const mat=art.occluder(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))
 groveSurface(mat)
 return mat
}
