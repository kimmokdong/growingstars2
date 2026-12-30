import assert from 'node:assert/strict'
import test from 'node:test'
import {createAvatar} from '../src/avatar/model.ts'
import {Vector3} from 'three'
import {cards,defaultLook,idle,skinTone} from '../src/avatar/options.ts'
import {EYE,INK,SKIN} from '../src/avatar/shape.ts'

// 높이가 비스듬한 턱선을 지나는 실제 삼각망의 수평 단면을 구한다. 목과 귓바퀴는 제외한다.
function skull(look,mode){
  const actor=createAvatar(look,mode)
  const mesh=actor.root.children[0],head=mesh.skeleton.bones.findIndex(b=>b.name==='머리')
  const {position:p,skinIndex:j,finishType:f,brush:b}=mesh.geometry.attributes
  const edges=[],index=mesh.geometry.index
  for(let i=0;i<index.count;i+=3){
    const v=index.getX(i)
    if(j.getX(v)!==head||f.getX(v)!==SKIN||b.getZ(v)!==1)continue
    for(let q=0;q<3;q++){
      const a=index.getX(i+q),c=index.getX(i+(q+1)%3)
      if(p.getY(a)===p.getY(c))continue
      edges.push([p.getX(a),p.getY(a),p.getZ(a),p.getX(c),p.getY(c),p.getZ(c)])
    }
  }
  actor.dispose()
  const slices=new Map()
  return (y,axis='r')=>{
    if(!slices.has(y)){
      const slice={r:0,z:0,diagonal:0}
      for(const [x1,y1,z1,x2,y2,z2] of edges){
        const t=(y-y1)/(y2-y1)
        if(t<0||t>1)continue
        const z=z1+t*(z2-z1)
        if(z<(y<.1?.321:0))continue
        const x=Math.abs(x1+t*(x2-x1))
        slice.r=Math.max(slice.r,x)
        slice.z=Math.max(slice.z,z)
        slice.diagonal=Math.max(slice.diagonal,(x*.172+z*.194)/.371/Math.SQRT2)
      }
      slices.set(y,slice)
    }
    return slices.get(y)[axis]
  }
}
test('남녀 얼굴형 6종의 볼과 턱선, 콧대가 근접·본편·저사양 모델에서 유지됨',t=>{
  assert.equal(skinTone,'#ffc79f')
  const report=[]
  const bounds=[[.661,.706],[.699,.741],[.608,.658],[.612,.656],[.722,.764],[.715,.753]]
  for(const type of [0,1])for(const face of cards.face.keys()){
    const reference=[]
    for(const mode of [{studio:true},{},{lite:true}]){
      const noseHeights=[]
      for(const nose of [0,1]){
        const at=skull({...defaultLook(type),face,nose},mode)
        const jaw=at(.134), cheek=at(.28), ratio=jaw/cheek
        const label=[cards.type[type],cards.face[face],JSON.stringify(mode)].join(' ')
        // 턱부터 관자놀이까지 폭이 고르게 늘고 눈 아래 광대가 돌출되지 않는다.
        const widths=[.047,.07,.104,.134,.175,.219,.25,.28,.32,.36,.41].map(y=>at(y))
        assert.ok(widths[0]>.149&&widths[0]<.26&&widths.every((r,i)=>!i||r>widths[i-1]),label+' 윤곽 '+widths)
        assert.ok(cheek>.59&&cheek<.725&&at(.36)-cheek<.056,label+' 광대 '+cheek)
        assert.ok(ratio>bounds[face][0]&&ratio<bounds[face][1],label+' 턱 비율 '+ratio)
        // 5번은 입가 폭을 남기고 턱 아래로 갈수록 둥글게 좁아진다.
        if(face===4)assert.ok(at(.07)/jaw<.654&&at(.07)/jaw>.625,label+' 턱 모서리')
        // 45도에서 먼 쪽 볼은 입가보다 나오고 눈높이에서는 다시 들어간다.
        const q=[.06,.1,.155,.216,.283,.38,.46].map(y=>at(y,'diagonal'))
        assert.ok(q.slice(1,5).every((r,i)=>r>q[i]&&r-q[i]<.044),label+' 사선 턱선 '+q)
        assert.ok(q[4]>q[5]&&q[4]-q[5]<.022&&q[6]>q[5],label+' 사선 눈가 '+q)
        // 턱끝 → 입 → 코로 이어지는 옆선과 두 코 모양의 차이를 확인한다.
        const chin=at(.053,'z'),lip=at(.15,'z'),tip=at(.26,'z'),bridge=at(.4,'z')
        assert.ok(lip-chin>.035&&lip-chin<.11)
        // 작은 코와 낮춘 콧대도 옆선에서 입과 구분되어야 한다.
        assert.ok(tip-lip>.035&&tip-lip<.106&&tip-bridge>.025&&tip-bridge<.104)
        noseHeights.push(tip)
        const section=[at(.07),jaw,cheek,chin,lip,tip,bridge,...q]
        if(mode.studio)reference.push(section)
        else assert.ok(section.every((n,i)=>Math.abs(n-reference[nose][i])<.016))
        if(mode.studio&&!nose)report.push(+(100*ratio).toFixed(1))
      }
      assert.ok(noseHeights[1]-noseHeights[0]>.03)
    }
  }
  for(const i of [0,6])assert.ok(report[i+2]<report[i]&&report[i]<report[i+1])
  t.diagnostic('광대 너비에 대한 아래턱 너비 비율(%) ' + report.join(' / '))
})

