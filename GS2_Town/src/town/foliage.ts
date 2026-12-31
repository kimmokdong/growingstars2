import {inPlaySite} from './playSites.ts'
import {plantedShade} from './groundShade'
import {riseAt} from './terrain.ts'
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {roundBoulder} from './rockGarden.ts'
import { roundTrees } from './roundTrees'
import { shrub } from './groveLeaves'
import { surfaceDetail } from './grove'
import type { TownArt } from './art'
import type { Preparation } from './preparation'
import { TAU,hypot,inside,random,segments,discoveryPaths,detailPilot,environmentPilot,starsRoom,lakeStops,type Pair,type MapData } from './map'
import { growOuter } from './avenues'
import { Space,type Walking } from './walk'
import { Paint, mix, shade, sun, type V } from './paint'
import { PlantPaint,plantMaterial } from './plantCards.ts'
import { breeze } from './pilotWind.ts'
import {recolorTree} from './seasons'
import { canopyCover, canopyTint, openGarden, patch } from './planting'
import { PlantCells,PlantWindow,plantSeed,plotIndex,step,touchesView,type PlantSeed } from './foliageCells.ts'

const trees=['oak','birch','sapling','apple','cherry'] as const
const stone=['slate','granite','river','split'] as const
type Tree=typeof trees[number]
type Rock=typeof stone[number]
export type Flora=Tree|Rock|'bush'|'low'|'lemon'|'pink'|'white'|'lilac'|'grass'|'ferns'
type Model={geometry:THREE.BufferGeometry;mat:THREE.Material;far?:THREE.BufferGeometry}
const green=[0x4e944a,0x568741,0x357d51,0x699843,0x85ad43]
const leaves=[0xa2c75a,0x8fbd57,0x69b262,0xa8c95d]
const petal=[0xffe47b,0xf49998,0xfffbe8,0xc1aff2]
const blooms=['lemon','pink','white','lilac'] as const
const turn=Math.PI/4

/** 넓고 둥근 잎. 끝부분을 면으로 마무리해 멀리서도 가시처럼 보이지 않게 한다. */
function leaf(p:Paint,x:number,y:number,z:number,r:number,w:number,h:number,a:number,c:number) {
  const u=Math.cos(a),v=Math.sin(a)
  const q=(length:number,width:number,height:number):V=>[x+u*length*r-v*width*w,y+h*height,z+v*length*r+u*width*w]
  const c1=q(.58,0,.78),base=q(0,0,0),s1=q(1,.19,.97),s2=q(1,-.19,.97)
  for(const side of [-1,1]){
    const tip=side===1?s1:s2
    const border=q(.53,side,.69)
    const edge=q(.88,side*.77,.918)
    const tone=side===1?c:sun(c,.1)
    p.tri(base,border,c1,tone,[shade(tone,.26),tone,tone])
    p.quad(c1,border,edge,tip,tone)
  }
  p.tri(c1,s1,s2,sun(c,.13))
}
function tuft(full:boolean){
  const p=detailPilot?new PlantPaint():new Paint(),rng=random(full?5751:864)
  const count=full?18:6
  for(let i=0;i<count;i++){
    const a=i*2.399,x=Math.cos(a)*.051,z=Math.sin(a)*.051
    const h=rng()*.16+.11
    leaf(p,x,-.015,z,(.1+rng()*.127)*(full?1.28:.73),full?.043:.024,h*(full?1.43:.83),a,
      full?mix(green[i%5],leaves[i%4],rng()):mix(0x669942,0xdddf71,rng()))
  }
  // 넓은 잎 사이로 끝이 살짝 휜 가는 새잎을 뻗는다. 잎맥을 경계로 빛을 나눈다.
  if(detailPilot)for(let i=0;i<(full?6:5);i++){
    const a=i*2.399+.85,dx=Math.cos(a),dz=Math.sin(a)
    const h=(.136+rng()*.114)*(full?1.55:1),r=.088+rng()*.079
    const q=(t:number,b:number,w:number):V=>[dx*(.043+r*t)-dz*w,h*b,dz*(.043+r*t)+dx*w]
    const root=q(0,-.08,0),rib=q(.41,.82,0),tip=q(1,1,0)
    const tint=mix(0x7fa640,0xdae77b,rng())
    for(const side of [-1,1]){
      const edge=q(.43,.72,.017*side),col=side<0?shade(tint,.2):tint
      p.tri(root,rib,edge,col,[0x447438,tint,col])
      p.tri(rib,tip,edge,col,[tint,sun(tint),col])
    }
  }
  if(p instanceof PlantPaint){
    if(full)p.leaves(0,.145,0,.34,.148,.336,0x74a846,.6)
    else p.blades(0,-.023,0,.45,.285,0x95bc51,.31)
  }
  return p.build()
}
function flowers(tint:number) {
  const p=detailPilot?new PlantPaint():new Paint()
  if(p instanceof PlantPaint)p.leaves(0,.087,0,.258,.116,.253,0x66983f,1.2)
  const rng=random(tint)
  for(let j=0;j<6;j++){
    const a=j*2.399,x=.195*Math.sin(a),z=.172*Math.cos(a)
    const h=.216+.221*rng()
    const c=mix(tint,0xfff4d5,rng()*.2)
    const rad=.043+.023*rng(),m=5+j%2
    const u=x*.72,v=z*.72
    // 지름 2cm 이하인 줄기와 꽃술은 접합부 안쪽을 생략한다.
    if(detailPilot)p.rod([u,0,v],[x,h,z],.01,0x5d8f3e,3,.01,false)
    else p.beam([u,0,v],[x,h,z],.016,.016,0x5d8f3e)
    for(let i=0;i<3;i++)leaf(p,u,i*.037,v,.119+.073*rng(),.028+.019*rng(),.09+.07*rng(),a+i*2.1,leaves[(i+j)%4])
    for(let i=0;i<m;i++) {
      const ang=i*TAU/m+a
      const tilt=detailPilot?Math.sin(ang-a*.64)*rad*.36:0
      const pt=(turn:number,k:number,height:number):V=>[x+Math.cos(ang+turn)*rad*k,h+height+tilt*k,z+Math.sin(ang+turn)*rad*k]
      if(detailPilot){
        // 꽃잎 중앙은 살짝 오목하고 끝이 햇빛을 받는다.
        const base=pt(0,.1,.011),tip=pt(0,1.19,.023),throat=mix(c,0xe78b40,.43)
        p.tri(base,pt(-.54,.78,.031),tip,c,[throat,c,sun(c,.35)])
        p.tri(base,tip,pt(.54,.78,.028),c,[throat,sun(c,.35),shade(c,.09)])
        continue
      }
      p.quad(pt(0,.12,0),pt(-.46,.75,.019),pt(-.22,1.1,.022),pt(.22,1.1,.022),c)
      p.tri(pt(0,.12,0),pt(.22,1.1,.022),pt(.46,.75,.019),c)
    }
    if(detailPilot){
      const side=(i:number):V=>[x+Math.cos(i*TAU/6)*rad*.4,h+.015,z+Math.sin(i*TAU/6)*rad*.4]
      for(let k=0;k<6;k++)p.tri(side(k),[x,h+.038,z],side(k+1),0xffbe35,[0xee8c2c,0xffef74,0xffb32f])
    }else p.ellipsoid(x,h+.02,z,rad*.37,.021,rad*.37,0xffbd39,6,3)
  }
  return p.build()
}

