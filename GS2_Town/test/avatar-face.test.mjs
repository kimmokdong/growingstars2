import assert from 'node:assert/strict'
import test from 'node:test'
import {createAvatar} from '../src/avatar/model.ts'
import {cards,defaultLook,skinTone} from '../src/avatar/options.ts'
import {EYE,INK,SKIN} from '../src/avatar/shape.ts'

// 얼굴을 구성하는 피부 단면만 사용한다. 귀는 정면 깊이가 작아서 단면 목록에서 빠진다.
function skull(look,mode){
  const actor=createAvatar(look,mode)
  const mesh=actor.root.children[0],head=mesh.skeleton.bones.findIndex(b=>b.name==='머리')
  const {position:p,skinIndex:j,finishType:f}=mesh.geometry.attributes
  const latitude=new Map()
  for(let i=0;i<p.count;i++){
    if(j.getX(i)!==head||f.getX(i)!==SKIN)continue
    const y=p.getY(i)
    if(y>.61)continue
    const row=latitude.get(y)||{y,r:0,z:0}
    row.r=Math.max(row.r,Math.abs(p.getX(i)))
    row.z=Math.max(row.z,p.getZ(i))
    latitude.set(y,row)
  }
  actor.dispose()
  const rows=Array.from(latitude.values()).filter(r=>r.z>.43).sort((a,b)=>a.y-b.y)
  return (y,axis='r')=>{
    const i=rows.findIndex(row=>row.y>=y)
    const a=rows[i-1],b=rows[i]
    return a[axis]+(b[axis]-a[axis])*(y-a.y)/(b.y-a.y)
  }
}

test('남녀 얼굴형 6종의 볼과 턱선, 콧대가 근접·본편·저사양 모델에서 유지됨',t=>{
  assert.equal(skinTone,'#ffc79f')
  const report=[]
  const bounds=[[.78,.83],[.81,.86],[.74,.79],[.75,.80],[.82,.865],[.80,.85]]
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
        assert.ok(widths[0]>.225&&widths.every((r,i)=>!i||r>widths[i-1]),label+' 윤곽 '+widths)
        assert.ok(cheek>.61&&cheek<.725&&at(.36)-cheek<.056,label+' 광대 '+cheek)
        assert.ok(ratio>bounds[face][0]&&ratio<bounds[face][1],label+' 턱 비율 '+ratio)
        // 5번은 입가 폭을 남기고 턱 아래로 갈수록 둥글게 좁아진다.
        if(face===4)assert.ok(at(.07)/jaw<.75&&at(.07)/jaw>.64,label+' 턱 모서리')
        // 턱끝 → 입 → 코로 이어지는 옆선과 두 코 모양의 차이를 확인한다.
        const chin=at(.053,'z'),lip=at(.15,'z'),tip=at(.26,'z'),bridge=at(.4,'z')
        assert.ok(lip-chin>.035&&lip-chin<.11)
        // 작은 코와 낮춘 콧대도 옆선에서 입과 구분되어야 한다.
        assert.ok(tip-lip>.035&&tip-lip<.106&&tip-bridge>.025&&tip-bridge<.104)
        noseHeights.push(tip)
        const section=[at(.07),jaw,cheek,chin,lip,tip,bridge]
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

test('세 정밀도에서 4등신 비율과 눈의 가로세로, 입의 폭과 위치가 유지됨',t=>{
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
      assert.ok(w/height>.19&&w/height<.235&&w/h>1.29&&w/h<1.85)
      assert.ok(mouth/height>.135&&mouth/height<.202&&mouth<w)
      assert.ok(spacing/w>.36&&spacing/w<.8)
      assert.ok(eyeLine>.359&&eyeLine<.409&&lipLine>.135&&lipLine<.183)
      const section=[w,h,mouth,spacing,eyeLine,lipLine]
      if(first)assert.ok(section.every((v,i)=>Math.abs(first[i]-v)<.006))
      else{
        first=section
        t.diagnostic('프리셋 '+(n+1)+' · 눈 가로/세로 '+(w/h).toFixed(2)+' · 머리 높이 대비 입 너비 '+(mouth/height*100).toFixed(1)+'%')
      }
    }
  }
})
