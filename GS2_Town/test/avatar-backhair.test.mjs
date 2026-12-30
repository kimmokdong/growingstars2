import test from 'node:test'
import assert from 'node:assert/strict'
import {createAvatar} from '../src/avatar/model.ts'
import {defaultLook,cards,idle} from '../src/avatar/options.ts'
import {Matrix4,Vector3} from 'three'
import {HAIR,SKIN} from '../src/avatar/shape.ts'
import {probe} from './avatar-fit.mjs'

// 두상과 옷깃은 중립 좌표계가 같다. 옆에서 보이는 모든 모발 삼각형의 변을
// 1mm 간격의 수평선과 교차시켜 정수리부터 어깨까지 가장 먼 후면을 구한다.
function outline(m){
  const {position:p,finishType:f}=m.geometry.attributes
  const head=m.skeleton.bones.find(o=>o.name==='머리')
  const height=head.scale.y*1000,offset=Math.round(head.position.y*1000)
  const ix=m.geometry.index
  const depth=new Float64Array(1001)
  for(let j=0;j<ix.count;j+=3){
    if(f.getX(ix.getX(j))!==HAIR)continue
    for(let k=0;k<3;k++){
      let a=ix.getX(j+k),c=ix.getX(j+(k+1)%3)
      if(p.getY(a)>p.getY(c))[a,c]=[c,a]
      const lo=p.getY(a)*height+offset,hi=p.getY(c)*height+offset
      if(hi===lo)continue
      for(let y=Math.ceil(lo);y<=hi;y++){
        const z=(p.getZ(a)+(p.getZ(c)-p.getZ(a))*(y-lo)/(hi-lo))*(-head.scale.z*1000)-head.position.z*1000
        if(z>depth[y]){depth[y]=z}
      }
    }
  }
  return depth
}

const modes=[{studio:true},{},{lite:true}]

// 실제 관절 변환을 적용한 뒤 상체 좌표계로 투영한다. 뿌리는 고개를 따라
// 움직이고 끝은 가방을 따라가므로 두 뼈를 함께 쓰는 정점도 따로 변환한다.
function posedOutline(m,hair,top){
  const {position:p,finishType:f}=m.geometry.attributes,ix=m.geometry.index
  const spine=m.skeleton.bones.find(o=>o.name==='상체')
  const head=m.skeleton.bones.find(o=>o.name==='머리')
  const v=new Vector3(),inv=new Matrix4(),indices=[],edges=[],hem=[]
  const h=new Float64Array(p.count),z=new Float64Array(p.count)
  for(let i=0;i<p.count;i++)if(f.getX(i)===HAIR){
    indices.push(i)
    // 뒤 중심 4cm 안에서 겉머리와 안감이 만나는 실제 끝을 잡는다.
    const brush=m.geometry.attributes.brush
    if(hair!==5&&brush.getW(i)===-.75&&brush.getY(i)>.11&&Math.abs(p.getX(i))<.12&&p.getZ(i)<-.46)hem.push(i)
  }
  if(hair!==5)assert.ok(hem.length)
  for(let i=0;i<ix.count;i+=3){
    if(f.getX(ix.getX(i))!==HAIR)continue
    for(let j=0;j<3;j++){
      const a=ix.getX(i+j),b=ix.getX(i+(j+1)%3)
      if(a!==b)edges.push(a,b)
    }
  }
  return ()=>{
    inv.copy(spine.matrixWorld).invert().multiply(m.matrixWorld)
    for(const i of indices){
      m.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(inv)
      h[i]=1000*v.y;z[i]=-1000*v.z
    }
    const depth=new Float64Array(950)
    for(let i=0;i<edges.length;i+=2){
      let a=edges[i],b=edges[i+1]
      if(h[b]<h[a])[a,b]=[b,a]
      if(h[a]===h[b]||h[b]<380||z[a]<0&&z[b]<0)continue
      const slope=(z[b]-z[a])/(h[b]-h[a])
      for(let j=Math.max(380,Math.ceil(h[a]));j<=h[b];j++){
        const d=z[a]+(j-h[a])*slope
        if(d>depth[j])depth[j]=d
      }
    }
    // 위쪽 끝은 고개의 회전과 함께 움직이는 후두부의 기준점이다.
    const end=Math.floor(v.set(0,.756,-.59).applyMatrix4(head.matrix).y*1000)
    const arc=new Float64Array(950)
    for(let i=381;i<=end+20;i++)arc[i]=arc[i-1]+Math.hypot(1,depth[i]-depth[i-1])
    let worst=0,at=0
    // 단발의 길이가 달라져 머리 높이의 고정 비율 대신 포즈를 적용한 뒤쪽 밑선부터 잰다.
    // 후드에 넣은 머리는 후드 윗단(약 52.5cm)까지 재고 등까지 풀린 머리는 기존 구간을 유지한다.
    const floor=hair===5?(top===0?525:390):Math.ceil(Math.min(...hem.map(i=>h[i])))
    const start=hair===5&&top!==0?410:floor+20
    assert.ok(start<end-70)
    for(let y=start;y<=end;y++){
      assert.ok(depth[y]>0&&Number.isFinite(depth[y]))
      // 윤곽 위 양쪽 20mm 지점의 현까지 수직거리를 구한다. 기울어진 부분도
      // 같은 길이의 호와 같은 3.2mm 허용치로 비교하며 오목한 쪽만 양수다.
      let a=y,b=y
      while(arc[y]-arc[a]<20)a--
      while(arc[b]-arc[y]<20)b++
      const t=(arc[y]-20-arc[a])/(arc[a+1]-arc[a]),s=(arc[b]-arc[y]-20)/(arc[b]-arc[b-1])
      const la=a+t,lb=b-s,za=depth[a]+t*(depth[a+1]-depth[a]),zb=depth[b]+s*(depth[b-1]-depth[b])
      const d=((za-depth[y])*(lb-y)+(zb-depth[y])*(y-la))/Math.hypot(lb-la,zb-za)
      assert.ok(Number.isFinite(d))
      if(d>worst){worst=d;at=y}
    }
    return {worst,at,depth,end}
  }
}
const steps=[{},{greeting:'thanks',phase:.52},{action:'walk',phase:.47,move:0},
  ...['walk','run'].flatMap(action=>[.04,.24,.48,.72,.94].map(phase=>({action,phase,move:1}))),{action:'sit'}]

