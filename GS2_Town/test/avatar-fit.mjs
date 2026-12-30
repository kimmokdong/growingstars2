import { Matrix4, Vector3 } from 'three'
import { CANVAS, HAIR } from '../src/avatar/shape.ts'

// 움직이는 메시의 특정 관절 기준으로 삼각형을 투영한다. 각 표본의 표면 깊이는 실제
// 꼭짓점 세 개의 무게중심 좌표에서 구한다. 서로 다른 축이나 상자 경계만으로 추정하지 않는다.
export function shell(mesh,bone){
  const {geometry:g}=mesh,{skinIndex:b,position:p}=g.attributes
  const id=mesh.skeleton.bones.indexOf(bone)
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity
  const surface=new Map(),bin=x=>Math.floor(x*55)
  for(let j=0;j<g.index.count;j+=3){
    const i=g.index.getX(j),m=g.index.getX(j+1),n=g.index.getX(j+2)
    if(b.getX(i)!==id)continue
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const u=p.getX(m),v=p.getY(m),w=p.getZ(m)
    const q=p.getX(n),r=p.getY(n),s=p.getZ(n)
    minX=Math.min(minX,x,u,q);maxX=Math.max(maxX,x,u,q)
    minY=Math.min(minY,y,v,r);maxY=Math.max(maxY,y,v,r)
    minZ=Math.min(minZ,z,w,s);maxZ=Math.max(maxZ,z,w,s)
    const area=(u-x)*(r-y)-(q-x)*(v-y)
    if(Math.abs(area)<1e-10)continue
    const tri=[x,y,z,u-x,v-y,w-z,q-x,r-y,s-z,area]
    for(let row=bin(Math.min(y,v,r));row<=bin(Math.max(y,v,r));row++){
      for(let col=bin(Math.min(x,u,q));col<=bin(Math.max(x,u,q));col++){
        const key=row*256+col
        if(!surface.has(key))surface.set(key,[])
        surface.get(key).push(tri)
      }
    }
  }
  function depth({x,y,z},rear=false){
    if(x<=minX||x>=maxX||y<=minY||y>=maxY||!rear&&(z<=minZ||z>=maxZ))return -Infinity
    let near=Infinity,far=-Infinity
    const group=surface.get(bin(y)*256+bin(x))
    if(!group)return -Infinity
    for(const [a,b,c,u,v,w,q,r,s,area] of group){
      const l=((x-a)*r-(y-b)*q)/area,m=(u*(y-b)-v*(x-a))/area
      if(l<-.00001||m<-.00001||l+m>1.00001)continue
      const h=c+l*w+m*s
      near=Math.min(near,h);far=Math.max(far,h)
    }
    return rear?near-z:Math.min(z-near,far-z)
  }
  return {bone,depth,clearance:point=>depth(point,true)}
}

export function probe(mesh,arms,field=true){
  const {skinIndex:b,skinWeight:w,position:p,finishType:f}=mesh.geometry.attributes
  const byName=name=>mesh.skeleton.bones.find(o=>o.name===name)
  const torso=shell(mesh,byName('상체')),pack=shell(mesh,byName('책가방'))
  const armBones=arms?mesh.skeleton.bones.filter(o=>o.name==='소매'||o.name==='팔꿈치'):[]
  const strap=byName('어깨끈'),points=new Map(),ends=[[],[],[],[]],roots=[]
  for(let i=0;i<p.count;i++){
    const bone=mesh.skeleton.bones[b.getX(i)]
    if(bone===strap&&f.getX(i)===CANVAS&&p.getZ(i)<-.152){
      ends[(p.getY(i)>.242?2:0)+(p.getX(i)>0?1:0)].push(new Vector3().fromBufferAttribute(p,i))
    }
    // 안감과 등판은 서로 맞물린다. 외부에 보이는 덮개와 본체 뒷면만 상체 안으로 들어가지 않아야 한다.
    const outside=bone===pack.bone&&p.getZ(i)<-.086
    if(f.getX(i)!==HAIR&&!outside)continue
    if(bone.name==='머리'&&p.getY(i)>.43)continue
    if(w.getY(i)>0){roots.push(i);continue}
    if(!points.has(bone))points.set(bone,[])
    // 앉아서 배낭을 벗을 때 바뀌는 머리끝까지 현재 자세의 좌표로 검사한다.
    points.get(bone).push(i)
  }
  const temp=new Vector3(),transform=new Matrix4()
  return checkArms=>{
    const sleeves=checkArms?armBones.map(o=>shell(mesh,o)):[]
    // 머리와 등 양쪽에 걸친 정점은 한쪽 관절만으로 검사하면 고개를 숙일 때 오차가 난다.
    if(roots.length)for(const target of [pack,torso]){
      transform.copy(target.bone.matrixWorld).invert().multiply(mesh.matrixWorld)
      for(const i of roots){
        const point=mesh.applyBoneTransform(i,temp.fromBufferAttribute(p,i)).applyMatrix4(transform)
        const depth=target.depth(point)
        if(depth>.0001)return {from:'옷깃에 걸친 머리',to:target.bone.name,depth,point:point.clone()}
      }
    }
    for(const [bone,vertices] of points){
      // 포니테일은 가방을 벗었을 때도 후드와 상의 뒷면 위로 지나가야 한다.
      const targets=bone===pack.bone?[torso]:bone.name==='긴 머리'||bone.name==='목선'?[pack,torso]:bone.name!=='묶음머리'?[pack]:
        !arms?[pack,torso]:checkArms?[pack,...sleeves]:[pack]
      for(const target of targets){
        transform.copy(target.bone.matrixWorld).invert().multiply(bone.matrixWorld)
        for(const i of vertices){
          const depth=target.depth(temp.fromBufferAttribute(p,i).applyMatrix4(transform))
          if(depth>.0001)return {from:bone.name,to:target.bone.name,depth,point:new Vector3().fromBufferAttribute(p,i)}
        }
      }
    }
    if(field&&strap.scale.x>.01){
      transform.copy(pack.bone.matrixWorld).invert().multiply(strap.matrixWorld)
      for(const vertices of ends){
        if(!vertices.some(p=>pack.depth(temp.copy(p).applyMatrix4(transform))>=0))return {from:'어깨끈 끝',to:'가방'}
      }
    }
  }
}
