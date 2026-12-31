import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,readdirSync,statSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {request} from 'node:http'
import {randomUUID} from 'node:crypto'
import {seatsFor,collision,DESK,DOORS,TERRARIUM,AQUARIUM} from '../src/school/layout.ts'
import {start,login} from './demo-server.mjs'

test('데모 학급의 접속, 권한, 구역 설정과 휘발성 기록',{timeout:55000},async t=>{
 const dir=mkdtempSync(join(tmpdir(),'gs2-demo-'))
 const file=join(dir,'teacher.txt')
 const host='school.example',origin='https://'+host,env={GS2_PUBLIC_HOST:host}
 let server,base
 const streams=[]
 t.after(async()=>{
  for(const s of streams)s.destroy()
  await server?.stop()
  assert.deepEqual(readdirSync(dir),['teacher.txt'])
  rmSync(dir,{recursive:true,force:true})
 })
 async function boot(args=[]){
  server=start(dir,args,env)
  base=await server.ready()
 }
 async function stop(signal){
  await server.stop(signal)
  assert.deepEqual(readdirSync(dir),['teacher.txt'])
  server=undefined
 }
 const send=(path,cookie,body,headers={})=>new Promise((resolve,reject)=>{
  const req=request(base+path,{method:body?'POST':'GET',headers:{
   ...(cookie&&{cookie}),...(body&&{'Content-Type':'application/json'}),...headers
  }},res=>{
   if(res.headers['content-type']?.startsWith('text/event-stream')){
    streams.push(res)
    res.once('data',()=>resolve(res))
    return
   }
   let text=''
   res.setEncoding('utf8')
   res.on('data',b=>text+=b)
   res.on('end',()=>resolve({statusCode:res.statusCode,headers:res.headers,text}))
  })
  req.on('error',reject)
  req.end(body?JSON.stringify(body):undefined)
 })
 const check=async(status,...args)=>{
  const res=await send(...args)
  assert.equal(res.statusCode,status,args[0])
  assert.equal(res.headers['x-robots-tag'],'noindex, nofollow')
  assert.equal(res.headers['x-frame-options'],'SAMEORIGIN')
  return res
 }
 const state='/api/state?room=stars&as=teacher'
 const closed=['oreum','yadang','lakeWest','lakeEast','south']
 await start(dir,['--online']).failed(/--online과 --demo는 함께 실행/)
 for(const flag of ['--dev','--pilot8'])await start(dir,[flag]).failed(/함께 실행/)
 await start(dir,[],{GS2_LOAD:'1'}).failed(/함께 실행/)
 await boot()
 const password=readFileSync(file,'utf8').trim()
 assert.equal(password.length,10)
 if(process.platform!=='win32')assert.equal(statSync(file).mode&0o777,0o600)
 const folders=readdirSync(dir).filter(n=>n.startsWith('gs2-demo-'))
 assert.equal(folders.length,1)
 assert.deepEqual(readdirSync(join(dir,folders[0])),[])
 await start(dir,[],{GS2_PORT:new URL(base).port}).failed(/포트/)
 await check(200,'/api/health')
 const teacher=await login(base,'teacher',password)
 const student=await login(base,'3326')
 for(const cookie of [teacher,student]){
  for(const path of ['/api/status','/api/accounts','/api/accounts?room=stars&as=teacher'])
   await check(404,path,cookie)
  await check(404,'/api/accounts',cookie,{action:'rotate'})
 }
 const pub={host,origin}
 const credentials={id:'3326',password:'1234'}
 for(const id of ['3300','3327','teacher','3301x'])await check(401,'/api/login',null,{...credentials,id})
 await check(401,'/api/login',null,{id:'3301',password:'틀린 비밀번호'})
 const secure=(await check(200,'/api/login',null,credentials,pub)).headers['set-cookie'][0]
 assert.match(secure,/HttpOnly; SameSite=Strict; Path=\/; Secure$/)
 await check(200,'/api/health',null,null,{host})
 await check(200,state,teacher,null,pub)
 for(const headers of [{host:'other.example'},{host,origin:'http://'+host},{host,origin:'https://other.example'},{origin},{origin:'null'}])
  await check(403,'/api/health',null,null,headers)
 for(const path of ['/building-map.html','/assets-lab','/release.json','/%72elease.json'])await check(404,path,teacher)
 const own='/student?room=stars&who=s26'
 assert.equal((await check(302,'/',student)).headers.location,own)
 assert.equal((await check(302,'/student?who=s01',student)).headers.location,own)
 for(const [cookie,role] of [[null,'guest'],[student,'student'],[teacher,'teacher']]){
  const page=await check(200,'/?login=1',cookie)
  assert.equal(page.headers['cache-control'],'no-store')
  assert.ok(page.text.includes('data-demo="'+role+'"'))
  assert.ok(!page.text.includes('data-online'))
  assert.ok(!page.text.includes(password))
  for(const path of [own,'/teacher','/tv']){
   const ok=role==='teacher'||role==='student'&&path===own
   const res=await check(ok?200:302,path,cookie)
   if(!ok)assert.equal(res.headers.location,'/')
  }
  for(const as of ['teacher','student','tv']){
   const status=!cookie?401:role==='student'&&as!=='student'?403:200
   for(const name of ['state','field/layout','stream']){
    const res=await check(status,'/api/'+name+'?room=stars&as='+as+'&who=s26',cookie)
    if(name==='stream'&&status===200)res.destroy()
   }
   if(status!==200)await check(status,'/api/event?room=stars&as='+as,cookie,{})
  }
 }
 for(const name of ['state','field/layout','stream','event','field','position','greet'])
  await check(403,'/api/'+name+'?room=stars&as=student&who=s01',student)
 await check(403,'/api/field/layout?as=teacher',student)
 await check(403,'/api/state?room=stars&as=student',student)
 for(const bad of [student.replace('s26','s01'),student.replace('student.s26','teacher'),teacher.slice(0,-1)+'x','gs2=teacher.abc'])
  await check(401,state,bad)
 await check(401,'/api/unknown')
 await check(401,'/api/logout',null,{})
 assert.match((await check(200,'/api/logout',student,{})).headers['set-cookie'][0],/Max-Age=0/)
 for(const room of ['demo','studio','test','class24','neighbor','traffic','stars&room=demo',''])
  await check(400,'/api/state?as=teacher&room='+room,teacher)
 await check(400,'/api/state?as=teacher',teacher)
 const first=JSON.parse((await check(200,state,teacher)).text)
 assert.deepEqual(first.closedDistricts,closed)
 assert.equal(first.pupils.length,26)
 const peers=await Promise.all(first.pupils.map(async(p,i)=>{
  assert.equal(p.name,String(3301+i))
  const cookie=await login(base,p.name)
  const q='?room=stars&as=student&who='+p.id+'&pane='+p.id
  await check(200,'/api/stream'+q,cookie)
  const event=(type,data)=>check(200,'/api/event'+q,cookie,{id:randomUUID(),epoch:first.epoch,type,data})
  assert.ok(JSON.parse((await event('join',{})).text).changed)
  return {cookie,q}
 }))
 assert.equal(JSON.parse((await check(200,state,teacher)).text).count,26)
 for(const {q,cookie} of peers.slice(-2)){
  const res=await check(409,'/api/event'+q,cookie,{id:randomUUID(),epoch:first.epoch,type:'school-plot',data:{}})
  assert.match(res.text,/1~24번/)
 }
 const change=await check(200,'/api/event?room=stars&as=teacher',teacher,{
  id:randomUUID(),epoch:first.epoch,type:'district-access',data:{closed:[],revision:first.layoutRev}
 })
 assert.ok(JSON.parse(change.text).changed)
 assert.deepEqual(readdirSync(join(dir,folders[0])),[])
 const stream='/api/stream?room=stars&as=tv'
 const open=await Promise.all(Array.from({length:54},()=>check(200,stream,teacher)))
 await check(503,stream,teacher)
 open[0].destroy()
 await check(200,stream,teacher)
 for(const s of streams)s.destroy()
 for(let i=0;i<100;i++)await check(401,'/api/login',null,{id:'3300'},{...pub,'x-forwarded-for':i+', 192.0.2.1'})
 await check(429,'/api/login',null,credentials,{...pub,'x-forwarded-for':'192.0.2.1'})
 await check(200,'/api/login',null,credentials,{...pub,'x-forwarded-for':'192.0.2.1, 192.0.2.2'})
 await stop('SIGINT')
 await boot()
 await check(401,state,teacher)
 await check(401,'/api/state?room=stars&as=student&who=s26',student)
 const fresh=await login(base,'teacher',password)
 const reset=JSON.parse((await check(200,state,fresh)).text)
 assert.equal(reset.count,0)
 assert.notEqual(reset.epoch,first.epoch)
 assert.deepEqual(reset.closedDistricts,closed)
 await stop()
 writeFileSync(file,'short')
 await start(dir).failed(/8자 이상/)
 writeFileSync(file,randomUUID())
 await boot()
 await check(401,'/api/login',null,{id:'teacher',password})
 await login(base,'teacher',readFileSync(file,'utf8'))
})

test('네 배치의 26석과 통로, 출입구, 유리장 확인',()=>{
 for(const layout of ['pairs','groups','single','u']){
  const seats=seatsFor(layout,26)
  assert.equal(seatsFor(layout).length,24)
  assert.equal(seats.length,26)
  const boxes=seats.map(p=>Math.abs(Math.sin(p.yaw))>.5?{...p,w:DESK.d,d:DESK.w}:{...p,w:DESK.w,d:DESK.d})
  for(const [i,a] of boxes.entries()){
   for(const b of [...boxes.slice(i+1),TERRARIUM,AQUARIUM]){
    assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2||Math.abs(a.z-b.z)>=(a.d+b.d)/2,layout+' '+(i+1))
   }
  }
  for(const seated of [true,false]){
   const walk=collision('class',seats,seats.map(()=>seated))
   for(const p of seats)assert.ok(walk(p.stand.x,p.stand.z,.22))
   for(const z of DOORS)assert.ok(walk(6.83,z,.22))
   for(const tank of [TERRARIUM,AQUARIUM])assert.ok(walk(-4.56,tank.z,.22))
  }
 }
})
