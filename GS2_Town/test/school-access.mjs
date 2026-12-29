// 저장 학급 원본으로 모든 텃밭과 안내 지점을 양방향 검사한다.
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {plotApproach,plotOwner,plotSites,atPlotSite} from '../src/field/shared/plotSites.ts'
globalThis.location={search:'?room=stars'}
const read=file=>JSON.parse(readFileSync(file,'utf8'))
globalThis.fetch=async url=>({ok:true,json:async()=>read('public'+url)})
const map=await import('../src/town/map.ts')
const data=await map.getData()
const {trailMarks,owlClearing}=await import('../src/field/shared/outings.ts')
const {createStarsWorld}=await import('../server/world.mjs')
const world=createStarsWorld(join(tmpdir(),'gs2-survey-'+process.pid+'.json'))
const entrance=map.at('entrance')
const bedList=Array.from({length:24},(_,i)=>({id:plotOwner(i),name:(i+1)+'번 텃밭',...plotApproach(plotOwner(i))}))
const goals=[...map.landmarks.filter(map.reachable).filter(p=>p.id!=='battle'),{...map.at('battle'),name:'새암 북쪽 숲',x:-578,z:-362,stop:'bus1'},
 ...map.lakeStops,...map.lakeWalks,...trailMarks,owlClearing,map.brookDeck,{id:'sap',name:'새암 수액 나무',x:-569,z:-163.65,stop:'bus1'},
 ...bedList,...plotSites.slice(1)]
const routes=[],issues=[]
function check(a,b){
 const walk=world.route(a,b)
 let d=0,prev=a
 for(const q of walk){
  d+=Math.hypot(q.x-prev.x,q.z-prev.z)
  if(!world.walkable(q.x,q.z,.18))issues.push({a:a.id,b:b.id,at:q})
  prev=q
 }
 const end=Math.hypot(prev.x-b.x,prev.z-b.z)
 if(end>.5)issues.push({a:a.id,b:b.id,missing:end})
 routes.push({from:a.id,to:b.id,m:Math.round(d),segments:walk.length})
}
for(const p of goals){
 const from=goals.find(q=>q.id===p.stop)??entrance
 if(from===p)continue
 if(!world.walkable(p.x,p.z))issues.push({blocked:p.id})
 check(from,p);check(p,from)
}
for(const bed of bedList){
 assert.equal(atPlotSite(bed)?.id,'farm')
 for(const p of plotSites.slice(1)){check(p,bed);check(bed,p)}
}
const buildings=data.features.filter(f=>f.layer==='building'&&!f.base&&f.xy.length>=3)
const stops=goals.filter(p=>!p.id.startsWith('bus'))
const sorted=buildings.map(f=>{
 const [x,z,u,v]=f.bounds
 const centre={x:(x+u)/2,z:(z+v)/2}
 const distances=stops.map(a=>({name:a.name,d:Math.hypot(a.x-Math.max(x,Math.min(a.x,u)),a.z-Math.max(z,Math.min(a.z,v)))})).sort((a,b)=>a.d-b.d)
 const name=f.plaza?.title||f.name||f.number||f.frontage?.stores?.[0]?.[0]||''
 return {id:f.id,name,kind:f.kind,centre,near:distances[0].name,metres:Math.round(distances[0].d)}
}).filter(b=>map.inPlayArea(b.centre)).sort((a,b)=>b.metres-a.metres)
const commercial=sorted.filter(b=>b.name&&['commercial','office','retail'].includes(b.kind))
const env=read('src/town/environment.json'),invalid=[]
const ids=new Set()
for(const [id,kind,x,z,angle,k] of env.items){
 if(ids.has(id)||![x,z,angle,k].every(Number.isFinite)||!env.types[kind]||k<=0)invalid.push(id)
 ids.add(id)
}
const summary={routes:routes.length,goals:goals.length,issues:issues.length,buildings:sorted.length,far:sorted.filter(b=>b.metres>100).length,commercial:commercial.length,env:env.items.length,invalid:invalid.length}
mkdirSync('evidence/school-plot',{recursive:true})
writeFileSync('evidence/school-plot/access.json',JSON.stringify({summary,routes,issues,buildings:sorted,commercial,invalid},null,2))
console.log(summary,issues.slice(0,5),commercial.slice(0,4))
assert.equal(invalid.length,0)
assert.deepEqual(issues,[])
