import {Packed} from './paint'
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
     const t=da/(da-db),p=a.map((x,i)=>x+(b[i]-x)*t)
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

export function followTerrain(src:Packed,grass=false){
 const grid=field
 if(!grid)return src
 const {min,max}=src.bounds
 if(!grid.touches(min.x,min.z,max.x,max.z))return src
 const {positions:p,index,normals:n,colors:c,uv}=src
 const step=grid.step,xyz:number[]=[],normal:number[]=[],color:number[]=[],tex:number[]=[],ids:number[]=[]
 const get=(i:number)=>[p[i*3],p[i*3+1],p[i*3+2],c[i*3],c[i*3+1],c[i*3+2],uv?.[2*i]??0,uv?.[2*i+1]??0]
 let nx=0,ny=1,nz=0
 function append(poly:Corner[],flat=false){
   const start=xyz.length/3
   for(const [x,y,z,r,g,b,u,v] of poly){
     const h=flat?0:grid!.at(x,z)
     xyz.push(x,y+h,z)
     const dx=flat?0:gradeX(x,z,3.9),dz=flat?0:gradeZ(x,z,3.9)
     const a=nx-dx*ny,d=nz-dz*ny,k=127/(Math.sqrt(a*a+ny*ny+d*d)||1)
     normal.push(Math.round(a*k),Math.round(ny*k),Math.round(d*k))
     // 그늘진 사면의 차분한 녹색과 볕을 받는 능선의 연두색을 부드럽게 연결한다.
     const slope=grass?Math.min(1,Math.hypot(dx,dz)*5):0
     const light=grass?Math.min(1.24,Math.max(.56,1+1.1*dx-1.53*dz-.14*slope)):1
     color.push(Math.min(65535,r*light*(1-slope*.12)),Math.min(65535,g*light),Math.min(65535,b*light*(1+slope*.1)))
     if(uv)tex.push(u,v)
   }
   for(let j=2;j<poly.length;j++)ids.push(start,start+j-1,start+j)
 }
 function split(poly:Corner[]){
   if(poly.length<3)return
   let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity,a=Infinity,b=-Infinity
   for(const q of poly){
     x0=Math.min(q[0],x0);x1=Math.max(q[0],x1);z0=Math.min(q[2],z0);z1=Math.max(q[2],z1)
     a=Math.min(a,q[0]-q[2]);b=Math.max(b,q[0]-q[2])
   }
   if(!grid!.touches(x0,z0,x1,z1)){append(poly,true);return}
   const plane=(lo:number,hi:number)=>{
     const m=Math.ceil(hi/step-1e-7)-1,l=Math.floor(lo/step+1e-7)+1
     return l<=m?Math.floor((l+m)/2)*step:NaN
   }
   const px=plane(x0,x1),pz=plane(z0,z1)
   if(Number.isFinite(px)||Number.isFinite(pz)){
     const horizontal=!Number.isFinite(pz)||Number.isFinite(px)&&x1-x0>z1-z0
     const [l,r]=cut(poly,horizontal?0:2,horizontal?px:pz)
     split(l);split(r)
   }else{
     const diag=plane(a,b)
     if(!Number.isFinite(diag))append(poly)
     else for(const part of cut(poly,3,diag))if(part.length>=3)append(part)
   }
 }
 for(let i=0;i<index.length;i+=3){
   const j=index[i]*3
   nx=n[j];ny=n[j+1];nz=n[j+2]
   split([get(index[i]),get(index[i+1]),get(index[i+2])])
 }
 return new Packed(new Float32Array(xyz),new Int8Array(normal),new Uint16Array(color),
   uv?new Float32Array(tex):undefined,xyz.length/3>65535?new Uint32Array(ids):new Uint16Array(ids))
}

// 지도 전체를 덮는 한 장의 잔디 대신, 카메라 근처의 구획만 그린다.
// 긴 삼각형은 별도 묶음에 둬서 다른 구획의 경계 상자를 늘리지 않는다.
export function terrainPatches(src:Packed){
 if(src.index.length<3000||src.lots||!field)return [src]
 const bins=new Map<number,number[]>(),p=src.positions
 for(let i=0;i<src.index.length;i+=3){
   const a=src.index[i],b=src.index[i+1],c=src.index[i+2]
   const x=p[a*3],z=p[a*3+2]
   const wide=Math.max(Math.abs(x-p[b*3]),Math.abs(x-p[c*3]),Math.abs(z-p[b*3+2]),Math.abs(z-p[c*3+2]))>104
   const key=wide?Infinity:Math.floor(x/112)+Math.floor(z/112)*1024
   if(!bins.has(key))bins.set(key,[])
   bins.get(key)!.push(a,b,c)
 }
 if(bins.size<2)return [src]
 const parts:Packed[]=[]
 for(const group of bins.values()){
   const from=new Map<number,number>(),idx=new Uint32Array(group.length)
   for(let j=0;j<idx.length;j++){
     const old=group[j]
     if(!from.has(old))from.set(old,from.size)
     idx[j]=from.get(old)!
   }
   const count=from.size,points=new Float32Array(3*count),normals=new Int8Array(3*count)
   const colors=new Uint16Array(3*count),uv=src.uv?new Float32Array(2*count):undefined
   for(const [u,v] of from){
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
