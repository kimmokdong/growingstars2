import assert from 'node:assert/strict'
import test from 'node:test'
import {Box3,Vector3} from 'three'
import {createAvatar,defaultLook} from '../src/avatar/index.ts'
import {Draft} from '../src/avatar/draft.ts'
import {cards,colors,fixedLook,idle} from '../src/avatar/options.ts'
import {SKIN,INK,EYE} from '../src/avatar/shape.ts'
import {avatarAssets} from '../src/avatar/catalog.ts'

const differs=(a,b)=>Object.keys(a).filter(k=>a[k]!==b[k])
const near=(x,y,eps=1e-5)=>assert.ok(Math.abs(x-y)<=eps,`${x}와 ${y}의 차이가 ${eps}를 넘음`)
test('상의 12종과 하의 4종의 양쪽 팔꿈치·무릎은 굽혀도 같은 위치와 법선을 공유한다',t=>{
  let count=0,worst=0,least=1
  const u=new Vector3(),v=new Vector3()
  for(const mode of [{studio:true},{},{lite:true}])for(const top of cards.top.keys()){
    const actor=createAvatar({...defaultLook(top%2),top,bottom:top%4},mode)
    const mesh=actor.root.children[0],bones=mesh.skeleton.bones
    const {position,skinIndex,normal}=mesh.geometry.attributes
    const indices=bones.map(()=>[])
    for(let i=0;i<position.count;i++)indices[skinIndex.getX(i)].push(i)
    actor.root.updateMatrixWorld(true)
    const joints=bones.filter(b=>b.name==='팔꿈치'||b.name==='종아리')
    assert.equal(joints.length,4)
    const pairs=[]
    for(const joint of joints){
      const first=pairs.length,outer=indices[bones.indexOf(joint.parent)]
      // 기본 자세에서 양쪽 옷본의 경계 정점을 짝짓고, 같은 쌍을 매번 다시 읽는다.
      for(const j of indices[bones.indexOf(joint)]){
        v.fromBufferAttribute(position,j).applyMatrix4(joint.matrix)
        const i=outer.find(i=>u.fromBufferAttribute(position,i).distanceToSquared(v)<1e-12)
        if(i!==undefined)pairs.push([joint,i,j])
      }
      const sections=mode.lite?6:mode.studio?(joint.name==='팔꿈치'&&[4,5].includes(top)?18:20):10
      assert.equal(pairs.length-first,sections+1,top+' '+joint.name)
    }
    for(const pose of [{action:'walk'},{action:'sit'},{action:'pick'},{photo:'cheer'},{photo:'hello'},{}]){
      actor.pose({...idle,phase:.462,time:1,move:1,...pose})
      actor.root.updateMatrixWorld(true)
      for(const [joint,i,j] of pairs){
        u.fromBufferAttribute(position,i)
        v.fromBufferAttribute(position,j).applyMatrix4(joint.matrix)
        worst=Math.max(worst,u.distanceTo(v))
        u.fromBufferAttribute(normal,i)
        v.fromBufferAttribute(normal,j).applyQuaternion(joint.quaternion)
        least=Math.min(least,u.dot(v))
        count++
      }
    }
    actor.dispose()
  }
  t.diagnostic(count+'쌍, 최대 틈 '+(worst*1000).toFixed(5)+'mm, 최소 법선 내적 '+least.toFixed(6))
  assert.ok(worst<.000001&&least>.9999)
})