test('옷깃부터 턱까지 같은 면을 공유하고 고개를 숙이거나 젖혀도 목이 벌어지거나 접히지 않음',t=>{
  const poses=[{}, {photo:'hello'}, {greeting:'thanks',phase:.5}, {action:'happy',phase:.5},
    {action:'gather',phase:.5}, {action:'attack',phase:.5,armed:true}, {action:'run',phase:.32,move:1}]
  let checks=0,worst=1
  for(const mode of [{studio:true},{},{lite:true}])for(const face of cards.face.keys())for(const type of [0,1]){
    const actor=createAvatar({...defaultLook(type),hair:12,bag:3,face},mode)
    const m=actor.root.children[0],g=m.geometry
    const id=name=>m.skeleton.bones.findIndex(o=>o.name===name)
    const head=id('머리'),collar=id('목선')
    const {position:p,skinIndex:b,skinWeight:w,normal:n,finishType:f,brush}=g.attributes
    const first=Array.from({length:p.count},(_,i)=>i).find(i=>b.getX(i)===head&&b.getY(i)===collar&&f.getX(i)===SKIN)
    assert.ok(first>=0&&w.getY(first)===1)
    const root=new Vector3().fromBufferAttribute(p,first),temp=new Vector3()
    let stride=2
    while(stride<p.count-first&&temp.fromBufferAttribute(p,first+stride-1).distanceToSquared(root)>1e-12)stride++
    assert.ok(stride>=17&&stride<=100)
    let rows=0
    while(rows<20&&w.getY(first+rows*stride)>0)rows++
    assert.ok(rows>=3&&rows<20)
    const count=stride*(rows+4)
    const indices=g.index.array.indexOf(first)
    assert.ok(indices>=0)
    // 각 단면이 윗단과 아랫단에 같은 정점 번호로 쓰여야 관절 사이에 틈이 없다.
    for(let i=0;i<count;i++){
      const k=first+i
      assert.ok(b.getX(k)===head&&b.getY(k)===collar&&brush.getZ(k)===1)
      assert.ok(Math.abs(w.getX(k)+w.getY(k)-1)<1e-6&&w.getY(k)>=0)
      if(i>=stride)assert.ok(w.getY(k)<=w.getY(k-stride))
      if(i%stride===stride-1){
        const a=temp.fromBufferAttribute(n,k)
        assert.ok(a.dot(new Vector3().fromBufferAttribute(n,k-stride+1))>.999)
      }else if(i<count-stride){
        const offset=indices+6*(i-Math.floor(i/stride))
        const cell=[k,k+1,k+stride,k+stride,k+1,k+stride+1]
        assert.ok(cell.every((v,j)=>g.index.getX(offset+j)===v))
      }
    }
    const skin=Array.from({length:count},()=>new Vector3())
    const a=new Vector3(),c=new Vector3(),d=new Vector3()
    for(const pose of poses){
      actor.pose({...idle,...pose})
      actor.root.updateMatrixWorld(true)
      for(let i=0;i<count;i++)m.applyBoneTransform(first+i,skin[i].fromBufferAttribute(p,first+i))
      for(let i=0;i<count-stride;i++){
        if(i%stride===stride-1){
          assert.ok(skin[i].distanceToSquared(skin[i-stride+1])<1e-12)
          continue
        }
        const l=skin[i],r=skin[i+1],u=skin[i+stride],v=skin[i+stride+1]
        a.subVectors(r,l).cross(d.subVectors(u,l)).normalize()
        c.subVectors(u,v).cross(d.subVectors(r,v)).normalize()
        worst=Math.min(worst,a.dot(c))
        assert.ok(worst>.5,JSON.stringify({type,face,mode,pose,i,worst}))
      }
      checks++
    }
    actor.dispose()
  }
  t.diagnostic(checks+'개 자세에서 인접한 두 삼각형의 최소 법선 내적 '+worst.toFixed(3))
})

