import { test } from 'node:test'
import { Vector3 } from 'three'
import { HAIR } from '../src/avatar/shape.ts'
import assert from 'node:assert/strict'
import { probe } from './avatar-fit.mjs'
import { createAvatar, defaultLook } from '../src/avatar/index.ts'
import { cards, idle, presets, skinTone } from '../src/avatar/options.ts'
import { avatarAssets } from '../src/avatar/catalog.ts'

const oldCards={
  hair:['바람 숏컷','포근한 앞머리','구름 곱슬','가벼운 단발','높이 묶은 머리','긴 생머리'],
  top:['별빛 후드','맨투맨','바시티 재킷','반팔 티셔츠'],
  bag:['별 배낭','버클 가방','크로스백','벗기'],
}
const modes=[{lite:true},{},{studio:true}]
const actions=['idle','walk','run','sit','attack','skill','dodge','happy','hurt','tool','gather']

test('기존 외형 번호와 첫 모습 유지, 새 실착 모델이 도감에 추가된다',()=>{
  assert.equal(skinTone,'#ffc79f')
  assert.deepEqual(presets,['햇살','벚꽃','푸른 하늘','라일락'])
  assert.deepEqual(presets.map((_,i)=>{
    const {hair,top,bag,skin}=defaultLook(i)
    return [hair,top,bag,skin]
  }),[[0,0,0,1],[4,1,1,1],[2,2,2,1],[5,3,0,1]])
  assert.deepEqual([cards.hair.length,cards.top.length,cards.bag.length],[16,12,5])
  assert.deepEqual(cards.hair.slice(12),['스포츠 컷','댄디 투블록','리젠트 컷','스파이키 컷'])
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

test('코스튬 장식의 고정부가 헤어에 닿고 눈을 가리지 않는다',()=>{
  const point=new Vector3()
  for(const mode of [{},{studio:true}])for(const hair of cards.hair.keys())for(let top=6;top<12;top++){
    const student=createAvatar({...defaultLook(),hair,top},mode)
    try{
      const mesh=student.root.children[0],bones=mesh.skeleton.bones
      const head=student.root.getObjectByName('머리'),item=student.root.getObjectByName('코스튬 장식')
      assert.equal(item.parent,head)
      const id=bones.indexOf(item),scalp=bones.indexOf(head)
      const {position,skinIndex,finishType}=mesh.geometry.attributes
      item.updateMatrix()
      const local=item.matrix.clone().invert(),hat=[8,10,11].includes(top)
      let contact=false,low=Infinity
      for(let i=0;i<position.count;i++){
        const b=skinIndex.getX(i)
        if(b===id)low=Math.min(low,point.fromBufferAttribute(position,i).applyMatrix4(item.matrix).y)
        if(contact||b!==scalp||finishType.getX(i)!==HAIR)continue
        const {x,y,z}=point.fromBufferAttribute(position,i).applyMatrix4(local)
        // 머리카락 표면의 점이 핀 받침 또는 모자 안감 안에 실제로 있어야 한다.
        contact=hat?y>-.155&&y<.036&&Math.hypot(x,z+.05)<.192:
          Math.hypot(x/.164,y/.134,(z+.066)/.119)<1
      }
      const name=cards.hair[hair]+' '+cards.top[top]+' '+(mode.studio?'확대':'본편')
      assert.ok(contact,name+' 고정부')
      assert.ok(low>.501&&Number.isFinite(low),name+' 눈높이')
    }finally{student.dispose()}
  }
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
  t.diagnostic('머리 '+cards.hair.length+'종 × 3단계 × 11동작의 '+frames+'개 자세 확인')
})
