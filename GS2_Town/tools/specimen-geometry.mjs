// 곤충과 물고기에 공통으로 쓰는 정적 GLB 읽기, 부속물 제외, 메시 경량화와 저장.
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {Matrix3,Matrix4,Quaternion,Vector3} from 'three'
import {MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer'

await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready])

export function readSource(path,source){
  if(!/^[\w-]+\/[\w.-]+\.glb$/i.test(path))throw Error('원본 폴더의 상대 경로가 필요합니다.')
  const file=readFileSync(join(source,path))
  if(file.toString('ascii',0,4)!=='glTF'||file.readUInt32LE(4)!==2||file.readUInt32LE(8)!==file.length)
    throw Error('올바른 GLB 2.0 파일이 아닙니다.')
  const end=20+file.readUInt32LE(12)
  const g=JSON.parse(file.toString('utf8',20,end))
  if(g.skins?.length||g.animations?.length||g.nodes.some(n=>n.skin!=null))
    throw Error('리깅 또는 애니메이션 원본입니다. 정적 변환에서 제외합니다.')
  if(g.buffers.length!==1||g.buffers[0].uri||g.extensionsRequired?.some(x=>!['KHR_materials_unlit','KHR_materials_pbrSpecularGlossiness'].includes(x)))
    throw Error('외부 버퍼 또는 지원하지 않는 필수 확장이 있습니다.')
  const bin=file.subarray(end+8)
  function bytes(index){
    const v=g.bufferViews[index],offset=v.byteOffset??0
    if(v.buffer!==0||offset+v.byteLength>bin.length)throw Error('잘못된 버퍼 범위')
    return bin.subarray(offset,offset+v.byteLength)
  }
  function attribute(index,size){
    const a=g.accessors[index]
    if(!a||a.sparse||a.normalized||a.type!==['','SCALAR','VEC2','VEC3'][size])throw Error('지원하지 않는 정점 정보')
    const Type=({5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array})[a.componentType]
    if(!Type||(size===1)===(Type===Float32Array))throw Error('지원하지 않는 정점 자료형')
    const data=bytes(a.bufferView),stride=(g.bufferViews[a.bufferView].byteStride??(size*Type.BYTES_PER_ELEMENT))/Type.BYTES_PER_ELEMENT
    const raw=new Type(data.buffer,data.byteOffset+(a.byteOffset??0),(a.count-1)*stride+size)
    if(stride===size)return raw
    return Type.from({length:a.count*size},(_,i)=>raw[Math.floor(i/size)*stride+i%size])
  }
  return {g,bytes,attribute}
}

// Sketchfab은 16비트 정점 수 제한으로 한 표본을 여러 프리미티브로 나눠 저장한다.
// 월드 좌표에서 같은 재질끼리 합치되 UV가 다른 정점은 경계로 남긴다.
export function collect({g,attribute}){
  const groups=new Map(),removed=[]
  const ffish=/ffish\.asia/i.test(g.asset.extras?.author)
  function visit(id,parent){
    const n=g.nodes[id]
    if(ffish&&/^(cube|plane|label|scale|ruler|panel|text|credit)(?:[. _-]|$)/i.test(n.name)){
      removed.push(n.name)
      return
    }
    const local=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(
      new Vector3(...(n.translation??[])),new Quaternion(...(n.rotation??[])),new Vector3(...(n.scale??[1,1,1])))
    const world=new Matrix4().multiplyMatrices(parent,local)
    for(const p of g.meshes[n.mesh]?.primitives??[]){
      if((p.mode??4)!==4||p.targets||p.material==null||Object.keys(p.attributes).some(k=>!['POSITION','NORMAL','TANGENT'].includes(k)&&!/^TEXCOORD_\d+$/.test(k)))
        throw Error('지원하지 않는 메시 또는 속성')
      const pos=attribute(p.attributes.POSITION,3),norm=attribute(p.attributes.NORMAL,3)
      const uv=attribute(p.attributes.TEXCOORD_0,2)
      const indices=attribute(p.indices,1)
      if(!groups.has(p.material))groups.set(p.material,[])
      groups.get(p.material).push({pos,norm,uv,indices,world})
    }
    for(const child of n.children??[])visit(child,world)
  }
  for(const id of g.scenes[g.scene??0].nodes)visit(id,new Matrix4())
  if(!groups.size)throw Error('표본의 메시를 찾을 수 없습니다.')
  return {groups,removed}
}

export function mesh(parts,goal){
  const count=parts.reduce((n,p)=>n+p.pos.length/3,0)
  const positions=new Float32Array(count*3),normals=new Float32Array(count*3),uv=new Float32Array(count*2)
  let indices=new Uint32Array(parts.reduce((n,p)=>n+p.indices.length,0))
  const point=new Vector3(),normal=new Vector3(),unique=new Map()
  let at=0
  for(const p of parts){
    const nm=new Matrix3().getNormalMatrix(p.world),flip=p.world.determinant()<0
    const remap=new Uint32Array(p.pos.length/3)
    for(let i=0;i<remap.length;i++){
      point.fromArray(p.pos,i*3).applyMatrix4(p.world)
      normal.fromArray(p.norm,i*3).applyMatrix3(nm).normalize()
      const u=p.uv[i*2],v=p.uv[i*2+1]
      const key=[point.x,point.y,point.z,u,v,normal.x,normal.y,normal.z].join(',')
      let j=unique.get(key)
      if(j===undefined){
        j=unique.size
        unique.set(key,j)
        point.toArray(positions,j*3)
        normal.toArray(normals,j*3)
        uv[j*2]=u
        uv[j*2+1]=v
      }
      remap[i]=j
    }
    for(let i=0;i<p.indices.length;i+=3){
      indices[at++]=remap[p.indices[i]]
      indices[at++]=remap[p.indices[i+(flip?2:1)]]
      indices[at++]=remap[p.indices[i+(flip?1:2)]]
    }
  }
  if(indices.length>goal*3){
    const xyz=positions.subarray(0,unique.size*3),tex=uv.subarray(0,unique.size*2)
    // 섬 경계를 합치면 인접하지 않은 텍스처가 당겨지므로 목표 면수보다 UV 보존이 우선이다.
    const [simplified]=MeshoptSimplifier.simplifyWithAttributes(indices,xyz,3,tex,2,[0.1,0.1],null,goal*3,0.01)
    indices=simplified
  }
  const [remap,size]=MeshoptEncoder.reorderMesh(indices,true,true)
  const out={indices:size<65535?Uint16Array.from(indices):indices,pos:new Float32Array(size*3),norm:new Float32Array(size*3),uv:new Float32Array(size*2)}
  for(let i=0;i<remap.length;i++){
    const j=remap[i]
    if(j===0xffffffff)continue
    point.fromArray(positions,3*i).toArray(out.pos,3*j)
    normal.fromArray(normals,3*i).toArray(out.norm,3*j)
    out.uv[2*j]=uv[2*i]
    out.uv[2*j+1]=uv[2*i+1]
  }
  return out
}

export function pack(g,parts){
  const bin=Buffer.concat(parts),json=Buffer.from(JSON.stringify(g))
  const length=(json.length+3)&~3
  const header=Buffer.alloc(28+length,32)
  header.write('glTF')
  header.writeUInt32LE(2,4)
  header.writeUInt32LE(header.length+bin.length,8)
  header.writeUInt32LE(length,12)
  header.write('JSON',16)
  json.copy(header,20)
  header.writeUInt32LE(bin.length,20+length)
  header.write('BIN\0',24+length)
  return Buffer.concat([header,bin])
}
