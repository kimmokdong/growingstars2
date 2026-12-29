import {riseAt} from '../town/terrain.ts'
import * as T from 'three'
import {Painted,disposeAll} from '../activities/art.ts'
import {segments,squaredToSegment,type Point} from '../town/map.ts'
import {deckHeight} from '../town/railDeck.ts'
import type {Area,makeGround} from './shared/ground.ts'

type Ground=ReturnType<typeof makeGround>
type Town={root:T.Group;walkable:(x:number,z:number,r:number)=>boolean}
type Span={a:Point;b:Point}

// 다각형의 방향과 상관없이 열린 쪽에 학생이 설 자리가 있는 구간만 잇는다.
export function spans(areas:Area[],ground:Ground,walkable:Town['walkable'],near?:Point){
 const result:Span[]=[]
 for(const {xy,open} of areas){
  if(open)continue
  let winding=0
  segments(xy,true,([x,z],[u,v])=>{winding+=x*v-u*z})
  segments(xy,true,([x,z],[u,v])=>{
   const dx=u-x,dz=v-z,length=Math.hypot(dx,dz)
   if(!length)return
   const count=Math.ceil(length/.4),batch=72
   let first=0,last=count
   if(near){
    // 2km가 넘는 경계 전체를 훑지 않고 시야 안팎의 짧은 구간만 검사한다.
    const radius=38
    if(squaredToSegment(near.x,near.z,x,z,u,v)>radius*radius)return
    const along=((near.x-x)*dx+(near.z-z)*dz)/length
    // 학생이 움직여도 화면에 남는 구간은 같은 자리에서 말뚝을 세운다.
    first=Math.max(0,Math.floor((along-radius)*count/(length*batch))*batch)
    last=Math.min(count,Math.ceil((along+radius)*count/(length*batch))*batch)
   }
   const side=Math.sign(winding)*.23/length
   const point=(i:number)=>({x:x+dx*i/count,z:z+dz*i/count})
   let start=-1
   for(let i=first;i<=last;i++){
    const p=point(i+.5),px=p.x+dz*side,pz=p.z-dx*side
    const clear=i<last&&walkable(p.x,p.z,.05)&&walkable(px,pz,.2)&&!ground.blocked(px,pz,.2)
    if(start>=0&&(!clear||near&&i%batch===0)){
     result.push({a:point(start),b:point(i)})
     start=-1
    }
    if(clear&&start<0)start=i
   }
  })
 }
 return result
}

function sign(){
 const canvas=document.createElement('canvas')
 canvas.width=256;canvas.height=96
 const c=canvas.getContext('2d')!
 c.fillStyle='#774324';c.fillRect(0,0,256,96)
 c.fillStyle='#ffdb87';c.fillRect(5,5,246,83)
 c.fillStyle='#fff5cc';c.fillRect(5,5,246,8)
 c.fillStyle='#543521'
 for(const x of [15,241])for(const y of [19,76]){
  c.beginPath();c.arc(x,y,4,0,Math.PI*2);c.fill()
 }
 c.textAlign='center';c.textBaseline='middle';c.font='bold 51px Jua, sans-serif'
 c.fillText('쉬는 길',128,50)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 const board=new T.BoxGeometry(1.28,.48,.056)
 const uv=board.getAttribute('uv')
 for(let i=0;i<16;i++)uv.setXY(i,0,0)
 return new T.Mesh(board,new T.MeshBasicMaterial({map}))
}

