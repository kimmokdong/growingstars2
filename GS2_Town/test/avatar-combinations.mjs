// 실행 방법: GS2_Town에서 node test/avatar-combinations.mjs
import {Vector3} from 'three'
import assert from 'node:assert/strict'
import {probe} from './avatar-fit.mjs'
import {cards,defaultLook,idle} from '../src/avatar/options.ts'
import {createAvatar} from '../src/avatar/model.ts'
import {HARD} from '../src/avatar/shape.ts'

const actions=['idle','walk','run','sit','gather','attack','dodge','skill','hurt','happy','tool','dig','pick','pierce']
const poses=actions.flatMap(action=>[0,.11,.21,.33,.43,.53,.71,.85,1].map((phase,i)=>({
  ...idle,action,phase,time:phase*5.72,move:1,combo:i%2,armed:['attack','dodge','skill','pierce'].includes(action),
  tool:action==='dig'?'finder':undefined
})))
for(const photo of ['smile','wave','cheer','hello'])poses.push({...idle,photo,time:1})
for(const greeting of ['wave','cheer','thanks'])for(const action of ['sit','idle'])poses.push({...idle,action,greeting,phase:.5})
for(const [cast,flick,pull] of [[1,0,0],[0,1,0],[0,0,1]])poses.push({...idle,fishing:{cast,flick,pull,power:.5,reel:.5,dip:0}})
// 가방이 높아지는 순간과 머리끝이 내려오는 순간을 서로 다른 주기로 겹쳐 본다.
for(let i=0;i<17;i++)poses.push({...idle,action:'walk',phase:i/16,time:i*.731,move:1,armed:true})
// 가방을 벗고 걸을 때 포니테일 안쪽과 후드가 맞닿던 시점도 재현한다.
poses.push({...idle,action:'walk',phase:.43,time:.43*4.869,move:1,armed:true})
const ids=key=>[...cards[key].keys()]
const issues=new Map()
let sampled=0
function record(key,detail){
  if(!issues.has(key))issues.set(key,{count:0,detail})
  issues.get(key).count++
}
function sample(look,mode,make,motion){
  const actor=createAvatar({...defaultLook(),...look},mode)
  const mesh=actor.root.children[0],check=make(mesh,actor)
  const triangles=mesh.geometry.index.count/3
  try{
    for(const p of motion){
      actor.pose(p)
      actor.root.updateMatrixWorld(true)
      sampled++
      check(p)
    }
    return triangles
  }finally{actor.dispose()}
}
function shoesCheck(mesh,shoes){
  const {position:p,skinIndex:b,finishType:f}=mesh.geometry.attributes
  const sole=[],v=new Vector3()
  // 같은 종아리 위의 두 단면이 신발목보다 아래에서 밖으로 새지 않는지 본다.
  for(let i=0;i<p.count;i++){
    const bone=mesh.skeleton.bones[b.getX(i)]
    if(['운동화','허벅지','종아리'].includes(bone.name))sole.push([bone,i])
    if(bone.name!=='종아리'||f.getX(i)===HARD)continue
    const h=p.getY(i)-bone.getObjectByName('운동화').position.y
    const cuff=[.041,.087,.041,.142][shoes]
    if(h<cuff-.001){
      const radius=Math.hypot(p.getX(i),p.getZ(i))
      if(h<cuff-.026||radius>(shoes===3?.071:.061))record('신발목',{shoes,h,radius})
    }
  }
  return pose=>{
    for(const [bone,i] of sole){
      const y=v.fromBufferAttribute(p,i).applyMatrix4(bone.matrixWorld).y
      if(y<-.0001){record('지면 '+bone.name,{shoes,y,action:pose.action,phase:pose.phase});break}
    }
  }
}
// 깊게 숙인 발목은 최대 굴곡 직전에 바짓단이 땅에 닿을 수 있다.
const feetPoses=poses.concat(Array.from({length:201},(_,i)=>({
  ...idle,action:'pierce',phase:i/200,move:1,armed:true
})))
for(const mode of [{studio:true},{},{lite:true}]){
  // 머리와 가방 / 가방과 상의 / 하의와 신발 / 손과 도구로 나누어 실제 착장과 동작을 검사한다.
  // 장착에 따라 달라지는 머리와 가방, 바짓단과 신발은 반드시 같은 모델에서 생성한다.
  const base=defaultLook(),cost=new Map()
  const check=(look,key,filter)=>{
    const inspect=(mesh,actor)=>{
      if(filter==='feet')return shoesCheck(mesh,look.shoes)
      if(filter==='tool'){
        const hand=actor.root.getObjectByName('손'),grip=actor.root.getObjectByName('도구 손잡이')
        const a=new Vector3(),b=new Vector3()
        return pose=>{
          if(hand.getWorldPosition(a).distanceTo(grip.getWorldPosition(b))>1e-6)record('손잡이',{pose,look})
        }
      }
      const test=probe(mesh,look.hair===6,look.bag===4)
      return pose=>{
        const hit=test(pose.action==='happy')
        if(hit)record([mode.studio?'확대':mode.lite?'저사양':'본편',hit.from,hit.to,look.hair,look.bag].join(' '),{look,action:pose.action,phase:pose.phase,hit})
      }
    }
    const tri=sample(look,mode,inspect,filter==='feet'?feetPoses:poses)
    cost.set(key,tri)
  }
  for(const hair of ids('hair'))for(const bag of ids('bag'))check({hair,bag},'h'+hair+bag)
  // 단발과 긴 머리의 끝은 상의의 목선과 가방에 동시에 닿을 수 있다. 기본 후드티는 위에서 확인했다.
  for(const hair of [3,5,9])for(const top of ids('top').slice(1))for(const bag of ids('bag')){
    check({hair,top,bag},'l'+hair+'-'+top+'-'+bag)
  }
  // 가방에 따라 묶음머리의 각도가 달라지므로 상의별 뒤판도 함께 검사한다.
  for(const top of ids('top').slice(1))for(const bag of ids('bag'))check({hair:4,top,bag},'p'+top+'-'+bag)
  for(const top of ids('top'))for(const bag of ids('bag'))check({top,bag,hair:0},'t'+top+'-'+bag)
  for(const bottom of ids('bottom'))for(const shoes of ids('shoes'))check({bottom,shoes},'s'+bottom+shoes,'feet')
  for(const weapon of ids('weapon'))check({weapon},'w'+weapon,'tool')
  let count=0,peak=0,peakAlt=0
  const min=cost.get('w0')
  for(const hair of ids('hair'))for(const top of ids('top'))for(const bag of ids('bag'))
    for(const bottom of ids('bottom'))for(const shoes of ids('shoes'))for(const weapon of ids('weapon')){
      // 세 묶음에서 기준 착장과 공통인 부품을 빼고 해당 조합의 전체 면수를 재구성한다.
      // 긴 머리는 후드와 배낭 안에 가려질 면을 줄여 앞 가닥에 쓴다. 착장별 실제 면수를 쓴다.
      const worn=cost.get(hair===4?'p'+top+'-'+bag:'l'+hair+'-'+top+'-'+bag)
      const n=(worn??(cost.get('h'+hair+bag)+cost.get('t'+top+'-'+bag)-cost.get('h0'+bag)))
        +cost.get('s'+bottom+shoes)+cost.get('w'+weapon)-2*min
      assert.ok(n>0&&n<(mode.studio?54000:mode.lite?5400:21500))
      if(n>peak){
        const actor=createAvatar({...base,hair,top,bag,bottom,shoes,weapon},mode)
        assert.equal(n,actor.root.children[0].geometry.index.count/3)
        actor.dispose()
        // 확대 화면의 속눈썹 수가 다른 유형도 같은 예산 안에서 그려야 한다.
        const alt=createAvatar({...base,type:1,hair,top,bag,bottom,shoes,weapon},mode)
        peakAlt=Math.max(peakAlt,alt.root.children[0].geometry.index.count/3)
        assert.ok(peakAlt<(mode.studio?54000:mode.lite?5400:21500))
        assert.ok(alt.root.children[0].skeleton.bones.length<32)
        alt.dispose()
        peak=n
      }
      count++
    }
  console.log(mode.studio?'확대':mode.lite?'저사양':'본편',{count,peak,peakAlt,sampled})
}
console.log('동작',actions.length,'자세',poses.length,'누적 착장별 표본',sampled,'문제 그룹',issues.size)
for(const [key,{count,detail}] of [...issues].slice(0,32))console.log(key,count,JSON.stringify(detail))
if(issues.size)process.exitCode=1
