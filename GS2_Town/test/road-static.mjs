// node test/road-static.mjs. 외부·서버 접속 없이 저장한 지도 도형과 통행 폭을 검사한다.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {Walking} from '../src/town/walk.ts'
import {squaredToSegment} from '../src/town/map.ts'
import {gameCrossings,gateWalks,nearestCrossing} from '../src/town/crossings.ts'
import {probes} from './road-probes.mjs'
const read=async key=>JSON.parse(await readFile(new URL('../public/map/'+key+'.json',import.meta.url),'utf8'))
const [base,outer,links]=await Promise.all(['town','outer','links'].map(read))
const data={...base,features:[...base.features,...outer.features],trails:[...base.trails,...links.trails]}
const walk=new Walking(data)
const out=new URL('../evidence/road-fix/',import.meta.url)
const result=probes(walk.walkable,walk.route,gameCrossings,gateWalks)
for(const {id,a,b,width,span,road} of gameCrossings){
 const f=data.features.find(f=>f.id===road&&f.layer==='road')
 assert.ok(f&&!f.tunnel&&!f.bridge&&!f.restricted&&!['construction','trunk','trunk_link'].includes(f.kind),id+' 도로 출처')
 assert.equal(f.width,span)
 const d=(x,z)=>Math.sqrt(Math.min(...f.xy.slice(1).map(([u,v],i)=>squaredToSegment(x,z,...f.xy[i],u,v))))
 assert.ok(d((a[0]+b[0])/2,(a[1]+b[1])/2)<.002,id+' 차도 중심 일치')
 for(const pt of [a,b]){
   assert.ok(d(...pt)>span/2+1.1,id+' 인도 연결')
   assert.equal(nearestCrossing(...pt)?.crossing.id,id)
 }
 assert.ok(width>3&&width<4.8)
}
assert.equal(new Set(gameCrossings.map(q=>q.id)).size,gameCrossings.length)
await mkdir(out,{recursive:true})
await writeFile(new URL('static.json',out),JSON.stringify(result,null,2)+'\n')
console.log({count:result.count,pairs:result.pairs,probes:result.probes,edges:result.edges,errors:result.errors.slice(0,18)})
assert.deepEqual(result.errors,[])
