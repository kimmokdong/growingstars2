import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Matrix4, Vector3 } from 'three'
import { createAvatar, defaultLook } from '../src/avatar/index.ts'
import { cards, idle, presets, skinTone } from '../src/avatar/options.ts'
import { avatarAssets } from '../src/avatar/catalog.ts'
import { CANVAS, HAIR } from '../src/avatar/shape.ts'

const oldCards={
  hair:['바람 숏컷','포근한 앞머리','구름 곱슬','가벼운 단발','높이 묶은 머리','긴 생머리'],
  top:['별빛 후드','맨투맨','바시티 재킷','반팔 티셔츠'],
  bag:['별 배낭','버클 가방','크로스백','벗기'],
}
const modes=[{lite:true},{},{studio:true}]
const actions=['idle','walk','run','sit','attack','skill','dodge','happy','hurt','tool','gather']

test('기존 외형 번호와 첫 모습 유지, 다섯 실착 모델이 도감에 추가된다',()=>{
  assert.equal(skinTone,'#ffc79f')
  assert.deepEqual(presets,['햇살','벚꽃','푸른 하늘','라일락'])
  assert.deepEqual(presets.map((_,i)=>{
    const {hair,top,bag,skin}=defaultLook(i)
    return [hair,top,bag,skin]
  }),[[0,0,0,1],[4,1,1,1],[2,2,2,1],[5,3,0,1]])
  assert.deepEqual([cards.hair.length,cards.top.length,cards.bag.length],[8,6,5])
  for(const [field,names] of Object.entries(oldCards)){
    assert.deepEqual(cards[field].slice(0,names.length),names)
    for(let i=names.length;i<cards[field].length;i++){
      const found=avatarAssets.filter(a=>a.id==='av-'+field+'-'+i)
      assert.equal(found.length,1)
      assert.equal(found[0].name,cards[field][i])
    }
  }
  assert.equal(avatarAssets.some(a=>a.id==='av-bag-3'),false)
})

test('저사양·본편·편집기의 기존 메시, 본과 삼각형 예산을 지킨다',t=>{
  for(const mode of modes){
    const cap=mode.lite?5400:mode.studio?54000:21500
    function measure(look){
      const actor=createAvatar(look,mode)
      assert.equal(actor.root.children.length,1)
      const mesh=actor.root.children[0]
      const value=mesh.geometry.index.count/3
      assert.ok(mesh.isSkinnedMesh)
      assert.ok(mesh.skeleton.bones.length<32)
      for(const a of Object.values(mesh.geometry.attributes))assert.ok(a.array.every(Number.isFinite))
      assert.ok(value<cap,JSON.stringify({mode,value,look}))
      actor.dispose()
      return value
    }
    // 옷본끼리 정점을 공유하지 않으므로 카드마다 가장 많은 면을 쓰는 조합도 실제 생성해 본다.
    const max=defaultLook()
    for(const field of ['hair','top','bag','bottom','shoes','weapon']){
      const cost=cards[field].map((_,i)=>measure({...defaultLook(),[field]:i}))
      max[field]=cost.indexOf(Math.max(...cost))
    }
    const n=measure(max)
    for(const hair of [6,7])for(const top of [4,5])measure({...max,hair,top,bag:4})
    t.diagnostic('가장 무거운 착장 '+n+'삼각형 / '+cap+' 미만')
  }
})

test('새 착장에서도 걸음과 전투·낚시의 손목, 발, 도구 끝 궤적은 기존 리그와 같다',t=>{
  const poses=actions.flatMap(action=>Array.from({length:11},(_,k)=>({
    ...idle,action,phase:k/10,time:k*.161,move:1,combo:k%2,
  })))
  for(let i=0;i<24;i++){
    const angle=i*Math.PI/6
    poses.push({...idle,time:i*.121,fishing:{
      cast:Math.max(0,Math.cos(angle)),flick:Math.max(0,Math.sin(angle)),
      pull:Math.max(0,-Math.cos(angle)),reel:angle,power:i/23,dip:Math.max(0,-Math.sin(angle)),
    }})
  }
  const points=actor=>[actor.tip,...actor.root.getObjectsByProperty('name','손'),...actor.root.getObjectsByProperty('name','운동화')]
  const old=createAvatar(defaultLook()),reference=points(old)
  assert.equal(reference.length,5)
  let frames=0
  for(const hair of [6,7])for(const top of [4,5]){
    const next=createAvatar({...defaultLook(),hair,top,bag:4}),equipped=points(next)
    assert.equal(equipped.length,reference.length)
    for(const pose of poses){
      old.pose(pose);next.pose(pose)
      old.root.updateMatrixWorld(true);next.root.updateMatrixWorld(true)
      for(const [i,bone] of reference.entries()){
        assert.ok(bone.matrixWorld.equals(equipped[i].matrixWorld),bone.name+' '+pose.action+' '+pose.phase)
      }
      frames++
    }
    next.dispose()
  }
  old.dispose()
  t.diagnostic('기존 외형과 새 외형 '+frames+'개 자세의 손발과 장비 위치·회전 일치')
})

