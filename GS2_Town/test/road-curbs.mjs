// node test/road-curbs.mjs. 횡단보도 네 모퉁이의 20~22cm 접촉 구간과 차도 침범을 대조한다.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {Walking} from '../src/town/walk.ts'
import {gameCrossings,gateWalks,nearestCrossing} from '../src/town/crossings.ts'
import {probes} from './road-probes.mjs'
const read=async key=>JSON.parse(await readFile(new URL('../public/map/'+key+'.json',import.meta.url),'utf8'))
const [base,outer,links]=await Promise.all(['town','outer','links'].map(read))
const data={...base,features:[...base.features,...outer.features],trails:[...base.trails,...links.trails]}
const walk=new Walking(data)
const normal=probes(walk.walkable,walk.route,gameCrossings,gateWalks)
assert.deepEqual(normal.errors,[])
const report={crossings:normal.count,ordinaryPaths:normal.pairs,ordinaryPoints:normal.probes,curbs:[],unavailable:[],blocked:0,points:0}
for(const {id,a,b,width,span} of gameCrossings){
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]),dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length
 for(const side of [-1,1])for(const end of [-1,1]){
   // 차선 곡률과 교차로에 따라 같은 측정 위치가 이미 보행 가능한 곳 또는 막힌 곳일 수도 있다.
   const tangent=end*(width/2+2),offset=side*(span*.5+.14+.208)
   const start={x:.5*(a[0]+b[0])+dx*offset-dz*tangent,z:.5*(a[1]+b[1])+dz*offset+dx*tangent}
   if(!walk.walkable(start.x,start.z,.2)||walk.walkable(start.x,start.z,.22)){
     report.unavailable.push({id,start})
     continue
   }
   const nearest=nearestCrossing(start.x,start.z)
   assert.equal(nearest?.crossing.id,id)
   assert.deepEqual(nearest.to,side>0?a:b)
   const [x,z]=nearest.to
   const path=walk.route(start,{x,z})
   assert.ok(path.length>1&&Math.hypot(path.at(-1).x-x,path.at(-1).z-z)<.001,id+' 반대편 보도')
   let prev=start,walked=0
   for(const point of path){
     const len=Math.hypot(point.x-prev.x,point.z-prev.z),steps=Math.ceil(len/.01)
     for(let i=1;i<=steps;i++){
       assert.ok(walk.walkable(prev.x+(point.x-prev.x)*i/steps,prev.z+(point.z-prev.z)*i/steps,.2),id+' 차도·장애물 침범')
       report.points++
     }
     walked+=len;prev=point
   }
   assert.ok(walked<span+18,id+' 과도한 우회')
   report.curbs.push({id,side,end,start,walked})
   const denied={x:start.x-dx*side*.027,z:start.z-dz*side*.027}
   assert.equal(walk.walkable(denied.x,denied.z,.2),false,id+' 실제 차도')
   assert.deepEqual(walk.route(denied,{x,z}),[],id+' 차도 위에서 출발 금지')
   assert.deepEqual(walk.route({x,z},denied),[],id+' 차도 위로 도착 금지')
   report.blocked++
 }
}
assert.ok(report.curbs.length>=gameCrossings.length*3)
assert.equal(report.curbs.filter(p=>p.id==='X1').length,4)
assert.equal(report.blocked,report.curbs.length)
const root=new URL('../evidence/renewal/road-guide/',import.meta.url)
await mkdir(root,{recursive:true})
await writeFile(new URL('curbs.json',root),JSON.stringify(report,null,2)+'\n')
console.log({crossings:report.crossings,ordinaryPaths:report.ordinaryPaths,ordinaryPoints:report.ordinaryPoints,
 curbs:report.curbs.length,points:report.points,blocked:report.blocked,unavailable:report.unavailable.length})
