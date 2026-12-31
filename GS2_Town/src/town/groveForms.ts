import * as THREE from 'three'
import {TAU,random} from './map.ts'
import {crownFans,type GroveVertex as V} from './groveLeaves.ts'

type XYZ=[number,number,number]
type Cluster=[number,number,number,number,number,number]
type Stem=[number,number,number,number]
type Crown={center:THREE.Vector3;half:THREE.Vector3;tint:THREE.Vector3}
const v3=(a:XYZ)=>new THREE.Vector3(...a)

/** 카드를 걷어 낸 GLB에서 서로 연결된 녹색 정점들의 위치와 색을 읽는다.
 * 열린 패치의 빈 곳을 메울 때도 나무마다 다른 수관의 높이와 비율이 유지된다. */
function crowns(g:THREE.BufferGeometry,apple:boolean){
  const p=g.getAttribute('position'),c=g.getAttribute('color')
  const green=(j:number)=>c.getY(j)>c.getX(j)*1.073&&c.getY(j)>c.getZ(j)*1.159
  const result:Crown[]=[]
  const store=(box:THREE.Box3,members:number[])=>{
    const center=box.getCenter(new THREE.Vector3()),half=box.getSize(new THREE.Vector3()).multiplyScalar(.5)
    const tint=new THREE.Vector3(),q=new THREE.Vector3()
    for(const i of members)tint.add(q.fromBufferAttribute(c,i))
    tint.multiplyScalar(1/members.length)
    result.push({center,half,tint})
  }
  if(apple){
    // 사과나무의 수관은 한 패치로 이어져 있다. 열매가 맺힌 네 갈래의 경계를 나눈다.
    const branches:Cluster[]=[[.485,1.216,.076,.292,.284,.313],[-.001,1.476,.016,.38,.341,.365],
      [-.474,1.038,.073,.294,.329,.311],[.269,.661,.217,.226,.196,.204]]
    for(const [x,y,z,a,b,d] of branches){
      const center=new THREE.Vector3(x,y,z),half=new THREE.Vector3(a,b,d)
      const members:number[]=[]
      for(let i=0;i<p.count;i++)if(green(i)&&Math.abs(p.getX(i)-x)<=a&&Math.abs(p.getY(i)-y)<=b&&Math.abs(p.getZ(i)-z)<=d)members.push(i)
      store(new THREE.Box3().setFromCenterAndSize(center,half.multiplyScalar(2)),members)
    }
  }else{
    const root=new Int32Array(p.count).fill(-1),byKey=new Map<string,number>()
    const find=(i:number):number=>root[i]===i?i:root[i]=find(root[i])
    for(let i=0;i<p.count;i+=3){
      if(!(green(i)&&green(i+1)&&green(i+2)))continue
      for(let k=i;k<=i+2;k++){
        const key=Math.round(p.getX(k)*1e4)+'/'+Math.round(p.getY(k)*1e4)+'/'+Math.round(p.getZ(k)*1e4)
        const same=byKey.get(key)
        root[k]=same??k
        if(same===undefined)byKey.set(key,k)
        if(k!==i)root[find(k)]=find(i)
      }
    }
    const groups=new Map<number,number[]>()
    for(const i of byKey.values()){
      const id=find(i)
      let group=groups.get(id)
      if(!group)groups.set(id,group=[])
      group.push(i)
    }
    for(const members of groups.values()){
      if(members.length<12)continue
      const bounds=new THREE.Box3(),v=new THREE.Vector3()
      for(const i of members)bounds.expandByPoint(v.fromBufferAttribute(p,i))
      store(bounds,members)
    }
  }
  result.sort((a,b)=>a.center.y-b.center.y)
  return result
}

