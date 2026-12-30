import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,Group,Matrix4,MeshBasicMaterial,PlaneGeometry,Vector3} from 'three'
import {createAvatar,defaultLook} from '../src/avatar/index.ts'
import {PeerShadows,PeerSkins} from '../src/peerRender.ts'

test('친구 23명의 발밑 그림자는 비탈·평지에서 기존 위치와 기울기를 유지한다',()=>{
  const parent=new Group()
  const shadows=new PeerShadows(parent,new PlaneGeometry(.89,.64),new MeshBasicMaterial())
  const matrix=new Matrix4()
  for(const n of [23,0,1,24,32,5,0]){
    shadows.begin(n)
    for(let j=0;j<n;j++)shadows.put(j,.3,-j,j*.004,-j*.09)
    shadows.finish()
    assert.equal(parent.children.length,1)
    const mesh=parent.children[0]
    assert.equal(mesh.visible,n>0)
    assert.equal(mesh.count,n)
    for(let j=0;j<n;j++){
      const old=new Matrix4().makeRotationFromEuler(new Euler(j*.004,0,-j*.09,'ZXY')).setPosition(j,.311,-j)
      mesh.getMatrixAt(j,matrix)
      assert.ok(matrix.elements.every((x,k)=>Math.abs(x-old.elements[k])<1e-6))
    }
  }
})

test('24명 학급의 원격 스킨 23개에서 몸·얼굴·도구의 모든 관절 주소와 GPU 행렬을 대조한다',()=>{
  const skins=new PeerSkins()
  const members=Array.from({length:23},(_,n)=>{
    // 후드 안에 넣은 머리와 어깨 아래에서 끝이 따로 흔들리는 머리를 함께 검사한다.
    const look=defaultLook(n)
    const avatar=createAvatar(n===22?{...look,hair:5,top:3,bag:3}:
      n===21?{...look,hair:5,top:0,bag:0}:look,{lite:true})
    const mesh=avatar.root.children[0],rig=mesh.skeleton,index=mesh.geometry.attributes.skinIndex.array.slice()
    const weights=mesh.geometry.attributes.skinWeight.array.slice()
    avatar.root.position.set(-516+n*.08,.011*n,-532+n*.21)
    avatar.root.rotation.y=n*.76
    skins.join(avatar)
    skins.join(avatar)
    return {avatar,mesh,rig,index,weights}
  })
  const groups=new Set(members.map(({mesh})=>mesh.skeleton))
  assert.equal(groups.size,3)
  for(const group of groups){
    group.computeBoneTexture()
    assert.equal(group.boneTexture.image.width,32)
  }
  const pos=new Vector3(),expected=new Vector3(),local=new Vector3(),part=new Vector3()
  const blended=new Set()
  for(const [j,action] of ['run','sit','attack','gather','dig','idle'].entries()){
    for(const [n,{avatar}] of members.entries()){
      avatar.pose({action,combo:1,phase:(j*.12+n*.47)%1,move:1,time:2.87+n*.23,
        tool:action==='dig'?'finder':undefined,expression:n%2?'smile':'neutral',greeting:action==='idle'?'wave':undefined})
      avatar.root.updateMatrixWorld(true)
    }
    for(const group of groups)group.update()
    for(const {mesh,rig,index,weights} of members){
      rig.update()
      const {skinIndex,skinWeight,position}=mesh.geometry.attributes
      // 단독 관절 텍스처와 합친 텍스처에서 정점마다 읽는 4×4 변환이 완전히 같아야 한다.
      const offset=skinIndex.getX(0)-index[0],start=offset*16
      assert.ok(offset>=0&&offset+rig.bones.length<=256)
      assert.deepEqual(mesh.skeleton.boneMatrices.subarray(start,start+rig.bones.length*16),rig.boneMatrices)
      assert.deepEqual(skinWeight.array,weights)
      for(let k=0;k<index.length;k++)if(index[k]+offset!==skinIndex.array[k])assert.fail('관절 번호 불일치')
      for(let k=0;k<position.count;k++){
        mesh.getVertexPosition(k,pos)
        // 목과 모발은 두 관절을 잇는다. 합치기 전의 번호와 가중치로 각 위치를 독립 계산한다.
        local.fromBufferAttribute(position,k).applyMatrix4(mesh.bindMatrix)
        expected.set(0,0,0)
        for(let i=k*4;i<k*4+4;i++)if(weights[i]){
          const bone=rig.bones[index[i]]
          if(weights[i]<1)blended.add(bone.name)
          expected.addScaledVector(part.copy(local).applyMatrix4(bone.matrixWorld),weights[i])
        }
        expected.applyMatrix4(mesh.bindMatrixInverse)
        if(pos.distanceToSquared(expected)>1e-14)assert.fail('정점 변환 불일치')
      }
    }
  }
  for(const name of ['머리','목선','긴 머리'])assert.ok(blended.has(name),name+' 가중치 미검사')
  // 한 명만 바뀌는 상황에서 이웃의 텍스처는 남고 빈 관절 자리를 다시 사용한다.
  const first=members[3],shared=first.mesh.skeleton
  skins.leave(first.avatar)
  assert.ok(shared.boneTexture)
  assert.equal(first.mesh.skeleton,first.rig)
  assert.deepEqual(first.mesh.geometry.attributes.skinIndex.array,first.index)
  skins.join(first.avatar)
  assert.equal(first.mesh.skeleton,shared)
  for(const {avatar,mesh,rig,index} of members){
    skins.leave(avatar)
    assert.equal(mesh.skeleton,rig)
    assert.deepEqual(mesh.geometry.attributes.skinIndex.array,index)
    avatar.dispose()
  }
  for(const group of groups)assert.equal(group.boneTexture,null)
})