// 넓은 시야에서도 초화의 꽃색과 풀잎 방향을 남긴다. 먼 곳에서는 꽃술과 줄기를 생략한다.
function groundCards(key:Flora) {
  const p=new PlantPaint(),i=blooms.indexOf(key as typeof blooms[number])
  if(key==='grass')p.blades(0,-.019,0,.45,.28,0x90ad53,.31)
  else{
    const r=key==='ferns'?.43:.31
    p.leaves(0,r*.39,0,r,r*.44,r,0x73a34d,1.15,true)
    if(i>=0)for(let j=0;j<4;j++){
      const a=j*2.4
      p.card('bloom',.16*Math.cos(a),.29+.048*Math.cos(j),.16*Math.sin(a),.204,.199,a,.5,petal[i])
    }
  }
  return p.build()
}

/** dogfooter의 경량 GLB를 한 번씩 읽는다. 벚나무만 같은 수형에 꽃빛을 입힌다. */
async function models(art:TownArt,only?:Flora) {
  const loader=new GLTFLoader()
  const out=new Map<Flora,Model>()
  const load=async(key:Tree|Rock)=>{
    const glb=await loader.loadAsync(import.meta.env.BASE_URL+'nature/gs2-'+key+'.glb')
    glb.scene.updateMatrixWorld(true)
    const obj=glb.scene.getObjectByProperty('isMesh',true) as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>
    if(!obj)throw Error('수목·암석 파일의 형상을 찾을 수 없습니다. '+key)
    const geometry=obj.geometry.applyMatrix4(obj.matrixWorld)
    if(trees.includes(key as Tree))roundTrees(geometry,key==='birch'||key==='sapling',key==='apple')
    else roundBoulder(geometry)
    const mat=art.occluder(new THREE.MeshLambertMaterial({
      map:obj.material.map,vertexColors:true,side:THREE.DoubleSide
    }))
    obj.material.dispose()
    surfaceDetail(mat,geometry,stone.includes(key as Rock))
    if(key==='apple')recolorTree(geometry,key,'spring')
    if(only!=='cherry')out.set(key,{geometry,mat})
    if(key==='oak'&&(!only||only==='cherry')) {
      const cherry=only==='cherry'?geometry:geometry.clone(),col=cherry.getAttribute('color')
      for(let i=0;i<col.count;i++){
        const r=col.getX(i),g=col.getY(i),b=col.getZ(i)
        if(g<r*1.08||g<b*1.18)continue
        const c=new THREE.Color(mix(0xc64d6d,0xffc5dc,Math.min(1,g*1.68)))
        col.setXYZ(i,c.r,c.g,c.b)
      }
      out.set('cherry',{geometry:cherry,mat})
    }
  }
  let ground:THREE.Material|undefined
  const done=Promise.all((['oak','birch','sapling','apple',...stone] as const).filter(k=>!only||k===only||k==='oak'&&only==='cherry').map(load))
  for(const key of ['bush','low','grass','ferns',...blooms] as const){
    if(only&&key!==only)continue
    if(key==='bush'||key==='low'){
      const geometry=shrub(key==='bush')
      const mat=art.occluder(new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}))
      surfaceDetail(mat,geometry)
      out.set(key,{geometry,mat})
      continue
    }
    const geometry=key==='grass'||key==='ferns'?tuft(key==='ferns'):flowers(petal[blooms.indexOf(key)])
    out.set(key,{geometry,mat:detailPilot?(ground??=plantMaterial(art)):art.material('solid')})
  }
  await done
  if(detailPilot){
    const {shapeCanopy}=await import('./pilotCanopy')
    for(const [key,asset] of out){
      const tree=trees.includes(key as Tree)
      if(tree||key==='bush'||key==='low')asset.far=shapeCanopy(asset.geometry,tree,key==='birch')
      else if(!stone.includes(key as Rock))asset.far=groundCards(key)
    }
  }
  return out
}