test('돋보기는 손잡이 본을 공유하고 그물·탐지기·빈손으로 바꾸면 그리기 범위에서 빠진다',()=>{
  for(const mode of [{lite:true},{},{studio:true}]){
    const a=createAvatar(defaultLook(),mode)
    const mesh=a.root.children[0],g=mesh.geometry,body=g.drawRange.count
    const end=tool=>{
      a.pose({...idle,tool})
      return Math.min(g.index.count,g.drawRange.count)
    }
    const net=end('net')
    assert.ok(net>body&&net<g.index.count)
    assert.equal(end('lens'),g.index.count)
    near(a.tip.position.z,.328)
    const grip=mesh.skeleton.bones.indexOf(a.root.getObjectByName('도구 손잡이'))
    for(let i=net;i<g.index.count;i++)assert.equal(g.attributes.skinIndex.getX(g.index.getX(i)),grip)
    assert.equal(end('net'),net)
    near(a.tip.position.z,.876)
    assert.ok(end('finder')<net)
    assert.equal(end(),body)
    a.dispose()
  }
})
test('F01 · 직접 고른 항목을 보존하고 첫 선택에서만 기본 조합 제안',()=>{
  const initial=Object.freeze(defaultLook())
  const d=new Draft(initial,true)
  d.change('eyes',0)
  d.change('topColor',5)
  d.change('bag',3)
  d.change('type',1)
  assert.deepEqual(d.look,{...initial,type:1,eyes:0,hair:5,face:4,mouth:2,topColor:5,bag:3})
  d.change('hair',2)
  d.change('type',0)
  assert.equal(d.look.hair,2)
  assert.deepEqual(initial,defaultLook())
  const again=new Draft(defaultLook(2),false)
  again.change('type',1)
  assert.deepEqual(differs(again.look,fixedLook(defaultLook(2))),['type'])
  const legacy=new Draft({...initial,skin:5},false)
  assert.deepEqual(legacy.look,fixedLook(initial))
})

test('F02·F03·F06 · 카드와 견본의 독립성, 기본값·되돌리기·완성 예시',()=>{
  const fields={...cards,...colors}
  for(const type of [0,1]){
    const d=new Draft(defaultLook(type),true)
    for(const [field,options] of Object.entries(fields)){
      if(field==='type')continue
      for(let i=0;i<options.length;i++){
        const prev=d.look
        d.change(field,i)
        assert.deepEqual(d.look,fixedLook({...prev,[field]:i}))
      }
    }
    d.change('eyes',(defaultLook(type).eyes+1)%3)
    const prior=d.look
    d.reset('eyes')
    assert.equal(d.look.eyes,defaultLook(type).eyes)
    assert.ok(d.undo())
    assert.deepEqual(d.look,prior)
    for(let i=0;i<4;i++){
      d.preset(i)
      assert.deepEqual(d.look,fixedLook(defaultLook(i)))
    }
  }
})

test('24명 변형과 세 가지 정밀도에서 메시와 관절 데이터가 유효함',()=>{
  for(let i=0;i<24;i++){
    const look=Object.freeze(defaultLook(i))
    assert.equal(look.skin,1)
    for(const mode of i<6?[{studio:true},{},{lite:true}]:[{lite:true}]){
      const a=createAvatar(look,mode)
      assert.equal(a.root.children.length,1)
      const m=a.root.children[0],g=m.geometry
      assert.ok(m.isSkinnedMesh)
      assert.ok(g.index.count/3<(mode.lite?5400:mode.studio?54000:21500))
      assert.ok(m.skeleton.bones.length<32)
      for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite))
      assert.ok(g.index.array.every(n=>n<g.attributes.position.count))
      assert.ok(g.attributes.skinIndex.array.every(n=>n<m.skeleton.bones.length))
      a.dispose()
    }
  }
})

