import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Vector3 } from 'three'
import { makeCreature,creatureNames } from '../src/creatures/index.ts'
import { creatureAssets } from '../src/creatures/catalog.ts'

const kinds=Object.keys(creatureNames)
const phases=['watch','approach','signal','rush','rest','defeat']
const close=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<=eps,`${a}와 ${b}의 오차가 ${eps}를 넘음`)
function pose(a,phase='watch',progress=0,time=0,hit=0){
  a.pose({phase,progress,time,hit,speed:phase==='approach'?1.69:0})
  a.root.updateMatrixWorld(true)
  return a.root.children[0]
}
const all=(a,name)=>a.root.children[0].skeleton.bones.filter(b=>b.name===name)
function point(bone,z=0){return new Vector3(0,0,z).applyMatrix4(bone.matrixWorld)}

// 실제 전투 메시와 마찬가지로 단일 관절에만 매인 정점이다. 모든 포즈에서 발밑을 연속으로 검사한다.
function lowest(mesh){
  const {position,skinIndex}=mesh.geometry.attributes,bones=mesh.skeleton.bones
  let bottom=Infinity
  for(let i=0;i<position.count;i++){
    const m=bones[skinIndex.getX(i)].matrixWorld.elements
    const y=position.getX(i)*m[1]+position.getY(i)*m[5]+position.getZ(i)*m[9]+m[13]
    bottom=Math.min(bottom,y)
  }
  return bottom
}

test('문구함 다섯 종의 높이·정점·관절·단일 메시와 도감 연결',()=>{
  assert.deepEqual(kinds,['eraser','ink','ruler','clip','owl'])
  assert.deepEqual(creatureAssets.map(a=>a.id),kinds.map(k=>'creature-'+k))
  for(const [i,asset] of creatureAssets.entries()){
    const root=asset.create()
    assert.equal(root.name,creatureNames[kinds[i]])
    assert.equal(root.children.length,1)
    const mesh=root.children[0],g=mesh.geometry
    assert.ok(mesh.isSkinnedMesh&&!Array.isArray(mesh.material))
    for(const attr of Object.values(g.attributes))assert.ok(attr.array.every(Number.isFinite))
    assert.ok(g.index.array.every(n=>n<g.attributes.position.count))
    assert.ok(g.attributes.skinIndex.array.every(n=>n<mesh.skeleton.bones.length))
    assert.ok(g.attributes.skinWeight.array.every((n,k)=>n===+(k%4===0)))
    const bounds=new Box3().setFromObject(root,true)
    close(bounds.min.y,0,.0001)
    const [lo,hi]=kinds[i]==='owl'?[1.55,1.85]:[.9,1.25]
    assert.ok(bounds.max.y>=lo&&bounds.max.y<=hi)
    assert.ok(bounds.min.x<0&&bounds.max.x>0&&bounds.min.z<0&&bounds.max.z>0)
    root.userData.assetDispose()
    assert.equal(root.children.length,0)
  }
})

test('접지와 공격 자세에서 바닥 관통이 없고 시선·외부 위치·복귀 포즈가 유지됨',()=>{
  for(const kind of kinds){
    const a=makeCreature(kind,1)
    for(const phase of phases){
      for(let i=0;i<=40;i++){
        const p=i/40,m=pose(a,phase,p,3.477*p,i%9?0:.806)
        const y=lowest(m)
        assert.ok(y>=-.0001,`${kind} ${phase} ${p} 바닥 관통 ${y}`)
        if(!(kind==='eraser'&&phase==='rush'))close(y,0,.0001)
      }
    }
    a.root.position.set(.47,.61,-1.13)
    a.root.rotation.set(.019,.772,-.084)
    a.root.scale.set(1.067,1.034,.957)
    const matrices=()=>pose(a,'watch',0,1.177).skeleton.bones.map(b=>b.matrixWorld.toArray())
    const prior=matrices(),root=a.root.matrix.toArray()
    for(const phase of phases){
      pose(a,phase,.673,.117,.481)
      assert.deepEqual(a.root.matrix.toArray(),root)
    }
    assert.deepEqual(matrices(),prior)
    pose(a,'watch',0,2.598-.7162)
    for(const eye of all(a,'눈'))assert.ok(eye.scale.y<.1)
    pose(a,'watch',0,1.17)
    for(const eye of all(a,'눈'))assert.ok(eye.scale.y>.99)
    a.dispose()
  }
})

