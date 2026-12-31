import * as cloth from './weave.ts'
import bobContact from './bobContact.json' with {type:'json'}
import { skinMaterial } from './finish.ts'
import { Bone, BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Group, Int8BufferAttribute, Matrix4,
  Quaternion, Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3 } from 'three'

export type XYZ = [number, number, number]
// 관자놀이의 앞쪽은 그대로 둔다. 귀 뒤부터 완만히 깊이를 줄이고
// 목덜미와 정수리에서는 변화량을 줄여 후두부 윤곽에 납작한 면이 생기지 않게 한다.
export function headDepth(y:number,z:number){
  const behind=Math.max(0,.19-z)
  const occiput=.306+.026*Math.exp(-(((y-.46)/.34)**2))+.078/(1+Math.exp(21*(y-.352)))
  return z+occiput*behind*behind/(behind+.263)
}
// 눈썹과 귀 위에서부터만 높이를 줄인다. 앞쪽은 둥글게 남기고 뒤쪽을 더 많이
// 낮춘다. 정수리의 좁은 구간만 앞으로 옮겨서 이마와 목덜미 깊이는 바뀌지 않는다.
function crown(y:number,z:number){
  const h=Math.max(0,y-.555),u=Math.min(1,h/.16)
  const t=Math.min(1,h/.46),rise=t*t*(3-2*t)
  const lift=.048*z*rise*(1-.74*z*z)
  return [y-.282*(h-.08*u)*u+lift,z+.044*rise**3]
}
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
type SoftEdge = {radius:number; amount:(y:number,z:number)=>number}
type BlendBand={pivot:Bone;lap?:(x:number,z:number)=>number; vertices:{i:number;weight:number;point:Vector3;normal:Vector3}[]}

