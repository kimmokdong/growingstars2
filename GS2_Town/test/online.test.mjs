import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {createHash} from 'node:crypto'
import net from 'node:net'
import {gunzipSync,brotliDecompressSync} from 'node:zlib'
import {fixture,pupils,secret} from './online-fixture.mjs'
import {pictures,checkStatic} from './online-static.mjs'
import {catalogPictures} from '../tools/pack-online.mjs'
import {onlineFiles} from '../server/online.mjs'

test('온라인 원본 파일 전수 응답과 그림 누락 시 포장 중단',async t=>{
 const catalog=await pictures()
 assert.deepEqual(catalogPictures(),catalog)
 const {files}=JSON.parse(readFileSync('dist/release.json','utf8'))
 for(const picture of catalog)assert.throws(()=>onlineFiles(files.filter(f=>f.name!==picture),catalog),/그림이 빠졌습니다/)
 const f=await fixture();t.after(()=>f.close())
 t.diagnostic(JSON.stringify(await checkStatic(f)))
})

const status=async(c,n,...args)=>assert.equal((await c.request(...args)).status,n,args[0])
const login='/api/login',accounts='/api/accounts',state='/api/state'
const teacherPassword=()=>({role:'teacher',password:secret()})
function revoked(stream){
 let text=''
 stream.on('data',b=>text+=b)
 return once(stream,'end').then(()=>assert.ok(text.includes('event: revoked')))
}
async function raw(f,text){
 const socket=net.connect(f.port,'127.0.0.1')
 socket.setTimeout(14500,()=>socket.destroy(Error('요청 시간 초과 검사 실패')))
 let data=''
 socket.on('data',b=>data+=b)
 socket.write(text)
 await once(socket,'close')
 return data.split(' ')[1]
}

test('공개 입구, 프록시 경계, 압축, 캐시와 요청 제한',async t=>{
 const f=await fixture();t.after(()=>f.close())
 const c=f.client()
 for(const path of [state,'/api/field/layout','/api/stream','/api/pilot8',accounts,'/api/event','/api/unknown'])await status(c,401,path)
 for(const path of ['/assets-lab','/building-map.html','/pilot8','/data/stars/class.json','/accounts.json','/release.json','/server/main.mjs','/src/main.ts','/catalog/action-net.webp'])await status(c,404,path)
 assert.deepEqual(await c.ok('/api/health'),{ok:true})
 await status(c,403,state,undefined,{host:'invalid.test'})
 await status(c,403,login,{}, {origin:'https://invalid.test'})
 await status(c,403,login,{}, {origin:''})
 await status(c,413,login,{extra:'x'.repeat(171000)})
 await status(c,413,login,{extra:'x'.repeat(5000)})
 const request=' HTTP/1.1\r\nHost: '+f.authority+'\r\nConnection: close\r\n'
 const forwarded='X-Forwarded-Proto: https\r\nX-Forwarded-For: 127.0.0.1\r\n'
 assert.equal(await raw(f,'GET /api/health'+request+'\r\n'),'403')
 assert.equal(await raw(f,'GET /api/health'+request+forwarded.replace('https','http')+'\r\n'),'403')
 assert.equal(await raw(f,'GET /api/health'+request+forwarded.replace('127.0.0.1','127.0.0.1, 127.0.0.2')+'\r\n'),'403')
 for(const path of ['/../class.json','/%2e%2e/server/main.mjs','//invalid.test/','/assets/%5c..%5caccounts.json']){
  assert.ok(['400','403'].includes(await raw(f,'GET '+path+request+forwarded+'\r\n')))
 }
 const page=await c.request('/',undefined,{'accept-encoding':'br'})
 assert.equal(page.headers['content-encoding'],'br')
 const html=brotliDecompressSync(page.data).toString()
 assert.ok(html.includes('data-online'))
 assert.match(page.headers['content-security-policy'],/frame-ancestors 'none'/)
 for(const key of ['strict-transport-security','x-robots-tag','x-content-type-options','referrer-policy'])assert.ok(page.headers[key])
 const asset=html.match(/src="(\/assets\/[^"]+\.js)"/)[1]
 const js=await c.request(asset,undefined,{'accept-encoding':'gzip'})
 assert.ok(gunzipSync(js.data).length>js.data.length)
 assert.match(js.headers['cache-control'],/31536000, immutable/)
 assert.equal(js.headers.vary,'Accept-Encoding')
 const svg=await c.request('/mark.svg')
 await status(c,304,'/mark.svg',undefined,{'if-none-match':svg.headers.etag})
 for(const [env,field] of [[{GS2_DATA_DIR:process.cwd()},'GS2_DATA_DIR'],[{GS2_ORIGIN:'http://invalid.test'},'GS2_ORIGIN'],[{GS2_TRUST_PROXY:'*'},'GS2_TRUST_PROXY'],[{PORT:'0'},'PORT']]){
  const result=spawnSync(process.execPath,['server/main.mjs','--online'],{env:{...f.env,...env},encoding:'utf8',timeout:12000})
  assert.ok(result.status!==0&&result.stderr.includes(field))
 }
 const slow=await Promise.all([raw(f,'GET / HTTP/1.1\r\nHost: '),raw(f,'POST /api/login'+request+forwarded+'Origin: '+f.origin+'\r\nContent-Type: application/json\r\nContent-Length: 20\r\n\r\n{')])
 assert.deepEqual(slow,['408','408'])
 await f.stop()
 f.env.GS2_TRUST_PROXY='127.0.0.2'
 await f.start()
 assert.equal(await raw(f,'GET /api/health'+request+forwarded+'\r\n'),'403')
})