test('토끼 두 마리는 실루엣을 공유하며 배색과 대기 시간이 다르고 착지 때 발이 땅에 닿음',()=>{
  const a=makeCreature('eraser',0),other=makeCreature('eraser',1)
  const x=pose(a),y=pose(other)
  assert.deepEqual(x.geometry.attributes.position.array,y.geometry.attributes.position.array)
  assert.notDeepEqual(x.geometry.attributes.color.array,y.geometry.attributes.color.array)
  assert.notDeepEqual(all(a,'말랑 귀')[0].matrixWorld.toArray(),all(other,'말랑 귀')[0].matrixWorld.toArray())
  const high=new Box3().setFromObject(a.root,true).max.y
  pose(a,'signal',1)
  assert.ok(new Box3().setFromObject(a.root,true).max.y<high*.91)
  assert.ok(lowest(pose(a,'rush',.52))>.035)
  close(lowest(pose(a,'rush',.925)),0)
  a.dispose();other.dispose()
})

test('세 번 발사할 때 잉크 입구와 책 날개의 위치가 월드 투사체 기준과 일치함',()=>{
  const ink=makeCreature('ink'),owl=makeCreature('owl')
  const idleWidth=new Box3().setFromObject(owl.root,true).max.x
  for(const p of [.1,.5,.9]){
    for(const t of [.13,.42,.91,1.33,1.79]){
      pose(ink,'rush',p,t)
      const q=point(all(ink,'잉크 입')[0],.063)
      close(q.x,0);close(q.y,.66,.031);close(q.z,.6,.032)
      pose(owl,'rush',p,t)
      for(const wing of all(owl,'책 날개')){
        const v=point(wing)
        close(Math.abs(v.x),.386,.002);close(v.y,.96,.082)
      }
    }
  }
  pose(owl,'signal',.999)
  assert.ok(new Box3().setFromObject(owl.root,true).max.x>idleWidth)
  ink.dispose();owl.dispose()
})

test('줄자가 공격 판정 구간에 반경 1.775m로 왼쪽에서 오른쪽까지 회전함',()=>{
  const a=makeCreature('ruler')
  let angle=-Infinity
  for(let i=0;i<=28;i++){
    const p=.45+.35*i/28
    pose(a,'rush',p,p*1.71)
    const q=point(all(a,'줄자 끝')[0])
    close(q.y,.523);close(Math.hypot(q.x,q.z),1.775)
    assert.ok(Math.atan2(q.x,q.z)>angle)
    angle=Math.atan2(q.x,q.z)
    close(angle,(i/28-.5)*2.298,.001)
  }
  pose(a,'rest',.3)
  assert.ok(point(all(a,'줄자 끝')[0]).length()<1)
  a.dispose()
})

test('두 집게는 서로 관통하지 않고 돌진 뒤 플레이어 쪽에서 닫힘',()=>{
  const a=makeCreature('clip')
  for(let i=0;i<=60;i++){
    const p=i/60
    pose(a,'rush',p,.01+.052*i)
    const [left,right]=[all(a,'집게 턱').slice(0,2),all(a,'집게 턱').slice(2)]
    for(const [j,pair] of [left,right].entries()){
      const [lower,upper]=pair.map(b=>point(b,.26))
      const sign=j===0?-1:1
      assert.ok(lower.x*sign>.131&&upper.x*sign>.131,`${j}번째 집게가 중심을 침범함 (${p})`)
      if(p>.27&&p<.73)assert.ok(upper.distanceTo(lower)>.29)
      if(p>.9){
        close(upper.distanceTo(lower),.134)
        close((upper.y+lower.y)/2,.62,.072)
        close(lower.z,.63,.048)
      }
    }
  }
  a.dispose()
})

test('예고에서 공격으로, 공격에서 회복으로 넘어갈 때 관절이 순간 이동하지 않음',()=>{
  for(const kind of kinds){
    const a=makeCreature(kind)
    const snapshot=(phase,p)=>pose(a,phase,p,1.907).skeleton.bones.flatMap(b=>b.matrixWorld.toArray())
    for(const [from,to] of [['signal','rush'],['rush','rest']]){
      const before=snapshot(from,1),after=snapshot(to,0)
      close(Math.max(...after.map((x,j)=>Math.abs(x-before[j]))),0)
    }
    a.dispose()
  }
})

test('공유 표면과 개별 리그를 한 번씩 해제하고 중복 해제도 안전함',()=>{
  const models=kinds.map((k,i)=>makeCreature(k,i))
  const map=models[0].root.children[0].material.map
  let count=0
  map.addEventListener('dispose',()=>count++)
  for(const [i,a] of models.entries()){
    const m=a.root.children[0]
    assert.equal(m.material.map,map)
    let geometry=0,material=0
    m.geometry.addEventListener('dispose',()=>geometry++)
    m.material.addEventListener('dispose',()=>material++)
    a.dispose();a.dispose()
    assert.equal(geometry,1);assert.equal(material,1)
    assert.equal(count,+(i===models.length-1))
  }
})
