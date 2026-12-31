import { type Group } from 'three'
import { art, panel, Parts, sign, tau, text, type Brush } from './craft.ts'
import { BOARD, CUBBIES, DOORS, EXTRA_BENCHES, HALL, HALL_BAYS, HALL_END, HALL_BENCH, HALL_SHOES, MIRROR, PODIUM, ROOM, SHELF,
  type Box, type SchoolZone } from './layout.ts'

export function seed(value: number) {
  return () => {
    value = Math.imul(value, 1664525) + 1013904223 | 0
    return (value >>> 0) / 4294967296
  }
}

export function glow(ctx: Brush, x: number, y: number, w: number, h: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w, h)
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  g.addColorStop(0, color)
  g.addColorStop(1, color.slice(0, 7) + '00')
  ctx.fillStyle = g
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

export function windowLight(ctx: Brush, x: number, z: number, span: number, reach: number, side: number) {
  ctx.save()
  ctx.translate(x, z)
  ctx.transform(side, -.46, 0, 1, 0, 0)
  const gradient = ctx.createLinearGradient(0, 0, reach, 0)
  gradient.addColorStop(0, '#fff2bf34')
  gradient.addColorStop(.18, '#fff1bb72')
  gradient.addColorStop(.93, '#fff4cd53')
  gradient.addColorStop(1, '#fff6d300')
  ctx.fillStyle = gradient
  for (let j = 0; j < 3; j++) {
    const v = j * span / 3
    ctx.fillRect(.52, v + .041, reach * .51 - .52, span / 3 - .075)
    ctx.fillRect(reach * .51 + .085, v + .041, reach * .49, span / 3 - .075)
  }
  ctx.restore()
}

function floorContacts(ctx: Brush, room: boolean, distant: boolean) {
  const area = room ? ROOM : HALL
  ctx.save()
  ctx.translate(area.w / 2 - area.x, area.d / 2 - area.z)
  const furniture: Box[] = room ? [SHELF, CUBBIES, PODIUM, MIRROR]
    : distant ? [HALL_BENCH] : [HALL_BENCH, ...EXTRA_BENCHES, HALL_SHOES]
  for (const { x, z, w, d } of furniture) {
    const across = w > d
    const length = Math.max(w, d), half = Math.min(w, d) / 2
    const n = Math.ceil(length / .236)
    for (let j = 0; j < n; j++) {
      const shift = length * ((j + .5) / n - .5)
      const u = x + (across ? shift : 0), v = z + (across ? 0 : shift)
      glow(ctx, u, v, across ? .51 : half + .357, across ? half + .337 : .51, '#6a3f244e')
      glow(ctx, u, v, across ? .31 : half + .111, across ? half + .131 : .31, '#532f2192')
    }
  }
  const pots = room ? [[-5.12, -1.59], [-5.126, .69], [4.72, -5.33]] :
    [[-1.61, -6.75], [2.09, -6.71], [3.04, -2.91], [3,15.9], [3,25.6], [3,HALL_END-.6]]
  for (const [x, z] of distant && !room ? [pots[2]] : pots) {
    glow(ctx, x, z, .511, .438, '#6e442c87')
    glow(ctx, x, z, .306, .301, '#57301fd2')
  }
  for (const z of DOORS) for (const sign of [-1, 1]) {
    glow(ctx, room ? 7.365 : -1.955, z + .813 * sign, .412, .329, '#64412780')
  }
  ctx.restore()
}

