import * as THREE from 'three'
import {PlantPaint} from './plantCards.ts'

/** groveLeaves의 잎 다발은 공통 대각선을 쓰는 두 삼각형이다.
 * 가운데 잎맥은 남기고 양쪽 모서리를 뒤로 말아, 판이 옆에서도 빛을 받게 한다.
 * 원본 수형, 텍스처, 바람과 계절 재질을 그대로 사용한다. */
export function shapeCanopy(g:THREE.BufferGeometry,tree:boolean,birch=false){
  const p=g.getAttribute('position'),n=g.getAttribute('normal'),c=g.getAttribute('color'),uv=g.getAttribute('groveUv')
  if(!uv||g.index)return
  const samples:{pos:THREE.Vector3;tint:THREE.Color;radius:number}[]=[]
  const start=new THREE.Vector3(),tip=new THREE.Vector3(),axis=new THREE.Vector3()
  for(let i=0;i+5<p.count;i+=3){
    if(uv.getY(i)>=.5||uv.getY(i+5)>=.5)continue
    start.fromBufferAttribute(p,i)
    tip.fromBufferAttribute(p,i+2)
    const span=start.distanceTo(tip)
    axis.fromBufferAttribute(n,i+2).add(new THREE.Vector3().fromBufferAttribute(n,i)).normalize()
    const fold=span*(.063+.031*Math.sin(i*1.35))
    for(const j of [i+1,i+5]){
      const corner=new THREE.Vector3().fromBufferAttribute(p,j)
      const tilt=corner.clone().sub(start).add(corner).sub(tip).normalize()
      corner.addScaledVector(axis,-fold)
      p.setXYZ(j,corner.x,corner.y,corner.z)
      const normal=new THREE.Vector3().fromBufferAttribute(n,j).addScaledVector(tilt,.39).normalize()
      n.setXYZ(j,normal.x,normal.y,normal.z)
      const k=j===i+1?1.118:.823
      c.setXYZ(j,c.getX(j)*k,c.getY(j)*k,c.getZ(j)*k)
    }
    samples.push({pos:start.clone().lerp(tip,.5),radius:span*.252,
      tint:new THREE.Color(c.getX(i+2),c.getY(i+2),c.getZ(i+2))})
    i+=3
  }
  if(!samples.length)return

  // 원경용 수관은 실제 잎의 중심을 가까운 다섯 무리로 모은다.
  // 같은 자리에 다른 수종을 대체하거나 외곽 가로수 일부를 솎지 않는다.
  const clusters=[{center:samples[0].pos.clone(),members:[] as typeof samples}]
  for(let k=1;k<5;k++){
    let farthest=0,center=samples[0].pos
    for(const {pos} of samples){
      let d=Infinity
      for(const group of clusters)d=Math.min(d,pos.distanceToSquared(group.center))
      if(d>farthest){farthest=d;center=pos}
    }
    if(farthest<.001)break
    clusters.push({center:center.clone(),members:[]})
  }
  for(let pass=0;pass<4;pass++){
    for(const group of clusters)group.members.length=0
    for(const sample of samples){
      let best=clusters[0],d=Infinity
      for(const group of clusters){
        const q=group.center.distanceToSquared(sample.pos)
        if(q<d){best=group;d=q}
      }
      best.members.push(sample)
    }
    for(const {center,members} of clusters){
      if(!members.length)continue
      center.setScalar(0)
      for(const {pos} of members)center.add(pos)
      center.divideScalar(members.length)
    }
  }
  const paint=new PlantPaint(),wood=birch?0xbba98c:0x805039
  const height=Math.max(...clusters.map(q=>q.center.y))*.87
  if(tree)paint.rod([0,0,0],[0,height,0],.063,wood,5,.022,false)
  for(const [i,{center,members}] of clusters.entries()){
    if(!members.length)continue
    const bounds=new THREE.Box3(),color=new THREE.Color(0,0,0)
    let padding=0
    for(const {pos,radius,tint} of members){
      bounds.expandByPoint(pos);color.add(tint);padding+=radius
    }
    const half=bounds.getSize(new THREE.Vector3()).multiplyScalar(.505).addScalar(padding/members.length)
    const {x,y,z}=bounds.getCenter(center)
    if(tree&&x*x+z*z>.055)paint.rod([0,y*.65,0],[x,y,z],.023,wood,3,.012,false)
    const tint=color.multiplyScalar((.78+.045*i)/members.length).getHex()
    paint.leaves(x,y,z,half.x,half.y,half.z,tint,i*.49,true)
  }
  return paint.build()
}
