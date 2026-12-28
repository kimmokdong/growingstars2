// node test/front-east.mjs. 서버 없이 원본 지도의 보행 판정에 제안한 횡단보도만 임시 적용한다.
import assert from 'node:assert/strict'
import {data,fronts,grid,map,stops} from './front-grid.mjs'
import {probes} from './road-probes.mjs'
import {Walking} from '../src/town/walk.ts'
import {gameCrossings,gateWalks,nearestCrossing} from '../src/town/crossings.ts'
import {squaredToSegment} from '../src/town/map.ts'

const [direct,extra]=await Promise.all(['east-crossings','east-extra-crossings'].map(file=>map('evidence/renewal/'+file)))
const walk=new Walking(data),original=gameCrossings.length
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const close=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.002
const lines=[...direct,...extra].map(([road,name,a,b,width,span],i)=>{
  // 본편 채택 후 실행 시에는 중복 주입하지 않는다.
  const found=gameCrossings.find(c=>c.road===road&&((close(a,c.a)&&close(b,c.b))||(close(b,c.a)&&close(a,c.b))))
  if(found)return found
  walk.solid.crossing.segment(a,b,width*.5)
  walk.preferred.segment(a,b,width*.5+.21)
  return {id:'east-'+(i+1),road,name,a,b,width,span}
})
const proposed=lines.filter(c=>!gameCrossings.includes(c))
// nearestCrossing도 동일한 후보를 보도록 검사 동안에만 메모리 배열을 확장한다.
try{
  gameCrossings.push(...proposed)
  for(const {road,name,a,b,width,span,id} of lines){
    const f=data.features.find(f=>f.layer==='road'&&f.id===road)
    assert.ok(f&&!f.bridge&&!f.tunnel&&!f.restricted&&['service','residential'].includes(f.kind),name+' 도로 조건')
    assert.equal(f.width,span)
    assert.ok(width>3&&width<4.8)
    const gap=(p,f)=>Math.sqrt(Math.min(...f.xy.slice(1).map((q,i)=>squaredToSegment(...p,...f.xy[i],...q))))
    const center=[(a[0]+b[0])*.5,(a[1]+b[1])*.5]
    assert.ok(gap(center,f)<.002,name+' 차도 중심')
    for(const p of [a,b]){
      assert.ok(gap(p,f)>span*.5+1.1,name+' 양끝 보도')
      assert.equal(nearestCrossing(...p)?.crossing.id,id)
    }
    for(const other of data.features){
      if(!['road','rail','water'].includes(other.layer)||other.id===road)continue
      assert.ok(gap(center,other)>other.width*.5+span*.5+2,name+' 타 차로·철로·하천 근접 '+other.id)
      // 평행한 고가 차로의 가장자리를 대기선의 둥근 판정 영역이 침범해도 안 된다.
      const margin=Math.min(gap(a,other),gap(b,other),...other.xy.map(p=>Math.sqrt(squaredToSegment(...p,...a,...b))))
      assert.ok(margin>(width+other.width)*.5+.24,name+' 대기선 간섭 '+other.id)
    }
  }
  const report=probes(walk.walkable,walk.route,gameCrossings,gateWalks)
  assert.deepEqual(report.errors,[])
  console.log({proposed:proposed.length,adopted:lines.length-proposed.length,probes:report.probes,edges:report.edges})
}finally{gameCrossings.length=original}

// 번호는 추가 횡단부 수에 따라 바뀌므로, 최초 조사 당시의 구역 번호 대신 각 상점 앞 좌표를 쓴다.
// 동쪽 네 구역의 독립 검사 시작점은 야당과선교 두 보행로의 철로 동쪽 끝이다.
const north={id:'북측 보행로',x:646,z:-247},south={id:'남측 보행로',x:646,z:-238.13}
const anchors=[...stops,north,south]
const groups=grid(walk.walkable,fronts,anchors,.45)
function route(p,q){
  const steps=walk.route(p,q)
  if(!steps.length||dist(steps.at(-1),q)>=.01)return '도착 실패'
  let length=0
  for(const next of steps){
    assert.ok(walk.clear(p,next,.22,false,.08),'보행 폭 '+JSON.stringify([p,next]))
    length+=dist(p,next)
    p=next
  }
  return +length.toFixed(1)
}
const result=[]
function check(start,id,x,z){
  const p=anchors.find(v=>v.id===start)
  // 출입구 면 전환이 아직 반영되기 전의 자료만 검토 당시 대기점을 사용한다.
  const q=groups.places.find(v=>v.id===id)?.pick??{x,z}
  x=q.x;z=q.z
  const sector=groups.region(p.x,p.z)
  assert.ok(sector>0&&walk.walkable(x,z,.22),id+' 양끝 보행')
  // 보도 가장자리 미세한 위치 차이는 실제 길 찾기와 같은 여유 폭에서 인접 셀로 보정한다.
  const near=[-1,0,1].some(i=>[-1,0,1].some(j=>groups.region(x+i,z+j)===sector&&
    walk.clear(q,{x:Math.round(x+i),z:Math.round(z+j)},.22,false,.08)))
  assert.ok(near,id+' 격자 연결')
  result.push({start,id,forward:route(p,q),back:route(q,p)})
}
check('bus5',1156099961,508.415,-713.336)
check('bus6',1271960080,403.846,461.625)
const east=[
  [933635308,727.195,-255.816],[880256804,776.350,-269.189],[933576856,733.881,-505.915],
  [933635283,856.059,-265.911],[933635303,825.647,-260.366],[933635300,853.036,-213.925]
]
for(const {id} of [north,south])for(const point of east)check(id,...point)
if(groups.region(north.x,north.z)===groups.region(stops[4].x,stops[4].z)){
  // 별도 고가 보행로가 실제 반영된 지도에서는 정류장부터 왕복이 되는지도 확인한다.
  for(const point of east)check(point[2]<-470?'bus5':'bus4',...point)
}
console.table(result)
// 다리까지 되돌아왔다 북상하는 야당역→송학1길은 정상 이동도 약 785m가 걸린다.
const errors=result.filter(({start,forward,back})=>{
  const limit=start==='bus5'?920:600
  return !(forward>0&&forward<limit&&back>0&&back<limit)
})
// 직행 실패가 실제 길 단절인지 긴 경로의 탐색 문제인지 구분한다. 직행 실패는 그대로 보고한다.
for(const {start,id} of errors.filter(row=>row.id===933576856)){
  const from=anchors.find(v=>v.id===start)
  const to=groups.places.find(v=>v.id===id)?.pick??{x:733.881,z:-505.915}
  const points=[from,{x:727,z:-256},{x:670,z:-271},{x:715,z:-359},to]
  const legs=steps=>steps.slice(1).map((q,i)=>route(steps[i],q))
  console.log('송학1길 구간별 진단',{start,forward:legs(points),back:legs(points.toReversed())})
}
assert.deepEqual(errors,[],'정류장·보행교에서 상점까지 왕복 길 찾기 실패 또는 과도한 우회')
