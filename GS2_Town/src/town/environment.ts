import * as THREE from 'three'
import type {Garden} from './foliage'
import {inside,TAU,starsRoom,lakeStops,type Feature} from './map'
import {inPlaySite} from './playSites.ts'
import {plantedShade} from './groundShade'
import {riseAt} from './terrain'
import {plantMaterial} from './plantCards.ts'
import {breeze} from './pilotWind'
import {distantPlant,gardenModel} from './environmentArt'
import {lakeTrackParts} from './lakeTracks'
import {parkingLotParts} from './parkingLots'
import {inParking,drivewayEstates} from './parkingPlan'
import {courtyardParts} from './courtyards'
import {inLakePlot} from './lakePlan.ts'
import {parkGardenParts} from './parkGardens'
import {inDrive,reserveEstatePaving} from './estateDrive'
import {lotusFits} from './waterBridges'
import {Space} from './walk'
import {estateYardParts,type Estate} from './estateYards'
import {retainPlants,synchronous} from './plantingSteps'
import {GardenCells,gardenCell,showGarden,type GardenBatch} from './gardenCells'
import raw from './environment.json?raw'

// 수동 수정은 실측 자료와 분리한 작은 차이 파일이다. 모델·좌표·판정 값만 허용한다.
type Item=[id:string,kind:string,x:number,z:number,yaw:number,size:number,solid:boolean]
type Kit={estates:Estate[],items:Item[],types:Record<string,[string,string,number,number,number]>,zones:Record<string,[string,number,number]>}
const key='gs2.environment.v1'
let initial:Kit|undefined=JSON.parse(raw) as Kit
export const scenicStops=Object.fromEntries(Object.entries(initial.zones).map(([id,[name,x,z]])=>[id,[name,{x,z}]]))
const nearby=Array.from({length:40},(_,j)=>{
 const d=.45+j*.039
 return [Math.cos(j*2.4)*d,Math.sin(j*2.4)*d]
})
const keptKinds=new Set(['bench','light','lantern','tea','bike','van','car','truck','shade','rest','market','planter'])
const vergeKinds=new Set(['pine','oak','cherry','hydrangea','border','reed','stone','rose'])
const coveredKinds=new Set(['arch','shade','tea','market','pine','car','truck','van'])
const plainKinds=new Set(['border','stone','reed','hydrangea','rose','pine','oak','cherry','dial','deck','arch'])
export const plantTown=synchronous(plantTownParts)
export function* plantTownParts(g:Garden,neighborhood:(g:Garden,omit:Set<string>)=>void|Iterable<void>,outer:Feature[]){
 const {art}=g,walk=art.walk,ring=art.data.boundary!
 // 배치가 끝난 뒤 원본 항목 배열이 모듈에 남지 않게 한다. 재입장 시 같은 원문을 다시 읽는다.
 const plan:Kit=initial??JSON.parse(raw)
 initial=undefined
 // 정식 지도는 수정본을 읽지 않는다. 항목 순서와 ID가 고유한 원본을 그대로 순회한다.
 let items:Iterable<Item>=plan.items
 const custom=new Set<string>(),omit=new Set<string>(),skipped:string[]=[]
 if(!starsRoom)try{
  const source=new URLSearchParams(location.search).get('start')==='envEdit-sky'?sessionStorage.getItem(key):null
  const delta=JSON.parse(source??localStorage.getItem(key)??'null')
  if(delta?.schema===key&&Array.isArray(delta.edits)&&delta.edits.length<=1500){
   const table=new Map<string,Item>()
   const pilots:string[]=[]
   for(let i=0;i<plan.items.length;i++){
    if((i&511)===0)yield
    const row=plan.items[i]
    table.set(row[0],row)
    if(row[0].startsWith('pilot-'))pilots.push(row[0])
   }
   for(const row of delta.edits){
    if(!Array.isArray(row))continue
    const [id,name,x,z,a,k,solid]=row
    if(typeof id!=='string'||!/^[-_a-zA-Z0-9]{1,64}$/.test(id))continue
    if(row.length===1){table.delete(id);continue}
    if(row.length!==7||!Object.hasOwn(plan.types,name)||![x,z,a,k].every(Number.isFinite)||k<.4||k>2||Math.abs(a)>360||typeof solid!=='boolean'||!inside(ring,x,z))continue
    table.set(id,row as Item);custom.add(id)
   }
   for(const id of pilots)if(!table.has(id)||custom.has(id))omit.add(id)
   items=table.values()
  }
 }catch{console.warn('환경 수정본을 읽을 수 없어 기본 배치를 사용합니다.')}
 yield
 const school=neighborhood(g,omit)
 if(school&&typeof school[Symbol.iterator]==='function')yield* school
 const estates=drivewayEstates(plan.estates)
 yield .02
 yield* estateYardParts(g,estates)
 yield* lakeTrackParts(g,outer)
 const groups=new Map<string,Item[]>(),canopy:Item[]=[],keep=new Space()
 const stats={total:0,solid:0,skipped,relocated:0,custom:[] as Item[]}
 let index=0
 for(let row of items){
  if((index++&31)===0)yield .06+.32*(index-1)/plan.items.length
  const [id,name,,,degrees,k,solid]=row
  let x=row[2],z=row[3]
  if(id.startsWith('pilot-')&&!custom.has(id)){stats.total++;continue}
  const [, ,pad,r,extent]=plan.types[name],a=degrees*Math.PI/180
  const wet=name==='lotus',user=custom.has(id)
  // 꽃시계와 장미 아치, 기존 산책로의 시설은 보존한다.
  if(!user&&!wet&&inLakePlot(x,z,.65)){
   const clock=Math.hypot(x-380,z+1173)<8.8
   if(['oak','cherry','pine','stone','border','reed','hydrangea'].includes(name)||name==='rose'&&!clock)continue
   if(!clock&&!['arch','dial','deck'].includes(name)&&!walk.preferred.contains(x,z,3.6))continue
  }
  if(!user&&!wet&&(inDrive(x,z,.48)||inPlaySite(x,z,.58)))continue
  // 고정 식재가 바뀐 곳은 2m 안쪽의 빈자리만 찾는다. 교사가 배치한 항목은 옮기지 않는다.
  let blocked=wet?!lotusFits(walk,x,z,k):!walk.walkable(x,z,.085)
  if(!user&&!wet&&blocked){
   const h=Math.max(.3,r*k)
   for(let j=0;j<nearby.length;j++){
    const u=x+nearby[j][0],v=z+nearby[j][1]
    if(!walk.walkable(u,v,h)||walk.preferred.contains(u,v,h)||keep.contains(u,v,h)||inDrive(u,v,h)||inParking(u,v,h)||inPlaySite(u,v,h))continue
    x=u;z=v
    blocked=!walk.walkable(x,z,.085)
    row=[id,name,x,z,degrees,k,solid]
    stats.relocated++
    break
   }
  }
  // 승강장에 겹치는 작은 돌과 덤불도 비운다. 인접 조경의 빈자리 탐색이 끝난 좌표로 판정한다.
  if(starsRoom&&z< -1100&&lakeStops.some(stop=>Math.hypot(x-stop.x,z-stop.z)<1.58+k*pad))continue
  if(user||keptKinds.has(name))keep.dot(x,z,pad*k)
  if(!user&&!solid&&vergeKinds.has(name)&&inParking(x,z,.6))continue
  // 전체 지도와 사용자가 옮긴 수련에 같은 여유 폭을 둔다. 경의로 중앙분리대와 보도도 비워 둔다.
  if(blocked){
   skipped.push(id);continue
  }
  const radius=(r||Math.min(pad*.5,.47))*k
  // 보행로, 교문, 건널목 위에는 장식만 허용한다. 충돌체도 서버 검수판의 같은 선분으로 전송한다.
  if(solid&&!wet){
   const guard=radius+.31,dx=Math.cos(a)*extent*k,dz=-Math.sin(a)*extent*k
   let occupied=stats.solid>=2010
   for(let t=-1;t<=1&&!occupied;t+=.5){
    const u=x+dx*t,v=z+dz*t
    occupied=!walk.walkable(u,v,guard)||walk.preferred.contains(u,v,guard)
   }
   if(occupied){
    if(user){skipped.push(id);continue}
    // 기본 조경의 통행 우선 구간은 장식으로만 둔다.
   }else{
    walk.solid.segment([x-dx,z-dz],[x+dx,z+dz],radius)
    stats.solid++
   }
  }
  stats.total++
  if(user)stats.custom.push(row)
  if(coveredKinds.has(name)){
   if(name==='tea'||name==='shade')art.sun?.roofs.dot(x,z,k*(name==='tea'?1.38:2.37))
   if(name==='market')art.sun?.awning(x,z,2.24*k,1.39*k,a)
   const half=(name==='arch'?.69:extent?radius/k:pad)
   const wide=name==='arch'?2.02:pad
   const c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a))
   art.shelters.push({x,z,rx:k*(c*wide+s*half),rz:k*(s*wide+c*half),top:k*(name==='arch'||name==='pine'||name==='shade'?4:2.7)})
  }
  if(name==='arch'&&z< -1100){
   const label=z< -1450?'벚꽃 산책길':x>372?'장미 정원':'호수 꽃길'
   const dx=Math.sin(a)*k,dz=Math.cos(a)*k
   const p=art.brush(x,z)
   p.box(x,3.18*k,z,2.085*k,.48*k,.144*k,0xb57743,a)
   for(const s of [-1,1]){
    p.box(x+s*dx*.085,3.18*k,z+s*dz*.085,1.992*k,.411*k,.028*k,0x285c52,a)
    art.sign(label,x+s*dx*.114,3.18*k,z+s*dz*.114,1.711*k,.304*k,s>0?a:a+Math.PI,0xffebbc)
   }
  }
  if(name==='dial'){
   // 꽃시계에서 네 방향으로 이어지는 부채꼴 테라코타 포장과 디딤돌.
   const tile=art.brush(x,z,'tile'),brick=art.brush(x,z,'brick')
   brick.disk(x,-.026,z,7.04*k,7.04*k,0xe3bc8e,64)
   tile.disk(x,-.023,z,6.77*k,6.77*k,0xf9e4bc,64)
   for(let j=0;j<4;j++){
    const t=j*TAU/4-a,c=Math.cos(t),s=Math.sin(t)
    for(let i=0;i<7;i++){
     const d=(2.63+i*.75)*k
     tile.floor(x+c*d,-.017,z+s*d,.71*k,2.08*k,i%2?0xffefd3:0xf7dfb8,-t)
     for(const side of [-1,1])brick.floor(x+c*d+s*1.2*side*k,-.016,z+s*d-c*1.2*side*k,.733*k,.204*k,0xd69371,-t)
    }
   }
  }
  if(name==='rose'&&z< -1100){
   // 화단 밑에 잔꽃과 잎을 낮게 겹쳐 심어 화분 사이 흙 경계를 가린다.
   for(let i=0;i<5;i++){
    const angle=a+2.4*i+x
    const u=x+Math.cos(angle)*.74*k,v=z+Math.sin(angle)*.74*k
    if(!walk.walkable(u,v,.12)||walk.preferred.contains(u,v,.17))continue
    g.place('low',u,v,.51*k,-.038,angle,.64)
    if(i%2===0)g.bloom(u,v,.72*k,Math.abs(Math.floor(x+z+i))%4,.043)
   }
  }
  if((name==='market'||name==='tea'||name==='bike')&&x>449&&x<674&&z< -308&&z> -741){
    art.brush(x,z,'tile').floor(x,-.019,z,k*3.51,k*2.68,0xe6d6b8,a)
  }
  if(name==='oak'||name==='cherry'){
   if(name==='cherry'&&!id.startsWith('ds-')&&!id.startsWith('park-')&&!id.startsWith('yard-')){
    const ink=art.brush(x,z)
    for(let i=0;i<48;i++){
     const r=k*(.51+Math.sqrt(i)*.398),theta=i*2.4+x
     const u=x+r*Math.cos(theta),v=z+r*Math.sin(theta)
     if(walk.walkable(u,v,.04))ink.disk(u,.008,v,.068,.036,[0xffe4e9,0xfffaf9,0xf5b3c6][i%3],5,theta)
    }
   }
   g.place(name,x,z,k*2.34,-.04,a,1.14,name==='cherry'?0xfff3f6:0xe4f5db)
   if(name==='cherry')canopy.push(row)
  }else{
   if(!groups.has(name))groups.set(name,[])
   groups.get(name)!.push(row)
  }
  if(!plainKinds.has(name)&&!wet){
   const d=Math.min(pad,1.84)
   art.shadow(x,z,d*k,d*k*(extent?.46:.78),a)
  }
 }
 const district={...art.data,features:art.data.features.concat(outer)}
 yield .39
 for(const list of g.plants.values())yield* retainPlants(list,p=>
  !(inParking(p.x,p.z,.58)||inDrive(p.x,p.z,.48))||keep.contains(p.x,p.z,.12)||!walk.walkable(p.x,p.z,.14))
 yield .42
 yield* parkingLotParts(art,district)
 yield .48
 const paving=yield* courtyardParts(g,district,estates,keep)
 yield .83
 yield* parkGardenParts(g)
 yield .89
 for(const [name,list] of groups){
  if(['hydrangea','rose','border','reed','stone','pine'].includes(name))yield* retainPlants(list,([id,,x,z])=>custom.has(id)||!paving.contains(x,z,.38)||!walk.walkable(x,z,.16))
 }
 // 원본과 편집본의 화단을 남겨 두고 지면에서 자라는 풀만 보도 밖에 둔다.
 reserveEstatePaving(paving,estates)
 art.yardPaving=paving
 for(const kind of ['grass','ferns'] as const){
  const list=g.plants.get(kind)
  if(list)yield* retainPlants(list,p=>!paving.contains(p.x,p.z,.12)||p.y>riseAt(p.x,p.z)+.05)
 }
 art.root.userData.environment=stats
 // 그림자를 위한 임시 행렬과 화면에 남는 배치 자료를 분리한다.
 const matrix=new THREE.Matrix4(),scale=new THREE.Vector3()
 let still:THREE.Material|undefined,wind:THREE.Material|undefined
 const surface=(g:THREE.BufferGeometry,move=false)=>{
  if(!g.hasAttribute('groveUv'))return art.material('solid')
  if(move)return wind??=plantMaterial(art)
  return still??=plantMaterial(art)
 }
 const batches:GardenBatch[]=[]
 let groupIndex=0
 for(const [kind,list] of groups){
  yield .9+.09*groupIndex++/groups.size
  const fixture=!['rose','pine','hydrangea','reed','border','stone','lotus','deck','dial'].includes(kind)
  const model=gardenModel(kind),cells=new GardenCells(list.length,model)
  const capacity=starsRoom&&!import.meta.env?.DEV?Math.min(1024,list.length):list.length
  const near=new THREE.InstancedMesh(model,surface(model,['pine','border','hydrangea','reed','rose'].includes(kind)),capacity)
  const proxy=distantPlant(kind)
  const far=proxy?new THREE.InstancedMesh(proxy,surface(proxy),Math.min(4096,list.length)):undefined
  for(const mesh of far?[near,far]:[near]){
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
   mesh.frustumCulled=false;mesh.name='산책 · '+plan.types[kind][0]
   mesh.userData.garden=kind
   mesh.userData.far=mesh===far
   mesh.visible=false;art.root.add(mesh)
  }
  let count=0
  for(const [, ,x,z,angle,k] of list){
   if((count&127)===0)yield
   if(kind==='lantern'||kind==='light')art.sun?.lamp(x,z,(kind==='lantern'?3.23:1.65)*k)
   const m=matrix.makeRotationY(angle*Math.PI/180).scale(scale.setScalar(k)).setPosition(x,kind==='lotus'?-.01:riseAt(x,z),z)
   cells.add(count++,m)
   if(fixture)art.cast(model,m.clone())
   else plantedShade(art,kind,model,m)
  }
  batches.push({near,far,cells})
 }
 showGarden(art,batches)
 if(wind)breeze(art,[{mat:wind}])
 if(still)art.sun?.surfaces.foliage(still)
 if(!canopy.length)return
 const petal=new THREE.CircleGeometry(.042,5)
 petal.scale(1.51,1,1)
 const petals=new THREE.InstancedMesh(petal,new THREE.MeshBasicMaterial({color:0xffdae5,side:THREE.DoubleSide}),starsRoom&&!import.meta.env?.DEV?112:Math.max(112,canopy.length*16))
 petals.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
 petals.name='흩날리는 벚꽃';petals.frustumCulled=false;art.root.add(petals)
 const petalsArea=new THREE.Sphere(new THREE.Vector3(),4.65)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const trees=canopy.map(([, ,x,z])=>({x,z,base:riseAt(x,z)}))
 // 각 칸에 꽃잎이 보일 수 있는 나무만 배치 순서대로 연결한다.
 const blossomCells=new Map<number,typeof trees>()
 for(const tree of trees){
  for(let i=Math.floor((tree.x-13)/32);i<=Math.floor((tree.x+13)/32);i++)
   for(let j=Math.floor((tree.z-13)/32);j<=Math.floor((tree.z+13)/32);j++){
    const id=i+j*256,group=blossomCells.get(id)
    if(group)group.push(tree)
    else blossomCells.set(id,[tree])
   }
 }
 let previous:THREE.Frustum|undefined,visible=trees
 art.animators.push((time,p)=>{
  let n=0
  const frame=art.inspection
  // 정지한 자유 카메라에서는 화면에 들어온 나무의 꽃잎만 매 프레임 움직인다.
  if(previous!==frame){
   previous=frame
   visible=frame?trees.filter(({x,z,base})=>{
    petalsArea.center.set(x,base+2,z)
    return frame.intersectsSphere(petalsArea)
   }):trees
  }
  const sky=art.sun?.sky
  const bloom=!sky||sky.season==='spring'&&!sky.snow&&!sky.rain
  const current=frame?visible:blossomCells.get(gardenCell(p.x,p.z))
  if(bloom&&current&&!reduced.matches&&(frame||art.range<2.7))for(const {x,z,base} of current){
   if(!frame&&n>=112)break
   if(!frame&&Math.hypot(p.x-x,p.z-z)>13)continue
   for(let i=0;i<16&&(art.inspection||n<112);i++){
    const q=i*2.399+x+z,d=((time*.174+i*.618+Math.abs(x))%1),a=q+d*TAU
    matrix.makeRotationFromEuler(rot.set(q+d*6,a,q))
    matrix.setPosition(x+Math.cos(q)*2+Math.sin(a)*.58+d,base+(1-d)*3.69+.063,z+Math.sin(q)*2+.44*Math.cos(a))
    petals.setMatrixAt(n++,matrix)
   }
  }
  petals.count=n;petals.visible=n>0
  if(n){
   petals.instanceMatrix.clearUpdateRanges()
   petals.instanceMatrix.addUpdateRange(0,n*16)
   petals.instanceMatrix.needsUpdate=true
  }
 })
}
const rot=new THREE.Euler()
