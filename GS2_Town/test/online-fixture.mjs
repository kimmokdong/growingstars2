// 로컬 TLS와 가상 학급을 한 시험 안에서만 쓴다.
import http from 'node:http'
import https from 'node:https'
import {once} from 'node:events'
import {spawn,execFileSync} from 'node:child_process'
import {mkdtempSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {randomBytes} from 'node:crypto'
import assert from 'node:assert/strict'
const host='127.0.0.1'
const bind=async server=>{
 server.listen(0,host)
 await once(server,'listening')
 return server.address().port
}
export const secret=()=>randomBytes(18).toString('base64url')
export const pupils=Array.from({length:24},(_,i)=>{
 const n=String(i+1).padStart(2,'0')
 return {slot:'s'+n,id:'star'+n,nickname:'새싹'+n,password:String(1234)}
})

export async function fixture(cwd=process.cwd(),prepare){
 const dir=mkdtempSync(join(tmpdir(),'gs2-online-')),folder=join(dir,'class')
 const key=join(dir,'key.pem'),cert=join(dir,'cert.pem')
 execFileSync('openssl',['req','-x509','-newkey','rsa:2048','-nodes','-days','1','-subj','/CN=localhost','-keyout',key,'-out',cert],{stdio:'ignore',windowsHide:true})
 const tmp=http.createServer(),port=await bind(tmp)
 await new Promise(r=>tmp.close(r))
 const addresses=new Map()
 const proxy=https.createServer({key:readFileSync(key),cert:readFileSync(cert)},(req,res)=>{
  const address=addresses.get(req.headers['x-test-client'])??req.socket.remoteAddress
  delete req.headers['x-test-client']
  const upstream=http.request({host,port,method:req.method,path:req.url,headers:{...req.headers,
   'x-forwarded-proto':'https','x-forwarded-for':address}},r=>{
   res.writeHead(r.statusCode,r.headers)
   r.pipe(res)
   r.on('error',()=>res.destroy())
  })
  upstream.on('error',()=>{res.writeHead(502);res.end()})
  res.on('close',()=>upstream.destroy())
  req.pipe(upstream)
 })
 const authority=host+':'+await bind(proxy),origin='https://'+authority
 const env={...process.env,GS2_ORIGIN:origin,GS2_TRUST_PROXY:host,GS2_HOST:host,GS2_DATA_DIR:folder,PORT:String(port)}
 let proc,setup
 const probe=`const actual=Date.now
 process.on('message',m=>{
  if(m==='stop')return process.emit('SIGTERM')
  if(m.now){const offset=m.now-actual();Date.now=()=>actual()+offset;return process.send({ok:true})}
  process.send({cpu:process.cpuUsage(),rss:process.memoryUsage().rss,peak:process.resourceUsage().maxRSS*1024})
 })`
 async function start(){
  setup=undefined
  proc=spawn(process.execPath,['--import','data:text/javascript,'+encodeURIComponent(probe),'server/main.mjs','--online'],
   {cwd,env,windowsHide:true,stdio:['ignore','pipe','pipe','ipc']})
  let output=''
  await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error('온라인 서버 시간 초과')),30000)
   proc.stderr.on('data',b=>{if(!String(b).includes('MODULE_TYPELESS_PACKAGE_JSON'))console.error('서버 진단 메시지 발생')})
   proc.stdout.on('data',b=>{
    output+=b
    setup=output.match(/일회용 설정 코드 (\S+)/)?.[1]
    if(output.includes('온라인 학급 준비 완료')){clearTimeout(timer);resolve()}
   })
   proc.once('exit',()=>{clearTimeout(timer);reject(Error('온라인 서버 시작 실패'))})
  })
 }
 async function stop(){
  if(!proc||proc.exitCode!==null)return
  const end=once(proc,'exit'),time=performance.now()
  if(process.platform==='win32')proc.send('stop')
  else proc.kill('SIGTERM')
  const [status]=await end
  assert.equal(status,0)
  assert.ok(performance.now()-time<5000)
 }
 const clients=new Set()
 function client(address){
  const jar=new Map(),agent=new https.Agent({keepAlive:true,rejectUnauthorized:false})
  const key=secret()
  if(address)addresses.set(key,address)
  clients.add(agent)
  function request(path,body,headers={},stream=false){
   return new Promise((resolve,reject)=>{
    const data=body===undefined?null:JSON.stringify(body)
    const req=https.request(origin+path,{agent,method:data?'POST':'GET',
     headers:{cookie:Array.from(jar,([k,v])=>k+'='+v).join('; '),...(address&&{'x-test-client':key}),...(data&&{'content-type':'application/json',origin,'content-length':Buffer.byteLength(data)}),...headers}},res=>{
     for(const raw of res.headers['set-cookie']??[]){
      const [name,value]=raw.split(';')[0].split('=')
      jar.set(name,value)
     }
     if(stream&&res.statusCode===200)return resolve(res)
     const chunks=[]
     res.on('data',b=>chunks.push(b))
     res.on('error',reject)
     res.on('end',()=>{
      const raw=Buffer.concat(chunks)
      const json=res.headers['content-type']?.includes('application/json')&&!res.headers['content-encoding']
      resolve({status:res.statusCode,headers:res.headers,data:json&&raw.length?JSON.parse(raw):raw,up:Buffer.byteLength(data??'')})
     })
    })
    req.on('error',reject)
    req.end(data)
   })
  }
  return {jar,request,async ok(...args){
   const r=await request(...args)
   assert.ok(r.status>=200&&r.status<300,args[0].split('?')[0]+' '+r.status)
   return r.data
  }}
 }
 async function enroll(rows=pupils){
  const teacher=client(),password=secret()
  await teacher.ok('/api/login',{role:'teacher',setup,password})
  const {code,revision}=await teacher.ok('/api/accounts',{action:'save',revision:0,rows})
  return {teacher,password,code,revision}
 }
 try{await prepare?.(folder);await start()}catch(e){proxy.close();throw e}
 return {origin,authority,env,folder,dir,port,client,start,stop,enroll,get setup(){return setup},
  async time(now){const msg=once(proc,'message');proc.send({now});await msg},
  async sample(){const msg=once(proc,'message');proc.send('stats');return (await msg)[0]},
  async close(){for(const agent of clients)agent.destroy();proxy.close();proxy.closeAllConnections();await stop()}}
}