export async function natureSample(art:TownArt,key:Flora){
  const asset=(await models(art,key)).get(key)!
  const mesh=new THREE.Mesh(asset.geometry,asset.mat)
  if(trees.includes(key as Tree))mesh.scale.setScalar(key==='sapling'?1.29:2.18)
  mesh.name=key
  art.add(mesh)
}

export class Garden {
  readonly rng=random(2756219)
  readonly plants=new Map<Flora,PlantSeed[]>()
  // 화단에 붙은 작물과 갈대는 시설의 일부다. 길 위 식재를 솎을 때 이동시키지 않는다.
  private readonly beds=new Map<number,PlantPaint>()
  bed(x:number,z:number){
    const key=Math.floor(x/32)+256*Math.floor(z/32)
    let p=this.beds.get(key)
    if(!p){p=new PlantPaint();this.beds.set(key,p)}
    return p
  }
  // 같은 난수로 만든 다른 구역의 숲이 달라지지 않게 조경 간격만 따로 기억한다.
  readonly skipped=new Space()
  // 편집 가능한 항목을 얹기 전까지, 기존 절차식 숲이 정원이나 현관을 덮지 않게 한다.
  automatic=detailPilot
  // 시범판에서 관찰 지점을 옮긴 뒤 접근로를 계산한다. 통로 양옆 56cm에는 줄기 대신 낮은 풀을 심는다.
  private approaches=new Space()
  constructor(readonly art:TownArt,public planting?:Walking){
    for(const {mark,start} of discoveryPaths())this.approaches.segment([start.x,start.z],[mark.x,mark.z],.56)
  }
  place(name:Flora,x:number,z:number,k:number,y=-.031,yaw=this.rng()*TAU,scaleY=1,col=0xffffff) {
    if(starsRoom&&z< -1100&&lakeStops.some(stop=>hypot(x-stop.x,z-stop.z)<1.58+.48*k))return false
    if(this.art.shopPaving.contains(x,z,.13))return false
    if(environmentPilot&&inPlaySite(x,z,trees.includes(name as Tree)?1.03:.4))return false
    if(this.automatic&&openGarden(x,z,trees.includes(name as Tree)?1.84:.37))return false
    if(this.planting&&x>=70&&x<=195&&z>=-150&&z<=-44){
      if((x>=95&&x<=136&&z>=-93&&z<=-54)||this.art.walk.solid.contains(x,z,.36))return false
    }
    let list=this.plants.get(name)
    if(!list){list=[];this.plants.set(name,list)}
    const tone=detailPilot&&(name==='oak'||name==='birch'||name==='sapling')?canopyTint(x,z,col):col
    const shade=({0x965d42:0xa1dba9,0xa6774c:0xb7edb2,0xb59158:0xd7f5ae,0xdad48d:0xe7f5ab} as Record<number,number>)[tone]??tone
    list.push(plantSeed(x,y+riseAt(x,z),z,k,scaleY,yaw,shade))
    return true
  }
  activity(x:number,z:number,r:number) {
    const hp=hypot
    if(hp(x-137,z-69.5)<8.25+r||hp(x-62.8,z-39)<2.14+r)return true
    return (Math.abs(x-33)<6.9+r&&Math.abs(z-69.5)<6.75+r)||hp(x+8,z-69.5)<6.92+r
      ||hp(x-60.7,z-27)<4.34+r||hp(x-49.6,z-4)<3.99+r
  }
  allowed(x:number,z:number,r:number,w=.13) {
    const {data}=this.art,walk=this.planting??this.art.walk
    if(hypot(x,z)>329||this.activity(x,z,r))return false
    if(this.skipped.contains(x,z,r)||walk.solid.contains(x,z,r)||walk.preferred.contains(x,z,w))return false
    if(data.pads.some(q=>x>q.bounds[0]-r&&z>q.bounds[1]-r&&x<q.bounds[2]+r&&z<q.bounds[3]+r))return false
    if(data.features.some(f=>(f.layer==='pitch'||f.layer==='playground')&&
      x>f.bounds[0]&&x<f.bounds[2]&&z>f.bounds[1]&&z<f.bounds[3]&&inside(f.xy,x,z)))return false
    return true
  }
  tree(x:number,z:number,key:Tree='oak',h=4.2,bed=true,flowers=false) {
    const {art,rng}=this
    if(z>61&&z<66&&Math.abs(x-64.4)<2.5)x-=3.4
    const walk=this.planting??art.walk
    if(this.activity(x,z,.48)||this.skipped.contains(x,z,.32)||walk.solid.contains(x,z,.32)||walk.preferred.contains(x,z,.19))return
    const height={oak:1.88,apple:1.81,birch:1.95,sapling:2.66,cherry:1.88}[key]
    const yaw=(rng()-.5)*1.59+turn+Math.round(rng())*Math.PI
    const tone=[0xfffcdb,0xf3fcff,0xfffdea,0xf4fff9][Math.floor(rng()*4)]
    let tint=key==='cherry'?0xfff8ff:tone
    const radius=Math.min(.41,h*.064)
    const open=this.approaches.contains(x,z,radius)
    let shape:Flora=key,k=h/height,vertical=1
    if(this.automatic){
      // 기존 보행 반경·난수 순서는 지키면서 작은 관목, 중층목, 교목이 이어지게 한다.
      // 교문과 차도 가까이에서는 기존 높이를 유지하고 잎 색만 구간마다 바꾼다.
      const cover=canopyCover(x,z),sunny=patch(x,z,21,9642)
      const tall=hypot(x,z)>315&&!walk.solid.road.contains(x,z,2.55)&&!walk.preferred.contains(x,z,1.93)
      if(tall&&cover<.39){
        shape='bush';k=.95+cover*1.35;vertical=.8+sunny*.47
        h=k*1.35
      }else if(tall){
        k*=.78+.79*cover
        vertical=.83+sunny*.39
        h=k*height
      }
      if(key!=='cherry'||shape==='bush')tint=mix(0xb5d5df,0xfff8c7,sunny)
    }
    if(open||!this.place(shape,x,z,k,-.048,yaw,vertical,tint)){
      if(open)this.place('ferns',x,z,.72,-.035,yaw,.74)
      this.skipped.dot(x,z,radius)
      if(bed)this.clump(x,z,flowers)
      return
    }
    const crown=h*(key==='sapling'?.31:key==='birch'?.42:.537)
    art.walk.solid.dot(x,z,radius)
    if(!detailPilot){
      art.shadow(x,z,h*.25,h*.186,yaw)
      art.shadow(x,z,h*.12,h*.11,yaw)
      art.shadow(x+h*.214,z-h*.321,crown*1.29,crown*1.08,yaw,true)
      art.shadow(x+h*.141,z-h*.254,crown*1.06,crown*.83,yaw+.27,true)
    }
    if(!bed)return
    this.clump(x,z,flowers)
  }
  clump(x:number,z:number,flowers=false) {
    const rng=this.rng
    const count=3+Math.floor(rng()*3)
    for(let i=0;i<count;i++){
      const a=i*2.39+rng()*.73
      const u=x+Math.cos(a)*(.38+rng()*.43)
      const v=z+Math.sin(a)*(.38+rng()*.43)
      if(this.activity(u,v,.12)||(this.planting??this.art.walk).preferred.contains(u,v,.16))continue
      if(i===2&&rng()>.45){
        this.rock(u,v,.32+rng()*.31)
      }else if(i<2) {
        this.bush(u,v,.51+.48*rng(),i%2===0)
      }else if(flowers||rng()>.6) {
        this.bloom(u,v,.78+rng()*.62,Math.floor(rng()*4))
      } else this.place('ferns',u,v,.78+rng()*.68)
    }
  }
  rock(x:number,z:number,k:number,key:Rock=stone[Math.floor(this.rng()*4)]) {
    if(!this.place(key,x,z,k,-.058)){
      if(k>.82)this.skipped.dot(x,z,k*.417)
      return
    }
    if(!detailPilot)this.art.shadow(x,z,k*.83,k*.74)
    if(k>.82)this.art.walk.solid.dot(x,z,k*.417)
  }
  bush(x:number,z:number,k:number,low=false) {
    if(!this.place(low?'low':'bush',x,z,k,-.055,this.rng()*TAU,.85+.28*this.rng(),
      [0xfaffef,0xe8fafa,0xffefd4,0xecffdc][Math.floor(this.rng()*4)])){
      if(k>1.14&&!low)this.skipped.dot(x,z,k*.38)
      return
    }
    if(!detailPilot)this.art.shadow(x,z,k*.83,k*.664)
    if(k>1.14&&!low)this.art.walk.solid.dot(x,z,k*.38)
  }
  bloom(x:number,z:number,k:number,index=2,y=-.026) {
    if(this.place(blooms[index],x,z,k,y)&&y<.1&&!detailPilot)this.art.shadow(x,z,k*.396,k*.35)
  }
  *finish(assets:Map<Flora,Model>) {
    const art=this.art
    // 교외 식물 수와 무관하게, 카메라가 닿는 32m 구획만 훑어 행렬을 올린다.
    const batches:{near:PlantWindow;far?:PlantWindow;cells:PlantCells;radius:number}[]=[]
    let distant:THREE.Material|undefined,bedMaterial:THREE.Material|undefined
    for(const bed of this.beds.values()){
      yield
      const geometry=bed.build(),v=geometry.getAttribute('position')
      for(let i=0;i<v.count;i++){
        if(i&&(i&4095)===0)yield
        v.setY(i,v.getY(i)+riseAt(v.getX(i),v.getZ(i)))
      }
      geometry.computeBoundingBox()
      geometry.computeBoundingSphere()
      const mesh=new THREE.Mesh(geometry,bedMaterial??=plantMaterial(art))
      mesh.name='화단 · 잎과 꽃'
      art.add(mesh,22)
    }
    if(bedMaterial&&detailPilot)breeze(art,[{mat:bedMaterial,motion:'bed'}])
    this.beds.clear()
    if(import.meta.env.DEV)art.root.userData.plants=Object.fromEntries([...this.plants].map(([k,v])=>[k,v.length]))
    for(const [name,asset] of assets) {
      yield
      const seeds=this.plants.get(name)
      if(!seeds?.length){
        asset.geometry.dispose()
        asset.far?.dispose()
        continue
      }
      const count=seeds.length,cells=new PlantCells(count)
      yield* cells.pack(seeds,asset.geometry,detailPilot?m=>plantedShade(art,name,asset.geometry,m):undefined)
      this.plants.delete(name)
      const instances=(geo:THREE.BufferGeometry,mat:THREE.Material,far=false)=>{
        const window=new PlantWindow(geo,mat,cells,far?Math.min(count,4096):count)
        const mesh=window.mesh
        mesh.name=(far?'가로수 원경 · ':'한빛마을 · ')+name
        if(!stone.includes(name as Rock))mesh.userData.flora=name
        mesh.userData.far=far
        mesh.receiveShadow=!far
        art.root.add(mesh)
        return window
      }
      const near=instances(asset.geometry,asset.mat)
      if(asset.far&&!distant){
        distant=plantMaterial(art)
        art.sun?.surfaces.foliage(distant)
      }
      const far=asset.far&&distant&&instances(asset.far,distant,true)
      const radius=trees.includes(name as Tree)?14.5:12.1
      batches.push({near,far,cells,radius})
    }
    const box=new THREE.Box3(),matrix=new THREE.Matrix4()
    let frame:THREE.Frustum|undefined
    let x=Infinity,z=Infinity,range=0,vx=0,vz=0,slope=0,aspect=0
    art.animators.push((_,p,view)=>{
      if(art.inspection){
        if(frame===art.inspection)return
        frame=art.inspection
        for(const {near,far,cells} of batches){
          for(const group of cells.rows.values()){
            if(!frame.intersectsBox(cells.bounds(group,box)))continue
            for(let i=group.first;i<group.end;i+=step){
              if(art.inFrame(near.mesh.geometry,cells.matrix(i,matrix)))near.add(i)
            }
          }
          near.upload()
          far?.upload()
        }
        return
      }
      if(frame){frame=undefined;range=0}
      const ratio=detailPilot?innerWidth/Math.max(1,innerHeight):1.78
      const changed=detailPilot&&(vx!==view.x||vz!==view.z||slope!==view.slope||aspect!==ratio)
      if(!changed&&Math.abs(p.x-x)+Math.abs(p.z-z)<.55&&art.range===range)return
      x=p.x;z=p.z;range=art.range
      vx=detailPilot?view.x:Math.SQRT1_2;vz=detailPilot?view.z:Math.SQRT1_2
      aspect=ratio;slope=view.slope
      const depthPad=detailPilot?Math.max(0,Math.min(13.7,14.4/aspect)-8.35)*.68:0
      const stretch=Math.hypot(1,slope),diagonal=Math.hypot(aspect,stretch)
      const span=Math.max(Math.min(94,8.5*range),(20*range-16)/diagonal)
      const floor=detailPilot&&range>1?riseAt(x,z):0
      for(const {near,far,cells,radius} of batches){
        const canopy=radius>13
        if(!far&&range>(canopy?11:3.4)){near.upload();continue}
        const widePostcard=canopy&&range===1.65&&((Math.abs(x-124)<3&&Math.abs(z-742)<2)||(Math.abs(x-597)<3&&Math.abs(z+573)<3))
        const aerial=far&&range>1&&!widePostcard
        const distance=aerial?span*diagonal+7+14*slope:widePostcard?39:radius*range,r2=distance*distance
        const half=detailPilot?Math.max(7.2,4.18*aspect)+(canopy?3.4:1.49):canopy?11.68:9.76
        const depth=(canopy?11.67:detailPilot?6.86:6.22)+depthPad
        const rear=(canopy?10.35:8.42)+depthPad
        const side=aerial?span*aspect+5:range===1?half:Infinity
        const front=aerial?span*stretch+5+5*slope:range===1?depth:Infinity
        const back=range===1?rear:front
        const rise=aerial?slope:0
        const stride=step*(far?1:range>6?4:range>3.5?2:1)
        const data=cells.data
        const a1=plotIndex(x+distance),b0=plotIndex(z-distance),b1=plotIndex(z+distance)
        plots:for(let a=plotIndex(x-distance);a<=a1;a++)for(let b=b0;b<=b1;b++){
          const group=cells.rows.get(a+128*b)
          if(!group||!touchesView(group,x,z,vx,vz,side,front,back,rise,floor,r2))continue
          for(let i=group.first;i<group.end;i+=stride){
            const dx=data[i]-x,dz=data[i+1]-z
            if(dx*dx+dz*dz>r2||Math.abs(dx*vz-dz*vx)>side)continue
            const projected=dx*vx+dz*vz-(data[i+2]-floor)*rise
            if(projected>front||projected< -back)continue
            // 근경과 원경의 전환 순서는 원본 배치의 회전값을 따른다.
            if(far&&(range>3.73||near.count>=680||
              range>2.45&&range>3.09+.64*Math.sin(data[i+3]*8))){
              far.add(i)
              if(far.count===far.limit&&(near.count>=680||range>3.73))break plots
            }else{
              near.add(i)
              if(!far&&near.count>=680)break plots
            }
          }
        }
        near.upload()
        far?.upload()
      }
    })
  }
}