function visit(options,check){
  for(const type of [0,1])for(const mode of modes)for(const hair of options.hair)
    for(const top of options.top)for(const bag of options.bag){
      const a=createAvatar({...defaultLook(type),type,hair,top,bag},mode)
      try{check(a,{type,mode,hair,top,bag})}finally{a.dispose()}
    }
}
const outfits={hair:[3,5,9],top:[...cards.top.keys()],bag:[...cards.bag.keys()]}
function poseAt(a,pose){
  a.pose({...idle,time:1.4,...pose})
  a.root.updateMatrixWorld(true)
}
test('단발과 생머리의 움직인 옆선은 4cm 호 안에서 3.2mm 이상 꺾이지 않는다',t=>{
  const byHair={}
  visit(outfits,(a,look)=>{
    const measure=posedOutline(a.root.children[0],look.hair,look.top)
    const row=byHair[look.hair]??={count:0,failed:0,max:0}
    for(const pose of steps){
      poseAt(a,pose)
      const {worst,at}=measure()
      if(worst>row.max)Object.assign(row,{max:worst,issue:{...look,pose,at}})
      if(worst>=3.2)row.failed++
      row.count++
    }
  })
  t.diagnostic(JSON.stringify(byHair))
  for(const row of Object.values(byHair))assert.equal(row.failed,0)
})

