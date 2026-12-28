import { Group } from 'three'
import { art, panel, Parts, tau, text, type V } from './craft.ts'

export const souvenirLabels: Record<string, string> = {
  life: '나비 장식', explore: '동네 엽서', quest: '완주 배지', battle: '방해꾼 모형',
  plant: '작은 화분', books: '문고본', star: '별 트로피',
}

export function plant(p: Parts, x: number, y: number, z: number, s: number, pot = 0xe59658, seed = 0) {
  p.post(pot, [x, y + .113 * s, z], .144 * s, .226 * s, 10)
  p.post(0xffdba5, [x, y + .214 * s, z], .158 * s, .053 * s, 10)
  p.post(0x623e2d, [x, y + .242 * s, z], .126 * s, .013 * s)
  for (let k = 0; k < 7; k++) {
    const a = 2.39 * k + seed, m = .045 + .019 * k
    const l = Math.cos(a) * m, r = Math.sin(a) * m, h = .51 - .02 * k
    const tip: V = [x + l * s, y + h * s, z + r * s]
    p.rod(0x407e54, [x, y + .235 * s, z], tip, .009 * s, 4)
    p.orb([0x9ac560, 0x5aa578, 0x79b45b, 0x348970][k % 4], tip, [.085 * s, .126 * s, .052 * s], [1.1 * Math.sin(a), a, -1.08 * Math.cos(a)])
  }
}

function star(p: Parts, x: number, y: number, z: number, r: number, face: number, edge: number) {
  const rim = (i: number, front: boolean): V => {
    const a = Math.PI * i / 5, radius = i % 2 ? .51 * r : r
    return [x + Math.sin(a) * radius, y + Math.cos(a) * radius, z + (front ? 1 : -1) * r * .14]
  }
  for (let i = 0; i < 10; i++) {
    const a = rim(i, true), b = rim(i + 1, true), c = rim(i, false), d = rim(i + 1, false)
    p.face(face, [x, y, z + r * .45], b, a)
    p.face(face, [x, y, z - r * .43], c, d)
    p.face(edge, a, b, d, c)
  }
}

function frame(root: Group, p: Parts, photo?: string, accent?: number) {
  p.slab(0xc08552, 0x865a45, [0, .015, 0], [.22, .027, .105], .009)
  p.box(accent ?? 0xe1a068, [0, .106, 0], [.288, .195, .023])
  p.box(0xfffae8, [0, .108, .013], [.278, .181, .01])
  const map = art(256, 144, ctx => {
    ctx.fillStyle = '#83d2e8'
    ctx.fillRect(0, 0, 256, 144)
    ctx.fillStyle = '#ffd766'
    ctx.beginPath()
    ctx.arc(200, 34, 19, 0, tau)
    ctx.fill()
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = ['#43887f', '#6aac8b', '#7eba77', '#a3cc64'][i]
      ctx.beginPath()
      ctx.arc(20 + 73 * i, 156 + i * 5, 95, Math.PI, tau)
      ctx.fill()
    }
    text(ctx, '우리 동네', 126, 106, 26, '#ffffff')
  })
  const picture = panel(root, '풍경 인화면', [0, .119, .019], [.246, .138], map)
  // 촬영 결과는 세션에 들어온 로컬 이미지로만 반영한다. 외부 주소는 읽지 않는다.
  if (map && typeof Image !== 'undefined' && photo && /^data:image\/(jpeg|webp|png);base64,/.test(photo)) {
    const image = new Image()
    map.addEventListener('dispose', () => { image.onload = null })
    image.onload = () => {
      if (!root.children.includes(picture)) return
      const canvas = map.image as HTMLCanvasElement
      const k = Math.max(canvas.width / image.naturalWidth, canvas.height / image.naturalHeight)
      const w = image.naturalWidth * k, h = image.naturalHeight * k
      canvas.getContext('2d')?.drawImage(image, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h)
      map.needsUpdate = true
      root.userData.onPhotoReady?.()
    }
    image.src = photo
  }
}

