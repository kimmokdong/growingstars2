import test from 'node:test'
import assert from 'node:assert/strict'
import * as cloth from '../src/avatar/weave.ts'
import {createAvatar} from '../src/avatar/model.ts'
import {cards,defaultLook,idle} from '../src/avatar/options.ts'
import {HAIR,SKIN,EYE,CLOTH,RIB,METAL,CANVAS,HARD} from '../src/avatar/shape.ts'
import {WOOL,SLEEVE,KNIT,JERSEY,THIGH,SHIN,SHORT,SEAT} from '../src/avatar/fabric.ts'

const modes=[{studio:true},{},{lite:true}]

test('데님 통이 되접힌 단에서 끝나며 신발·동작에 따라 안쪽 천이 밑단으로 새지 않는다',t=>{
  let count=0
  const actions=['idle','walk','run','sit','gather','attack','dodge','skill','hurt','happy','tool','dig','pick','pierce']
  for(const type of [0,1])for(const shoes of cards.shoes.keys()){
    const a=createAvatar({...defaultLook(type),type,top:2,bottom:3,shoes},{studio:true})
    try{
      const m=a.root.children[0],bones=m.skeleton.bones
      const {brush:uv,skinIndex:b,position:p,finishType:f}=m.geometry.attributes
      const pairs=[]
      for(const shin of bones.filter(o=>o.name==='종아리')){
        const leg=[],roll=[]
        for(let i=0;i<p.count;i++){
          if(bones[b.getX(i)]!==shin||f.getX(i)!==CLOTH||uv.getZ(i)!==SHIN)continue
          // 무릎부터 펼친 바지통은 음수, 신발에서 올라간 접단은 양수 좌표를 쓴다.
          const y=uv.getY(i)
          if(y<0||y===0&&uv.getW(i)>.08)leg.push(i)
          else roll.push(i)
        }
        const bottom=Math.min(...leg.map(i=>p.getY(i))),top=Math.max(...roll.map(i=>p.getY(i)))
        assert.ok(Math.abs(bottom-top)<1e-6,JSON.stringify({shoes,bottom,top}))
        const cuff=roll.filter(i=>p.getY(i)===top),edge=leg.filter(i=>p.getY(i)===bottom)
        assert.equal(cuff.length,21)
        assert.equal(cuff.length,edge.length)
        pairs.push(...cuff.map((i,j)=>[i,edge[j]]))
      }
      assert.equal(pairs.length,42)
      for(const action of actions)for(const phase of [0,.11,.21,.33,.43,.53,.71,.85,1]){
        a.pose({...idle,action,phase,move:1,time:phase*5.72})
        for(const [i,j] of pairs){
          assert.equal(b.getX(i),b.getX(j))
          assert.ok(Math.hypot(p.getX(i)-p.getX(j),p.getY(i)-p.getY(j),p.getZ(i)-p.getZ(j))<1e-6)
        }
        count++
      }
    }finally{a.dispose()}
  }
  t.diagnostic(count+'개 자세에서 양쪽 바짓단 접합선 일치')
})

test('두 체형과 세 정밀도에서 정수리를 낮추되 뒤통수와 눈높이를 유지한다',()=>{
  for(const mode of modes)for(const type of [0,1])for(const hair of cards.hair.keys()){
    const a=createAvatar({...defaultLook(type),hair},mode)
    try{
      const mesh=a.root.children[0],head=mesh.skeleton.bones.findIndex(b=>b.name==='머리')
      const {position:p,skinIndex:b,finishType:f,brush}=mesh.geometry.attributes
      let skull=0,back=0,peak=0,front=-1,rear=1,z=0,eye=0,n=0
      for(let i=0;i<p.count;i++){
        if(b.getX(i)!==head)continue
        const y=p.getY(i),d=p.getZ(i)
        if(f.getX(i)===SKIN){skull=Math.max(skull,y);back=Math.min(back,d)}
        if(f.getX(i)===EYE&&Math.abs(brush.getZ(i)-.5)<.001){eye+=y;n++}
        if(f.getX(i)!==HAIR)continue
        if(y>peak){peak=y;z=d}
        if(y>.4&&y<.78){front=Math.max(front,d);rear=Math.min(rear,d)}
      }
      const label=JSON.stringify({type,mode,hair})
      // 턱끝은 얼굴 단면의 .011 지점이다. 별도 매듭이나 위로 세운 끝은 일반 컷보다 높다.
      assert.ok(skull>.86&&skull<.89&&back>-.524&&peak>skull,label)
      assert.ok(n>0&&Math.abs(eye/n-.374)<.002,label)
      if(![8,10,14,15].includes(hair)){
        const ratio=(peak-eye/n)/(peak-.011),location=(front-z)/(front-rear)
        assert.ok(ratio>.58&&ratio<.62,label)
        assert.ok(location>.38&&location<.58,label)
      }
    }finally{a.dispose()}
  }
})