/** 원본 조경의 수관마다 가늘어지는 갈래와 층이 진 잎을 잇는다. */
export function closeCrown(g:THREE.BufferGeometry,birchType:boolean,apple:boolean) {
  const rng=random(4204+g.getAttribute('position').count)
  const clusters=crowns(g,apple)
  if(clusters.length<2)return false
  const birch=birchType&&clusters.length>6
  const sapling=birchType&&!birch
  const pos:number[]=[],nrm:number[]=[],rgb:number[]=[],uv:number[]=[]
  const tri=(a:V,b:V,c:V)=>{
    for(const w of [a,b,c]){
      pos.push(w.p.x,w.p.y,w.p.z)
      nrm.push(w.n.x,w.n.y,w.n.z)
      rgb.push(w.c.x,w.c.y,w.c.z)
      uv.push(w.u,w.v)
    }
  }
  const tint=v3(birch?[.807,.779,.692]:[.258,.126,.074])
  const wood=(control:Stem[],sides:number)=>{
    const line:Stem[]=[]
    for(let j=0;j<control.length;j++){
      const v=control[j]
      if(j===0||j===control.length-1){line.push(v);continue}
      for(const near of [control[j-1],control[j+1]])line.push(v.map((q,k)=>q*.79+near[k]*.21) as Stem)
    }
    const shape:V[][]=[]
    const direction=new THREE.Vector3()
    let right=new THREE.Vector3(1,0,0)
    for(let j=0;j<line.length;j++){
      const [x,y,z,r]=line[j],before=line[Math.max(j-1,0)],after=line[Math.min(j+1,line.length-1)]
      direction.set(after[0]-before[0],after[1]-before[1],after[2]-before[2]).normalize()
      right.addScaledVector(direction,-direction.dot(right)).normalize()
      const side=new THREE.Vector3().crossVectors(direction,right)
      const row:V[]=[]
      for(let i=0;i<=sides;i++){
        const a=i*TAU/sides,normal=right.clone().multiplyScalar(Math.cos(a)).addScaledVector(side,Math.sin(a))
        const p=new THREE.Vector3(x,y,z).addScaledVector(normal,r*(1+Math.sin(a*3+.673)*.062))
        if(!j&&y===0)p.y=0
        const color=tint.clone().multiplyScalar((.94+.143*Math.cos(3*a+.372*j))*(j===0?.756:1))
        row.push({p,n:normal,c:color,u:(birch?.696:.133)+i/sides*(birch?.117:.279),v:.039+.404*j/(line.length-1)})
      }
      shape.push(row)
      if(j)for(let i=0;i<sides;i++){
        tri(shape[j-1][i],shape[j-1][i+1],row[i])
        tri(shape[j-1][i+1],row[i+1],row[i])
      }
    }
  }
  const trunk:Stem[]=birch?[[0,0,0,.105],[.015,.144,.026,.069],[-.034,.643,.014,.043],[.012,1.132,.025,.031],[-.092,1.595,0,.013]]:
    apple?[[.034,0,.033,.145],[.023,.139,.034,.097],[-.048,.419,.028,.069],[.042,.787,.012,.063],[-.087,1.133,.017,.032],[-.026,1.426,.014,.014]]:
    sapling?[[0,0,-.06,.12],[.007,.258,-.07,.083],[.013,.633,-.051,.073],[-.029,1.047,-.054,.061],[.041,1.47,-.039,.045],[-.136,1.96,.01,.022]]:
    [[0,0,0,.112],[-.014,.17,.008,.069],[.021,.512,.012,.055],[-.013,.791,.008,.054],[.054,1.169,-.026,.038],[-.038,1.541,.016,.017]]
  for(const [i,row] of trunk.entries())row[3]*=i===0?.767:birch?.696:.702
  wood(trunk,8)
  // 지면과 맞닿는 부분은 두께를 줄이되 굴곡이 진 뿌리를 남긴다.
  const foot=trunk[0],base=foot[3]
  for(let i=0;i<5;i++){
    const a=TAU*i/5+rng()*.511,dx=Math.cos(a),dz=Math.sin(a)
    wood([[foot[0]+dx*base*.419,base*.858,foot[2]+dz*base*.419,base*.375],
      [foot[0]+dx*base*1.269,.002,foot[2]+dz*base*1.269,base*.059]],4)
  }
  for(const [idx,cluster] of clusters.entries()){
    const {half}=cluster
    const top=idx===clusters.length-1
    const center=cluster.center.clone()
    const side=idx%2===0?1:-1
    const tint=cluster.tint.clone().multiply(v3(birch?[.828,.941,1.015]:[.821,.969,1.082]))
    const spread=half.clone().multiply(v3([.883,.905,.876]))
    if(!top&&!apple){
      center.x*=.912
      center.z+=side*half.z*.219
      center.y+=half.y*(idx<2?.368:.167)
    }
    const [x,y,z]=center.toArray()
    const ty=Math.min(trunk[trunk.length-1][1]-.065,Math.max(.304,y-half.y*1.138-.142))
    const k=trunk.findIndex(p=>p[1]>ty)
    const a=trunk[k-1],b=trunk[k],t=(ty-a[1])/(b[1]-a[1])
    const origin=v3([a[0]+(b[0]-a[0])*t,ty,a[2]+(b[2]-a[2])*t])
    const w=birch?.013:apple?.024:sapling?.022:.0196
    const bend=origin.clone().lerp(center,.371)
    bend.y-=half.y*.182
    bend.z+=side*(.035+rng()*.046)
    const limb=origin.clone().lerp(center,.714)
    limb.x+=side*.032
    limb.y-=half.y*.123
    function stem(p:THREE.Vector3,r:number):Stem{return [p.x,p.y,p.z,r]}
    if(!top)wood([stem(origin,w*1.233),stem(bend,w*.928),stem(limb,w*.791),stem(center,w*.407)],4)
    const small=half.length()<.435
    crownFans(center,spread,tint,rng,tri,small)
    // 불규칙하게 갈라지는 가지. 끝이 수관 아래로 이어지도록 하고 원래 수형의 한계를 따른다.
    const forks=small?1:top?3:2
    for(let j=0;j<forks;j++){
      const sign=j%2===0?-side:side
      const join=top?origin:limb.clone().lerp(bend,.648-rng()*.29)
      const toward=j===0?.306+rng()*.3:.685+rng()*.226
      const tip=origin.clone().lerp(center,toward)
      if(top){
        tip.x+=half.x*(j===2?-.069:sign*.537)
        tip.z+=half.z*(j===2?.61:sign*.437)
      }else{
        tip.x+=sign*.053
        tip.z+=sign*half.z*(.434+rng()*.326)
      }
      tip.y=Math.max(tip.y+(.078+rng()*.372)*half.y,join.y+half.y*.456)
      const elbow=join.clone().lerp(tip,.59)
      elbow.x+=sign*.037;elbow.y-=.04
      wood([stem(join,w*.702),stem(elbow,w*.482),stem(tip,w*.169)],3)
      const sub=spread.clone().multiply(v3([.51+rng()*.23,.58+rng()*.136,.597]))
      const subTint=tint.clone().multiply(v3([.815+rng()*.288,.824+rng()*.197,.846+rng()*.209]))
      crownFans(tip,sub,subTint,rng,tri,true)
    }
  }
  if(apple){
    g.userData.fruit=[]
    mountApples(g,pos,rgb,tri)
  }
  for(const [k,values] of [['position',pos],['normal',nrm],['color',rgb],['uv',uv]] as const){
    g.setAttribute(k,new THREE.Float32BufferAttribute(values,k==='uv'?2:3))
  }
  return true
}

