import fs from 'node:fs'
import path from 'node:path'
const base = '../GS2_Asset_Review'
const models=JSON.parse(fs.readFileSync(base+'/models/manifest.json','utf8'))
const stats=[]
for (const m of models){
 const b=fs.readFileSync(path.join(base,m.file))
 const n=b.readUInt32LE(12),g=JSON.parse(b.subarray(20,20+n))
 let file=b
 if(m.kind==='tree'){
  if(g.nodes[2]?.name!=='leaf_cards'||g.nodes[1]?.mesh!==0||g.meshes.length!==2)throw Error('잘못된 원본 '+m.key)
  const take=(i)=>{const v=g.bufferViews[i],ptr=28+n+(v.byteOffset??0);return b.subarray(ptr,ptr+v.byteLength)}
  const keep=[0,1,2,3,g.images[0].bufferView],ptrs=keep.map(take)
  let cursor=0
  g.bufferViews=keep.map((id,i)=>{
    const v={...g.bufferViews[id],byteOffset:cursor}
    cursor+=ptrs[i].length;return v
  })
  g.nodes=g.nodes.slice(0,2);g.nodes[0].children=[1];g.nodes[0].extras.variant='GS2 light'
  g.accessors=g.accessors.slice(0,4)
  for(const key of ['materials','meshes','textures','images','samplers'])g[key]=g[key].slice(0,1)
  g.images[0].bufferView=4;g.buffers[0].byteLength=cursor
  const text=Buffer.from(JSON.stringify(g),'utf8')
  const padded=Buffer.concat([text,Buffer.alloc((4-text.length%4)%4,32)])
  const bin=Buffer.concat([...ptrs,Buffer.alloc((4-cursor%4)%4)])
  const h=Buffer.alloc(20);h.write('glTF');h.writeUInt32LE(2,4);h.writeUInt32LE(28+padded.length+bin.length,8);h.writeUInt32LE(padded.length,12);h.write('JSON',16)
  const binHead=Buffer.alloc(8);binHead.writeUInt32LE(bin.length,0);binHead.write('BIN',4)
  file=Buffer.concat([h,padded,binHead,bin])
 }
 const name=path.basename(m.file)
 fs.writeFileSync('public/nature/'+name,file)
 stats.push({id:m.key,file:name,source:m.src,author:'dogfooter',license:'../licenses/nature.txt',triangles:m.body,bytes:file.length,leafCards:0})
}
fs.writeFileSync('public/nature/manifest.json',JSON.stringify(stats,null,2))
console.log('경량 8종',stats.reduce((n,x)=>n+x.triangles,0),'삼각형',stats.reduce((n,x)=>n+x.bytes,0),'bytes')
