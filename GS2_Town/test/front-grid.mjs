// 상가 앞의 실제 보행 여유와 정류장부터의 연결을 1m 격자로 조사한다.
// 도로 기준점이나 카메라 관측 위치를 정답으로 삼지 않고 반드시 보행 판정으로 경로를 찾는다.
import {readFile} from 'node:fs/promises'
import {Walking} from '../src/town/walk.ts'
import {landmarks} from '../src/town/map.ts'
export const map=async p=>JSON.parse(await readFile(new URL('../'+p+'.json',import.meta.url),'utf8'))
const [town,outer,links,shops]=await Promise.all(['public/map/town','public/map/outer','public/map/links','src/town/retail'].map(map))
export const data={...town,features:[...town.features,...outer.features],trails:[...town.trails,...links.trails]}
export const stops=landmarks.filter(p=>p.id.startsWith('bus')).map(p=>({x:p.x,z:p.z,id:p.id}))
export const fronts=data.features.filter(b=>b.layer==='building'&&!b.base&&shops[b.id]?.faces.length).flatMap(b=>{
 const area=b.xy.reduce((sum,[x,z],i)=>{const [u,v]=b.xy[(i+1)%b.xy.length];return sum+x*v-z*u},0)
 return shops[b.id].faces.map(({edge,stores})=>{
   const [x,z]=b.xy[edge],[u,v]=b.xy[(edge+1)%b.xy.length],d=Math.hypot(x-u,z-v)
   const nx=Math.sign(area)*(v-z)/d,nz=Math.sign(area)*(x-u)/d
   return {key:b.id+'-'+edge,id:b.id,names:stores.map(([s])=>s),width:Math.min(d,stores.length*7.32),
    x:.5*(x+u),z:.5*(z+v),nx,nz}
 })
})
export function grid(walkable,fronts,stops,rad=.26){
 const n=1801,N=n*n,R=900,v=new Int32Array(N),start=(x,z)=>(Math.round(z)+R)*n+Math.round(x)+R
 const queue=new Int32Array(N)
 for(let z=-R,i=0;z<=R;z++)for(let x=-R;x<=R;x++,i++)v[i]=(x*x+z*z<(R-rad)**2&&walkable(x,z,rad))?0:-1
 const sizes=[],dirs=[1,n,-1,-n]
 let id=0
 for(let i=0;i<N;i++)if(v[i]===0){
  id++
  let w=0,k=0
  queue[w++]=i;v[i]=id
  while(k<w){
    const a=queue[k++],x=a%n-R,z=Math.floor(a/n)-R
    for(let j=0;j<4;j++){
      const d=dirs[j],b=a+d
      if(v[b]!==0)continue
      const u=j===0?1:j===2?-1:0,t=j===1?1:j===3?-1:0
      if(!walkable(x+u*.5,z+t*.5,rad))continue
      v[b]=id;queue[w++]=b
    }
  }
  sizes[id]=w
 }
 const region=(x,z)=>x*x+z*z>=R*R?-1:v[start(x,z)]
 const hubs=stops.map(({x,z,id})=>({id,x,z,region:region(x,z)}))
 const places=fronts.map(p=>{
   const list=[]
   let target
   for(const d of [2,1.65,2.5,3.05,1.2,3.6])for(const t of [0,-.22,.22,-.42,.42]){
     const x=p.x+p.nx*d-p.nz*t*p.width,z=p.z+p.nz*d+p.nx*t*p.width
     if(!walkable(x,z,rad)||region(x,z)<=0)continue
     const cell=region(x,z)
     if(!list.includes(cell))list.push(cell)
     if(!target||sizes[target.region]<sizes[cell])target={x,z,region:cell}
   }
   return {...p,pick:target,list,open:list.some(c=>hubs.some(h=>h.region===c))}
 })
 return {region,hubs,places,sizes,total:id,miss:places.filter(p=>!p.open)}
}
export const scan=(r=.26,adjust=()=>{})=>{
 const w=new Walking(data)
 adjust(w)
 return grid(w.walkable,fronts,stops,r)
}
export const brief=({places,miss,total,sizes,hubs})=>({faces:places.length,buildings:new Set(places.map(p=>p.id)).size,stores:places.flatMap(p=>p.names).length,
 components:total,stops:hubs.map(p=>[p.id,p.region]),unreachable:miss.length,isolated:miss.map(p=>[p.names[0],+p.x.toFixed(1),+p.z.toFixed(1),p.pick?.region,sizes[p.pick?.region]])})
