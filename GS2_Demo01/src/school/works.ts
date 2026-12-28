import type { Group } from 'three'
import { art, panel, Parts, tau, text, type Brush } from './craft.ts'
import { seed } from './surfaces.ts'

const ink = '#477574'
const paper = ['#fff7d8', '#fef1e6', '#f7faec', '#fffbed', '#eff5ff', '#fff2d9']

function oval(c: Brush, color: string, x: number, y: number, w: number, h: number, a = 0) {
  c.fillStyle = color
  c.beginPath()
  c.ellipse(x, y, w, h, a, 0, tau)
  c.fill()
}

function poly(c: Brush, color: string, points: number[][]) {
  c.fillStyle = color
  c.beginPath()
  for (const [x, y] of points) c.lineTo(x, y)
  c.fill()
}

function drawing(c: Brush, i: number) {
  c.fillStyle = paper[i]
  c.fillRect(0, 0, 242, 252)
  c.fillStyle = ['#cbe7ef', '#92cbc8', '#e9dcf9', '#b0d9f2', '#d2edd4', '#f9dc88'][i]
  c.fillRect(14, 15, 214, 201)
  c.save()
  c.beginPath()
  c.rect(14, 15, 214, 201)
  c.clip()
  if (i === 0) {
    for (const [n, col] of ['#f46958', '#ff9d43', '#fee038', '#79be78', '#4c9ebb', '#9073c3'].entries()) {
      c.strokeStyle = col
      c.lineWidth = 12
      c.beginPath()
      c.arc(91, 191, 136 - n * 12, Math.PI, tau)
      c.stroke()
    }
    for (const x of [17, 61, 111, 183, 232]) oval(c, '#fffdf0', x, 192, 39, 39)
    oval(c, '#ffdc4a', 37, 42, 29, 29)
  } else if (i === 1) {
    for (const side of [-1, 1]) {
      oval(c, '#e66a51', 120 + side * 43, 95, 38, 56, side * .632)
      oval(c, '#ffd342', 120 + side * 43, 87, 19, 23)
      oval(c, '#ffb747', 120 + side * 34, 152, 29, 35, side * -.7)
      oval(c, '#f2f5ed', 120 + side * 43, 149, 9, 11)
      poly(c, ink, [[118, 93], [120 + side * 34, 39], [120 + side * 22, 44], [119, 82]])
    }
    oval(c, ink, 120, 122, 11, 52)
  } else if (i === 2) {
    oval(c, '#446287', 123, 114, 85, 88)
    for (let k = 0; k < 22; k++) oval(c, '#fff89e', 123 + Math.cos(k * 4) * (57 + k), 112 + Math.sin(k * 4) * 68, 2.8, 2.8)
    c.translate(123, 105)
    c.rotate(.36)
    poly(c, '#f87b43', [[-15, 14], [0, 86], [16, 14]])
    poly(c, '#f4eece', [[-21, 38], [-25, -14], [0, -67], [25, -14], [21, 38]])
    poly(c, '#ec6347', [[0, -68], [-15, -39], [16, -39]])
    oval(c, '#379ca4', 0, -9, 13, 13)
  } else if (i === 3) {
    oval(c, '#fff488', 182, 63, 26, 26)
    oval(c, '#7eba67', 101, 240, 174, 91)
    c.fillStyle = '#fff0c2'
    c.fillRect(60, 95, 114, 82)
    poly(c, '#d35f4d', [[31, 105], [116, 37], [199, 105]])
    c.fillStyle = '#8e5c45'
    c.fillRect(99, 125, 29, 52)
    for (const x of [68, 139]) {
      c.fillStyle = '#4faeba'
      c.fillRect(x, 123, 23, 23)
    }
  } else if (i === 4) {
    for (let n = 0; n < 3; n++) {
      const h = n === 1 ? 72 : 137, x = 51 + 68 * n
      c.fillStyle = ink
      c.fillRect(x - 4, h, 8, 157)
      const color = ['#ef734c', '#eeaf2e', '#c882a9'][n]
      for (let j = 0; j < 7; j++) {
        const a = j * tau / 7
        oval(c, color, x + 23 * Math.cos(a), h + 23 * Math.sin(a), 14, 15)
      }
      oval(c, '#fff5ae', x, h, 15, 16)
    }
  } else {
    oval(c, '#426784', 121, 112, 73, 75)
    oval(c, '#66b391', 98, 87, 24, 36, .8)
    oval(c, '#66b391', 135, 122, 28, 40, -.35)
    oval(c, '#66b391', 174, 82, 14, 21, -.73)
    c.strokeStyle = '#fffded'
    c.lineWidth = 8
    c.beginPath()
    c.ellipse(121, 115, 104, 21, -.52, 0, Math.PI)
    c.stroke()
  }
  c.restore()
  text(c, ['무지개', '봄 나들이', '달까지', '우리 동네', '꽃밭', '지구'][i], 121, 233, 23, ink)
}

