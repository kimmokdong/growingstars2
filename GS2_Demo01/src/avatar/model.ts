import { Euler, Quaternion, Vector3 } from 'three'
import { makeRig, type Rig } from './wardrobe.ts'
import { fixedLook, idle, type Avatar, type Look, type Pose } from './options.ts'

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


// 손목에서 몸통과 팔의 회전을 보상해 방향을 잡는다. 손잡이는 손바닥의 중심에 고정된다.
function aimTool(r: Rig, rotation: Euler, q: Quaternion, pitch: number, yaw: number, roll: number) {
  const {pelvis,spine,arms,grip} = r
  const hand = arms[0]
  q.copy(pelvis.quaternion).multiply(spine.quaternion).multiply(hand.upper.quaternion)
    .multiply(hand.lower.quaternion).multiply(hand.hand.quaternion).invert()
  rotation.set(pitch,yaw,roll,'YXZ')
  grip.quaternion.setFromEuler(rotation).premultiply(q)
}

export function createAvatar(input: Look, {lite=false,studio=false}={}): Avatar {
  const lookData=fixedLook(input)
  const r = makeRig(lookData,lite,studio)
  const {root,pelvis,spine,head,pack,tail,size,arms,weapon,net,tip,dispose} = r
  const steps:Step[] = [0,1].map(()=>({z:0,up:0,pitch:0,support:true}))
  const grip = new Quaternion(), rotation = new Euler()
  const handle=new Vector3(0,0,1),aim=new Vector3()
  const offset = studio?0:(lookData.type+lookData.hair*5+lookData.top*3+lookData.face)*.347

  function pose({action,phase:p,time:t,move,combo,armed,expression}: Pose) {
    const gait = action==='walk' || action==='run', run = action==='run'
    const sit=action==='sit', gather=action==='gather'
    const hero=action==='attack'||action==='skill'||!!armed && !sit && !gather && action!=='tool' && action!=='happy'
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
    let toolYaw = lookData.weapon===1?-.575:-.398
    const bagBounce = Math.cos(tau*(2*p+.032))*walk
    for (let i=0;i<2;i++) {
      const ready = (i===0?1:-1)*(hero?.124:.038)
      stride(steps[i],p+i*.5,run,walk,size.foot,ready)
      if (!gait) steps[i].support = true
    }

    switch (action) {
      case 'attack': {
        // 연속 두 번의 가로 베기를 반대 방향으로 휘두른다.
        const prep = smooth(0,.184,p)
        const strike = smooth(.175,.563,p)
        const done = 1-smooth(.591,1,p)
        const power = prep*done
        const side = combo%2===1 ? -1 : 1
        const arc = (strike*2-1)*side*power
        const impact = smooth(.146,.388,p)*(1-smooth(.453,.87,p))
        h -= .092*impact
        hipTurn = arc*.26
        lean += .265*impact - .089*(1-strike)*power
        turn = mix(turn,arc*.574,power)
        tilt = -.144*arc
        nod = -.2-lean*.76
        look = -.515*turn
        right = mix(right,-1.607-.355*impact,power)
        elbow = mix(elbow,-.422+.269*impact,power)
        raise = mix(raise,-.341,power)
        reach = arc*.875+.346*power
        left = mix(left,.788-.453*arc,power)
        offElbow = mix(offElbow,-.648,power)
        offRaise += .754*power
        toolPitch = mix(toolPitch,mix(-.544,.187,strike),power)
        toolYaw = mix(toolYaw,arc*1.89,power)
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
      case 'skill': {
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

      case 'sit': {
        // 교실 좌판 윗면은 바닥에서 42cm. 책가방은 의자 등받이에 건다.
        h=.506
        turn=.018*Math.sin(t*1.65)
        lean=.035+breath*.009
        nod=-.119-lean*.83+.018*Math.cos(t*2.11)
        look=.056*Math.sin(t*.92)
        right=-.364; left=-.362
        elbow=-.919; offElbow=-.944
        reach=.335; offReach=-.368
        raise=.035; offRaise=-.035
        spread=.044
        for(let j=0;j<2;j++) {
          const rest=Math.sin(t*2.714+j*PI)
          steps[j].z=.28+.032*rest
          steps[j].up=.148+.006*rest
          steps[j].pitch=.121+.066*rest
        }
        break
      }
      case 'gather': {
        // 어깨 뒤에서 망을 올려 잡고, 무릎을 굽히며 목표를 덮는다.
        const pull = smooth(0,.207,p)*(1-smooth(.199,.418,p))
        const catchAt = smooth(.204,.477,p)*(1-smooth(.59,.946,p))
        const lift = Math.sin(PI*smooth(.529,.968,p))
        h -= .129*catchAt
        lean += .409*catchAt-.208*pull
        turn = -.49*pull+.277*catchAt
        tilt = .107*catchAt
        nod = -.15-.51*lean-.21*pull
        look = -.536*turn
        right = -1.02-1.47*pull-.518*catchAt-.368*lift
        elbow = -.533-.304*pull+.391*catchAt
        raise = -.218-.37*pull
        reach = .17*catchAt
        left = -.249-.706*pull+.954*catchAt
        offElbow = -.48-.211*pull
        offRaise = .243+.396*catchAt
        toolPitch = -.16-1.042*pull+.51*catchAt-.455*lift
        toolYaw = -.185-.631*pull+.17*catchAt
        steps[0].z+=.217*catchAt; steps[1].z-=.103*catchAt
        break
      }
      case 'tool': {
        const push=smooth(0,.34,p)*(1-smooth(.66,1,p))
        right=mix(right,-1.219,push)
        elbow=mix(elbow,-.241,push)
        reach=.378*push
        left+=.243*push
        lean+=.211*push
        turn+=.13*push
        h-=.058*push
        steps[0].z+=.173*push
        toolPitch=0
        toolYaw=0
        break
      }
      case 'happy': {
        const hop=Math.max(0,Math.sin(PI*smooth(.151,.762,p)))
        const crouch=Math.sin(PI*smooth(0,.289,p))+.74*Math.sin(PI*smooth(.68,.929,p))
        const cheer=smooth(.099,.372,p)*(1-smooth(.75,1,p))
        h+=.145*hop-.097*crouch
        for(let i=0;i<2;i++){
          steps[i].up=(i===0?.165:.234)*hop
          steps[i].pitch=(i===0?.189:.44)*hop
          steps[i].z-=.14*hop*i
        }
        raise-=2.313*cheer; offRaise+=2.125*cheer
        elbow-=.466*cheer; offElbow-=.234*cheer
        lean+=.124*crouch-.114*hop
        tilt=.118*hop
        nod+=.117*crouch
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

    if(studio && (action==='idle'||sit))head.rotation.set(-lean-.013+breath*.008,-turn+.012*Math.sin(t*1.31),0,'YXZ')
    // 긴 머리의 뒷단은 가방 위를 따라 갈라지고 앉을 때는 등받이 앞에 가볍게 눌린다.
    if(lookData.hair===5){
      const span=lookData.bag===3?.526:lookData.bag===2?.792:1
      r.curtain.scale.z=sit?.464/span:1
      r.curtain.position.z=sit?-.124:-.152
      r.curtain.rotation.set(.04*bagBounce+.135*Math.max(0,-lean)-(sit?.125:0),.111*sway,.053*tilt)
    }
    const cloth=r.pleats(sit,Math.max(-r.legs[0].thigh.rotation.x,-r.legs[1].thigh.rotation.x))
    r.straps.scale.setScalar(sit?.00001:1)
    r.hook.scale.setScalar(sit?1:.00001)
    if(sit) {
      pack.position.set(0,.818-pelvis.position.y,-.388)
      pack.rotation.set(0,0,0)
    } else {
      pack.position.copy(r.anchor).applyQuaternion(spine.quaternion)
      pack.rotation.set(.223-.06*bagBounce-.125*lean,0,.11*sway)
      pack.quaternion.premultiply(spine.quaternion)
    }
    arms[0].upper.rotation.set(right,reach,raise,'YXZ')
    arms[1].upper.rotation.set(left,offReach,offRaise,'YXZ')
    arms[0].lower.rotation.set(elbow,0,0)
    arms[1].lower.rotation.set(offElbow,0,0)
    const rest=action==='happy'?.417+.557*wave:sit?.279:run?.118:gait?.35+.046*swing:.546+.024*breath
    arms[0].relax?.(hero||gather||action==='tool'?0:rest)
    arms[1].relax?.(hero||gather?.232:rest)
    weapon.scale.setScalar(hero ? 1 : .00001)
    net.scale.setScalar(gather ? 1 : .00001)
    // 미장착 장비는 관절을 유지하되 그리기 범위에서 제외한다.
    r.draw(gather?Infinity:hero?r.weaponEnd:r.bodyEnd)
    tip.position.z=gather?.876:action==='tool'?0:.51
    const wrist=arms[0].hand.quaternion
    wrist.identity()
    aimTool(r,rotation,grip,toolPitch,toolYaw,lookData.weapon===1&&!gather?.475:0)
    if(hero||gather){
      // 휘두를 때도 엄지가 손잡이의 앞쪽에 놓이도록 손목을 정렬한다.
      // 손목에서 더한 회전을 자식 관절에서 빼므로 도구 끝의 궤적은 그대로다.
      aim.copy(handle).applyQuaternion(r.grip.quaternion)
      wrist.setFromUnitVectors(handle,aim)
      r.grip.quaternion.premultiply(grip.copy(wrist).invert())
    }
    const mood=expression??(action==='happy'?'joy':action==='attack'||action==='skill'||action==='dodge'||action==='hurt'?'focus':'neutral')
    r.change(r.face(mood,t,offset)|cloth)
  }

  pose(idle)
  return {root,tip,pose,dispose}
}
