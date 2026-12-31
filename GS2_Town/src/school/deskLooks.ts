import type { Group } from 'three'
import { deskOptions, type DeskStyle } from '../field/shared/deskStyle.ts'
import { Parts, tau, type V } from './craft.ts'
import { local, type Seat } from './layout.ts'

// 화분과 미니어처는 전시대와 별개이며, 책상 네 방향 모두 통로 안쪽에 놓인다.
function flower(p: Parts, x: number, y: number, z: number, r: number, color: number) {
  for (let j = 0; j < 7; j++) {
    const a = j * tau / 7, dx = Math.cos(a) * r, dz = Math.sin(a) * r
    p.gem(color, [x + dx, y + .36 * dz, z + dz], [r * .91, r * .45, r * .62], [0, -a, 0])
  }
  p.orb(0xffba38, [x, y + r * .37, z], [r * .78, r * .56, r * .78])
}

function pot(p: Parts, x: number, z: number, plant: DeskStyle['plant']) {
  p.post(0x945851, [x, .743, z], .051, .008, 10)
  p.post(0xe58860, [x, .772, z], .049, .059, 10)
  p.post(0xffb779, [x, .801, z], .056, .017, 10)
  p.post(0x684234, [x, .81, z], .044, .004, 10)
  p.rod(0x487e47, [x, .81, z], [x, .923, z], .005, 5)
  for (let i = 0; i < 4; i++) {
    const a = i * 2.4, h = .836 + i * .014
    p.orb([0x329467, 0x89c753, 0x539d60, 0xa6cb44][i],
      [x + .032 * Math.cos(a), h, z + .032 * Math.sin(a)], [.044, .012, .023], [0, -a, .5])
  }
  if (plant === 'daisy') flower(p, x, .925, z, .031, 0xfff8dd)
  else if (plant === 'berry') {
    p.orb(0xe54848, [x, .909, z], [.038, .043, .038])
    for (let j = 0; j < 5; j++) {
      const a = j * tau / 5
      p.gem(0x48945b, [x + .017 * Math.cos(a), .947, z + .017 * Math.sin(a)], [.023, .01, .012], [0, -a, -.15])
      p.gem(0xffde92, [x + .037 * Math.cos(a), .912, z + .037 * Math.sin(a)], [.004, .006, .004])
    }
  } else {
    for (const side of [-1, 1]) p.orb(0x8ed056, [x + side * .024, .927, z], [.037, .014, .021], [0, -.25, side * .55])
  }
}

function mascot(p: Parts, x: number, z: number, charm: DeskStyle['charm'], color: number) {
  // 3D 얼굴은 작은 모형에서도 눈이 보이도록 관찰 카메라 쪽으로 살짝 기울인다.
  const at = (u: number, y: number, v: number): V => {
    const b = v * .9 - y * .43
    return [x + u * .92 + b * .39, .821 + y * .9 + v * .43, z + b * .92 - u * .39]
  }
  p.post(color, [x, .745, z], .052, .014, 10)
  if(charm==='whale'){
    p.orb(0x369bc1,[x+.022,.806,z],[.043,.032,.038])
    for(const d of [-1,1]){
      p.orb(0x2c8bbf,[x+.061,.839,z+d*.018],[.024,.011,.018],[.49*d,.48*d,.34])
      p.orb(0x9ee4ec,[x-.018+d*.021,.875,z],[.008,.012,.008],[0,0,-d*.64])
    }
    p.orb(0x5dc5e0,[x-.014,.801,z],[.056,.048,.052])
    p.orb(0xfffae3,at(-.014,-.038,.023),[.052,.019,.042])
    for(const d of [-1,1]){
      p.orb(0x204560,at(-.014+d*.024,-.001,.048),[.006,.007,.006])
      p.orb(0x3286b1,at(-.011+d*.051,-.02,.012),[.022,.009,.021],[0,0,-.3*d])
    }
    p.orb(0x8ddae1,[x-.017,.865,z],[.006,.019,.006])
    return
  }
  if(charm==='mill'){
    p.post(0xffdea0,[x,.803,z],.043,.102,10)
    p.post(0x973f36,[x,.852,z],.053,.016,10)
    p.gem(0xff7452,[x,.867,z],[.06,.044,.06])
    p.slab(0x543c3a,0x8c5337,[x,.772,z+.043],[.02,.041,.009],.003)
    for(let i=0;i<4;i++){
      const a=i*tau/4+.46
      const tip=(u:number,v:number,depth:number):V=>[x+Math.sin(a)*u+Math.cos(a)*v,.845+Math.cos(a)*u-Math.sin(a)*v,z+depth]
      p.rod(0xac5e37,tip(0,0,.061),tip(.063,0,.061),.003,5)
      p.face(0xfff7d4,tip(.012,0,.062),tip(.063,0,.062),tip(.063,.02,.061))
      p.face(0xffce83,tip(.012,0,.062),tip(.063,.02,.061),tip(.02,.012,.06))
    }
    p.orb(0x367769,[x,.845,z+.066],[.013,.013,.012])
    return
  }
  if(charm==='mail'){
    p.post(0x564479,[x,.781,z],.014,.059,8)
    p.slab(0xa93347,0xea514c,[x,.846,z],[.098,.088,.071],.012)
    p.orb(0xf47e62,[x,.884,z],[.058,.027,.043])
    p.slab(0x482f40,0x482f40,[x,.866,z+.036],[.069,.01,.005])
    for(let i=0;i<5;i++){
      const a=i*tau/5
      p.gem(0xffdd67,[x+.012*Math.sin(a),.832+.012*Math.cos(a),z+.037],[.007,.014,.006],[0,0,-a])
    }
    return
  }
  const bunny = charm === 'bunny', star = charm === 'star'
  const body = bunny ? 0xfff3d9 : 0xffcc48
  p.orb(body, [x, .779, z], [.039, .034, .037])
  p.post(color, [x, .796, z], .04, .013, 10)
  p.orb(body, [x, .821, z], [.052, .047, .052])
  if (star) {
    for (let i = 0; i < 5; i++) {
      const a = tau * i / 5
      const point = (radius: number, angle: number, depth: number) =>
        at(radius * Math.sin(angle), radius * Math.cos(angle), depth)
      const tip = point(.074, a, 0)
      const l = point(.036, a - .62, 0), r = point(.036, a + .62, 0)
      p.face(0xffed72, l, at(0, 0, .056), tip)
      p.face(0xffbf38, tip, at(0, 0, .056), r)
      p.face(0xe78837, tip, at(0, 0, -.045), l)
      p.face(0xe78837, r, at(0, 0, -.045), tip)
    }
  }
  for (const d of [-1, 1]) {
    if (bunny) {
      p.orb(body, at(.023 * d, .054, 0), [.016, .04, .016], [-.38, .45, -.17 * d])
      p.orb(0xffac9d, at(.023 * d, .057, .013), [.008, .026, .006], [-.38, .45, -.17 * d])
    }
    p.orb(0x402e31, at(.018 * d, .006, .048), [.005, .007, .005])
    p.gem(0xf38774, at(.031 * d, -.006, .042), [.008, .004, .005])
  }
  if (!star) p.orb(bunny ? 0xa66659 : 0xed753a, at(0, -.004, .052), [bunny ? .006 : .019, .006, .011])
}