function plank(ctx: Brush, rng: () => number, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = '#69422e31'
  ctx.fillRect(x + w - .008, y + .002, .005, h - .005)
  ctx.fillRect(x + .004, y + h - .009, w - .01, .006)
  ctx.fillStyle = '#fff9ce8c'
  ctx.fillRect(x + .004, y, .009, h)
  ctx.fillRect(x + .006, y + .003, w - .01, .007)
  const knot = rng() * 1.2
  for (let i = 0; i < 11; i++) {
    const u = x + (.06 + .88 * rng()) * w
    const start = y + rng() * .42 * h
    ctx.strokeStyle = rng() > .43 ? '#8e50252a' : '#fff6cf46'
    ctx.lineWidth = .003 + rng() * .006
    ctx.beginPath()
    ctx.moveTo(u, start)
    ctx.bezierCurveTo(u + knot * .025, start + h * .14, u - .018, start + h * .315, u + .003, start + h * .51)
    ctx.stroke()
  }
  if (knot > 1.041) {
    ctx.strokeStyle = '#a563412f'
    ctx.lineWidth = .006
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.ellipse(x + .145, y + h * .6, .009 + .01 * i, .029 + .028 * i, .11, 0, tau)
      ctx.stroke()
    }
  }
}

function terrazzo(ctx: Brush, rng: () => number, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = '#81715942'
  ctx.fillRect(x + w - .008, y + .003, .007, h - .006)
  ctx.fillRect(x + .003, y + h - .009, w - .006, .007)
  ctx.fillStyle = '#fffcef96'
  ctx.fillRect(x + .005, y, .011, h - .006)
  ctx.fillRect(x, y + .006, w - .006, .01)
  for (let i = 0; i < 78; i++) {
    const u = x + (.04 + .91 * rng()) * w, v = y + (.03 + rng() * .92) * h
    const a = .004 + .016 * rng(), b = a * (.35 + .75 * rng())
    ctx.fillStyle = ['#6a76674f', '#ba7d5140', '#fffdf6be', '#86634e52'][i % 4]
    ctx.beginPath()
    ctx.moveTo(u, v + b)
    ctx.lineTo(u - a * .67, v - b * .55)
    ctx.lineTo(u + a * .41, v - b * .75)
    ctx.lineTo(u + a * .67, v + b * .16)
    ctx.fill()
  }
}

export function floor(root: Group, zone: SchoolZone, distant = false) {
  const room = zone === 'class', area = room ? ROOM : HALL
  const { x, z, w, d } = area
  const p = new Parts()
  p.box(0x5c8f83, [x, -.27, z], [w + .32, .32, d + .32])
  p.box(0x9f7457, [x, -.095, z], [w + .24, .175, d + .24])
  p.box(0xeec69c, [x, -.031, z], [w + .26, .035, d + .26])
  p.mesh(root, '실내 마루 받침', false)
  const width = distant ? (room ? 768 : 320) : (room ? 1536 : 640), height = distant ? 768 : room ? 1536 : 2560
  const map = art(width, height, ctx => {
    const rng = seed(2427), grainRng = seed(52821)
    ctx.scale(width / w, height / d)
    ctx.fillStyle = room ? '#ae8160' : '#afa996'
    ctx.fillRect(0, 0, w, d)
    const boardWidth = room ? .24 : .575
    const shades = room ? ['#e4bd90', '#e3b78a', '#eec49a', '#e3b989', '#e9be90', '#dfb28a'] : ['#eee3cb', '#ece3d1', '#f4e8d6']
    const columns = Math.ceil(w / boardWidth)
    for (let i = 0; i < columns; i++) {
      const u = i * w / columns, sw = w / columns
      let v = room ? -rng() * 1.47 : 0
      while (v < d) {
        const len = room ? 1.08 + rng() * .94 : .575
        ctx.fillStyle = shades[Math.floor(rng() * shades.length)]
        ctx.fillRect(u + .002, v + .002, sw - .005, len - .005)
        if (room) plank(ctx, grainRng, u, v, sw, len)
        else terrazzo(ctx, grainRng, u, v, sw, len)
        v += len
      }
    }
    if (room) {
      for (let i = 0; i < 3; i++) windowLight(ctx, .15, 1.13 + i * 2.41, 2.27, 4.75, 1)
      windowLight(ctx,.15,11.5,2.3,5,1)
      glow(ctx, .12, 4.7, 6.8, 7.6, '#fff2ac42')
    } else {
      for (let i = 0; i < HALL_BAYS; i++) windowLight(ctx, w, .3 + d / HALL_BAYS * i, 3.11, 4.05, -1)
      ctx.fillStyle = '#9cada2'
      for (const u of [.13, w - .24]) ctx.fillRect(u, 0, .11, d)
      ctx.fillStyle = '#d49b53'
      ctx.fillRect(1.37, 0, .045, d)
      ctx.fillRect(1.46, 0, .045, d)
    }
    for (let i = 0; i < 4; i++) {
      const dist = i % 2 ? d : w
      const horizontal = i % 2 === 0
      const a = i < 2 ? 0 : dist, b = a + (i < 2 ? 1 : -1) * .61
      const shade = ctx.createLinearGradient(horizontal ? a : 0, horizontal ? 0 : a,
        horizontal ? b : 0, horizontal ? 0 : b)
      shade.addColorStop(0, '#653e2367')
      shade.addColorStop(.33, '#653e231f')
      shade.addColorStop(1, '#653e2300')
      ctx.fillStyle = shade
      ctx.fillRect(0, 0, w, d)
    }
    floorContacts(ctx, room, distant)
  })
  panel(root, room ? '햇살 드는 참나무 마루' : '학교 복도 테라조', [x, 0, z], [w, d], map, [-Math.PI / 2, 0, 0], true)
}

