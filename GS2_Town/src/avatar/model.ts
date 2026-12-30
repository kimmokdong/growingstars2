import { Euler, Matrix4, Quaternion, Vector3 } from 'three'
import { holdRod } from './angling.ts'
import { greetArms, greetingBow, greetingLift } from './greeting.ts'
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

// 기념사진은 양발을 딛고 찍는다. 상체 기준 손의 자리를 먼저 고르면
// 실제 소매 길이와 팔꿈치가 접히는 방향을 이용해 어깨·팔꿈치·손목을 함께 맞출 수 있다.
type Photo = NonNullable<Pose['photo']>
const dest = new Vector3(), pole = new Vector3(), axisX = new Vector3(), axisY = new Vector3(), axisZ = new Vector3()
const basis = new Matrix4(), palm = new Quaternion()
function photoArm(r: Rig, side: -1|1, style: Exclude<Photo,'smile'>, time: number) {
  const {upper,lower,hand,relax}=r.arms[side===-1?0:1]
  const a=-lower.position.y, b=-hand.position.y
  let angle:number, scoop:number
  if(style==='hello'){
    // 손바닥을 펴서 양쪽 볼을 감싸고, 턱 아래에 여백을 남긴다.
    dest.set(side*.133,.115,.224)
    pole.set(side*.47,-1,.029)
    angle=.688;scoop=.674
  }else if(style==='wave'){
    const swing=Math.sin((time-1)*7.18)
    dest.set(side*(.376+.036*swing),.249-.011*swing,.199)
    pole.set(side,-.814,.037)
    angle=.122+.352*Math.sin((time-1)*7.18+.394);scoop=.231
  }else{
    dest.set(side*.389,.341-.009*side,.132)
    pole.set(side,-.63,.039)
    angle=.283;scoop=.341
  }
  dest.x-=upper.position.x
  const d=dest.length(),along=(a*a+d*d-b*b)/(2*d)
  dest.divideScalar(d)
  pole.addScaledVector(dest,-dest.dot(pole)).normalize()
  axisY.copy(dest).multiplyScalar(-along).addScaledVector(pole,-Math.sqrt(Math.max(0,a*a-along*along))).normalize()
  axisX.crossVectors(axisY,dest).normalize()
  axisZ.crossVectors(axisX,axisY)
  upper.quaternion.setFromRotationMatrix(basis.makeBasis(axisX,axisY,axisZ))
  lower.rotation.x=-Math.acos(Math.max(-1,Math.min(1,(d*d-a*a-b*b)/(2*a*b))))
  // 엄지가 안쪽을 향한다. 손바닥을 촬영 방향으로 돌릴 때 소매의 회전을 상쇄한다.
  axisY.set(-side*Math.sin(angle),-Math.cos(angle),style==='hello'?.13:-.089).normalize()
  axisX.set(Math.sin(scoop),0,-side*Math.cos(scoop))
  axisZ.crossVectors(axisX,axisY).normalize()
  axisX.crossVectors(axisY,axisZ)
  palm.setFromRotationMatrix(basis.makeBasis(axisX,axisY,axisZ))
  hand.quaternion.copy(upper.quaternion).multiply(lower.quaternion).invert().multiply(palm)
  relax?.(style==='hello'?1.423:1.734,true)
}

