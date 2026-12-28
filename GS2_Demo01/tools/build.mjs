import {build} from 'vite'
import {readFile,writeFile,mkdir,readdir,rename} from 'node:fs/promises'
import {dirname,resolve,sep} from 'node:path'
import {createHash} from 'node:crypto'

// 시연 도중에도 여전히 열린 창이 이전 해시의 모듈을 요청할 수 있다.
// 새 파일들을 먼저 완성하고 마지막에 진입점만 교체한다. 포장할 때는 release.json만 따른다.
const started=performance.now()
const bundle=await build({build:{write:false,emptyOutDir:false},logLevel:'warn'})
const artifacts=(Array.isArray(bundle)?bundle:[bundle]).flatMap(v=>v.output)
const root=resolve('dist')
const files=[]
let changed=0
const encode=v=>Buffer.isBuffer(v)?v:Buffer.from(v)
async function writeSafe(name,bytes){
 const path=resolve(root,name)
 if(!path.startsWith(root+sep))throw Error('빌드 폴더 밖의 파일명 '+name)
 const old=await readFile(path).catch(e=>{if(e.code!=='ENOENT')throw e})
 if(old?.equals(bytes))return
 await mkdir(dirname(path),{recursive:true})
 const temp=path+'.gs2-'+process.pid
 await writeFile(temp,bytes)
 for(let i=0;;i++){
  try{await rename(temp,path);break}catch(e){
   if(i>8||!['EPERM','EBUSY','EACCES'].includes(e.code))throw e
   await new Promise(r=>setTimeout(r,55))
  }
 }
 changed++
}
const publish=async(name,content)=>{
 const data=encode(content)
 await writeSafe(name,data)
 files.push({name,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')})
}
async function assets(parent=''){
 const list=await readdir('public/'+parent,{withFileTypes:true})
 for(const item of list){
  const name=parent+item.name
  if(item.isDirectory())await assets(name+'/')
  else if(item.isFile())await publish(name,await readFile('public/'+name))
 }
}
await assets()
let html
for(const entry of artifacts){
 const {fileName}=entry
 const value=entry.type==='chunk'?entry.code:entry.source
 if(fileName==='index.html')html=value
 else await publish(fileName,value)
}
if(!html)throw Error('게임을 여는 index.html이 없습니다.')
await publish('index.html',html)
files.sort((a,b)=>a.name.localeCompare(b.name,'en'))
const hash=createHash('sha256').update(JSON.stringify(files)).digest('hex').slice(0,14)
await writeSafe('release.json',encode(JSON.stringify({hash,files},null,2)+'\n'))
const summary={hash,seconds:+((performance.now()-started)/1000).toFixed(3),node:process.version,changed,files:files.length,bytes:files.reduce((s,f)=>s+f.bytes,0)}
await mkdir('evidence',{recursive:true})
await writeFile('evidence/build.json',JSON.stringify(summary,null,2)+'\n')
console.log('새 빌드',hash,'·',summary.files+'개 파일 중 '+changed+'개 갱신 ·',(summary.bytes/1048576).toFixed(2)+' MiB · Vite와 파일 교체 '+summary.seconds+'초')