test('서 있을 때 생머리 등판은 수직에서 15도 이내이고 뒤통수보다 15mm 넘게 나오지 않는다',t=>{
  let count=0,failed=0,angle=0,over=0,issue
  visit({...outfits,hair:[5]},(a,look)=>{
    poseAt(a,{})
    const {depth}=posedOutline(a.root.children[0],5,look.top)()
    const bottom=look.top===0?530:465
    const skull=Math.max(...depth.slice(620,750))
    // 몸이 기울어진 상태라 실제 수직선 기준으로 뒤통수에서 옷깃까지의 방향을 잰다.
    // 본편·저사양은 서 있을 때도 고개를 들기 때문에 상체 축은 수직선과 다르다.
    const spine=a.root.getObjectByName('상체')
    const world=i=>spine.localToWorld(new Vector3(0,i*.001,-depth[i]*.001))
    const delta=world(620).sub(world(bottom))
    let tilt=Math.atan2(Math.abs(delta.z),delta.y)*180/Math.PI
    // 정지 두상에서 양방향 6cm 구간 검사도 유지한다. 동작 시 아래로 갈수록
    // 뒤로 벌어지는 구간은 전체 기울기와 무관하게 따로 제한한다.
    const rest=outline(a.root.children[0])
    for(let i=bottom;i<=560;i++){
      const d=world(i+60).sub(world(i))
      tilt=Math.max(tilt,Math.atan(Math.abs(rest[i]-rest[i+60])/60)*180/Math.PI,
        Math.atan2(d.z,d.y)*180/Math.PI)
    }
    const gap=Math.max(Math.max(...depth.slice(bottom,620))-skull,
      Math.max(...rest.slice(bottom,620))-Math.max(...rest.slice(620,750)))
    if(tilt>angle)issue=look
    angle=Math.max(angle,tilt);over=Math.max(over,gap)
    if(gap>15||tilt>15)failed++
    count++
  })
  t.diagnostic(JSON.stringify({count,failed,angle,over,issue}))
  assert.equal(failed,0)
})

// 머리 좌표에서 뒤통수 표면의 표본마다 양쪽 옆·뒤 45도·뒤로 평행 광선을 쏜다.
// 정지 때 모발로 가렸던 실제 두피가 동작 중 노출되는지 검사한다.
// 귀·목 아래와 얼굴은 빼고, 저사양의 성긴 정점 사이에는 삼각형 중심도 넣는다.
function scalp(m){
  const {position:p,skinIndex:b,finishType:f}=m.geometry.attributes
  const head=m.skeleton.bones.find(o=>o.name==='머리'),bone=m.skeleton.bones.indexOf(head)
  const ix=m.geometry.index.array,tris=[],skin=[],locks=new Set()
  const v=new Vector3(),inv=new Matrix4()
  const add=(x,y,z)=>{if(y>.22&&z<-.14)skin.push([x,y,z])}
  for(let i=0;i<p.count;i++)if(f.getX(i)===SKIN&&b.getX(i)===bone)add(p.getX(i),p.getY(i),p.getZ(i))
  for(let j=0;j<ix.length;j+=3){
    const a=ix[j],d=ix[j+1],c=ix[j+2]
    if(f.getX(a)===SKIN&&b.getX(a)===bone){
      add((p.getX(a)+p.getX(d)+p.getX(c))/3,(p.getY(a)+p.getY(d)+p.getY(c))/3,(p.getZ(a)+p.getZ(d)+p.getZ(c))/3)
    }
    if(f.getX(a)!==HAIR||Math.max(p.getY(a),p.getY(d),p.getY(c))<.03)continue
    tris.push(a,d,c);locks.add(a);locks.add(d);locks.add(c)
  }
  assert.ok(skin.length>0)
  const x=new Float64Array(p.count),y=x.slice(),z=x.slice(),u=x.slice(),w=x.slice()
  const sorted=skin.sort((a,b)=>a[1]-b[1])
  const rays=[0,45,-45,90,-90].map(deg=>{
    const cos=Math.cos(deg*Math.PI/180),sin=Math.sin(deg*Math.PI/180)
    return {deg,cos,sin,r:sorted.map(([x,y,z])=>[x*cos+z*sin,y,x*sin-z*cos]),hit:new Uint8Array(skin.length)}
  })
  return ()=>{
    inv.copy(head.matrixWorld).invert().multiply(m.matrixWorld)
    for(const i of locks){
      m.applyBoneTransform(i,v.fromBufferAttribute(p,i)).applyMatrix4(inv)
      x[i]=v.x;y[i]=v.y;z[i]=v.z
    }
    let open=0,first,covered=0
    for(const {deg,cos,sin,r,hit} of rays){
      hit.fill(0)
      for(const i of locks){u[i]=x[i]*cos+z[i]*sin;w[i]=x[i]*sin-z[i]*cos}
      for(let j=0;j<tris.length;j+=3){
        const a=tris[j],d=tris[j+1],c=tris[j+2]
        const high=Math.max(y[a],y[d],y[c]),low=Math.min(y[a],y[d],y[c])
        if(high<.22)continue
        const du=u[d]-u[a],dv=y[d]-y[a],cu=u[c]-u[a],cv=y[c]-y[a],det=du*cv-dv*cu
        if(Math.abs(det)<1e-12)continue
        let l=0,h=r.length
        while(l<h){const k=(l+h)>>1;if(r[k][1]<low)l=k+1;else h=k}
        for(;l<r.length&&r[l][1]<=high;l++){
          if(hit[l])continue
          const dx=r[l][0]-u[a],dy=r[l][1]-y[a]
          const q=(dx*cv-dy*cu)/det,s=(dy*du-dx*dv)/det
          // 공유 변에서 반올림 때문에 양쪽 삼각형을 모두 놓치지 않도록 무게중심 좌표 오차만 보정한다.
          if(q>=-1e-7&&s>=-1e-7&&q+s<=1+1e-7&&w[a]+q*(w[d]-w[a])+s*(w[c]-w[a])>r[l][2])hit[l]=1
        }
      }
      for(let j=0;j<hit.length;j++){
        // 뒤쪽 표면에서 카메라를 향하는 쪽만 선택한다. 가려진 반대편 귀를 세지 않는다.
        if(r[j][2]<=.05)continue
        if(r[j].length===3)r[j].push(hit[j])
        if(hit[j])covered++
        else if(r[j][3]||sorted[j][1]>.5&&sorted[j][2]<-.4){open++;first??={deg,point:sorted[j]}}
      }
    }
    return {open,first,covered}
  }
}
test('16종 두피는 숙임·올려다봄·걷기·달리기·앉기에도 양옆과 뒤에서 드러나지 않는다',t=>{
  const issues={}
  let count=0,samples=0
  visit({hair:[...cards.hair.keys()],top:[0,3],bag:[0]},(a,look)=>{
    const inspect=scalp(a.root.children[0])
    for(const i of [0,1,2,4,9,13]){
      poseAt(a,steps[i])
      const {open,first,covered}=inspect()
      assert.ok(covered>0)
      count++;samples+=covered+open
      if(open){
        const item=issues[look.hair]??={fail:0,max:0}
        item.fail++
        if(open>item.max)Object.assign(item,{max:open,look,i,first})
      }
    }
  })
  t.diagnostic(JSON.stringify({count,samples,issues}))
  assert.deepEqual(Object.keys(issues),[])
})

