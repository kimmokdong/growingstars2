import { Euler, Quaternion } from 'three'
import { makeRig, type Rig } from './studentWardrobe.ts'
import type { Pose, Role, Student, Style } from './world.ts'

const PI = Math.PI, tau = PI * 2
const clamp = (n: number) => Math.max(0, Math.min(1,n))
const mix = (a: number,b: number,t: number) => a + (b-a)*t
function smooth(a: number,b: number,x: number) {
  const t = clamp((x-a)/(b-a))
  return t*t*(3-2*t)
}

interface Step { z: number; up: number; pitch: number; support: boolean }

// 지지하는 동안에는 주행 거리만큼 발이 뒤로 이동하고, 유각기에 무릎을 들어 앞으로 옮긴다.
function stride(step: Step, phase: number, run: boolean, amount: number, foot: number, ready: number) {
  const stance = run ? .302 : .504
  const half = (run ? 1.65 : 1.05) * stance * .5
  const p = phase%1
  let z: number, lift: number, pitch: number
  if (p<stance) {
    const k = p/stance
    z = half * (1-2*k)
    pitch = -.18 * (1-smooth(0,.18,k)) + (run?.52:.28)*smooth(.674,1,k)
    lift = 0
    step.support = true
  } else {
    const k = (p-stance)/(1-stance)
    z = half * (2*smooth(0,1,k)-1) - (run?.073:.04)*Math.sin(k*tau)
    pitch = mix(run?.52:.28,-.18,smooth(.23,.86,k)) + (run?.383:.218)*Math.sin(PI*smooth(0,.64,k))
    lift = (run?.158:.084)*Math.sin(PI*k)
    step.support = false
  }
  step.z = mix(ready,z,amount)
  step.pitch = pitch*amount
  step.up = lift*amount + Math.abs(Math.sin(step.pitch))*foot*(step.pitch>0?1.29:.61)
    - foot*.59*(1-Math.cos(step.pitch))
}

// 발을 디디기 직전에 이미 골반이 내려와 있어야 지지발이 바뀌는 프레임에서 몸이 튀지 않는다.
function gaitHeight({size,legs}: Rig, run: boolean, phase: number) {
  const reach = legs[0].upper + legs[0].lower - .009
  const heel = size.foot*.099
  const landing = size.ankle + heel + Math.sqrt(reach*reach - (run?.249:.265)**2)
  if (run) return landing + .035*(1-Math.cos(2*tau*(phase-.112))) - .029
  const peak = Math.min(landing+.039,size.hip-.024)
  return mix(landing,peak,.5-.5*Math.cos(2*tau*phase))
}

function solveLegs(r: Rig, steps: Step[], preferredHeight: number, spread: number) {
  const {legs,pelvis,size} = r
  let h = preferredHeight
  for (let j=0; j<2; j++) {
    const leg = legs[j], s = steps[j]
    const reach = leg.upper+leg.lower-.001
    if (s.support) h = Math.min(h, Math.sqrt(Math.max(.01,reach*reach-s.z*s.z))*Math.cos(spread) + size.ankle+s.up)
  }
  pelvis.position.y = h
  for (let j=0; j<2; j++) {
    const {upper:a, lower:b,thigh,shin,foot} = legs[j]
    const s = steps[j], span = a+b-.001
    const down = Math.min((h - size.ankle - s.up)/Math.cos(spread), Math.sqrt(Math.max(.001,span*span-s.z*s.z)))
    const distance = Math.max(.06, Math.hypot(s.z,down))
    const knee = Math.acos(Math.min(1,Math.max(-1,(distance*distance-a*a-b*b)/(2*a*b))))
    const hip = -Math.atan2(s.z,down) - Math.atan2(b*Math.sin(knee),a+b*Math.cos(knee))
    thigh.rotation.set(hip,0,(j===0?-1:1)*spread,'ZXY')
    shin.rotation.x = knee
    foot.rotation.set(s.pitch-hip-knee,(j===0?-1:1)*.089,(j===0?1:-1)*spread,'XZY')
  }
}

// 물 위의 찌와 연결할 낚싯대는 손 중심을 유지하고, 손목이 팔과 몸통의 회전을 보상한다.
function aimTool(r: Rig, rotation: Euler, q: Quaternion, pitch: number, yaw: number, fishing: boolean) {
  const {pelvis,spine,arms,pencil,rod} = r
  const hand = arms[0]
  const active = fishing ? rod : pencil
  q.copy(pelvis.quaternion).multiply(spine.quaternion).multiply(hand.upper.quaternion)
    .multiply(hand.lower.quaternion).multiply(hand.hand.quaternion).invert()
  rotation.set(pitch,yaw,0,'YXZ')
  active.quaternion.setFromEuler(rotation).premultiply(q)
}