function schoolGarden(g:Garden) {
  const rng=g.rng
  for(const s of [-1,1]){
    const x=28.971+3.546*s,z=-4.365+.1298*s
    g.place('low',x,z,.78,.431,turn,.65)
    for(let j=0;j<6;j++) {
      const u=x+(j%3-1)*.278,v=z+Math.floor(j/3)*.31-.14
      g.bloom(u,v,.83+rng()*.33,j%2?1:2,.472)
    }
  }
  // 1층 창가와 현관 포장 가장자리의 화단
  for(const [a,b] of [[-.4,23.69],[33.33,38.47]]) {
    const x=(a+b)/2,z=-4.458+(x-29)*.0366
    const p=g.art.brush(x,z)
    p.box(x,.142,z,b-a,.317,.871,0xba7559,-.0366,0x9d604a)
    p.box(x,.321,z,b-a+.09,.108,.97,0xf2c7a0,-.0366)
    p.box(x,.383,z,b-a-.128,.034,.774,0x7d6846,-.0366)
    g.art.walk.solid.segment([a,z+(a-x)*.0366],[b,z+(b-x)*.0366],.45)
    for(let u=a+.4;u<b-.25;u+=.53){
      const v=z+(u-x)*.0366
      g.place('low',u,v-.07,.73+rng()*.223,.355,rng()*TAU,.86)
      g.bloom(u,v+.215,.8+rng()*.43,Math.floor(rng()*3),.434)
      if(rng()>.41)g.bloom(u-.24,v-.08,1.082,2,.467)
    }
  }
  for(const [x,z] of [[24.37,-.739],[35.64,.62],[41.86,.54],[10.08,-.55]]){
    const p=g.art.brush(x,z)
    p.post(x,z,-.03,.133,.914,0xbc8a6c,14)
    p.post(x,z,.101,.073,.968,0xf5d4ab,14)
    p.post(x,z,.175,.02,.861,0x759348,14)
    g.tree(x,z,x===24.37?'cherry':x===35.64?'birch':'oak',x===24.37?3.61:3.34,false)
    g.art.walk.solid.dot(x,z,.859)
    for(let j=0;j<9;j++){
      const u=x+.567*Math.cos(j*TAU/9),v=z+.567*Math.sin(j*TAU/9)
      g.place('ferns',u,v,.991,.17)
      g.bloom(u,v,.92,j%2?0:2,.167)
    }
    g.art.shadow(x,z,1.39,1.28)
  }
  for(const [x,z,key,k] of [
    [47.76,-.76,'oak',3.66],[54.08,-3.18,'cherry',4.19],[49.84,10.78,'birch',4.86],
    [52.96,13.64,'oak',4.11],[47.58,8.55,'sapling',3.17],[43.91,8.14,'cherry',3.21],
    [8.79,1.26,'birch',3.84],[10.68,11.44,'cherry',3.48],[10.28,23.11,'birch',4.8],
    [10.18,33.93,'oak',4.2],[10.61,42.57,'apple',4.25],[51.15,23.86,'cherry',4.3],
    [50.88,31.85,'oak',4.33],[51.16,39.05,'birch',4.71],[50.04,45.94,'apple',3.89],
    [22.2,48.38,'oak',4.1],[34.31,48.36,'cherry',4.123],[45.13,48.84,'oak',4.46]
  ] as const){
    const besideSlide=environmentPilot&&z===31.85
    g.tree(besideSlide?54.34:x,besideSlide?34.65:z,key,besideSlide?2.81:k,true,true)
  }
  for(const [x,z] of [[49.51,1.28],[51.85,.353],[52.83,-1.98],[52.05,7.71],[50.55,7.16],
    [46.91,.16],[47.59,1.051],[46.27,7.07],[55.71,12.66],[56.24,9.95],[6.62,6.49]]){
    g.bush(x,z,.85+rng()*.22,true)
    for(let j=0;j<3;j++)g.bloom(x+.38*(j-1),z+.45,.78+rng()*.2,j%2?2:1)
  }
  for(let z=-43;z<49;z+=5.23) {
    const x=(environmentPilot&&z<-24?-53:2.29)+.72*Math.sin(z*.3)
    if(g.allowed(x,z,.84,.49))g.tree(x,z,z%2>1?'oak':'birch',3.51+rng()*1.37)
    const u=52.96
    if(z<-6&&g.allowed(u,z,.72,.42))g.tree(u,z,'oak',3.73+rng()*1.51)
  }
  for(let x=-48;x<53;x+=5.93) {
    const north=environmentPilot?-50+x*.021:-45
    if(g.allowed(x,north,.95))g.tree(x,north,'birch',3.81+rng())
    if(x<3&&g.allowed(x,46.2,.95))g.tree(x,46.2,'oak',3.65+rng())
  }
}

