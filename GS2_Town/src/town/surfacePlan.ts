import * as THREE from 'three'
import {Paint,type V,type UV} from './paint.ts'

// 바닥 그늘과 건축물에 한해 시공 순서와 치수만 남긴다. 예를 들어 난간 봉 한 개는
// 두 끝점과 반지름 등을 저장하면 되므로, 수십 개 삼각형을 미리 만들 필요가 없다.
// 64비트로 기록해야 멀리 다녀온 뒤에도 벽·유리·문자 사이의 미세한 간격이 유지된다.
const enum Op {Lot,Face,Floor,Panel,Box,Beam,Rod,Ellipsoid,Disk}

export class SurfacePlan extends Paint{
  readonly bounds=new THREE.Box3()
  private values:number[]=[]
  private tiles:UV[][]=[]
  private owner=0
  private occupied=false
  private cover(x:number,y:number,z:number,w=0,h=0,d=0){
    const {min,max}=this.bounds
    min.x=Math.min(min.x,x-w);min.y=Math.min(min.y,y-h);min.z=Math.min(min.z,z-d)
    max.x=Math.max(max.x,x+w);max.y=Math.max(max.y,y+h);max.z=Math.max(max.z,z+d)
  }
  private span(x:number,y:number,z:number,w:number,h:number,d:number,yaw:number){
    const a=.5*Math.abs(Math.cos(yaw)),b=.5*Math.abs(Math.sin(yaw))
    this.cover(x,y,z,a*Math.abs(w)+b*Math.abs(d),Math.abs(h)/2,b*Math.abs(w)+a*Math.abs(d))
  }
  override lot(id:number){
    if(id===this.owner)return
    this.owner=id
    this.occupied=true
    this.values.push(Op.Lot,id)
  }
  // 같은 나뭇잎 무늬를 쓰는 수천 개 그림자가 네 모서리의 UV 한 벌을 공유한다.
  private tile(uv?:UV[]){
    if(!this.textured||!uv)return -1
    const i=this.tiles.indexOf(uv)
    return i<0?this.tiles.push(uv)-1:i
  }
  override face(v:V[],color:number,uv?:UV[],tone?:number[]){
    this.values.push(Op.Face,v.length,color,tone?1:0,this.tile(uv))
    for(const [x,y,z] of v){
      this.cover(x,y,z)
      this.values.push(x,y,z)
    }
    if(tone)for(let i=0;i<v.length;i++)this.values.push(tone[i])
  }
  override floor(x:number,y:number,z:number,w:number,d:number,c:number,yaw=0,uv?:UV[]){
    this.span(x,y,z,w,0,d,yaw)
    this.values.push(Op.Floor,x,y,z,w,d,c,yaw,this.tile(uv))
  }
  override panel(x:number,y:number,z:number,w:number,h:number,yaw:number,c:number,uv?:UV[]){
    this.span(x,y,z,w,h,0,yaw)
    this.values.push(Op.Panel,x,y,z,w,h,yaw,c,this.tile(uv))
  }
  override box(x:number,y:number,z:number,w:number,h:number,d:number,c:number,yaw=0,lower=c){
    this.span(x,y,z,w,h,d,yaw)
    this.values.push(Op.Box,x,y,z,w,h,d,c,yaw,lower)
  }
  override beam(a:V,b:V,w:number,h:number,c:number){
    const r=Math.hypot(w,h)/2
    this.cover(...a,r,r,r);this.cover(...b,r,r,r)
    this.values.push(Op.Beam,...a,...b,w,h,c)
  }
  override rod(a:V,b:V,r:number,c:number,n=8,end=r,cap=true){
    const s=Math.max(Math.abs(r),Math.abs(end))
    this.cover(...a,s,s,s);this.cover(...b,s,s,s)
    this.values.push(Op.Rod,...a,...b,r,c,n,end,cap?1:0)
  }
  override ellipsoid(x:number,y:number,z:number,u:number,h:number,v:number,c:number,n=8,m=5,yaw=0){
    this.span(x,y,z,u*2,h*2,v*2,yaw)
    this.values.push(Op.Ellipsoid,x,y,z,u,h,v,c,n,m,yaw)
  }
  override disk(x:number,y:number,z:number,w:number,d:number,c:number,n=16,yaw=0){
    this.span(x,y,z,w*2,0,d*2,yaw)
    this.values.push(Op.Disk,x,y,z,w,d,c,n,yaw)
  }
  override get length(){return this.bounds.isEmpty()?0:this.values.length}
  get followsGround(){return !this.occupied}
  finish(){
    const data=new Float64Array(this.values)
    this.values=[]
    return recipe(data,this.repeat,this.textured,this.tiles)
  }
}

function recipe(data:Float64Array,repeat:number,textured:boolean,tiles:UV[][]){
  return ()=>{
    const p=new Paint(repeat,textured)
    let i=0
    const read=()=>data[i++]
    const point=():V=>[read(),read(),read()]
    while(i<data.length){
      switch(read()){
        case Op.Lot:p.lot(read());break
        case Op.Face:{
          const n=read(),color=read(),tone=read(),uv=tiles[read()],v:V[]=[]
          for(let j=0;j<n;j++)v.push(point())
          const shades=tone?Array.from(data.subarray(i,i+n)):undefined
          if(tone)i+=n
          p.face(v,color,uv,shades)
          break
        }
        case Op.Floor:p.floor(read(),read(),read(),read(),read(),read(),read(),tiles[read()]);break
        case Op.Panel:p.panel(read(),read(),read(),read(),read(),read(),read(),tiles[read()]);break
        case Op.Box:p.box(read(),read(),read(),read(),read(),read(),read(),read(),read());break
        case Op.Beam:p.beam(point(),point(),read(),read(),read());break
        case Op.Rod:p.rod(point(),point(),read(),read(),read(),read(),!!read());break
        case Op.Ellipsoid:p.ellipsoid(read(),read(),read(),read(),read(),read(),read(),read(),read(),read());break
        case Op.Disk:p.disk(read(),read(),read(),read(),read(),read(),read(),read());break
        default:throw Error('마을 표면의 도형 순서가 잘못되었습니다.')
      }
    }
    return p.pack()
  }
}
