import {
  Color, DirectionalLight, HemisphereLight, OrthographicCamera, PCFShadowMap, Scene, WebGLRenderer,
} from 'three'
import type { Avatar } from '../avatar/index.ts'
import { seatsFor, type SchoolData } from './layout.ts'
import { createSchool } from './model.ts'

// 서버가 TV용으로 이미 공개한 이름표, 공용 장식과 공유 기념품만 허용한다.
// 학생용 데이터를 잘못 넘겼을 때는 개인 기념품과 사진을 장면에 넣지 않는다.
export function tvData(data: SchoolData): SchoolData {
  const publicRoom = data.me === ''
  return {
    me: '', layout: data.layout, board: data.board, season: data.season,
    seats: data.seats.map(({ id, name, online, seated, display, photo, detail }) => ({
      id, name, online, seated,
      display: publicRoom ? display : null, ...(publicRoom && detail ? { detail } : {}),
      photo: publicRoom && display === 'explore' ? photo : undefined,
    })),
    shares: data.shares.map(({ item, photo, fish, kind, arena, variant }) => ({ item, photo: item === 'explore' ? photo : undefined,
      ...(fish ? { fish } : {}), ...(arena ? { arena } : {}), ...(kind !== undefined ? { kind } : {}), ...(variant ? { variant } : {}) })),
  }
}

export function createTVClass(canvas: HTMLCanvasElement, data: SchoolData) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' })
  const scene = new Scene()
  scene.background = new Color(0xc3dfca)
  const light = new DirectionalLight(0xfff0cf, 1.82)
  light.position.set(-4.75, 14, 6.9)
  light.castShadow = true
  light.shadow.mapSize.set(1024, 1024)
  Object.assign(light.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 35 })
  light.shadow.normalBias = .015
  light.shadow.bias = -.00045
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  scene.add(new HemisphereLight(0xe8f4ff, 0xc6cec9, 1.92), light)
  const camera = new OrthographicCamera(-9, 9, 7, -7, .1, 75)
  const az = .39, el = .845
  camera.position.set(24 * Math.sin(az) * Math.cos(el), 1.19 + 24 * Math.sin(el), 24 * Math.cos(az) * Math.cos(el))
  camera.lookAt(0, 1.19, 0)
  let frame = 0, disposed = false
  let oldWidth = 0, oldHeight = 0
  function render() {
    frame = 0
    if (disposed || canvas.clientWidth < 1 || canvas.clientHeight < 1) return
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (w !== oldWidth || h !== oldHeight) {
      const aspect = w / h, half = .5 * Math.max(13.96, 15.32 / aspect)
      Object.assign(camera, { left: -half * aspect, right: half * aspect, top: half, bottom: -half })
      camera.updateProjectionMatrix()
      renderer.setPixelRatio(Math.min(1.5, window.devicePixelRatio, 1920 / w, 1080 / h))
      renderer.setSize(w, h, false)
      oldWidth = w
      oldHeight = h
    }
    renderer.render(scene, camera)
  }
  function invalidate() {
    if (!disposed && !frame) frame = requestAnimationFrame(render)
  }
  const initial = tvData(data)
  const school = createSchool('class', initial, invalidate)
  scene.add(school.root)
  const actors = new Map<string, Avatar>()
  let pending = 0
  async function arrange(next: SchoolData) {
    const at = ++pending
    const sitting = next.seats.filter(s => s.online && s.seated)
    for (const [id, model] of actors) if (!sitting.some(s => s.id === id)) {
      model.root.removeFromParent()
      model.dispose()
      actors.delete(id)
    }
    if (sitting.length === 0) return
    // TV 서버는 개인 외모를 싣지 않는다. 번호별로 정한 공개용 기본 모델을 재사용한다.
    const api = await import('../avatar/index.ts').catch(() => null)
    if (!api || disposed || at !== pending) return
    const plan = seatsFor(next.layout)
    next.seats.forEach(({ id, online, seated }, i) => {
      if (!online || !seated || !plan[i]) return
      let student = actors.get(id)
      if (!student) {
        const n = Number(id.match(/\d+$/)?.[0] || i + 1) - 1
        student = api.createAvatar({ ...api.defaultLook(n), skin: 1 }, { lite: true })
        actors.set(id, student)
        student.root.traverse(mesh => { mesh.castShadow = false })
        scene.add(student.root)
        student.pose({ action: 'sit', phase: .325, time: .853 + i * .218, move: 0, combo: 0 })
      }
      const { x, z } = plan[i].chair
      student.root.position.set(x, 0, z)
      student.root.rotation.y = plan[i].yaw
    })
    invalidate()
  }
  const ready = Promise.all([school.ready, arrange(initial)])
  const size = new ResizeObserver(invalidate)
  size.observe(canvas)
  const restore = () => { renderer.shadowMap.needsUpdate = true; invalidate() }
  canvas.addEventListener('webglcontextrestored', restore)
  invalidate()
  return {
    ready,
    update(next: SchoolData) {
      if (disposed) return
      const safe = tvData(next)
      if (!school.update(safe)) return
      void arrange(safe)
      restore()
    },
    dispose() {
      if (disposed) return
      disposed = true
      size.disconnect()
      canvas.removeEventListener('webglcontextrestored', restore)
      cancelAnimationFrame(frame)
      actors.forEach(a => { a.root.removeFromParent(); a.dispose() })
      actors.clear()
      school.dispose()
      light.dispose()
      renderer.dispose()
    },
  }
}
