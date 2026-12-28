import type { Brush, V } from './craft.ts'

// 실내의 모든 고정 가구가 한 장의 1024×1024 질감을 나눠 쓴다.
// 숫자는 24칸 사물함의 앞면 문양과 번호다. 남은 흰 모서리는 단색 물체에 쓴다.
export type Finish = 'wood' | 'plaster' | 'metal' | 'rail' | 'mat' | 'tray' | number
type Rect = [number, number, number, number]
const rects: Record<Exclude<Finish, number>, Rect> = {
  wood: [0, 0, 768, 240], plaster: [0, 256, 512, 288], metal: [528, 256, 240, 128],
  rail: [528, 400, 240, 144], mat: [784, 0, 224, 332], tray: [784, 352, 224, 192],
}
const locker = (i: number): Rect => [i % 6 * 169, 560 + Math.floor(i / 6) * 114, 166, 111]

function edge(ctx: Brush, w: number, h: number, pixels: number, strength: string) {
  const dim = [w, h]
  for (let i = 0; i < 4; i++) {
    const row = i % 2 === 0
    const start = i < 2 ? 0 : dim[i % 2]
    const end = start + (i < 2 ? pixels : -pixels)
    const g = ctx.createLinearGradient(row ? start : 0, row ? 0 : start, row ? end : 0, row ? 0 : end)
    g.addColorStop(0, strength)
    g.addColorStop(.41, strength.slice(0, 7) + '18')
    g.addColorStop(1, strength.slice(0, 7) + '00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
  }
}

export function paintFinishes(ctx: Brush) {
  let v = 7443
  const random = () => {
    v = (Math.imul(1664525, v) + 1013904223) | 0
    return (v >>> 0) / 4294967296
  }
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, 1024, 1024)
  function region([x, y, w, h]: Rect, paint: (w: number, h: number) => void) {
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.rect(0, 0, w, h)
    ctx.clip()
    paint(w, h)
    ctx.restore()
  }
  function flecks(w: number, h: number, amount: number, color: string) {
    ctx.fillStyle = color
    for (let i = 0; i < amount; i++) {
      ctx.fillRect(w * random(), h * random(), .4 + random() * 1.84, .65 + random() * 1.06)
    }
  }
  region(rects.wood, (w, h) => {
    ctx.fillStyle = '#fff8ef'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 471; i++) {
      const y = random() * h
      const x = (random() - .61) * w
      const length = (random() + .312) * w
      ctx.strokeStyle = i % 4 ? '#88422b27' : '#fffbeae1'
      ctx.lineWidth = i % 7 ? .684 : 1.72
      ctx.beginPath()
      ctx.moveTo(x, y)
      for (let j = 0; j < 36; j++) {
        const xx = x + length * j / 35
        const knot = Math.exp(-(((xx - 233) / 71) ** 2) - ((y - 159) / 28) ** 2)
        ctx.lineTo(xx, y + 2.6 * Math.sin(y * .066 + xx * .01) + 1.2 * Math.sin(.042 * xx) + 11 * knot)
      }
      ctx.stroke()
    }
    for (let i = 0; i < 5; i++) {
      ctx.strokeStyle = '#985b3431'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.ellipse(237, 162 + i * .8, 5 + 5.72 * i, 1.41 + i * 1.23, -.04, 0, Math.PI * 2)
      ctx.stroke()
    }
    flecks(w, h, 2600, '#ab5a2623')
    edge(ctx, w, h, 9, '#70543672')
    ctx.strokeStyle = '#ffffff'
    ctx.lineWidth = 2
    ctx.strokeRect(4, 4, w - 8, h - 9)
  })
  region(rects.plaster, (w, h) => {
    const sky = ctx.createLinearGradient(0, 0, 0, h)
    sky.addColorStop(0, '#d6d1ba')
    sky.addColorStop(.1, '#fffcef')
    sky.addColorStop(.42, '#fffdfa')
    sky.addColorStop(1, '#d3cdbc')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, w, h)
    flecks(w, h, 28000, '#82674725')
    flecks(w, h, 14000, '#ffffff91')
    edge(ctx, w, h, 18, '#88755550')
  })
  region(rects.metal, (w, h) => {
    const paint = ctx.createLinearGradient(0, 0, 0, h)
    paint.addColorStop(0, '#e3e7e4')
    paint.addColorStop(.17, '#fcffff')
    paint.addColorStop(.45, '#f2f8f7')
    paint.addColorStop(.985, '#d7dad4')
    ctx.fillStyle = paint
    ctx.fillRect(0, 0, w, h)
    flecks(w, h, 2380, '#5e70791a')
    edge(ctx, w, h, 5, '#5b747570')
  })
  region(rects.rail, (w, h) => {
    ctx.fillStyle = '#ffeede'
    ctx.fillRect(0, 0, w, h)
    for (let j = 0; j < 138; j++) {
      ctx.fillStyle = j % 8 ? '#a5754231' : '#fff4dda1'
      ctx.fillRect(-6, j * 1.06, w, random() * .81)
    }
    edge(ctx, w, h, 12, '#82543880')
    ctx.fillStyle = '#faf8e9'
    ctx.fillRect(1, 4, w - 2, 3)
  })
  region(rects.mat, (w, h) => {
    for (let j = 0; j < h; j += 3) {
      ctx.fillStyle = '#8a997864'
      ctx.fillRect(0, j, w, 1)
    }
    for (let j = 0; j < w; j += 3) {
      ctx.fillStyle = '#a1c6c659'
      ctx.fillRect(j, 0, 1, h)
    }
    ctx.strokeStyle = '#417d66bd'
    ctx.lineWidth = 3
    ctx.beginPath()
    ctx.roundRect(9, 9, w - 18, h - 18, 15)
    ctx.stroke()
  })
  region(rects.tray, (w, h) => {
    ctx.fillStyle = '#d3c2b2'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 132; i++) {
      ctx.fillStyle = '#73514523'
      ctx.fillRect(0, h * random(), w, 1)
    }
    edge(ctx, w, h, 54, '#4e3426ce')
  })
  for (let i = 0; i < 24; i++) region(locker(i), (w, h) => {
    ctx.fillStyle = '#fffcf1'
    ctx.fillRect(0, 0, w, h)
    flecks(w, h, 1024, '#7c685428')
    edge(ctx, w, h, 10, '#7f5a3d72')
    ctx.lineWidth = 1.7
    ctx.strokeStyle = '#ffffff'
    ctx.strokeRect(4, 4, w - 8, h - 8)
    ctx.fillStyle = '#775434a5'
    for (let j = 0; j < 3; j++) ctx.fillRect(24 + 18 * j, 78, 11, 4)
    ctx.fillStyle = '#676254'
    ctx.fillRect(23, 27, 61, 33)
    ctx.fillStyle = '#fffbeb'
    ctx.fillRect(25, 29, 57, 28)
    ctx.fillStyle = '#344541'
    ctx.font = '700 24px Arial, sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(String(i + 1).padStart(2, '0'), 53, 44)
    ctx.fillStyle = '#76563e62'
    ctx.fillRect(123, 42, 29, 32)
  })
}

