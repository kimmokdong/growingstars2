import { Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, type Group } from 'three'
import { art, group, panel, Parts, release, tau, type Brush, type V } from './craft.ts'
import { HALL, ROOM, type SchoolZone } from './layout.ts'
import { glow, seed } from './surfaces.ts'

type Random = () => number
const ground = -.46
const grass = [0x95c55c, 0x78b06b, 0x539c75, 0xaec862]
const flower = [0xffe987, 0xfffbf0, 0xffaf8e, 0xffe6ed]

// 창 밖에 보이는 화단이다. 앞쪽 화단은 시야를 가리지 않도록 마룻발보다 낮춘다.
function leaves(p: Parts, x: number, z: number, scale: number, random: Random, hue: number) {
  const y = ground + .209 * scale
  p.foliage(grass[hue], [x, y, z], [.54 * scale, .351 * scale, .437 * scale], [0, random() * 6.3, -.14])
  for (let k = 0; k < 3; k++) {
    const a = k * tau / 3 + random() * .83
    const dx = x + Math.cos(a) * .338 * scale, dz = z + Math.sin(a) * .308 * scale
    p.foliage(grass[(k + hue) % grass.length], [dx, y + (random() - .3) * .18 * scale, dz],
      [.263 * scale, .386 * scale, .282 * scale], [.88 * Math.sin(a), 0, -.85 * Math.cos(a)])
  }
  if (random() < .48) return
  const color = flower[Math.floor(random() * flower.length)]
  for (let i = 0; i < 4; i++) {
    const a = random() * tau, r = .26 * random()
    const n: V = [x + Math.cos(a) * r, y + .36 * scale, z + Math.sin(a) * r]
    p.gem(color, n, [.066, .052, .069])
    p.gem(0xf5a744, [n[0], n[1] + .039, n[2]], [.029, .022, .031])
  }
}

function tree(p: Parts, x: number, z: number, size: number, random: Random, blossom = false) {
  const palette = blossom ? [0xefab9e, 0xffc1c2, 0xffdee2, 0xffc8c1] : [0x589863, 0x78b469, 0x92c664, 0xaacb67]
  const trunk: V = [x, ground, z], fork: V = [x + size * .08, ground + size * 1.36, z - size * .12]
  p.rod(0x895c40, trunk, fork, .121 * size, 7)
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6 + random() * .24
    const dx = Math.cos(a), dz = Math.sin(a)
    const center: V = [x + .667 * size * dx, ground + (1.84 + random() * .66) * size, z + .661 * size * dz]
    p.rod(0x815845, fork, center, .062 * size)
    const w = size * (.681 + .19 * random())
    p.foliage(palette[i % 2], center, [w, w * .776, w * .91], [.169, a, .149])
    const high = center[1] + .289 * w
    p.foliage(palette[1 + i % 3], [center[0] + .268 * dx, high, center[2] + .257 * dz],
      [.616 * size, .483 * size, .49 * size], [.092, -a, .156])
    for (let j = 0; j < 6; j++) {
      const b = a + (random() - .5) * 2
      const spot: V = [center[0] + .47 * w * Math.cos(b), high + .376 * w, center[2] + .47 * w * Math.sin(b)]
      p.gem(palette[2 + j % 2], spot, [.166 * w, .08 * w, .104 * w], [.25, b, -.279])
    }
  }
  p.foliage(palette[2], [x - .04, ground + 2.61 * size, z - .077], [.917 * size, .724 * size, 1.056 * size])
}

function path(ctx: Brush, w: number, d: number, color: string, direction: boolean) {
  ctx.fillStyle = '#c2ab85'
  ctx.fillRect(0, 0, w, d)
  for (let z = 0; z < d; z += .42) {
    for (let x = 0; x < w; x += .62) {
      ctx.fillStyle = (Math.round(x / .62) + Math.round(z / .42)) % 5 === 0 ? '#e6cfa8' : color
      ctx.fillRect(x + .009, z + .01, Math.min(.602, w - x - .02), Math.min(.4, d - z - .02))
    }
  }
  ctx.fillStyle = '#f1dfc1'
  if (direction) {
    ctx.fillRect(0, 0, .09, d)
    ctx.fillRect(w - .09, 0, .09, d)
  } else {
    ctx.fillRect(0, 0, w, .09)
    ctx.fillRect(0, d - .09, w, .09)
  }
}

