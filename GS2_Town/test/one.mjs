import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {setTimeout as pause} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('..',import.meta.url)))
// 열려 있는 학급에 어떤 명령도 보내지 않고 단일 시나리오를 검증한다.
const [key,...flags]=process.argv.slice(2)
assert.match(key,/^[a-zA-Z0-9_-]+$/)
const source=flags.includes('--source')
let cwd=process.cwd()
if(source){
  // 개발 서버의 자동 갱신과 최적화 도중에도 검증하려는 한 버전을 그대로 유지한다.
  const {build}=await import('vite')
  const {mkdir,copyFile,readdir}=await import('node:fs/promises')
  const {resolve}=await import('node:path')
  cwd=resolve('evidence/candidates',key)
  await mkdir(resolve(cwd,'server'),{recursive:true})
  await build({logLevel:'error',build:{outDir:resolve(cwd,'dist'),emptyOutDir:false}})
  for(const file of await readdir('server'))if(file.endsWith('.mjs'))await copyFile(resolve('server',file),resolve(cwd,'server',file))
}
const server=spawn(process.execPath,['server/main.mjs'],{cwd,env:{...process.env,GS2_PORT:'0',GS2_LOAD:['class24','class-pages'].includes(key)?'1':'0'},windowsHide:true,stdio:['ignore','pipe','inherit']})
try{
 let info=''
 server.stdout.on('data',b=>info+=b)
 for(let i=0;i<100&&!info.includes('http://127.0.0.1:');i++)await pause(100)
 const base=info.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
 assert.ok(base,'로컬 서버 확인')
 const health=await fetch(base+'/api/health').then(r=>r.json())
 assert.equal(health.app,'gs2-town')
 assert.equal(health.dev,false)
 const run=spawn(process.execPath,['test/'+key+'.mjs',...flags],{
   env:{...process.env,GS2_URL:base,GS2_ROOM:key==='recall'?'test2':'test'},stdio:'inherit',windowsHide:true})
 const [code]=await once(run,'close')
 process.exitCode=code??1
}finally{
 if(server.exitCode===null)server.kill()
}
