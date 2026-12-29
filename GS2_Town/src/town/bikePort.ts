import type {Paint} from './paint'

export function bikePort(p: Paint, x: number, z: number, accent: number) {
  type V = [number, number, number]
  const q = (dx: number, y: number, dz: number): V => [x + dx, y, z + dz]
  const roofY = (dz: number) => 2.42 + dz * 0.14; // 앞쪽이 높은 경사 지붕
  const steel = 0x8d9aa3, pale = 0xd5dde0, dark = 0x39434b
  // 콘크리트 바닥과 앞쪽 포인트 경계선
  p.beam(q(-2.7, 0.04, 0), q(2.7, 0.04, 0), 2.76, 0.08, 0xc9c8c0)
  p.beam(q(-2.62, 0.085, 1.3), q(2.62, 0.085, 1.3), 0.07, 0.03, accent)
  // 기둥, 받침판, 지붕 버팀대, 경사 보
  for (const dx of [-2.45, 0, 2.45]) {
    for (const dz of [-1.15, 0.95]) {
      p.beam(q(dx, 0.08, dz), q(dx, 0.13, dz), 0.24, 0.24, dark)
      p.rod(q(dx, 0.1, dz), q(dx, roofY(dz) - 0.06, dz), 0.05, steel, 8)
      const inner = dz + (dz > 0 ? -0.4 : 0.4)
      p.rod(q(dx, 1.9, dz), q(dx, roofY(inner) - 0.07, inner), 0.025, steel)
    }
    p.beam(q(dx, roofY(-1.25) - 0.07, -1.25), q(dx, roofY(1.15) - 0.07, 1.15), 0.08, 0.08, steel)
  }
  // 옅은 색 지붕 패널과 이음매 골
  const panel = 5.3 / 6
  for (let i = 0; i <= 6; i++) {
    const dx = -2.65 + i * panel, mid = dx + panel / 2
    if (i < 6) p.beam(q(mid, roofY(-1.32), -1.32), q(mid, roofY(1.22), 1.22), panel, 0.045, i % 2 ? 0xb9dcdf : 0xcbe7e6)
    p.beam(q(dx, roofY(-1.33) + 0.035, -1.33), q(dx, roofY(1.23) + 0.035, 1.23), 0.045, 0.05, pale)
  }
  // 앞 처마, 뒤 물받이, 빗물 홈통
  p.beam(q(-2.69, roofY(1.25), 1.25), q(2.69, roofY(1.25), 1.25), 0.08, 0.12, accent)
  p.beam(q(-2.69, roofY(-1.34) - 0.03, -1.34), q(2.69, roofY(-1.34) - 0.03, -1.34), 0.1, 0.09, steel)
  p.rod(q(2.6, 0.1, -1.32), q(2.6, 2.2, -1.32), 0.035, pale)
  // 지붕 환기구: 받침 위에 겹겹이 얹은 루버
  for (const dx of [-panel * 1.5, panel * 1.5]) {
    p.beam(q(dx, roofY(-0.75) + 0.06, -0.75), q(dx, roofY(-0.2) + 0.06, -0.2), 0.58, 0.08, dark)
    for (let i = 0; i < 4; i++) {
      const dz = -0.7 + i * 0.15, y = roofY(dz) + 0.13
      p.beam(q(dx - 0.32, y, dz), q(dx + 0.32, y, dz), 0.09, 0.035, pale)
    }
  }
  // 뒷면 가로살: 사이 틈으로 바람이 통함
  for (let i = 0; i < 6; i++)
    p.beam(q(-2.45, 0.4 + i * 0.22, -1.2), q(2.45, 0.4 + i * 0.22, -1.2), 0.035, 0.1, i === 5 ? accent : pale)
  // 바닥 레일과 둥근 자전거 거치대
  p.beam(q(-2.3, 0.11, -0.65), q(2.3, 0.11, -0.65), 0.08, 0.06, dark)
  for (let i = 0; i < 9; i++) for (let k = 0; k < 6; k++) {
    const dx = -2.2 + i * 0.55, a = k * Math.PI / 6, b = (k + 1) * Math.PI / 6
    p.rod(q(dx - Math.cos(a) * 0.15, 0.12 + Math.sin(a) * 0.55, -0.65),
      q(dx - Math.cos(b) * 0.15, 0.12 + Math.sin(b) * 0.55, -0.65), 0.022, steel,5,.022,false)
  }
  // 자전거: u는 진행 방향, v는 좌우 방향
  const bike = (cx: number, cz: number, yaw: number, paint: number, trim: number, bloom: number) => {
    const c = Math.cos(yaw), s = Math.sin(yaw)
    const t = (u: number, y: number, v = 0): V => q(cx + u * c - v * s, y + 0.08, cz + u * s + v * c)
    const tube = (a: V, b: V, r = 0.027, color = paint) => p.rod(a, b, r, color,5,r,false)
    for (const u of [-0.55, 0.55]) {
      const rim = (a: number, r: number) => t(u + Math.cos(a) * r, 0.36 + Math.sin(a) * r)
      for (let i = 0; i < 14; i++) { // 타이어, 림, 바퀴살
        const a = i * Math.PI / 7, b = a + Math.PI / 7
        tube(rim(a, 0.33), rim(b, 0.33), 0.028, dark)
        tube(rim(a, 0.29), rim(b, 0.29), 0.011, 0xf2eee2)
        if (i % 2 === 0) tube(t(u, 0.36), rim(a, 0.29), 0.007, pale)
      }
      for (let i = 0; i < 4; i++) // 흙받이
        p.beam(rim(0.5 + i * 0.55, 0.39), rim(1.05 + i * 0.55, 0.39), 0.08, 0.02, trim)
      tube(t(u, 0.36, -0.07), t(u, 0.36, 0.07), 0.035, steel)
    }
    // 낮고 둥근 느낌의 프레임과 앞뒤 포크
    const crank = t(-0.08, 0.34), seat = t(-0.22, 0.78), head = t(0.36, 0.86)
    for (const [a, b] of [[crank, seat], [crank, head], [t(-0.18, 0.64), t(0.38, 0.74)]]) tube(a, b, 0.032)
    for (const v of [-0.055, 0.055]) {
      for (const [a, b] of [[crank, t(-0.55, 0.36, v)], [seat, t(-0.55, 0.36, v)], [head, t(0.55, 0.36, v)]]) tube(a, b, 0.018)
      tube(t(-0.08, 0.34), t(-0.08 + v * 2.4, 0.34 - v * 2, v * 2), 0.015, steel); // 크랭크
      p.beam(t(-0.14 + v * 2.4, 0.34 - v * 2, v * 2.6), t(-0.02 + v * 2.4, 0.34 - v * 2, v * 2.6), 0.08, 0.03, dark)
      tube(t(0.32, 1.06, v), t(0.24, 1.08, v * 4.6), 0.018, pale); // 손잡이
      tube(t(0.24, 1.08, v * 4.6), t(0.1, 1.05, v * 5), 0.03, trim)
      p.beam(t(-0.75, 0.8, v), t(-0.27, 0.8, v), 0.03, 0.025, steel); // 짐받이
    }
    tube(t(0.32, 1.06, -0.055), t(0.32, 1.06, 0.055), 0.018, pale)
    tube(head, t(0.32, 1.06), 0.022, pale)
    tube(seat, t(-0.25, 0.92), 0.02, pale)
    p.beam(t(-0.4, 0.95), t(-0.2, 0.95), 0.19, 0.07, trim); // 안장
    p.beam(t(-0.21, 0.95), t(-0.06, 0.94), 0.09, 0.05, trim)
    tube(t(-0.12, 0.3, 0.05), t(-0.24, 0.01, 0.2), 0.014, steel); // 받침다리
    p.beam(t(-0.79, 0.76), t(-0.76, 0.76), 0.08, 0.06, 0xe5483f); // 후미등
    // 바구니: 바닥, 테두리, 세로살, 작은 꽃
    p.beam(t(0.46, 0.85), t(0.76, 0.85), 0.3, 0.025, 0xb98249)
    const corner: [number, number][] = [[0.44, -0.17], [0.8, -0.17], [0.8, 0.17], [0.44, 0.17]]
    corner.forEach(([u, v], i) => {
      const [nu, nv] = corner[(i + 1) % 4]
      for (const y of [0.87, 0.96, 1.05]) tube(t(u, y, v), t(nu, y, nv), 0.014, 0xd9a566)
      for (let k = 0; k < 3; k++) {
        const w = k / 3, du = u + (nu - u) * w, dv = v + (nv - v) * w
        tube(t(du, 0.86, dv), t(du, 1.05, dv), 0.01, 0xc48f52)
      }
      const fu = 0.62 + (u - 0.62) * 0.45, fv = v * 0.45
      tube(t(fu, 0.87, fv), t(fu, 1.06, fv), 0.015, 0x6fa65a)
      tube(t(fu, 1.06, fv), t(fu, 1.11, fv), 0.05, i % 2 ? bloom : 0xfff3c9)
    })
  }
  bike(-1.25, 0.4, 0.2, 0xf27d72, 0x8a5538, 0xffb7c8)
  bike(1.25, 0.4, 0.2, 0x4fb5ac, 0xf0b84a, 0xffd45e)
}
