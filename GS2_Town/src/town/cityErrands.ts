import {Group,Quaternion,TorusGeometry,Vector3,type Object3D} from 'three'
import {Painted,disposeAll} from '../activities/art.ts'
import type {Walk} from './cityWalks.ts'
import type {Shift} from './neighbors.ts'

export type Moment={kind:'map'|'photo'|'pose'|'apple';phase:number}
type Stop={time:number;wait:number;talk:boolean;returning:boolean}
export function momentAt(r:Walk,q:Stop,shift:Shift,second:boolean,basket:boolean,afterRain:boolean):Moment|undefined{
 if(!q.time)return
 const start=q.talk?1.8:.18
 const phase=(q.time-start)/(q.wait-start-.15)
 if(phase<=0||phase>=1)return
 if(basket){
  if(r.district==='shop'&&(!r.pair||second===q.returning))return {kind:'apple',phase}
  return
 }
 if(!r.pair&&r.station===(q.returning?'a':'b'))return {kind:'map',phase}
 if(r.district==='park'&&(q.talk||!r.pair&&!q.returning)){
  if(shift==='day'||afterRain)return {kind:second?'pose':'photo',phase}
  if(shift==='evening'&&!second&&r.fixed)return {kind:'map',phase}
 }
}

const ease=(v:number)=>{
 const t=Math.min(1,Math.max(0,v))
 return t*t*(3-2*t)
}
const windowAt=(t:number,a:number,b:number,c:number,d:number)=>ease((t-a)/(b-a))*ease((d-t)/(d-c))
const down=new Vector3(0,-1,0)
const up=new Quaternion(),bend=new Quaternion(),hand=new Quaternion()
const aim=new Vector3(),pole=new Vector3(),upper=new Vector3(),lower=new Vector3()

// 상체 기준으로 손잡이에 닿는 두 관절을 푼다. 인사와 걸음 자세에서 출발해 양팔 길이를 유지한다.
function armAt(torso:Object3D,side:number){
 const sleeve=torso.children.find(o=>o.name==='소매'&&o.position.x*side>0)!
 const elbow=sleeve.getObjectByName('팔꿈치')!,palm=elbow.getObjectByName('손')!
 const a=-elbow.position.y,b=-palm.position.y
 function reach(target:Vector3,mix:number){
  aim.copy(target).sub(sleeve.position)
  const length=Math.min(a+b-.0001,Math.max(.03,aim.length()))
  aim.normalize()
  const along=(a*a+length*length-b*b)/(2*length)
  pole.set(side*.83,-1,-.16)
  pole.addScaledVector(aim,-pole.dot(aim)).normalize()
  upper.copy(aim).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
  lower.copy(aim).multiplyScalar(length).sub(upper).normalize()
  up.setFromUnitVectors(down,upper.normalize())
  hand.setFromUnitVectors(down,lower)
  bend.copy(up).invert().multiply(hand)
  sleeve.quaternion.slerp(up,mix)
  elbow.quaternion.slerp(bend,mix)
  palm.quaternion.slerp(hand.invert(),mix)
 }
 return {palm,reach,level(q:Quaternion){q.copy(sleeve.quaternion).multiply(elbow.quaternion).multiply(palm.quaternion).invert()}}
}

function shoppingBag(palm:Object3D){
 const bag=new Painted()
  .add(new TorusGeometry(.082,.012,5,12,Math.PI),'#95543a',0,-.082,0,0,Math.PI/2)
  .box('#dca768',0,-.206,0,.24,.211,.238)
  .box('#f9d8a2',0,-.123,0,.251,.067,.244)
  .box('#498d71',0,-.191,0,.244,.052,.24)
  .oval('#80b64f',-.051,-.083,-.054,.052,.102,.064,-.38)
  .oval('#438662',-.068,-.068,-.065,.051,.091,.058,.39).build(palm)
 bag.name='장바구니'
 const apple=new Painted()
  .oval('#e4442f',0,0,0,.065,.06,.061,0,0,10)
  .rod('#784224',.003,.069,0,.008,.042,-.22)
  .oval('#6ea53b',-.022,.074,0,.035,.013,.019,-.37)
  .oval('#fff1d0',-.018,.028,.05,.011,.014,.008).build(bag)
 apple.name='사과'
 bag.material.transparent=apple.material.transparent=true
 return {bag,apple}
}

function instantCamera(torso:Object3D){
 const body=new Painted()
  .box('#223d54',0,0,0,.304,.182,.116)
  .box('#ffc455',0,-.011,.026,.313,.136,.088)
  .box('#193343',0,.093,0,.19,.01,.028)
  .box('#ffe7ba',-.103,.057,.068,.067,.039,.012)
  .rod('#b43b36',-.13,.102,0,.023,.025)
  .rod('#e2edf3',0,-.016,.075,.077,.038,0,Math.PI/2)
  .rod('#193343',0,-.016,.104,.064,.041,0,Math.PI/2)
  .oval('#2488a5',0,-.016,.125,.046,.046,.015)
  .oval('#e2ffff',.014,.002,.14,.013,.013,.006).build(torso)
 body.name='즉석카메라'
 const print=new Painted()
  .box('#fff9de',0,.062,0,.178,.124,.011)
  .box('#8edff2',0,.07,.007,.157,.085,.006)
  .oval('#ffce4f',-.042,.091,.011,.018,.018,.005)
  .box('#6bb17b',0,.044,.011,.157,.035,.005).build(body)
 print.position.y=.094;print.name='즉석 사진'
 body.material.transparent=print.material.transparent=true
 return {body,print}
}

