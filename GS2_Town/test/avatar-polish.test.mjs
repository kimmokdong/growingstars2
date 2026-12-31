import assert from 'node:assert/strict'
import test from 'node:test'
import {Matrix4,Vector3} from 'three'
import {shell} from './avatar-fit.mjs'
import {createAvatar} from '../src/avatar/model.ts'
import {cards,idle,defaultLook,skinTone} from '../src/avatar/options.ts'
import {HAIR,INK,EYE,SKIN} from '../src/avatar/shape.ts'

// 정면에서 이마 앞쪽에 있는 모든 삼각형의 아래 윤곽을 0.001 간격으로 잰다.
// 셰이더로 희미해지는 끝까지 포함한다. Z 0.56은 눈꼬리보다 뒤여서 귀 앞의 머리만 제외된다.
const column=x=>x*1000+560
function fringe(mesh){
  const {position:p,skinIndex:b,finishType:f}=mesh.geometry.attributes
  const head=mesh.skeleton.bones.findIndex(bone=>bone.name==='머리')
  const edge=new Float32Array(1121).fill(Infinity),index=mesh.geometry.index
  for(let k=0;k<index.count;k+=3){
    const i=index.getX(k)
    if(b.getX(i)!==head||f.getX(i)!==HAIR)continue
    for(let j=0;j<3;j++){
      const u=index.getX(k+j),v=index.getX(k+(j+1)%3)
      const z0=p.getZ(u),z1=p.getZ(v)
      if(Math.max(z0,z1)<.56)continue
      const x0=column(p.getX(u)),x1=column(p.getX(v))
      const lo=Math.max(0,Math.round(Math.min(x0,x1))),hi=Math.min(1120,Math.round(Math.max(x0,x1)))
      const y0=p.getY(u),y1=p.getY(v)
      for(let x=lo;x<=hi;x++){
        const t=x1===x0?Number(y1<y0):Math.max(0,Math.min(1,(x-x0)/(x1-x0)))
        if(z0+(z1-z0)*t>=.56)edge[x]=Math.min(edge[x],y0+(y1-y0)*t)
      }
    }
  }
  return edge
}

// 한 다발 양옆까지 직선을 맞춘다. 빗어 넘긴 방향이 꺾여도 반대편 길이에 끌리지 않는다.
function fringeDrop(edge,left,right){
  const line=edge.slice(column(left),column(right)+1)
  const radius=190
  let drop=0
  for(const [i,height] of line.entries()){
    let weight=0,x=0,y=0,xx=0,xy=0
    for(let j=Math.max(0,i-radius);j<=Math.min(line.length-1,i+radius);j++){
      const dx=(j-i)/radius,w=1-dx*dx
      weight+=w
      x+=w*dx
      y+=w*line[j]
      xx+=w*dx*dx
      xy+=w*dx*line[j]
    }
    const fit=(y*xx-x*xy)/(weight*xx-x*x)
    drop=Math.max(drop,fit-height)
  }
  return drop
}

test('앞머리 한 다발이 이마의 완만한 끝선보다 0.026 넘게 길지 않다',t=>{
  const failures=[]
  for(const hair of [0,1,2,3,4,6,9,13,15]){
    // 포근한 앞머리와 물결 단발은 가르마 양옆을 따로 잰다.
    const part=hair===1?.018:hair===9?.22:null
    const spans=part===null?[[-.52,.52]]:[[-.52,part],[part,.52]]
    const drops=[]
    for(const mode of [{studio:true},{},{lite:true}]){
      const a=createAvatar({...defaultLook(),hair},mode)
      const edge=fringe(a.root.children[0])
      a.dispose()
      const drop=Math.max(...spans.map(([l,r])=>fringeDrop(edge,l,r)))
      if(!(drop<=.026))failures.push({hair,mode,drop})
      drops.push(drop.toFixed(4))
    }
    t.diagnostic(`머리 ${hair} · 확대/플레이/교실 최대 돌출 ${drops.join('/')}`)
  }
  assert.deepEqual(failures,[])
})