export function createStudent(style: Style, role: Role, index: number): Student {
  const r = makeRig(style,role,index)
  const {root,pelvis,spine,head,pack,tail,eyes,size,arms,pencil,rod,pencilTip,rodTip} = r
  const hero=role==='hero'
  const steps:Step[] = [0,1].map(()=>({z:0,up:0,pitch:0,support:true}))
  const grip = new Quaternion(), rotation = new Euler()

  function pose({action,phase:p,time:t,move,combo}: Pose) {
    const gait = action==='walk' || action==='run', run = action==='run'
    const cast = action==='cast', reel = action==='catch', fishing = action==='fish'||cast||reel
    const walk = gait ? smooth(0,.645,move) : 0
    const breath = Math.sin(t*3.42)
    const swing = Math.cos(tau*(p+.026))
    const sway = Math.sin(tau*p)*walk
    const wave = Math.sin(PI*p)
    let h = mix(size.hip-.006,gaitHeight(r,run,p),walk)
    let lean = .045+walk*(run?.193:.049)+breath*.013
    let turn = sway*.147 + (hero?.19*(1-walk):0)
    let tilt = -.036*sway
    let hipTurn = -.097*sway
    let nod = -.313 - lean*.74 + Math.cos(t*2.11)*.024
    let look = Math.sin(t*1.152)*.083 - turn*.52
    let spread = mix(hero?.093:.061,.019,walk)
    let right = mix(hero?-.19:-.108,swing*(run?.792:.572)-.058,walk)
    let left = mix(-.092,-swing*(run?.792:.572)-.058,walk)
    let elbow = mix(hero?-.975:-.224,run?-1.077:-.434,walk)
    let offElbow = mix(-.278,run?-1.167:-.392,walk)
    let raise = -.168, offRaise = .194
    let reach = 0, offReach = 0
    let toolPitch = -.613+.087*Math.sin(t*3.42)+walk*swing*.377
    let toolYaw = -.373
    let showPencil = hero && !fishing
    let bagBounce = Math.cos(tau*(2*p+.032))*walk
    for (let i=0;i<2;i++) {
      const ready = (i===0?1:-1)*(hero?.124:.038)
      stride(steps[i],p+i*.5,run,walk,size.foot,ready)
      if (!gait) steps[i].support = true
    }

    switch (action) {
      case 'attack': {
        // 3번 연속 입력 시 가로 베기, 되치기, 내려찍기 순으로 변화한다.
        const prep = smooth(0,.184,p)
        const strike = smooth(.175,.563,p)
        const done = 1-smooth(.591,1,p)
        const power = prep*done
        const side = combo%3===1 ? -1 : 1
        const chop = combo%3===2
        const arc = (strike*2-1)*side*power
        const impact = smooth(.146,.388,p)*(1-smooth(.453,.87,p))
        h -= .092*impact
        hipTurn = arc*.26
        lean += .265*impact - .089*(1-strike)*power
        turn = mix(turn,chop?-.19:arc*.574,power)
        tilt = -.144*arc
        nod = -.2-lean*.76
        look = -.515*turn
        right = mix(right,chop?mix(-2.663,-1.217,strike):-1.607-.355*impact,power)
        elbow = mix(elbow,-.422+.269*impact,power)
        raise = mix(raise,-.341,power)
        reach = (chop?0:arc*.875)+.346*power
        left = mix(left,.788-.453*arc,power)
        offElbow = mix(offElbow,-.648,power)
        offRaise += .754*power
        toolPitch = mix(toolPitch,chop?mix(-1.837,.71,strike):mix(-.544,.187,strike),power)
        toolYaw = mix(toolYaw,chop?-.091:arc*1.89,power)
        steps[0].z += impact*.131
        steps[1].z -= impact*.067
        break
      }
      case 'dodge': {
        const slide = smooth(0,.234,p)*(1-smooth(.531,1,p))
        lean += .917*slide
        h -= .157*slide
        hipTurn = -.176*slide
        turn = .225*slide
        tilt = .22*wave
        nod = -.187-.676*lean
        right = mix(right,.644,slide)
        left = mix(left,-1.973,slide)
        elbow = mix(elbow,-.341,slide)
        offElbow = mix(offElbow,-.923,slide)
        raise -= .381*slide
        toolPitch = mix(toolPitch,.35,slide)
        toolYaw = mix(toolYaw,-2.382,slide)
        steps[0].z = mix(steps[0].z,-.381,slide)
        steps[0].up = .034*wave+.082*slide
        steps[0].pitch = .438*slide
        steps[1].z = mix(steps[1].z,.259,slide)
        steps[1].up = .054*Math.sin(PI*smooth(0,.64,p))
        break
      }
      case 'whirl': {
        const active = smooth(0,.194,p)*(1-smooth(.759,1,p))
        const spin = smooth(.074,.941,p)*2*tau
        hipTurn = spin
        turn = mix(turn,-.287,active)
        h += .074*active-.125*Math.sin(PI*smooth(0,.347,p))
        lean += .116*wave
        tilt = -.133*wave
        right = mix(right,-1.589,active)
        reach = -1.16*active
        elbow = mix(elbow,-.14,active)
        left = mix(left,-1.218,active)
        offReach = 1.112*active
        offElbow = mix(offElbow,-.42,active)
        toolYaw = spin - 1.494*active
        toolPitch = mix(toolPitch,-.029,active)
        steps[0].up = .185*active
        steps[0].z -= .287*active
        steps[1].up = .084*active
        break
      }
      case 'star': {
        const active = smooth(0,.25,p)*(1-smooth(.536,1,p))
        const toss = smooth(.135,.461,p)
        const push = smooth(.293,.419,p)*(1-smooth(.478,.771,p))
        lean += active*mix(-.137,.209,toss)
        turn = mix(turn,mix(-.473,.667,toss),active)
        nod = -.361*active-.16
        right = mix(right,mix(-2.695,-1.751,toss),active)
        elbow = mix(elbow,mix(-.825,-.145,toss),active)
        raise -= .287*active
        left = mix(left,.775,active)
        offRaise += .543*active
        toolPitch = mix(toolPitch,mix(-1.442,-.148,toss),active)
        toolYaw = mix(toolYaw,.027,active)
        h += .062*push
        steps[0].up = .064*push
        steps[1].up = .127*push
        break
      }
      case 'fish': case 'cast': case 'catch': {
        const reelBack = reel ? Math.sin(PI*smooth(0,.81,p)) : 0
        const throwBack = cast ? Math.sin(PI*smooth(0,.644,p)) : 0
        const windUp = reelBack*.737+throwBack
        const nibble = Math.sin(t*4.15)*.037
        h -= .047-.035*reelBack
        lean = .116 - .237*windUp + nibble*.32
        turn = .033
        nod = (role==='blue'?-.244:-.087)-lean*.75-.184*windUp
        look = Math.sin(t*.72)*.062
        right = -.81 - .536*windUp
        left = -.76-.533*windUp
        elbow = -.693-.46*windUp
        offElbow = -.79-.38*windUp
        reach = .531; offReach = -.419
        raise = -.042; offRaise = .039
        toolPitch = -.328 - windUp*1.125 + nibble
        toolYaw = -.013-.135*windUp
        steps[0].z = -.099; steps[1].z = .1
        break
      }
      case 'gather': {
        const bend = smooth(.011,.431,p)*(1-smooth(.607,.993,p))
        const grab = Math.sin(PI*smooth(.383,.751,p))
        showPencil = false
        h -= (style==='A' ? .179 : style==='C' ? .269 : .229)*bend
        lean = .048+.954*bend
        turn = .187*bend
        tilt = .237*bend
        nod = -.021-.882*lean
        look = -.333*bend
        right = mix(right,-1.342,bend)
        elbow = mix(-.31,-.165+.153*grab,bend)
        raise = -.241
        reach = .25*bend
        left = mix(left,-.729,bend)
        offElbow = mix(offElbow,-.467,bend)
        offRaise = .26
        spread += .114*bend
        steps[0].z=.156; steps[1].z=-.067
        break
      }
      case 'hurt':
        h -= .081*wave
        lean -= .412*wave
        nod -= .312*wave
        tilt = .167*wave
        right -= .43*wave
        left -= .57*wave
        raise -= .691*wave
        offRaise += .691*wave
        break
    }

    pelvis.rotation.set(0,hipTurn,0)
    solveLegs(r,steps,h,spread)
    spine.rotation.set(lean,turn,tilt,'YXZ')
    head.rotation.set(nod,look,-tilt*.593,'YXZ')
    tail.rotation.set(.12*Math.sin(t*2.342)-bagBounce*.189+.164*lean,.131*sway,0)
    pack.rotation.set(.223-.06*bagBounce-.125*lean,0,.11*sway)
    const blink = Math.abs(((t+index*.853)%3.711)-2.776)
    eyes.scale.y = action==='hurt' ? .164 : .116+.884*smooth(.007,.071,blink)
    arms[0].upper.rotation.set(right,reach,raise,'YXZ')
    arms[1].upper.rotation.set(left,offReach,offRaise,'YXZ')
    arms[0].lower.rotation.set(elbow,0,0)
    arms[1].lower.rotation.set(offElbow,0,0)
    pencil.scale.setScalar(showPencil ? 1 : .00001)
    rod.scale.setScalar(fishing ? 1 : .00001)
    if (fishing || showPencil) aimTool(r,rotation,grip,toolPitch,toolYaw,fishing)
  }

  pose({action:'idle',time:0,phase:0,move:0,combo:0})
  return {root,pencilTip,rodTip,pose}
}