function* waysides(g:Garden) {
  const {rng,art}=g
  for(const f of [...art.data.features.filter(f=>f.layer==='path'&&f.kind==='footway'),...art.data.trails]){
    yield
    if(['G0','G1','G4','G5','G6'].includes(String(f.id)))continue
    segments(f.xy,false,(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],len=hypot(dx,dz)
      if(len<2)return
      const at=(u:number,v:number):Pair=>[a[0]+(dx*u-dz*v)/len,a[1]+(dz*u+dx*v)/len]
      for(const s of [-1,1]){
        const h=f.width*.5
        for(let i=1.4+rng()*5;i<len;i+=5.07+rng()*4.97){
          const [x,z]=at(i,(h+1.366+rng()*.862)*s)
          if(hypot(x,z)>310||!g.allowed(x,z,1.45,.75))continue
          const type:Tree=rng()<.17?'cherry':rng()<.52?'birch':rng()<.17?'apple':'oak'
          g.tree(x,z,type,3.58+rng()*1.71,true,rng()>.37)
        }
        for(let i=.389+rng();i<len;i+=.673+rng()*.871){
          const [x,z]=at(i,(h+.161+rng()*.81)*s)
          if(hypot(x,z)>307||!g.allowed(x,z,.28,.18))continue
          const t=rng()
          if(t<.27)g.bush(x,z,.502+rng()*.53,rng()<.6)
          else if(t<.41)g.bloom(x,z,.58+rng()*.633,Math.floor(rng()*4))
          else if(t<.49)g.rock(x,z,.28+rng()*.42)
          else g.place(t<.627?'ferns':'grass',x,z,.84+rng()*.54)
        }
      }
    })
  }
  for(const p of art.data.pads) {
    yield
    const [a,b,u,v]=p.bounds
    for(let j=0;j<4;j++){
      const x=j%2?a-1.281:u+1.281,z=j<2?b-1.016:v+1.016
      if(!g.allowed(x,z,.82,.61))continue
      g.tree(x,z,j===0?'cherry':j===1?'oak':'birch',3.41+rng()*.895,true,true)
    }
    segments(p.xy,true,(a,b)=>{
      const dx=b[0]-a[0],dz=b[1]-a[1],h=hypot(dx,dz)
      for(let i=.44;i<h;i+=1.013+rng()*.841){
        const d=.615+rng()*.71
        const x=a[0]+(dx*i+dz*d)/h,z=a[1]+(dz*i-dx*d)/h
        if(!g.allowed(x,z,.35,.195))continue
        if(rng()>.38)g.bush(x,z,.46+.39*rng(),true)
        else g.bloom(x,z,.85+rng()*.23,rng()>.5?2:0)
      }
    })
  }
}