function foldedMap(torso:Object3D){
 const root=new Group()
 root.name='호수 산책 지도';torso.add(root)
 const pages=[-1,1].map(side=>{
  const leaf=new Painted()
   .box('#fff6cd',side*.125,0,0,.25,.014,.282)
   .box('#a2cb7d',side*.115,.009,.006,.224,.006,.226)
   .oval('#56bad6',side*.04,.017,.008,.106,.006,.094)
   .box('#458681',side*.14,.017,.106,.174,.006,.021)
  for(let i=0;i<6;i++)leaf.oval('#fff9de',side*(.159+.018*Math.sin(i)),.018,-.084+i*.031,.011,.006,.011)
  if(side>0)leaf.oval('#f16c52',.16,.025,.041,.027,.009,.027)
  const page=leaf.build(root)
  page.material.transparent=true
  return page
 })
 return {root,pages}
}

export function errands(avatar:Group,basket:boolean){
 const torso=avatar.getObjectByName('상체')!,head=avatar.getObjectByName('머리')!
 const arms=[armAt(torso,-1),armAt(torso,1)]
 const goods=basket?shoppingBag(arms[0].palm):undefined
 const point=new Vector3()
 let camera:ReturnType<typeof instantCamera>|undefined,map:ReturnType<typeof foldedMap>|undefined
 function draw(m:Moment|undefined,alpha:number,swing:number){
  const t=m?.phase??0
  const mix=windowAt(t,0,.135,.855,1)
  const opacity=alpha*windowAt(t,.126,.165,.835,.866)
  if(camera)camera.body.visible=false
  if(map)map.root.visible=false
  if(goods){
   // 사과가 손잡이 바깥으로 먼저 나오고, 돌아갈 때는 장바구니에 닿은 뒤 손을 놓는다.
   const {bag,apple}=goods
   const check=m?.kind==='apple'
   const lift=check?windowAt(t,.34,.54,.65,.79):0
   const inspect=check?windowAt(t,.16,.32,.79,.86):0
   bag.material.opacity=apple.material.opacity=alpha
   apple.position.set(.057+.144*lift,-.07+.264*lift,.036+.024*lift)
   // 허벅지보다 바깥으로 든 가방을 먼저 앞으로 빼고, 몸 중앙으로 가져온다.
   point.set(-.357+.248*ease((mix-.46)/.54),.06+.19*mix,.062+.214*ease(mix/.64)+swing)
   arms[0].reach(point,1)
   if(check){
    point.add(apple.position)
    point.x+=.068
    arms[1].reach(point,inspect)
    head.rotation.x+=.6*mix-.34*lift
    head.rotation.y+=(-.32+.53*lift)*mix
   }
   arms[0].level(bag.quaternion)
   bag.rotateX(swing)
  }else if(m?.kind==='photo'){
   camera??=instantCamera(torso)
   const {body,print}=camera
   const raise=windowAt(t,.15,.35,.56,.72)
   body.visible=opacity>.01
   body.position.set(0,.249+.283*raise,.309+.038*raise)
   body.rotation.x=-.34*(1-raise)+.032*windowAt(t,.455,.48,.49,.56)
   body.material.opacity=print.material.opacity=opacity
   print.visible=t>.53
   print.scale.y=Math.max(.001,ease((t-.53)/.18))
   head.rotation.x+=(.39-.28*raise)*mix
   arms.forEach((arm,i)=>arm.reach(point.set((i?1:-1)*.189,0,-.023)
    .applyQuaternion(body.quaternion).add(body.position),mix))
  }else if(m?.kind==='map'){
   map??=foldedMap(torso)
   const {root,pages}=map
   const open=windowAt(t,.15,.33,.74,.855)
   root.visible=opacity>.01
   root.position.set(0,.136+.15*open,.317+.012*open)
   root.rotation.x=-.42
   pages.forEach((page,i)=>{
    const side=i?1:-1
    page.rotation.z=side*(1.13-.993*open)
    page.material.opacity=opacity
    point.set(side*.244,0,-.118).applyQuaternion(page.quaternion).applyQuaternion(root.quaternion).add(root.position)
    point.x+=side*.032
    point.y-=.03
    arms[i].reach(point,mix)
   })
   head.rotation.x+=.62*mix
   head.rotation.y+=.245*Math.sin(t*10)*open
  }
 }
 return {draw,dispose(){
  if(goods)disposeAll(goods.bag)
  if(camera)disposeAll(camera.body)
  if(map)disposeAll(map.root)
 }}
}