test('긴 생머리 옆선은 정수리에서 어깨까지 안으로 꺾이지 않고 뒤통수에서 가장 깊다',t=>{
  let worst=0
  for(const mode of modes)for(const type of [0,1]){
    // 후드·가방이 없는 반팔로 재고, 두꺼운 옷 위의 여유는 별도 관통 검사에서 본다.
    const a=createAvatar({...defaultLook(type),type,hair:5,top:3,bag:3},mode)
    try{
      const d=outline(a.root.children[0])
      let kink=0,where=0
      // 4cm 폭 현의 중점보다 안으로 들어간 거리. 가닥의 요철과 경량 분할을 허용한다.
      for(let y=432;y<=806;y++){
        assert.ok(d[y]>0)
        const gap=(d[y-20]+d[y+20])*.5-d[y]
        if(gap>kink){kink=gap;where=y}
      }
      const skull=Math.max(...d.slice(630,794)),nape=Math.max(...d.slice(412,630))
      const msg=JSON.stringify({type,mode,kink,where,skull,nape})
      assert.ok(kink<3.2,msg)
      assert.ok(nape<skull&&skull<166,msg)
      worst=Math.max(kink,worst)
    }finally{a.dispose()}
  }
  t.diagnostic('옆선의 최대 안쪽 편차 '+worst.toFixed(2)+'mm')
})

