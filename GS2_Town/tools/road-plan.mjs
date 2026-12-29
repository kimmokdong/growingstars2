// 게임에 채택한 도로만 사용한다. 실제 차로 및 신호 운영 정보와 구분한다.
import {dispatch} from './dispatch.mjs'
import {readFileSync,writeFileSync} from 'node:fs'
import {districtCrossings} from '../src/town/crossings.ts'
import {roadStart,districtEnd,deckTop} from '../src/town/railDeck.ts'
import {inside} from '../src/town/map.ts'
const {features,boundary}=JSON.parse(readFileSync('evidence/map-pilot/plan-source.json'))
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
const mix=(a,b,f)=>a.map((v,i)=>v*(1-f)+b[i]*f)
const valid=p=>inside(boundary,...p)
function segments(points,fn){
 let s=0
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],l=dist(a,b)
  if(l>.001)fn(a,b,l,s)
  s+=l
 }
 return s
}
function hit(a,b,c,d){
 const dx=b[0]-a[0],dz=b[1]-a[1],ux=d[0]-c[0],uz=d[1]-c[1],det=dx*uz-dz*ux
 if(Math.abs(det)<dist(a,b)*dist(c,d)*.29)return
 const f=((c[0]-a[0])*uz-(c[1]-a[1])*ux)/det
 const g=((c[0]-a[0])*dz-(c[1]-a[1])*dx)/det
 if(f>=-.0001&&f<=1.0001&&g>=-.0001&&g<=1.0001)return [f,g]
}
const roads=features.filter(f=>f.layer==='road'&&!f.tunnel&&!f.restricted&&!['construction','service','living_street'].includes(f.kind)&&
 f.xy.some((p,i)=>valid(p)||i&&valid(mix(f.xy[i-1],p,.5))))
