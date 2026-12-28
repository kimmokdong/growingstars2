import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {once} from 'node:events'
import {readFile,mkdir,writeFile,readdir} from 'node:fs/promises'
import {resolve,sep} from 'node:path'
import assert from 'node:assert/strict'
import {setTimeout as pause} from 'node:timers/promises'
import {fileURLToPath} from 'node:url'
import {serverFiles} from './server-files.mjs'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const full=process.argv.includes('--full')
const parallel=full&&process.argv.includes('--parallel')
const resume=full&&process.argv.includes('--resume')
const smoke=process.argv.includes('--smoke')
const folder='evidence/'+(process.argv.includes('--neighborhood')?'renewal/final/':process.argv.includes('--renewal')?'renewal/':'')+(full?'verified':smoke?'smoke':'verify')
await mkdir(folder,{recursive:true})
const manifest=JSON.parse(await readFile('dist/release.json','utf8'))
const summary={build:manifest.hash,node:process.version,checked:0,tests:[],passed:false}
const names=new Set()
for(const {name,bytes,sha256} of manifest.files){
 assert.ok(!names.has(name)&&resolve('dist',name).startsWith(resolve('dist')+sep))
 const data=await readFile('dist/'+name)
 assert.equal(data.length,bytes,name+' 크기')
 assert.equal(createHash('sha256').update(data).digest('hex'),sha256,name+' 원본 대조')
 names.add(name);summary.checked++
}
for(const file of ['catalog/index.json','index.html','mark.svg','licenses/nature.txt','licenses/libraries.txt'])assert.ok(names.has(file))
console.log('빌드 무결성',summary.build,summary.checked+'개 파일')
const begin=Date.now()
const servers=[]
const hash=async path=>createHash('sha256').update(await readFile(path)).digest('hex')
const dependencies=['test/driver.mjs','test/routes.mjs','test/watch-model.mjs','test/capture.mjs',
 'test/server-files.mjs',...await serverFiles()]