test('앞머리에 서로 떨어진 가는 끝이 남고 두 숏컷의 기울기가 반대다',()=>{
  for(const mode of [{studio:true},{},{lite:true}]){
    for(const hair of [0,1,2,3,4,6,9,13,15]){
      const a=createAvatar({...defaultLook(),hair},mode)
      const edge=fringe(a.root.children[0])
      a.dispose()
      // 좁은 구간에서 양쪽으로 0.006 이상 벌어진 끝을 한 번씩만 센다.
      if(!mode.lite){
        let tips=0
        for(let i=column(-.48);i<=column(.48);i++){
          if(edge[i]>Math.min(...edge.subarray(i-6,i+7)))continue
          const left=Math.max(...edge.subarray(i-24,i)),right=Math.max(...edge.subarray(i+1,i+25))
          if(Math.min(left,right)-edge[i]<.006)continue
          tips++
          i+=13
        }
        assert.ok(tips>=5,JSON.stringify({hair,mode,tips}))
      }
      if(hair===0||hair===13){
        const mean=x=>edge.subarray(column(x)-60,column(x)+61).reduce((sum,y)=>sum+y,0)/121
        const rise=mean(.22)-mean(-.22)
        assert.ok(hair===13?rise>.025:rise<-.025,JSON.stringify({hair,mode,rise}))
      }
    }
  }
})

// 눈은 흰자까지 포함한 위쪽 경계 전체, 눈썹은 굵기와 무관하게 중심선을 좌우 각각 재표본화한다.
function contours(mesh){
  const {position:p,finishType:f,brush}=mesh.geometry.attributes
  const eyes=[[],[]],arches=[[],[]],upper=[[],[]]
  for(let i=0;i<p.count;i++){
    const side=Number(p.getX(i)>0)
    if(f.getX(i)===EYE&&brush.getW(i)===1)eyes[side].push(i)
    if(f.getX(i)!==INK||brush.getZ(i)!==1)continue
    if(brush.getY(i)===0)arches[side].push(i)
    if(brush.getY(i)===1)upper[side].push(i)
  }
  function outline(indices,top=indices){
    const points=[]
    const y=j=>(p.getY(indices[j])+p.getY(top[j]))*.5
    for(let j=0;j<indices.length-1;j++){
      const a=indices[j],b=indices[j+1]
      const x0=column(p.getX(a)),x1=column(p.getX(b))
      const y0=y(j),y1=y(j+1)
      for(let x=Math.round(x0);x<Math.round(x1);x++)points.push([x,y0+(y1-y0)*(x-x0)/(x1-x0)])
    }
    assert.ok(points.length>350)
    return points
  }
  return ()=>[eyes.map(row=>outline(row)),arches.map((row,s)=>outline(row,upper[s]))]
}

