import * as T from 'three'
import {makeCreature,type Creature} from './creatures'
import {expeditions,type Expedition} from './expeditions'
import {place} from './navigation'
import {riseAt} from './town/terrain.ts'
import {distance,heading,difference} from './activities/life'
import {disk,disposeAll} from './activities/art'
import {decorate} from './encounters/arena'
import {lineups} from './encounters/patterns'
import type {Stage} from './stage'
import type {Student} from './data'
import type {Point} from './town'

const cache=expeditions.map(e=>({e,p:place(e.id)}))
type Wanderer={body:Creature;shadow:T.Mesh}
type Returning=Point&{yaw:number;hp:number}
export type FieldFoe=Point&{body:Creature;yaw:number}

// 현장에서 만난 개체의 위치와 모델을 그대로 전투에 넘긴다. 지나가는 학생은 공격하지 않는다.
export class Roaming{
 private root=new T.Group()
 private props=new T.Group()
 private foes:Wanderer[]=[]
 private active?:Expedition
 private cool=-1
 private last=''
 private prev=0
 private returning?:{id:string;foes:Returning[]}
 constructor(stage:Stage){
   this.root.name='산책하는 방해꾼'
   this.props.name='길가의 연필 깃발'
   stage.scene.add(this.root,this.props)
   this.root.visible=false
 }
 get data(){
   if(!this.root.visible)return []
   return this.foes.map(({body},idx)=>({idx,kind:lineups[this.active!.id][idx].kind,
     x:body.root.position.x,z:body.root.position.z,yaw:body.root.rotation.y}))
 }
 near(p:Point,r:number){
   return this.root.visible&&this.foes.some(f=>Math.hypot(p.x-f.body.root.position.x,p.z-f.body.root.position.z)<r)
 }
 private clear(){
   for(const f of this.foes){f.body.root.removeFromParent();f.body.dispose();disposeAll(f.shadow)}
   this.foes=[];this.active=undefined
   for(const child of [...this.props.children])disposeAll(child)
 }
 dispose(){
   this.clear();this.root.visible=false;this.returning=undefined;this.cool=-1;this.last=''
 }
 take(id:string):FieldFoe[]{
   if(id!==this.active?.id)return []
   const result=this.foes.map(({body,shadow})=>{
     const {position,rotation}=body.root
     disposeAll(shadow)
     body.root.removeFromParent()
     body.root.scale.setScalar(1)
     return {body,x:position.x,z:position.z,yaw:rotation.y}
   })
   this.foes=[]
   this.root.visible=false
   return result
 }
 release(id:string,list:Returning[]){
   this.returning={id,foes:list.map(({x,z,yaw,hp})=>({x,z,yaw,hp}))}
 }
 cooldown(id:string,t:number){
   this.last=id;this.cool=t+4.3;this.returning=undefined
 }
 tick(stage:Stage,s:Student,now:number){
   const elapsed=Math.max(0,Math.min(.10,stage.time-this.prev));this.prev=stage.time
   const h=stage.hero
   const live=stage.active==='town'&&s.mode==='free'&&s.enabled.battle
   const field=live?cache.find(a=>distance(a.p,h)<18&&!(s.me.field?.outings?.until?.[a.e.id]>now)):null
   if(!field){
     if(this.active)this.clear()
     this.root.visible=false
     this.returning=undefined
     return
   }
   const {e,p}=field
   if(e!==this.active){
     this.clear()
     this.active=e
     // 운정 지도는 공원마다 지표 높이가 다르다. 좌표와 판정은 계속 X/Z를 쓴다.
     this.root.position.y=this.props.position.y=riseAt(p.x,p.z)
     decorate(this.props,p,Number(e.id.slice(-1)))
   }
   const delay=this.last===e.id?this.cool-stage.time:-1
   this.root.visible=!s.me.activity&&!stage.frameAnchor&&delay<0
   if(!this.root.visible)return
   const crew=lineups[e.id]
   if(!this.foes.length){
     this.foes=crew.slice(0,2).map(({kind,x,z},i)=>{
       const body=makeCreature(kind,i)
       const shadow=disk(this.root,kind==='owl'?.71:.49,'#394c32',0,.037,0,.21)
       const back=this.returning?.id===e.id?this.returning.foes[i]:undefined
       const spot=back&&back.hp>0?back:{x:p.x+x,z:p.z+z,yaw:heading({x:p.x+x,z:p.z+z},h)}
       body.root.position.set(spot.x,0,spot.z)
       body.root.rotation.y=spot.yaw
       this.root.add(body.root)
       return {body,shadow}
     })
     this.returning=undefined
   }
   const t=stage.time
   this.foes.forEach(({body,shadow},i)=>{
     const {root}=body,origin=crew[i],pos=root.position
     const a=t*.54+i*3.15
     const x=p.x+origin.x+.83*Math.cos(a),z=p.z+origin.z+.64*Math.sin(2*a)
     const d=distance(h,pos),space=origin.kind==='owl'?1.35:1
     const walking=d<space||d>2.2&&Math.hypot(x-pos.x,z-pos.z)>.18
     const yaw=d<2.2?heading(pos,h):heading(pos,{x,z})
     const pace=d<space?-1.65:.8
     if(walking){
       const u=pos.x+elapsed*pace*Math.sin(yaw),v=pos.z+elapsed*pace*Math.cos(yaw)
       if(stage.can(u,v)&&Math.hypot(u-p.x,v-p.z)<4.45)pos.set(u,0,v)
     }
     root.rotation.y+=difference(yaw,root.rotation.y)*(1-Math.exp(-elapsed*7))
     shadow.position.set(pos.x,.039,pos.z)
     const size=Math.min(1,-delay*3.35)
     root.scale.setScalar(size)
     shadow.scale.set(size,size*.77,1)
     body.pose({time:t,phase:walking?'approach':'watch',progress:0,hit:0,speed:walking?.7:0})
   })
 }
}
