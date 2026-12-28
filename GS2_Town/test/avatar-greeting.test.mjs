import assert from 'node:assert/strict'
import {test} from 'node:test'
import {Quaternion,Vector3} from 'three'
import {createAvatar,defaultLook} from '../src/avatar/index.ts'
import {idle} from '../src/avatar/options.ts'
import {CHAIR,DESK,seatsFor} from '../src/school/layout.ts'

const forms=['wave','thanks','cheer']
const seconds=2.15
const modes=[{lite:true},{},{studio:true}]
const motion=(action,greeting,phase)=>({...idle,action,phase,greeting,time:1+seconds*phase})
const loc=(b)=>new Vector3().setFromMatrixPosition(b.matrixWorld)
const edge=CHAIR.pushed-DESK.d*.5
const width=Math.abs(seatsFor('pairs')[0].x-seatsFor('pairs')[1].x)*.5
const upperBody=['소매','팔꿈치','손','손가락','엄지']

function sample(mesh) {
 const {position:p,skinIndex:b}=mesh.geometry.attributes
 const groups=new Map()
 for(let i=0;i<p.count;i++){
   const bone=mesh.skeleton.bones[b.getX(i)]
   if(!upperBody.includes(bone.name))continue
   if(!groups.has(bone))groups.set(bone,[])
   groups.get(bone).push(new Vector3().fromBufferAttribute(p,i))
 }
 const point=new Vector3()
 return ()=>{
  let across=0,desk=Infinity,support=Infinity,part=''
  for(const [bone,vertices] of groups){
   for(const v of vertices){
    const {x,y,z}=point.copy(v).applyMatrix4(bone.matrixWorld)
    if(Math.abs(x)>across){part=bone.name;across=Math.abs(x)}
    // 실제 상판, 아래 장식 띠, 책상 밑 서랍을 포함하는 외접 상자.
    const lid=Math.max(Math.abs(x)-DESK.w/2,y-DESK.top,.679-y,edge-z)
    const rim=Math.max(Math.abs(x)-.405,y-.6795,.6565-y,CHAIR.pushed-.253-z)
    const drawer=Math.max(Math.abs(x)-.354,y-.657,.523-y,CHAIR.pushed-.2145-z)
    desk=Math.min(desk,lid,rim,drawer)
    support=Math.min(support,Math.max(Math.abs(x)-.211,y-CHAIR.back,.46-y,z+.214))
   }
  }
  return {across,desk,support,part}
 }
}
const mm=x=>Math.round(x*10000)/10
test('수업용 의자에 앉은 인사 도중 책상·의자·옆자리 간격',t=>{
 let total=0
 const issues=[]
 for(const greeting of [undefined,...forms]){
   const worst={desk:Infinity,support:Infinity,across:0,delta:0,rotation:0}
   for(const [i,mode] of modes.entries())for(let top=0;top<6;top++){
     const actor=createAvatar({...defaultLook(1),hair:6,top,bag:4},mode)
     const mesh=actor.root.children[0],bones=mesh.skeleton.bones
     const measure=sample(mesh)
     const wrists=bones.filter(b=>b.name==='손')
     let prev
     for(let k=0;k<=129;k++){
       actor.pose(motion('sit',greeting,k/129));actor.root.updateMatrixWorld(true)
       const {desk,support,across,part}=measure()
       if(desk<worst.desk){worst.desk=desk;worst.frame=k;worst.variant=[i,top]}
       if(across>worst.across){worst.across=across;worst.nearest=[k,part,i,top]}
       worst.support=Math.min(worst.support,support)
       const current=wrists.map(b=>({p:loc(b),q:b.getWorldQuaternion(new Quaternion())}))
       if(prev)for(const [id,hand] of current.entries()){
         worst.delta=Math.max(worst.delta,hand.p.distanceTo(prev[id].p))
         worst.rotation=Math.max(worst.rotation,hand.q.angleTo(prev[id].q))
       }
       prev=current;total++
     }
     actor.dispose()
   }
   const view={greeting:greeting??'기본',deskGap:mm(worst.desk),seatGap:mm(worst.support),
     nearSeat:mm(width-worst.across),maxStep:mm(worst.delta),maxTurnDeg:Math.round(worst.rotation*1800/Math.PI)/10,
     frame:worst.frame,variant:worst.variant,nearest:worst.nearest}
   t.diagnostic(JSON.stringify(view))
   if(worst.desk<.003||worst.support<.003||worst.across>width-.001||worst.rotation>.5||worst.delta>.08)issues.push(view)
 }
 t.diagnostic(total+'개 자세')
 assert.deepEqual(issues,[])
})

