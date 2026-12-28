import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {Classroom,ActionError,people} from './session.mjs'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
process.chdir(root)
const dev=process.argv.includes('--dev')
const host='127.0.0.1'
const defaultPort=Number(process.env.GS2_PORT||(dev?5297:5300))
const rooms=new Map(), clients=new Set(), release=new Map()
function getRoom(k){
 if(!rooms.has(k))rooms.set(k,new Classroom())
 return rooms.get(k)
}
const json=(r,status,value)=>{
 r.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
 r.end(JSON.stringify(value))
}
function push(client){
 const {res,room,as,who}=client
 res.write('id: '+room.s.epoch+'-'+room.s.rev+'\nevent: state\ndata: '+JSON.stringify(room.snapshot(as,who))+'\n\n')
}
function notify(room){for(const c of clients)if(c.room===room)push(c)}
const beat=setInterval(()=>{
 for(const r of rooms.values())if(r.tick())notify(r)
},125)
beat.unref()
setInterval(()=>{for(const c of clients)c.res.write(': heartbeat\n\n')},10000).unref()
const pages=new Set(['/','/student','/teacher','/tv','/assets-lab'])
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json; charset=utf-8','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.webm':'video/webm','.geojson':'application/geo+json'}
async function payload(req){
 const parts=[];let size=0
 for await(const buf of req){size+=buf.length;if(size>170000)throw new ActionError('요청 크기를 줄여 주세요.');parts.push(buf)}
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{throw new ActionError('잘못된 요청이에요.')}
}
async function api(req,res,url){
 const {pathname,searchParams:q}=url
 if(pathname==='/api/health')return json(res,200,{app:'gs2-demo01',dev,build:'2027.1.3',port:server.address().port})
 const as=q.get('as'),who=q.get('who')||'s01',key=q.get('room')||'demo'
 if(!['teacher','tv','student'].includes(as)||!people.includes(who)||!['demo','studio','neighbor','test','test2'].includes(key))return json(res,400,{error:'시연 주소를 확인해 주세요.'})
 const room=getRoom(key)
 if(room.tick())notify(room)
 const tag=key+'-'+who
 if(req.method==='GET'&&pathname==='/api/stream'){
  res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'})
  res.write('retry: 800\n\n')
  const client={res,room,as,who}
  clients.add(client)
  if(as==='student'){clearTimeout(release.get(tag));release.delete(tag)}
  push(client)
  res.once('close',()=>{
   clients.delete(client)
   if(as!=='student'||[...clients].some(c=>c.room===room&&c.as===as&&c.who===who))return
   const timer=setTimeout(()=>{release.delete(tag);if(room.disconnect(who))notify(room)},5500)
   release.set(tag,timer)
  })
  return
 }
 if(req.method==='GET'&&pathname==='/api/state')return json(res,200,room.snapshot(as,who))
 if(req.method!=='POST'||!/^application\/json/.test(req.headers['content-type']||''))return json(res,405,{error:'잘못된 요청이에요.'})
 const body=await payload(req)
 if(pathname==='/api/position'&&as==='student'){
  const position=body.epoch===room.s.epoch&&room.position(who,body)
  if(position)for(const c of clients)if(c.as==='student'&&c.room===room&&c.who!==who){
   const p=room.pupil(c.who)
   if(p.online&&p.zone===position.zone)c.res.write('event: move\ndata: '+JSON.stringify({id:who,...position})+'\n\n')
  }
  res.writeHead(204);res.end();return
 }
 if(pathname!=='/api/event')return json(res,404,{error:'없는 주소입니다.'})
 const result=room.command(as,who,body)
 if(result.changed)notify(room)
 json(res,200,{...result,state:room.snapshot(as,who)})
}
const dist=path.join(root,'dist')
let vite
const server=http.createServer(async(req,res)=>{
 try{
  if(!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(req.headers.host||''))return json(res,403,{error:'로컬 전용입니다.'})
  const origin='http://'+req.headers.host
  if(req.headers.origin&&req.headers.origin!==origin)return json(res,403,{error:'같은 로컬 주소에서 실행해 주세요.'})
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  const url=new URL(req.url,origin)
  if(url.pathname.startsWith('/api/'))return await api(req,res,url)
  if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
  if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'읽기 전용'})
  if(vite)return vite.middlewares(req,res)
  let f=decodeURIComponent(url.pathname.replace(/\/$/,'')||'/')
  if(pages.has(f))f='/index.html'
  const target=path.resolve(dist,'.'+f)
  if(!target.startsWith(dist+path.sep)||!fs.statSync(target,{throwIfNoEntry:false})?.isFile())return json(res,404,{error:'파일을 찾지 못했습니다.'})
  res.writeHead(200,{'Content-Type':mime[path.extname(f).toLowerCase()]||'application/octet-stream','Cache-Control':f.startsWith('/assets/')?'public, max-age=86400':'no-cache'})
  if(req.method==='HEAD')return res.end()
  fs.createReadStream(target).pipe(res)
 }catch(e){
  if(res.headersSent){res.end();return}
  const known=e instanceof ActionError
  if(!known)console.error(e)
  json(res,known?409:500,{error:known?e.message:'요청을 처리하지 못했어요.'})
 }
})
if(dev){
 const {createServer}=await import('vite')
 vite=await createServer({root,appType:'spa',server:{middlewareMode:true,hmr:false,watch:{ignored:['**/evidence/**','**/mapping/**','**/test/**','**/tools/**']}}})
}else if(!fs.existsSync(path.join(dist,'index.html'))){
 console.error('먼저 npm run build를 실행해 주세요.');process.exit(1)
}
function links(port,reused){
  const base='http://'+host+':'+port
  console.log('\n그로잉스타즈 2 · 시연 학급 · '+(dev?'개발용':'최적화 빌드')+(reused?' · 실행 중인 학급 연결':''))
  for(const [name,url]of Object.entries({'실행 도구':'/','학생 게임':'/student','교사 관리':'/teacher','교실 TV':'/tv'}))console.log('  '+name+'  '+base+url)
  if(!reused)console.log('이 창을 열어 두세요. Ctrl+C로 종료하면 이 가상 학급이 초기화됩니다.\n')
  const all=process.argv.includes('--all')
  if((all||process.argv.includes('--open'))&&process.platform==='win32'&&!process.argv.includes('--check')){
    import('node:child_process').then(({spawn})=>{
     const urls=all?['/','/teacher','/tv','/student']:['/']
     urls.forEach((url,i)=>setTimeout(()=>{
       const child=spawn('rundll32.exe',['url.dll,FileProtocolHandler',base+url],{windowsHide:true,stdio:'ignore'})
       child.on('error',()=>console.log('브라우저 주소창에 직접 여세요. '+base+url));child.unref()
     },i*370))
    })
  }
}
async function listen(port){
 // 브라우저를 다시 열어도 실행된 서버와 같은 반을 사용한다.
 const fail=async e=>{
   server.removeListener('listening',ready)
   if(e.code!=='EADDRINUSE'||port>=defaultPort+18)throw e
   if(!dev){
    try{
     const res=await fetch('http://'+host+':'+port+'/api/health',{signal:AbortSignal.timeout(450),redirect:'error'})
     const running=await res.json()
     if(running.app==='gs2-demo01'&&running.build==='2027.1.3'&&!running.dev&&running.port===port){
       links(port,true);return
     }
    }catch{}
   }
   return listen(port+1)
 }
 const ready=()=>{
  server.removeListener('error',fail)
  links(server.address().port,false)
  if(process.argv.includes('--check'))server.close()
 }
 server.once('error',fail)
 server.once('listening',ready)
 server.listen(port,host)
}
await listen(defaultPort)
