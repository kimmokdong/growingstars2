// npm run dev의 /school/preview.html에서만 연다. 시연 학급에는 연결하지 않는다.
import '@fontsource/jua/korean-400.css'
import {
  Color, DirectionalLight, HemisphereLight, OrthographicCamera, PerspectiveCamera, PCFShadowMap, Scene, WebGLRenderer,
} from 'three'
import { createAvatar, defaultLook, type Avatar } from '../avatar/index.ts'
import { createSchool, createTVClass, seatsFor, type Layout, type SchoolData } from './index.ts'
import { displayPoint, SHELF, stageHeight } from './layout.ts'
import { frameGym } from './gymnasium.ts'

const args = new URLSearchParams(location.search)
const canvas = document.querySelector('canvas')!
const focus = args.get('focus') || 'class'
const zone = focus==='gym'||focus==='lab'?focus:['hall', 'yard', 'return'].includes(focus) ? 'hall' : 'class'
const layout = (args.get('layout') || 'pairs') as Layout
const plan = seatsFor(layout)
const mine = Math.min(23, Math.max(0, Number(args.get('seat') || '0')))
const all = focus === 'full' || args.has('everyone')
const sitting = focus === 'seat' || all
const names = '별하 새봄 가람 솔비 도담 해온 해든 산이 한울 미리 달이 윤슬 온유 우주 샛별 아람 시원 수하 보라 타래 푸름 슬기 모아 하늘'.split(' ')
const display = ['life', 'books', 'star', 'plant', 'explore', null, 'quest', 'plant', null, 'battle', 'books', 'plant']
const data: SchoolData = {
  board: '오늘은 교실 뒤 전시대를 살펴보세요!',
  seats: names.map((name, i) => ({
    id: 's' + String(i + 1).padStart(2, '0'), name,
    display: i === mine ? (args.get('item') || 'life') : display[i % display.length],
    online: i < 5 || i === mine || all,
    seated: i === mine ? sitting : (i < 5 || all),
  })),
  layout, me: 's' + String(mine + 1).padStart(2, '0'),
  shares: ['life', 'explore', 'quest', 'battle'].map(item => ({ item })),
}
if (args.has('shows')) {
  data.shares = Array.from({ length: Math.min(Number(args.get('shows')), 12) }, (_, i) => ({
    item: args.get('repeat') || ['life', 'explore', 'quest', 'battle', 'battle', 'quest', 'life', 'explore'][i % 8],
    owner: 's' + (i + 1),
  }))
}
await document.fonts.load('400 26px Jua', '교실')
await document.fonts.ready
const ready = (stats: object) => requestAnimationFrame(() => requestAnimationFrame(() => {
  document.body.dataset.stats = JSON.stringify(stats)
}))
if (focus === 'catalog' || focus === 'seating' || focus === 'hands') {
  const { inspect } = await import('./inspect.ts')
  ready(inspect(canvas, focus, args.has('back')))
} else if (focus === 'tv') {
  const tv = createTVClass(canvas, { ...data, me: '' })
  await tv.ready
  ready({ tv: true })
  Object.assign(window, { checkTelevision: async (mode: 'original' | 'swap' | 'offline' | 'shared') => {
    const snapshot = structuredClone(data)
    snapshot.me = ''
    if (mode === 'swap') {
      const original = snapshot.seats[0]
      snapshot.seats[0] = snapshot.seats[5]
      snapshot.seats[5] = original
    }
    if (mode === 'offline') {
      for (const student of snapshot.seats) student.online = student.seated = false
    }
    if (mode === 'shared') {
      snapshot.board = '공동 전시가 바뀌었습니다.'
      snapshot.shares = []
      for (const student of snapshot.seats) student.display = null
    }
    tv.update(snapshot)
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    const gl = canvas.getContext('webgl2')
    return gl != null && !gl.isContextLost() && gl.getError() === gl.NO_ERROR
  } })
  window.addEventListener('pagehide', () => tv.dispose(), { once: true })
} else {
  const renderer = new WebGLRenderer({ canvas, antialias: true })
  const scene = new Scene()
  scene.background = new Color(0xddeee6)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
  renderer.setSize(innerWidth, innerHeight, false)
  const light = new DirectionalLight(0xfff0cf, 1.82)
  light.position.set(-4.75, 14, 6.9).multiplyScalar(zone === 'gym' ? 2.2 : zone === 'hall' ? 3.1 : 1.4)
  light.castShadow = true
  light.shadow.mapSize.set(1536, 1536)
  const radius = zone === 'gym' ? 26 : zone === 'hall' ? 37 : 11.5
  Object.assign(light.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 1, far: 100 })
  light.shadow.normalBias = .015
  light.shadow.bias = -.00045
  renderer.shadowMap.enabled = !args.has('low')
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  scene.add(light, new HemisphereLight(0xe8f4ff, 0xc6cec9, 1.92))
  const school = createSchool(zone, data)
  await school.ready
  scene.add(school.root)
  const seat = plan[mine]
  const point = displayPoint(seat)
  let pos = { ...(sitting ? seat.chair : seat.stand) }
  let yaw = sitting ? seat.yaw : .7
  if (focus === 'board') { pos = { x: -.56, z: -4.55 }; yaw = Math.PI }
  if (focus === 'door') pos = { x: 6.83, z: -3.72 }
  if (zone==='gym'||zone==='lab'){ pos={...school.spots[0].spawn!};yaw=Math.PI }
  if (focus === 'mirror') { pos = { x: -4.146, z: -4.865 }; yaw = Math.PI }
  if (focus === 'shelf') { pos = { x: -4.47, z: 3.95 }; yaw = -Math.PI / 2 }
  if (focus === 'hall') { pos = { x: 0, z: -.7 }; yaw = -.69 }
  if (focus === 'yard') { pos = { x: .25, z: -5.8 }; yaw = Math.PI }
  if (focus === 'return') { pos = { x: -1.13, z: 3.9 }; yaw = Math.PI * 1.5 }
  if (args.has('x')) pos.x = Number(args.get('x'))
  if (args.has('z')) pos.z = Number(args.get('z'))
  const avatars: Avatar[] = []
  data.seats.forEach((s, i) => {
    if ((i !== mine && (zone !== 'class' || !s.seated)) || args.has('empty')) return
    const a = createAvatar({ ...defaultLook(i), skin: 1 }, { lite: i !== mine })
    const v = i === mine ? pos : plan[i].chair
    a.root.position.set(v.x, zone==='gym'?stageHeight(v.x,v.z):0, v.z)
    a.root.rotation.y = i === mine ? yaw : plan[i].yaw
    a.pose({ action: s.seated ? 'sit' : 'idle', phase: .53, time: .271 + i * .211, move: 0, combo: 0 })
    scene.add(a.root)
    avatars.push(a)
  })
  school.tick(0, { ...pos, seated: sitting, seatedIndex: mine })
  school.tick(focus === 'class' ? 1.15 : 4, { ...pos, seated: sitting, seatedIndex: mine })
  const camera = new OrthographicCamera(-9, 9, 7, -7, .1, 80)
  const target = { ...pos, y: .77 }
  let span = 8.5, az = 45, el = 48
  if (zone === 'hall') { span = 10.6; target.x = pos.x * .84 - 1.2; target.y = .85 }
  if (focus === 'full') { span = 16.85; az = 27; Object.assign(target, { x: 1, z: 1.5, y: .96 }) }
  if (focus === 'lab') { span=16.85; az=24; Object.assign(target,{x:0,z:0,y:1}) }
  if (focus === 'desk') { span = 1.125; el = 51; az = 23; Object.assign(target, point) }
  if (focus === 'seat') { span = 2.16; el = 32; az = seat.yaw / Math.PI * 180 - 64 }
  if (focus === 'shelf') { span = 3.79; el = 27; az = 52; Object.assign(target, { x: SHELF.x, z: SHELF.z, y: 1.16 }) }
  if (focus === 'board') { span = 5.91; el = 29; az = 25; Object.assign(target, { x: -.57, z: -5.4, y: 1.52 }) }
  if (args.has('span')) span = Number(args.get('span'))
  if (args.has('az')) az = Number(args.get('az'))
  if (args.has('el')) el = Number(args.get('el'))
  if (args.has('y')) target.y = Number(args.get('y'))
  const r = Math.PI / 180, w = innerWidth / innerHeight * span
  Object.assign(camera, { left: -w / 2, right: w / 2, top: span / 2, bottom: -span / 2 })
  camera.position.set(target.x + 28 * Math.sin(az * r) * Math.cos(el * r), target.y + 28 * Math.sin(el * r), target.z + 28 * Math.cos(az * r) * Math.cos(el * r))
  camera.lookAt(target.x, target.y, target.z)
  camera.updateProjectionMatrix()
  const lens=zone==='gym'?new PerspectiveCamera(53,1,.1,88):camera
  if(lens instanceof PerspectiveCamera)frameGym(lens,pos.x,pos.z,innerWidth/innerHeight)
  renderer.render(scene, lens)
  const stats = () => ({
    avatars: avatars.length, ...renderer.info.render, ...renderer.info.memory, walk: school.walkable(pos.x, pos.z),
  })
  ready(stats())
  Object.assign(window, { measureSchool: async () => {
    const frame = [], submit = []
    const begin = () => new Promise<number>(done => requestAnimationFrame(done))
    let t = await begin()
    for (let i = 0; i < 40; i++) {
      const start = performance.now()
      renderer.render(scene, lens)
      const time = performance.now() - start
      const next = await begin()
      if (i >= 8) {
        frame.push(next - t)
        submit.push(time)
      }
      t = next
    }
    const pct = (list: number[], fraction: number) =>
      Number(list.sort((a, b) => a - b)[Math.floor(list.length * fraction)].toFixed(3))
    const gl = renderer.getContext()
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      backend: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : '정보 없음',
      samples: frame.length,
      submitP50ms: pct(submit, .5), submitP95ms: pct(submit, .95),
      frameP50ms: pct(frame, .5), frameP95ms: pct(frame, .95),
    }
  } })
  // 반복 자리/전시 변경 후 같은 구도를 되살렸을 때 리소스 수가 늘지 않는지 확인한다.
  Object.assign(window, { schoolStress: (n: number) => {
    const snapshot = { ...data, seats: data.seats.map(s => ({ ...s })) }
    for (let i = 0; i < n; i++) {
      const sample = { ...snapshot, board: '시연 안내 ' + i, layout: (['groups','single','pairs','u'] as const)[i % 4] }
      if (i % 2) sample.seats.reverse()
      school.update(sample)
      renderer.render(scene, lens)
    }
    school.update(data)
    renderer.render(scene, lens)
    return stats()
  } })
  window.addEventListener('pagehide', () => {
    avatars.forEach(a => a.dispose())
    school.dispose()
    light.dispose()
    renderer.dispose()
  }, { once: true })
}
