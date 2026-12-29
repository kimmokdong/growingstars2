import {Packed,VertexBatch} from './paint'
import {field,gradeX,gradeZ} from './terrain.ts'

// 지표면과 포장이 같은 삼각 평면을 공유해야 노면 표시나 얇은 보도블록이 사라지지 않는다.
// 높이가 있는 셀에서만 x, z, x-z 순으로 자른다. UV와 색도 절단점에서 선형 보간한다.
type Corner=number[]
function cut(poly:Corner[],axis:number,v:number){
 const left:Corner[]=[],right:Corner[]=[]
 const read=(p:Corner)=>axis===3?p[0]-p[2]:p[axis]
 let a=poly.at(-1)!,da=read(a)-v
 for(const b of poly){
   const db=read(b)-v
   if(da*db<0){
   const t=da/(da-db),p=new Array<number>(8)
   for(let i=0;i<8;i++)p[i]=a[i]+(b[i]-a[i])*t
     if(axis===3)p[0]=p[2]+v
     else p[axis]=v
     left.push(p);right.push(p)
   }
   if(db<=0)left.push(b)
   if(db>=0)right.push(b)
   a=b;da=db
 }
 return [left,right]
}

export function* followTerrain(src:Packed,grass=false,shadow=false):Generator<void,Packed>{
 const grid=field
 if(!grid)return src
 const {min,max}=src.bounds
 if(!grid.touches(min.x,min.z,max.x,max.z))return src
 const {positions:p,index,normals:n,colors:c,uv}=src
 const step=grid.step,out=new VertexBatch(!!uv)
 const used=new Int32Array(p.length/3)
 const get=(i:number)=>[p[i*3],p[i*3+1],p[i*3+2],c[i*3],c[i*3+1],c[i*3+2],uv?.[2*i]??0,uv?.[2*i+1]??0]
 let nx=0,ny=1,nz=0
 function write(x:number,y:number,z:number,r:number,g:number,b:number,u:number,v:number,flat:boolean){
   const {positions,normals,colors,uv:tex}=out.data
   const i=out.count++,j=3*i
   positions[j]=x;positions[j+1]=flat?y:y+grid!.at(x,z);positions[j+2]=z
   if(tex){tex[2*i]=u;tex[2*i+1]=v}
   if(shadow)return i
   const dx=flat?0:gradeX(x,z,3.9),dz=flat?0:gradeZ(x,z,3.9)
   const a=nx-dx*ny,d=nz-dz*ny,k=127/(Math.sqrt(a*a+ny*ny+d*d)||1)
   normals[j]=Math.round(a*k);normals[j+1]=Math.round(ny*k);normals[j+2]=Math.round(d*k)
   // 그늘진 사면의 차분한 녹색과 볕을 받는 능선의 연두색을 부드럽게 연결한다.
   const slope=grass?Math.min(1,Math.hypot(dx,dz)*5):0
   const light=grass?Math.min(1.24,Math.max(.56,1+1.1*dx-1.53*dz-.14*slope)):1
   colors[j]=Math.min(65535,r*light*(1-slope*.12))
   colors[j+1]=Math.min(65535,g*light)
   colors[j+2]=Math.min(65535,b*light*(1+slope*.1))
   return i
 }
 // 대부분의 포장·표지선은 한 평면 안에 든다. 절단점이 없으면 두 삼각형의
 // 공통 모서리를 그대로 공유하고 같은 정점의 고도·경사를 다시 계산하지 않는다.
 function original(i:number,flat:boolean){
   const j=3*i,prior=used[i],same=nx===n[j]&&ny===n[j+1]&&nz===n[j+2]
   if(same&&(flat?prior<0:prior>0))return Math.abs(prior)-1
   const v=write(p[j],p[j+1],p[j+2],c[j],c[j+1],c[j+2],uv?.[i*2]??0,uv?.[i*2+1]??0,flat)
   if(same)used[i]=flat?-v-1:v+1
   return v
 }
 function append(poly:Corner[],flat=false){
   const start=out.count,{index:ids}=out.reserve(poly.length,3*(poly.length-2))
   for(const q of poly)write(q[0],q[1],q[2],q[3],q[4],q[5],q[6],q[7],flat)
   for(let j=2;j<poly.length;j++){
     ids[out.length++]=start;ids[out.length++]=start+j-1;ids[out.length++]=start+j
   }
 }
 const plane=(lo:number,hi:number)=>{
   const m=Math.ceil(hi/step-1e-7)-1,l=Math.floor(lo/step+1e-7)+1
   return l<=m?Math.floor((l+m)/2)*step:NaN
 }
 // 큰 호수공원 한 면이 수천 조각으로 나뉘어도 중간에 제어를 돌려준다.
 const pending:Corner[][]=[]
 function split(poly:Corner[]){
   if(poly.length<3)return
   let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,a=Infinity,b=-Infinity
   for(const q of poly){
     x0=Math.min(q[0],x0);x1=Math.max(q[0],x1);z0=Math.min(q[2],z0);z1=Math.max(q[2],z1)
     a=Math.min(a,q[0]-q[2]);b=Math.max(b,q[0]-q[2])
   }
   if(!grid!.touches(x0,z0,x1,z1)){append(poly,true);return}
   const px=plane(x0,x1),pz=plane(z0,z1)
   if(Number.isFinite(px)||Number.isFinite(pz)){
     const horizontal=!Number.isFinite(pz)||Number.isFinite(px)&&x1-x0>z1-z0
     const [l,r]=cut(poly,horizontal?0:2,horizontal?px:pz)
     pending.push(r,l)
   }else{
     const diag=plane(a,b)
     if(!Number.isFinite(diag))append(poly)
     else for(const part of cut(poly,3,diag))if(part.length>=3)append(part)
   }
 }
 let work=0
 for(let i=0;i<index.length;i+=3){
   if(++work>=1024){work=0;yield}
   const j=index[i]*3,u=index[i+1]*3,v=index[i+2]*3
   nx=n[j];ny=n[j+1];nz=n[j+2]
   const ax=p[j],az=p[j+2],bx=p[u],bz=p[u+2],cx=p[v],cz=p[v+2]
   const x0=Math.min(ax,bx,cx),x1=Math.max(ax,bx,cx),z0=Math.min(az,bz,cz),z1=Math.max(az,bz,cz)
   const flat=!grid.touches(x0,z0,x1,z1)
   if(flat||!Number.isFinite(plane(x0,x1))&&!Number.isFinite(plane(z0,z1))&&
     !Number.isFinite(plane(Math.min(ax-az,bx-bz,cx-cz),Math.max(ax-az,bx-bz,cx-cz)))){
     const ids=out.reserve(3,3).index
     ids[out.length++]=original(index[i],flat)
     ids[out.length++]=original(index[i+1],flat)
     ids[out.length++]=original(index[i+2],flat)
   }else{
     pending.push([get(index[i]),get(index[i+1]),get(index[i+2])])
     while(pending.length){
       if(++work>=1024){work=0;yield}
       split(pending.pop()!)
     }
   }
 }
 return out.pack()
}