summary.environment=await Promise.all(dependencies.map(hash))
const prior=resume?await readFile(folder+'/results.json','utf8').then(JSON.parse).catch(()=>null):null
const same=prior?.build===manifest.hash&&JSON.stringify(prior.environment)===JSON.stringify(summary.environment)&&prior.node===summary.node
async function node(label,args,extra={}){
 const start=Date.now()
 console.log('\n검사 시작',label)
 const child=spawn(process.execPath,args,{stdio:['ignore','pipe','pipe'],windowsHide:true,env:{...process.env,GS2_FILM:'',...extra}})
 let text=''
 for(const pipe of [child.stdout,child.stderr]){
  pipe.setEncoding('utf8')
  pipe.on('data',chunk=>{
    text+=chunk
    process.stdout.write(chunk)
  })
 }
 const [code]=await once(child,'close')
 await writeFile(folder+'/'+label+'.txt',text)
 const row={label,exit:code,seconds:(Date.now()-start)/1000}
 if(label!=='unit')row.script=await hash('test/'+label+'.mjs')
 if(label==='unit')row.total=Number(text.match(/tests (\d+)/)?.[1]??0)
 summary.tests.push(row);assert.equal(code,0,label+' 검사 실패')
}
async function launch(){
 // 별도 프로세스와 OS가 지정한 빈 포트만 사용한다. 선생님의 실행 중 시연 학급에 연결하지 않는다.
  const server=spawn(process.execPath,['server/main.mjs'],{windowsHide:true,env:{...process.env,GS2_FIELD_FILE:resolve(folder,'field-test-'+process.pid+'.json'),GS2_PORT:'0',GS2_LOAD:'1'},stdio:['ignore','pipe','pipe']})
 servers.push(server)
 let intro=''
 server.stdout.on('data',b=>intro+=b)
 server.stderr.on('data',b=>process.stderr.write(b))
 const until=Date.now()+10000
 while(Date.now()<until){
   const url=intro.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
   if(url){
     const health=await fetch(url+'/api/health').then(r=>r.json())
     assert.equal(health.app,'gs2-town');assert.equal(health.dev,false)
     return url
   }
   if(server.exitCode!==null)break
   await pause(100)
 }
 throw Error('독립 검수용 서버를 시작하지 못했습니다. '+intro)
}
try{
 if(!smoke){
   const tests=(await readdir('test')).filter(p=>p.endsWith('.test.mjs')).sort().map(p=>'test/'+p)
   await node('unit',['--test',...tests])
 }
 const url=await launch()
 summary.base=url
 const run=async (base,checks)=>{
   for(const key of checks){
     const row=same&&prior.tests.find(t=>t.label===key&&t.exit===0&&t.validated)
     if(row&&row.script===await hash('test/'+key+'.mjs')){
       console.log('동일 빌드의 이전 통과 기록을 이어 사용',key)
       summary.tests.push({...row,reused:true})
       continue
     }
     await node(key,['test/'+key+'.mjs'],{GS2_URL:base,GS2_ROOM:key==='recall'?'test2':'test',GS2_EVIDENCE:folder+'/'+key,GS2_POINTS:'4'})
     if(!['screens','shared','restart'].includes(key)){
       const report=JSON.parse(await readFile(folder+'/'+key+'/browser.json','utf8'))
       assert.deepEqual(report.errors,[])
     }
     summary.tests.find(t=>t.label===key).validated=true
   }
 }
 const quick=['entrypoints','hub']
 if(!smoke)quick.push('catalog','classroom')
 if(full)quick.push('screens','notice','tv-day','shared','tablet','explore','atlas','seasons','sights','river','river-touch','gallery','arenas','seating','souvenir','greeting','duplicate','recovery')
 if(parallel){
    // 세 개의 독립된 로컬 서버로 새 방을 만들고 부하 시험만 마지막에 단독 실행한다.
    const second=await launch(),third=await launch()
    summary.independent=[url,second,third]
    const durations={entrypoints:12,hub:7,catalog:15,classroom:50,screens:9,notice:14,'tv-day':9,shared:24,tablet:85,explore:120,course:93,battle:62,restart:11,day:316,roundtrip:82,recall:220,
      atlas:38,seasons:42,sights:300,river:125,'river-touch':61,gallery:58,arenas:360,seating:205,souvenir:69,greeting:32,duplicate:52,recovery:43}
    const lanes=[url,second,third].map(address=>({address,total:0,tests:[]}))
    for(const [kind,secs] of Object.entries(durations).sort((a,b)=>b[1]-a[1])){
      const lane=[...lanes].sort((a,b)=>a.total-b.total)[0]
      const prev=same&&prior.tests.find(row=>row.label===kind&&row.exit===0&&row.validated)
      lane.tests.push(kind)
      if(!prev||prev.script!==await hash('test/'+kind+'.mjs'))lane.total+=secs
    }
    console.log('독립 시험반',lanes.map(l=>l.tests))
    // 한 시나리오가 실패해도 다른 독립 검사는 끝까지 실행하고 마지막에 모두 보고한다.
    const failed=[]
    await Promise.all(lanes.map(async lane=>{
      for(const kind of lane.tests){
        try{await run(lane.address,[kind])}
        catch(err){failed.push(err);console.error('검사 실패',kind,err.message)}
      }
    }))
    if(failed.length)throw new AggregateError(failed,'시나리오 검증 실패')
 }else{
    if(full)quick.push('course','battle','day','roundtrip','restart','recall')
    await run(url,quick)
 }
 if(full)await run(url,['perf','class24'])
 assert.equal((await readFile('dist/release.json','utf8')).trim(),JSON.stringify(manifest,null,2),'검증 도중 빌드 변경')
 assert.deepEqual(await Promise.all(dependencies.map(hash)),summary.environment,'검증 도중 서버 변경')
 summary.passed=true
}finally{
 for(const server of servers)if(server.exitCode===null){
   const done=once(server,'close')
   server.kill()
   await done
 }
 summary.seconds=(Date.now()-begin)/1000
 await writeFile(folder+'/results.json',JSON.stringify(summary,null,2)+'\n')
 console.log('검사 기록',folder+'/results.json',summary.passed?'통과':'중단',summary.seconds+'초')
}
