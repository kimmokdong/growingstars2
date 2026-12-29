import { skinMaterial } from './finish.ts'
import { Bone, BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Group, Matrix4,
  Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3 } from 'three'

export type XYZ = [number, number, number]
type Row = [y:number, rx:number, rz:number, z?:number, x?:number, light?:number]
const tau = Math.PI * 2
const palette = new Map<string,Color>()
export function tint(c:string) {
  let color = palette.get(c)
  if (!color) { color = new Color(c); palette.set(c,color) }
  return color
}
export function tone(c:string, factor:number) {
  return '#' + tint(c).clone().multiplyScalar(factor).getHexString()
}
export function mixTone(c:string, b:string, t:number) {
  return '#' + tint(c).clone().lerp(tint(b),t).getHexString()
}

// 동일한 스킨 안에서 표면별로 빛, 원단의 짜임과 결의 방향만 달리한다.
export const CLOTH=0, SKIN=1, INK=2, HAIR=3, METAL=4, EYE=5, RIB=6, CANVAS=7, HARD=8
export type Brush=(u:number,v:number)=>[number,number,number,number]
export type Point = (u:number, v:number)=>XYZ
type Fill = string | ((u:number,v:number)=>string)
type DynamicPart = {start:number; nx:number; ny:number; sample:Point; layer:number; brush?:Brush}