function fence(parent:T.Group,paths:Span[]){
 const posts:T.Matrix4[]=[],ropes:T.Matrix4[]=[],signs:T.Matrix4[]=[]
 const along=new T.Vector3(1,0,0)
 for(const {a,b} of paths){
  const length=Math.hypot(b.x-a.x,b.z-a.z)
  const count=Math.max(1,Math.ceil(length/1.8))
  const gap=Math.max(1,Math.round(15*count/length))
  let last:T.Vector3|undefined
  for(let i=0;i<=count;i++){
   const x=a.x+(b.x-a.x)*i/count,z=a.z+(b.z-a.z)*i/count
   const y=deckHeight(x,z)+riseAt(x,z)
   posts.push(new T.Matrix4().makeTranslation(x,y,z))
   if(length>=1.5&&i%gap===Math.floor(Math.min(gap,count)/2)){
    signs.push(new T.Matrix4().makeRotationY(Math.PI/4).setPosition(x,y+1.01,z))
   }
   const end=new T.Vector3(x,y+.62,z)
   if(last){
    const dir=end.clone().sub(last)
    const rotation=new T.Quaternion().setFromUnitVectors(along,dir.clone().normalize())
    ropes.push(new T.Matrix4().compose(last.clone().lerp(end,.5),rotation,new T.Vector3(dir.length(),1,1)))
   }
   last=end
  }
 }
 const add=(model:T.Mesh,matrices:T.Matrix4[])=>{
  const mesh=new T.InstancedMesh(model.geometry,model.material,matrices.length)
  matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix))
  mesh.instanceMatrix.needsUpdate=true
  model.removeFromParent()
  parent.add(mesh)
 }
 add(new Painted()
  .rod(0x8f4c27,0,.38,0,.085,.8,0,0,.073)
  .rod(0x63371f,0,.095,0,.098,.17)
  .rod(0xffc358,0,.62,0,.096,.1)
  .rod(0xe8a862,0,.82,0,.082,.09,0,0,.033)
  .build(parent),posts)
 add(new Painted().rod(0xffda37,0,0,0,.033,1,Math.PI/2).build(parent,true),ropes)
 if(signs.length)add(sign(),signs)
}

function removeFence(group?:T.Group){
 if(!group)return
 for(const child of group.children)(child as T.InstancedMesh).dispose()
 disposeAll(group)
}

export class ClosedPaths{
 areas:Area[]=[]
 private root?:T.Group
 private nearby?:T.Group
 private center?:Point
 private until=0
 private next=0

 update(areas:Area[],ground:Ground,town?:Town){
  this.areas=areas.filter(a=>!a.open)
  this.until=0
  this.next=0
  this.clearDistricts()
  removeFence(this.root)
  this.root=undefined
  if(!town||!this.areas.length)return
  const paths=spans(this.areas,ground,town.walkable)
  if(!paths.length)return
  this.root=new T.Group()
  fence(this.root,paths)
  town.root.add(this.root)
 }
 clearDistricts(){
  removeFence(this.nearby)
  this.nearby=undefined
  this.center=undefined
 }
 approach(p:Point,ground:Ground,town:Town){
  if(!ground.districts.length||this.center&&(p.x-this.center.x)**2+(p.z-this.center.z)**2<14**2)return
  this.clearDistricts()
  this.center={x:p.x,z:p.z}
  const paths=spans(ground.districts,ground,town.walkable,p)
  if(!paths.length)return
  this.nearby=new T.Group()
  this.nearby.name='가까운 권역 경계'
  fence(this.nearby,paths)
  town.root.add(this.nearby)
 }
 push(p:Point,dx:number,dz:number,now:number,ground:Ground,walkable:Town['walkable']){
  if(now<this.next||!ground.closedAt(p.x,p.z,2))return
  const length=Math.hypot(dx,dz)
  if(!length)return
  // 건물이나 차도에 먼저 막히거나 경계를 따라 걸을 때는 안내하지 않는다.
  for(let i=1;i<=20;i++){
   const x=p.x+dx*i/(10*length),z=p.z+dz*i/(10*length)
   if(!walkable(x,z,.2))return
   if(ground.closedAt(x,z,.2)){
    this.until=now+3500
    this.next=now+20000
    return
   }
   if(ground.blocked(x,z,.2))return
  }
 }
 message(now:number){
  return now<this.until?'지금은 닫힌 길이에요. 선생님이 열면 갈 수 있어요.':''
 }
}

export function hatch(c:CanvasRenderingContext2D,areas:Area[],xy:(p:Point)=>{x:number;y:number}){
 const size=c.canvas.width
 for(const area of areas){
  if(area.open)continue
  const points=area.xy.map(([x,z])=>xy({x,z}))
  if(points.every(p=>p.x<0)||points.every(p=>p.y<0)||points.every(p=>p.x>size)||points.every(p=>p.y>size))continue
  c.save()
  c.beginPath()
  for(const p of points)c.lineTo(p.x,p.y)
  c.closePath()
  c.fillStyle='#ffcf5999';c.fill()
  c.strokeStyle='#73471e';c.lineWidth=2;c.stroke()
  c.clip()
  c.beginPath()
  for(let i=0;i<=size*2;i+=10){
   c.moveTo(i,0);c.lineTo(i-size,size)
  }
  c.strokeStyle='#73471eb3';c.stroke()
  c.restore()
 }
}
