import type {Stage} from '../stage'
import type {Student} from '../data'
import {place} from '../navigation'
import {distance,heading,difference,type Place} from './life'
import {disposeAll} from './art'
import {paperTrouble} from './fx'

const lawn=place('battle')
const home=[{x:lawn.x+1.22,z:lawn.z-.89},{x:lawn.x-1.53,z:lawn.z+.41}]
// 구깃이 중심은 몸통 반경만큼 안쪽에 둔다. 학생은 자유롭게 드나든다.
export const paperRange=8.3
export const paperReach=paperRange-.5
type Paper=Place&{idx:number;yaw:number;model:ReturnType<typeof paperTrouble>}

/** 배회와 전투가 같은 두 개체를 이어 쓴다. 지나가는 동안에는 어떠한 공격 판정도 없다. */
export class PaperField{
 private actors:Paper[]=[]
 private borrowed=false
 private lastTime=-1
 private hiddenUntil=0
 private clock=0
 constructor(private stage:Stage){}
 private prepare(){
   if(this.actors.length)return
   this.actors=home.map((p,idx)=>{
     const model=paperTrouble(),yaw=idx?.54:1.14
     model.root.position.set(p.x,0,p.z)
     model.root.rotation.y=yaw
     this.stage.scene.add(model.root)
     return {...p,idx,model,yaw}
   })
 }
 get data(){
   if(this.borrowed)return []
   return this.actors.filter(a=>a.model.root.visible).map(({x,z,idx,yaw})=>({x,z,idx,yaw}))
 }
 near(p:Place,r=2.25){
   return !this.borrowed&&this.actors.some(a=>a.model.root.visible&&distance(p,a)<=r)
 }
 // Battle이 경고·체력 표시를 붙일 때 전투 직전의 좌표와 애니메이션 시계를 넘긴다.
 take(){
   this.prepare()
   this.borrowed=true
   for(const a of this.actors){a.model.root.visible=true;a.model.root.scale.setScalar(1)}
   return {actors:this.actors,time:this.clock}
 }
 release(last:ReadonlyArray<Place&{idx:number;yaw:number;hp:number}>,won:boolean,time=this.clock){
   this.borrowed=false
   this.clock=time
   this.lastTime=-1
   this.hiddenUntil=won?this.stage.time+3.4:0
   for(const actor of this.actors){
     const state=last[actor.idx]
     const pos=state.hp>0?state:home[actor.idx]
     actor.x=pos.x;actor.z=pos.z;actor.yaw=state.yaw
     const root=actor.model.root
     this.stage.scene.add(root)
     root.visible=false
     root.position.set(actor.x,0,actor.z)
   }
 }
 tick(stage:Stage,s:Student){
   if(this.borrowed)return
   const h=stage.hero
   const visible=stage.active==='town'&&s.mode==='free'&&s.enabled.battle&&!s.me.activity
      &&stage.time>=this.hiddenUntil&&distance(h,lawn)<18
   if(!visible){
     for(const a of this.actors)a.model.root.visible=false
     this.lastTime=-1
     return
   }
   this.prepare()
   const dt=this.lastTime<0?0:Math.min(.071,Math.max(0,stage.time-this.lastTime))
   this.lastTime=stage.time
   this.clock+=dt
   const growth=this.hiddenUntil?Math.min(1,(stage.time-this.hiddenUntil)*2.9):1
   if(growth>=1)this.hiddenUntil=0
   for(const a of this.actors){
     const {idx,model}=a
     const c=home[idx],t=this.clock*(idx?.68:.77)+idx*2.33
     const dx=c.x+Math.sin(t)*.76-a.x,dz=c.z+Math.sin(2*t+.6)*.58-a.z
     const d=distance(a,h),len=Math.hypot(dx,dz)
     // 가까이선 잠깐 눈을 맞추고, 겹칠 때만 비켜 선다. 학생을 따라다니지 않는다.
     const avoid=d<1.06,watch=d<2.14,move=avoid||!watch&&len>.16
     const facing=watch?heading(a,h):Math.atan2(dx,dz)
     a.yaw+=difference(facing,a.yaw)*Math.min(1,dt*5.7)
     if(move&&dt>0){
       const travel=avoid?-Math.min(1.06-d,dt*1.57):Math.min(len,dt*(len>1.5?1.36:.68))
       const angle=avoid?facing:Math.atan2(dx,dz)
       const next={x:a.x+Math.sin(angle)*travel,z:a.z+Math.cos(angle)*travel}
       if(distance(next,lawn)<paperReach&&(stage.town?.walkable(next.x,next.z,.42)??stage.can(next.x,next.z)))Object.assign(a,next)
     }
     model.root.visible=true
     model.root.position.set(a.x,0,a.z);model.root.rotation.y=a.yaw
     model.root.scale.setScalar(growth)
     model.pose({phase:move?'approach':'watch',beat:0,time:this.clock+idx*2.892,hit:0,hp:75,speed:move?.68:0})
   }
 }
 dispose(){
   for(const a of this.actors)disposeAll(a.model.root)
   this.actors=[];this.borrowed=false;this.lastTime=-1;this.hiddenUntil=0;this.clock=0
 }
}