test('앞머리가 모든 표정에서 양쪽 눈을 완전히 비우고 각 눈썹 중심선의 55% 이상을 남긴다',t=>{
  assert.equal(skinTone,'#ffc79f')
  let closest=Infinity,least=1,poses=0
  for(const mode of [{studio:true},{},{lite:true}]){
    const cuts=cards.hair.map((_,hair)=>{
      const a=createAvatar({...defaultLook(),hair},mode)
      const edge=fringe(a.root.children[0])
      // 양쪽 눈썹 안쪽과 미간에 걸친 x=-0.448~0.448을 본다. 앞머리는 가장 긴 한 올만
      // 내려오면 통과할 수 없게 5% 지점과 중앙값을 함께 제한한다. 단위는 머리 높이다.
      const center=edge.slice(column(-.448),column(.448)+1).sort()
      const low=center[Math.floor(.05*center.length)],median=center[Math.floor(.5*center.length)]
      const bangs=[0,1,2,3,4,6,9,13,15].includes(hair)
      const range=bangs?low<.48&&median<.54:median<.67
      assert.ok(range,JSON.stringify({mode,hair,low,median}))
      a.dispose()
      return edge
    })
    // 눈과 눈썹은 서로의 설정을 읽지 않는다. 각각의 전 종류를 같은 앞머리 윤곽에 대조한다.
    for(const type of cards.type.keys())for(const face of cards.face.keys()){
      for(let i=0;i<Math.max(cards.eyes.length,cards.brows.length);i++){
        const eyes=i%cards.eyes.length,brows=i%cards.brows.length
        const a=createAvatar({...defaultLook(type),face,brows,eyes},mode)
        const measure=contours(a.root.children[0])
        for(const expression of ['neutral','focus','joy','smile']){
          a.pose({...idle,expression})
          const [lids,arches]=measure()
          for(const [hair,edge] of cuts.entries())for(const side of [0,1]){
            let gap=Infinity,visible=0
            for(const [x,y] of lids[side])gap=Math.min(gap,edge[x]-y)
            for(const [x,y] of arches[side])if(edge[x]>y)visible++
            const fraction=visible/arches[side].length
            // 정면 눈동자와 흰자 위로 머리 높이의 0.2% 이상 여유, 눈썹은 한쪽씩 55% 이상.
            assert.ok(Number.isFinite(gap)&&gap>=.002&&fraction>=.55,
              JSON.stringify({mode,type,face,eyes,brows,hair,expression,side,gap,fraction}))
            closest=Math.min(gap,closest)
            least=Math.min(fraction,least)
            poses++
          }
        }
        a.dispose()
      }
    }
  }
  t.diagnostic(`좌우 ${poses}건 중 눈 위 최소 여유 ${(closest*100).toFixed(2)}%, 눈썹 최소 노출 ${(least*100).toFixed(1)}%`)
})
test('16종 머리의 앞뒤 깊이와 모발 진행 방향이 정밀도별로 유지되고 염색해도 가닥이 바뀌지 않음',t=>{
  const ratios=[]
  for(const hair of cards.hair.keys()){
    const depth=[]
    for(const mode of [{studio:true},{},{lite:true}]){
      const look={...defaultLook(hair%2),hair}
      const a=createAvatar(look,mode)
      const m=a.root.children[0],head=m.skeleton.bones.findIndex(o=>o.name==='머리')
      const {position:p,brush,finishType:f,skinIndex:b,hairFlow:q}=m.geometry.attributes
      const scale=m.skeleton.bones[head].scale
      let front=0,rear=0,nose=0,back=0,brim=0
      assert.equal(q.normalized,true)
      for(let i=0;i<p.count;i++){
        if(f.getX(i)===SKIN&&b.getX(i)===head)nose=Math.max(nose,p.getZ(i))
        if(f.getX(i)!==HAIR)continue
        if(brush.getZ(i)>0){
          const len=Math.hypot(q.getX(i),q.getY(i),q.getZ(i))
          assert.ok(Math.abs(len-1)<.01)
        }
        // 묶음과 긴 머리, 정수리 위 장식은 제외하고 실제 두상에 붙은 모발을 잰다.
        if(b.getX(i)!==head)continue
        if(Math.abs(p.getX(i))<.48&&p.getY(i)<.79)brim=Math.max(brim,p.getZ(i))
        if(p.getY(i)<.835)back=Math.max(back,-p.getZ(i))
        if(brush.getZ(i)<3)continue
        if(p.getZ(i)>.41)front++
        if(p.getZ(i)<-.23)rear++
      }
      const ratio=(nose+back)*scale.z/scale.y
      // 앞머리가 모자챙처럼 솟지 않게 이마 중앙과 옆머리로 넘어가는 영역을 함께 확인한다.
      assert.ok(brim>.7&&brim<.965,JSON.stringify({hair,mode,brim}))
      assert.ok(ratio>.79&&ratio<.945,JSON.stringify({hair,mode,ratio}))
      depth.push(ratio)
      if(mode.lite)assert.equal(front+rear,0)
      else assert.ok(front>0&&rear>0)
      if(mode.studio){
        ratios.push(ratio)
        const dyed=createAvatar({...look,hairColor:256+0xac815b},mode)
        const other=dyed.root.children[0].geometry.attributes
        for(const key of ['position','hairFlow','brush'])assert.deepEqual(other[key].array,m.geometry.attributes[key].array)
        dyed.dispose()
      }
      a.dispose()
    }
    assert.ok(Math.max(...depth)-Math.min(...depth)<.05,JSON.stringify({hair,depth}))
  }
  t.diagnostic('확대 모델의 머리 높이 대비 앞뒤 길이 '+Math.min(...ratios).toFixed(3)+'~'+Math.max(...ratios).toFixed(3))
})

