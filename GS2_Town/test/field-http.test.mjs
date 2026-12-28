import test from 'node:test'
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {request} from 'node:http'
import {mkdtempSync,rmSync,cpSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {setTimeout as pause} from 'node:timers/promises'
import {copyServer} from './server-files.mjs'

test('로컬 스트림만 같은 포트의 출처를 허용하고 학생 요청과 역할별 배치를 구분한다',{timeout:15000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'gs2-http-'))
 await copyServer(dir)
 cpSync('public/map',join(dir,'dist/map'),{recursive:true})
 writeFileSync(join(dir,'dist/index.html'),'')
 const server=spawn(process.execPath,['server/main.mjs'],{cwd:dir,
  env:{...process.env,GS2_PORT:'0',GS2_FIELD_FILE:join(dir,'edits.json')},windowsHide:true,stdio:['ignore','pipe','pipe']
 })
 t.after(async()=>{
  if(server.exitCode===null&&server.signalCode===null){
   const done=once(server,'exit')
   server.kill()
   await done
  }
  rmSync(dir,{recursive:true,force:true})
 })
 let output=''
 server.stdout.on('data',b=>output+=b)
 server.stderr.on('data',b=>output+=b)
 let port
 for(let n=0;n<150&&!port&&server.exitCode===null;n++){
  await pause(50)
  port=output.match(/http:\/\/127\.0\.0\.1:(\d+)/)?.[1]
 }
 assert.ok(port,output)
 const base='http://127.0.0.1:'+port
 const query='?as=student&who=s07&pane=field-test'
 const send=(path,headers={},data)=>new Promise((resolve,reject)=>{
  const req=request(base+path,{headers,method:data?'POST':'GET'},res=>{
   if(res.headers['content-type']?.startsWith('text/event-stream')){
    t.after(()=>res.destroy())
    res.once('data',()=>resolve(res))
    return
   }
   let body=''
   res.setEncoding('utf8')
   res.on('data',s=>body+=s)
   res.on('end',()=>resolve({statusCode:res.statusCode,headers:res.headers,body:JSON.parse(body)}))
  })
  req.on('error',reject)
  if(data)req.setHeader('Content-Type','application/json')
  req.end(data?JSON.stringify(data):undefined)
 })
 const stream='/api/stream'+query
 const host='student-s07.localhost:'+port
 for(const origin of [base,'http://localhost:'+port,'http://teacher-s01.localhost:'+port]){
  const res=await send(stream,{host,origin})
  assert.equal(res.statusCode,200)
  assert.equal(res.headers['access-control-allow-origin'],origin)
  res.destroy()
 }
 for(const origin of ['http://localhost:1','http://a.b.localhost:'+port,'http://localhost.invalid:'+port,'https://localhost:'+port,'null']){
  assert.equal((await send(stream,{host,origin})).statusCode,403)
 }
 assert.equal((await send(stream,{host:'other.localhost.invalid:'+port,origin:base})).statusCode,403)
 const health=await send('/api/health',{host,origin:base})
 assert.equal(health.body.build,'2027.3.0')
 assert.equal(health.headers['access-control-allow-origin'],undefined)
 const {body:{epoch}}=await send('/api/state'+query)
 const action={epoch,id:'field-test-1',type:'tool',data:{tool:'net'}}
 assert.equal((await send('/api/field'+query,{},action)).body.ok,false)
 const student=await send(stream,{host,origin:base})
 await send('/api/event'+query,{},{epoch,id:'join-test-1',type:'join'})
 const ok=await send('/api/field'+query,{},action)
 assert.deepEqual(ok.body,{ok:true,tool:'net'})
 assert.deepEqual((await send('/api/field'+query,{},{...action,data:{tool:'weapon'}})).body,ok.body)
 assert.equal((await send('/api/field?as=teacher',{},action)).statusCode,403)
 assert.equal((await send('/api/field?as=tv',{},action)).statusCode,403)
 const patch={digs:[{id:'secret',x:33,z:70}],litter:{off:['hidden']}}
 const edit=await send('/api/event?as=teacher',{},{epoch,id:'edit-test-1',type:'field-layout',data:{patch}})
 assert.equal(edit.body.changed,true)
 for(const as of ['student','tv','teacher']){
  const layout=await send('/api/field/layout?as='+as,{origin:base})
  assert.equal(layout.headers['access-control-allow-origin'],undefined)
  const value=as==='teacher'?layout.body.layout:layout.body
  assert.deepEqual(value.digs,as==='teacher'?patch.digs:undefined)
  assert.deepEqual(value.litter,as==='teacher'?patch.litter:undefined)
 }
 // 편집기는 기본값과 달라진 항목 전체를 보낸다. 빠진 항목은 기본값으로 돌아가고 잘못된 항목은 번호로 알려 준다.
 const whole=(id,extra)=>send('/api/event?as=teacher',{},{epoch,id,type:'field-layout',data:{patch:{schema:'gs2-field-1',mapVersion:'한빛마을-900',...extra}}})
 const wrong=await whole('edit-test-2',{arenas:[{id:'lawn',name:'꼬인 경기장',xy:[[12,62],[50,78],[50,62],[12,78]]}]})
 assert.equal(wrong.statusCode,409);assert.equal(wrong.body.at,'lawn')
 assert.equal((await whole('edit-test-3',{})).body.changed,true)
 const {body}=await send('/api/field/layout?as=teacher',{origin:base})
 assert.deepEqual(body.layout.digs,body.base.digs)
 student.destroy()
})
