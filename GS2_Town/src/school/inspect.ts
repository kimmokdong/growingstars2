import {
  Box3, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshLambertMaterial,
  OrthographicCamera, PCFShadowMap, PlaneGeometry, Scene, Vector3, WebGLRenderer,
} from 'three'
import { createAvatar, defaultLook } from '../avatar/index.ts'
import { schoolAssets } from './catalog.ts'
import { release } from './craft.ts'
import { CHAIR } from './layout.ts'

// 검수 화면 전용. 본편에 배치하지 않은 두 계열도 같은 의자 높이와 학생 리그를 사용한다.
function assembledSeat(index: number) {
  const root = new Group(), finish = ['maple', 'lagoon', 'walnut'][index]
  const asset = (key: string) => schoolAssets.find(s => s.id === 'school-' + key)!.create()
  const table = asset('desk-' + finish)
  const chair = asset('chair-' + finish)
  table.position.z = CHAIR.pushed
  root.add(chair, table)
  for (const [socket, key] of [['notebook', 'notebook'], ['mat', 'mat'], ['case', 'case'],
    ['display', ['gift-life', 'gift-quest', 'gift-explore'][index]]]) {
    table.getObjectByName(socket)!.add(asset(key))
  }
  const student = createAvatar({ ...defaultLook(index), skin: 1 })
  student.pose({ action: 'sit', phase: .75, time: .21, move: 0, combo: 0 })
  root.add(student.root)
  return { root, dispose() { student.root.removeFromParent(); student.dispose() } }
}

const tools = ['school-rod', 'school-bucket', 'school-bait-case']
function handTest(index: number) {
  const root = new Group()
  const held = schoolAssets.find(a => a.id === tools[index])!.create()
  const student = createAvatar({ ...defaultLook(index), weapon: 0, skin: 1 })
  student.pose({ action: 'tool', phase: .48, time: .315, move: 0, combo: 0 })
  const anchor = held.getObjectByName('grip')!
  const hand = student.tip.parent!
  held.rotation.y = index === 0 ? -Math.PI / 2 : index === 2 ? Math.PI : 0
  if (index === 2) {
    held.getObjectByName('lid')!.rotation.x = Math.PI / 2
    held.rotation.x = Math.PI / 2
  }
  held.position.copy(anchor.position).applyQuaternion(held.quaternion).negate()
  hand.add(held)
  root.add(student.root)
  root.updateMatrixWorld(true)
  const gap = anchor.getWorldPosition(new Vector3()).distanceTo(hand.getWorldPosition(new Vector3()))
  if (gap > .0001) throw new Error('도구가 손바닥 중심을 벗어났습니다.')
  return { root, dispose() { release(held); student.root.removeFromParent(); student.dispose() } }
}

export function inspect(canvas: HTMLCanvasElement, mode: string, reverse: boolean) {
  const hands = mode === 'hands', seating = hands || mode === 'seating'
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  renderer.setSize(innerWidth, innerHeight, false)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.autoClear = false
  renderer.setScissorTest(true)
  const scene = new Scene()
  const sun = new DirectionalLight(0xfff0cf, 1.82)
  sun.castShadow = true
  sun.shadow.mapSize.set(512, 512)
  Object.assign(sun.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 40 })
  sun.shadow.bias = -.00041
  sun.shadow.normalBias = .0033
  sun.position.set(-4.75, 14, 6.9)
  const hemi = new HemisphereLight(0xe8f4ff, 0xc6cec9, 1.92)
  scene.add(hemi, sun)
  const plane = new Mesh(new PlaneGeometry(90, 90), new MeshLambertMaterial({ color: 0xedf5ed }))
  plane.position.y = -.002
  plane.rotation.x = -Math.PI / 2
  plane.receiveShadow = true
  scene.add(plane)
  const results = []
  const count = seating ? 3 : schoolAssets.length
  const columns = seating ? 3 : 6, rows = Math.ceil(count / columns)
  const cellW = Math.floor(innerWidth / columns), cellH = Math.floor(innerHeight / rows)
  const camera = new OrthographicCamera(-5, 5, 5, -5, .01, 80)
  const az = (hands ? -1.008 : seating ? 1.06 : .48) + (reverse ? Math.PI : 0)
  const elevation = hands ? .188 : seating ? .381 : .46
  for (let i = 0; i < count; i++) {
    const seat = hands ? handTest(i) : seating ? assembledSeat(i) : undefined
    const asset = hands ? schoolAssets.find(a => a.id === tools[i])! : schoolAssets[seating ? i * 2 : i]
    const model = seat?.root ?? asset.create()
    scene.add(model)
    model.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(model, true)
    const center = bounds.getCenter(new Vector3())
    const size = bounds.getSize(new Vector3())
    const meshes = new Set(), textures = new Set(), materials = new Set()
    let triangles = 0
    model.traverse(o => {
      const m = o as Mesh
      if (!m.isMesh) return
      meshes.add(m)
      triangles += (m.geometry.index?.count ?? m.geometry.getAttribute('position').count) / 3
      for (const mat of Array.isArray(m.material) ? m.material : [m.material]) {
        materials.add(mat)
        const map = (mat as MeshLambertMaterial).map
        if (map) textures.add(map)
      }
    })
    const col = i % columns, row = Math.floor(i / columns)
    const x = col * cellW, y = innerHeight - (row + 1) * cellH
    const dx = Math.sin(az) * Math.cos(elevation), dz = Math.cos(az) * Math.cos(elevation)
    camera.position.set(center.x + 23 * dx, center.y + 23 * Math.sin(elevation), center.z + 23 * dz)
    camera.lookAt(center)
    const w = size.x * Math.abs(Math.cos(az)) + size.z * Math.abs(Math.sin(az))
    const h = size.y * Math.cos(elevation) + (size.x * Math.abs(Math.sin(az)) + size.z * Math.abs(Math.cos(az))) * Math.sin(elevation)
    const aspect = cellW / cellH, r = Math.max(w / aspect, h) * (seating ? .54 : .591)
    Object.assign(camera, { left: -r * aspect, right: r * aspect, top: r * .936, bottom: -r * 1.064 })
    camera.updateProjectionMatrix()
    plane.material.color.copy(new Color((col + row) % 2 ? 0xe0efe9 : 0xedf5ed))
    renderer.setScissor(x, y, cellW, cellH)
    renderer.setViewport(x, y, cellW, cellH)
    renderer.clear()
    renderer.render(scene, camera)
    const tag = document.createElement('div')
    tag.style.cssText = 'position:absolute;text-align:center;color:#1f5047;font:400 ' + (seating ? 22 : 16) + 'px Jua,sans-serif;left:' + x + 'px;width:' + cellW + 'px;bottom:' + (y + 9) + 'px'
    tag.textContent = hands ? asset.name + ' · 손잡이' :
      seating ? asset.name + ' · 착석' : String(i + 1).padStart(2, '0') + '   ' + asset.name
    document.body.appendChild(tag)
    results.push({
      id: asset.id, name: asset.name, source: asset.source, group: asset.group, notes: asset.notes,
      triangles, meshes: meshes.size, materials: materials.size, textures: textures.size,
      size: size.toArray().map(n => Number(n.toFixed(4))), reverse,
      school: model.userData.school, clip: { x, y: innerHeight - y - cellH, width: cellW, height: cellH },
    })
    seat?.dispose()
    release(model)
  }
  window.addEventListener('pagehide', () => {
    release(plane)
    sun.dispose()
    renderer.dispose()
  }, { once: true })
  return { count, results }
}