test('편집기 정면에서는 큰 가방을 메고 숨을 쉴 때도 묶음머리가 정수리 위로 튀어나오지 않는다',t=>{
  // 편집기 얼굴 확대와 차림 전신은 내려다보는 각도가 다르다. 두 화면에서 잔가닥까지 비교한다.
  const point=new Vector3()
  let margin=Infinity
  for(const [pitch,topId] of [[.036,0],[.144,2]])for(const bag of cards.bag.keys()){
    const c=Math.cos(pitch),s=Math.sin(pitch)
    const actor=createAvatar({...defaultLook(1),hair:4,bag,top:topId},{studio:true})
    const m=actor.root.children[0],bones=m.skeleton.bones
    const {position:p,skinIndex:b,finishType:f}=m.geometry.attributes
    const hair=Array.from({length:p.count},(_,i)=>i).filter(i=>f.getX(i)===HAIR)
    const head=hair.filter(i=>bones[b.getX(i)].name==='머리')
    const tail=hair.filter(i=>bones[b.getX(i)].name==='묶음머리')
    const top=indices=>{
      let y=-Infinity
      for(const i of indices){
        m.applyBoneTransform(i,point.fromBufferAttribute(p,i)).applyMatrix4(m.matrixWorld)
        y=Math.max(y,c*point.y-s*point.z)
      }
      return y
    }
    for(let frame=0;frame<100;frame++){
      actor.pose({...idle,time:frame*.193,armed:topId===2})
      actor.root.updateMatrixWorld(true)
      const gap=top(head)-top(tail)
      assert.ok(Number.isFinite(gap)&&gap>0,JSON.stringify({pitch,bag,frame,gap}))
      margin=Math.min(margin,gap)
    }
    actor.dispose()
  }
  t.diagnostic(`정면에서 정수리와 꼬리 최고점 사이 최소 ${(1000*margin).toFixed(1)}mm`)
})

test('긴 생머리는 뿌리와 어깨, 머리끝을 연결하고 가방에 따라 아래쪽만 움직인다',()=>{
  for(const mode of [{studio:true},{},{lite:true}]){
    const actor=createAvatar({...defaultLook(1),hair:5,top:8,bottom:2,bag:3},mode)
    const m=actor.root.children[0],bones=m.skeleton.bones
    const head=bones.findIndex(b=>b.name==='머리'),layer=bones.findIndex(b=>b.name==='목선'),ends=bones.findIndex(b=>b.name==='긴 머리')
    const {position:p,skinIndex:b,skinWeight:w,finishType:f}=m.geometry.attributes
    const roots=[],shoulders=[],tips=[],blend=[],sway=[]
    assert.ok(bones.length<32)
    for(let i=0;i<p.count;i++)if(f.getX(i)===HAIR&&(b.getX(i)===layer||b.getX(i)===ends)){
      const upper=b.getX(i)===layer
      assert.equal(b.getY(i),upper?head:layer)
      assert.ok(Math.abs(w.getX(i)+w.getY(i)-1)<1e-6)
      assert.ok(w.getX(i)>=0&&w.getY(i)>=0)
      if(upper){
        if(w.getY(i)===1)roots.push(i)
        else if(w.getX(i)===1)shoulders.push(i)
        else blend.push(i)
      }else if(w.getX(i)===1)tips.push(i)
      else sway.push(i)
    }
    assert.ok(roots.length&&shoulders.length&&tips.length&&blend.length&&sway.length)
    const v=new Vector3(),origin=new Vector3()
    for(const pose of [{},{greeting:'thanks',phase:.5},{action:'run',phase:.37,move:1},{action:'sit'}]){
      actor.pose({...idle,...pose})
      actor.root.updateMatrixWorld(true)
      for(const [indices,joint] of [[roots,head],[shoulders,layer],[tips,ends]])for(const i of indices){
        origin.fromBufferAttribute(p,i)
        m.applyBoneTransform(i,v.copy(origin))
        assert.ok(v.distanceTo(origin.applyMatrix4(bones[joint].matrixWorld))<1e-5)
      }
    }
    actor.dispose()
  }
})

