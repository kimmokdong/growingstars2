import {Euler,Quaternion,Vector3} from 'three'
import type {Rig} from './wardrobe.ts'

// 장비는 손바닥에 고정한다. 왼손은 릴 손잡이를 따라가고 양 팔꿈치는 각각 몸 바깥으로 접는다.
export type RodMotion={cast:number;flick:number;pull:number;reel:number;power:number;dip:number}
export const spindle={x:.13,y:-.077,z:-.068,radius:.039}
export const knob=(out:Vector3,a:number)=>out.set(spindle.x,spindle.y+spindle.radius*Math.cos(a),spindle.z+spindle.radius*Math.sin(a))
const axis=new Vector3(0,-1,0)
const hand=new Vector3(),fore=new Vector3(),u=new Vector3(),bend=new Vector3()
const rotation=new Quaternion(),inv=new Quaternion(),turn=new Euler()
function fit(r:Rig,i:number,target:Vector3){
 const {upper,lower,hand:palm}=r.arms[i]
 const l1=lower.position.length(),l2=palm.position.length()
 u.copy(target).sub(upper.position)
 const distance=Math.max(Math.abs(l1-l2)+1e-6,Math.min(l1+l2-1e-6,u.length()))
 u.normalize()
 bend.set(i===0?-.82:.82,-1,-.21)
 bend.addScaledVector(u,-u.dot(bend)).normalize()
 const shoulder=(l1*l1-l2*l2+distance*distance)/(2*distance)
 bend.multiplyScalar(Math.sqrt(Math.max(0,l1*l1-shoulder*shoulder))).addScaledVector(u,shoulder)
 fore.copy(u).multiplyScalar(distance).sub(bend)
 upper.quaternion.setFromUnitVectors(axis,bend.normalize())
 inv.copy(upper.quaternion).invert()
 lower.quaternion.setFromUnitVectors(axis,fore.normalize()).premultiply(inv)
 if(i===1){
   // 엄지가 안쪽을 향하도록 손목만 돌린다. 뼈 길이는 바꾸지 않는다.
   inv.copy(lower.quaternion).invert().multiply(inv)
   palm.quaternion.setFromEuler(turn.set(.01,Math.PI/2,-.04)).premultiply(inv)
 }
}
export function holdRod(r:Rig,m:RodMotion,pitch:number,yaw:number){
 hand.set(-.081-.058*m.cast,.235+.20*m.cast+.144*m.pull-.052*m.flick-.015*m.dip,
   .288-.089*m.cast+.061*m.flick-.042*m.pull)
 fit(r,0,hand)
 rotation.setFromEuler(turn.set(pitch,yaw,0,'YXZ'))
 inv.copy(r.pelvis.quaternion).multiply(r.spine.quaternion).invert()
 rotation.premultiply(inv)
 hand.add(knob(fore,m.reel).applyQuaternion(rotation))
 fit(r,1,hand)
}