test('뒷머리 7종이 후드와 모든 가방에서 고개와 몸의 움직임을 따라간다',t=>{
  let total=0
  for(const type of [0,1])for(const mode of modes)for(const hair of [3,4,5,6,8,9,10])for(const bag of cards.bag.keys())for(const top of [0,3]){
    const a=createAvatar({...defaultLook(type),type,hair,bag,top},mode)
    try{
      const inspect=probe(a.root.children[0],hair===6,bag===4)
      for(const pose of [{},{greeting:'thanks',phase:.52},{action:'walk',move:0,phase:.47},{action:'happy',phase:.47},
        {action:'walk',phase:.24},{action:'run',phase:.72},{action:'sit'}]){
        a.pose({...idle,time:1.4,move:pose.action?1:0,...pose})
        a.root.updateMatrixWorld(true)
        const hit=inspect(pose.action==='happy')
        assert.ok(!hit,JSON.stringify({type,hair,bag,top,mode,pose,hit}))
        total++
      }
    }finally{a.dispose()}
  }
  t.diagnostic(total+'개 자세 확인')
})

// 머리 좌표계의 실제 삼각형을 정면에서 1mm 간격으로 자른다.
// 한 올만 긴 경우에 속지 않도록 양쪽 끝의 바깥쪽 12cm 이후에서 하위 5% 높이를 쓴다.
function bobShape(m){
  const {position:p,finishType:f}=m.geometry.attributes
  const head=m.skeleton.bones.find(o=>o.name==='머리'),ix=m.geometry.index.array
  const halves=[new Float64Array(256),new Float64Array(256)],ends=[[],[]]
  const x=i=>p.getX(i)*head.scale.x*1000,y=i=>p.getY(i)*head.scale.y*1000
  for(let i=0;i<p.count;i++)if(f.getX(i)===HAIR&&Math.abs(x(i))>120&&y(i)<95)ends[+(x(i)>0)].push(y(i))
  for(let i=0;i<ix.length;i+=3)if(f.getX(ix[i])===HAIR){
    for(let j=0;j<3;j++){
      let a=ix[i+j],b=ix[i+(j+1)%3]
      if(y(a)>y(b))[a,b]=[b,a]
      if(y(a)===y(b))continue
      for(let h=Math.max(-80,Math.ceil(y(a)));h<=Math.min(170,y(b));h++){
        const px=x(a)+(x(b)-x(a))*(h-y(a))/(y(b)-y(a))
        const r=halves[+(px>0)]
        r[h+80]=Math.max(r[h+80],Math.abs(px))
      }
    }
  }
  // 광대 아래의 두 볼록한 굽이 사이로 들어온 깊이. 직선과 단순한 A자 윤곽은 0이다.
  const waves=halves.map(r=>{
    let amp=0
    for(let j=95;j<157;j++){
      if(!r[j])continue
      const below=Math.max(...r.slice(28,j-17)),above=Math.max(...r.slice(j+18,217))
      amp=Math.max(amp,Math.min(above,below)-r[j])
    }
    return amp
  })
  const width=halves.reduce((total,r)=>total+r.slice(117,192).reduce((a,b)=>a+b,0)/75,0)
  const hem=ends.map(v=>v.sort((a,b)=>a-b)[Math.floor(v.length*.05)])
  return {width,hem,waves}
}

test('가벼운 단발과 물결 단발은 길이와 폭, 굽이가 서로 다르다',()=>{
  for(const type of [0,1])for(const mode of modes)for(const top of [0,3]){
    const [short,wave]=[3,9].map(hair=>{
      const a=createAvatar({...defaultLook(type),type,hair,top,bag:top===0?0:3},mode)
      try{return bobShape(a.root.children[0])}finally{a.dispose()}
    })
    const info=JSON.stringify({type,mode,top,short,wave})
    // 두 체형과 세 정밀도에서 각각 4cm 긴 밑선, 3cm 넓은 하단,
    // 좌우 평균 4.5mm 이상 더 깊은 물결을 요구한다. 두 쪽 모두 굽어야 한다.
    assert.ok(wave.width-short.width>30,info)
    for(const side of [0,1]){
      assert.ok(short.hem[side]-wave.hem[side]>40,info)
      assert.ok(wave.waves[side]-short.waves[side]>2.5,info)
    }
    assert.ok(wave.waves[0]+wave.waves[1]-short.waves[0]-short.waves[1]>9,info)
  }
})
