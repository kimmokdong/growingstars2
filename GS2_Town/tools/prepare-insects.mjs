// 내려받은 정적 표본을 원본 방향 그대로 관찰용 GLB로 변환한다. Node와 ffmpeg 필요.
// node tools/prepare-insects.mjs obj/e821b05809e54ab18d53b51de529666e.glb mint/black-garden-ant.glb
import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {basename,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Box3,Vector3} from 'three'
import {MeshoptEncoder} from 'meshoptimizer'
import {readSource,collect,mesh,pack} from './specimen-geometry.mjs'

const game=dirname(dirname(fileURLToPath(import.meta.url)))
const source=join(game,'evidence/insect-sources')
const output=join(game,'public/insects')
const ext='EXT_meshopt_compression'
const atlas=join(source,'mint/manifest.json')
const mint=existsSync(atlas)?JSON.parse(readFileSync(atlas,'utf8')):null
const requested=[...new Set(process.argv.slice(2).map(path=>path.replaceAll('\\','/')))]
if(!requested.length)throw Error('변환할 파일을 지정하세요. 예: node tools/prepare-insects.mjs mint/black-garden-ant.glb')
if(new Set(requested.map(file=>basename(file).toLowerCase())).size!==requested.length)throw Error('출력 파일명 중복')

function resize(data,mime,edge){
  if(!['image/jpeg','image/png'].includes(mime))throw Error('지원하지 않는 이미지 형식 '+mime)
  const png=mime==='image/png'
  const run=spawnSync('ffmpeg',['-v','error','-threads','1','-i','pipe:0','-frames:v','1',
    '-vf',`scale=w='min(iw,${edge})':h='min(ih,${edge})':force_original_aspect_ratio=decrease:flags=lanczos`,
    ...png?['-c:v','png']:['-pix_fmt','yuvj444p','-q:v','3','-c:v','mjpeg'],
    '-threads','1','-f','image2pipe','pipe:1'],{input:data,maxBuffer:16*1024*1024,windowsHide:true})
  if(run.error)throw run.error
  if(run.status!==0||!run.stdout.length)throw Error('텍스처 변환 실패 '+run.stderr.toString())
  return run.stdout.length<data.length?run.stdout:data
}

