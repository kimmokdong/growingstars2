import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { createAvatar, defaultLook } from '../src/avatar/index.ts'
import { cards, idle } from '../src/avatar/options.ts'

const postures=['smile','wave','cheer','hello']
const snap=(photo,time=1)=>({...idle,phase:.5,time,photo,expression:photo==='cheer'?'joy':'smile'})

// avatar-outfits 검수와 같은 삼각형 표면 검사. 이 파일은 학생 사진만 단독 검수한다.
function shell(mesh,bone){
  const {geometry:g}=mesh,{skinIndex:b,position:p}=g.attributes
  const id=mesh.skeleton.bones.indexOf(bone)
  const surface=new Map(),bin=x=>Math.floor(x*55)
  for(let j=0;j<g.index.count;j+=3){
    const i=g.index.getX(j),m=g.index.getX(j+1),n=g.index.getX(j+2)
    if(b.getX(i)!==id)continue
    const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
    const u=p.getX(m),v=p.getY(m),w=p.getZ(m)
    const q=p.getX(n),r=p.getY(n),s=p.getZ(n)
    const area=(u-x)*(r-y)-(q-x)*(v-y)
    if(Math.abs(area)<1e-10)continue
    const tri=[x,y,z,u-x,v-y,w-z,q-x,r-y,s-z,area]
    for(let row=bin(Math.min(y,v,r));row<=bin(Math.max(y,v,r));row++){
      for(let col=bin(Math.min(x,u,q));col<=bin(Math.max(x,u,q));col++){
        const key=row*256+col
        if(!surface.has(key))surface.set(key,[])
        surface.get(key).push(tri)
      }
    }
  }
  function depth({x,y,z}){
    let near=Infinity,far=-Infinity
    const group=surface.get(bin(y)*256+bin(x))
    if(!group)return -Infinity
    for(const [a,b,c,u,v,w,q,r,s,area] of group){
      const l=((x-a)*r-(y-b)*q)/area,m=(u*(y-b)-v*(x-a))/area
      if(l<-.00001||m<-.00001||l+m>1.00001)continue
      const h=c+l*w+m*s
      near=Math.min(near,h);far=Math.max(far,h)
    }
    return Math.min(z-near,far-z)
  }
  return {bone,depth}
}


function checkSkin(mesh){
 const {skinIndex:ids,position:pos}=mesh.geometry.attributes
 const bones=mesh.skeleton.bones,head=bones.find(b=>b.name==='머리')
 const face=shell(mesh,head)
 const arms=bones.filter(b=>['손','손가락','엄지','팔꿈치'].includes(b.name))
 const hands=new Map(arms.map(b=>[b,[]]))
 const twin=bones.find(b=>b.name==='묶음머리'),locks=[]
 for(let i=0;i<pos.count;i++){
   const b=bones[ids.getX(i)]
   if(hands.has(b))hands.get(b).push(i)
   if(b===twin)locks.push(new Vector3().fromBufferAttribute(pos,i))
 }
 const sleeves=locks.length?arms:[]
 const transform=new Matrix4(),v=new Vector3()
 return ()=>{
   let max=-Infinity,into=''
   function check(b,group,target){
     transform.copy(target.bone.matrixWorld).invert().multiply(b.matrixWorld)
     for(const p of group){
       if(typeof p==='number')v.fromBufferAttribute(pos,p)
       else v.copy(p)
       const d=target.depth(v.applyMatrix4(transform))*target.bone.scale.z
       if(d>max){max=d;into=b.name+'→'+target.bone.name}
     }
   }
   for(const [b,points] of hands)check(b,points,face)
   for(const bone of sleeves)check(twin,locks,shell(mesh,bone))
   return {mm:Math.round(max*10000)/10,into}
 }
}
test('촬영 자세가 평소 표정과 손목에 남지 않고 발바닥·시선이 안정적이다',t=>{
 let cases=0
 for(const mode of [{studio:true},{},{lite:true}]){
  for(let i=0;i<cards.hair.length;i++){
   const actor=createAvatar({...defaultLook(i),hair:i,top:i%6,bag:4},mode)
   const mesh=actor.root.children[0],bones=mesh.skeleton.bones
   const pose=p=>{actor.pose(p);actor.root.updateMatrixWorld(true)}
   const stamp=()=>bones.map(b=>b.matrixWorld.toArray())
   pose(idle)
   const before=stamp()
   const feet=bones.filter(b=>b.name==='운동화')
   const head=bones.find(b=>b.name==='머리')
   for(const photo of postures){
     pose(snap(photo))
     const v=head.getWorldDirection(new Vector3())
     assert.ok(Math.abs(v.x)<.029&&v.y<-.069&&v.y>-.128,JSON.stringify(v))
     for(const foot of feet){
       const y=foot.getWorldPosition(new Vector3()).y
       assert.ok(y>.078&&y<.09,JSON.stringify({photo,y}))
     }
     const palms=bones.filter(b=>b.name==='손').map(b=>b.getWorldPosition(new Vector3()))
     if(photo==='hello')assert.ok(palms.every(q=>q.y>1.01&&q.y<1.15&&q.z>.148))
     if(photo==='wave')assert.ok(palms[0].y>1.17&&palms[1].y<.74)
     if(photo==='cheer')assert.ok(palms.every(q=>q.y>1.24))
     cases++
   }
   pose(idle);assert.deepEqual(stamp(),before)
   actor.dispose()
  }
 }
 t.diagnostic(cases+'개 자세와 기본 자세 복원')
})
test('사진 직후 동작과 장비가 첫 실행과 같고 장비 사용 중에는 촬영하지 않는다',t=>{
 const actor=createAvatar({...defaultLook(1),hair:6,top:5,bag:4},{studio:true})
 const mesh=actor.root.children[0],bones=mesh.skeleton.bones
 const motion={cast:.34,flick:.43,pull:.16,reel:2.213,power:.256,dip:.1}
 const actions=[{action:'walk'},{action:'sit'},{action:'attack'},{action:'happy'},{action:'run'},
   {action:'skill'},{action:'dodge'},{action:'gather'},{action:'hurt'},{action:'tool'},{armed:true},{fishing:motion}]
 const check=p=>{
   actor.pose({...idle,phase:.362,time:1.74,move:1,...p});actor.root.updateMatrixWorld(true)
   return {joints:bones.map(b=>b.matrixWorld.toArray()),tip:actor.tip.matrixWorld.toArray(),count:mesh.geometry.drawRange.count}
 }
 for(const params of actions){
   const stamp=check(params)
   for(const photo of postures){
     check(snap(photo))
     assert.deepEqual(check(params),stamp)
     assert.deepEqual(check({...params,photo}),stamp)
   }
 }
 actor.dispose()
 t.diagnostic(actions.length*postures.length+'개 장비·동작 전환 일치')
})

