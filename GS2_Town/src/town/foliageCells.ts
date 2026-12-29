import {Box3,Color,DynamicDrawUsage,InstancedBufferAttribute,InstancedMesh,Matrix4,type BufferGeometry,type Material} from 'three'

// 길과 화단을 다 배치할 때까지는 x, z로 솎는다. Y축 회전과 가로·세로 크기만 있는 식물이다.
export type PlantSeed={x:number;y:number;z:number;c:number;s:number;sy:number;color:number}
export const plotIndex=(v:number)=>Math.floor(v/32)
export const step=7
export function plantSeed(x:number,y:number,z:number,k:number,vertical:number,yaw:number,color:number):PlantSeed{
  const q=Math.sin(yaw*.5),d=q+q
  return {x,y,z,c:(1-q*d)*k,s:Math.cos(yaw*.5)*d*k,sy:k*vertical,color}
}

function compose(m:Matrix4,x:number,y:number,z:number,c:number,s:number,sy:number){
  return m.set(c,0,s,x, 0,sy,0,y, -s,0,c,z, 0,0,0,1)
}

type Plot={first:number;end:number;x0:number;x1:number;y0:number;y1:number;z0:number;z1:number;pad:number}

// 32m 구획 안에서도 화면 투영 범위와 겹치는 가장자리만 조회한다. 높이 차는 경사 방향으로 투영한다.
export function touchesView(cell:Plot,x:number,z:number,vx:number,vz:number,half:number,front:number,back:number,slope:number,floor:number,r2:number){
  const dx=(cell.x0+cell.x1)*.5-x,dz=(cell.z0+cell.z1)*.5-z
  const w=(cell.x1-cell.x0)*.5+.001,d=(cell.z1-cell.z0)*.5+.001
  const cx=Math.max(0,Math.abs(dx)-w),cz=Math.max(0,Math.abs(dz)-d)
  if(cx*cx+cz*cz>r2)return false
  const a=Math.abs(vx),b=Math.abs(vz)
  if(Math.abs(dx*vz-dz*vx)>half+w*b+d*a)return false
  const middle=dx*vx+dz*vz-((cell.y1+cell.y0)*.5-floor)*slope
  const reach=w*a+d*b+.5*(cell.y1-cell.y0)*Math.abs(slope)
  return middle<=front+reach&&middle>=-back-reach
}

/** 원본 그림자는 배치 정밀도로 한 번 굽고 GPU에 필요한 수치만 구획별로 이어 붙인다. */
export class PlantCells {
  readonly rows=new Map<number,Plot>()
  readonly data:Float32Array
  readonly colors:Color[]=[]
  constructor(count:number){this.data=new Float32Array(count*step)}
  *pack(seeds:PlantSeed[],geometry:BufferGeometry,shadow?:(m:Matrix4)=>void){
    const colorIds=new Map<number,number>()
    const cells=this.rows
    for(let j=0;j<seeds.length;j++){
      if((j&1023)===0)yield
      const {x,y,z}=seeds[j],key=plotIndex(x)+128*plotIndex(z)
      let cell=cells.get(key)
      if(!cell)cells.set(key,cell={first:0,end:0,x0:x,x1:x,y0:y,y1:y,z0:z,z1:z,pad:0})
      cell.end+=step
    }
    let at=0
    for(const cell of cells.values()){
      const count=cell.end
      cell.first=cell.end=at
      at+=count
    }
    if(!geometry.boundingSphere)geometry.computeBoundingSphere()
    const sphere=geometry.boundingSphere!,extent=sphere.radius+sphere.center.length()
    const buf=this.data,m=new Matrix4()
    for(let j=0;j<seeds.length;j++){
      if((j&255)===0)yield
      const {x,y,z,c,s,sy,color}=seeds[j]
      if(shadow)shadow(compose(m,x,y,z,c,s,sy))
      const cell=cells.get(plotIndex(x)+128*plotIndex(z))!
      const i=cell.end
      cell.end+=step
      let tint=colorIds.get(color)
      if(tint===undefined){
        tint=this.colors.length
        colorIds.set(color,tint)
        this.colors.push(new Color(color))
      }
      buf[i]=x;buf[i+1]=z;buf[i+2]=y;buf[i+3]=c;buf[i+4]=s;buf[i+5]=sy;buf[i+6]=tint
      cell.x0=Math.min(cell.x0,x);cell.x1=Math.max(cell.x1,x)
      cell.y0=Math.min(cell.y0,y);cell.y1=Math.max(cell.y1,y)
      cell.z0=Math.min(cell.z0,z);cell.z1=Math.max(cell.z1,z)
      cell.pad=Math.max(cell.pad,Math.max(Math.sqrt(c*c+s*s),Math.abs(sy))*extent+.002)
    }
  }
  // 회전된 수관 전체를 포함하는 외곽을 검사한 뒤 개별 수목은 기존 구 검사로 판정한다.
  bounds(cell:Plot,box:Box3){
    const r=cell.pad
    box.min.set(cell.x0-r,cell.y0-r,cell.z0-r)
    box.max.set(cell.x1+r,cell.y1+r,cell.z1+r)
    return box
  }
  matrix(i:number,m:Matrix4){
    const p=this.data
    return compose(m,p[i],p[i+2],p[i+1],p[i+3],p[i+4],p[i+5])
  }
}