/** 원본 사과를 연결 성분별로 찾고, 수관 쪽에 과육을 살짝 겹친다.
 * 따로 떠 보이지 않도록 꼭지 끝은 잎 속으로 넣고 실제 입체 잎을 옆으로 편다. */
function mountApples(geo:THREE.BufferGeometry,positions:number[],colors:number[],tri:(a:V,b:V,c:V)=>void){
  const p=geo.getAttribute('position'),c=geo.getAttribute('color'),rng=random(81729)
  const patches:THREE.Vector3[]=[]
  // 잎 다발 중앙의 조밀한 부분만 과육 받침 후보로 사용한다.
  // 각 사각형은 l,m,o / l,o,q 두 면으로 구성되므로 첫 대각선의 가운데가 중심이다.
  for(let i=0;i<positions.length;i+=9){
    if(colors[i+1]<=colors[i]*1.063)continue
    const q=new THREE.Vector3().fromArray(positions,i),r=new THREE.Vector3().fromArray(positions,i+6)
    patches.push(q.lerp(r,.5))
    i+=9
  }
  const adj=new Map<string,Set<string>>(),points=new Map<string,THREE.Vector3>()
  for(let i=0;i<p.count;i+=3){
    const ids=[i,i+1,i+2]
    if(!ids.every(k=>c.getX(k)>5*c.getY(k)))continue
    const keys=ids.map(k=>{
      const v=new THREE.Vector3().fromBufferAttribute(p,k)
      const id=v.toArray().map(q=>Math.round(q*1e4)).join('/')
      points.set(id,v)
      if(!adj.has(id))adj.set(id,new Set())
      return id
    })
    for(const k of keys)for(const j of keys)adj.get(k)!.add(j)
  }
  const seen=new Set<string>(),up=v3([0,1,0])
  for(const id of points.keys()){
    if(seen.has(id))continue
    const group=new Set([id])
    for(const key of group){seen.add(key);for(const v of adj.get(key)!)group.add(v)}
    const sphere=new THREE.Sphere().setFromPoints([...group].map(k=>points.get(k)!))
    const surface=new THREE.Vector3(),out=surface.clone()
    let d=Infinity
    for(const patch of patches){
      const gap=patch.distanceToSquared(sphere.center)
      if(gap>=d)continue
      d=gap;surface.copy(patch)
    }
    out.subVectors(sphere.center,surface).normalize()
    const r=sphere.radius*(.684+rng()*.12)
    const center=surface.clone().addScaledVector(out,r*.345).addScaledVector(up,-r*.365)
    geo.userData.fruit.push({start:positions.length/3,center:center.toArray(),r})
    const axis=out.clone().cross(up).normalize()
    const ring:V[][]=[]
    const phase=rng()*TAU
    for(let j=0;j<=4;j++){
      const row:V[]=[]
      const y=[-.817,-.609,.047,.646,.837][j]
      const size=[0,.632,.997,.805,0][j]
      for(let i=0;i<=7;i++){
        const a=phase+i*TAU/7+j*.358,x=size*Math.cos(a),z=size*Math.sin(a)
        const site=center.clone().addScaledVector(v3([x,y,z]),r)
        const normal=v3([x,y*1.155,z]).normalize()
        const highlight=Math.max(0,-x*.62+y*.634+z*.435)**9
        const color=v3([.813+.174*y+.129*highlight,.037+.031*y+.214*highlight,.041+.013*y+.152*highlight])
        row.push({p:site,n:normal,c:color,u:.436,v:.791})
      }
      ring.push(row)
      if(j)for(let i=0;i<7;i++){
        if(j>1)tri(ring[j-1][i],row[i],ring[j-1][i+1])
        if(j<4)tri(ring[j-1][i+1],row[i],row[i+1])
      }
    }
    const local=(x:number,y:number,z:number)=>center.clone().addScaledVector(axis,r*x).addScaledVector(up,r*y).addScaledVector(out,r*z)
    const stick=(i:number,t:number):V=>{
      const norm=axis.clone().multiplyScalar(Math.cos(i*TAU/3)).addScaledVector(out,Math.sin(i*TAU/3)).normalize()
      return {p:local(.22*t,.689+t*.481,-.68*t).addScaledVector(norm,.106*r),n:norm,c:v3([.209,.082,.039]),u:.226,v:.23}
    }
    for(let i=0;i<3;i++){
      tri(stick(i,0),stick(i,1),stick(i+1,0))
      tri(stick(i+1,0),stick(i,1),stick(i+1,1))
    }
    const side=rng()<.5?1:-1
    const leaf=(x:number,y:number,z:number,k:number):V=>({p:local(x*side+.155,y,z),
      n:up.clone().addScaledVector(out,.433).normalize(),c:v3([.213,.437,.055]).multiplyScalar(k),u:.22+x*.049,v:.643+z*.047})
    const a=leaf(0,.899,-.243,.596),b=leaf(.431,1.104,-.412,.811),e=leaf(.997,1.177,-.222,1.119)
    const f=leaf(1.166,1.131,.026,1.31),h=leaf(.778,1.006,.265,1.201),k=leaf(.357,.949,.163,1.053)
    tri(a,b,e);tri(a,e,f);tri(a,f,h);tri(a,h,k)
  }
}
