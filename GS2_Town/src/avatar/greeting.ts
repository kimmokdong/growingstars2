import { Matrix4, Quaternion, Vector3 } from 'three'
import type { Pose } from './options.ts'
import type { Rig } from './wardrobe.ts'

type Greeting=NonNullable<Pose['greeting']>
const smooth=(a:number,b:number,t:number)=>{
  const k=Math.min(1,Math.max(0,(t-a)/(b-a)))
  return k*k*(3-2*k)
}
export const greetingLift=(p:number)=>smooth(0,.244,p)*(1-smooth(.738,1,p))
export const greetingBow=(p:number)=>smooth(.148,.439,p)*(1-smooth(.518,.795,p))
const position=new Vector3(),elbow=new Vector3(),goal=new Vector3(),outward=new Vector3()
const x=new Vector3(),y=new Vector3(),z=new Vector3()
const frame=new Matrix4(),palm=new Quaternion(),from=new Quaternion()

// 2.15초 인사. 앉았다 일어나지 않고 어깨 아래 손의 위치에서 출발한다.
// 책상 높이를 지날 때는 손목을 몸 쪽으로 당기고, 손을 들며 팔꿈치를 먼저 벌린다.
function liftArm(r:Rig,side:-1|1,style:Greeting,p:number,sit:boolean,rest:number){
  const amount=greetingLift(p)
  if(amount<=0)return
  const {upper,lower,hand,relax}=r.arms[side===-1?0:1]
  const a=-lower.position.y,b=-hand.position.y
  elbow.set(0,-a,0).applyQuaternion(upper.quaternion)
  from.copy(upper.quaternion).multiply(lower.quaternion)
  position.set(0,-b,0).applyQuaternion(from).add(elbow)
  elbow.addScaledVector(position,-elbow.dot(position)/position.lengthSq()).normalize()
  let pitch=0,fan=0
  if(style==='thanks'){
    goal.set(side*.051,-.012,.249)
    outward.set(side*.764,-1,-.083)
    // 팔꿈치는 바깥에, 두 손바닥은 가슴 앞 중앙에 모은다.
    x.set(1,0,0);y.set(0,-.874,-.486).normalize()
  }else{
    if(style==='wave'){
      const a=4*Math.PI*(p-.231)/.523
      const beat=Math.sin(a)*smooth(.128,.238,p)*(1-smooth(.743,.85,p))
      goal.set(side*((sit?.309:.379)+beat*.046),.276-.014*beat,sit?.192+.014*beat:.183)
      outward.set(side*(sit?.384:.709),-.786,sit?.29:-.21)
      pitch=.124+.378*Math.sin(a+.298)*smooth(.128,.238,p)*(1-smooth(.743,.85,p))
      fan=.221
    }else{
      const bounce=1-Math.cos((p-.278)*Math.PI*2/.236)
      goal.set(side*((sit?.303:.389)+(sit?.006:.012)*bounce),.332-.046*bounce-.006*side,sit?.168:.128)
      outward.set(side*(sit?.294:.712),-.633,sit?.69:-.127)
      pitch=(sit?.134:.239)+.052*bounce;fan=.322
    }
    y.set(-side*Math.sin(pitch),-Math.cos(pitch),-.073).normalize()
    x.set(Math.sin(fan),0,-side*Math.cos(fan))
  }
  z.crossVectors(x,y).normalize()
  x.crossVectors(y,z)
  palm.setFromRotationMatrix(frame.makeBasis(x,y,z))
  from.slerp(palm,amount)

  const arc=Math.sin(Math.PI*amount)
  goal.x-=upper.position.x
  position.lerp(goal,amount)
  position.x+=side*arc*(style==='thanks'?.062:sit?.065:.149)
  // 양손은 상판 모서리만 지나면 후드와 엄지가 겹치지 않게 다시 앞으로 보낸다.
  if(sit)position.z-=arc*(style==='thanks'?.045*(1-smooth(.28,.772,amount)):.066)
  elbow.lerp(outward,amount)
  const d=position.length(),along=(a*a+d*d-b*b)/(2*d)
  position.divideScalar(d)
  elbow.addScaledVector(position,-elbow.dot(position)).normalize()
  y.copy(position).multiplyScalar(-along).addScaledVector(elbow,-Math.sqrt(Math.max(0,a*a-along*along))).normalize()
  x.crossVectors(y,position).normalize();z.crossVectors(x,y)
  upper.quaternion.setFromRotationMatrix(frame.makeBasis(x,y,z))
  lower.rotation.x=-Math.acos(Math.max(-1,Math.min(1,(d*d-a*a-b*b)/(2*a*b))))
  hand.quaternion.copy(upper.quaternion).multiply(lower.quaternion).invert().multiply(from)
  relax?.(rest+((style==='thanks'?1.46:1.74)-rest)*amount)
}

export function greetArms(r:Rig,style:Greeting,p:number,sit:boolean,rest:number){
  liftArm(r,-1,style,p,sit,rest)
  if(style!=='wave')liftArm(r,1,style,style==='cheer'?(p-.029)/.971:p,sit,rest)
}
