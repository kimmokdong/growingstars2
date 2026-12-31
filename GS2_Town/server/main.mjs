import {online,guard,staticFiles} from './online.mjs'
import {Accounts,AccountError,fileStore,access} from './accounts.mjs'
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {SchoolTraffic,sendMovement} from './traffic.mjs'
import {pictureWriter} from './frames.mjs'
import {Classroom,ActionError} from './session.mjs'
import {StarsRoom} from './stars.mjs'
import {sameZone} from '../src/field/shared/people.ts'
import {visibleLayout} from './field/layout.mjs'
import {world,createWorld} from './world.mjs'
const build='2027.3.0'
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..')
process.chdir(root)
const dev=process.argv.includes('--dev')
const pilotLab=dev&&process.argv.includes('--pilot8')
const host=online?.host??'127.0.0.1'
let demo
if(process.argv.includes('--demo')){
 const {demoMode}=await import('./demo.mjs')
 try{demo=demoMode(json,payload)}catch(e){console.error(e.message);process.exit(1)}
}
const defaultPort=online?.port??Number(process.env.GS2_PORT||(demo?5304:dev?5303:5302))
const rooms=new Map(), clients=new Set(), release=new Map()
const capacityLab=!online&&process.env.GS2_LOAD==='1'
// 같은 가상 학생으로 창을 두 번 열어도 먼저 등교한 창에서만 조작한다.
// 새로고침으로 이전 연결이 닫혔을 때는 5.5초를 기다리지 않고 바로 이어 갈 수 있다.
const drivers=new Map()
let accounts,closing=false,saveWarning=false
function revoke(session){
 for(const c of clients)if(c.session===session){
  clients.delete(c)
  c.res.end('event: revoked\ndata: {}\n\n')
 }
 const tag='stars-'+session.slot,room=rooms.get('stars')
 if(room&&drivers.has(tag)&&!connected(tag,drivers.get(tag))){
  hold(tag);drivers.delete(tag)
  if(room.disconnect(session.slot))notify(room,true)
 }
}
if(online){
 try{
  accounts=new Accounts(fileStore(path.join(online.folder,'accounts.json')),revoke)
  if(process.argv.includes('--reset-teacher')){
   accounts.reset()
   console.log('교사 로그인을 초기화했습니다. 서버를 다시 시작해 설정 코드를 확인하세요.')
   process.exit(0)
  }
 }catch{console.error('계정 원본과 예비본 또는 저장 권한을 확인하세요.');process.exit(1)}
}
function connected(tag,pane){
 for(const c of clients)if(c.as==='student'&&c.tag===tag&&c.pane===pane&&!c.res.destroyed)return true
 return false
}
function hold(tag){
 clearTimeout(release.get(tag));release.delete(tag)
}
function reserve(tag,pane){
 hold(tag)
 drivers.set(tag,pane)
}
function leave(tag,room,who,pane){
 if(room.failed||drivers.get(tag)!==pane||connected(tag,pane))return
 // 재접속을 기다리는 동안에도 확인 중인 기증과 관찰은 즉시 중단한다.
 room.field.modules.terrarium.leave(room.pupil(who))
 hold(tag)
 if(room.field.modules.tag.has(room.pupil(who))){
  drivers.delete(tag)
  if(room.disconnect(who))notify(room,true)
  return
 }
 const timer=setTimeout(()=>{
  release.delete(tag)
  if(drivers.get(tag)!==pane||connected(tag,pane))return
  drivers.delete(tag)
  if(room.disconnect(who))notify(room,true)
 },5500)
 release.set(tag,timer)
}
function getRoom(k){
 if(!rooms.has(k)){
  const traffic=pilotLab&&k==='traffic'
  const room=k==='stars'
   ?(demo?demo.room():new StarsRoom(online?path.join(online.folder,'class.json'):undefined,Date.now(),{rows:accounts?.data.rows}))
   :new Classroom(Date.now(),k==='class24'||traffic,pilotLab&&(k==='test'||traffic)?createWorld(process.env.GS2_FIELD_FILE,true):undefined)
  if(traffic||room.persistent)room.traffic=new SchoolTraffic(Date.now())
  rooms.set(k,room)
 }
 return rooms.get(k)
}
function json(r,status,value){
 r.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
 r.end(JSON.stringify(value))
}
function snapshot(room,as,who){
 const data=room.snapshot(as,who)
 if(as==='teacher'&&room.persistent)data.saveWarning=saveWarning
 return data
}
function push(client){
 const {res,room,as,who}=client
 const data=snapshot(room,as,who)
 res.write('id: '+room.s.epoch+'-'+room.s.rev+'\nevent: state\ndata: '+JSON.stringify(client.pack?client.pack(data):data)+'\n\n')
}
function notify(room,background=false){
 // 방송과 성공 응답은 저장 이후에만 보낸다. 기록 실패 시 이 세션을 폐기하고
 // 연결이 돌아오면 새 번호로 마지막 정상 저장 상태를 불러온다.
 if(room.persistent){
  try{if(room.save())saveWarning=false}catch(error){
   saveWarning=true
   console.error('지속 학급 저장 실패',error.message)
   room.failed=true
   rooms.delete('stars')
   for(const tag of drivers.keys())if(tag.startsWith('stars-')){hold(tag);drivers.delete(tag)}
   for(const c of clients)if(c.room===room){
    clients.delete(c);c.res.end()
   }
   if(background)return
   throw new ActionError('학급을 저장하지 못했어요. 저장 폴더와 다른 실행 창을 확인해 주세요.')
  }
 }
 for(const c of clients)if(c.room===room)push(c)
}
function live(client,now){
 const {room,as,who,res,previous}=client
 const data=room.field.live(as,who,now,previous)
 if(data)res.write('event: field\ndata: '+JSON.stringify(data)+'\n\n')
}
function sendClock(c,now){
 if(c.as!=='student'||!c.room.traffic)return
 const clock=c.room.traffic.clock
 if(clock===c.clock&&now-c.clockAt<10000)return
 c.clockAt=now;c.clock=clock
 c.res.write('event: traffic\ndata: '+JSON.stringify({...clock,now})+'\n\n')
}
// 종료 시 로그인은 유지하고 학생의 실시간 연결과 활동만 정리한다.
function checkHours(now){
 const room=rooms.get('stars')
 if(!room)return
 const {rest,warning,closing}=access(accounts.data.hours,now)
 const next=warning?closing:0
 let changed=(room.closingAt??0)!==next
 room.closingAt=next
 if(rest){
  for(const c of clients)if(c.as==='student'){
   clients.delete(c)
   c.res.end('event: revoked\ndata: {}\n\n')
  }
  for(const p of room.s.pupils)if(p.online){
   const key='stars-'+p.id
   hold(key);drivers.delete(key)
   room.disconnect(p.id,now);changed=true
  }
 }
 if(changed){room.changed(now);notify(room,true)}
}
let nextLive=0
const beat=setInterval(()=>{
 const now=Date.now()
 if(online)checkHours(now)
 if(online)for(const c of clients){
  if(c.session.until<=now)revoke(c.session)
  else if(c.res.writableLength>2*1024*1024)c.res.destroy()
 }
 for(const r of rooms.values()){
  const changed=r.tick(now)
  if(r.traffic?.tick(r,now)||changed)notify(r,true)
 }
 for(const c of clients)if(c.room.traffic)sendClock(c,now)
 if(now>=nextLive){
  nextLive=now+100
  for(const c of clients)live(c,now)
 }
},50)
beat.unref()
setInterval(()=>{for(const c of clients)c.res.write(': heartbeat\n\n')},10000).unref()
const studentEvents=new Set(['join','typing-start','typing-finish','decorate','look','zone','sit','home','start','cancel','finish','display','share','school-plot','lake-card','lake-visit','tend','mission','diary'])
const pages=new Set(['/','/student','/teacher','/tv','/assets-lab'])
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json; charset=utf-8','.glb':'model/gltf-binary','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.txt':'text/plain; charset=utf-8','.webm':'video/webm','.mp3':'audio/mpeg','.geojson':'application/geo+json'}
async function payload(req,limit=170000){
 const parts=[];let size=0
 for await(const buf of req){size+=buf.length;if(online&&size>limit)throw new AccountError(413,'요청 크기를 줄여 주세요.');if(size>limit)throw new ActionError('요청 크기를 줄여 주세요.');parts.push(buf)}
 try{return JSON.parse(Buffer.concat(parts).toString('utf8'))}catch{throw new ActionError('잘못된 요청이에요.')}
}
async function api(req,res,url,address){
 if(demo&&await demo.authorize(req,res,url,clients)!==true)return
 const {pathname,searchParams:q}=url
 let session
 if(online){
  const post=req.method==='POST',get=req.method==='GET'
  if(get&&pathname==='/api/health')return json(res,200,{ok:true})
  if(get&&pathname==='/api/status'){
   const status=accounts.status(req,res),active=accounts.session(req)
   if(active)status.full=[...clients].filter(c=>c.session===active).length>=4
   return json(res,200,status)
  }
  const login=post&&pathname==='/api/login'
  session=accounts.session(req)
  if(!session&&!login)return json(res,401,{error:'다시 로그인해 주세요.'})
  if(post&&!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']??''))return json(res,415,{error:'요청 형식을 확인해 주세요.'})
  if(login)return json(res,200,await accounts.login(req,res,await payload(req,4096),address))
  if(pathname==='/api/logout'&&post){
   accounts.logout(session,res)
   return json(res,200,{ok:true})
  }
  const teacher=session.slot==='teacher'
  if(!teacher)accounts.checkOpen()
  const role=teacher?(q.get('as')==='tv'?'tv':'teacher'):'student'
  const forbidden=()=>json(res,403,{error:'이 화면에서는 할 수 없어요.'})
  if(q.has('as')&&q.get('as')!==role||q.has('who')&&q.get('who')!==session.slot)return forbidden()
  if(q.has('room')&&q.get('room')!=='stars'||pathname.startsWith('/api/pilot'))return json(res,404,{error:'없는 주소입니다.'})
  if(pathname==='/api/accounts'){
   if(role!=='teacher')return forbidden()
   if(post){
    const request=await payload(req,32768)
    await accounts.manage(session,request)
    const room=getRoom('stars')
    if(request.action==='save'){room.roster(accounts.data.rows);notify(room)}
    if(request.action==='hours')checkHours(Date.now())
   }else if(!get)return forbidden()
   return json(res,200,accounts.list(slot=>[...clients].some(c=>c.session?.slot===slot)))
  }
  if(post&&(role==='tv'||teacher&&pathname!=='/api/event'))return forbidden()
  if(pathname==='/api/stream'&&[...clients].filter(c=>c.session===session).length>=4)return json(res,429,{error:'열린 창을 줄여 주세요.'})
  q.set('as',role);q.set('who',session.slot);q.set('room','stars')
 }
 const areaFile=path.join(root,'evidence/map-pilot/world.json')
 if(pathname.startsWith('/api/pilot8')&&q.get('room')==='stars')return json(res,404,{error:'저장 학급에는 설치된 운정 지도를 사용합니다.'})
 if(pilotLab&&pathname==='/api/pilot8/world'&&req.method==='GET'){
  res.writeHead(200,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store'})
  res.end(await fs.promises.readFile(areaFile));return
 }
 if(pilotLab&&pathname==='/api/pilot8'&&req.method==='POST'&&req.headers.origin==='http://'+req.headers.host){
  const {packet,props}=await payload(req,3400000)
  const room=getRoom(q.get('room')==='traffic'?'traffic':'test'),trial=room.field.world
  const {applyPilot}=await import('../src/town/mapPatch.ts')
  if(packet?.full){
   const {expandArea}=await import('../src/town/pilotDistrict.ts')
   const area=JSON.parse(await fs.promises.readFile(areaFile,'utf8'))
   trial.preview(packet,props,(data,edits)=>{applyPilot(data,edits);expandArea(data,area)})
   room.traffic??=new SchoolTraffic(Date.now())
  }else trial.preview(packet,props,applyPilot)
  return json(res,200,{ok:true,center:trial.walkable(86,-74),edge:trial.walkable(91.66,-74)})
 }
 if(!online&&pathname==='/api/health')return json(res,200,{app:'gs2-town',dev,build,stars:!demo,port:server.address().port})
 const as=q.get('as'),who=q.get('who')||'s01',key=q.get('room')||'demo'
 const allowed=['demo','studio','neighbor','test','test2','stars'].includes(key)||capacityLab&&key==='class24'||pilotLab&&key==='traffic'
 if(!allowed||!['teacher','tv','student'].includes(as)||(!online||as==='student')&&!getRoom(key).accepts(who))return json(res,400,{error:'시연 주소를 확인해 주세요.'})
 const room=getRoom(key)
 if(room.tick(Date.now(),false))notify(room)
 const tag=key+'-'+who,pane=q.get('pane')||''
 if(req.method==='GET'&&pathname==='/api/stream'){
  if(!online&&req.headers.origin)res.setHeader('Access-Control-Allow-Origin',req.headers.origin)
  res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no'})
  res.write('retry: 800\n\n')
  const client={res,session,room,as,who,tag,pane,previous:new Map(),moves:new Map(),pack:q.get('pictures')==='1'?pictureWriter():undefined}
  clients.add(client)
  let restored=false
  if(as==='student'){
   const owner=drivers.get(tag)
   if(owner===pane)hold(tag)
   else if(owner!==undefined&&connected(tag,owner))res.write('event: occupied\ndata: {}\n\n')
   else if(owner!==undefined&&room.pupil(who).online&&room.field.modules.puzzle.reopen(room.pupil(who))){
    room.changed(Date.now())
    notify(room)
    restored=true
   }
  }
  if(!restored)push(client)
  sendClock(client,Date.now())
  live(client,Date.now())
  res.once('close',()=>{
   clients.delete(client)
   if(as==='student')leave(tag,room,who,pane)
  })
  return
 }
 if(req.method==='GET'&&pathname==='/api/field/layout'){
  const terrain=room.field.world
  return json(res,200,as==='teacher'?{layout:terrain.layout,base:terrain.base,revision:terrain.revision}:visibleLayout(terrain.layout,as))
 }
 if(req.method==='GET'&&pathname==='/api/state')return json(res,200,snapshot(room,as,who))
 if(req.method!=='POST'||!/^application\/json/.test(req.headers['content-type']||''))return json(res,405,{error:'잘못된 요청이에요.'})
 const body=await payload(req)
 if(online){
  if(accounts.session(req)!==session)return json(res,401,{error:'다시 로그인해 주세요.'})
  if(as==='student')accounts.checkOpen()
  const opposite=pathname==='/api/event'&&studentEvents.has(body?.type)!==(as==='student')
  if(opposite||[body,body?.data].some(d=>d&&(d.as!==undefined&&d.as!==as||d.who!==undefined&&d.who!==who)))
   return json(res,403,{error:'이 화면에서는 할 수 없어요.'})
 }
 if(room.failed)throw new ActionError('학급에 다시 연결한 뒤 시도해 주세요.')
 const join=as==='student'&&pathname==='/api/event'&&body?.type==='join'
 const field=pathname==='/api/field'
 if(field&&as!=='student')return json(res,403,{ok:false,reason:'학생만 할 수 있어요.'})
 if(as==='student'){
  const owner=drivers.get(tag)
  if(owner!==undefined&&owner!==pane&&(!join||connected(tag,owner)))return json(res,200,field?{ok:false,reason:'다른 창에서 활동 중이에요.'}:{occupied:true,ok:false})
  if(!connected(tag,pane))return json(res,200,field?{ok:false,reason:'학급에 다시 연결해 주세요.'}:{offline:true,ok:false})
 }
 if(field){
  const rev=room.s.rev
  const result=room.fieldAct(who,body)
  if(room.s.rev!==rev)notify(room)
  return json(res,200,result)
 }
 if(pathname==='/api/greet'&&as==='student'){
  const gesture=room.greet(who,body)
  if(gesture){
   const frame='event: greet\ndata: '+JSON.stringify(gesture)+'\n\n'
   for(const c of clients){
    if(c.room!==room||c.as!=='student')continue
    const p=room.pupil(c.who)
    if(p.online&&!p.activity&&p.zone===gesture.zone)c.res.write(frame)
   }
  }
  return json(res,200,{ok:!!gesture})
 }
 if(pathname==='/api/position'&&as==='student'){
  const rev=room.s.rev
  const position=body?.epoch===room.s.epoch&&room.position(who,body)
  if(rev!==room.s.rev)notify(room)
  if(position){
   const now=Date.now()
   const frame='event: move\ndata: '+JSON.stringify({id:who,...position})+'\n\n'
   for(const c of clients)if(c.as==='student'&&c.room===room&&c.who!==who){
    const p=room.pupil(c.who)
    if(!p.online||!sameZone(p.zone,position.zone)){c.moves.delete(who);continue}
    if(!sendMovement(c.moves,who,p.position,position,now))continue
    c.res.write(frame)
   }
  }
  res.writeHead(204);res.end();return
 }
 if(pathname!=='/api/event')return json(res,404,{error:'없는 주소입니다.'})
 const result=room.command(as,who,body)
 if(join&&room.pupil(who).online)reserve(tag,pane)
 if(as==='teacher'&&body?.type==='reset'&&result.changed){
  for(const label of drivers.keys())if(label.startsWith(key+'-')){hold(label);drivers.delete(label)}
 }
 if(result.changed){
  if(body.type==='reset')for(const c of clients)if(c.room===room)c.previous.clear()
  if(body.type==='field-layout')for(const other of rooms.values()){
   if(other!==room&&other.field.world===room.field.world&&other.tick(Date.now(),false))notify(other)
  }
  notify(room)
 }
 if(q.get('receipt')==='1')return json(res,200,{...result,rev:room.s.rev,epoch:room.s.epoch})
 json(res,200,{...result,state:snapshot(room,as,who)})
}
const dist=path.resolve(root,demo&&process.env.GS2_DEMO_DIST||'dist')
let vite
if(online&&(!fs.existsSync(path.join(dist,'index.html'))||!fs.existsSync(path.join(dist,'release.json')))){
 console.error('온라인 배포 파일이 없습니다. 먼저 npm run build를 실행하세요.');process.exit(1)
}
const serve=online&&staticFiles(dist,mime)
const limits=online?{headersTimeout:6000,requestTimeout:10000,connectionsCheckingInterval:500,maxHeaderSize:16384}:{}
const server=http.createServer(limits,async(req,res)=>{
 try{
  if(online){
   const address=guard(req,res)
   if(!address)return json(res,403,{error:'접속 주소를 확인하세요.'})
   if(closing)return json(res,503,{error:'다시 연결해 주세요.'})
   if(/(?:\\|%2e|%2f|%5c|\.\.)/i.test(req.url.split('?')[0]))return json(res,400,{error:'잘못된 주소입니다.'})
   const url=new URL(req.url,online.origin)
   if(+req.headers['content-length']>170000)throw new AccountError(413,'요청 크기를 줄여 주세요.')
   if(url.pathname.startsWith('/api/'))return await api(req,res,url,address)
   if(!['GET','HEAD'].includes(req.method))return json(res,405,{error:'읽기 전용'})
   if(!await serve(req,res,url.pathname))json(res,404,{error:'없는 주소입니다.'})
   return
  }
  if(demo){
   res.setHeader('X-Robots-Tag','noindex, nofollow')
   res.setHeader('X-Frame-Options','SAMEORIGIN')
  }
  const local=/^(127\.0\.0\.1|localhost|[a-z0-9-]+\.localhost)(?::(\d+))?$/
  const port=server.address().port
  const allowed=value=>{
   const match=local.exec(value)
   return match&&Number(match[2]??80)===port
  }
  const publicHost=demo?.host&&req.headers.host===demo.host
  if(!publicHost&&!allowed(req.headers.host))return json(res,403,{error:'로컬 전용입니다.'})
  const origin=(publicHost?'https://':'http://')+req.headers.host
  const from=req.headers.origin
  if(from!==undefined&&(publicHost?from!==origin:!from.startsWith('http://')||!allowed(from.slice(7))))return json(res,403,{error:'같은 로컬 주소에서 실행해 주세요.'})
  res.setHeader('X-Content-Type-Options','nosniff')
  res.setHeader('Referrer-Policy','no-referrer')
  const url=new URL(req.url,origin)
  if(demo){
   try{url.pathname=path.posix.normalize(decodeURIComponent(url.pathname).replaceAll('\\','/'))}catch{return json(res,400,{error:'주소를 확인해 주세요.'})}
   if(url.pathname==='/api')return await api(req,res,url)
  }
  if(url.pathname.startsWith('/api/'))return await api(req,res,url)
  if(url.pathname==='/favicon.ico'){res.writeHead(204);res.end();return}
  if(req.method!=='GET'&&req.method!=='HEAD')return json(res,405,{error:'읽기 전용'})
  // 자체 CSP를 가진 검수 HTML에는 Vite의 HMR 스크립트를 주입하지 않는다.
  if(pilotLab&&vite&&url.pathname==='/pilot8'){
   const editor=path.join(root,'evidence/map-pilot/editor.html')
   if(!fs.existsSync(editor))return json(res,404,{error:'먼저 python -X utf8 mapping/pilot.py를 실행하세요.'})
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'})
   res.end(await fs.promises.readFile(editor));return
  }
  if(vite)return vite.middlewares(req,res)
  let f=url.pathname.replace(/\/$/,'')||'/'
  if(!demo)f=decodeURIComponent(f)
  if(demo&&demo.page(req,res,f,dist,url.searchParams)!==false)return
  if(pages.has(f))f='/index.html'
  const target=path.resolve(dist,'.'+f)
  if(!target.startsWith(dist+path.sep)||!fs.statSync(target,{throwIfNoEntry:false})?.isFile())return json(res,404,{error:'파일을 찾지 못했습니다.'})
  res.writeHead(200,{'Content-Type':mime[path.extname(f).toLowerCase()]||'application/octet-stream','Cache-Control':f.startsWith('/assets/')?'public, max-age=86400':'no-cache'})
  if(req.method==='HEAD')return res.end()
  fs.createReadStream(target).pipe(res)
 }catch(e){
  if(res.headersSent){res.end();return}
  if(e instanceof AccountError)return json(res,e.status,{error:e.message,rows:e.rows})
  const known=e instanceof ActionError
  if(!known)console.error(online?'온라인 요청 처리 실패':e)
  const reason=known?e.message:'요청을 처리하지 못했어요.'
  json(res,known?409:500,req.url.split('?')[0]==='/api/field'?{ok:false,reason}:{error:reason,at:known?e.at:undefined})
 }
})
if(dev){
 const {createServer}=await import('vite')
 // Vite의 기본 차단 목록을 유지하면서 로컬 학급 기록은 정적 파일과 감시 대상에서 제외한다.
 const privateFiles=['**/data/**']
 if(process.env.GS2_STARS_FILE){
  const file=path.resolve(process.env.GS2_STARS_FILE).replaceAll('\\','/')
  privateFiles.push(file,file+'.*',file+'.pictures/**')
 }
 vite=await createServer({root,appType:'spa',server:{
  middlewareMode:true,hmr:{server,host},
  fs:{deny:['.env','.env.*','*.{crt,pem}','**/.git/**',...privateFiles]},
  watch:{ignored:['**/evidence/**','**/mapping/**','**/test/**','**/tools/**',...privateFiles]}
 }})
}else if(!fs.existsSync(path.join(dist,'index.html'))){
 console.error('먼저 npm run build를 실행해 주세요.');process.exit(1)
}
function links(port,reused){
  const base='http://'+host+':'+port
  if(pilotLab)console.log('전체 지도 플레이  '+base+'/pilot8?play=brook')
  console.log('\n그로잉스타즈 2 · 운정 · 이 PC에 저장 · '+(dev?'개발용':'최적화 빌드')+(reused?' · 실행 중인 학급 연결':''))
  console.log('  실행 도구  '+base+'/')
  for(const [name,url]of Object.entries({'학생 게임':'/student','교사 관리':'/teacher','교실 TV':'/tv'}))console.log('  '+name+'  '+base+url+'?room=stars')
  if(!reused)console.log('이 창을 열어 두세요. Ctrl+C로 종료하면 시연 학급만 초기화됩니다.\n')
  const all=process.argv.includes('--all')
  if((all||process.argv.includes('--open'))&&process.platform==='win32'&&!process.argv.includes('--check')){
    import('node:child_process').then(({spawn})=>{
     const urls=all?['/','/teacher?room=stars','/tv?room=stars','/student?room=stars']:['/']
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
   if(online){console.error('수신 주소와 포트 사용 여부를 확인하세요.');process.exit(1)}
   if(demo){console.error('데모 포트 '+port+'을 열 수 없어요. '+e.code);process.exit(1)}
   if(e.code!=='EADDRINUSE'||port>=defaultPort+18)throw e
   if(!dev){
    try{
     const res=await fetch('http://'+host+':'+port+'/api/health',{signal:AbortSignal.timeout(450),redirect:'error'})
     const running=await res.json()
     if(running.app==='gs2-town'&&running.build===build&&running.stars&&!running.dev&&running.port===port){
       links(port,true);return
     }
    }catch{}
   }
   return listen(port+1)
 }
 const ready=()=>{
  server.removeListener('error',fail)
  if(online){
   try{getRoom('stars').field.world.prepare()}catch{console.error('학급 기록과 지도 파일을 확인하세요.');process.exit(1)}
   if(accounts.setup)console.log('일회용 설정 코드 '+accounts.setup)
   console.log('온라인 학급 준비 완료')
   return
  }
  if(demo){
   try{
    demo.init()
    getRoom('stars')
   }catch(e){console.error(e.message);process.exit(1)}
   console.log('그로잉스타즈 2 · 데모  http://'+host+':'+server.address().port+'/')
  }else{
   world.prepare()
   links(server.address().port,false)
  }
  if(process.argv.includes('--check'))server.close()
 }
 server.once('error',fail)
 server.once('listening',ready)
 server.listen(port,host)
}
if(online){
 const shutdown=()=>{
  if(closing)return
  closing=true
  clearInterval(beat)
  for(const timer of release.values())clearTimeout(timer)
  drivers.clear()
  for(const c of clients)c.res.end()
  server.close(()=>process.exit(process.exitCode??0))
  setTimeout(()=>{server.closeAllConnections();process.exit(process.exitCode??0)},4000).unref()
  try{rooms.get('stars')?.save()}catch{console.error('종료 중 저장 실패');process.exitCode=1}
 }
 process.on('SIGTERM',shutdown)
 process.on('SIGINT',shutdown)
}
await listen(defaultPort)
