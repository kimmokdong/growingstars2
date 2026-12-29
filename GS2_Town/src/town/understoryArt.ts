import * as THREE from 'three'
import type {TownArt} from './art'
import {random,starsRoom,TAU,type Feature} from './map.ts'
import {mix,shade,sun,type V} from './paint.ts'
import {PlantPaint,plantMaterial} from './plantCards.ts'
import {breeze} from './pilotWind.ts'
import {gradeX,gradeZ,riseAt} from './terrain.ts'
import {drifts,understory,type Drift} from './understory.ts'

// 지름 약 1.6m의 작은 군락. 한 포기씩 따로 그리지 않고 겹잎·꽃대·외곽의
// 어린풀을 한 모델로 묶는다. 광각에서는 같은 꽃의 중심과 수형만 남긴다.
export function groundcover(kind:Drift,far:boolean){
  const p=new PlantPaint(),rng=random(94237+drifts.indexOf(kind)*572)
  const shrub=kind==='azalea',rush=kind==='sedge',low=kind==='woodruff'
  const leaf=shrub?0x58954a:rush?0x91ac49:low?0x599957:0x79aa43
  const flower=shrub?0xff789b:kind==='aster'?0xb39aff:low?0xfff8dd:0xffd335
  const depth=shrub?.39:rush?.27:low?.16:.22
  // 밑잎의 짙은 톤이 지면과 줄기의 접점을 잡아 준다.
  p.card('crown',0,.073,0,1.28,.92,.36,.055,shade(leaf,.35))
  for(let i=0;i<5;i++){
    const a=2.4*i,r=i===0?0:.27+.12*rng()
    const x=r*Math.cos(a),z=r*Math.sin(a)
    const k=i?1-r*.64:1,h=depth*k,c=mix(leaf,0xc3dc66,rng()*.33)
    if(far){
      p.card(rush?'reed':'crown',x,h*.8,z,.88*k,(rush?1.21:.85)*k,a,rush?1.17:i%2?1.02:.32,c)
    }else if(rush)p.blades(x,-.017,z,.64*k,.87*k,c,a,true)
    else if(shrub||low)p.leaves(x,h*.62,z,.32*k,h*.69,.31*k,c,a)
    else p.blades(x,-.02,z,.68*k,h*1.45,c,a)
  }
  for(let i=0;i<(rush?8:low?6:shrub?14:11);i++){
    const a=i*2.4,r=.12+Math.sqrt(rng())*.48
    const x=Math.cos(a)*r,z=Math.sin(a)*r
    const h=rush?.58+rng()*.37:shrub?.56-r*.37+.09*rng():low?.18+.058*rng():.25+.26*rng()
    const tint=mix(flower,0xfffae6,rng()*.31)
    const w=(shrub?.099:low?.046:.071)*(.76+.39*rng())
    if(far){
      if(i<5&&!rush)p.card('bloom',x,h,z,w*3.36,w*3.2,a,.39,tint)
      continue
    }
    if(!shrub)p.rod([x*.68,.015,z*.68],[x,h,z],rush?.012:.009,shade(leaf,.16),3,.007,false)
    if(rush){
      // 물가의 갈색 이삭과 긴 잎. 끝으로 갈수록 가늘고 밝아진다.
      p.rod([x,h,z],[x*1.09,h+.142,z*1.09],.024,i%3?0xc48d49:0xffda83,4,.013)
      continue
    }
    const petals=kind==='aster'?7:5
    const center:V=[x,h,z]
    for(let j=0;j<petals;j++){
      const t=a+j*TAU/petals
      const at=(d:number,b:number):V=>[x+w*b*Math.cos(t+d),h+w*b*(.24+.33*Math.sin(t-a)),z+w*b*Math.sin(t+d)]
      p.quad(center,at(.55,.66),at(0,1.15),at(-.55,.71),tint,undefined,
        [shade(tint,.2),tint,sun(tint,.36),tint])
    }
    p.disk(x,h+w*.1,z,w*.33,w*.33,shrub?0xffe795:0xffac28,5,a)
  }
  if(!far)for(let i=0;i<11;i++){
    const a=i*2.4,r=.57+rng()*.14,x=r*Math.cos(a),z=r*Math.sin(a)
    p.card(i%3?'twig':'grass',x,.057,z,.27,.23,a,.68, mix(leaf,0xcecf67,rng()*.56),i)
    if(i%3===0)p.card('twig',x,.032,z,.23,.17,a+.87,.16,shade(leaf,.28),i+1)
  }
  return p.build()
}

