import * as THREE from 'three'

type Vertex={v:THREE.Vector3;next:THREE.Vector3;adj:Set<Vertex>;indices:number[];seen:boolean}

/** 꽃잎·나뭇잎의 삼각형 끝을 부드럽게 한다. 줄기와 본래 가지 방향은 고정한다.
 * 동일 위치에 있는 면끼리 이웃을 복구한 뒤 연결된 수관별로 무게중심과 부피를 되돌린다.
 */
export function roundTrees(geo:THREE.BufferGeometry,fill=false,fruiting=false) {
  const p=geo.getAttribute('position'),c=geo.getAttribute('color')
  const corePos:number[]=[],coreTint:number[]=[],coreNorm:number[]=[],coreUV:number[]=[]
  const unit=fill?new THREE.IcosahedronGeometry(1,1):null
  const verts=new Map<string,Vertex>()
  const references:(Vertex|undefined)[]=[]
  for(let i=0;i<p.count;i++){
    if(c.getY(i)<c.getX(i)*1.073||c.getY(i)<c.getZ(i)*1.159)continue
    const point=new THREE.Vector3().fromBufferAttribute(p,i)
    const key=Math.round(point.x*1e4)+','+Math.round(point.y*1e4)+','+Math.round(point.z*1e4)
    let v=verts.get(key)
    if(!v){
      v={v:point,next:new THREE.Vector3(),adj:new Set(),indices:[],seen:false}
      verts.set(key,v)
    }
    v.indices.push(i)
    references[i]=v
  }
  const indices=geo.index
  const item=(i:number)=>references[indices?indices.getX(i):i]
  const join=(a:Vertex|undefined,b:Vertex|undefined)=>{
    if(!a||!b||a===b)return
    a.adj.add(b);b.adj.add(a)
  }
  for(let i=0,n=indices?.count??p.count;i<n;i+=3) {
    const a=item(i),b=item(i+1),d=item(i+2)
    join(a,b);join(b,d);join(d,a)
  }
  const mean=new THREE.Vector3(),after=new THREE.Vector3()
  for(const start of verts.values()){
    if(start.seen)continue
    start.seen=true
    const set=[start]
    for(let i=0;i<set.length;i++)for(const k of set[i].adj)if(!k.seen){k.seen=true;set.push(k)}
    if(set.length<12)continue
    // 자작나무의 본래 잎 패치는 열려 있다. 외곽을 다듬기 전에 가지별 중심과 색을 보존한다.
    if(unit) {
      const bounds=new THREE.Box3().setFromPoints(set.map(k=>k.v))
      const center=bounds.getCenter(new THREE.Vector3())
      const half=bounds.getSize(new THREE.Vector3()).multiplyScalar(.422)
      const tint=new THREE.Vector3()
      const attr=unit.getAttribute('position')
      for(const k of set)tint.add(mean.fromBufferAttribute(c,k.indices[0]))
      tint.multiplyScalar(1/set.length)
      for(let i=0;i<attr.count;i++){
        const v=new THREE.Vector3().fromBufferAttribute(attr,i)
        const wobble=.987+.062*Math.sin(4.1*v.x+3.3*v.y+v.z)*Math.cos(1.7*v.z+2.16*v.x)
        const light=.94+.165*v.y+.051*Math.sin(11*v.z+3.72*v.x)
        coreUV.push(.281+.184*v.x,.731+.172*v.y)
        corePos.push(center.x+v.x*half.x*wobble,center.y+v.y*half.y*wobble,center.z+v.z*half.z*wobble)
        coreTint.push(tint.x*light,tint.y*light,tint.z*light)
        coreNorm.push(v.x,v.y,v.z)
      }
    }
    mean.set(0,0,0)
    for(const k of set)mean.add(k.v)
    mean.multiplyScalar(1/set.length)
    let radius=0
    for(const k of set)radius+=mean.distanceTo(k.v)
    for(let round=0;round<(fill?2:3);round++){
      for(const k of set){
        k.next.set(0,0,0)
        for(const other of k.adj)k.next.add(other.v)
        k.next.multiplyScalar(1/k.adj.size).lerp(k.v,fill?.64:round===0?.38:.45)
      }
      for(const k of set)k.v.copy(k.next)
    }
    after.set(0,0,0)
    for(const k of set)after.add(k.v)
    after.multiplyScalar(1/set.length)
    let adjusted=0
    for(const k of set)adjusted+=after.distanceTo(k.v)
    const scale=Math.min(1.38,(fill?.971:1.051)*radius/Math.max(.001,adjusted))
    for(const k of set){
      k.v.sub(after).multiplyScalar(scale).add(mean)
      for(const i of k.indices)p.setXYZ(i,k.v.x,k.v.y,k.v.z)
    }
  }
  if(fruiting)attachFruit(geo,references)
  p.needsUpdate=true
  geo.computeVertexNormals()
  const normals=geo.getAttribute('normal')
  const v=new THREE.Vector3()
  for(const k of verts.values()){
    if(k.indices.length<2)continue
    mean.set(0,0,0)
    for(const i of k.indices)mean.add(v.fromBufferAttribute(normals,i))
    mean.normalize()
    for(const i of k.indices){
      v.fromBufferAttribute(normals,i).lerp(mean,.51).normalize()
      normals.setXYZ(i,v.x,v.y,v.z)
    }
  }
  if(unit){
    unit.dispose()
    if(!geo.index){
      for(const [key,values] of [['position',corePos],['color',coreTint],['normal',coreNorm],['uv',coreUV]] as const){
        const old=geo.getAttribute(key)
        const data=new Float32Array(old.array.length+values.length)
        data.set(old.array)
        data.set(values,old.array.length)
        geo.setAttribute(key,new THREE.BufferAttribute(data,old.itemSize))
      }
    }
  }
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
}