// 전시대에 같은 종류가 반복돼도 원래 실루엣은 남기고 날개, 테두리, 리본 등의 색을 달리한다.
const details = [0xe46b64, 0x4585ca, 0x41a979, 0xed9652, 0x8f6bcd, 0x3fa8a9, 0xce608d, 0xc78c38, 0x4190b4, 0x64a34e, 0xb16376]
export function souvenir(item: string, photo?: string, variant = 0): Group {
  const root = new Group()
  root.name = souvenirLabels[item] || '별 장식'
  const accent = variant > 0 ? details[(variant - 1) % details.length] : undefined
  const p = new Parts()
  if (item === 'plant') {
    plant(p, 0, 0, 0, .435, 0xffa55c)
  } else if (item === 'books') {
    for (let i = 0; i < 3; i++) {
      const y = i * .041, a = i * .16
      p.box([0x408aa5, 0xe47152, 0xffcc53][i], [0, y + .02, 0], [.211, .039, .153], [0, a, 0])
      p.box(0xfff4d8, [.003, y + .02, .006], [.209, .026, .157], [0, a, 0])
    }
    p.box(0xc76846, [.011, .1232, .003], [.118, .002, .053], [0, .32, 0])
    p.box(0xfff6dc, [.011, .1248, .003], [.103, .002, .037], [0, .32, 0])
    p.box(0x507b71, [.011, .126, .003], [.063, .002, .007], [0, .32, 0])
  } else if (item === 'explore') frame(root, p, photo, accent)
  else {
    p.post(0x865134, [0, .014, 0], .097, .028, 12)
    p.post(0xffcf61, [0, .032, 0], .093, .014, 12)
    p.post(item === 'life' ? 0x388c8a : item === 'battle' ? 0x6b397d : 0xc87738, [0, .041, 0], .081, .007, 12)
    p.post(0xffd778, [0, .045, 0], .068, .004, 12)
    if (item === 'life') {
      p.rod(0xc28c44, [0, .025, 0], [0, .153, 0], .007)
      for (const side of [-1, 1]) {
        const a = [-.18, side * .36, side * -.838] as V
        p.orb(0x304f79, [side * .072, .191, -.006], [.057, .092, .019], a)
        p.orb(accent ?? 0x45c6ee, [side * .066, .192, .006], [.042, .07, .018], a)
        p.orb(0x325087, [side * .059, .119, 0], [.052, .044, .015], [0, side * .43, side * -.22])
        p.orb(accent ?? 0x599eee, [side * .057, .12, .011], [.036, .03, .012])
        p.orb(0xffc85b, [side * .063, .115, .022], [.014, .012, .005])
        for (const [u, v, w] of [[.059, .232, .011], [.092, .221, .002], [.108, .192, -.002]]) {
          p.gem(0xfffddb, [u * side, v, w + .012], [.009, .01, .006])
        }
        p.rod(0x344563, [0, .192, .023], [side * .025, .257, .014], .003, 4)
        p.orb(0xffef87, [side * .03, .259, .014], [.009, .009, .009])
      }
      p.orb(0x213d62, [0, .152, .025], [.016, .064, .017])
    } else if (item === 'battle') {
      p.post(0x885192, [0, .073, 0], .016, .08)
      p.gem(accent ?? 0x8c4ead, [0, .151, 0], [.113, .108, .11], [.2, .4, .1])
      for (const side of [-1, 1]) {
        p.gem(0xbd75df, [side * .112, .121, .012], [.043, .04, .046])
        p.orb(0x3f2058, [side * .039, .162, .086], [.039, .023, .013], [0, 0, side * .45])
        p.orb(0xffdf34, [side * .039, .161, .096], [.029, .014, .011], [0, 0, side * .45])
        p.gem(0xfff6c4, [side * .051, .168, .106], [.007, .006, .004])
        p.gem(0xc78fe2, [side * .066, .226, -.012], [.036, .046, .037], [.1, 0, -side * .5])
      }
    } else {
      p.post(0xde9e39, [0, .081, 0], .014, .094)
      if (item === 'quest') {
        for (const side of [-1, 1]) p.box(accent ?? 0xd54e47, [side * .062, .091, -.011], [.049, .106, .014], [0, 0, side * .349])
        p.post(0xe59624, [0, .166, 0], .099, .025, 14, [Math.PI / 2, 0, 0])
        p.post(0xffd868, [0, .166, .014], .093, .012, 18, [Math.PI / 2, 0, 0])
        p.post(accent ?? 0x25968e, [0, .166, .022], .081, .01, 18, [Math.PI / 2, 0, 0])
        star(p, 0, .166, .036, .064, 0xffe55f, 0xffb231)
        for (let j = 0; j < 10; j++) {
          const a = j * tau / 10
          p.gem(0xfff6b1, [Math.sin(a) * .072, .166 + Math.cos(a) * .072, .028], [.005, .005, .003])
        }
      } else star(p, 0, .163, 0, .118, 0xffdd51, 0xf9992c)
    }
  }
  p.mesh(root, root.name + ' · 조형', false)
  return root
}
