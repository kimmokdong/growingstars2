// 원본을 보존하면서 관찰용 GLB를 생성한다. Node, ffmpeg가 필요하다.
// node tools/convert-fish.mjs 3325 3399  또는  node tools/convert-fish.mjs (도감 전체)
// 원본 폴더를 옮긴 경우 GS2_ASSETS에 '3d assets' 경로를 지정한다.
import {extraWaters} from '../src/field/terrarium/fishWaters.ts'
import {originals} from '../src/field/terrarium/fishTraits.ts'
import {spawnSync} from 'node:child_process'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const game=dirname(dirname(fileURLToPath(import.meta.url)))
const source=resolve(process.env.GS2_ASSETS||join(game,'../../3d assets'))
const folder=join(game,'public/fish')
const read=path=>readFileSync(path,'utf8')
const author='dogfooter'
const originalLicense=read(join(source,'LICENSE.txt'))
const data=read(join(source,'asset_library/data.js')).split('window.ASSET_LIBRARY=')[1]
const names=new Map(JSON.parse(data.trim().replace(/;$/,'')).assets
  .filter(item=>/^fish-[a-z0-9-]+\.glb$/i.test(item.fileName))
  .map(item=>[Number(item.id.slice(1)),item.fileName]))

function catalog(){
  return [...Object.values(originals).filter(id=>id<4000),...extraWaters.flatMap(g=>g.fish.map(f=>f.asset))]
}

// 텍스처의 UV 섬 경계가 번지지 않도록 색차 채널도 원래 해상도 비율을 유지한다.
function texture(bytes){
  const run=spawnSync('ffmpeg',['-v','error','-f','mjpeg','-i','pipe:0','-frames:v','1',
    '-vf','scale=1280:1280:flags=lanczos','-pix_fmt','yuvj444p','-q:v','3','-threads','1',
    '-f','mjpeg','pipe:1'],{input:bytes,maxBuffer:8*1024*1024,windowsHide:true})
  if(run.error)throw run.error
  if(run.status!==0||run.stdout.length<1000)throw Error('텍스처 변환 실패 '+run.stderr.toString())
  return run.stdout
}

function padded(bytes,fill=0){
  return Buffer.concat([bytes,Buffer.alloc((4-bytes.length%4)%4,fill)])
}

function pack(g,parts){
  let offset=0
  const bin=Buffer.concat(parts.map((bytes,i)=>{
    Object.assign(g.bufferViews[i],{byteOffset:offset,byteLength:bytes.length})
    const part=padded(bytes)
    offset+=part.length
    return part
  }))
  g.buffers[0].byteLength=bin.length
  const json=padded(Buffer.from(JSON.stringify(g)),32)
  const head=Buffer.alloc(20),tail=Buffer.alloc(8)
  head.write('glTF')
  head.writeUInt32LE(2,4)
  head.writeUInt32LE(28+json.length+bin.length,8)
  head.writeUInt32LE(json.length,12)
  head.write('JSON',16)
  tail.writeUInt32LE(bin.length)
  tail.write('BIN',4)
  return Buffer.concat([head,json,tail,bin])
}

function convert(id){
  const name=names.get(id)
  if(!name||id<3100||id>3399)throw Error('알 수 없는 물고기 모델 '+id)
  const file=readFileSync(join(source,'crops-fish',name))
  const n=file.readUInt32LE(12)
  const g=JSON.parse(file.subarray(20,20+n))
  const parts=g.bufferViews.map(v=>file.subarray(28+n+v.byteOffset,28+n+v.byteOffset+v.byteLength))
  const [pos,normal,uv,indices]=g.accessors
  const attrs=g.meshes[0].primitives[0].attributes
  if(parts.length!==5||g.nodes.length!==1||g.nodes[0].mesh!==0||attrs.POSITION!==0||
      attrs.NORMAL!==1||attrs.TEXCOORD_0!==2||g.images[0].bufferView!==4||
      [pos,normal,uv,indices].some((a,i)=>a.bufferView!==i||a.byteOffset||a.componentType!==(i===3?5123:5126)))
    throw Error('원본 GLB 구조가 달라졌습니다. '+name)

  // 회전을 노드에 남기지 않는다. 셰이더가 정점의 X값으로 머리와 꼬리를 구분한다.
  // 3255 날치의 원본만 +Z를 본다. 나머지는 -X를 보며 넙치도 이미 등 쪽이 +Y다.
  const axes=id===3255?[2,1,0]:[0,1,2]
  const sign=id===3255?[1,1,-1]:[-1,1,-1]
  const span=pos.max[axes[0]]-pos.min[axes[0]]
  const mid=pos.max.map((high,i)=>(high+pos.min[i])/2)
  const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
  for(const [slot,attr] of [pos,normal].entries()){
    const before=parts[slot],after=Buffer.alloc(before.length)
    for(let k=0;k<attr.count;k++){
      for(let j=0;j<3;j++){
        const axis=axes[j],v=before.readFloatLE(k*12+axis*4)
        const value=Math.fround(sign[j]*(slot===0?(v-mid[axis])/span:v))
        if(!Number.isFinite(value))throw Error('정점 수치 오류 '+name)
        after.writeFloatLE(value,k*12+j*4)
        if(slot===0){
          low[j]=Math.min(low[j],value)
          high[j]=Math.max(high[j],value)
        }
      }
    }
    parts[slot]=after
  }
  pos.min=low
  pos.max=high
  // 16비트 정규화 좌표의 최대 오차는 1280px 텍스처에서 0.01px 미만이다.
  const tex=Buffer.alloc(uv.count*4)
  for(let i=0;i<uv.count*2;i++){
    const v=parts[2].readFloatLE(i*4)
    if(!(0<=v&&v<=1))throw Error('텍스처 좌표 범위 초과 '+name)
    tex.writeUInt16LE(Math.round(v*65535),i*2)
  }
  parts[2]=tex
  Object.assign(uv,{normalized:true,componentType:5123})
  parts[4]=texture(parts[4])
  g.asset.copyright='kArchive 3D Models — '+author
  g.asset.generator='GS2 convert-fish'
  g.asset.extras={source:'crops-fish/'+name,license:'LICENSE.txt',id}
  g.nodes[0].name=g.meshes[0].name='fish-'+id
  const bytes=pack(g,parts)
  writeFileSync(join(folder,id+'.glb'),bytes)
  return [file.length,bytes.length]
}

const requested=process.argv.slice(2)
const ids=[...new Set(requested.length?requested.map(Number):catalog())].sort((a,b)=>a-b)
mkdirSync(folder,{recursive:true})
const marker='수족관 외부 모델 · CC BY 4.0'
const existing=existsSync(join(folder,'LICENSE.txt'))?read(join(folder,'LICENSE.txt')):''
const credits=existing.includes(marker)?'\n\n'+existing.slice(existing.indexOf(marker)):''
writeFileSync(join(folder,'LICENSE.txt'),
  '그로잉스타즈 2 · 수족관 물고기 모형\n출처: dogfooter · kArchive 3D Models\n'+
  '원본의 좌표와 텍스처를 게임용으로 변환했습니다. 원본 파일명은 각 GLB의 asset.extras.source에 있습니다.\n\n'+originalLicense.trimEnd()+credits)
let before=0,after=0
for(const id of ids){
  const [input,output]=convert(id)
  before+=input
  after+=output
}
console.log('물고기',ids.length,'개 · 원본',(before/1048576).toFixed(2),'MiB → 변환',(after/1048576).toFixed(2),'MiB')