// 실제 그려지는 피부 삼각형의 전면 깊이를 구한다. 카드 하나가 다른 얼굴형에서 파묻히는지도 잡는다.
function surfaceProbe(mesh) {
  const g=mesh.geometry,a=g.attributes,head=mesh.skeleton.bones.findIndex(b=>b.name==='머리')
  const attr=a.position
  const read=i=>[attr.getX(i),attr.getY(i),attr.getZ(i)]
  const id=(x,y)=>Math.floor(x*32)+Math.floor(y*32)*128
  const table=new Map(),ink=[]
  for(let i=0;i<attr.count;i++)if(a.skinIndex.getX(i)===head&&[INK,EYE].includes(a.finishType.getX(i)))ink.push(i)
  for(let i=0;i<g.index.count;i+=3){
    const first=g.index.getX(i)
    if(a.skinIndex.getX(first)!==head||a.finishType.getX(first)!==SKIN)continue
    const [x,y,z]=read(first),[u,v,w]=read(g.index.getX(i+1)),[k,l,m]=read(g.index.getX(i+2))
    const area=(u-x)*(l-y)-(k-x)*(v-y)
    if(area<=1e-9||Math.max(z,w,m)<.43)continue
    const tri=[x,y,z,u-x,v-y,w-z,k-x,l-y,m-z,area]
    for(let row=Math.floor(32*Math.min(y,v,l));row<=Math.floor(32*Math.max(y,v,l));row++){
      for(let col=Math.floor(32*Math.min(x,u,k));col<=Math.floor(32*Math.max(x,u,k));col++){
        const key=col+row*128
        if(!table.has(key))table.set(key,[])
        table.get(key).push(tri)
      }
    }
  }
  return ()=>{
    let near=Infinity,far=-Infinity,missed=0,worst
    for(const ix of ink){
      const [x,y,z]=read(ix)
      let front=-Infinity
      for(const [u,v,w,dx,dy,dz,ex,ey,ez,area] of table.get(id(x,y))||[]){
        const s=((x-u)*ey-(y-v)*ex)/area,t=(dx*(y-v)-dy*(x-u))/area
        if(s>=-1e-5&&t>=-1e-5&&s+t<=1.00001)front=Math.max(front,w+dz*s+ez*t)
      }
      if(!Number.isFinite(front)){missed++;continue}
      const gap=(z-front)*mesh.skeleton.bones[head].scale.z
      if(gap<near){near=gap;worst=[x,y,z]}
      far=Math.max(far,gap)
    }
    return {near,far,missed,worst}
  }
}

test('F04 · 이전 얼굴형·코 번호와 모든 눈에서 네 표정과 깜빡임의 피부 깊이',t=>{
  let min=Infinity,max=-Infinity,which,total=0
  for(const fidelity of [{studio:true},{},{lite:true}])for(const type of [0,1])
  for(const face of cards.face.keys())for(const eyes of cards.eyes.keys())for(const nose of cards.nose.keys()){
    const l={...defaultLook(type),face,eyes,nose,brows:(eyes+face)%cards.brows.length,mouth:(eyes+nose)%cards.mouth.length}
    const a=createAvatar(l,fidelity),probe=surfaceProbe(a.root.children[0])
    for(const [expression,time] of [['neutral',0],['smile',1.47],['focus',2.11],['joy',3],['neutral',2.872]]){
      a.pose({...idle,expression,time})
      const r=probe()
      assert.equal(r.missed,0)
      if(r.near<min){which={type,face,eyes,nose,expression,time,fidelity,...r};min=r.near}
      max=Math.max(max,r.far)
      total++
    }
    a.dispose()
  }
  t.diagnostic(`${total}개 자세의 피부와 표정 정점 간격 ${(min*1000).toFixed(3)}~${(max*1000).toFixed(3)}mm`)
  assert.ok(min>0,JSON.stringify(which))
  assert.ok(max<.009)
})