// 이전 프레임과 같은 순서의 나무는 행렬·색 버퍼를 다시 올리지 않는다.
function mark(attr:InstancedBufferAttribute,first:number,end:number){
  let lo=first*attr.itemSize,hi=end*attr.itemSize
  for(const range of attr.updateRanges){
    lo=Math.min(lo,range.start)
    hi=Math.max(hi,range.start+range.count)
  }
  attr.clearUpdateRanges()
  attr.addUpdateRange(lo,hi-lo)
  attr.needsUpdate=true
}

/** 원경·검수용 최대 버퍼를 미리 예약하지 않고, 실제 보이는 개수가 늘 때만 두 배로 키운다. */
export class PlantWindow {
  readonly mesh:InstancedMesh
  readonly cells:PlantCells
  readonly limit:number
  private selected:Uint32Array
  private readonly transform=new Matrix4()
  private first=Infinity
  private end=0
  count=0
  constructor(geometry:BufferGeometry,material:Material,cells:PlantCells,limit:number){
    this.cells=cells;this.limit=limit
    const n=Math.min(limit,32)
    this.selected=new Uint32Array(n)
    const mesh=this.mesh=new InstancedMesh(geometry,material,n)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.setColorAt(0,cells.colors[0])
    mesh.instanceColor!.setUsage(DynamicDrawUsage)
    mesh.frustumCulled=false
    mesh.visible=false
    mesh.count=0
  }
  add(i:number){
    if(this.count>=this.limit)return
    const n=this.count++
    if(n===this.selected.length){
      const next=new Uint32Array(Math.min(n*2,this.limit))
      next.set(this.selected)
      this.selected=next
    }
    if(this.selected[n]===i+1)return
    this.selected[n]=i+1
    this.first=Math.min(this.first,n)
    this.end=n+1
  }
  upload(){
    const mesh=this.mesh,n=this.count
    mesh.count=n;mesh.visible=n>0
    this.count=0
    if(this.first>=this.end)return
    if(n>mesh.instanceMatrix.count){
      // 기존 인스턴스 버퍼만 반납한다. 메시, 계절 색상 대상 지오메트리, 바람 재질은 유지한다.
      mesh.dispose()
      const size=this.selected.length
      mesh.instanceMatrix=new InstancedBufferAttribute(new Float32Array(size*16),16).setUsage(DynamicDrawUsage)
      mesh.instanceColor=new InstancedBufferAttribute(new Float32Array(size*3),3).setUsage(DynamicDrawUsage)
      this.first=0;this.end=n
    }
    const {data,colors}=this.cells
    for(let j=this.first;j<this.end;j++){
      const i=this.selected[j]-1
      mesh.setMatrixAt(j,this.cells.matrix(i,this.transform))
      mesh.setColorAt(j,colors[data[i+6]])
    }
    mark(mesh.instanceMatrix,this.first,this.end)
    mark(mesh.instanceColor!,this.first,this.end)
    this.first=Infinity;this.end=0
  }
}
