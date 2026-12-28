import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createServer} from 'node:http'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
import {writeFile,mkdir} from 'node:fs/promises'
import {chromium} from 'playwright'

const dir=process.env.GS2_EVIDENCE||'evidence/restart'
await mkdir(dir,{recursive:true})
const report={checks:[],offline:[],errors:[]}
const ok=(value,description)=>{assert.ok(value,description);report.checks.push(description);console.log(description)}
const local=createServer((req,res)=>{res.writeHead(200,{'Content-Type':'application/json'});res.end('{}')})
const running=new Set()
async function server(port='0',check=false){
 const child=spawn(process.execPath,['server/main.mjs',...(check?['--check']:[])],{env:{...process.env,GS2_PORT:String(port)},windowsHide:true,stdio:['ignore','pipe','pipe']})
 running.add(child)
 let log=''
 child.stdout.on('data',b=>log+=b)
 child.stderr.on('data',b=>log+=b)
 child.once('exit',()=>running.delete(child))
 for(let i=0;i<120&&!log.match(/http:\/\/127.0.0.1:\d+/)&&child.exitCode===null;i++)await wait(55)
 const url=log.match(/http:\/\/127.0.0.1:\d+/)?.[0]
 assert.ok(url,log)
 if(check&&child.exitCode===null)await once(child,'close')
 if(check)assert.equal(child.exitCode,0)
 return {url,log,child,port:Number(new URL(url).port)}
}
async function stop(s){
 if(!running.has(s.child))return
 const done=once(s.child,'close')
 s.child.kill();await done
}
let browser
try{
 local.listen(0,'127.0.0.1');await once(local,'listening')
 const other=local.address().port
 const first=await server(other)
 ok(first.port!==other&&first.port>other,'사용 중인 포트의 프로그램을 보존하고 다음 빈 주소로 접속')
 const duplicate=await server(first.port,true)
 ok(duplicate.port===first.port&&duplicate.log.includes('실행 중인 학급 연결'),'같은 서버를 다시 실행하면 활성 학급에 연결')
 const address=first.url
 const state=async()=>await fetch(address+'/api/state?as=teacher&room=test').then(r=>r.json())
 process.env.GS2_URL=address;process.env.GS2_ROOM='test'
 const {quick,reset}=await import('./driver.mjs')
 const {send}=await import('./classroom.mjs')
 browser=await chromium.launch({channel:'chrome',headless:true})
 const open=async role=>{
   const p=await browser.newPage({viewport:{width:1280,height:720}})
   p.setDefaultTimeout(10400)
   p.on('pageerror',e=>report.errors.push(role+' '+e.message))
   p.on('console',m=>{
    if(m.type()!=='error')return
    const a=m.text()
    const isOffline=/net::ERR_(CONNECTION|EMPTY_RESPONSE|FAILED|INCOMPLETE_CHUNKED_ENCODING|NETWORK)/.test(a)
    ;(isOffline&&report.restarting?report.offline:report.errors).push(role+' '+a)
   })
   await p.goto(address+'/'+role+'?qa=1&room=test',{waitUntil:'domcontentloaded'})
   if(role==='student')await p.waitForFunction(()=>!!window.__gs2)
   return p
 }
 const [p,t,v]=await Promise.all(['student','teacher','tv'].map(open))
 await quick(p);await send(t,'첫 번째 시연')
 await v.locator('#v-bottom').getByText('첫 번째 시연').waitFor()
 const old=await state()
 ok(old.count===5&&old.broadcast?.text==='첫 번째 시연','서버 종료 전 학급 세 화면 연결')
 report.restarting=true
 await stop(first)
 await Promise.all([p,t,v].map(pg=>pg.locator('#connection').waitFor({state:'visible',timeout:6200})))
 await p.screenshot({path:dir+'/lost.png'})
 await wait(1200)
 const next=await server(first.port)
 assert.equal(next.port,first.port)
 await Promise.all([p,t,v].map(pg=>pg.locator('#connection').waitFor({state:'hidden',timeout:9200})))
 report.restarting=false
 const fresh=await state()
 ok(fresh.epoch!==old.epoch&&!fresh.broadcast&&!fresh.count&&!fresh.logs.length,'시연 서버를 종료하면 가상 상태 소멸, 세 창 모두 자동 재연결')
 await p.locator('[data-pick=first]').waitFor()
 await quick(p)
 await send(t,'재접속 후 안내')
 await v.locator('#v-bottom').getByText('재접속 후 안내').waitFor()
 await p.locator('#s-broadcast').getByText('재접속 후 안내').waitFor()
 const final=await state()
 ok(final.count===5&&final.logs.filter(r=>r.kind==='presence').length===1,'새 학급에서 재등교와 방송이 한 번씩 반영')
 await p.screenshot({path:dir+'/back.png'})
 assert.deepEqual(report.errors,[])
 report.passed=true
}finally{
 local.close()
 if(browser)await browser.close()
 for(const child of running)await stop({child})
 await writeFile(dir+'/results.json',JSON.stringify(report,null,2))
}