test('F05 · 3켤레 × 11개 행동 × 101프레임의 밑창 높이, 손잡이, 의자와 가방',t=>{
  let min=Infinity,maxWalk=0,n=0,maxAngle=0
  const v=new Vector3(),u=new Vector3(),axis=new Vector3()
  for(let i=0;i<3;i++){
    const a=createAvatar({...defaultLook(i),shoes:i,weapon:i}),mesh=a.root.children[0],s=mesh.skeleton
    const attr=mesh.geometry.attributes,feet=[]
    for(let j=0;j<attr.skinIndex.count;j++){
      const bone=s.bones[attr.skinIndex.getX(j)]
      if(bone.name==='운동화')feet.push([bone,new Vector3().fromBufferAttribute(attr.position,j)])
    }
    const hand=a.root.getObjectByName('손'),weapon=a.root.getObjectByName(i===1?'파도 자':'혜성 연필')
    const net=a.root.getObjectByName('포충망'),pack=a.root.getObjectByName('책가방')
    const hook=a.root.getObjectByName('의자 걸이'),hips=a.root.getObjectByName('골반')
    const body=mesh.geometry.drawRange.count
    assert.ok(body>0&&body<mesh.geometry.index.count)
    for(const action of ['idle','walk','run','sit','attack','skill','dodge','happy','hurt','tool','gather']){
      for(let j=0;j<=100;j++){
        const phase=j/100
        a.pose({action,phase,move:1,time:phase*1.2,combo:i%2,armed:true})
        a.root.updateMatrixWorld(true)
        let y=Infinity
        for(const [b,p] of feet)y=Math.min(y,v.copy(p).applyMatrix4(b.matrixWorld).y)
        assert.ok(Number.isFinite(y));min=Math.min(min,y)
        if(weapon.scale.x>.5||net.scale.x>.5){
          const pivot=net.scale.x>.5?net:weapon
          near(pivot.getWorldPosition(u).distanceTo(hand.getWorldPosition(v)),0)
          axis.set(0,0,1).transformDirection(hand.matrixWorld)
          const dir=a.tip.getWorldPosition(u).sub(v).normalize()
          maxAngle=Math.max(maxAngle,axis.angleTo(dir))
          assert.ok(mesh.geometry.drawRange.count>body)
        }else assert.equal(mesh.geometry.drawRange.count,body)
        if(action==='walk')maxWalk=Math.max(maxWalk,y)
        if(action==='sit'){
          near(hips.position.y-.086,.42);near(pack.getWorldPosition(v).z,-.388)
          near(hook.getWorldPosition(v).y+.018-.012,.824)
          assert.ok(weapon.scale.x<.001)
        }
        if(action==='attack'||action==='skill'){
          near(weapon.scale.x,1)
          near(weapon.getWorldPosition(u).distanceTo(hand.getWorldPosition(v)),0)
          near(a.tip.getWorldPosition(u).distanceTo(hand.getWorldPosition(v)),.51)
          if(action==='attack'&&j===37)assert.ok(u.z>.99)
        }
        if(action==='gather'){
          near(net.scale.x,1);assert.ok(weapon.scale.x<.001)
          near(net.getWorldPosition(u).distanceTo(hand.getWorldPosition(v)),0)
          if(j===30){a.tip.getWorldPosition(u);assert.ok(u.z>1.31&&u.y>.179&&u.y<.382)}
        }
        n++
      }
    }
    a.pose(idle)
    assert.ok(weapon.scale.x<.001&&net.scale.x<.001)
    a.dispose()
  }
  t.diagnostic(`${n}개 자세에서 밑창 최저 높이 ${(min*1000).toFixed(3)}mm, 걷기 지지발 최대 높이 ${(maxWalk*1000).toFixed(3)}mm`)
  assert.ok(min>=-.0001)
  assert.ok(maxWalk<.001)
  t.diagnostic(`손목과 장착 도구의 축 차이 최대 ${(maxAngle*180/Math.PI).toFixed(6)}도`)
  assert.ok(maxAngle<1e-6)
})

test('F05 · 앉은 치마 밑단이 좌판을 뚫지 않고 일어나면 대기 자세로 돌아옴',()=>{
  for(const mode of [{studio:true},{},{lite:true}]){
    const a=createAvatar(defaultLook(1),mode),m=a.root.children[0],attrs=m.geometry.attributes
    const bone=a.root.getObjectByName('주름치마'),index=m.skeleton.bones.indexOf(bone)
    const points=Array.from({length:attrs.position.count},(_,i)=>i).filter(i=>attrs.skinIndex.getX(i)===index)
    const read=()=>points.map(i=>new Vector3().fromBufferAttribute(attrs.position,i).applyMatrix4(bone.matrixWorld))
    a.root.updateMatrixWorld(true)
    const stand=read()
    assert.ok(stand.length>100)
    for(const action of ['run','sit','idle']){
      a.pose({...idle,action,move:action==='run'?1:0,phase:action==='run'?.47:0})
      a.root.updateMatrixWorld(true)
      const current=read()
      if(action==='sit'){
        const bottom=Math.min(...current.map(p=>p.y))
        assert.ok(bottom>=.42&&bottom<.431)
        assert.ok(Math.max(...current.map(p=>p.z))>.278)
        const kneeArea=p=>p.z>.222&&Math.abs(p.x)<.137
        const lap=Math.min(...current.filter(kneeArea).map(p=>p.y))
        const knees=[]
        for(let i=0;i<attrs.position.count;i++){
          const b=m.skeleton.bones[attrs.skinIndex.getX(i)]
          if(b.name!=='허벅지')continue
          const p=new Vector3().fromBufferAttribute(attrs.position,i).applyMatrix4(b.matrixWorld)
          if(kneeArea(p))knees.push(p.y)
        }
        const gap=lap-Math.max(...knees)
        assert.ok(gap>0&&gap<.03,`무릎 위 간격 ${gap}m`)
      }
      if(action==='idle')assert.deepEqual(current,stand)
    }
    a.dispose()
  }
})

