import assert from 'node:assert/strict'
import test from 'node:test'
import {Matrix4,Vector3} from 'three'
import {createAvatar,defaultLook} from '../src/avatar/index.ts'
import {idle} from '../src/avatar/options.ts'
import {tools} from '../src/field/shared/people.ts'
import {shell} from './avatar-fit.mjs'

const phases=[0,.11,.21,.29,.33,.42,.482,.53,.71,.85,1]
const actions=['idle','walk','run','sit','gather','attack','dodge','skill','hurt','happy','tool','dig','pick','pierce']
const poses=actions.flatMap(action=>phases.map((phase,i)=>({action,phase,move:1,combo:i%2,
  armed:['attack','dodge','skill','pierce'].includes(action)})))
for(const tool of tools)for(const action of ['idle','walk','run','tool','dig','gather'])
  for(const phase of [.21,.482,.85])poses.push({action,tool,phase,move:1})
for(const photo of ['smile','wave','hello','cheer'])poses.push({photo})
for(const action of ['sit','idle'])for(const greeting of ['wave','thanks','cheer'])
  for(const phase of [.18,.5,.81])poses.push({action,greeting,phase})
for(const phase of phases)for(const key of ['cast','flick','pull'])
  poses.push({phase,fishing:{power:.6,reel:.6,dip:.16,cast:0,flick:0,pull:0,[key]:phase}})
poses.push({action:'sit',wake:1},{action:'sit',wake:.5})

// 매 자세의 정점과 삼각형 중심, 변 중점을 상체·허벅지의 로컬 좌표로 옮겨 양면 사이의 깊이를 잰다.
function inspect(mesh){
  const {geometry:g,skeleton:{bones}}=mesh,{skinIndex:id,position:p}=g.attributes
  const index=bones.findIndex(b=>b.name==='주름치마'),skirt=bones[index]
  const at=Array.from({length:p.count},(_,i)=>i).filter(i=>id.getX(i)===index)
  const start=at[0],points=at.map(()=>new Vector3())
  const offset=g.index.array.findIndex((v,i)=>i%3===0&&v===start)
  const width=g.index.getX(offset+2)-start,last=at.length-width
  assert.ok(width>=21&&at.length%width===0)
  const linked=points.map(()=>[]),tris=[]
  for(let i=0;i<g.index.count;i+=3){
    const a=g.index.getX(i)-start,b=g.index.getX(i+1)-start,c=g.index.getX(i+2)-start
    if(a<0||a>=at.length)continue
    tris.push([a,b,c])
    linked[a].push(b,c);linked[b].push(a,c);linked[c].push(a,b)
  }
  const seen=new Set([last])
  for(const k of seen)for(const i of linked[k])seen.add(i)
  assert.equal(seen.size,points.length,'허리에 이어지지 않은 치마 조각')
  // 줍기 자세에서 반대편 옆주름은 안쪽만 보인다. 겉면만 있으면 연결 검사를
  // 통과해도 배경이 비치면서 밑단만 공중에 뜬 가는 선처럼 남는다.
  const faces=new Set(tris.map(([a,b,c])=>[a,b,c].join(',')))
  for(const [a,b,c] of tris)assert.ok(faces.has([a,c,b].join(','))||
    faces.has([c,b,a].join(','))||faces.has([b,a,c].join(',')),'안쪽에서 보이지 않는 치마 주름')
  const bodies=bones.filter(b=>['상체','허벅지'].includes(b.name)).map(b=>({
    bone:b,transform:new Matrix4(),solid:shell(mesh,b)
  }))
  const q=new Vector3(),v=new Vector3(),u=new Vector3(),d=new Vector3(),n=new Vector3()
  return (pose,issue)=>{
    for(const body of bodies){
      body.transform.copy(body.bone.matrixWorld).invert().multiply(skirt.matrixWorld)
      if(body.bone.name==='상체')body.solid=shell(mesh,body.bone)
    }
    for(let i=0;i<points.length;i++)points[i].fromBufferAttribute(p,at[i])
    for(let j=0;j<width;j++){
      const top=points[last+j]
      if(Math.hypot(top.x,top.z)>.19||Math.abs(top.y)>.105)issue('허리 분리',top.length(),j)
    }
    for(let j=0;j<=last;j+=width)
      if(points[j].distanceTo(points[j+width-1])>1e-5)issue('뒷솔기 분리',1,j)
    const sample=(point,i)=>{
      if(pose.action==='sit'&&point.y+skirt.parent.parent.position.y<.42&&Math.abs(point.z)<.224)
        issue('좌판',.42-point.y-skirt.parent.parent.position.y,i)
      for(const {bone,transform,solid} of bodies){
        // 상의 안에 넣어 입는 맨 위 허리띠 외에는 몸판과의 겹침도 검사한다.
        if(bone.name==='상체'&&i>=last-width)continue
        const depth=solid.depth(q.copy(point).applyMatrix4(transform))
        if(depth>.0003)issue(bone.name,depth,i)
      }
    }
    for(let i=0;i<points.length;i++)sample(points[i],i)
    for(const [a,b,c] of tris){
      const x=points[a],y=points[b],z=points[c],i=Math.min(a,b,c)
      sample(v.copy(x).lerp(y,.5),i)
      sample(v.copy(y).lerp(z,.5),i)
      sample(v.copy(x).lerp(z,.5),i)
      sample(v.copy(x).add(y).add(z).multiplyScalar(1/3),i)
      // 같은 칸의 양면이 서로 뒤집히면 가장자리가 한 줄만 떠서 보인다.
      if(c===a+width){
        const w=points[c+1]
        n.crossVectors(u.subVectors(y,x),d.subVectors(z,x)).normalize()
        const dot=n.dot(q.crossVectors(u.subVectors(y,z),d.subVectors(w,z)).normalize())
        if(dot<-.05)issue('접혀 뒤집힌 면',-dot,a)
        if(x.distanceTo(z)>.126)issue('천 늘어남',x.distanceTo(z),a)
      }
    }
  }
}
test('주름치마가 양쪽 허벅지·몸판·좌판을 통과하거나 떨어져 보이지 않는다',t=>{
  const failures=new Map()
  let count=0
  for(const mode of [{studio:true},{},{lite:true}])for(const type of [0,1]){
    for(const top of [2,5]){
      const a=createAvatar({...defaultLook(type),type,top,bottom:2,bag:3},mode)
      const check=inspect(a.root.children[0])
      for(const pose of poses){
        a.pose({...idle,...pose,time:(pose.phase??0)*5.72})
        a.root.updateMatrixWorld(true)
        check(pose,(name,depth,id)=>{
          const key=name+(mode.studio?' 확대':mode.lite?' 저사양':' 본편')
          const old=failures.get(key)
          if(!old||depth>old.depth)failures.set(key,{depth:+depth.toFixed(6),id,type,top,pose})
        })
        count++
      }
      a.dispose()
    }
  }
  t.diagnostic(count+'개 자세, 두 체형·세 정밀도·바시티 및 누빔 재킷')
  for(const [k,f] of failures)t.diagnostic(k+' '+JSON.stringify(f))
  assert.equal(failures.size,0)
})