// 원본 GS2 실험판의 단면 조립 방식에 연속 곡면과 부분 정점 갱신을 추가했다.
export class Tailor {
  readonly root=new Group()
  private positions:number[]=[]
  private rgb:number[]=[]
  private brush:number[]=[]
  private seams:number[]=[]
  private looseHair:XYZ[]=[]
  private combs:{start:number;nx:number;ny:number}[]=[]
  private softEdges:(SoftEdge & {start:number;nx:number;ny:number})[]=[]
  private joints:number[]=[]
  private triangles:number[]=[]
  private weights:number[]=[]
  private finishType:number[]=[]
  private bones:Bone[]=[]
  private active=0
  private patches:DynamicPart[]=[]
  private bands:BlendBand[]=[]
  material=CLOTH
  readonly low:boolean
  readonly studio:boolean
  constructor(low:boolean,studio=false) { this.low=low; this.studio=studio }
  get indexCount(){return this.triangles.length}
  get vertexCount(){return this.positions.length/3}
  joint(name:string,parent?:Bone|Group,x=0,y=0,z=0){
    const b=new Bone()
    b.name=name
    b.position.set(x,y,z)
    if(parent)parent.add(b)
    this.bones.push(b)
    this.active=this.bones.length-1
    return b
  }
  at(b:Bone){this.active=this.bones.indexOf(b)}
  // 단추와 봉제선도 소매의 옷본과 함께 움직이도록 같은 좌표 변환을 적용한다.
  fit(start:number,shape:(x:number,y:number,z:number)=>XYZ){
    const p=this.positions
    for(let k=start*3;k<p.length;k+=3){
      const [x,y,z]=shape(p[k],p[k+1],p[k+2])
      p[k]=x;p[k+1]=y;p[k+2]=z
    }
  }
  joinEdges(a:number,b:number,n:number){
    for(let j=0;j<=n;j++)this.seams.push(a+j,b+j)
  }
  // 각 본의 원점이 다른 팔·다리는 접히는 띠만 관절 중심으로 옮겨 회전을 섞는다.
  // 부모 쪽은 양수, 자식 쪽은 음수로 기록한다. 경계에서 양쪽 회전은 정확히 절반이다.
  bend(start:number,pivot:Bone,weight:(x:number,y:number,z:number)=>number,lap?:BlendBand['lap']){
    const index=this.bones.indexOf(pivot),parent=this.bones.indexOf(pivot.parent as Bone)
    const vertices:BlendBand['vertices']=[]
    for(let i=start;i<this.vertexCount;i++){
      const joint=this.joints[i*4]
      if(joint!==index&&joint!==parent)continue
      const point=new Vector3().fromArray(this.positions,i*3)
      if(joint===parent)point.sub(pivot.position)
      const w=weight(point.x,point.y,point.z)
      if(w>0)vertices.push({i,weight:joint===index?-w:w,point,normal:new Vector3()})
    }
    if(vertices.length)this.bands.push({pivot,vertices,lap})
  }
  // 두피를 빗은 뒤에 안쪽 다발과 가는 띠 양 끝을 함께 맞춘다. 핀과 별도 관절에는 적용하지 않는다.
  dressHair(head:Bone,fit:(x:number,y:number,z:number)=>XYZ,collar?:Bone,
    shade?:(x:number,y:number,z:number)=>number,bendStart=.163){
    const joint=this.bones.indexOf(head),p=this.positions
    const anchor=collar?this.bones.indexOf(collar):-1
    for(let i=0;i<this.finishType.length;i++){
      if(this.finishType[i]!==HAIR||this.joints[4*i]!==joint)continue
      const k=i*3,[x,y,z]=fit(p[k],p[k+1],p[k+2])
      p[k]=x;p[k+1]=y;p[k+2]=z
      if(shade){
        const light=shade(x,y,z)
        this.rgb[k]*=light;this.rgb[k+1]*=light;this.rgb[k+2]*=light
      }
      if(anchor>=0&&y<.306){
        // 단발은 두상에 붙인다. 목 아래의 짧은 끝단에서만 옷깃 움직임을 섞는다.
        const u=Math.max(0,Math.min(1,(y+.012)/(bendStart+.012)))
        const w=u*u*(3-2*u)
        this.joints[4*i+1]=anchor
        this.weights[4*i]=w;this.weights[4*i+1]=1-w
      }
    }
  }
  // 정지 위치가 같은 머리·옷깃·머리끝 중 이웃한 두 관절만 섞어 어깨를 고정한다.
  hairRoots(collar:Bone,head:Bone,ends:Bone,fit:(x:number,y:number,z:number,i:number)=>[number,number,number?,number?,number?]){
    const from=this.bones.indexOf(collar),to=this.bones.indexOf(head),tip=this.bones.indexOf(ends)
    const p=this.positions,origin=collar.position,scale=collar.scale
    for(let i=0;i<this.finishType.length;i++){
      if(this.joints[i*4]!==tip)continue
      const k=i*3,x=p[k],y=p[k+1]
      const [depth,fall,lift=y,loose,width=x]=fit(x,y,p[k+2],i)
      if(loose!==undefined)this.looseHair.push([i,(y-origin.y)/scale.y,(loose-origin.z)/scale.z])
      p[k]=(width-origin.x)/scale.x
      p[k+1]=(lift-origin.y)/scale.y
      p[k+2]=(depth-origin.z)/scale.z
      if(fall>0){
        this.joints[i*4+1]=from
        this.weights[i*4]=fall
        this.weights[i*4+1]=1-fall
      }else{
        // 목덜미 위에서 고개가 젖혀질 때도 뒤통수 아래에 접힌 선이 생기지 않게 넓게 분산한다.
        const u=Math.max(0,Math.min(1,(y-.471)/.319)),w=u*u*(3-2*u)
        this.joints[i*4]=from
        this.joints[i*4+1]=to
        this.weights[i*4]=1-w
        this.weights[i*4+1]=w
      }
    }
  }
  // 뒤통수, 귓바퀴, 두피, 모발을 함께 맞춘 다음 법선과 모발의 진행 방향을 구한다.
  fitHead(head:Bone){
    const joint=this.bones.indexOf(head),p=this.positions
    for(let i=0;i<this.finishType.length;i++){
      const main=this.joints[4*i]===joint
      if(!main&&this.joints[4*i+1]!==joint)continue
      const k=i*3,y=p[k+1],z=p[k+2]
      // 턱과 목은 이미 보정된 후두부에서 옷깃까지 이었다. 귓바퀴는 여기서 맞춘다.
      const skin=this.finishType[i]===SKIN&&this.brush[4*i+2]===1
      const depth=main&&!skin&&z<.19?headDepth(y,z):z
      p[k+2]=depth
      if(y<=.555)continue
      const [height,forward]=crown(y,depth)
      p[k+1]=height;p[k+2]=forward
    }
    // 모자와 머리핀은 고정부만 이동한다. 묶음은 매듭에서만 높이를 바꾸고
    // 어깨와 가방을 비껴가는 끝 쪽은 기존 위치와 관절 중심을 유지한다.
    for(const child of this.bones){
      if(child.parent!==head)continue
      const pos=child.position,[y,z]=crown(pos.y,pos.z)
      if(child.name!=='묶음머리'){pos.set(pos.x,y,z);continue}
      const id=this.bones.indexOf(child)
      for(let i=0;i<this.finishType.length;i++){
        if(this.joints[4*i]!==id)continue
        const v=Math.min(1,Math.max(0,(p[3*i+1]+.32)/.26))
        p[3*i+1]+=(y-pos.y)*v*v*(3-2*v)
      }
    }
  }
  // 머리 모양마다 이마와 뒷목의 그늘을 한 번만 계산한다. 두피와 머리칼은 같은 본을 따라가므로
  // 별도 그림자 지도 없이 학생증·교실의 축소 모델에서도 귀 위와 가르마의 밝기가 달라진다.
  fringeShade(head:Bone,cut:number,hood:boolean){
    // 확대할 때만 얼굴·모발·핀을 채운 뒤 잔머리를 섞는다. 반투명 가닥이 깊이 버퍼를
    // 먼저 쓰면 그 뒤가 뚫린다. 손도구의 표시 범위를 유지하기 위해 머리까지만 정렬한다.
    if(this.studio&&!this.low){
      const strands:number[]=[],tri=this.triangles
      let n=0
      for(let j=0;j<tri.length;j+=3){
        const i=tri[j]
        if(this.finishType[i]===HAIR&&this.brush[4*i+2]>=3){
          strands.push(i,tri[j+1],tri[j+2])
        }else{
          tri[n++]=i;tri[n++]=tri[j+1];tri[n++]=tri[j+2]
        }
      }
      for(const i of strands)tri[n++]=i
    }
    const joint=this.bones.indexOf(head),p=this.positions,shadow=new Float32Array(33).fill(.91)
    const nape=new Float32Array(33).fill(.59)
    // 단발을 바꿔도 얼굴·목 정점의 색과 브러시 값은 유지한다.
    // 8차의 이마·목덜미 접촉 음영을 x=-.8부터 .05 간격으로 구운 표다.
    if(cut===3||cut===9){
      const contact=bobContact[cut][this.low?'lite':this.studio?'studio':'world']
      shadow.set(hood?contact.hoodFringe:contact.fringe)
      nape.set(hood?contact.hood:contact.nape)
    }else for(let i=0;i<this.finishType.length;i++){
      if(this.finishType[i]!==HAIR||this.joints[4*i]!==joint)continue
      const x=p[i*3],y=p[i*3+1],z=p[i*3+2]
      if(y>.87||Math.abs(x)>.97)continue
      const rear=z<.064&&y<.59&&this.brush[i*4+2]===1
      if(!rear&&z<.705-.385*x*x)continue
      const edge=rear?nape:shadow
      const column=x*20+16
      for(let j=Math.max(0,Math.ceil(column-5));j<=Math.min(32,column+5);j++){
        const dx=(column-j)*.05
        const thin=this.brush[i*4+2]>=3
        edge[j]=Math.min(edge[j],y+dx*dx*(rear?4.9:7.1)+(!rear&&thin?.017:0))
      }
    }
    for(let i=0;i<this.finishType.length;i++){
      if(this.finishType[i]!==SKIN||this.joints[i*4]!==joint)continue
      const k=i*3,u=Math.max(0,Math.min(31.999,p[k]*20+16)),j=Math.floor(u)
      if(this.brush[i*4+2]===1)this.brush[i*4]=shadow[j]+(shadow[j+1]-shadow[j])*(u-j)
      if(p[k+2]>.19||p[k+1]<0)continue
      const hem=nape[j]+(nape[j+1]-nape[j])*(u-j)
      const gap=Math.max(0,hem-p[k+1])
      const shade=.257*Math.exp(-((gap/.097)**2))*Math.min(1,(.19-p[k+2])*3.68)
      this.rgb[k]*=1-shade*.78
      this.rgb[k+1]*=1-shade
      this.rgb[k+2]*=1-shade*.916
    }
  }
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
  surface(fill:Fill, nx:number, ny:number, sample:Point, layer=0, brush?:Brush,
    blend?:{bone:Bone;weight:(u:number,v:number)=>number;soften?:SoftEdge}) {
    const start=this.positions.length/3
    const anchor=blend?this.bones.indexOf(blend.bone):0
    if(blend?.soften)this.softEdges.push({start,nx,ny,...blend.soften})
    if(this.material===HAIR&&brush)this.combs.push({start,nx,ny})
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++) {
      const u=x/nx,v=y/ny
      const p=sample(u,v)
      const i=this.vertex(p[0],p[1],p[2],typeof fill==='string'?fill:fill(u,v))
      if(blend){
        const w=blend.weight(u,v)
        this.joints[i*4+1]=anchor
        this.weights[i*4]=1-w
        this.weights[i*4+1]=w
      }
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
      if(x&&y){
        this.triangles.push(i-nx-2,i-nx-1,i-1,i-1,i-nx-1,i)
        // 한쪽 무릎을 굽히면 반대편 치마의 안쪽도 보인다. 같은 점을 역순으로 잇고
        // 양면의 법선은 자세 갱신 시 주름 방향으로 한 번만 구한다.
        if(layer===4)this.triangles.push(i-nx-2,i-1,i-nx-1,i-1,i,i-nx-1)
      }
    }
    if(layer) this.patches.push({start,nx,ny,sample,layer,brush})
  }
  // 신발·가방의 둥근 모서리도 단면의 실제 호 길이로 펼친다. 닫히는 한 열만
  // UV가 달라서 복제하고 법선은 공유한다. 면 수와 기존 관절 인덱스는 그대로다.
  private unroll(start:number,n:number,rows:number,fabric:number){
    const p=this.positions,b=this.brush
    const dist=(a:number,c:number)=>Math.hypot(p[3*a]-p[3*c],p[3*a+1]-p[3*c+1],p[3*a+2]-p[3*c+2])
    const ref=start+Math.floor(rows/2)*n,arc=[0]
    for(let j=0;j<n;j++)arc.push(arc[j]+dist(ref+j,ref+(j+1)%n))
    let v=0
    const split=this.vertexCount
    for(let i=0;i<rows;i++){
      const first=start+i*n,last=this.copy(first,1)
      this.seams.push(first,last)
      if(i)v+=(dist(first,first-n)+dist(first+(n>>1),first+(n>>1)-n))*.5
      for(let j=0;j<=n;j++){
        const k=4*(j===n?last:first+j)
        b[k]=arc[j]-.5*arc[n];b[k+1]=v;b[k+2]=fabric;b[k+3]=i/(rows-1)
      }
    }
    for(let k=this.triangles.length-6*(rows-1);k<this.triangles.length;k++){
      const d=this.triangles[k]-start
      if(d%n===0)this.triangles[k]=split+d/n
    }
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
  rows(c: string, data: Row[], n = this.low ? 6 : 10, power = 1, flat = false,
    fabric=this.material===RIB?3:this.material===CANVAS?cloth.canvas:this.material===CLOTH?cloth.cotton:0) {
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
    if(fabric&&!flat)this.unroll(start,n,data.length,fabric)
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
    if (this.low) n = Math.min(n,3)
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
    this.close(start,n,2,flat,Math.max(r,end)>(this.low?.016:.002))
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
    if(!flat&&(this.material===CANVAS||this.material===CLOTH))
      this.unroll(start,n,pts.length,this.material===CANVAS?cloth.strap:cloth.cord)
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
    // 머릿결의 V축을 따라 앞뒤 점의 차분을 저장한다. 삼각형의 경사와 무관하게
    // 가닥이 돌아가는 방향으로 한 줄의 광택이 이어진다. 정점당 부호 있는 세 바이트.
    const flow=new Int8BufferAttribute(new Int8Array(this.positions.length),3,true)
    const tangent=new Vector3(),from=new Vector3()
    for(const {start,nx,ny} of this.combs){
      const stride=nx+1
      for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
        const i=start+x+y*stride
        tangent.fromBufferAttribute(pos,y<ny?i+stride:i)
          .sub(from.fromBufferAttribute(pos,y?i-stride:i)).normalize()
        flow.setXYZ(i,tangent.x,tangent.y,tangent.z)
      }
    }
    // 치마는 brush에 안감 색을 보관하므로 쓰지 않는 결 방향 두 채널에 재단 좌표를 둔다.
    for(const {start,nx,ny,layer} of this.patches)if(layer===4){
      for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++)
        flow.setXYZ(start+x+y*(nx+1),2*x/nx-1,2*y/ny-1,0)
    }
    geo.setAttribute('hairFlow',flow)
    const locks=this.combs
    this.combs=[]
    geo.setAttribute('color',new Float32BufferAttribute(this.rgb,3))
    geo.setAttribute('finishType',new Float32BufferAttribute(this.finishType,1))
    geo.setAttribute('skinIndex',new Uint16BufferAttribute(this.joints,4))
    geo.setAttribute('skinWeight',new Float32BufferAttribute(this.weights,4))
    geo.setIndex(this.triangles)
    geo.computeVertexNormals()
    // 같은 위치에서 텍스처 경계만 나뉜 정점은 평균 법선을 공유한다.
    const normals=geo.attributes.normal as Float32BufferAttribute,norm=new Vector3(),other=new Vector3()
    for(let i=0;i<this.seams.length;i+=2){
      const a=this.seams[i],b=this.seams[i+1]
      norm.fromBufferAttribute(normals,a).add(other.fromBufferAttribute(normals,b)).normalize()
      normals.setXYZ(a,norm.x,norm.y,norm.z)
      normals.setXYZ(b,norm.x,norm.y,norm.z)
    }
    // 피부 굴곡의 조밀한 단면에서 넓은 단면으로 넘어갈 때만 빛의 방향을 나눈다.
    // 모양과 관절 무게는 그대로 두고, 다른 부위로 번지지 않게 같은 열만 읽는다.
    for(const {start,nx,ny,radius,amount} of this.softEdges){
      const stride=nx+1,end=stride*(ny+1)
      const src=normals.array.slice(start*3,(start+end)*3)
      for(let i=0;i<end;i++){
        const j=start+i,mix=amount(pos.getY(j),pos.getZ(j))
        if(!mix)continue
        other.set(0,0,0)
        for(let k=-radius;k<=radius;k++){
          const q=i+k*stride
          if(q<0||q>=end)continue
          other.addScaledVector(norm.fromArray(src,3*q),radius+1-Math.abs(k))
        }
        norm.fromBufferAttribute(normals,j).lerp(other.normalize(),mix).normalize()
        normals.setXYZ(j,norm.x,norm.y,norm.z)
      }
    }
    this.softEdges=[]
    const bands=this.bands,rot=new Quaternion(),inverse=new Quaternion()
    for(const band of bands)for(const v of band.vertices)v.normal.fromBufferAttribute(normals,v.i)
    if(bands.length){
      pos.setUsage(DynamicDrawUsage)
      normals.setUsage(DynamicDrawUsage)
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
    // 원본 정점에서 매번 다시 계산한다. 표정 갱신과 별도로 작은 구간만 전송한다.
    function bend(){
      if(disposed)return
      for(const {pivot,vertices,lap} of bands){
        const q=pivot.quaternion,sign=q.w<0?-1:1
        if(lap)inverse.copy(q).invert()
        for(const {i,weight,point,normal} of vertices){
          const f=weight*sign
          rot.set(q.x*f,q.y*f,q.z*f,1-Math.abs(weight)*(1-Math.abs(q.w))).normalize()
          norm.copy(point).applyQuaternion(rot)
          if(lap){
            // 치마 위의 밑단은 골반에 남고, 허벅지가 올라온 높이만큼 앞섶이 접힌다.
            norm.applyQuaternion(q)
            const lift=lap(norm.x,norm.z)
            norm.y=Math.max(lift+.12*point.y,norm.y+lift*weight*weight)
            norm.applyQuaternion(inverse)
          }
          if(weight>0)norm.add(pivot.position)
          pos.setXYZ(i,norm.x,norm.y,norm.z)
          norm.copy(normal).applyQuaternion(rot)
          normals.setXYZ(i,norm.x,norm.y,norm.z)
        }
        const start=vertices[0].i*3,count=(vertices[vertices.length-1].i+1)*3-start
        for(const attr of [pos,normals]){
          if(!attr.updateRanges.some(r=>r.start<=start&&r.start+r.count>=start+count))
            attr.addUpdateRange(start,count)
          attr.needsUpdate=true
        }
      }
    }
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
        if(part.layer===4){
          // 치맛주름을 접으면 앞판의 법선도 허벅지 방향에 맞게 다시 계산한다.
          const stride=nx+1
          for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
            const k=start+y*stride+x
            tangent.fromBufferAttribute(pos,k+(x===nx?1-nx:1)).sub(from.fromBufferAttribute(pos,k+(x===0?nx-1:-1)))
            other.fromBufferAttribute(pos,k+(y===ny?0:stride)).sub(from.fromBufferAttribute(pos,k-(y===0?0:stride)))
            norm.crossVectors(tangent,other).normalize()
            normals.setXYZ(k,norm.x,norm.y,norm.z)
          }
          if(!normals.updateRanges.some(r=>r.start===start*3))normals.addUpdateRange(start*3,(i-start)*3)
          normals.needsUpdate=true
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
    // 가방을 의자에 걸거나 다시 멜 때만 등 쪽 머리의 두 번째 옷본으로 바꾼다.
    // 관절과 정점 수는 같고, 앞머리와 얼굴의 표정 갱신은 이 범위 밖에 있다.
    let drape:((seated:boolean)=>void)|undefined
    if(this.looseHair.length){
      const points=this.looseHair,first=points[0][0],last=points[points.length-1][0]+1
      const worn=pos.array.slice(3*first,3*last),loose=worn.slice()
      for(const [i,y,z] of points){loose[3*(i-first)+1]=y;loose[3*(i-first)+2]=z}
      // 착석 시 바뀐 면에서만 뿌리→끝 방향과 법선을 다시 잡는다.
      const spans=locks.filter(o=>o.start<last&&o.start+(o.nx+1)*(o.ny+1)>first)
      const combed=flow.array.slice(3*first,3*last),wornNormals=normals.array.slice(3*first,3*last)
      let seated=false
      drape=sit=>{
        if(disposed||sit===seated)return
        seated=sit
        pos.array.set(sit?loose:worn,first*3)
        if(sit){
          for(const {start,nx,ny} of spans){
            const stride=nx+1
            for(let row=0;row<=ny;row++)for(let col=0;col<=nx;col++){
              const i=start+row*stride+col
              if(i<first||i>=last)continue
              tangent.fromBufferAttribute(pos,row<ny?i+stride:i).sub(from.fromBufferAttribute(pos,row?i-stride:i)).normalize()
              other.fromBufferAttribute(pos,col<nx?i+1:i).sub(from.fromBufferAttribute(pos,col?i-1:i))
              norm.crossVectors(other,tangent).normalize()
              flow.setXYZ(i,tangent.x,tangent.y,tangent.z)
              if(norm.lengthSq()>.5)normals.setXYZ(i,norm.x,norm.y,norm.z)
            }
          }
        }else{
          flow.array.set(combed,first*3)
          normals.array.set(wornNormals,first*3)
        }
        for(const attr of [pos,normals,flow]){
          if(!attr.updateRanges.some(r=>r.start<=first*3&&r.start+r.count>=last*3))
            attr.addUpdateRange(first*3,worn.length)
          attr.needsUpdate=true
        }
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
    return {root,change,bend,drape,dispose,draw:(count:number)=>geo.setDrawRange(0,count)}
  }
}