test('긴 생머리가 망토처럼 뜨지 않고 걷거나 앉을 때 등 또는 가방 가까이에 남는다',t=>{
  const poses=[{}, {action:'walk',phase:.43,time:.357,move:1}, {action:'run',phase:.71,move:1}, {action:'sit'}]
  const v=new Vector3(),local=new Vector3(),spine=new Matrix4(),gear=new Matrix4()
  let worstBack=0,worstPack=0,worstHood=0,lift=0
  for(const mode of [{studio:true},{},{lite:true}])for(const top of [0,1])for(const bag of cards.bag.keys()){
    const a=createAvatar({...defaultLook(),hair:5,top,bag},mode)
    const m=a.root.children[0],back=shell(m,a.root.getObjectByName('상체')),pack=shell(m,a.root.getObjectByName('책가방'))
    const {position:p,finishType:f,skinIndex:b}=m.geometry.attributes
    const ends=[],rim=[],hood=top===0
    for(let i=0;i<p.count;i++){
      if(f.getX(i)===HAIR&&p.getY(i)<.14&&p.getZ(i)<-.35&&Math.abs(p.getX(i))<.77)ends.push({i,z:0})
      // 안에 넣은 머리는 외부 덮개와의 부호 있는 깊이로 거리를 구할 수 없다.
      // 후드 안쪽 테두리와 배낭 윗단의 실제 정점을 사용한다.
      if(m.skeleton.bones[b.getX(i)]!==(hood?back:pack).bone)continue
      if(hood?p.getY(i)>.455&&p.getZ(i)<-.085:p.getY(i)>-.05)rim.push(new Vector3().fromBufferAttribute(p,i))
    }
    for(const pose of poses){
      a.pose({...idle,...pose})
      a.root.updateMatrixWorld(true)
      const seated=pose.action==='sit',bare=!hood&&(seated||bag===3)
      spine.copy(back.bone.matrixWorld).invert().multiply(m.matrixWorld)
      gear.copy(pack.bone.matrixWorld).invert().multiply(m.matrixWorld)
      let gap=Infinity
      for(const tip of ends){
        m.applyBoneTransform(tip.i,v.fromBufferAttribute(p,tip.i))
        local.copy(v).applyMatrix4(spine)
        if(!pose.action)tip.z=local.z
        else if(!seated)lift=Math.max(lift,Math.abs(local.z-tip.z))
        if(bare){
          if(local.y<=.17||local.y>=.3||Math.abs(local.x)>=.067)continue
          const distance=back.clearance(local)
          if(distance>=0)gap=Math.min(gap,distance)
        }else{
          if(hood?local.y>.51:local.y>.425)continue
          const end=hood?local:v.applyMatrix4(gear)
          for(const point of rim)gap=Math.min(gap,point.distanceTo(end))
        }
      }
      // 관통은 avatar-combinations에서 전부 검사한다. 여기서는 가장 가까운 지점까지도
      // 5cm(가방은 6cm) 이상 떨어지거나, 보행 때문에 2cm 넘게 들리면 실패한다.
      assert.ok(gap<(bare||hood?.05:.06),JSON.stringify({mode,top,bag,pose,gap}))
      if(hood)worstHood=Math.max(worstHood,gap)
      else if(bare)worstBack=Math.max(worstBack,gap)
      else worstPack=Math.max(worstPack,gap)
    }
    a.dispose()
  }
  assert.ok(lift<=.02)
  t.diagnostic(`최근접 간격의 최댓값은 등 ${(worstBack*100).toFixed(1)}cm, 후드 ${(worstHood*100).toFixed(1)}cm, 가방 ${(worstPack*100).toFixed(1)}cm, 보행 시 앞뒤 이동 ${(lift*100).toFixed(1)}cm`)
})