// 전신 화면에서는 5~10픽셀인 소품의 외곽과 각 장식의 대표색을 남긴다.
function miniatures(p:Parts,seat:Seat,{plant,charm,mat}:DeskStyle){
  if(plant!=='none'){
    const {x,z}=local(seat,-.276,-.137)
    p.rod(0xe58860,[x,.739,z],[x,.81,z],.055)
    p.disc(0x684234,[x,.81,z],.052,6)
    p.rod(0x487e47,[x,.81,z],[x,.923,z],.005)
    for(let i=0;i<4;i++){
      const a=i*2.4,u=.078*Math.cos(a),v=.078*Math.sin(a),y=.836+i*.014
      p.face([0x329467,0x89c753,0x539d60,0xa6cb44][i],[x,y,z],[x+.5*u-.34*v,y+.012,z+.5*v+.34*u],
        [x+u,y+.034,z+v],[x+.5*u+.34*v,y+.012,z+.5*v-.34*u])
    }
    if(plant==='berry')p.bud(0xe54848,[x,.909,z],[.039,.046,.039])
    else if(plant==='daisy'){
      p.disc(0xfff8dd,[x,.925,z],.057,8)
      p.disc(0xffba38,[x,.936,z],.024,5)
    }else p.bud(0x8ed056,[x,.927,z],[.061,.029,.024])
  }
  if(charm==='none')return
  const {x,z}=local(seat,['whale','mail','mill'].includes(charm)?.316:.348,.147)
  p.disc(deskOptions.mat[mat].edge,[x,.752,z],.052,6)
  if(charm==='mill'||charm==='mail'){
    const mill=charm==='mill'
    p.box(mill?0xffdea0:0xea514c,[x,.805,z],[.09,.106,.079])
    p.bud(mill?0xff7452:0xf47e62,[x,.863,z],[.06,.047,.06])
    if(mill)for(let i=0;i<4;i++){
      const a=i*tau/4+.46
      p.face(0xfff7d4,[x,.845,z+.061],[x+.063*Math.sin(a),.845+.063*Math.cos(a),z+.061],
        [x+.066*Math.sin(a-.36),.845+.066*Math.cos(a-.36),z+.061])
    }
    else p.face(0x482f40,[x-.034,.84,z+.041],[x+.034,.84,z+.041],[x+.034,.853,z+.041],[x-.034,.853,z+.041])
    return
  }
  if(charm==='star'){
    for(let i=0;i<10;i++){
      const at=(j:number):V=>{
        const a=j*tau/10,r=j%2?.036:.072
        return [x-r*Math.sin(a),.821+r*.8*Math.cos(a),z-r*.6*Math.cos(a)]
      }
      p.face(i%2?0xffed72:0xffbf38,[x,.845,z+.04],at(i),at(i+1))
    }
    return
  }
  const whale=charm==='whale',bunny=charm==='bunny'
  p.orb(whale?0x5dc5e0:bunny?0xfff3d9:0xffcc48,[x,.805,z],[.056,.059,.054])
  for(const s of [-1,1]){
    if(bunny)p.bud(0xfff3d9,[x+s*.023,.87,z-.02],[.016,.045,.018])
    if(whale)p.bud(0x2c8bbf,[x+.058,.831,z+s*.018],[.027,.014,.022])
    p.disc(0x402e31,[x+.016+s*.019,.85,z+.028],.006,4)
  }
  if(charm==='duck')p.bud(0xed753a,[x+.021,.839,z+.042],[.019,.007,.014])
}

