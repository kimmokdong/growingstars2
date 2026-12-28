import assert from 'node:assert/strict'
import test from 'node:test'
import {createAvatar} from '../src/avatar/model.ts'
import {cards,idle,defaultLook,skinTone} from '../src/avatar/options.ts'
import {HAIR,INK,EYE} from '../src/avatar/shape.ts'

// 정면 투영에서 앞머리의 아래 윤곽을 구하고 같은 가로 좌표에 있는 눈·눈썹과 비교한다.
function fringe(mesh){
  const {position:p,skinIndex:b,finishType:f}=mesh.geometry.attributes
  const head=mesh.skeleton.bones.findIndex(bone=>bone.name==='머리')
  const edges=Array.from({length:1101},()=>[]),index=mesh.geometry.index
  const ink=[]
  for(let i=0;i<p.count;i++){
    const k=f.getX(i)
    if(b.getX(i)===head&&(k===INK||k===EYE)&&p.getY(i)>.432)ink.push(i)
  }
  for(let k=0;k<index.count;k+=3){
    const a=index.getX(k)
    if(b.getX(a)!==head||f.getX(a)!==HAIR||p.getZ(a)<.4)continue
    for(let j=0;j<3;j++){
      const u=index.getX(k+j),v=index.getX(k+(j+1)%3)
      const x0=p.getX(u)*1000+550,x1=p.getX(v)*1000+550
      const lo=Math.max(0,Math.ceil(Math.min(x0,x1))),hi=Math.min(1100,Math.floor(Math.max(x0,x1)))
      if(x0===x1||lo>hi)continue
      const y0=p.getY(u),y1=p.getY(v),z0=p.getZ(u),z1=p.getZ(v)
      for(let x=lo;x<=hi;x++){
        const t=(x-x0)/(x1-x0)
        edges[x].push(y0+(y1-y0)*t,z0+(z1-z0)*t)
      }
    }
  }
  return ()=>{
    let gap=Infinity
    for(const i of ink){
      const x=Math.round(p.getX(i)*1000)+550
      // 얼굴 뒤쪽으로 넘어간 단발과 뒷머리는 정면에서 앞을 가리지 않는다.
      if(x<0||x>1100)continue
      const samples=edges[x],z=p.getZ(i)
      for(let j=0;j<samples.length;j+=2)if(samples[j+1]>=z)gap=Math.min(gap,samples[j]-p.getY(i))
    }
    return gap*mesh.skeleton.bones[head].scale.y
  }
}

test('모든 머리와 얼굴형에서 눈·눈썹의 윗선이 앞머리 아래로 보임',t=>{
  assert.equal(skinTone,'#ffc79f')
  let closest=Infinity,poses=0
  for(let hair=0;hair<cards.hair.length;hair++)for(let face=0;face<cards.face.length;face++)for(let brows=0;brows<cards.brows.length;brows++){
    const a=createAvatar({...defaultLook(),hair,face,brows,eyes:(face+brows)%cards.eyes.length},{studio:true})
    const gap=fringe(a.root.children[0])
    for(const expression of ['neutral','focus','joy','smile']){
      a.pose({...idle,expression})
      const d=gap()
      assert.ok(Number.isFinite(d)&&d>0,JSON.stringify({hair,face,brows,expression,d}))
      closest=Math.min(d,closest)
      poses++
    }
    a.dispose()
  }
  t.diagnostic(`정면 ${poses}개 조합에서 최소 간격 ${(closest*1000).toFixed(2)}mm`)
})