test('세 정밀도에서 4등신 실루엣, 가로로 긴 눈매와 한쪽 눈보다 좁은 입이 유지됨',t=>{
  const span=values=>Math.max(...values)-Math.min(...values)
  for(const n of [0,1,2]){
    let first
    for(const mode of [{studio:true},{},{lite:true}]){
      const actor=createAvatar(defaultLook(n),mode)
      const mesh=actor.root.children[0],head=mesh.skeleton.bones.findIndex(b=>b.name==='머리')
      const {position:p,skinIndex:j,finishType:f}=mesh.geometry.attributes
      const scale=mesh.skeleton.bones[head].scale
      const eyeX=[],eyeY=[],lipX=[],lipY=[]
      for(let i=0;i<p.count;i++){
        if(j.getX(i)!==head)continue
        const x=p.getX(i),y=p.getY(i),layer=f.getX(i)
        if(layer===EYE&&x>0){eyeX.push(x*scale.x);eyeY.push(y*scale.y)}
        // 눈썹과 콧구멍은 입과 같은 재료를 사용하므로 높이로 분리한다.
        if(layer===INK&&y>.085&&y<.205){lipX.push(x*scale.x);lipY.push(y*scale.y)}
      }
      const w=span(eyeX),h=span(eyeY),mouth=span(lipX),height=scale.y
      const spacing=Math.min(...eyeX)*2
      const eyeLine=(Math.min(...eyeY)+Math.max(...eyeY))*.5/height
      const lipLine=(Math.min(...lipY)+Math.max(...lipY))*.5/height
      actor.dispose()
      assert.ok(1.45/height>3.85&&1.45/height<4.06)
      // 기본 세 얼굴은 눈 한 쪽이 머리 높이의 약 18%, 입은 약 14~15%다.
      // 앞머리와 무관하게 눈·입 정점의 실제 크기와 간격을 각각 확인한다.
      assert.ok(w/height>.176&&w/height<.188&&w/h>1.73&&w/h<2.05)
      assert.ok(mouth/height>.133&&mouth/height<.156&&mouth>.75*w&&mouth<.85*w)
      assert.ok(spacing/w>.51&&spacing/w<.71)
      assert.ok(eyeLine>.37&&eyeLine<.38&&lipLine>.14&&lipLine<.15)
      const section=[w,h,mouth,spacing,eyeLine,lipLine]
      if(first)assert.ok(section.every((v,i)=>Math.abs(first[i]-v)<.006))
      else{
        first=section
        t.diagnostic('프리셋 '+(n+1)+' · 눈 가로/세로 '+(w/h).toFixed(2)+' · 머리 높이 대비 입 너비 '+(mouth/height*100).toFixed(1)+'%')
      }
    }
  }
})