export function deskTheme(p: Parts, seat: Seat, decor: DeskStyle) {
  const mat = deskOptions.mat[decor.mat]
  const cross = Math.abs(Math.sin(seat.yaw)) > .5
  if(p.detail==='play'){
    p.top(mat.edge,[seat.x,.737,seat.z],cross?.476:.777,cross?.777:.476)
    p.top(mat.color,[seat.x,.7384,seat.z],cross?.451:.752,cross?.752:.451)
    for(const side of [-1,1])for(let j=-5;j<=5;j++){
      const a=local(seat,j*.063,side*.207)
      p.top(0xffefcc,[a.x,.7395,a.z],cross?.004:.037,cross?.037:.004)
    }
    if(decor.mat==='dusk')for(const [u,v,r] of [[-.165,-.13,.018],[-.141,-.089,.009],[.112,.07,.012]]){
      const a=local(seat,u,v)
      p.disc(0xffde71,[a.x,.741,a.z],r,4)
    }
    miniatures(p,seat,decor)
    return
  }
  p.slab(mat.edge, mat.edge, [seat.x, .736, seat.z], cross ? [.476, .002, .777] : [.777, .002, .476], .033)
  p.slab(mat.color, mat.color, [seat.x, .7377, seat.z], cross ? [.451, .0014, .752] : [.752, .0014, .451], .024)
  for (const side of [-1, 1]) {
    for (let j = 0; j < 11; j++) {
      const a = local(seat, (j - 5) * .063, side * .207)
      p.box(0xffefcc, [a.x, .739, a.z], cross ? [.004, .001, .037] : [.037, .001, .004])
    }
  }
  if (decor.mat === 'dusk') {
    for (const [u, v, r] of [[-.165, -.13, .018], [-.141, -.089, .009], [.112, .07, .012]]) {
      const t = local(seat, u, v)
      p.gem(0xffde71, [t.x, .74, t.z], [r, .001, r * .41])
      p.gem(0xffde71, [t.x, .74, t.z], [r * .41, .001, r])
    }
  }
  if (decor.plant !== 'none') {
    const a = local(seat, -.276, -.137)
    pot(p, a.x, a.z, decor.plant)
  }
  if (decor.charm !== 'none') {
    const souvenir=['whale','mail','mill'].includes(decor.charm)
    const b = local(seat, souvenir?.316:.348, .147)
    mascot(p, b.x, b.z, decor.charm, mat.edge)
  }
}

// 교실 창틀의 기존 화분 네 개 사이. 새싹 → 꽃 → 나비 순서로 마을과 같은 변화를 남긴다.
export function windowGarden(root: Group, stage: number) {
  const p = new Parts()
  for (const z of [-3.95, -2.72, 1.34]) {
    const x = -5.313
    p.slab(0x814f3a, 0xc97650, [x, .976, z], [.148, .16, .47], .026)
    p.slab(0xffd199, 0xf0b478, [x, 1.047, z], [.167, .033, .49], .022)
    p.slab(0x744d37, 0x744d37, [x, 1.065, z], [.126, .006, .446])
    for (let i = 0; i < 3; i++) {
      const at = z + (i - 1) * .147
      const h = 1.19 + (i === 1 ? .079 : 0)
      for (const sign of [-1, 1]) {
        p.orb(sign === 1 ? 0x87bc4f : 0x468d63, [x + sign * .025, 1.137, at], [.045, .077, .034], [0, 0, -.58 * sign])
      }
      if (stage < 2) continue
      p.rod(0x488348, [x, 1.067, at], [x + .026, h, at], .008, 5)
      flower(p, x + .026, h, at, .052, [0xffc448, 0xfff1da, 0xff8779][i])
    }
    if (stage < 3) continue
    p.rod(0x775137, [x + .056, 1.327, z], [x + .158, 1.36, z], .014)
    for (const side of [-1, 1]) {
      p.orb(0x4c89c8, [x + .139, 1.389, z + .069 * side], [.069, .022, .071], [-.55 * side, 0, 0])
      p.orb(0x8dcdeb, [x + .064, 1.36, z + .056 * side], [.054, .018, .054], [-.55 * side, 0, 0])
    }
  }
  return p.mesh(root, '우리 반 창가 정원', false)
}