// 움직이는 메시의 특정 관절 기준으로 삼각형을 투영한다. 각 표본의 표면 깊이는 실제
// 꼭짓점 세 개의 무게중심 좌표에서 구한다. 서로 다른 축이나 상자 경계만으로 추정하지 않는다.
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

function probe(mesh,arms){
  const {skinIndex:b,position:p,finishType:f}=mesh.geometry.attributes
  const byName=name=>mesh.skeleton.bones.find(o=>o.name===name)
  const torso=shell(mesh,byName('상체')),pack=shell(mesh,byName('책가방'))
  const sleeves=arms?mesh.skeleton.bones.filter(o=>o.name==='소매'||o.name==='팔꿈치').map(o=>shell(mesh,o)):[]
  const strap=byName('어깨끈'),points=new Map(),ends=[[],[],[],[]]
  for(let i=0;i<p.count;i++){
    const bone=mesh.skeleton.bones[b.getX(i)]
    if(bone===strap&&f.getX(i)===CANVAS&&p.getZ(i)<-.152){
      ends[(p.getY(i)>.242?2:0)+(p.getX(i)>0?1:0)].push(new Vector3().fromBufferAttribute(p,i))
    }
    // 안감과 등판은 서로 맞물린다. 외부에 보이는 덮개와 본체 뒷면만 상체 안으로 들어가지 않아야 한다.
    const outside=bone===pack.bone&&p.getZ(i)<-.086
    if(f.getX(i)!==HAIR&&!outside)continue
    if(bone.name==='머리'&&p.getY(i)>.43)continue
    if(!points.has(bone))points.set(bone,[])
    points.get(bone).push(new Vector3().fromBufferAttribute(p,i))
  }
  const temp=new Vector3(),transform=new Matrix4()
  return checkArms=>{
    for(const [bone,vertices] of points){
      const targets=bone===pack.bone?[torso]:
        checkArms&&bone.name==='묶음머리'?[pack,...sleeves]:[pack]
      for(const target of targets){
        transform.copy(target.bone.matrixWorld).invert().multiply(bone.matrixWorld)
        for(const v of vertices){
          const depth=target.depth(temp.copy(v).applyMatrix4(transform))
          if(depth>.0001)return {from:bone.name,to:target.bone.name,depth,point:v}
        }
      }
    }
    if(strap.scale.x>.01){
      transform.copy(pack.bone.matrixWorld).invert().multiply(strap.matrixWorld)
      for(const vertices of ends){
        if(!vertices.some(p=>pack.depth(temp.copy(p).applyMatrix4(transform))>=0))return {from:'어깨끈 끝',to:'가방'}
      }
    }
  }
}

test('현장학습 가방의 외피와 어깨끈, 머리끝의 관통 및 만세 동작의 양갈래 간섭 검사',t=>{
  let frames=0
  for(const [i,mode] of modes.entries())for(let hair=0;hair<cards.hair.length;hair++){
    const top=[0,4,5][(i+hair)%3],bag=4
    const a=createAvatar({...defaultLook(),hair,top,bag},mode)
    const check=probe(a.root.children[0],hair===6)
    for(const action of actions){
      for(let k=0;k<=20;k++){
        const phase=k/20
        a.pose({...idle,action,phase,time:phase*6.741+i,combo:k%2,move:1})
        a.root.updateMatrixWorld(true)
        const issue=check(action==='happy')
        assert.ok(!issue,JSON.stringify({mode,hair,top,action,phase,issue}))
        frames++
      }
    }
    a.dispose()
  }
  t.diagnostic('머리 8종 × 3단계 × 11동작의 '+frames+'개 자세 확인')
})
