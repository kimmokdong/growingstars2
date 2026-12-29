// node tools/prepare-aquarium.mjs · 원본 GLB는 evidence/fish-sources/obj에 보관한다.
import {readSource,collect,mesh,pack} from './specimen-geometry.mjs'
import {Box3,Vector3} from 'three'
import {readFileSync,writeFileSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import assert from 'node:assert/strict'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
// 게임 번호, Sketchfab 원본 ID, 관찰 카드, 머리 방향. 위쪽은 +Y를 기본으로 쓴다.
const picks=[
 [4101,'b1ddc3a76994493b91204b287bba569c','silver','-x'],
 [4102,'2651aa6a55944f34abdd12f29dcf99a2','horse','x'],
 [4103,'d06263fcde564bbc90af26a914d18b44','tang','-y'],
 [4104,'ba24a46bfa464cd2b59f5f6fcb718ad5','clown','z'],
 [4105,'cde3fbf23ed64366b5eb953a0bb27510','piranha','z'],
 [4106,'493bf6de7b89426a8c82f559d35d9df9','ray','-x'],
 [4107,'12385c7b9f434a7b9d4023f581cb6faa','puffer','-x'],
 [4108,'9cdd9a151ff04a3b9228f66a2e00b1f4','shark','z']
]

function ffmpeg(input,options){
 const result=spawnSync('ffmpeg',['-v','error','-threads','1',...options,'-frames:v','1','-threads','1','pipe:1'],
   {input,windowsHide:true,maxBuffer:64*1024*1024})
 if(result.error)throw result.error
 if(result.status||!result.stdout.length)throw Error(result.stderr.toString())
 return result.stdout
}

// 재질별 색상 맵을 세로로 이어 한 개체를 한 번에 그린다. 사진의 위아래 경계가 섞이지 않도록 UV를 안쪽에 둔다.
function convert([id,uid,key,face]){
 const src=readSource('obj/'+uid+'.glb','evidence/fish-sources')
 const {g}=src,credit=g.asset.extras
 assert.match(credit.license,/^CC-BY-4\.0 /)
 assert.ok(credit.source.startsWith('https://sketchfab.com/')&&credit.source.endsWith(uid))
 const {groups}=collect(src)
 const edge=groups.size===1?1536:1024
 const pixels=[],joined=[],pad=groups.size===1?0:32
 for(const [mat,parts] of groups){
  const ref=g.materials[mat].pbrMetallicRoughness?.baseColorTexture
  assert.ok(ref&&!ref.texCoord&&!ref.extensions)
  const img=g.images[g.textures[ref.index].source]
  const rgb=ffmpeg(src.bytes(img.bufferView),['-i','pipe:0','-vf','scale='+edge+':'+edge+':flags=lanczos','-pix_fmt','rgb24','-f','rawvideo'])
  assert.equal(rgb.length,edge*edge*3)
  // 재질별로 따로 줄이면 맞닿은 가장자리의 점이 어긋나 가오리와 복섬에 틈이 생긴다.
  for(const part of parts){
   const uv=part.uv.slice()
   if(groups.size>1)for(let i=1;i<uv.length;i+=2){
    const v=uv[i]
    if(v*edge<1-pad||v*edge>edge+pad-1)throw Error(key+' UV '+v)
    uv[i]=(pixels.length+(v*edge+pad)/(edge+pad*2))/groups.size
   }
   joined.push({...part,uv})
  }
  const margin=pad*edge*3
  pixels.push(pad?Buffer.concat([rgb.subarray(-margin),rgb,rgb.subarray(0,margin)]):rgb)
 }
 const jpeg=ffmpeg(Buffer.concat(pixels),['-f','rawvideo','-pixel_format','rgb24','-video_size',edge+'x'+(edge+pad*2)*pixels.length,'-i','pipe:0','-pix_fmt','yuvj444p','-q:v','3','-f','mjpeg'])
 const {pos,norm:nor,uv,indices:tri}=mesh(joined,16500)
 const count=pos.length/3
 for(const a of [pos,nor])for(let j=0;j<a.length;j+=3){
  const x=a[j],y=a[j+1],z=a[j+2]
  if(face==='-x')a.set([-x,y,-z],j)
  if(face==='z')a.set([z,y,-x],j)
  if(face==='-y')a.set([-y,z,-x],j)
 }
 const box=new Box3().setFromArray(pos),center=box.getCenter(new Vector3()).toArray()
 const span=key==='horse'?box.max.y-box.min.y:box.max.x-box.min.x
 for(let j=0;j<pos.length;j++)pos[j]=(pos[j]-center[j%3])/span
 box.setFromArray(pos)
 const views=[],buffers=[]
 let size=0
 function append(bytes){
  const index=views.push({buffer:0,byteOffset:size,byteLength:bytes.length})-1
  const padding=Buffer.alloc((4-bytes.length%4)%4)
  buffers.push(bytes,padding);size+=bytes.length+padding.length
  return index
 }
 const accessors=[pos,nor,uv,tri].map((a,i)=>({
  bufferView:append(Buffer.from(a.buffer)),componentType:i===3?(a.BYTES_PER_ELEMENT===2?5123:5125):5126,
  count:i===3?tri.length:count,type:['VEC3','VEC3','VEC2','SCALAR'][i],
  ...(i===0?{min:box.min.toArray(),max:box.max.toArray()}:{})
 }))
 const image=append(jpeg)
 const out={asset:{version:'2.0',generator:'GS2 prepare-aquarium',copyright:credit.author,extras:{...credit,id}},
  scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name:key}],
  meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1,TEXCOORD_0:2},indices:3,material:0}]}],
  accessors,bufferViews:views,buffers:[{byteLength:size}],images:[{bufferView:image,mimeType:'image/jpeg'}],
  textures:[{source:0}],materials:[{doubleSided:true,pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:.68}}]}
 const bytes=pack(out,buffers)
 writeFileSync('public/fish/'+id+'.glb',bytes)
 console.log(key,tri.length/3,'삼각형',Math.round(bytes.length/1024),'KiB')
 return [key,id,credit.author.split(' (https:')[0],credit.source,credit.title]
}
const rows=picks.map(convert)
const header="// tools/prepare-aquarium.mjs로 생성. 원본별 작가, 출처와 이용 조건은 public/fish/LICENSE.txt에 수록.\n"
writeFileSync('src/field/terrarium/fishSources.ts',header+
 'const sources:[string,number,string,string,string][]=[\n '+rows.map(row=>JSON.stringify(row)).join(',\n ')+'\n]\n'+
 'export const importedFish=Object.fromEntries(sources.map(([key,id])=>[key,id]))\n'+
 'export const fishCredits=new Map(sources.map(([key,,artist,url])=>[key,{artist,url,cc0:false}]))\n')
const license='public/fish/LICENSE.txt',marker='수족관 외부 모델 · CC BY 4.0'
writeFileSync(license,readFileSync(license,'utf8').split(marker)[0].trimEnd()+'\n\n'+marker+'\n'+
 'https://creativecommons.org/licenses/by/4.0/\nObjaverse 1.0 · https://huggingface.co/datasets/allenai/objaverse\n'+
 'Changes: removed reference geometry, aligned and simplified meshes, packed textures, added swimming animations and thumbnails.\n\n'+
 rows.map(([,id,name,url,title])=>id+'.glb · '+title+'\n'+name+'\n'+url+'\n').join('\n'))