const byId=new Map(roads.map(f=>[f.id,f]))
const stripes=districtCrossings.filter(q=>byId.has(q.road)&&valid(mix(q.a,q.b,.5)))
const raw=stripes.length
// 지도 원본에 있는 횡단 보도도 차로상의 실제 교차점에서 분리한다. 보도교는 따로 둔다.
for(const f of features.filter(f=>f.layer==='path'&&f.crossing&&f.crossing!=='unmarked'&&!f.restricted&&!f.bridge)){
 segments(f.xy,(a,b,l)=>{for(const r of roads){
  if(r.id===402146075)continue
  segments(r.xy,(u,v)=>{
   const h=hit(a,b,u,v)
   if(!h)return
   const p=mix(a,b,h[0])
   if(!valid(p)||stripes.some(q=>dist(mix(q.a,q.b,.5),p)<4.6))return
   const w=r.width/2+1.15,at=t=>p.map((n,i)=>n+(b[i]-a[i])*t/l)
   stripes.push({id:'P'+stripes.length,road:r.id,a:at(-w),b:at(w),width:f.width,span:r.width,name:r.name||'횡단보도'})
  })
 }})
}
const type=r=>r.kind.endsWith('_link')?'ramp':r.kind==='trunk'||r.width===12.4&&(r.name==='경의로'||r.name.startsWith('한빛지하'))?'divided':r.width>=10?'wide':'local'
const routes=[]
for(const r of roads){
 const pts=r.xy.slice(),tag=type(r)
 if(pts.length<2)continue
 routes.push({ids:[r.id],name:r.name,tag,w:r.width,pts})
}
// 끊어진 OSM 구간을 같은 방향으로 잇는다. 합류로에서는 역주행하지 않는다.
for(let more=true;more;){
 more=false
 outer:for(const r of routes)for(const s of routes){
  if(s===r||r.tag!==s.tag||r.name!==s.name&&segments(r.pts,()=>{})>4||Math.abs(r.w-s.w)>1)continue
  if(dist(r.pts.at(-1),s.pts[0])>.08)continue
  const a=r.pts.at(-2),b=s.pts[0],c=s.pts[1]
  if(dist(a,c)**2<dist(a,b)**2+dist(b,c)**2)continue
  r.pts.push(...s.pts.slice(1));r.ids.push(...s.ids)
  routes.splice(routes.indexOf(s),1);more=true;break outer
 }
}
const lanes=[],heads=[],junctions=[],headNodes=[],movements=[]
function at(r,s){
 const p=r.points
 let i=1
 while(i<p.length-1&&p[i][2]<s)i++
 const [x,z,a]=p[i-1],[u,v,b]=p[i],l=b-a
 return {x:x+(s-a)*(u-x)/l,z:z+(s-a)*(v-z)/l,dx:(u-x)/l,dz:(v-z)/l}
}
for(const r of routes){
 r.points=[r.pts[0].concat(0)]
 r.len=segments(r.pts,(a,b,l,s)=>r.points.push([...b,l+s]))
 r.cuts=[]
 r.main=Math.abs(r.pts.at(-1)[1]-r.pts[0][1])>Math.abs(r.pts.at(-1)[0]-r.pts[0][0])
 if(r.ids.includes(880314068))r.main=true
 if(r.ids.includes(880314069))r.main=false
 for(const [id,q] of stripes.entries())if(r.ids.includes(q.road)){
  segments(r.pts,(a,b,l,s)=>{
   const h=hit(a,b,q.a,q.b)
   if(h)r.cuts.push([s+h[0]*l,q.width/2+(q.id.startsWith('P')?5.6:3.28),id])
  })
 }
}
for(let i=0;i<routes.length;i++)for(const s of routes.slice(i+1)){
 const r=routes[i]
 if(r.tag==='ramp'||s.tag==='ramp'||r.ids.includes(402146075)||s.ids.includes(402146075))continue
 segments(r.pts,(a,b,l,s0)=>segments(s.pts,(u,v,d,s1)=>{
  const h=hit(a,b,u,v)
  if(!h)return
  const p=mix(a,b,h[0])
  if(!valid(p))return
  let id=junctions.findIndex(q=>dist(q,p)<6)
  if(id===-1)id=junctions.push(p)-1
  r.cuts.push([s0+l*h[0],s.w/2+4,stripes.length+id])
  s.cuts.push([s1+d*h[1],r.w/2+4,stripes.length+id])
 }))
}
for(const r of routes){
 const {len,w,tag,main}=r
 if(len<5)continue
 const school=r.ids.includes(880314068)
 const directions=tag==='ramp'||tag==='divided'?[1]:[1,-1]
 const offsets=tag==='ramp'?[0]:tag==='divided'?[-w*.24,w*.24]:tag==='wide'?[1.42,Math.min(4.32,w/2-1.32)]:[w*.246]
 for(const dir of directions)for(const off of offsets){
  const order=dir===1?r.points:r.points.slice().reverse().map(([x,z,s])=>[x,z,len-s])
  const pts=order.map(([x,z,s],i)=>{
    const [a,b]=order[Math.max(i-1,0)],[c,d]=order[Math.min(order.length-1,i+1)]
    const l=Math.hypot(c-a,d-b)||1
    return [x-off*(d-b)/l,z+off*(c-a)/l,s]
  })
  // 각 차선이 실제로 정지할 수 있는 지점만 남긴다. 흰 띠와 교차로 위에서는 정차하지 않는다.
  let holes=[]
  for(const [m,half,node] of r.cuts){
   const t=dir===1?m:len-m
   holes.push([t-half,t+half])
   if(node>=stripes.length&&off===offsets[0]&&t>6){
    const q=at({points:order},t-half-2.5)
    const x=q.x+q.dz*(w/2+.53),z=q.z-q.dx*(w/2+.53)
    if(!heads.some(a=>Math.hypot(a[0]-x,a[1]-z)<5)){
     heads.push([x,z,Math.atan2(-q.dx,-q.dz),+main])
     headNodes.push(node)
    }
   }
  }
  holes=holes.sort((a,b)=>a[0]-b[0]).reduce((out,interval)=>{
    const prev=out.at(-1)
    if(prev&&interval[0]-prev[1]<7)prev[1]=Math.max(prev[1],interval[1])
    else out.push(interval)
    return out
  },[])
  const slots=[]
  const spacing=(tag==='divided'?106:tag==='wide'?84:tag==='ramp'?67:51)*(off>2?.89:1)
  function add(end){
   const prev=slots.at(-1)
   if(prev!==undefined){
    if(end-prev<7)return
    const n=Math.max(Math.round((end-prev)/spacing),Math.ceil((end-prev)/(spacing*1.22)))
    for(let j=1;j<n;j++){
     const t=prev+(end-prev)*j/n
     if(!holes.some(([lo,hi])=>t>lo&&t<hi))slots.push(t)
    }
   }
   slots.push(end)
  }
  const pad=Math.min(len*.22,tag==='ramp'?6.5:6)
  const first=holes.reduce((p,[a,b])=>a<=p&&p<b?b:p,pad)
  const last=holes.reduceRight((p,[a,b])=>a<p&&p<=b?a:p,len-pad)
  if(first<last){
   add(first)
   for(const [t] of holes)if(t>first&&t<last)add(t)
   add(last)
  }
  if(school){
    // 교문 회차부는 양쪽 차선에 각각 연결한 반원으로 만든다.
    const arc=Math.PI*off/2
    for(let j=1;j<=8;j++){
     const t=j*Math.PI/16
     const step=[66.726-dir*off*Math.cos(t),3.685+off*Math.sin(t),dir===1?len+arc*j/8:-arc*j/8]
     if(dir===1)pts.push(step);else pts.unshift(step)
    }
    const byZ=z=>{const k=pts.findIndex((p,i)=>i&&(p[1]-z)*(pts[i-1][1]-z)<=0)
      if(k<0)return 0
      const a=pts[k-1],b=pts[k];return a[2]+(z-a[1])*(b[2]-a[2])/(b[1]-a[1])}
    const gate=dir===1?[-207.4,-154.3,-111.45,-91.4,-61.95,-37.4,-14.2]:[-3.4,-26.7,-51.25,-80.65,-100.65,-143.6,-169.55,-217]
    const local=gate.map(byZ)
    if(dir===1)slots.splice(0,slots.length,...slots.filter(t=>t<local[0]-15),...local,len+arc)
    else slots.splice(0,slots.length,-arc,...local,...slots.filter(t=>t>local.at(-1)+15))
  }
  if(slots.length<2&&tag==='ramp')slots.splice(0,slots.length,Math.max(.4,Math.min(pad,holes[0]?.[0]??pad)),len-pad)
  if(slots.length<2)continue
  const lane={ids:r.ids,name:r.name,tag,pts,slots,main,dir,w,off}
  if(school)lane.school=true
  lanes.push(lane)
  movements.push(slots.slice(1).map((end,i)=>r.cuts.filter(([m])=>{
   const s=dir===1?m:len-m
   return slots[i]<=s&&s<end
  }).map(c=>c[2])))
 }
}
const edges=[]
for(const f of roads)segments(f.xy,(a,b)=>edges.push([...a,...b,f.width/2,f.id===402146075?1:0]))
const bridge=[roadStart({features}),districtEnd,deckTop]
// 정지선 사이에 교차점이 여럿이면 한 신호로 통과한다. 중앙분리대 양쪽과
// 사거리의 네 횡단보도도 같은 신호를 쓴다. 독립 횡단보도는 따로 둔다.
const points=[...stripes.map(q=>mix(q.a,q.b,.5)),...junctions]
const groups=points.map((_,i)=>i)
function join(i,j){
 const a=groups[i],b=groups[j]
 if(a===b)return
 for(let k=0;k<groups.length;k++)if(groups[k]===b)groups[k]=a
}
for(const [i,p] of points.entries())for(let j=0;j<i;j++){
 const both=i<stripes.length
 if(both&&stripes[i].road===stripes[j].road)continue
 const radius=both?Math.max(20,(stripes[i].span+stripes[j].span)/2+15):28
 if(dist(points[j],p)<radius)join(i,j)
}
for(const ids of movements.flat())for(const id of ids.slice(1))join(ids[0],id)
const unique=[...new Set(groups)]
const group=i=>unique.indexOf(groups[i])
const nodes=unique.map(id=>{
 const members=points.filter((_,i)=>groups[i]===id)
 const [x,z]=[0,1].map(axis=>members.reduce((n,p)=>n+p[axis],0)/members.length)
 // 교문을 0초 기준으로 한 고정 시차. 모든 차가 다음 주기 전에 도착할 수 있도록 21초 미만이다.
 const dx=Math.round(x)-Math.round(points[0][0]),dz=Math.round(z)-Math.round(points[0][1])
 const delay=((dx*809+dz*431)%21000+21000)%21000
 return [x,z,delay]
})
const signals={nodes,heads:headNodes.map(group),stripes:stripes.map((_,i)=>group(i)),
 slots:movements.map((row,line)=>row.map((ids,i)=>{
  if(ids.length)return group(ids[0])
  // 긴 직선의 중간 정차 지점에는 가까운 교차로의 흐름을 이어 준다.
  const {pts,slots}=lanes[line],{x,z}=at({points:pts},(slots[i]+slots[i+1])/2)
  const d=nodes.map(p=>dist(p,[x,z]))
  return d.indexOf(Math.min(...d))
 }))}