test('2.15초 양 끝이 기본 자세와 동일하고 앉은 자리, 가방 걸이, 발 위치가 바뀌지 않는다',t=>{
 let count=0,stable=0
 for(const mode of modes)for(const action of ['idle','sit']){
  const actor=createAvatar({...defaultLook(1),hair:6,bag:4},mode)
  const mesh=actor.root.children[0],bones=mesh.skeleton.bones
  const parts=bones.filter(b=>['골반','운동화'].includes(b.name)||action==='sit'&&b.name==='책가방')
  const pose=opts=>{actor.pose(opts);actor.root.updateMatrixWorld(true)}
  const stamp=()=>bones.map(b=>b.matrixWorld.toArray())
  for(const greeting of forms){
   for(const p of [0,1]){
     pose(motion(action,undefined,p));const reference=stamp()
     pose(motion(action,greeting,p));assert.deepEqual(stamp(),reference)
     count++
   }
   for(let n=1;n<64;n++){
     const phase=n/64
     pose(motion(action,undefined,phase));const base=parts.map(b=>b.matrixWorld.toArray())
     pose(motion(action,greeting,phase))
     assert.deepEqual(parts.map(b=>b.matrixWorld.toArray()),base)
     assert.equal(actor.root.position.lengthSq(),0);assert.equal(actor.root.quaternion.w,1)
     assert.ok(bones.every(b=>b.matrixWorld.elements.every(Number.isFinite)))
     stable++
   }
   for(const excluded of [{action:'walk'},{action:'run'},{action:'happy'},{action:'attack'},
     {action:'skill'},{action:'hurt'},{action:'tool'},{action:'gather'},{action:'dodge'},
     {photo:'wave'},{armed:true},{fishing:{cast:.1,flick:.02,pull:.3,reel:2,power:.4,dip:.2}}]){
     const plain={...motion(action,undefined,.436),...excluded}
     pose(plain);const reference=stamp()
     pose({...plain,greeting});assert.deepEqual(stamp(),reference)
     count++
   }
  }
  actor.dispose()
 }
 t.diagnostic('시작·종료·예외 '+count+'건, 발과 좌석 지지 '+stable+'건')
})

test('세 인사 동작이 일반·저사양·촬영용 리그 모두에서 같은 크기로 읽힌다',t=>{
 const ranges=[]
 for(const action of ['idle','sit']){
  for(const mode of modes){
   const actor=createAvatar({...defaultLook(3),hair:6},mode)
   const bones=actor.root.children[0].skeleton.bones
   const hands=bones.filter(b=>b.name==='손')
   const body=bones.find(b=>b.name==='상체')
   const head=bones.find(b=>b.name==='머리')
   for(const greeting of forms){
     const rows=[]
     for(let i=0;i<=129;i++){
       const phase=i/129
       actor.pose(motion(action,greeting,phase));actor.root.updateMatrixWorld(true)
       const [right,left]=hands.map(loc)
       rows.push({phase,right,left,lean:body.rotation.x,down:-head.getWorldDirection(new Vector3()).y})
     }
     const steady=rows.filter(row=>row.phase>=.27&&row.phase<=.72)
     if(greeting==='wave'){
       const span=Math.max(...steady.map(r=>r.right.x))-Math.min(...steady.map(r=>r.right.x))
       assert.ok(span>.074)
       assert.ok(steady.every(e=>e.right.y>1.095&&e.left.y<.745))
       ranges.push({action,mode,waveMm:mm(span)})
     }else if(greeting==='thanks'){
       const near=steady.map(r=>r.left.distanceTo(r.right))
       assert.ok(near.every(g=>g>.098&&g<.105))
       assert.ok(Math.max(...steady.map(r=>r.lean))>(action==='sit'?.155:.219))
       assert.ok(Math.max(...steady.map(r=>r.down))>.32)
     }else{
       for(const arm of ['right','left']){
         const y=steady.map(r=>r[arm].y)
         assert.ok(Math.max(...y)>1.185&&Math.max(...y)-Math.min(...y)>.081)
       }
     }
   }
   actor.dispose()
  }
 }
 t.diagnostic(JSON.stringify(ranges))
})
