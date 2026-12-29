import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

// 웹 브라우저의 주소와 정적 파일 읽기만 대체한다. 검수 서버나 개인 편집본 없이 실행한다.
test('저장 학급 지도는 검수용 옵션과 무관하게 전체 지도·교통·학교와 산책길을 연다',async t=>{
 const read=name=>JSON.parse(readFileSync(new URL('../public/map/'+name+'.json',import.meta.url),'utf8'))
 const files=[]
 globalThis.location={search:'?room=stars&style=A&pilot=8&terrain=flat&environment=off&detail=before'}
 t.after(()=>{delete globalThis.location})
 t.mock.method(globalThis,'fetch',async (path,options)=>{
  assert.equal(options?.method??'GET','GET')
  assert.match(path,/^\/map\/[a-z]+\.json$/)
  const name=path.slice(5,-5)
  files.push(name)
  return {ok:true,json:async()=>read(name)}
 })
 const m=await import('../src/town/map.ts')
 const data=await m.getData()
 assert.deepEqual(files.sort(),['links','outer','town','unjeong'])
 assert.equal(m.pilot,'')
 assert.equal(m.preset,'D')
 assert.ok(m.starsRoom&&m.fullTown&&m.trafficPilot&&m.environmentPilot&&m.detailPilot)
 assert.ok(data.boundary.length>20&&data.crossings.length>25)
 assert.equal(m.at('P0').x,47.94)
 assert.equal(m.at('P1').name,'당근놀이터')
 assert.equal(data.pads.length,8)
 assert.ok(['bus6','arena4','P9','P10'].every(id=>!m.reachable(m.at(id))))
 const {Walking}=await import('../src/town/walk.ts')
 const {neighbors}=await import('../src/town/neighbors.ts')
 const {bed}=await import('../src/town/classGarden.ts')
 const w=new Walking(data)
 for(const b of read('unjeong-solids'))w.solid.add(b)
 for(const n of neighbors)assert.ok(w.clear(n.from,n.to,.38),n.name)
 assert.ok(w.walkable(bed.x,bed.z,.8))
 for(const stop of m.lakeStops)assert.ok(w.walkable(stop.x,stop.z,1.6))
 const entrance=m.at('entrance')
 for(const target of m.landmarks.filter(m.reachable)){
  assert.ok(w.walkable(target.x,target.z,.22),target.name)
 }
 const between=(p,q)=>{
  const path=w.route(p,q)
  assert.ok(path.length,p.name+' → '+q.name)
  assert.equal(path.at(-1).x,q.x)
  assert.equal(path.at(-1).z,q.z)
 }
 for(const target of [m.at('gate'),m.at('life'),m.at('bus0'),m.lakeStop]){
  between(entrance,target);between(target,entrance)
 }
 assert.equal(m.lakeWalks.length,6)
 for(const target of m.lakeWalks){
  const stop=m.lakeStops.find(s=>s.id===target.stop)
  assert.ok(stop&&target.question)
  between(stop,target);between(target,stop)
 }
})