export function blackboard(parent: Group, message: string) {
  const { x, z } = BOARD
  const map = art(1280, 416, ctx => {
    const g = ctx.createLinearGradient(0, 0, 1190, 416)
    g.addColorStop(0, '#275b54')
    g.addColorStop(.42, '#246356')
    g.addColorStop(1, '#154942')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 1280, 416)
    const rng = seed(984)
    for (let i = 0; i < 2400; i++) {
      ctx.fillStyle = '#effde112'
      ctx.fillRect(rng() * 1280, rng() * 416, 1 + 3 * rng(), 1 + 2 * rng())
    }
    ctx.fillStyle = '#d6f5ddab'
    ctx.fillRect(54, 128, 1172, 3)
    text(ctx, '오늘의 우리 반', 68, 77, 72, '#fff5c0', 589, 'left')
    text(ctx, '6학년', 1121, 81, 51, '#a7e9d2')
    const lines: string[] = []
    const clean = message.replace(/\s+/g, ' ').trim() || '우리 반에 온 걸 환영해요!'
    const chars = Array.from(clean)
    if (chars.length <= 17) lines.push(clean)
    else if (chars.length > 54) {
      // 교사 안내는 최대 110자다. 원문을 유지하면서 3~4행으로 균등하게 배치한다.
      const n = chars.length > 81 ? 4 : 3
      let start = 0
      for (let row = 0; row < n; row++) {
        let end = start + Math.ceil((chars.length - start) / (n - row))
        if (row < n - 1) {
          for (const offset of [0, 1, -1, 2, -2]) {
            if (chars[end + offset] === ' ') { end += offset; break }
          }
        }
        lines.push(chars.slice(start, end).join('').trim())
        start = end
      }
    }
    else {
      const center = Math.ceil(chars.length / 2)
      let cut = center
      for (let i = 0; i <= 4; i++) {
        if (chars[center + i] === ' ') { cut = center + i; break }
        if (chars[center - i] === ' ') { cut = center - i; break }
      }
      lines.push(chars.slice(0, cut).join('').trim(), chars.slice(cut).join('').trim())
    }
    const step = lines.length > 2 ? 247 / lines.length : 113
    lines.forEach((line, i) => text(ctx, line, 64, 264 + (i - (lines.length - 1) / 2) * step,
      lines.length > 2 ? 48 : 68, '#edf9e8', 1148, 'left'))
    ctx.strokeStyle = '#ffe46b'
    ctx.lineWidth = 5
    for (const [a, b] of [[647, 74], [720, 53]]) {
      ctx.beginPath()
      for (let i = 0; i <= 10; i++) {
        const r = i % 2 ? 12 : 25, t = i * tau / 10
        ctx.lineTo(a + r * Math.sin(t), b - r * Math.cos(t))
      }
      ctx.stroke()
    }
  })
  return panel(parent, '오늘의 학급 소식', [x, 1.655, z + .147], [4.464, 1.424], map)
}

