// node --experimental-strip-types test/avatar-greeting-check.mjs
// 수업 중 가장 흔한 세 동작을 60Hz로 나눠 손과 옷, 얼굴 사이에 가려진 관통을 찾는다.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {Matrix4,Vector3} from 'three'
import {createAvatar,defaultLook} from '../src/avatar/index.ts'
import {cards,idle} from '../src/avatar/options.ts'

const dest='evidence/avatar-polish/greeting/'
const modes=[{lite:true},{},{studio:true}]
const poses=['wave','thanks','cheer']
const frames=129
const mm=v=>Math.round(v*10000)/10
const boxKey=(col,row)=>row*512+col

// 삼각형을 관절의 국소 XY 평면상 칸에 나눠 담고 표면 z값을 점마다 보간한다.
// 이 모델의 각 정점에는 형태를 담당하는 관절 하나만 연결된다.
function section(mesh,bone) {
 const index=mesh.geometry.index,{position:v,skinIndex:part}=mesh.geometry.attributes
 const grid=new Map(),joint=mesh.skeleton.bones.indexOf(bone)
 const bin=x=>Math.floor(x*(bone.name==='상체'?90:43))
 for(let k=0;k<index.count;k+=3){
   const i=index.getX(k)
   if(part.getX(i)!==joint)continue
   const a=new Vector3().fromBufferAttribute(v,i)
   const b=new Vector3().fromBufferAttribute(v,index.getX(k+1))
   const c=new Vector3().fromBufferAttribute(v,index.getX(k+2))
   const size=(b.x-a.x)*(c.y-a.y)-(b.y-a.y)*(c.x-a.x)
   if(Math.abs(size)<1e-10)continue
   const lo=a.clone().min(b).min(c),hi=a.clone().max(b).max(c)
   const tri={a,b:b.sub(a),c:c.sub(a),inv:1/size}
   for(let col=bin(lo.x);col<=bin(hi.x);col++)for(let row=bin(lo.y);row<=bin(hi.y);row++){
     const id=boxKey(col,row)
     if(!grid.has(id))grid.set(id,[])
     grid.get(id).push(tri)
   }
 }
 const scale=bone.getWorldScale(new Vector3()).z
 function signedDepth(q){
   const list=grid.get(boxKey(bin(q.x),bin(q.y)))
   if(!list)return -Infinity
   let near=Infinity,far=-Infinity
   for(const {a,b,c,inv} of list){
     const x=q.x-a.x,y=q.y-a.y
     const u=(x*c.y-y*c.x)*inv,w=(b.x*y-b.y*x)*inv
     if(u<0||w<0||u+w>1)continue
     const z=a.z+u*b.z+w*c.z
     near=Math.min(near,z);far=Math.max(far,z)
   }
   return Math.min(far-q.z,q.z-near)*scale
 }
 return {bone,signedDepth}
}

function run(face){
 const issue=[],summary={samples:0,nearest:null}
 const variants=face?[0,4,5,6,7]:cards.top.map((_,i)=>i)
 const tmp=new Vector3(),mat=new Matrix4()
 let deepest=-Infinity
 for(const mode of modes)for(const id of variants){
  const look=face?{...defaultLook(id),hair:id,top:id===6?5:id%6,bag:4}:{...defaultLook(id),hair:6,top:id,bag:4}
  const actor=createAvatar(look,mode),mesh=actor.root.children[0]
  const {position:p,skinIndex:ids}=mesh.geometry.attributes,bones=mesh.skeleton.bones
  const targets=bones.filter(b=>face?(b.name==='머리'||b.name==='묶음머리'&&[4,6].includes(id)):b.name==='상체')
    .map(b=>section(mesh,b))
  const parts=new Map()
  for(let i=0;i<p.count;i++){
    const bone=bones[ids.getX(i)]
    if(!['손','엄지','손가락'].includes(bone.name)&&!(face&&bone.name==='팔꿈치'))continue
    if(!parts.has(bone))parts.set(bone,[])
    parts.get(bone).push(new Vector3().fromBufferAttribute(p,i))
  }
  for(const action of ['idle','sit'])for(const greeting of poses){
   let collisions=0
   for(let step=0;step<=frames;step++){
     actor.pose({...idle,action,greeting,time:1+step/60,phase:step/frames,expression:'smile'})
     actor.root.updateMatrixWorld(true)
     for(const target of targets)for(const [part,points] of parts){
       mat.copy(target.bone.matrixWorld).invert().multiply(part.matrixWorld)
       for(const v of points){
         const d=target.signedDepth(tmp.copy(v).applyMatrix4(mat))
         if(d>.0001)collisions++
         if(d>deepest){
           deepest=d
           summary.nearest={depthMm:mm(d),id,mode,action,greeting,step,part:part.name,target:target.bone.name}
         }
       }
     }
     summary.samples++
   }
   if(collisions)issue.push({mode,id,action,greeting,collisions})
  }
  actor.dispose()
 }
 return {...summary,issue}
}
const result={duration:2.15,hz:60,phases:frames+1,modes,poses,
 notes:'정점 기반 깊이 표본. 음수는 국소 단면상 여유, 양수는 관통. 옷의 봉제 경계는 제외한다.',
 handsAgainstShirt:run(false),forearmsAndHandsAgainstHead:run(true)}
await mkdir(dest,{recursive:true})
await writeFile(dest+'clearance.json',JSON.stringify(result,null,2)+'\n')
console.log(result)
assert.deepEqual(result.handsAgainstShirt.issue,[])
assert.deepEqual(result.forearmsAndHandsAgainstHead.issue,[])