// 지도 전체를 덮는 한 장의 잔디 대신, 카메라 근처의 구획만 그린다.
// 긴 삼각형은 별도 묶음에 둬서 다른 구획의 경계 상자를 늘리지 않는다.
export function* terrainPatches(src:Packed):Generator<void,Packed[]>{
 if(src.index.length<3000||src.lots||!field)return [src]
 const bins=new Map<number,number[]>(),p=src.positions
 for(let i=0;i<src.index.length;i+=3){
   if(i&&i%12288===0)yield
   const a=src.index[i],b=src.index[i+1],c=src.index[i+2]
   const x=p[a*3],z=p[a*3+2]
   const wide=Math.max(Math.abs(x-p[b*3]),Math.abs(x-p[c*3]),Math.abs(z-p[b*3+2]),Math.abs(z-p[c*3+2]))>104
   const key=wide?Infinity:Math.floor(x/112)+Math.floor(z/112)*1024
   if(!bins.has(key))bins.set(key,[])
   bins.get(key)!.push(a,b,c)
 }
 if(bins.size<2)return [src]
 const parts:Packed[]=[],remap=new Uint32Array(p.length/3)
 for(const group of bins.values()){
   const from=new Uint32Array(group.length),idx=new Uint32Array(group.length)
   let count=0
   for(let j=0;j<idx.length;j++){
     if(j&&j%16384===0)yield
     const old=group[j]
     if(!remap[old]){from[count]=old;remap[old]=++count}
     idx[j]=remap[old]-1
   }
   const points=new Float32Array(3*count),normals=new Int8Array(3*count)
   const colors=new Uint16Array(3*count),uv=src.uv?new Float32Array(2*count):undefined
   for(let v=0;v<count;v++){
     if(v&&v%8192===0)yield
     const u=from[v]
     remap[u]=0
     for(let j=0;j<3;j++){
       points[v*3+j]=p[u*3+j]
       normals[v*3+j]=src.normals[u*3+j]
       colors[v*3+j]=src.colors[u*3+j]
     }
     if(uv&&src.uv){uv[v*2]=src.uv[u*2];uv[v*2+1]=src.uv[u*2+1]}
   }
   parts.push(new Packed(points,normals,colors,uv,count<65536?new Uint16Array(idx):idx))
 }
 return parts
}
