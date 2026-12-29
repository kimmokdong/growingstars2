import * as THREE from 'three'
import type {Garden} from './foliage'
import {inside,TAU,type Feature} from './map'
import {riseAt} from './terrain'
import {distantPlant,gardenModel} from './environmentArt'
import {lakeTracks} from './lakeTracks'
import {estateYards,type Estate} from './estateYards'
import raw from './environment.json?raw'

// 수동 수정은 실측 자료와 분리한 작은 차이 파일이다. 모델·좌표·판정 값만 허용한다.
type Item=[id:string,kind:string,x:number,z:number,yaw:number,size:number,solid:boolean]
type Kit={estates:Estate[],items:Item[],types:Record<string,[string,string,number,number,number]>,zones:Record<string,[string,number,number]>}
const plan:Kit=JSON.parse(raw),key='gs2.environment.v1'
export const scenicStops=Object.fromEntries(Object.entries(plan.zones).map(([id,[name,x,z]])=>[id,[name,{x,z}]]))
export function plantTown(g:Garden,neighborhood:(g:Garden,omit:Set<string>)=>void,outer:Feature[]){
 const {art}=g,walk=art.walk,ring=art.data.boundary!
 const table=new Map(plan.items.map(a=>[a[0],a]))
 const custom=new Set<string>(),skipped:string[]=[]
 try{
  const source=new URLSearchParams(location.search).get('start')==='envEdit-sky'?sessionStorage.getItem(key):null
  const delta=JSON.parse(source??localStorage.getItem(key)??'null')
  if(delta?.schema===key&&Array.isArray(delta.edits)&&delta.edits.length<=1500){
   for(const row of delta.edits){
    if(!Array.isArray(row))continue
    const [id,name,x,z,a,k,solid]=row
    if(typeof id!=='string'||!/^[-_a-zA-Z0-9]{1,64}$/.test(id))continue
    if(row.length===1){table.delete(id);continue}
    if(row.length!==7||!Object.hasOwn(plan.types,name)||![x,z,a,k].every(Number.isFinite)||k<.4||k>2||Math.abs(a)>360||typeof solid!=='boolean'||!inside(ring,x,z))continue
    table.set(id,row as Item);custom.add(id)
   }
  }
 }catch{console.warn('환경 수정본을 읽을 수 없어 기본 배치를 사용합니다.')}
 const omit=new Set(plan.items.filter(([id])=>id.startsWith('pilot-')&&(!table.has(id)||custom.has(id))).map(([id])=>id))
 neighborhood(g,omit)
 estateYards(g,plan.estates)
 lakeTracks(g,outer)
 const groups=new Map<string,Item[]>(),canopy:Item[]=[]
 const stats={total:0,solid:0,skipped,custom:[] as Item[]}
 for(const row of table.values()){
  const [id,name,x,z,degrees,k,solid]=row
  if(id.startsWith('pilot-')&&!custom.has(id)){stats.total++;continue}
  const [, ,pad,r,extent]=plan.types[name],a=degrees*Math.PI/180
  const wet=name==='lotus',user=custom.has(id)
  const dx=Math.cos(a)*extent*k,dz=-Math.sin(a)*extent*k,radius=(r||Math.min(pad*.5,.47))*k
  if(wet?!walk.solid.water.contains(x,z)||walk.solid.bridge.contains(x,z,.45):!walk.walkable(x,z,.085)){
   skipped.push(id);continue
  }
  // 보행로, 교문, 건널목 위에는 장식만 허용한다. 충돌체도 서버 검수판의 같은 선분으로 전송한다.
  if(solid&&!wet){
   const guard=radius+.31
   if(stats.solid>=2010||[-1,-.5,0,.5,1].some(t=>!walk.walkable(x+dx*t,z+dz*t,guard)||walk.preferred.contains(x+dx*t,z+dz*t,guard))){
    if(user){skipped.push(id);continue}
    // 기본 조경의 통행 우선 구간은 장식으로만 둔다.
   }else{
    walk.solid.segment([x-dx,z-dz],[x+dx,z+dz],radius)
    stats.solid++
   }
  }
  stats.total++
  if(user)stats.custom.push(row)
  if(['arch','shade','tea','market','pine','car','truck','van'].includes(name)){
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
  if(!(name==='border'||name==='stone'||name==='reed'||name==='hydrangea')&&!wet&&name!=='dial'&&name!=='deck'&&name!=='arch'){
   const tree=name==='oak'||name==='cherry'||name==='pine'
   const d=tree?1.47:Math.min(pad,1.84)
   art.shadow(x,z,d*k,d*k*(tree?.8:extent?.46:.78),a,tree)
  }
 }
 art.root.userData.environment=stats
 // 32m 셀에 행렬을 한 번 저장한다. 카메라와 가까운 칸만 인스턴스 버퍼로 복사한다.
 const cell=(x:number,z:number)=>Math.floor(x/32)+256*Math.floor(z/32)
 const matrix=new THREE.Matrix4()
 for(const [kind,list] of groups){
  const model=gardenModel(kind),cells=new Map<number,{x:number,z:number,m:THREE.Matrix4}[]>()
  const near=new THREE.InstancedMesh(model,art.material('solid'),Math.min(384,list.length))
  const proxy=distantPlant(kind)
  const far=proxy?new THREE.InstancedMesh(proxy,art.material('solid'),Math.min(4096,list.length)):undefined
  for(const mesh of far?[near,far]:[near]){
   mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
   mesh.frustumCulled=false;mesh.name='산책 · '+plan.types[kind][0]
   mesh.visible=false;art.root.add(mesh)
  }
  for(const [, ,x,z,angle,k] of list){
   const idx=cell(x,z)
   if(!cells.has(idx))cells.set(idx,[])
   const m=matrix.makeRotationY(angle*Math.PI/180).scale(new THREE.Vector3(k,k,k)).setPosition(x,kind==='lotus'?-.01:riseAt(x,z),z).clone()
   cells.get(idx)!.push({x,z,m})
  }
  let px=Infinity,pz=Infinity,prev=0
  art.animators.push((_,p)=>{
   const range=art.range
   if(range===prev&&Math.hypot(px-p.x,pz-p.z)<1.6)return
   px=p.x;pz=p.z;prev=range
   const mesh=range>2.76&&far?far:near
   if(far)far.visible=false
   near.visible=false
   const distance=Math.min(318,range*20+3),limit=distance*distance
   let n=0
   for(let i=Math.floor((px-distance)/32);i<=Math.floor((px+distance)/32);i++)
    for(let j=Math.floor((pz-distance)/32);j<=Math.floor((pz+distance)/32);j++){
     const seeds=cells.get(i+j*256)
     if(!seeds)continue
     for(const s of seeds){
      if(n>=mesh.instanceMatrix.count||(s.x-px)**2+(s.z-pz)**2>limit)continue
      mesh.setMatrixAt(n++,s.m)
     }
    }
   mesh.count=n;mesh.visible=n>0
   if(n){mesh.instanceMatrix.clearUpdateRanges();mesh.instanceMatrix.addUpdateRange(0,n*16);mesh.instanceMatrix.needsUpdate=true}
  })
 }
 if(!canopy.length)return
 const petal=new THREE.CircleGeometry(.042,5)
 petal.scale(1.51,1,1)
 const petals=new THREE.InstancedMesh(petal,new THREE.MeshBasicMaterial({color:0xffdae5,side:THREE.DoubleSide}),112)
 petals.name='흩날리는 벚꽃';petals.frustumCulled=false;art.root.add(petals)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 art.animators.push((time,p)=>{
  let n=0
  if(!reduced.matches&&art.range<2.7)for(const [, ,x,z] of canopy){
   if(Math.hypot(p.x-x,p.z-z)>13)continue
   const base=riseAt(x,z)
   for(let i=0;i<16&&n<112;i++){
    const q=i*2.399+x+z,d=((time*.174+i*.618+Math.abs(x))%1),a=q+d*TAU
    matrix.makeRotationFromEuler(rot.set(q+d*6,a,q))
    matrix.setPosition(x+Math.cos(q)*2+Math.sin(a)*.58+d,base+(1-d)*3.69+.063,z+Math.sin(q)*2+.44*Math.cos(a))
    petals.setMatrixAt(n++,matrix)
   }
  }
  petals.count=n;petals.visible=n>0;if(n)petals.instanceMatrix.needsUpdate=true
 })
}
const rot=new THREE.Euler()
