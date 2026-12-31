import {Box3,Matrix4,Sphere,type BufferGeometry,type Frustum,type InstancedMesh} from 'three'
import type {SightLine} from './cover'
import type {TownArt} from './art'
import {northView,quarterView} from './compass.ts'

// Y축 회전과 가로·세로 배율을 보관한다. 가로 두 축은 같은 배율이다.
// 월드 좌표·회전 성분을 반올림하지 않아 편집기의 경계 판정과 GPU에 전달되는 행렬이 같다.
const stride=6
const bin=(v:number)=>Math.floor(v/32)
export const gardenCell=(x:number,z:number)=>bin(x)+256*bin(z)
type Cell={first:number;last:number;bottom:number;top:number}

export type GardenView=SightLine&{half:number;height:number;floor:number;stretch:number}

// 카메라의 추적 지연, 다음 갱신까지의 이동량, 바람에 움직이는 잎 끝까지 포함한다.
export function gardenView(view:SightLine,aspect:number,floor:number):GardenView{
 const span=Math.max(8.35,Math.min(13.7,14.4/aspect))
 return {...view,half:Math.max(8.8,span*aspect*.5)+2.7,height:span*.5+3.5,floor,stretch:Math.hypot(1,view.slope)}
}

export class GardenCells{
 private readonly cells=new Map<number,Cell>()
 private readonly poses:Float64Array
 private readonly next:Int32Array
 private readonly matrix=new Matrix4()
 private readonly bounds=new Box3()
 private readonly test=new Sphere()
 private readonly sphere:Sphere
 private readonly width:number
 private margin=0
 constructor(count:number,geometry:BufferGeometry){
  this.poses=new Float64Array(count*stride)
  this.next=new Int32Array(count).fill(-1)
  if(!geometry.boundingSphere)geometry.computeBoundingSphere()
  this.sphere=geometry.boundingSphere!
  const {center,radius}=this.sphere
  this.width=Math.hypot(center.x,center.z)+radius
 }
 get packedBytes(){return this.poses.byteLength+this.next.byteLength}

 // 배치·그림자 등록 순서는 유지하고, 칸마다 원본 순서로 번호를 잇는다.
 add(i:number,m:Matrix4){
  const e=m.elements,at=i*stride,v=this.poses
  const x=e[12],y=e[13],z=e[14],k=e[5]
  v[at]=x;v[at+1]=y;v[at+2]=z
  v[at+3]=k;v[at+4]=e[0];v[at+5]=e[8]
  const key=gardenCell(x,z),cell=this.cells.get(key)
  const scale=Math.max(k,Math.hypot(e[0],e[8]))
  const h=y+this.sphere.center.y*k,r=this.sphere.radius*scale+.001
  this.margin=Math.max(this.margin,this.width*scale+.001)
  if(!cell)this.cells.set(key,{first:i,last:i,bottom:h-r,top:h+r})
  else{
   this.next[cell.last]=i
   cell.last=i
   cell.bottom=Math.min(cell.bottom,h-r)
   cell.top=Math.max(cell.top,h+r)
  }
 }

 private pose(at:number){
  const v=this.poses,c=v[at+4],s=v[at+5]
  return this.matrix.set(c,0,s,v[at],0,v[at+3],0,v[at+1],-s,0,c,v[at+2],0,0,0,1)
 }

 // 자유 카메라는 이동·회전·확대마다 칸의 외곽부터 확인한다. 경계에 걸친 칸만
 // 기존 정밀 모델의 구를 개별 검사해 지면 높이와 큰 시설의 돌출 부분을 보존한다.
 inspect(mesh:InstancedMesh,frame:Frustum){
  const v=this.poses,box=this.bounds,pad=this.margin
  let n=0
  for(const cell of this.cells.values()){
   const first=cell.first*stride,x=bin(v[first])*32,z=bin(v[first+2])*32
   box.min.set(x-pad,cell.bottom,z-pad)
   box.max.set(x+32+pad,cell.top,z+32+pad)
   if(!frame.intersectsBox(box))continue
   for(let i=cell.first;i!==-1;i=this.next[i]){
    const m=this.pose(i*stride)
    if(!frame.intersectsSphere(this.test.copy(this.sphere).applyMatrix4(m)))continue
    if(n===mesh.instanceMatrix.count)return n
    mesh.setMatrixAt(n++,m)
   }
  }
  return n
 }

 nearby(mesh:InstancedMesh,x:number,z:number,distance:number,capacity:number,view?:GardenView){
  const limit=distance*distance,v=this.poses,max=Math.min(capacity,mesh.instanceMatrix.count)
  let n=0
  for(let a=bin(x-distance);a<=bin(x+distance);a++)for(let b=bin(z-distance);b<=bin(z+distance);b++){
   const cell=this.cells.get(a+256*b)
   if(!cell)continue
   for(let i=cell.first;i!==-1;i=this.next[i]){
    const at=i*stride,dx=v[at]-x,dz=v[at+2]-z
    if(dx*dx+dz*dz>limit)continue
    if(view){
     const k=v[at+3],r=this.width*Math.max(k,Math.hypot(v[at+4],v[at+5]))
     if(Math.abs(dx*view.z-dz*view.x)>view.half+r)continue
     const h=v[at+1]+this.sphere.center.y*k-view.floor
     if(Math.abs(dx*view.x+dz*view.z-h*view.slope)>(view.height+r)*view.stretch)continue
    }
    if(n===max)return n
    mesh.setMatrixAt(n++,this.pose(at))
   }
  }
  return n
 }
}

export type GardenBatch={near:InstancedMesh;far?:InstancedMesh;cells:GardenCells}

// 화면 비율과 카메라 이동은 종류별로 반복해서 읽지 않는다. 엽서·전망·체험 등
// 시점 중심이 학생과 다른 모드에서는 해당 모드가 요청한 원래 도달 반경을 유지한다.
export function showGarden(art:TownArt,batches:GardenBatch[],nearLimit=1024){
 let x=Infinity,z=Infinity,prev=0,lastRatio=0
 let frame:Frustum|undefined,lastView:SightLine|undefined
 art.animators.push((_,p,view)=>{
  const range=art.range
  const fixed=!art.inspection&&range===1&&(view===northView||view===quarterView)?view:undefined
  const ratio=fixed?innerWidth/Math.max(1,innerHeight):0
  if(art.inspection?frame===art.inspection:!frame&&range===prev&&lastView===fixed&&lastRatio===ratio&&Math.hypot(x-p.x,z-p.z)<1.6)return
  frame=art.inspection
  x=p.x;z=p.z;prev=range;lastView=fixed;lastRatio=ratio
  const screen=fixed?gardenView(fixed,ratio,art.focus.y-.05):undefined
  const distance=Math.min(318,range*20+3)
  for(const {near,far,cells} of batches){
   const mesh=!frame&&range>2.76&&far?far:near
   if(far)far.visible=false
   near.visible=false
   const n=frame?cells.inspect(mesh,frame):cells.nearby(mesh,x,z,distance,mesh===near?nearLimit:mesh.instanceMatrix.count,screen)
   mesh.count=n;mesh.visible=n>0
   if(!n)continue
   mesh.instanceMatrix.clearUpdateRanges()
   mesh.instanceMatrix.addUpdateRange(0,n*16)
   mesh.instanceMatrix.needsUpdate=true
  }
 })
}