function* meadows(g:Garden) {
  const {rng,art}=g
  for(const [x,z,t,h] of [
    [57.78,21.12,'cherry',4.36],[58.17,34.07,'birch',4.42],[67.51,23.83,'oak',4.11],
    [68.71,30.84,'cherry',4.32],[58.73,40.89,'apple',3.85],[69.34,45.36,'birch',4.28],
    [68.47,54.08,'apple',3.72],[60.44,52.17,'oak',4.52],[56.62,61.26,'cherry',4.62],
    [40.81,62.45,'apple',4.1],[24.62,64.44,'cherry',4.37],[25.98,77.67,'oak',4.45],
    [40.65,77.47,'birch',4.35],[33.22,77.57,'oak',4.28],[-14.38,63.68,'oak',4.56],
    [1.16,70.55,'birch',4.76],[-8.8,77.35,'oak',4.47],[-15.72,73.14,'cherry',4.76]
  ] as const)g.tree(x,z,t,h,true,true)
  for(let i=0;i<58;i++){
    const a=i*2.39996,r=.86+2.99*Math.sqrt(rng())
    const x=60.7+Math.cos(a)*r,z=27+Math.sin(a)*r
    if(art.walk.preferred.contains(x,z,.21))continue
    if(i%5===0)g.bloom(x,z,.51+rng()*.25,i%4)
    else g.place('grass',x,z,.51+rng()*.73)
  }
  for(const [x0,z0,id] of [[33,69.5,0],[-8,69.5,1]] as const){
    for(let j=0;j<142;j++) {
      const u=(rng()-.5)*15.8,v=(rng()-.5)*15.8
      const x=x0+u,z=z0+v
      if(art.walk.preferred.contains(x,z,.07))continue
      const far=id?hypot(u,v)>6.6:Math.abs(u)>6.42||Math.abs(v)>6.49
      if(far&&rng()>.45)g.bloom(x,z,.62+rng()*.385,j%3)
      else if(far&&rng()>.62)g.rock(x,z,.286+rng()*.423)
      else g.place('grass',x,z,.5+rng()*.544)
    }
  }
  // 띠녹지 수목은 GPU에서 공유한다. 등하교 지점과 활동 공간은 비워 둔다.
  for(let x=-304;x<302;x+=3.84+rng()*3.4){
    yield
    for(let z=63+rng()*3;z<81;z+=4.34+rng()*2.55){
      const u=x+rng()*3.12
      if(!g.allowed(u,z,1.76,.548))continue
      const type:Tree=rng()<.47?'oak':rng()<.55?'birch':rng()<.3?'apple':'sapling'
      g.tree(u,z,type,3.27+rng()*2.23,rng()>.33)
    }
  }
  for(let i=0;i<2520;i++){
    if(i%128===0)yield
    const x=rng()*491-287,z=rng()*26.87+54.2
    if(!g.allowed(x,z,.224,.06))continue
    const k=.78+rng()*.58
    if(rng()>.9)g.bloom(x,z,k*.894,Math.floor(rng()*4))
    else g.place(rng()>.67?'ferns':'grass',x,z,k)
  }
}