function football(root: Group, p: Parts) {
  const lines = art(896, 672, ctx => {
    ctx.scale(56, 56)
    ctx.fillStyle = '#eac891'
    ctx.fillRect(0, 0, 16, 12)
    const rng = seed(196)
    for (let i = 0; i < 260; i++) {
      glow(ctx, rng() * 16, rng() * 12, rng() * 2 + .16, rng() * 1.42 + .16, i % 2 ? '#ae633819' : '#fff1b927')
    }
    ctx.strokeStyle = '#fff9e3'
    ctx.lineWidth = .078
    ctx.strokeRect(.758, 1.03, 14.51, 7.729)
    ctx.strokeRect(3.87, 5.71, 8.26, 3.049)
    ctx.beginPath()
    ctx.arc(8, 5.7, 1.46, Math.PI, tau)
    ctx.stroke()
    glow(ctx, 8, 9.13, 2.81, 1.09, '#4a575052')
    glow(ctx, 9.049, 10.243, .349, .338, '#5b4c3f9c')
  })
  panel(root, '운동장 흰 선', [0, ground + .029, -13.78], [16, 12], lines, [-Math.PI / 2, 0, 0], true)
  for (const side of [-1, 1]) {
    const x = side * 2.04
    p.post(0xfff8e7, [x, .549, -11.05], .054, 1.958)
    p.rod(0xfff8e7, [x, 1.533, -11.05], [x, -.42, -12.12], .036)
    p.rod(0xdcdad1, [x, -.392, -11.05], [x, -.392, -12.12], .039)
    for (let t = 0; t < 3; t++) {
      const a = x * 1.532, z = -9.07 - t * 1.51
      p.slab(0xcb6c3b, 0xa35532, [a, -.399, z], [.346, .068, .356], .038)
      for (let j = 0; j < 4; j++) p.post(j === 2 ? 0xfff8dd : 0xf28438, [a, -.32 + .086 * j, z], .129 - j * .026, .091)
    }
  }
  p.rod(0xfffedf, [-2.086, 1.55, -11.05], [2.086, 1.55, -11.05], .058)
  for (let i = 0; i <= 14; i++) {
    const x = -2.04 + i * 4.08 / 14
    p.rod(0xe8f3e7, [x, 1.54, -11.047], [x, -.391, -12.12], .017, 4)
  }
  for (let i = 1; i <= 8; i++) {
    const h = 1.54 - i * .242, z = -11.047 - i * .134
    p.rod(0xe8f3e7, [-2.037, h, z], [2.037, h, z], .014, 4)
  }
  const pos: V = [1.04, -.216, -9.51]
  p.orb(0xfffef4, pos, [.216, .216, .216])
  for (let i = 0; i < 12; i++) {
    const y = 1 - i / 5.5, scale = Math.sqrt(1 - y * y)
    const point = (r: number): V => [pos[0] + Math.cos(i * 2.4) * scale * r, pos[1] + y * r, pos[2] + Math.sin(i * 2.4) * scale * r]
    p.rod(0x385663, point(.18), point(.209), .071, 5)
  }
}

async function treeLine(root: Group, trees: number[][], room: boolean, redraw?: () => void) {
  // 로컬 경량 나무를 기다리는 동안에도 화면을 비우지 않는다.
  const marker = group(root, '교정의 느티나무와 자작나무')
  const temporary = new Parts(), rng = seed(172)
  for (const [i, [x, z, s]] of trees.entries()) tree(temporary, x, z, s, rng, room && i === 1)
  const fallback = temporary.mesh(marker, '교정의 나무', false)
  if (typeof document === 'undefined') return
  const module = await import('three/addons/loaders/GLTFLoader.js').catch(() => null)
  if (!module || !marker.parent) return
  const loader = new module.GLTFLoader()
  const base = (import.meta as ImportMeta & { env?: { BASE_URL: string } }).env?.BASE_URL ?? '/'
  const results = await Promise.allSettled(['oak', 'birch'].map(id => loader.loadAsync(base + 'nature/gs2-' + id + '.glb')))
  if (!marker.parent || results.some(entry => entry.status !== 'fulfilled')) {
    for (const entry of results) if (entry.status === 'fulfilled') release(entry.value.scene)
    return
  }
  const templates: Mesh[] = []
  for (const entry of results) {
    if (entry.status !== 'fulfilled') continue
    const mesh = entry.value.scene.getObjectByProperty('isMesh', true) as Mesh
    if (mesh) templates.push(mesh)
  }
  if (templates.length < 2) {
    templates.forEach(release)
    return
  }
  release(fallback)
  const matrix = new Matrix4()
  templates.forEach((source, j) => {
    const original = source.material as MeshStandardMaterial
    const material = new MeshLambertMaterial({ map: original.map, vertexColors: true, side: DoubleSide })
    original.dispose()
    const spots = trees.filter((_, i) => i % 2 === j)
    const stand = new InstancedMesh(source.geometry, material, spots.length)
    stand.name = j ? '자작나무' : '활엽수'
    spots.forEach(([x, z, size], i) => {
      const scale = size * (j ? 2.062 : 1.823)
      matrix.makeRotationY(i * 2.731 + (j ? .822 : -.642)).multiply(new Matrix4().makeScale(scale, scale, scale * 1.193))
      stand.setMatrixAt(i, matrix.setPosition(x, ground - .022, z))
      stand.setColorAt(i, new Color([0xfff4d8, 0xdfeeca, 0xfffbee, 0xe7f8df][i % 4]))
    })
    marker.add(stand)
  })
  redraw?.()
}