/** 잎 카드를 덜어낸 사과나무에서 공중에 뜬 열매만 가장 가까운 잎 뭉치로 당긴다. */
function attachFruit(geo:THREE.BufferGeometry,leaves:(Vertex|undefined)[]){
  const p=geo.getAttribute('position'),color=geo.getAttribute('color')
  const fruit=new Map<string,{indices:number[];neighbors:Set<string>}>()
  const index=(i:number)=>geo.index?geo.index.getX(i):i
  const skins:THREE.Triangle[]=[]
  const v=(i:number)=>new THREE.Vector3().fromBufferAttribute(p,i)
  for(let i=0,n=geo.index?.count??p.count;i<n;i+=3){
    const ids=[index(i),index(i+1),index(i+2)]
    if(ids.every(j=>leaves[j])){
      skins.push(new THREE.Triangle(v(ids[0]),v(ids[1]),v(ids[2])))
      continue
    }
    if(!ids.every(j=>color.getX(j)>.32&&color.getX(j)>5*color.getY(j)))continue
    const names=ids.map(j=>v(j).toArray().map(t=>Math.round(t*1e4)).join('/'))
    for(const [k,name] of names.entries()){
      if(!fruit.has(name))fruit.set(name,{indices:[],neighbors:new Set<string>()})
      const item=fruit.get(name)!
      item.indices.push(ids[k])
      for(const key of names)item.neighbors.add(key)
    }
  }
  if(!skins.length)return
  const seen=new Set<string>(),tmp=new THREE.Vector3()
  for(const key of fruit.keys()){
    if(seen.has(key))continue
    const batch=new Set([key]),ids=new Set<number>()
    for(const name of batch){
      seen.add(name)
      const item=fruit.get(name)!
      for(const other of item.neighbors)batch.add(other)
      for(const i of item.indices)ids.add(i)
    }
    if(batch.size<6)continue
    const sphere=new THREE.Sphere().setFromPoints(Array.from(ids,v))
    const offset=new THREE.Vector3()
    let distance=Infinity
    for(const skin of skins){
      skin.closestPointToPoint(sphere.center,tmp)
      const d=tmp.distanceTo(sphere.center)
      if(d<distance){distance=d;offset.copy(tmp).sub(sphere.center)}
    }
    if(distance<sphere.radius*.68)continue
    offset.setLength(distance-sphere.radius*.51)
    for(const i of ids){
      tmp.fromBufferAttribute(p,i).add(offset)
      p.setXYZ(i,tmp.x,tmp.y,tmp.z)
    }
  }
}