// 교실에서 그린 수채화와 색종이 작품을 서로 다른 높이로 집어 둔다.
export function artwork(root: Group, x: number, y: number, z: number, w: number, hall: boolean) {
  const count = hall ? 6 : 4
  const h = w / count * 1.116
  const map = art(count * 264, 302, ctx => {
    const rng = seed(71)
    for (let n = 0; n < count; n++) {
      ctx.save()
      ctx.translate(n * 264 + 132, 144 + Math.cos(n * .822) * 9)
      ctx.rotate((rng() - .5) * .154)
      ctx.translate(-121, -126)
      ctx.fillStyle = '#67432947'
      ctx.fillRect(7, 9, 242, 252)
      drawing(ctx, hall ? n : [3, 0, 1, 4][n])
      ctx.restore()
    }
  })
  const p = new Parts()
  p.box(0x986345, [x - .041, y, z], [.067, h + .156, w + .09])
  p.box(0xd2a069, [x - .023, y, z], [.069, h + .09, w])
  p.rod(0x93734f, [x + .043, y + h * .41, z - w / 2], [x + .043, y + h * .41, z + w / 2], .009)
  for (let i = 0; i < count; i++) {
    p.box([0x4ca193, 0xec7157, 0xf2c653][i % 3], [x + .049, y + h * .42, z + (i + .5 - count / 2) * w / count],
      [.04, .107, .062], [.28 - i * .108, 0, .02])
  }
  p.mesh(root, '작품 게시판과 나무집게', false)
  panel(root, '우리 반 그림', [x + .027, y, z], [w, h], map, [0, Math.PI / 2, 0], false, true)
}

export function glass(root: Group, centers = [-3.42, -1.015, 1.39]) {
  const map = art(400, 314, ctx => {
    const shade = ctx.createLinearGradient(0, 0, 0, 314)
    shade.addColorStop(0, '#d8fbfdc9')
    shade.addColorStop(.47, '#acf0ff89')
    shade.addColorStop(1, '#b6ede35b')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, 400, 314)
    ctx.rotate(-.49)
    ctx.fillStyle = '#ffffff49'
    for (let i = -1; i < 3; i++) {
      const x = 83 + i * 167
      ctx.fillRect(x, -250, 27, 813)
      ctx.fillRect(x + 34, -250, 11, 813)
    }
  })
  for (const z of centers) {
    panel(root, '창문에 반사된 햇살', [-5.491, 1.801, z],
      [2.39, 1.936], map, [0, Math.PI / 2, 0], false, true)
  }
}

export function curtain(p: Parts, z: number) {
  const heights = [.955, 1.287, 1.59, 1.997, 2.822]
  const widths = [.246, .186, .11, .238, .366]
  const point = (i: number, j: number): [number, number, number] => [
    -5.35 + (j % 2 ? .072 : .019) + Math.sin(i * .713) * .045,
    heights[i] + (i === 0 ? .038 * Math.cos(j * 1.64) : 0),
    z - .035 + j / 7 * widths[i],
  ]
  for (let i = 0; i < 4; i++) for (let j = 0; j < 7; j++) {
    const a = point(i, j), b = point(i + 1, j), c = point(i + 1, j + 1), d = point(i, j + 1)
    p.face(j % 2 ? 0xa4bf80 : 0xe0efb2, a, b, c, d)
    p.face(j % 2 ? 0xd5eba3 : 0xa0bc7e, a, d, c, b)
  }
  p.box(0xe0b56b, [-5.263, 1.59, z + .018], [.128, .062, .139])
  p.orb(0xf0d575, [-5.184, 1.59, z + .064], [.035, .047, .037])
  p.rod(0xf2ce77, [-5.192, 1.59, z + .069], [-5.176, 1.375, z + .137], .009)
  p.orb(0xf7d887, [-5.176, 1.358, z + .137], [.024, .052, .031])
}