function* apartmentGreens(g:Garden){
  const {rng,art}=g
  // 반복하는 단지 녹지의 수형·밀도와 가지 방향에 작은 변화를 준다.
  for(const f of art.data.planting??art.data.features){
    yield
    if(f.layer==='road'&&(f.sidewalk||f.kind==='residential')) {
      segments(f.xy,false,(a,b)=>{
        const dx=b[0]-a[0],dz=b[1]-a[1],h=hypot(dx,dz)
        for(const s of [-1,1])for(let d=2.6;d<h;d+=8.7+rng()*2.7) {
          const side=s*(f.width/2+(f.sidewalk?2.58:1.84))
          const x=a[0]+(dx*d-dz*side)/h,z=a[1]+(dz*d+dx*side)/h
          if(!g.allowed(x,z,1.23,.57))continue
          g.tree(x,z,rng()>.55?'birch':'oak',3.28+rng()*1.26,false)
        }
      })
    }
    if(f.layer==='building'&&f.kind==='apartments') {
      let sign=0
      segments(f.xy,true,(a,b)=>sign+=a[0]*b[1]-b[0]*a[1])
      segments(f.xy,true,(a,b)=>{
        const dx=b[0]-a[0],dz=b[1]-a[1],h=hypot(dx,dz)
        for(let i=2.33;i<h;i+=4.36+rng()*3.81) {
          const v=(3.22+rng()*1.54)*(sign>0?1:-1)
          const x=a[0]+(i*dx+v*dz)/h,z=a[1]+(i*dz-v*dx)/h
          if(!g.allowed(x,z,1.52,.65))continue
          if(rng()>.57)g.tree(x,z,rng()>.36?'oak':'birch',3.62+rng()*1.63,rng()>.58)
          else g.clump(x,z,i<10)
        }
      })
    }
  }
  for(let i=0;i<2645;i++) {
    if(i%128===0)yield
    const x=rng()*375-302,z=rng()*185-135
    if(!g.allowed(x,z,.216,.125))continue
    g.place(rng()>.88?'ferns':'grass',x,z,.73+rng()*.54)
  }
}