// 앞차가 너무 늦게 출발하면 뒤차가 같은 정지선에 겹친다. 가감속을 제외한
// 8.5초 구간을 기준으로 앞뒤 두 구간 중 짧은 쪽에서도 6.5m 간격을 남긴다.
for(let changed=true;changed;){
 changed=false
 for(const [i,row] of signals.slots.entries()){
  const s=lanes[i].slots
  for(let j=1;j<row.length;j++){
   const gap=Math.min(s[j]-s[j-1],s[j+1]-s[j])
   const limit=nodes[row[j-1]][2]+Math.max(0,Math.floor(8500*(1-6.5/gap)))
   if(nodes[row[j]][2]>limit){nodes[row[j]][2]=limit;changed=true}
  }
 }
}
const simple=JSON.stringify({lanes,heads,stripes,edges,bridge,signals,dispatch:lanes.map(()=>63)},(_,v)=>typeof v==='number'?+v.toFixed(4):v)
writeFileSync('src/field/shared/roads.json',simple+'\n')
const plan=JSON.parse(simple)
plan.dispatch=await dispatch(plan,valid)
writeFileSync('src/field/shared/roads.json',JSON.stringify(plan)+'\n')
console.log({roads:roads.length,lanes:lanes.length,slots:lanes.reduce((s,l)=>s+l.slots.length-1,0),raw,signals:stripes.length,heads:heads.length,junctions:junctions.length,missing:roads.filter(f=>!lanes.some(l=>l.ids.includes(f.id))).map(r=>r.id)})
