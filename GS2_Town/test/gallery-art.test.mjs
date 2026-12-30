import {test} from 'node:test'
import assert from 'node:assert/strict'
import {collect, walkable, entry, extent, cases, gallerySpots} from '../src/gallery/layout.ts'
import {garden} from '../src/gallery/garden.ts'
import {release} from '../src/school/craft.ts'
import {species} from '../src/field/shared/bugs.ts'
import {Box3,Vector3} from 'three'

const spots=gallerySpots()
const near=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
test('입구에서 전시대 다섯 곳과 출구까지 서로 섞이지 않는 관람 지점',()=>{
  assert.equal(spots.length,6)
  assert.equal(new Set(spots.map(s=>s.id)).size,6)
  assert.ok(spots.every(s=>near(entry,s)>s.range))
  for(const s of spots){
    const at=s.stand
    assert.ok(walkable(at.x,at.z,.31))
    assert.ok(near(s,at)<s.range)
    assert.deepEqual(spots.filter(q=>near(q,at)<q.range).map(q=>q.id),[s.id])
    assert.ok(s.el>0&&s.el<Math.PI*.5&&s.span>0&&s.width>0)
  }
})
test('지름 62cm의 학생이 8cm 간격으로 모든 관람 지점에 걸어서 도착',()=>{
  const step=.08,queue=[[0,0]],seen=new Set(['0,0']),remain=new Set(spots)
  // 격자 한 칸 사이에서도 가구 귀퉁이를 통과하지 못하도록 반걸음의 여유를 둔다.
  for(let i=0;i<queue.length&&remain.size;i++){
    const [u,v]=queue[i]
    const p={x:entry.x+u*step,z:entry.z+v*step}
    for(const s of remain) if(near(s.stand,p)<step)remain.delete(s)
    for(const [a,b] of [[u+1,v],[u-1,v],[u,v+1],[u,v-1]]){
      const key=a+','+b
      if(seen.has(key))continue
      seen.add(key)
      if(walkable(entry.x+a*step,entry.z+b*step,.31+step*.5))queue.push([a,b])
    }
  }
  assert.deepEqual([...remain].map(s=>s.id),[])
})
test('회전된 모험 전시대, 유리 수조, 출입문 기둥 및 벽을 통과할 수 없음',()=>{
  for(const box of Object.values(cases)){
    assert.equal(walkable(box.x,box.z),false)
    for(const sign of [-1,1]){
      const x=sign*box.w*.499,z=sign*box.d*.499
      assert.equal(walkable(box.x+Math.cos(box.angle)*x+Math.sin(box.angle)*z,
        box.z-Math.sin(box.angle)*x+Math.cos(box.angle)*z,0),false)
    }
  }
  for(const [x,z] of [[1.04+1.15,3.87],[extent.x,0],[0,-extent.z],[0,NaN],[Infinity,1]])assert.ok(!walkable(x,z))
})
const photo='data:image/jpeg;base64,QUJDRA=='
test('공개작 120점에서 모형은 분류별로 하나만, 모든 사진과 완주 배지는 보존',()=>{
  const items=['life','fish','quest','battle','explore']
  const rows=items.flatMap(item=>Array.from({length:24},(_,i)=>({item,ts:225500+i,
    name:'가상 학생',owner:'비공개 식별자',point:'P'+(i%12),photo,
    variant:i%2?'stag-0':'butterfly-3',arena:['battle','arena1','arena2','arena3','arena4','arena5'][i%6],
    fish:['koi','loach','silver','sunny'][i%4]})))
  const shown=collect(rows)
  assert.deepEqual(shown.life,['butterfly-3','stag-0'])
  assert.deepEqual(shown.fish,['koi','loach','silver','sunny'])
  assert.deepEqual(shown.battle,['clip','eraser','ink','owl','paper','ruler'])
  assert.equal(shown.quest,24)
  assert.equal(shown.explore.length,24)
  assert.deepEqual(shown.explore[11],{photo,point:'P11'})
  assert.doesNotMatch(JSON.stringify(shown),/가상 학생|식별자|owner|name|22550/)
  assert.deepEqual(collect([]),{fish:[],battle:[],quest:0,life:[],explore:[]})
})
test('기존 공개본과 각 도전 장소의 모형 대응',()=>{
  const map={battle:'paper',arena1:'eraser',arena2:'ink',arena3:'clip',arena4:'owl',arena5:'ruler'}
  for(const [arena,kind] of Object.entries(map))assert.deepEqual(collect([{item:'battle',arena}]).battle,[kind])
  const old=collect(['battle','fish','explore','life','quest'].map(item=>({item})))
  assert.deepEqual(old,{battle:['paper'],fish:[],explore:[],life:[],quest:1})
  const retired=collect([{item:'life',kind:1},{item:'life',variant:'0'},{item:'fish',fish:'retired'}])
  assert.deepEqual(retired,collect([]))
})
test('온실에는 잡은 무늬만 전시하고 1~24개일 때도 꽃과 간판 사이에서 등이 앞을 향한다',()=>{
  const room=garden()
  const frame=new Set(room.root.children)
  const keys=Object.keys(species).flatMap(id=>species[id].patterns.map((_,i)=>id+'-'+i))
  const pins=()=>room.root.children.filter(node=>!frame.has(node))
  try{
    for(let n=1;n<=24;n++){
      const shared=keys.slice(0,n).map(variant=>({item:'life',variant}))
      room.update(collect([...shared,shared[0]]))
      const models=pins()
      assert.equal(models.length,n)
      const boxes=[]
      for(const node of models){
        const box=new Box3().setFromObject(node,true)
        assert.ok(box.min.x> -1.3&&box.max.x<1.3&&box.min.y>1.31&&box.max.y<2.23,node.name+' '+n)
        assert.ok(new Vector3(0,1,0).applyQuaternion(node.quaternion).z>.95)
        assert.ok(new Vector3(0,0,1).applyQuaternion(node.quaternion).y>.95)
        assert.ok(boxes.every(other=>!box.intersectsBox(other)),node.name+' '+n)
        boxes.push(box)
      }
      if(n===1)assert.equal(models[0].position.x,0)
    }
    room.update(collect([]))
    assert.equal(pins().length,0)
  }finally{room.dispose();release(room.root)}
})
test('외부 주소와 잘못된 사진·위치 코드는 전시하지 않음',()=>{
  const samples=['https://example.invalid/test.jpg','data:image/svg+xml;base64,QUJDRA==',
    'data:image/jpeg;base64,!', 'data:image/png;base64,'+'a'.repeat(1500001),null]
  assert.deepEqual(collect(samples.map(photo=>({photo,item:'explore'}))).explore,[])
  assert.deepEqual(collect([{item:'explore',photo,point:'P12'}]).explore,[{photo,point:''}])
})
