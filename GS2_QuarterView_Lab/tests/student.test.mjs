import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Simulation } from '../src/simulation.ts'
import { createStudent } from '../src/student.ts'

const styles = ['A', 'B', 'C']
const ratios = { A: 3, B: 4, C: 5.5 }
const initial = new Simulation([]).hero

// 45°/48° 직교 카메라에서 화면 위쪽 축을 향하는 단위 벡터.
const elevation = Math.PI * 48 / 180
const diagonal = -Math.sin(elevation) * Math.SQRT1_2
const screenUp = new Vector3(diagonal, Math.cos(elevation), diagonal)

test('중립 키 약 1.45m, A/B/C의 머리 비율과 기본 화면에서 주인공 전신 13~16%', () => {
  for (const style of styles) for (const role of ['hero', 'pink', 'mint', 'violet', 'blue']) {
    const {root, pose} = createStudent(style, role, 0)
    const mesh = root.children[0]
    root.rotation.y = initial.yaw
    pose(initial)
    root.updateMatrixWorld(true)
    const {position, skinIndex} = mesh.geometry.attributes
    const v = new Vector3()
    let height = 0, headMax = -Infinity, headMin = Infinity, high = -Infinity, low = Infinity
    for (let i=0; i<position.count; i++) {
      mesh.getVertexPosition(i, v).applyMatrix4(mesh.matrixWorld)
      height = Math.max(height, v.y)
      if (mesh.skeleton.bones[skinIndex.getX(i)].name === '머리') {
        headMin = Math.min(headMin, v.y)
        headMax = Math.max(headMax, v.y)
      }
      high = Math.max(high, v.dot(screenUp))
      low = Math.min(low, v.dot(screenUp))
    }
    const ratio = height / (headMax - headMin)
    assert.ok(Math.abs(height-1.45) < .025, [style,role,height].join(' '))
    assert.ok(Math.abs(ratio-ratios[style]) < .25, [style,role,ratio].join(' '))
    if (role === 'hero') {
      const coverage = (high-low) / 8.5
      assert.ok(coverage >= .13 && coverage <= .16, style+' '+coverage)
    }
  }
})

// 각 정점은 정확히 한 관절의 로컬 좌표다. 셰이더와 같은 방식으로 좌표를 계산한다.
function bindPoints(mesh) {
  const {position,skinIndex,skinWeight} = mesh.geometry.attributes
  return Array.from({length:position.count}, (_,i) => {
    assert.equal(skinWeight.getX(i),1)
    assert.equal(skinWeight.getY(i)+skinWeight.getZ(i)+skinWeight.getW(i),0)
    const bone = mesh.skeleton.bones[skinIndex.getX(i)]
    return {v:new Vector3().fromBufferAttribute(position,i),bone}
  })
}

test('세 화풍에서 14개 동작을 각 61회 검사해 모든 정점이 유한하고 바닥을 뚫지 않는지 확인', () => {
  const actions = ['idle','walk','run','attack','attack','attack','dodge','whirl','star','fish','gather','hurt','cast','catch']
  const world = new Vector3()
  for (const style of styles) {
    const {root,pose} = createStudent(style,'hero',0)
    const points = bindPoints(root.children[0])
    for (const [index,action] of actions.entries()) for (let frame=0; frame<=60; frame++) {
      const combo = action === 'attack' ? index-3 : 0
      pose({action,phase:frame/60,time:frame/120,move:1,combo})
      root.updateMatrixWorld(true)
      for (const {v,bone} of points) {
        world.copy(v).applyMatrix4(bone.matrixWorld)
        if (!Number.isFinite(world.x+world.y+world.z) || world.y < -.001)
          assert.fail([style,action,combo,frame,bone.name,world.toArray()].join(' '))
      }
    }
  }
})

test('한 주기를 120등분했을 때 골반이 갑자기 떨어지지 않고, 걷는 동안 한 발 이상 접지', () => {
  const pt = new Vector3()
  for (const style of styles) for (const action of ['walk','run']) {
    const {root,pose} = createStudent(style,'hero',0)
    const feet = bindPoints(root.children[0]).filter(p => p.bone.name === '운동화')
    const hips = root.getObjectByName('골반')
    let previous, jumps = 0
    for (let i=0; i<=120; i++) {
      pose({action,time:i/120,phase:i/120,move:1,combo:0})
      root.updateMatrixWorld(true)
      const y = hips.position.y
      if (i>0) assert.ok(Math.abs(y-previous)<.01, [style,action,i,y,previous].join(' '))
      previous = y
      let ground = Infinity
      for (const {v,bone} of feet) ground = Math.min(ground,pt.copy(v).applyMatrix4(bone.matrixWorld).y)
      if (ground>.003) jumps++
    }
    if (action==='walk') assert.equal(jumps,0)
    else assert.ok(jumps>0 && jumps<60)
  }
})

test('손에 쥔 도구 길이와 동일 포즈 복원, 연필 3연격의 서로 다른 궤적', () => {
  const world = object => object.getWorldPosition(new Vector3())
  for (const style of styles) {
    const {root,pose,rodTip,pencilTip} = createStudent(style,'hero',0)
    const hand = root.getObjectByName('손')
    const start = world(pencilTip)
    const strokes = new Set()
    for (const combo of [0,1,2]) {
      pose({...initial,action:'attack',combo,phase:.28})
      strokes.add(world(pencilTip).toArray().map(n=>n.toFixed(2)).join(','))
      assert.ok(Math.abs(world(hand).distanceTo(world(pencilTip))-.51)<.001)
    }
    assert.equal(strokes.size,3)
    for (const action of ['cast','fish','catch']) {
      pose({...initial,action,phase:.4})
      assert.ok(Math.abs(world(hand).distanceTo(world(rodTip))-Math.hypot(1.329,.118))<.001)
    }
    pose(initial)
    assert.ok(world(pencilTip).distanceTo(start)<.0001)
  }
})

test('24명 모두 한 명당 스킨 메시 하나, 화풍별 재질 공유와 독립된 관절', () => {
  const simulation = new Simulation([])
  simulation.crowd = true
  for (const style of styles) {
    const materials = new Set(), skeletons = new Set()
    for (const [index,actor] of simulation.actors().entries()) {
      const {root,pose} = createStudent(style,actor.role,index)
      pose(actor)
      const meshes = []
      root.traverse(node=>{ if(node.isMesh) meshes.push(node) })
      assert.equal(meshes.length,1)
      const [mesh] = meshes
      assert.ok(mesh.isSkinnedMesh)
      if (actor.role==='extra') assert.ok(mesh.geometry.index.count/3 < 2500)
      materials.add(mesh.material)
      skeletons.add(mesh.skeleton)
    }
    assert.equal(materials.size,1)
    assert.equal(skeletons.size,24)
  }
})