test('양손 엄지와 네 손가락은 촬영 내내 손바닥에 연결된다',t=>{
 const actor=createAvatar(defaultLook(),{studio:true}),mesh=actor.root.children[0]
 const {skinIndex:ids,position:pos}=mesh.geometry.attributes,bones=mesh.skeleton.bones
 let n=0,smallest=Infinity
 for(const palm of bones.filter(b=>b.name==='손')){
   const surface=shell(mesh,palm)
   for(const bone of palm.children.filter(b=>b.name==='손가락'||b.name==='엄지')){
     // 같은 관절로 묶인 네 손가락도 각 손가락의 기부별로 확인한다.
     const groups=Array.from({length:bone.name==='손가락'?4:1},()=>[])
     const k=bones.indexOf(bone)
     for(let j=0;j<pos.count;j++){
       if(ids.getX(j)!==k)continue
       const v=new Vector3().fromBufferAttribute(pos,j)
       const at=groups.length===4?Math.min(3,Math.max(0,Math.round((.04-v.z)/.027))):0
       groups[at].push(j)
     }
     for(const photo of postures){
       actor.pose(snap(photo));actor.root.updateMatrixWorld(true)
       for(const group of groups){
         const depth=Math.max(...group.map(j=>surface.depth(new Vector3().fromBufferAttribute(pos,j).applyMatrix4(bone.matrix))))
         assert.ok(depth>0,JSON.stringify({name:bone.name,photo,depth}))
         smallest=Math.min(smallest,depth);n++
       }
     }
   }
 }
 assert.equal(n,40)
 t.diagnostic('양손 연결 '+n+'곳, 손바닥 경계 최소 겹침 '+(smallest*1000).toFixed(1)+'mm')
 actor.dispose()
})

test('꽃받침·만세·손 인사에서 두 볼과 머리카락 관통 검사',t=>{
 let count=0,deepest=-Infinity
 const issues=[]
 const frames=[snap('hello'),snap('cheer'),...Array.from({length:13},(_,i)=>snap('wave',1+i*.0729))]
 for(let hair=0;hair<cards.hair.length;hair++){
   const actor=createAvatar({...defaultLook(hair),hair,top:hair%6,bag:4},{studio:true})
   const probe=checkSkin(actor.root.children[0])
   for(const p of frames){
     actor.pose(p);actor.root.updateMatrixWorld(true)
     const {mm,into}=probe()
     if(mm>.3)issues.push({hair,pose:p.photo,t:p.time,mm,into})
     deepest=Math.max(deepest,mm);count++
   }
   actor.dispose()
 }
 t.diagnostic(count+'개 자세, 부호 있는 최대 관통 깊이 '+deepest+'mm')
 assert.equal(issues.length,0,JSON.stringify(issues.slice(0,12)))
})
