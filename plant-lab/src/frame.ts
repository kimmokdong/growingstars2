import * as T from 'three'
import type {Studio} from './studio.ts'

// 화분과 식물이 한 화면에 들어오도록 사진기를 놓는다.
export function frame(s:Studio,b:T.Box3,ratio:number,o:{yaw?:number;pitch?:number;zoom?:number;extent?:number;look?:number}={}){
 const d=b.getSize(new T.Vector3()),c=b.getCenter(new T.Vector3()),pitch=o.pitch??.3,yaw=o.yaw??0,w=Math.max(Math.abs(b.min.x),Math.abs(b.max.x),Math.abs(b.max.z)*.9,Math.abs(b.min.z)*.9)*2
 const e=o.extent??Math.max(d.y*Math.cos(pitch)+w*.55*Math.sin(pitch),w/ratio)*1.07,f=20
 c.x=0;c.z=0;if(o.look!==undefined)c.y=T.MathUtils.lerp(c.y,o.look,T.MathUtils.smoothstep(o.zoom??1,1,2.2))
 const r=e/2/Math.tan(f*Math.PI/360)/(o.zoom??1)
 s.camera.fov=f;s.camera.aspect=ratio;s.camera.near=Math.max(.05,r-6);s.camera.far=r+14
 s.camera.position.setFromSphericalCoords(r,Math.PI/2-pitch,yaw).add(c);s.camera.lookAt(c);s.camera.updateProjectionMatrix()
 s.aim.copy(c);s.reach=Math.max(1.3,d.length()*.56)
 return e
}