function convert(path){
  const original=readSource(path,source),{g}=original
  const {groups,removed}=collect(original)
  const faces=parts=>parts.reduce((n,p)=>n+p.indices.length/3,0)
  const before=faces([...groups.values()].flat())
  const meshes=Array.from(groups.values(),parts=>mesh(parts,Math.max(64,Math.round(26000*faces(parts)/before))))
  const box=new Box3()
  for(const m of meshes)box.union(new Box3().setFromArray(m.pos))
  const center=box.getCenter(new Vector3()),scale=Math.max(...box.getSize(new Vector3()).toArray())
  if(!(scale>0&&Number.isFinite(scale)))throw Error('잘못된 표본 크기')

  const asset={...g.asset}
  const info=path.startsWith('mint/')&&mint?.models.find(m=>m.file===basename(path))
  if(info)asset.extras={author:mint.publisher,title:info.name,source:info.source,license:mint.license+' ('+mint.licenseUrl+')',...asset.extras}
  const out={asset,scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:basename(path,'.glb')}],meshes:[{primitives:[]}],
    buffers:[{byteLength:0},{byteLength:0,extensions:{[ext]:{fallback:true}}}],bufferViews:[],accessors:[],
    extensionsRequired:[ext],extensionsUsed:[ext],materials:[],textures:[],images:[],samplers:g.samplers}
  const parts=[]
  function append(data){
    const byteOffset=out.buffers[0].byteLength,pad=(4-data.byteLength%4)%4
    parts.push(data,Buffer.alloc(pad))
    out.buffers[0].byteLength+=data.byteLength+pad
    return {buffer:0,byteOffset,byteLength:data.byteLength}
  }
  function accessor(data,width,extra={}){
    const count=data.length/width,byteStride=data.BYTES_PER_ELEMENT*width
    const mode=width===1?'TRIANGLES':'ATTRIBUTES'
    const encoded=MeshoptEncoder.encodeGltfBuffer(new Uint8Array(data.buffer),count,byteStride,mode)
    const ref={buffer:1,byteOffset:out.buffers[1].byteLength,byteLength:data.byteLength,
      extensions:{[ext]:{...append(encoded),count,byteStride,mode}}}
    if(width>1)ref.byteStride=byteStride
    out.buffers[1].byteLength+=(data.byteLength+3)&~3
    const componentType=data instanceof Float32Array?5126:data instanceof Uint32Array?5125:5123
    return out.accessors.push({bufferView:out.bufferViews.push(ref)-1,componentType,count,type:['','SCALAR','VEC2','VEC3'][width],...extra})-1
  }
  const images=new Map(),textures=new Map()
  function material(index){
    const mat=structuredClone(g.materials[index])
    // 구형 표본의 확산색을 glTF 2.0 기본 재질로 옮겨 최신 GLTFLoader에서도 보이게 한다.
    const legacy=mat.extensions?.KHR_materials_pbrSpecularGlossiness
    if(legacy){
      mat.pbrMetallicRoughness={baseColorTexture:legacy.diffuseTexture,baseColorFactor:legacy.diffuseFactor,
        metallicFactor:0,roughnessFactor:1-(legacy.glossinessFactor??0)}
      delete mat.extensions.KHR_materials_pbrSpecularGlossiness
    }
    for(const name of Object.keys(mat.extensions??{}))if(!out.extensionsUsed.includes(name))out.extensionsUsed.push(name)
    for(const ref of [mat.pbrMetallicRoughness?.baseColorTexture,mat.normalTexture,mat.pbrMetallicRoughness?.metallicRoughnessTexture,mat.occlusionTexture,mat.emissiveTexture]){
      if(!ref)continue
      if(ref.texCoord||ref.extensions?.KHR_texture_transform?.texCoord)throw Error('추가 UV를 사용하는 재질은 지원하지 않습니다.')
      if(!textures.has(ref.index)){
        const tex=g.textures[ref.index],img=g.images[tex.source]
        if(!images.has(tex.source)){
          const size=ref===mat.pbrMetallicRoughness?.baseColorTexture?1536:1024
          const data=resize(original.bytes(img.bufferView),img.mimeType,size)
          const bufferView=out.bufferViews.push(append(data))-1
          images.set(tex.source,out.images.push({...img,bufferView})-1)
        }
        textures.set(ref.index,out.textures.push({...tex,source:images.get(tex.source)})-1)
      }
      ref.index=textures.get(ref.index)
    }
    return out.materials.push(mat)-1
  }
  const point=new Vector3(),ids=[...groups.keys()]
  for(const [i,m] of meshes.entries()){
    for(let j=0;j<m.pos.length;j+=3){
      point.fromArray(m.pos,j).sub(center).divideScalar(scale).toArray(m.pos,j)
      for(let k=j;k<j+3;k++){
        m.pos[k]=Math.round(m.pos[k]*131072)/131072
        m.norm[k]=Math.round(m.norm[k]*1024)/1024
      }
    }
    const bounds=new Box3().setFromArray(m.pos)
    const packed=m.uv.every(v=>v>=0&&v<=1)
    const attributes={POSITION:accessor(m.pos,3,{min:bounds.min.toArray(),max:bounds.max.toArray()}),NORMAL:accessor(m.norm,3),
      TEXCOORD_0:packed?accessor(Uint16Array.from(m.uv,u=>Math.round(u*65535)),2,{normalized:true}):accessor(m.uv,2)}
    out.meshes[0].primitives.push({attributes,indices:accessor(m.indices,1),material:material(ids[i])})
  }
  const data=pack(out,parts)
  writeFileSync(join(output,basename(path)),data)
  console.log(path,before,'→',faces(meshes),'삼각형',Math.round(data.length/1024),'KiB',removed.length?'제외 '+removed.join(', '):'')
}

mkdirSync(output,{recursive:true})
for(const path of requested){
  try{convert(path)}
  catch(e){console.error(path,e.message);process.exitCode=1}
}