test('멀리 나간 학생, 구역 이동, 재접속과 외형 변경 시 이전 사람의 자세와 해제된 관절이 남지 않는다',async t=>{
  const {createServer}=await import('vite')
  const vite=await createServer({configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},optimizeDeps:{noDiscovery:true}})
  globalThis.location={search:'?room=stars'}
  t.after(async()=>{delete globalThis.location;await vite.close()})
  const {Stage}=await vite.ssrLoadModule('/src/stage.ts')
  const seats=Array.from({length:24},(_,i)=>({id:'s'+(i+1),online:true,zone:'town',look:defaultLook(i)}))
  const spots=seats.map((_,i)=>({stand:{x:i*.12,z:-i*.05},chair:{x:2,z:1},yaw:.74}))
  const shadows=new Group(),scene=new Group()
  const stage=Object.assign(Object.create(Stage.prototype),{
    serverNow:()=>1234,active:'town',scene,hero:{x:0,z:0},data:{me:seats[0],seats,mode:'free'},
    schoolData:{seats},seats:spots,deskFocus:-1,greetings:new Map(),reused:0,
    peers:new Map(),waiting:new Map(),remotes:new Map(),peerSkins:new PeerSkins(),
    peerShadows:new PeerShadows(shadows,new PlaneGeometry(),new MeshBasicMaterial())
  })
  const frame=()=>{stage.peersFrame(1/24,4);scene.updateMatrixWorld(true)}
  const join=()=>{
    stage.population()
    for(const p of stage.peers.values())stage.remotes.set(p.id,{x:p.index*.12,z:-p.index*.05,yaw:-.3,zone:'town'})
    frame()
  }
  join()
  const first=stage.peers.get('s2')
  assert.equal(scene.children.length,23)
  assert.equal(shadows.children[0].count,23)
  stage.remotes.get('s2').x=53
  frame()
  assert.equal(first.avatar.root.parent,null)
  assert.equal(shadows.children[0].count,22)
  stage.remotes.get('s2').x=4
  frame()
  assert.equal(first.avatar.root.parent,scene)
  assert.equal(first.avatar.root.position.x,4)
  assert.equal(shadows.children[0].count,23)
  // 얼음땡의 이전 자세 포인터는 다음 동기화로 덮어쓸 수 없다.
  let saved
  stage.tagPose=(id,pose)=>{
    if(id==='s2')saved??=pose
    return pose
  }
  stage.remotes.get('s2').tool='net'
  frame()
  stage.remotes.get('s2').tool='finder'
  frame()
  assert.equal(saved.tool,'net')
  stage.tagPose=undefined
  for(let round=0;round<3;round++){
    for(const seat of seats.slice(1))seat.zone='class'
    stage.population()
    frame()
    assert.equal(stage.waiting.size,23)
    assert.equal(scene.children.length,0)
    assert.equal(shadows.children[0].count,0)
    for(const seat of seats.slice(1))seat.zone='town'
    join()
    assert.equal(stage.peers.get('s2'),first)
    assert.equal(shadows.children[0].count,23)
  }
  assert.equal(stage.reused,69)
  const existing=first.avatar.root.children[0].skeleton
  seats[1].look={...seats[1].look,hair:(seats[1].look.hair+1)%5}
  join()
  assert.notEqual(stage.peers.get('s2'),first)
  assert.equal(first.avatar.root.children.length,0)
  assert.equal(stage.peers.get('s2').avatar.root.children[0].skeleton,existing)
  for(let j=0;j<4;j++){
    const groups=[...stage.peerSkins.groups]
    assert.equal(groups.length,3)
    for(const group of groups)group.computeBoneTexture()
    for(const seat of seats.slice(1))seat.online=false
    stage.population();frame()
    assert.equal(stage.peerSkins.groups.size,0)
    assert.equal(stage.waiting.size,0)
    assert.equal(stage.remotes.size,0)
    assert.equal(scene.children.length,0)
    for(const group of groups)assert.equal(group.boneTexture,null)
    if(j<3){
      for(const seat of seats.slice(1))seat.online=true
      join()
    }
  }
})