export async function makeNature(art:TownArt,outer:MapData|undefined,prep:Preparation,planting?:Walking){
  const g=new Garden(art,planting)
  const pending=models(art)
  // 조경 배치 중 실패한 모델도 아래 await에서 동일하게 처리한다.
  void pending.catch(()=>{})
  await prep.do(.225,'학교 화단',()=>schoolGarden(g))
  await prep.run(.23,'풀밭',meadows(g))
  await prep.run(.24,'산책로 꽃밭',waysides(g))
  await prep.run(.25,'단지 수목',apartmentGreens(g))
  if(outer&&art.data.boundary){
    const {districtDetails}=await import('./districtDetails')
    districtDetails(g,outer)
  }
  if(outer)await prep.run(.34,'공원과 가로수',growOuter(g,outer))
  g.automatic=false
  if(art.data.pilotPacket){
    const {pocketGarden}=await import('./pilotGarden')
    g.planting=undefined
    pocketGarden(g)
    if(art.data.boundary&&environmentPilot){
      const {neighborhood,neighborhoodParts}=await import('./pilotObjects')
      if(detailPilot&&(starsRoom||new URLSearchParams(location.search).get('planting')!=='source')){
        const {plantTownParts}=await import('./environment')
        await prep.run(.59,'마을 정원과 단지 산책로',plantTownParts(g,neighborhoodParts,outer?.features??[]))
        const {plantGroundcover}=await import('./understoryArt')
        await prep.run(.63,'마을 화단과 물가 풀숲',plantGroundcover(art,outer?.features??[]))
      }else neighborhood(g)
    }
  }
  const assets=await pending
  if(detailPilot)for(const [key,{mat}] of assets){
    if(stone.includes(key as Rock))continue
    const motion=trees.includes(key as Tree)?'tree':key==='bush'||key==='low'?'shrub':'herb'
    breeze(art,[{mat,motion}])
  }
  await prep.ready(.635,'나무와 돌')
  await prep.run(.69,'나무와 돌',g.finish(assets))
  return assets.get('oak')!
}
