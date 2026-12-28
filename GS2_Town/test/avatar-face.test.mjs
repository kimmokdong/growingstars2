import assert from 'node:assert/strict'
import test from 'node:test'
import {createAvatar} from '../src/avatar/model.ts'
import {defaultLook,skinTone} from '../src/avatar/options.ts'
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

test('세 얼굴형의 턱선과 콧대가 근접·본편·저사양 모델에서 유지됨',t=>{
  assert.equal(skinTone,'#ffc79f')
  const report=[]
  for(const face of [0,1,2]){
    const reference=[]
    for(const mode of [{studio:true},{},{lite:true}]){
      const noseHeights=[]
      for(const nose of [0,1]){
        const at=skull({...defaultLook(),face,nose},mode)
        const jaw=at(.134), cheek=at(.28), ratio=jaw/cheek
        // 턱을 날카로운 한 점으로 모으거나 아래 볼을 광대만큼 부풀리지 않는다.
        assert.ok(.19<at(.02)&&at(.02)<at(.07)&&at(.07)<jaw&&jaw<at(.219)&&at(.219)<cheek)
        assert.ok(ratio>.66&&ratio<.82)
        // 턱끝 → 입 → 코로 이어지는 옆선과 두 코 모양의 차이를 확인한다.
        const chin=at(.053,'z'),lip=at(.15,'z'),tip=at(.26,'z'),bridge=at(.4,'z')
        assert.ok(lip-chin>.035&&lip-chin<.11)
        assert.ok(tip-lip>.085&&tip-bridge>.052&&tip-bridge<.12)
        noseHeights.push(tip)
        const section=[at(.07),jaw,cheek,chin,lip,tip,bridge]
        if(mode.studio)reference.push(section)
        else assert.ok(section.every((n,i)=>Math.abs(n-reference[nose][i])<.016))
        if(mode.studio&&!nose)report.push(+(100*ratio).toFixed(1))
      }
      assert.ok(noseHeights[1]-noseHeights[0]>.03)
    }
  }
  assert.ok(report[2]<report[0]&&report[0]<report[1])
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
      assert.ok(w/height>.166&&w/height<.235&&w/h>1.54&&w/h<2.5)
      assert.ok(mouth/height>.19&&mouth/height<.286&&mouth>w)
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