export function createAvatar(input: Look, {lite=false,studio=false}={}): Avatar {
  const lookData=fixedLook(input)
  const r = makeRig(lookData,lite,studio)
  const {root,pelvis,spine,head,pack,tail,size,arms,weapon,net,finder,tip,dispose} = r
  const steps:Step[] = [0,1].map(()=>({z:0,up:0,pitch:0,support:true}))
  const grip = new Quaternion(), rotation = new Euler()
  const handle=new Vector3(0,0,1),aim=new Vector3()
  const offset = studio?0:(lookData.type+lookData.hair*5+lookData.top*3+lookData.face)*.347

  function pose({action,phase:p,time:t,move,combo,armed,tool,expression,fishing,photo,greeting,wake=0}: Pose) {
    const picture=action==='idle'&&!armed&&!fishing?photo:undefined
    const gait = action==='walk' || action==='run', run = action==='run'
    const sit=action==='sit', gather=action==='gather'
    const sign=greeting&&!photo&&!fishing&&!armed&&(sit||action==='idle')&&p>0&&p<1?greeting:undefined
    const greet=sign?greetingLift(p):0
    const bow=sign==='thanks'?greetingBow(p):0
    const carry=!sit&&!sign&&!picture&&!fishing&&(!armed||action==='tool')
    const netHeld=gather||carry&&tool==='net'&&(gait||action==='idle')
    const magnify=carry&&tool==='lens'&&(gait||action==='idle'||action==='tool')
    const scan=magnify||carry&&tool==='finder'&&(gait||action==='idle'||action==='tool'||action==='dig')
    const hero=action==='attack'||action==='skill'||action==='pierce'||(!!armed||carry&&tool==='weapon')&&!sit&&!gather&&action!=='tool'&&action!=='happy'&&action!=='pick'&&action!=='dig'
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
    let raise = hero?-.168:-.103-.048*walk, offRaise = hero?.194:.112+.05*walk
    let reach = 0, offReach = 0
    let toolPitch = -.613+.087*Math.sin(t*3.42)+walk*swing*.377
    let toolYaw = lookData.weapon===1?-.575:-.398
    const bagBounce = Math.cos(tau*(2*p+.032))*walk
    for (let i=0;i<2;i++) {
      const ready = (i===0?1:-1)*(hero?.124:.038)
      stride(steps[i],p+i*.5,run,walk,size.foot,ready)
      if (!gait) steps[i].support = true
    }

    if(netHeld&&!gather){
      right=-.65+.1*swing*walk
      elbow=-1.16
      raise=-.36
      toolPitch=-1.91+.075*breath+.06*swing*walk
      toolYaw=.84
    }else if(scan){
      right=-.89+.08*swing*walk
      elbow=-.68
      raise=-.19
      toolPitch=(magnify?-.31:.23)+.04*breath
      if(magnify){elbow=-1.13;nod+=.13;lean+=.08}
      toolYaw=-.09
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
        const pull = smooth(0,.11,p)*(1-smooth(.11,.28,p))
        const catchAt = smooth(.11,.286,p)*(1-smooth(.31,.9,p))
        const lift = Math.sin(PI*smooth(.36,.97,p))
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
      case 'dig':
      case 'pick': {
        const dig=action==='dig'
        const bend=smooth(0,dig?.28:.43,p)*(1-smooth(dig?.78:.55,1,p))
        const stroke=dig?Math.sin(tau*smooth(.25,.8,p))*bend:0
        // 무릎이 바닥을 파고들지 않도록 중심을 조금 높이고 뒤쪽 발은 바깥으로 뺀다.
        h-=bend*(dig?.226:.232)
        lean+=bend*(dig?.64:.87)
        nod+=bend*.24
        turn+=bend*.19
        right-=bend*.51+stroke*.41
        elbow-=bend*.19
        left+=bend*.47
        offRaise+=bend*.37
        toolPitch+=bend*.81+stroke*.28
        steps[0].z+=bend*.19
        steps[1].z-=bend*.102
        spread+=bend*.072
        break
      }
      case 'pierce': {
        const pull=smooth(0,.21,p)*(1-smooth(.21,.43,p))
        const thrust=smooth(.2,.42,p)*(1-smooth(.53,1,p))
        h-=.12*thrust
        lean+=.36*thrust-.08*pull
        turn+=.41*thrust-.32*pull
        right+=.53*pull-1.37*thrust
        elbow-=.31*pull-.88*thrust
        left+=.72*thrust
        toolYaw=mix(toolYaw,0,thrust)
        toolPitch=mix(toolPitch,.04,thrust)
        steps[0].z+=.32*thrust
        steps[1].z-=.24*thrust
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

    if(sign){
      // 양발과 좌석은 그대로 유지한다. 두 손을 먼저 모은 뒤 고개와 상체가 따라간다.
      if(sign==='thanks'){
        // 앉아 있을 때는 같은 인사 각도의 일부를 목에서 숙여 손이 책상 위로 내려가지 않게 한다.
        lean+=(sit?.136:.204)*bow
        turn*=1-greet
      }else if(sign==='wave'){
        lean-=.029*greet
        tilt=-.042*greet
        turn+=.051*greet
        if(!sit)offRaise+=.108*greet
      }else{
        lean-=.068*greet
        tilt=.035*greet
      }
    }
    if(picture&&picture!=='smile'){
      if(picture==='wave'){
        lean=.035;turn=.105;tilt=-.059
        left=-.095;offRaise=.296;offElbow=-.238
        spread=.075;steps[0].z=.078;steps[1].z=-.05
      }else if(picture==='cheer'){
        lean=-.047;turn=-.041;tilt=.048
        spread=.125;steps[0].z=.054;steps[1].z=-.045
      }else{
        lean=.065;turn=.011;tilt=.034
        spread=.048;steps[0].z=-.027;steps[1].z=.052
      }
    }
    if(fishing){
      const {cast,flick,pull,power,dip}=fishing
      const brace=Math.max(cast,pull,power*.61)
      h-=.024+.036*brace+.032*flick
      lean=.154-.253*cast+.293*flick-.191*pull+.028*dip
      turn=-.097-.195*cast+.16*flick+.041*power
      tilt=.072*pull-.064*flick
      nod=-.039-.57*lean-.046*cast+.027*dip
      look=-turn*.88+.055
      steps[0].z=.09+.061*flick;steps[1].z=-.083-.038*brace
      toolYaw=-.049-.155*cast
      toolPitch=-.292-1.01*cast+.328*flick-.618*pull-.117*power+.04*dip
    }
    pelvis.rotation.set(0,hipTurn,0)
    solveLegs(r,steps,h,spread)
    spine.rotation.set(lean+(sit?.92*wake*wake*(3-2*wake):0),turn,tilt,'YXZ')
    head.rotation.set(nod,look,-tilt*.593,'YXZ')
    tail?.rotation.set(.12*Math.sin(t*2.342)-bagBounce*.189+.164*lean,.131*sway,0)
    if(tail&&lookData.hair===6&&action==='happy')tail.rotation.x+=.47*smooth(1.17,2.16,offRaise)

    if(picture){
      // 35도 렌즈의 중심은 눈보다 가슴에 가깝다. 턱을 살짝 내리고 정면을 본다.
      head.rotation.set(-lean+.097,-turn,picture==='hello'?.065:picture==='wave'?-.043:picture==='cheer'?-.013:0,'YXZ')
      if(tail&&lookData.hair===6&&(picture==='wave'||picture==='cheer'))tail.rotation.x+=.32
    }else if(studio && (action==='idle'||sit))head.rotation.set(-lean-.013+breath*.008,-turn+.012*Math.sin(t*1.31),0,'YXZ')
    if(sign){
      if(sign==='thanks'){
        head.rotation.x=mix(head.rotation.x,sit?.192:.124,bow)
        head.rotation.y*=1-greet
      }else{
        head.rotation.x-=.082*greet
        head.rotation.z+=sign==='wave'?-.109*greet:.037*greet
        if(tail&&lookData.hair===6)tail.rotation.x+=.33*greet
      }
    }
    // 긴 생머리는 옷깃에 닿기 전에 목을 젖히는 각속도를 줄인다.
    if((r.curtain||lookData.hair===3||lookData.hair===9)&&head.rotation.x<-.092)
      head.rotation.x=-.092-.193*Math.tanh((-head.rotation.x-.092)/.193)
    if(!sit&&(lookData.bag!==3||lookData.hair===4||lookData.hair===5)){
      // 가방을 벗어도 포니테일과 긴 머리는 고개를 젖힐 때 후드에 닿을 수 있다.
      // 손과 도구 궤적은 바꾸지 않고 한계에 가까워질수록 목의 회전만 완화한다.
      const max=lookData.hair===3||lookData.hair===9||lookData.hair===5?.468:lookData.bag===4?.737:.606
      const room=.091
      const excess=-head.rotation.x-max+room
      if(excess>0)head.rotation.x=-max+room*Math.exp(-excess/room)
      if(tail&&lookData.hair===4)tail.rotation.x=.47*tail.rotation.x+Math.max(0,-head.rotation.x-.19)*1.014
    }
    if(tail&&!sit&&lookData.hair===4&&lookData.bag<2){
      // 발을 디딜 때 가방이 튀어 오르는 시점에도 아래쪽 머리끝을 배낭 바깥에 둔다.
      tail.rotation.x+=.143+.056*Math.max(0,bagBounce)
    }
    if(tail&&lookData.hair===4&&studio){
      tail.rotation.x+=.049+.033*Math.sin(3.42*t-.8)
      tail.rotation.z=.072*Math.sin(tau*p-.9)*walk+.021*breath
    }
    // 어깨 위는 고정하고 아래쪽만 가방의 기울기와 보폭을 살짝 따라간다.
    if(r.curtain){
      const bag=lookData.bag!==3
      r.drape?.(sit)
      const bend=bag?-.044*bagBounce-.084*(lean-.045):.024*bagBounce
      r.curtain.rotation.set(sit?0:bend,0,sit?0:bag?.064*sway:.068*walk*Math.sin(tau*p-.71)+.013*breath)
    }
    const cloth=r.pleats(sit,-r.legs[0].thigh.rotation.x,-r.legs[1].thigh.rotation.x)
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
    const rest=action==='happy'?.417+.557*wave:sit?.279:run?.246:gait?.814+.061*swing:1.083+.028*breath
    if(fishing)holdRod(r,fishing,toolPitch,toolYaw)
    else arms[1].hand.quaternion.identity()
    arms[0].relax?.(hero||netHeld||scan||action==='tool'?0:rest)
    arms[1].relax?.(fishing?0:hero||gather?.232:rest)
    weapon.scale.setScalar(hero ? 1 : .00001)
    net.scale.setScalar(netHeld ? 1 : .00001)
    finder.scale.setScalar(scan&&!magnify ? 1 : .00001)
    // 미장착 장비는 관절을 유지하되 그리기 범위에서 제외한다.
    r.draw(magnify?Infinity:netHeld?r.netEnd:hero?r.weaponEnd:scan?r.finderEnd:r.bodyEnd)
    tip.position.z=netHeld?.876:magnify?.328:scan?.596:action==='tool'?0:.51
    tip.position.y=scan&&!magnify?-.06:0
    const wrist=arms[0].hand.quaternion
    wrist.identity()
    aimTool(r,rotation,grip,toolPitch,toolYaw,lookData.weapon===1&&!netHeld&&!scan&&!fishing?.475:0)
    if(hero||netHeld||scan||fishing){
      // 휘두를 때도 엄지가 손잡이의 앞쪽에 놓이도록 손목을 정렬한다.
      // 손목에서 더한 회전을 자식 관절에서 빼므로 도구 끝의 궤적은 그대로다.
      aim.copy(handle).applyQuaternion(r.grip.quaternion)
      wrist.setFromUnitVectors(handle,aim)
      r.grip.quaternion.premultiply(grip.copy(wrist).invert())
    }
    if(picture&&picture!=='smile'){
      photoArm(r,-1,picture,t)
      if(picture!=='wave')photoArm(r,1,picture,t)
    }
    if(sign)greetArms(r,sign,p,sit,rest)
    const mood=expression??(picture?picture==='cheer'?'joy':'smile':action==='happy'?'joy':action==='attack'||action==='skill'||action==='pierce'||action==='dig'||action==='pick'||action==='dodge'||action==='hurt'?'focus':'neutral')
    r.change((picture?r.face(mood,0,0):r.face(mood,t,offset))|cloth)
    r.bend()
  }

  pose(idle)
  return {root,tip,net,pose,dispose}
}