test('F07 · 아바타를 20회 만들고 닫아도 각 메시와 본 텍스처는 한 번씩 해제됨',()=>{
  let geometries=0,textures=0
  for(let i=0;i<20;i++){
    const a=createAvatar(defaultLook(i)),mesh=a.root.children[0]
    mesh.geometry.addEventListener('dispose',()=>geometries++)
    mesh.skeleton.computeBoneTexture()
    mesh.skeleton.boneTexture.addEventListener('dispose',()=>textures++)
    a.pose({...idle,expression:'joy'})
    a.dispose();a.dispose()
    assert.equal(a.root.children.length,0)
  }
  assert.equal(geometries,20)
  assert.equal(textures,20)
})

test('학생 에셋은 식별자가 다르고 실제 착장 리그가 하나씩 생성·해제됨',async t=>{
  assert.equal(new Set(avatarAssets.map(a=>a.id)).size,avatarAssets.length)
  for(const entry of avatarAssets){
    const root=await entry.create()
    assert.equal(root.name,entry.name)
    assert.equal(root.children.filter(o=>o.isSkinnedMesh).length,1)
    assert.ok(root.getObjectByName('머리'))
    assert.ok(root.getObjectByName('도구 끝'))
    const bounds=new Box3().setFromObject(root,true)
    assert.ok(bounds.min.y>-.002&&bounds.max.y>.74&&bounds.max.y<1.7,entry.id)
    let released=0
    for(const m of root.children)m.geometry.addEventListener('dispose',()=>released++)
    const total=root.children.length
    root.userData.assetDispose();root.userData.assetDispose()
    assert.equal(released,total)
    assert.equal(root.children.length,0)
  }
  t.diagnostic(`학생 견본 ${avatarAssets.length}개`)
})

test('얼굴 섞기 한 번을 되돌릴 수 있고 이미 고른 옷과 머리, 색은 그대로다',()=>{
 const old={...defaultLook(),hair:11,topColor:256+0x1259a7,shoesColor:256}
 const draft=new Draft(old,false)
 draft.shuffle(()=>.999)
 const next={...old,face:4,eyes:5,brows:4,nose:0,mouth:4,eyeColor:5}
 assert.deepEqual(draft.look,next)
 draft.change('type',1)
 assert.deepEqual(draft.look,{...next,type:1})
 draft.undo();draft.undo()
 assert.deepEqual(draft.look,fixedLook(old))
})

test('유형별 추천, 직접 고른 얼굴 고정·해제와 세트 되돌리기',()=>{
  for(const type of [0,1]){
    const draft=new Draft(defaultLook(type),true)
    for(const random of [.1,.54,.95]){
      draft.shuffle(()=>random)
      assert.ok((type?[0,2,4,5]:[0,1,3,5]).includes(draft.look.eyes))
      assert.deepEqual([draft.look.face,draft.look.nose],[4,0])
    }
    for(const k of ['eyes','brows','mouth','eyeColor'])draft.change(k,2)
    const face=draft.look
    assert.equal(draft.canShuffle,false)
    assert.equal(draft.shuffle(),false)
    draft.reset('eyes')
    assert.equal(draft.canShuffle,true)
    draft.shuffle(()=>.999)
    assert.deepEqual(draft.look,{...face,eyes:5})
    draft.undo();draft.undo()
    assert.equal(draft.canShuffle,false)
    for(let top=6;top<cards.top.length;top++){
      draft.change('top',top)
      const before=draft.look
      assert.ok(draft.coordinate())
      for(const k of ['hair','eyes','face','brows','eyeColor','nose','mouth','weapon'])assert.equal(draft.look[k],face[k])
      draft.undo()
      assert.deepEqual(draft.look,before)
    }
  }
})
