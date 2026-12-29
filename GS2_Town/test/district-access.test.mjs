import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {StarsRoom} from '../server/stars.mjs'
import {Classroom} from '../server/session.mjs'
import {visibleLayout} from '../server/field/layout.mjs'
import {closedDistrict,districtAt,districts} from '../src/field/shared/districts.ts'
import {makeGround} from '../src/field/shared/ground.ts'
import {landmarks,lakeStops} from '../src/town/map.ts'

const now=Date.UTC(2026,11,29,3)
const others=districts.slice(1).map(d=>d.id)
const [west,east]=lakeStops
let seq=0
function setup(t){
 const dir=mkdtempSync(join(tmpdir(),'gs2-district-'))
 t.after(()=>rmSync(dir,{recursive:true,force:true}))
 const file=join(dir,'class.json')
 const room=new StarsRoom(file,now)
 const world=room.field.world
 const send=(type,data={},as='teacher',who='s01')=>
  room.command(as,who,{type,data,epoch:room.s.epoch,id:'district-'+ ++seq},now)
 const save=(closed,revision=world.revision)=>send('district-access',{closed,revision})
 const joinAt=(who,point)=>{
  const p=room.pupil(who)
  send('join',{},'student',who)
  for(const zone of ['hall','yard','town'])send('zone',{zone},'student',who)
  const put=()=>room.position(who,{x:point.x,z:point.z,yaw:0,move:false,zone:'town',warp:p.warp},now)
  assert.ok(put())
  return {p,put}
 }
 return {room,world,send,save,joinAt,file}
}

test('운정 권역의 번호·대표 지점과 공유 경계가 교사 지도와 학생 보행 판정에서 일치한다',()=>{
 const stops=[...landmarks.filter(p=>/^bus[0-5]$/.test(p.id)),...lakeStops]
 assert.deepEqual(stops.map(p=>districtAt(p.x,p.z)?.id),['school','saeam','saeam','oreum','yadang','yadang','lakeWest','lakeEast'])
 const ground=makeGround({areas:[],bins:[],habitats:[],closedDistricts:others})
 for(const d of districts){
  const [x,z]=d.label
  assert.equal(districtAt(x,z)?.id,d.id)
  assert.equal(ground.blocked(x,z),d.id!=='school')
  assert.equal(closedDistrict(others,x,z)?.id,ground.closedAt(x,z)?.id)
 }
 assert.equal(ground.blocked(0,99,.2),false)
 assert.equal(ground.blocked(0,99.9,.2),true)
 assert.equal(closedDistrict(others,0,100)?.id,'south')
 assert.equal(ground.closedAt(0,100)?.id,'south')
})

test('처음에는 모두 열리고 저장 학급 교사만 유효한 개방 설정을 바꾼다',t=>{
 const {room,world,send,save}=setup(t)
 assert.ok(world.layout.areas.every(a=>a.open))
 assert.deepEqual(room.snapshot('teacher').closedDistricts,[])
 assert.equal(save([]).changed,false)
 assert.equal(world.revision,0)
 for(const ids of [['school'],['unknown'],['oreum','oreum'],[42],undefined,{},null]){
  assert.throws(()=>save(ids))
 }
 send('join',{},'student')
 for(const as of ['student','tv'])assert.throws(()=>send('district-access',{closed:others,revision:0},as))
 assert.equal(world.revision,0)
 const demo=new Classroom(now)
 assert.throws(()=>demo.command('teacher','s01',{type:'district-access',data:{closed:others,revision:0},epoch:demo.s.epoch,id:'district-test'},now))
 assert.equal(save(['lakeEast','saeam']).changed,true)
 assert.deepEqual(world.layout.closedDistricts,['saeam','lakeEast'])
 assert.throws(()=>save([],0),/다른 창/)
 assert.deepEqual(room.snapshot('student','s01').closedDistricts,['saeam','lakeEast'])
 assert.equal(save(['saeam','lakeEast']).changed,false)
 assert.equal(world.revision,1)
})

test('권역을 닫으면 해당 학생만 교실로 돌아가고 닫힌 위치 패킷과 우회 진입을 거부한다',t=>{
 const {room,world,save,joinAt}=setup(t)
 const a=joinAt('s01',west),b=joinAt('s02',east)
 const before=a.p.warp
 const counts=room.field.live('teacher',null,now,new Map()).areas.districts
 assert.equal(counts.lakeWest,1)
 assert.equal(counts.lakeEast,1)
 save(['lakeWest'])
 assert.equal(a.p.zone,'class')
 assert.ok(a.p.warp>before)
 assert.equal(a.p.position,null)
 assert.match(a.p.latest,/호수공원/)
 assert.equal(b.p.zone,'town')
 assert.ok(b.put())
 assert.equal(world.walkable(west.x,west.z),false)
 assert.equal(world.trafficStep(west.x,west.z),false)
 assert.equal(world.nearest(west),undefined)
 assert.equal(world.reach(west,10).distance(west),Infinity)
 assert.equal(room.position('s02',{...b.p.position,x:west.x,z:west.z},now),undefined)
 assert.equal(b.p.position.x,east.x)
 save([])
 assert.ok(world.walkable(west.x,west.z))
 assert.ok(room.position('s02',{...b.p.position,x:west.x,z:west.z},now))
 assert.equal(a.p.zone,'class')
})

test('구역 개방과 편집기 배치를 따로 저장하고 서버 재시작·활동 초기화 후에도 유지한다',t=>{
 const {file,room,world,save,send}=setup(t)
 const {schema,mapVersion}=world.layout
 send('field-layout',{patch:{areas:[{id:'west',open:false}]}})
 save(others)
 assert.equal(world.layout.areas.find(a=>a.id==='west').open,false)
 const copy=visibleLayout(world.layout,'student')
 assert.deepEqual(copy.closedDistricts,others)
 assert.ok(!('digs' in copy))
 send('field-layout',{patch:{schema,mapVersion,closedDistricts:[]}})
 assert.deepEqual(world.layout.closedDistricts,others)
 assert.ok(world.layout.areas.every(a=>a.open))
 room.save()
 const fresh=new StarsRoom(file,now+10)
 assert.deepEqual(fresh.snapshot('teacher').closedDistricts,others)
 assert.equal(fresh.field.world.walkable(east.x,east.z),false)
 assert.ok(fresh.field.world.walkable(30.5,3.5))
 const raw=JSON.parse(readFileSync(file+'.layout.json','utf8'))
 delete raw.closedDistricts
 raw.edits.areas=[{id:'west',open:false}]
 writeFileSync(file+'.layout.json',JSON.stringify(raw))
 const legacy=new StarsRoom(file,now+20)
 assert.deepEqual(legacy.field.world.layout.closedDistricts,[])
 assert.equal(legacy.field.world.layout.areas.find(a=>a.id==='west').open,false)
})