test('첫 설정, 등록 검증, 인원과 공개 범위, 쿠키 수명 및 즉시 회수',async t=>{
 const f=await fixture();t.after(()=>f.close())
 const guest=f.client(),first=f.setup
 await status(guest,401,login,teacherPassword())
 await status(guest,401,login,{...teacherPassword(),setup:secret()})
 await status(guest,400,login,{role:'teacher',setup:first,password:'1'.repeat(12)})
 const {teacher,password,code,revision}=await f.enroll(pupils.slice(0,2))
 await status(guest,401,login,{...teacherPassword(),setup:first})
 assert.match(code,/^[A-HJKMNP-Z2-9]{8}$/)
 const rows=(await teacher.ok(accounts)).rows
 assert.equal(rows.length,2)
 assert.ok(rows.every(r=>!('hash' in r||'password' in r||'salt' in r)))
 for(const bad of [{nickname:'<b>별</b>'},{nickname:' '},{nickname:'가'.repeat(9)},{id:'☃☃'},{id:'a'},{id:rows[0].id.toUpperCase()},{password:'123'}]){
  await status(teacher,400,accounts,{action:'save',revision,rows:[{...rows[0],nickname:'미저장'},{...rows[1],...bad}]})
  assert.deepEqual((await teacher.ok(accounts)).rows,rows)
 }
 const view=await teacher.ok(state)
 assert.equal(view.size,2)
 assert.equal(view.seats.length,24)
 assert.equal(view.pupils.filter(r=>r.name==='빈자리').length,22)
 assert.ok(!JSON.stringify(view).includes('한별'))
 const tv=await teacher.ok(state+'?as=tv')
 assert.ok(!tv.pupils&&!tv.me)
 await status(teacher,403,'/api/event?as=tv',{type:'lesson'})
 await status(teacher,403,'/api/position',{})
 await status(teacher,404,state+'?room=demo')
 const a=f.client(),b=f.client(),row=pupils[0]
 assert.equal((await a.request(login,row)).data.error,'반 코드를 입력해 주세요.')
 const r=await a.request(login,{...row,id:row.id.toUpperCase(),code})
 assert.equal(r.status,200)
 for(const header of r.headers['set-cookie']){
  assert.ok(/^__Host-[\w-]+=[\w-]{43}; Path=\/; Max-Age=15552000; Secure; HttpOnly; SameSite=Strict$/.test(header))
 }
 await b.ok(login,{...row,code})
 const file=join(f.folder,'accounts.json'),raw=readFileSync(file,'utf8'),doc=JSON.parse(raw).data
 assert.notEqual(doc.rows[0].salt,doc.rows[1].salt)
 assert.notEqual(doc.rows[0].hash,doc.rows[1].hash)
 assert.ok(!raw.includes(password)&&!raw.includes('"password"')&&![...a.jar.values()].some(s=>raw.includes(s)))
 const stolen=f.client()
 stolen.jar.set('__Host-gs2',a.jar.get('__Host-gs2'))
 await status(stolen,401,state)
 for(const [key,v] of a.jar)stolen.jar.set(key,v)
 const self=await a.ok(state)
 assert.ok(self.me.id==='s01'&&!self.pupils&&!self.me.note&&!self.reviews)
 assert.ok(!JSON.stringify(self).includes(code))
 for(const q of ['?as=teacher','?as=tv','?who=s02','?who=teacher'])await status(a,403,state+q)
 await status(a,403,accounts)
 await status(a,403,accounts,{action:'rotate'})
 for(const body of [{type:'lesson'},{type:'memo'},{type:'look',data:{who:'s02'}},{type:'join',as:'teacher'}])await status(a,403,'/api/event',body)
 await status(a,403,'/api/field',{who:'s02'})
 const streams=await Promise.all([a,a,a,a,b].map(c=>c.request('/api/stream',undefined,{'accept-encoding':'br'},true)))
 const ended=Promise.all(streams.map(revoked))
 assert.equal(streams[0].headers['content-encoding'],undefined)
 assert.equal(streams[0].headers['x-accel-buffering'],'no')
 await status(a,429,'/api/stream')
 await a.ok('/api/event',{epoch:self.epoch,id:secret(),type:'join'})
 const memo=secret()
 await teacher.ok('/api/event',{epoch:self.epoch,id:secret(),type:'memo',data:{student:'s01',text:memo}})
 const diary=secret()
 await a.ok('/api/event',{epoch:self.epoch,id:secret(),type:'diary',data:{day:self.campus.day,question:self.campus.question,text:diary}})
 const other=f.client()
 await other.ok(login,{...pupils[1],code})
 for(const packet of [await other.ok(state),await teacher.ok(state+'?as=tv')]){
  const text=JSON.stringify(packet)
  assert.ok(!text.includes(diary)&&!text.includes(memo))
 }
 assert.ok(!JSON.stringify(await a.ok(state)).includes(memo))
 assert.equal((await teacher.ok(accounts)).rows[0].devices,2)
 const changed=await teacher.ok(accounts,{action:'save',revision,rows:[{...rows[0],password:'4321'},rows[1]]})
 await ended
 for(const c of [stolen,a,b])await status(c,401,state)
 assert.equal((await teacher.ok(state)).count,0)
 await status(a,401,login,row)
 await a.ok(login,{...row,password:'4321'})
 const next=await teacher.ok(accounts,{action:'rotate',revision:changed.revision})
 assert.ok(next.code!==code)
 await a.ok(state)
 await status(f.client(),401,login,{...pupils[1],code})
 const clear=await teacher.ok(accounts,{action:'rotate',revision:next.revision,forget:true})
 await status(a,401,state)
 assert.equal((await a.ok('/api/status')).trusted,false)
 await a.ok(login,{...row,password:'4321',code:clear.code})
 const gone=revoked(await a.request('/api/stream',undefined,{},true))
 const deleted=await teacher.ok(accounts,{action:'save',revision:clear.revision,rows:[rows[1]]})
 await gone
 await status(a,401,state)
 assert.equal((await teacher.ok(state)).size,1)
 await status(a,401,login,row)
 const again=await teacher.ok(accounts,{action:'save',revision:deleted.revision,rows:[row,rows[1]]})
 await a.ok(login,row)
 assert.ok((await a.ok(state)).me.journal.notes.some(n=>n.text===diary))
 await teacher.ok(accounts,{action:'save',revision:again.revision,rows:[rows[1]]})
 await f.stop()
 writeFileSync(file,'손상된 시험 사본')
 await f.start()
 assert.equal((await teacher.ok(state)).size,1)
 await f.stop()
 const reset=spawnSync(process.execPath,['server/main.mjs','--online','--reset-teacher'],{env:f.env,timeout:15000})
 assert.equal(reset.status,0)
 assert.deepEqual(JSON.parse(readFileSync(file,'utf8')).data.teacherDevices,[])
 await f.start()
 await status(teacher,401,state)
 assert.ok(f.setup&&f.setup!==first)
 await guest.ok(login,{...teacherPassword(),setup:f.setup})
 assert.equal((await guest.ok(accounts)).rows.length,1)
})

