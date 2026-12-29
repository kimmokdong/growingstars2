import {Bone,BufferAttribute,DynamicDrawUsage,Euler,Group,InstancedMesh,Matrix4,Skeleton,SkinnedMesh,type Material,type BufferGeometry} from 'three'
import type {Avatar} from './avatar/options.ts'

/** 바닥의 접지 그림자만 한 번에 제출한다. 학생 본체와 실내 조명의 그림자는 건드리지 않는다. */
export class PeerShadows {
  private mesh:InstancedMesh
  private readonly rotation=new Euler(0,0,0,'ZXY')
  private readonly transform=new Matrix4()
  private count=0
  constructor(parent:Group,geometry:BufferGeometry,material:Material){
    this.mesh=new InstancedMesh(geometry,material,24)
    this.attach(parent)
  }
  private attach(parent:Group){
    this.mesh.name='친구 발밑 그림자'
    this.mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    this.mesh.count=0
    // 학생이 이동하면 묶음의 경계가 매번 달라진다. 한 명당 두 삼각형인 바닥면만 그린다.
    this.mesh.frustumCulled=false
    parent.add(this.mesh)
  }
  begin(capacity:number){
    this.count=0
    const old=this.mesh
    if(capacity<=old.instanceMatrix.count)return
    this.mesh=new InstancedMesh(old.geometry,old.material,capacity)
    this.attach(old.parent as Group)
    old.removeFromParent()
    old.dispose()
  }
  put(x:number,y:number,z:number,roll:number,pitch:number){
    const m=this.transform
    if(roll===0&&pitch===0)m.identity()
    else m.makeRotationFromEuler(this.rotation.set(roll,0,pitch,'ZXY'))
    m.setPosition(x,y+.011,z)
    this.mesh.setMatrixAt(this.count++,m)
  }
  finish(){
    this.mesh.count=this.count
    this.mesh.visible=this.count>0
    if(this.count)this.mesh.instanceMatrix.needsUpdate=true
  }
}

// 원격 학생은 25~26개 관절을 사용한다. 32개씩 8석으로 고정해 32×32 텍스처 한 장을 공유한다.
// 몸체, 표정 버퍼, 장비의 drawRange 및 시야 판정은 학생마다 독립적으로 유지한다.
const joints=32,seats=8,capacity=joints*seats
const empty=new Bone(),identity=new Matrix4()
type Slot={mesh:SkinnedMesh;original:Skeleton;index:BufferAttribute}

function shift(index:BufferAttribute,offset:number){
  if(!offset)return
  const array=index.array
  for(let j=0;j<array.length;j++)array[j]+=offset
  index.needsUpdate=true
}

class PeerSkeleton extends Skeleton {
  slots:(Slot|undefined)[]=new Array(seats).fill(undefined)
  count=0
  constructor(){
    super(new Array<Bone>(capacity).fill(empty),new Array<Matrix4>(capacity).fill(identity))
  }
  override update(){
    // Tailor가 항등 역행렬로 바인딩한 학생만 받는다. 프레임마다 같은 행렬을 곱할 필요가 없다.
    for(let i=0;i<seats;i++){
      const slot=this.slots[i]
      if(!slot||!slot.mesh.parent?.visible)continue
      const bones=slot.original.bones
      for(let j=0;j<bones.length;j++)bones[j].matrixWorld.toArray(this.boneMatrices!,(i*joints+j)*16)
    }
    if(this.boneTexture)this.boneTexture.needsUpdate=true
  }
  add(mesh:SkinnedMesh,index:BufferAttribute){
    const original=mesh.skeleton,i=this.slots.indexOf(undefined),offset=i*joints
    this.slots[i]={mesh,index,original}
    for(let j=0;j<original.bones.length;j++)this.bones[offset+j]=original.bones[j]
    shift(index,offset)
    this.count++
    mesh.skeleton=this
    // 인원이 늘기 전 개별 표시하던 텍스처가 있다면 여기서 반납한다.
    original.dispose()
  }
  remove(mesh:SkinnedMesh){
    const i=this.slots.findIndex(slot=>slot?.mesh===mesh)
    if(i<0)return
    const slot=this.slots[i]!
    mesh.skeleton=slot.original
    shift(slot.index,-i*joints)
    this.bones.fill(empty,i*joints,(i+1)*joints)
    this.slots[i]=undefined
    if(--this.count===0)this.dispose()
  }
}

export class PeerSkins {
  private groups=new Set<PeerSkeleton>()
  join(avatar:Avatar){
    const mesh=avatar.root.children[0]
    if(!(mesh instanceof SkinnedMesh)||mesh.skeleton instanceof PeerSkeleton)return
    const rig=mesh.skeleton,index=mesh.geometry.getAttribute('skinIndex')
    // 외형 형식이나 관절 수가 바뀌면 기존 개별 렌더링 경로를 사용한다.
    if(!(index instanceof BufferAttribute)||index.itemSize!==4||!(index.array instanceof Uint16Array)||
       rig.bones.length>joints||!rig.boneInverses.every(m=>m.equals(identity)))return
    for(const group of this.groups)if(group.count<seats)return group.add(mesh,index)
    const group=new PeerSkeleton()
    this.groups.add(group)
    group.add(mesh,index)
  }
  leave(avatar:Avatar){
    const mesh=avatar.root.children[0]
    if(!(mesh instanceof SkinnedMesh))return
    const group=mesh.skeleton
    if(!(group instanceof PeerSkeleton)||!this.groups.has(group))return
    group.remove(mesh)
    if(group.count===0)this.groups.delete(group)
  }
}
