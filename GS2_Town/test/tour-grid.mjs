// 1m 격자로 각 간판 앞에 학교에서 접근할 수 있는지 확인한다. 좁은 구간은 실제 판정으로 다시 검사한다.
import {readFileSync,writeFileSync} from 'node:fs'
import {campusGate} from '../src/town/campuses.ts'
import {Walking} from '../src/town/walk.ts'
import {applyPilot} from '../src/town/mapPatch.ts'
import {expandArea} from '../src/town/pilotDistrict.ts'
import {hills} from '../src/town/hills.ts'
import {HeightField} from '../src/town/terrain.ts'
import {inside} from '../src/town/map.ts'
const read=p=>JSON.parse(readFileSync(p,'utf-8')),town=read('public/map/town.json'),outer=read('public/map/outer.json'),links=read('public/map/links.json'),out='evidence/map-pilot/'
const data={...town,features:town.features.concat(outer.features),trails:town.trails.concat(links.trails)}
const {props,packet}=read(out+'tour-packet.json')
applyPilot(data,packet)
expandArea(data,read(out+'world.json'))
const w=new Walking(data)
for(const b of props)w.solid.add(b)
const xy=data.boundary,west=Math.floor(Math.min(...xy.map(p=>p[0])))-2,north=Math.floor(Math.min(...xy.map(p=>p[1])))-2
const stride=Math.ceil(Math.max(...xy.map(p=>p[0])))-west+3,H=Math.ceil(Math.max(...xy.map(p=>p[1])))-north+3
const at=(x,z)=>Math.round(x)-west+stride*(Math.round(z)-north)
const id=new Int32Array(stride*H),queue=new Uint32Array(id.length)
const regions=[0]
function fill(pos){
 if(id[pos])return
 if(!w.walkable(pos%stride+west,Math.floor(pos/stride)+north,.24)){id[pos]=-1;return}
 const value=regions.length
 let end=1
 queue[0]=pos;id[pos]=value
 for(let j=0;j<end;j++){
  const i=queue[j],x=i%stride+west,z=Math.floor(i/stride)+north
  for(const off of [1,-1,stride,-stride]){
   if(id[i+off])continue
   const dx=off%stride,dz=Math.trunc(off/stride)
   if(!w.walkable(x+dx,z+dz,.24)){id[i+off]=-1;continue}
   if(!w.walkable(x+dx*.5,z+dz*.5,.24))continue
   queue[end++]=i+off;id[i+off]=value
  }
 }
 regions.push(end)
}
fill(at(29,-3))
for(let i=0;i<id.length;i++)fill(i)
const report={connected:regions[1],walkable:regions.reduce((s,n)=>s+n,0),signs:[],miss:[],zones:[],entry:[]}
function check(label,x,z,depth){
 let reach=0,closest=null
 for(let n=0;n<=depth;n++)for(let u=Math.round(x)-n;u<=Math.round(x)+n;u++)for(let v=Math.round(z)-n;v<=Math.round(z)+n;v++){
  if(n&&Math.abs(u-Math.round(x))!==n&&Math.abs(v-Math.round(z))!==n)continue
  const hit=id[at(u,v)]
  if(hit>0&&!closest){reach=hit;closest=[u,v]}
  if(hit===1)return true
 }
 report.miss.push({label,point:[Math.round(x),Math.round(z)],closest,region:reach,size:regions[reach]})
 return false
}
const stores=read('src/town/retail.json')
for(const b of data.features){
 const [x,z,u,v]=b.bounds
 if(b.layer!=='building'||b.base||!inside(xy,(x+u)/2,(z+v)/2))continue
 const entry=b.frontage??stores[b.id]
 if(!entry)continue
 const sign=Math.sign(b.xy.reduce((sum,[x,z],i)=>{const [a,c]=b.xy[(i+1)%b.xy.length];return sum+x*c-a*z},0))
 for(const {edge,stores} of entry.faces){
  let a=b.xy[edge],c=b.xy[(edge+1)%b.xy.length]
  if(!a||!c)continue
  if(sign>0)[a,c]=[c,a]
  const dx=c[0]-a[0],dz=c[1]-a[1],l=Math.hypot(dx,dz),n=b.id===642080908?2:Math.max(1,stores.length)
  for(let j=0;j<n;j++){
    const t=.5+(j+.5-n/2)*Math.min(l/n,b.id===642080908?l/n:b.plaza?8.55:7.32)/l
    const px=a[0]+dx*t-dz/l*1.85,pz=a[1]+dz*t+dx/l*1.85
    const ok=check(b.id+'/'+(stores[j]?.[0]??b.name),px,pz,2)
    report.signs.push({id:b.id,x:px,z:pz,ok})
  }
 }
}
for(const [x,z] of [[629,-567.6],[528,-565],[517,-521],[-787,-231],[211,-1608],[370,-1184],[220,-1565],[640,-247],[548,-651],[-130,-1200]])report.zones.push({x,z,ok:check('지역',x,z,2)})
const terrain=new HeightField(read('src/town/relief.json'))
report.hills=Object.values(hills).map(({name,step:[x,z]})=>({
 name,x,z,height:terrain.at(x,z),walkable:w.walkable(x,z,.35),connected:check(name,x,z,0)
}))
const protectedLayers=new Set(['building','road','water','lake','campus','pitch','parking','playground','rail','node'])
const samples=report.protected={checks:0,failures:[]}
for(const f of data.features){
 if(!protectedLayers.has(f.layer)||f.tunnel)continue
 for(const [j,[x,z]] of f.xy.entries()){
   const [a,b]=f.xy[j+1]??(f.closed?f.xy[0]:[x,z]),n=Math.max(1,Math.ceil(Math.hypot(a-x,b-z)/2))
   for(let i=0;i<n;i++){
     samples.checks++
     if(terrain.at(x+(a-x)*i/n,z+(b-z)*i/n)>0)samples.failures.push(f.id)
   }
 }
}
console.log('지형 검사',samples.checks,samples.failures.length,report.hills.filter(h=>h.connected&&h.walkable).length)
if(samples.failures.length||report.hills.some(h=>!h.connected||!h.walkable||h.height<=0))process.exitCode=1
report.campuses=[]
for(const f of data.features){
 const g=campusGate(f)
 if(!g)continue
 const reachable=check(f.kind,...g.field.center,1)
 const opening=[-3,-1,0,1,3].every(t=>w.walkable(...g.step(t),.32))
 const fence=[-6,6].every(t=>!w.walkable(...g.along(t),.25))
 report.campuses.push({name:f.kind,reachable,opening,fence})
}
console.table(report.campuses)
if(report.campuses.length!==6||report.campuses.some(g=>!g.reachable||!g.opening||!g.fence))process.exitCode=1
report.regions=regions.map((size,i)=>({size,i})).filter(a=>a.size>10000)
console.log({connected:regions[1],walkable:report.walkable,regions:report.regions.length,storefronts:report.signs.length,miss:report.miss.length})
writeFileSync(out+'walk-grid.json',JSON.stringify(report,null,2))
if(process.argv.includes('--grid'))writeFileSync(out+'walk-grid.raw',Buffer.from(id.buffer))