function walkGuide(ctx: Brush) {
  text(ctx, '동네 산책 안내', 210, 49, 43, '#2e5850')
  const places = [
    ['운정초 운동장', '#f8d6ad'],
    ['새암공원', '#bfe4bb'],
    ['소리천', '#b9e5ed'],
    ['호수공원', '#d5cff1'],
  ]
  const shape = (color: string, path: string) => {
    ctx.fillStyle = color
    ctx.fill(new Path2D(path))
  }
  places.forEach(([name, color], i) => {
    ctx.save()
    ctx.translate(16, 88 + i * 104)
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.roundRect(0, 0, 388, 92, 16)
    ctx.fill()
    text(ctx, name, 242, 47, 38, '#264c45', 261)
    if (i === 0) {
      for (const [inset, fill] of [[0, '#cd6248'], [5, '#fff9df'], [8, '#cd6248'], [13, '#fff9df'], [16, '#6eac65']] as const) {
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.roundRect(14 + inset, 17 + inset, 86 - 2 * inset, 58 - 2 * inset, 29 - inset)
        ctx.fill()
      }
    } else if (i === 1) {
      shape('#825936', 'M34 42h8v35h-8z M69 37h9v40h-9z')
      shape('#247354', 'M73 9l26 51H48z')
      shape('#4a9954', 'M38 16a23 23 0 1 0 .1 0')
      shape('#418550', 'M11 79Q55 62 103 79Z')
    } else if (i === 2) {
      shape('#2888ae', 'M43 12H77C124 43 7 51 97 80H44C-27 46 104 39 43 12')
      shape('#fff9df', 'M14 30q9 6 19 0v6q-10 6-19 0z M81 54q10 6 19 0v6q-9 6-19 0z')
    } else {
      shape('#ffbc43', 'M77 11a16 16 0 1 0 .1 0')
      shape('#447268', 'M12 50l28-31 20 22 11-9 29 18z')
      shape('#397da5', 'M12 55h88q-43 19-88 0 M29 70h55q-27 12-55 0')
    }
    ctx.restore()
  })
}

export function timetable(root: Group, x: number, z: number) {
  const online = typeof document !== 'undefined' && document.documentElement?.hasAttribute('data-online')
  const schedule = art(420, 510, ctx => {
    ctx.fillStyle = '#fff9df'
    ctx.fillRect(0, 0, 420, 510)
    if (online) return walkGuide(ctx)
    text(ctx, '우리 반 시간표', 210, 49, 43, '#2e5850')
    const subjects = ['국어', '수학', '과학', '음악', '미술', '체육']
    const colors = ['#f5d7ad', '#abdcbc', '#b9dee8', '#edcadd', '#f6de8d', '#cfcaea']
    for (let i = 0; i < 5; i++) {
      text(ctx, '월화수목금'[i], i * 79 + 51, 103, 34, '#247463')
      for (let row = 0; row < 6; row++) {
        const n = (row + 2 * i + (i > 1 ? 1 : 0)) % 6
        ctx.fillStyle = colors[n]
        ctx.fillRect(16 + i * 79, 133 + row * 60, 73, 55)
        text(ctx, subjects[n], i * 79 + 52, 162 + row * 60, 25, '#36453c')
      }
    }
  })
  panel(root, online ? '동네 산책 안내' : '예시 시간표', [x, 1.598, z], [1.016, 1.235], schedule)
}