// 상판과 측면, 수직재와 수평재는 실제 길이를 비교해 결 방향을 결정한다.
export function coat(uv: number[], pos: number[], normals: number[], colors: number[],
  start: number, center: V, size: V, finish: Finish) {
  const [x, y, z] = center
  for (let i = start; i < pos.length; i += 3) {
    const a = (pos[i] - x) / size[0], b = (pos[i + 1] - y) / size[1], c = (pos[i + 2] - z) / size[2]
    const top = Math.abs(normals[i + 1]) > .55
    const front = Math.abs(normals[i + 2]) > .55
    const type = typeof finish === 'number' && !front ? 'metal' : finish
    const rect = typeof type === 'number' ? locker(type) : rects[type]
    let u = front || top ? a : -c, v = top ? c : -b
    if (front && normals[i + 2] < 0 || !front && !top && normals[i] < 0) u *= -1
    const w = front || top ? size[0] : size[2], h = top ? size[2] : size[1]
    if ((type === 'wood' || type === 'rail') && h > w) {
      const left = u
      u = v
      v = left
    }
    const base = i / 3 * 2
    uv[base] = (rect[0] + 1.35 + (.5 + u) * (rect[2] - 2.7)) / 1024
    uv[base + 1] = 1 - (rect[1] + 1.35 + (.5 + v) * (rect[3] - 2.7)) / 1024
    const gain = type === 'tray' ? 1 : top ? 1.033 : 1.031 + .073 * b
    colors[i] *= gain
    colors[i + 1] *= gain
    colors[i + 2] *= gain
  }
}