test('열두 상의, 하의와 소품의 재단 좌표가 남고 치마 안감의 염색값은 독립이다',()=>{
  const expected=[
    [cloth.hood,cloth.fleece,cloth.cord],[cloth.fleece],[WOOL,SLEEVE],[JERSEY,SHORT],
    [cloth.diamond,cloth.cotton],[cloth.nylon],[cloth.overall],[cloth.canvas,cloth.leather],
    [cloth.velvet],[cloth.steel,cloth.padding],[cloth.cotton],[cloth.felt,cloth.fur],
  ]
  for(const [top,materials] of expected.entries()){
    const bottom=top%4
    const a=createAvatar({...defaultLook(),top,bottom,shoes:top%4,bag:0},{studio:true})
    try{
      const {brush,finishType,position,hairFlow}=a.root.children[0].geometry.attributes
      const areas=new Map()
      let folds=0
      for(let i=0;i<position.count;i++){
        if(finishType.getX(i)===CLOTH&&brush.getW(i)===-6){
          assert.ok(brush.getX(i)>0&&brush.getY(i)>0&&brush.getZ(i)>0)
          if(hairFlow.getX(i)!==0&&hairFlow.getY(i)!==0)folds++
          continue
        }
        if(![CLOTH,RIB,METAL,CANVAS,HARD].includes(finishType.getX(i)))continue
        const id=brush.getZ(i)
        if(!id)continue
        const x=brush.getX(i),y=brush.getY(i)
        const [l,r,b,t]=areas.get(id)||[x,x,y,y]
        areas.set(id,[Math.min(x,l),Math.max(x,r),Math.min(y,b),Math.max(y,t)])
      }
      assert.equal(folds>0,bottom===2)
      const parts=[...materials,cloth.canvas,cloth.strap,cloth.soles]
      if(bottom===0)parts.push(cloth.twill,cloth.sock)
      if(bottom===1)parts.push(cloth.jogger)
      if(bottom===3)parts.push(THIGH,SHIN)
      for(const part of parts){
        const [l,r,b,t]=areas.get(part)||[]
        assert.ok(r>l&&t>b,JSON.stringify({top,part}))
      }
    }finally{a.dispose()}
  }
})

test('팔꿈치와 무릎의 양쪽 원단 좌표가 같고 자세를 바꿔도 솔기가 밀리지 않는다',()=>{
  for(const mode of modes)for(const top of [2,3]){
    const a=createAvatar({...defaultLook(),top,bottom:3},mode)
    try{
      const m=a.root.children[0],bones=m.skeleton.bones
      const {brush:uv,skinIndex:b,finishType:f}=m.geometry.attributes
      const ids=new Set(),panels=[]
      for(let i=0;i<uv.count;i++)if((f.getX(i)===CLOTH||f.getX(i)===RIB)&&uv.getZ(i)>0){
        ids.add(uv.getZ(i))
        panels.push(i)
      }
      for(const id of [KNIT,THIGH,SHIN,SEAT,...(top===2?[WOOL,SLEEVE]:[JERSEY,SHORT])])assert.ok(ids.has(id))
      for(const joint of bones.filter(k=>k.name==='종아리'||top===2&&k.name==='팔꿈치')){
        // 바짓단을 접은 별도 옷본도 세로 좌표가 0에서 시작하므로 무릎 쪽 경계만 고른다.
        const edge=(bone,id)=>panels.filter(i=>bones[b.getX(i)]===bone&&uv.getZ(i)===id&&
          uv.getY(i)===0&&(id!==SHIN||uv.getW(i)>.08))
          .map(i=>uv.getX(i))
        const knee=joint.name==='종아리'
        const below=edge(joint,knee?SHIN:SLEEVE)
        assert.equal(below.length,mode.studio?21:mode.lite?7:11)
        assert.deepEqual(below,edge(joint.parent,knee?THIGH:SLEEVE))
      }
      const read=()=>panels.map(i=>[uv.getX(i),uv.getY(i)])
      const before=read()
      for(const action of ['run','sit','pick']){
        a.pose({...idle,action,move:1,phase:.43})
        assert.deepEqual(read(),before)
      }
    }finally{a.dispose()}
  }
})
