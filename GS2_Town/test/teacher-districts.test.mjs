import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

globalThis.location={search:'?room=stars'}
const {districts}=await import('../src/field/shared/districts.ts')
const {districtPanel,districtRim}=await import('../src/teacher-district-map.ts')
const {DistrictDraft,districtPreview}=await import('../src/teacher-districts.ts')
const {layoutFile}=await import('../src/teacher-zones.ts')
delete globalThis.location

const initial={epoch:'first',layoutRev:8}
const ids=districts.slice(1).map(d=>d.id)

test('교사 지도와 목록은 운정 지도 외곽과 서버가 판정하는 일곱 권역을 그대로 쓴다',()=>{
 const {area}=JSON.parse(readFileSync(new URL('../public/map/unjeong.json',import.meta.url),'utf8'))
 assert.equal(districtRim,area.boundary.map(p=>p.join(',')).join(' '))
 const html=districtPanel()
 const background=readFileSync(new URL('../public/map/teacher-districts.svg',import.meta.url),'utf8')
 const view=html.match(/<svg data-district-map[^>]+viewBox="([^"]+)"/)[1]
 assert.ok(background.includes('viewBox="'+view+'"'))
 assert.doesNotMatch(background,/NaN|undefined|<script|<image/)
 assert.equal(districts.length,7)
 assert.equal(html.match(/role="switch"/g).length,12)
 for(const {id,name,xy,label} of districts){
  assert.equal(html.split('data-district="'+id+'"').length,3)
  assert.ok(html.includes('<polygon class="tz-fill" points="'+xy.map(p=>p.join(',')).join(' ')+'"'))
  assert.ok(html.includes('class="tz-label" transform="translate('+label.join(' ')+')"'))
  assert.ok(html.includes(name))
 }
 assert.match(html,/<button [^>]*data-district="school"[^>]*disabled/)
})

test('학교는 고정하고, 64개 직접 선택 조합을 저장 전에만 변경하며 서버에 원래 순서로 보낸다',()=>{
 for(let mask=0;mask<64;mask++){
  const draft=new DistrictDraft(initial)
  const chosen=ids.filter((_,i)=>mask&(1<<i))
  for(const id of ['school','미등록',...chosen.slice().reverse()])draft.toggle(id)
  assert.equal(draft.selected.has('school'),false)
  assert.equal(draft.changed,!!mask)
  assert.deepEqual(draft.payload(initial),mask?{closed:chosen,revision:8}:undefined)
  for(const id of chosen)draft.toggle(id)
  assert.equal(draft.changed,false)
 }
 assert.deepEqual(initial,{epoch:'first',layoutRev:8})
})

test('전체 개방·학교만·직접 선택 미리보기는 새로 닫는 곳의 인원만 합산한다',()=>{
 const s={...initial,closedDistricts:['oreum','lakeWest']}
 const draft=new DistrictDraft(s)
 const areas={revision:8,counts:{lakeEast:5},districts:{school:14,saeam:1,oreum:8,lakeWest:3,lakeEast:2}}
 assert.equal(draft.preset,'custom')
 draft.choose('all')
 assert.deepEqual(draft.payload(s),{closed:[],revision:8})
 assert.match(districtPreview(draft,areas,8).note,/세부 활동 구역/)
 draft.choose('school')
 assert.deepEqual(draft.payload(s),{closed:ids,revision:8})
 assert.match(districtPreview(draft,areas,8).note,/3명이 교실로/)
 draft.choose('custom')
 draft.toggle('oreum')
 draft.toggle('saeam')
 const {note,changes}=districtPreview(draft,areas,8)
 assert.match(changes,/열기 · 오름공원/)
 assert.match(changes,/닫기 · 소리천/)
 assert.match(note,/2명이 교실로/)
 assert.doesNotMatch(districtPreview(draft,areas,9).note,/\d명/)
 assert.doesNotMatch(districtPreview(draft,{...areas,districts:undefined},8).note,/\d명/)
 assert.doesNotMatch(districtPreview(draft).note,/\d명/)
 assert.deepEqual(s.closedDistricts,['oreum','lakeWest'])
 assert.equal(new DistrictDraft(s).changed,false)
})

test('배치가 갱신되거나 학급이 재시작되면 이전 초안으로 덮어쓸 수 없다',()=>{
 const draft=new DistrictDraft(initial)
 draft.toggle('south')
 const changes=[{layoutRev:9},{layoutRev:undefined},{epoch:'second'},{closedDistricts:['saeam']}]
 for(const update of changes){
  const next={...initial,...update}
  assert.ok(draft.stale(next))
  assert.equal(draft.payload(next),undefined)
  assert.equal(draft.matches(next),false)
 }
 const applied={...initial,layoutRev:9,closedDistricts:['south']}
 assert.equal(draft.matches(applied),true)
 assert.equal(new DistrictDraft(applied).changed,false)
 assert.equal(draft.payload(applied),undefined)
})

test('세부 활동 배치 내보내기는 권역 개방 설정을 섞지 않는다',()=>{
 const base={schema:'field',mapVersion:'town',areas:[]}
 const layout={...base,closedDistricts:['south'],areas:[{id:'lab',open:false}]}
 assert.deepEqual(layoutFile({layout,base,revision:3}),{...base,areas:layout.areas})
})