type Plant={kind:Drift;x:number;y:number;z:number;c:number;s:number;h:number;tint:number}
const cell=(n:number)=>Math.floor(n/32)

export function* plantGroundcover(art:TownArt,outer:Feature[]){
  const cells=new Map<number,Plant[]>()
  const totals=Object.fromEntries(drifts.map(k=>[k,0]))
  yield* understory(art.data,outer,art.walk,art.shopPaving,(kind,x,z,size,angle,height,tint)=>{
    const key=cell(x)+256*cell(z)
    let group=cells.get(key)
    if(!group)cells.set(key,group=[])
    group.push({kind,x,y:riseAt(x,z)-.045,z,c:size*Math.cos(angle),s:size*Math.sin(angle),h:size*height,tint})
    totals[kind]++
  },art)
  art.root.userData.groundcover=totals
  const mat=plantMaterial(art),still=plantMaterial(art)
  breeze(art,[{mat,motion:'herb'}])
  art.sun?.surfaces.foliage(still)
  const color=new THREE.Color(),m=new THREE.Matrix4(),bounds=new THREE.Sphere(undefined,1.8)
  const kinds={azalea:'pink',aster:'lilac',woodruff:'white',buttercup:'lemon',sedge:'grass'}
  const layer=(far:boolean)=>Object.fromEntries(drifts.map(kind=>{
    // 자유 카메라가 있는 시범판만 화면 안의 정밀 군락을 모두 받을 공간을 둔다.
    const capacity=far?3072:starsRoom?360:Math.max(1,totals[kind])
    const mesh=new THREE.InstancedMesh(groundcover(kind,far),far?still:mat,capacity)
    mesh.name='운정 지피식물 · '+kind
    mesh.userData.flora=kinds[kind]
    mesh.userData.far=far
    mesh.frustumCulled=false
    mesh.visible=false
    mesh.receiveShadow=!far
    mesh.setColorAt(0,color)
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    mesh.instanceColor!.setUsage(THREE.DynamicDrawUsage)
    art.root.add(mesh)
    return [kind,mesh]
  }))
  const close=layer(false),wide=layer(true)
  // 지도 전체의 행렬을 GPU에 올리지 않는다. 걷는 동안은 32m 격자를,
  // 자유 시점에서는 실제 카메라 절두체를 통과한 포기만 한 번씩 그린다.
  let previous:THREE.Frustum|undefined,range=0,x=Infinity,z=Infinity
  art.animators.push((_,p)=>{
    const frame=art.inspection
    if(frame===previous&&range===art.range&&Math.hypot(p.x-x,p.z-z)<.54)return
    previous=frame;range=art.range;x=p.x;z=p.z
    const meshes=!frame&&range>3.34?wide:close
    for(const kind of drifts){
      wide[kind].visible=close[kind].visible=false
      meshes[kind].count=0
    }
    const r=range===1?13.5:20*range+(frame?46:2)
    for(let i=cell(x-r);i<=cell(x+r);i++)for(let j=cell(z-r);j<=cell(z+r);j++){
      const group=cells.get(i+256*j)
      if(!group)continue
      for(const q of group){
        const mesh=meshes[q.kind]
        if(mesh.count>=mesh.instanceMatrix.count)continue
        bounds.center.set(q.x,q.y,q.z)
        if(frame?!frame.intersectsSphere(bounds):(x-q.x)**2+(z-q.z)**2>r*r)continue
        const {c,s}=q,gx=gradeX(q.x,q.z),gz=gradeZ(q.x,q.z)
        m.set(c,0,s,q.x,c*gx-s*gz,q.h,s*gx+c*gz,q.y,-s,0,c,q.z,0,0,0,1)
        mesh.setMatrixAt(mesh.count,m)
        mesh.setColorAt(mesh.count++,color.setHex(q.tint))
      }
    }
    for(const kind of drifts){
      const mesh=meshes[kind]
      if(!mesh.count)continue
      mesh.visible=true
      for(const a of [mesh.instanceMatrix,mesh.instanceColor!]){
        a.clearUpdateRanges()
        a.addUpdateRange(0,mesh.count*a.itemSize)
        a.needsUpdate=true
      }
    }
  })
}