test('교사 로그인 폭주 중 기존 기기와 다른 주소의 새 기기, 같은 학교 학생 24명 등교',async t=>{
 const f=await fixture();t.after(()=>f.close())
 const {teacher,password,code}=await f.enroll()
 const credentials={role:'teacher',password}
 await teacher.ok('/api/logout',{})
 const device=teacher.jar.get('__Host-gs2-device')
 const raw=readFileSync(join(f.folder,'accounts.json'),'utf8')
 const [known]=JSON.parse(raw).data.teacherDevices
 assert.ok(!raw.includes(device)&&known.key===createHash('sha256').update(device).digest('hex'))
 assert.ok(Math.abs(known.until-Date.now()-180*86400000)<60000)
 await f.stop();await f.start()
 await status(teacher,401,state)
 const wrong=async c=>(await c.request(login,teacherPassword())).status
 const single=[]
 for(let i=0;i<14;i++)single.push(await wrong(f.client()))
 assert.equal(single.filter(n=>n===401).length,6)
 assert.equal(single.filter(n=>n===429).length,8)
 await status(teacher,401,login,teacherPassword())
 const start=Date.now()
 const attempts=Array.from({length:112},(_,i)=>wrong(f.client('192.0.2.'+(1+i%8))))
 const fresh=f.client('192.0.2.100')
 const results=await Promise.all([
  Promise.all(attempts),teacher.ok(login,credentials),fresh.ok(login,credentials),
  Promise.all(pupils.map(async row=>{
   const c=f.client()
   await c.ok(login,{...row,code})
   assert.equal((await c.ok(state)).me.id,row.slot)
  }))
 ])
 const flood=results[0]
 assert.ok(flood.every(n=>n===429||n===401)&&flood.includes(429)&&flood.includes(401))
 for(const c of [teacher,fresh])assert.equal((await c.ok(accounts)).rows.length,24)
 assert.ok(Date.now()-start<60000)
 t.diagnostic('동시 요청 '+flood.length+'건 중 '+flood.filter(n=>n===429).length+'건 제한 · 교사 2대와 학생 24명 성공 · '+(Date.now()-start)+'ms')
 const same=f.client('192.0.2.101')
 await same.ok('/api/status')
 for(let i=0;i<5;i++)assert.equal(await wrong(same),401)
 assert.equal(await wrong(same),429)
 await f.client('192.0.2.101').ok(login,credentials)
})