export function campus(root: Group, zone: SchoolZone, redraw?: () => void) {
  const p = new Parts(), room = zone === 'class', area = room ? ROOM : HALL
  const trees = room ? [
    [-8.193, -.7, 1.251], [-7.749, 3.04, .883], [-7.95, -5.1, .978],
    [-4.63, -8.5, 1.125], [.85, -8.658, 1.211], [6.175, -8.277, 1.034],
  ] : [[-5.432, -6.861, .965], [-8.74, -7.078, 1.311], [-6.941, 8.69, .934]]
  const map = art(1280, 1280, ctx => {
    const random = seed(743)
    ctx.scale(40, 40)
    ctx.translate(16, 16)
    ctx.fillStyle = '#adca83'
    ctx.fillRect(-16, -16, 32, 32)
    for (let i = 0; i < 460; i++) {
      glow(ctx, random() * 32 - 16, random() * 32 - 16, 1 + random() * 3, 1 + random() * 2,
        i % 2 ? '#668f6336' : '#dddf8537')
    }
    for (let i = 0; i < 1650; i++) {
      const x = random() * 28 - 14, z = random() * 28 - 14
      ctx.fillStyle = i % 2 ? '#699d5f55' : '#fef6c055'
      for (let j = 0; j < 3; j++) {
        ctx.beginPath()
        ctx.ellipse(x + random() * .126, z + random() * .06, .052, .018, random() * 3, 0, tau)
        ctx.fill()
      }
    }
    ctx.save()
    ctx.translate(room ? -14.37 : 3.793, room ? 7.458 : -11.598)
    path(ctx, room ? 27.86 : 1.859, room ? 1.677 : 25.212, '#ead9b8', !room)
    ctx.restore()
    for (const [x, z, s] of trees) {
      glow(ctx, x + .751 * s, z - .81 * s, 2.27 * s, 2.241 * s, '#135644a9')
      glow(ctx, x, z, 1.43 * s, 1.489 * s, '#366b4fc2')
    }
    for (let i = 0; i < 2; i++) {
      const dx = i ? room ? 7.75 : -7.5 : area.x, dz = i ? room ? -.5 : 0 : area.z
      const extension = i ? room ? HALL : ROOM : area
      for (let j = -7; j <= 7; j++) {
        const x = dx + j * extension.w / 14, z = dz + j * extension.d / 14
        for (const side of [-1, 1]) {
          glow(ctx, x, dz + side * extension.d / 2, 1.61, 1.186, '#2659448f')
          glow(ctx, dx + side * extension.w / 2, z, 1.186, 1.61, '#2659448f')
        }
      }
    }
  })
  panel(root, '창밖 잔디와 산책로', [0, ground, 0], [32, 32], map, [-Math.PI / 2, 0, 0], true)
  const rng = seed(19887)
  const ready = treeLine(root, trees, room, redraw)
  if (room) {
    for (let i = 0; i < 23; i++) {
      const u = -.541 * i + 5.95
      leaves(p, -6.227 - rng() * .381, u, .66 + rng() * .536, rng, i % 4)
      leaves(p, u + .192, -6.511 - rng() * .597, .71 + rng() * .593, rng, (i + 2) % 4)
      leaves(p, u + .116, 6.364 + rng() * .374, .66 + rng() * .299, rng, (i + 1) % 4)
    }
    p.box(0xc8b690, [.013, -.376, 7.117], [11.83, .172, .127])
  } else {
    football(root, p)
    for (let i = 0; i < 22; i++) {
      leaves(p, 3.153 + rng() * .216, 6.458 - i * .63, .764 + rng() * .429, rng, (i + 1) % 4)
      leaves(p, 6.284 + rng() * .47, 6.288 - i * .618, .76 + rng() * .529, rng, i % 4)
    }
    p.box(0xcdba8d, [3.641, -.381, -.518], [.128, .174, 13.79])
  }
  p.mesh(root, '현관과 창가의 학교 화단', false)
  return ready
}