// 원본 GS2 실험판의 단면 조립 방식에 연속 곡면과 부분 정점 갱신을 추가했다.
export class Tailor {
  readonly root=new Group()
  private positions:number[]=[]
  private rgb:number[]=[]
  private brush:number[]=[]
  private seams:number[]=[]
  private joints:number[]=[]
  private triangles:number[]=[]
  private weights:number[]=[]
  private finishType:number[]=[]
  private bones:Bone[]=[]
  private active=0
  private patches:DynamicPart[]=[]
  material=CLOTH
  readonly low:boolean
  readonly studio:boolean
  constructor(low:boolean,studio=false) { this.low=low; this.studio=studio }
  get indexCount(){return this.triangles.length}
  joint(name:string,parent?:Bone,x=0,y=0,z=0){
    const b=new Bone()
    b.name=name
    b.position.set(x,y,z)
    if(parent)parent.add(b)
    this.bones.push(b)
    this.active=this.bones.length-1
    return b
  }
  at(b:Bone){this.active=this.bones.indexOf(b)}
  // 부모와 항상 함께 움직이는 장식은 제작할 때만 좌표를 옮긴다.
  fixedPart([x,y,z]:XYZ,yaw:number,draw:()=>void){
    const start=this.positions.length,c=Math.cos(yaw),s=Math.sin(yaw)
    draw()
    for(let i=start;i<this.positions.length;i+=3){
      const a=this.positions[i],b=this.positions[i+2]
      this.positions[i]=x+c*a+s*b
      this.positions[i+1]+=y
      this.positions[i+2]=z-s*a+c*b
    }
  }
  // 장식을 붙일 방향의 실제 머리카락 표면을 찾는다. 손이나 표정의 정점은 제외한다.
  hairRadius(angle:number,height:number){
    const dx=Math.sin(angle),dz=Math.cos(angle)
    let radius=0
    for(let i=0;i<this.finishType.length;i++){
      if(this.finishType[i]!==HAIR||this.joints[i*4]!==this.active)continue
      const x=this.positions[i*3],y=this.positions[i*3+1],z=this.positions[i*3+2]+.067
      const side=x*dz-z*dx
      const score=x*dx+z*dz-2*side*side-2.25*Math.abs(y-height)
      if(score>radius)radius=score
    }
    return radius
  }
  private vertex(x:number,y:number,z:number,c:string,light=1){
    const col=tint(c)
    const i=this.positions.length/3
    this.positions.push(x,y,z)
    this.rgb.push(col.r*light,col.g*light,col.b*light)
    this.brush.push(0,0,0,0)
    this.finishType.push(this.material)
    this.joints.push(this.active,0,0,0)
    this.weights.push(1,0,0,0)
    return i
  }
  private copy(start:number,n:number){
    const offset=this.positions.length/3
    for(let p=start;p<start+n;p++){
      const i=p*3
      this.positions.push(this.positions[i],this.positions[i+1],this.positions[i+2])
      this.rgb.push(this.rgb[i],this.rgb[i+1],this.rgb[i+2])
      this.brush.push(this.brush[p*4],this.brush[p*4+1],this.brush[p*4+2],this.brush[p*4+3])
      this.finishType.push(this.material)
      this.joints.push(this.active,0,0,0)
      this.weights.push(1,0,0,0)
    }
    return offset
  }
  private face(a:number,b:number,c:number,flat:boolean){
    if(!flat){this.triangles.push(a,b,c);return}
    for(const p of [a,b,c])this.triangles.push(this.copy(p,1))
  }
  // u는 왼쪽→오른쪽, v는 아래→위. 표정은 움직이는 면의 정점 범위만 다시 쓴다.
  surface(fill:Fill, nx:number, ny:number, sample:Point, layer=0, brush?:Brush) {
    const start=this.positions.length/3
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++) {
      const u=x/nx,v=y/ny
      const p=sample(u,v)
      const i=this.vertex(p[0],p[1],p[2],typeof fill==='string'?fill:fill(u,v))
      if(brush){
        const [a,b,k,t]=brush(u,v)
        this.brush[i*4]=a;this.brush[i*4+1]=b;this.brush[i*4+2]=k;this.brush[i*4+3]=t
      }
      if(x===nx||y===ny){
        const seam=(j:number)=>{
          const k=j*3,l=i*3
          if(Math.abs(this.positions[k]-this.positions[l])+Math.abs(this.positions[k+1]-this.positions[l+1])+
            Math.abs(this.positions[k+2]-this.positions[l+2])<1e-6)this.seams.push(j,i)
        }
        if(x===nx)seam(i-nx)
        if(y===ny)seam(i-(nx+1)*ny)
      }
      if(x&&y) this.triangles.push(i-nx-2,i-nx-1,i-1,i-1,i-nx-1,i)
    }
    if(layer) this.patches.push({start,nx,ny,sample,layer,brush})
  }
  private close(start: number, n: number, rows: number, flat: boolean, cap: boolean) {
    // 단면 끝은 평면이므로 같은 면의 삼각형끼리 정점과 법선을 공유할 수 있다.
    const separate=cap&&(flat||this.studio)
    const bottom=separate?this.copy(start,n):start
    const last=start+(rows-1)*n
    const top=separate?this.copy(last,n):last
    for (let j = 0; j < n; j++) {
      const k = (j + 1) % n
      for (let i = 1; i < rows; i++) {
        const t = start + (i - 1) * n
        this.face(t + j, t + k, t + j + n, flat)
        this.face(t + k, t + k + n, t + j + n, flat)
      }
      if (cap && j > 0 && j < n - 1) {
        this.triangles.push(bottom,bottom+k,bottom+j,top,top+j,top+k)
      }
    }
  }

  // y축을 따라 움직이는 단면. power<1은 신발 밑창과 가방처럼 각이 둥근 모서리다.
  rows(c: string, data: Row[], n = this.low ? 6 : 10, power = 1, flat = false) {
    if (this.low) n = Math.min(n, n>=9?8:6)
    const start = this.positions.length / 3
    for (const [y, rx, rz, z = 0, x = 0, light = 1] of data) {
      for (let j = 0; j < n; j++) {
        const angle = (j + .5) * tau / n
        const u = Math.sin(angle), v = Math.cos(angle)
        const dx = power === 1 ? u : Math.sign(u) * Math.abs(u) ** power
        const dz = power === 1 ? v : Math.sign(v) * Math.abs(v) ** power
        this.vertex(x + rx * dx, y, z + rz * dz, c, light)
      }
    }
    this.close(start, n, data.length, flat, true)
  }

  oval(c: string, p: XYZ, rad: XYZ, n = this.low ? 5 : 8, steps = this.low ? 3 : 5, flat = false) {
    const [x,y,z] = p, [rx,ry,rz] = rad
    const rows: Row[] = []
    for (let i = 0; i < steps; i++) {
      const a = Math.PI * ((i + .3) / (steps - .4) - .5)
      rows.push([y + ry * Math.sin(a), rx * Math.cos(a), rz * Math.cos(a), z, x, .94 + Math.sin(a) * .07])
    }
    this.rows(c, rows, n, 1, flat)
  }

  link(c: string, a: XYZ, b: XYZ, r: number, end = r, n = 6, flat = false) {
    if (this.low) n = Math.min(n,4)
    const dir = new Vector3(b[0]-a[0], b[1]-a[1], b[2]-a[2]).normalize()
    const side = Math.abs(dir.y) < .95 ? new Vector3(0,1,0) : new Vector3(1,0,0)
    const right = new Vector3().crossVectors(dir, side).normalize()
    side.crossVectors(right, dir)
    const start = this.positions.length / 3
    for (const p of [a,b]) {
      const radius = p === a ? r : end
      for (let j = 0; j < n; j++) {
        const t = tau * j / n
        const u = radius * Math.cos(t), v = radius * Math.sin(t)
        this.vertex(p[0]+u*side.x+v*right.x,p[1]+u*side.y+v*right.y,p[2]+u*side.z+v*right.z,c)
      }
    }
    this.close(start,n,2,flat,Math.max(r,end)>.002)
  }

  // 굵기가 변하고 휘는 머리카락과 천 주름. 앞쪽으로 둥글게 솟은 가운데 능선을 낸다.
  lock(c: string, pts: XYZ[], widths: number[], depth: number, axis: XYZ, flat = false) {
    const start = this.positions.length / 3
    const cross = new Vector3(...axis).normalize()
    const n = this.low ? 4 : flat ? 5 : this.studio ? 10 : 6
    for (let i = 0; i < pts.length; i++) {
      const at = pts[i], a = pts[Math.max(0,i-1)], b = pts[Math.min(pts.length-1,i+1)]
      const d = new Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()
      const right = new Vector3().crossVectors(d,cross).normalize()
      const normal = new Vector3().crossVectors(right,d)
      for (let j = 0; j < n; j++) {
        const u = Math.cos(tau*j/n) * widths[i] * depth
        const v = Math.sin(tau*j/n) * widths[i]
        const along=i/(pts.length-1)
        let light=1.12-.23*along
        if(this.material===HAIR) {
          const facing=Math.max(0,Math.cos(tau*j/n))
          const accent=Math.exp(-(((along-.351-.058*facing)/.112)**2))*facing
          light=(.672+.466*facing)*(1.11-.291*along)+.389*accent
        }
        const id=this.vertex(at[0]+right.x*v+normal.x*u,at[1]+right.y*v+normal.y*u,at[2]+right.z*v+normal.z*u,c,light)
        if(this.material===HAIR&&!this.low){
          const ring=Math.max(0,Math.cos(tau*j/n+.217))
          const gleam=Math.exp(-(((along-.417-.038*ring)/.079)**2))*ring**5
          this.rgb[id*3]+=.026*gleam
          this.rgb[id*3+1]+=.029*gleam
          this.rgb[id*3+2]+=.039*gleam
        }
      }
    }
    this.close(start,n,pts.length,flat,true)
  }

  star(c: string, x: number, y: number, z: number, size: number, side: 1|-1, aspect=1) {
    const center = this.vertex(x,y,z+side*size*.19,c,1.28)
    for (let j = 0; j < 10; j++) {
      const t = j * Math.PI / 5
      const r = size * (j%2 === 0 ? 1 : .49)
      this.vertex(x-side*r*Math.sin(t),y+r*Math.cos(t)*aspect,z,c)
    }
    for (let j = 0; j < 10; j++) this.face(center,center+1+j,center+1+(j+1)%10,true)
  }


  finish(){
    const geo=new BufferGeometry()
    const pos=new Float32BufferAttribute(this.positions,3)
    const brush=new Float32BufferAttribute(this.brush,4)
    if(this.patches.some(p=>p.brush))brush.setUsage(DynamicDrawUsage)
    geo.setAttribute('brush',brush)
    if(this.patches.length) pos.setUsage(DynamicDrawUsage)
    geo.setAttribute('position',pos)
    geo.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    geo.setAttribute('finishType',new Float32BufferAttribute(this.finishType,1))
    geo.setAttribute('skinIndex',new Uint16BufferAttribute(this.joints,4))
    geo.setAttribute('skinWeight',new Float32BufferAttribute(this.weights,4))
    geo.setIndex(this.triangles)
    geo.computeVertexNormals()
    // 같은 위치에서 텍스처 경계만 나뉜 정점은 평균 법선을 공유한다.
    const normals=geo.attributes.normal,norm=new Vector3(),other=new Vector3()
    for(let i=0;i<this.seams.length;i+=2){
      const a=this.seams[i],b=this.seams[i+1]
      norm.fromBufferAttribute(normals,a).add(other.fromBufferAttribute(normals,b)).normalize()
      normals.setXYZ(a,norm.x,norm.y,norm.z)
      normals.setXYZ(b,norm.x,norm.y,norm.z)
    }
    const mesh=new SkinnedMesh(geo,skinMaterial(this.studio&&!this.low))
    mesh.name='운정초 학생'
    mesh.castShadow=true
    mesh.receiveShadow=false
    mesh.add(this.bones[0])
    mesh.bind(new Skeleton(this.bones,this.bones.map(()=>new Matrix4())),new Matrix4())
    mesh.boundingSphere=new Sphere(new Vector3(0,.74,0),1.93)
    const patches=this.patches,root=this.root
    root.add(mesh)
    this.positions=this.rgb=this.finishType=this.joints=this.weights=this.triangles=this.seams=this.brush=[]
    let disposed=false
    function change(layer:number) {
      if(!layer || disposed) return
      let first=Infinity,last=0,brushStart=Infinity,brushEnd=0
      for(const part of patches) {
        if(!(layer&part.layer)) continue
        const {start,nx,ny,sample}=part
        first=Math.min(first,start)
        let i=start
        for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++) {
          const p=sample(x/nx,y/ny)
          if(part.brush){
            const uv=part.brush(x/nx,y/ny)
            brush.setXYZW(i,uv[0],uv[1],uv[2],uv[3])
            brushStart=Math.min(brushStart,i)
            brushEnd=Math.max(brushEnd,i+1)
          }
          pos.setXYZ(i++,p[0],p[1],p[2])
        }
        last=Math.max(last,i)
      }
      if(last<=first)return
      // 그리기 전에 여러 번 갱신해도 누락되지 않도록 기존 갱신 범위를 합친다.
      for(const prev of pos.updateRanges){first=Math.min(first,prev.start/3);last=Math.max(last,(prev.start+prev.count)/3)}
      pos.clearUpdateRanges()
      pos.addUpdateRange(first*3,(last-first)*3)
      pos.needsUpdate=true
      if(brushEnd>brushStart){
        for(const prev of brush.updateRanges){
          brushStart=Math.min(brushStart,prev.start/4)
          brushEnd=Math.max(brushEnd,(prev.start+prev.count)/4)
        }
        brush.clearUpdateRanges()
        brush.addUpdateRange(brushStart*4,(brushEnd-brushStart)*4)
        brush.needsUpdate=true
      }
    }
    function dispose(){
      if(disposed)return
      disposed=true
      root.removeFromParent()
      mesh.skeleton.dispose()
      geo.dispose()
      root.clear()
    }
    return {root,change,dispose,draw:(count:number)=>geo.setDrawRange(0,count)}
  }
}