test('한 IP에서 반 코드 오입력 폭주와 24명 비밀번호 오타 후 동시 등교',async t=>{
 const f=await fixture();t.after(()=>f.close())
 const {code}=await f.enroll()
 const wrong=await f.client().request(login,{...pupils[0],password:secret(),code})
 const unknown=await f.client().request(login,{...pupils[0],id:'없는학생',code})
 assert.deepEqual(wrong.data,unknown.data)
 const flood=async()=>{
  let limited=0
  for(let i=0;i<195;i++){
   const r=await f.client().request(login,{...pupils[0],code:'!!!!!!!!'},{'x-forwarded-for':'192.0.2.'+(i+1)})
   if(r.status===429)limited++
   else assert.equal(r.status,401)
  }
  assert.ok(limited>0)
 }
 const start=Date.now()
 const pupilsIn=pupils.map(async row=>{
  const c=f.client()
  await c.ok('/api/status')
  await status(c,401,login,{...row,password:secret(),code})
  await c.ok(login,{...row,code})
  assert.equal((await c.ok(state)).me.id,row.slot)
  return c
 })
 const [classroom]=await Promise.all([Promise.all(pupilsIn),flood()])
 assert.ok(Date.now()-start<60000)
 const c=classroom[0]
 await c.ok('/api/logout',{})
 await c.ok(login,pupils[0])
 await c.ok('/api/logout',{})
 for(let i=0;i<10;i++)await status(c,401,login,{...pupils[0],password:secret()})
 await status(c,429,login,pupils[0])
})
