import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {createHash,randomUUID} from 'node:crypto'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {PhotoStream} from '../src/photo-stream.ts'
import {defaultLook} from '../src/avatar/options.ts'

// 기존 실행 주소와 방은 사용하지 않는다. Node가 직접 만든 GS2_PORT=0 서버의 출력만 허용한다.
const root=fileURLToPath(new URL('../',import.meta.url))
const out=resolve(root,'evidence/cohorts')
const sha=value=>createHash('sha256').update(value).digest('hex')
const started=performance.now(),ms=()=>Math.round(performance.now()-started)
const main='class24',other='neighbor'
const marker='교사에게만 보일 시험 메모'
const initialMessage='수목 관찰이 끝나면 전시를 함께 살펴봐요.'
const getReady='교실에 모일 시간입니다.'
const finalMessage='복귀한 뒤에는 교실 안내를 확인해요.'
const secondary='옆 반의 독립 안내'
// 사진 사전 전달만 검증하는 표식이다. 사람이 촬영한 사진도 이미지 품질 시험도 아니다.
const card='data:image/webp;base64,'+Buffer.from('GS2-전송시험-가상엽서').toString('base64')
const report={
 ok:false,start:new Date().toISOString(),node:process.version,
 scope:'단일 임시 127.0.0.1 서버에 연결한 Node SSE/POST 검증. 학생 화면·실물 기기·학교망·프레임·실제 사진 촬영과 해독은 측정하지 않음.',
 checks:[],ramp:[],traffic:{states:0,moves:0,greetings:0,noticeEvents:0,live:0,peak:0,opened:0,firstWithCard:0,referencePictures:0,posts:0,receipts:0,duplicateReceipts:0,refused:0},
 steps:[],errors:[]
}
const mark=(name,data={})=>{report.steps.push({ms:ms(),name,...data});console.log(name,data)}
const check=(equivalent,label)=>{assert.ok(equivalent,label);report.checks.push(label)}
const unique=items=>new Set(items).size
const sources=['server/main.mjs','server/frames.mjs','server/session.mjs']
async function sourceHashes(){
 return Object.fromEntries(await Promise.all(sources.map(async p=>[p,sha(await readFile(resolve(root,p)))])))
}
const serverSource=await sourceHashes()
await mkdir(out,{recursive:true})
const child=spawn(process.execPath,['server/main.mjs'],{
 cwd:root,windowsHide:true,stdio:['ignore','pipe','pipe'],env:{...process.env,GS2_LOAD:'1',GS2_PORT:'0'}
})
const exited=once(child,'close')
let log='',stderr='',base,readerError
child.stdout.setEncoding('utf8').on('data',v=>log+=v)
child.stderr.setEncoding('utf8').on('data',v=>stderr+=v)
function abandon(){if(child.exitCode===null&&child.signalCode===null)child.kill()}
process.once('exit',abandon)
const wait=async(condition,label,timeout=4000)=>{
 const until=ms()+timeout
 for(;;){
   if(readerError)throw readerError
   if(child.exitCode!==null||child.signalCode!==null)throw Error('검증 서버 조기 종료')
   if(condition())return
   if(ms()>until)throw Error('상태 수신 시간 초과 · '+label)
   await sleep(22)
 }
}
async function request(path,init={}){
 assert.match(base,/^http:\/\/127\.0\.0\.1:\d+$/)
 assert.ok(path.startsWith('/')&&!path.startsWith('//'))
 return fetch(base+path,{redirect:'error',signal:AbortSignal.timeout(4500),...init})
}
async function release(){
 const response=await request('/release.json')
 assert.ok(response.ok)
 const manifest=await response.json()
 assert.equal(manifest.hash,sha(JSON.stringify(manifest.files)).slice(0,14))
 const index=manifest.files.find(v=>v.name==='index.html')
 assert.equal(index.sha256,sha(Buffer.from(await (await request('/index.html')).arrayBuffer())))
 return {hash:manifest.hash,files:manifest.files.length,indexSHA256:index.sha256}
}
const streams=[],traffic=report.traffic
const who=n=>'s'+String(n).padStart(2,'0')
class Listener {
 constructor(room,role='student',number=1,pane=randomUUID()){
  this.number=number;this.room=room;this.role=role;this.id=who(number);this.pane=pane
  this.query='?'+new URLSearchParams({room,as:role,who:this.id,pane,pictures:'1',receipt:'1'})
  this.abort=new AbortController()
  this.pictures=new PhotoStream()
  this.revs=[];this.moves=[];this.greetings=[];this.active=false
  streams.push(this)
 }
 receive(text){
  const lines=text.split('\n')
  const get=key=>lines.find(v=>v.startsWith(key+': '))?.slice(key.length+2)
  const type=get('event')
  if(!type)return
  const data=get('data')
  if(this.room===other){
    assert.ok(!text.includes(marker)&&!text.includes(card)&&![initialMessage,getReady,finalMessage].some(s=>text.includes(s)))
  }else assert.ok(!text.includes(secondary))
  if(this.role!=='teacher')assert.ok(!data.includes(marker))
  const packet=JSON.parse(data)
  if(type==='move'){traffic.moves++;this.moves.push(packet);return}
  if(type==='greet'){traffic.greetings++;this.greetings.push(packet);return}
  assert.equal(type,'state')
  if(!this.view){
    assert.ok(packet.pictures.every(s=>typeof s==='string'),'새 연결 첫 사진은 이전 인덱스를 참조할 수 없다')
    if(packet.pictures.includes(card))traffic.firstWithCard++
    this.firstHadCard=packet.pictures.includes(card)
  }
  traffic.referencePictures+=packet.pictures.filter(v=>typeof v==='number').length
  const s=this.pictures.read(packet)
  assert.equal(get('id'),s.epoch+'-'+s.rev)
  if(this.view){
    assert.equal(s.epoch,this.view.epoch)
    assert.equal(s.rev,this.view.rev+1,'연속 접속 중 중복 또는 누락된 상태')
  }
  if(this.role==='student'){
    assert.equal(s.me.id,this.id)
    assert.ok(!('note' in s.me)&&!('pupils' in s))
  }
  if(this.role==='tv')assert.ok(!('me' in s)&&!('pupils' in s)&&s.shares.every(v=>!('owner' in v)))
  if(s.shares.length)assert.equal(s.shares[0].photo,card)
  if(s.broadcast&&s.broadcast.text!==this.view?.broadcast?.text)traffic.noticeEvents++
  this.revs.push(s.rev);this.view=s;traffic.states++
 }
 async open(){
  const res=await request('/api/stream'+this.query,{signal:this.abort.signal})
  assert.equal(res.status,200)
  assert.ok(res.headers.get('content-type').startsWith('text/event-stream'))
  this.active=true;traffic.opened++;traffic.peak=Math.max(traffic.peak,++traffic.live)
  this.reading=(async()=>{
    const decoder=new TextDecoder()
    let buf=''
    for await(const bytes of res.body){
      buf+=decoder.decode(bytes,{stream:true})
      let n
      while((n=buf.indexOf('\n\n'))>=0){
        this.receive(buf.slice(0,n))
        buf=buf.slice(n+2)
      }
    }
    if(!this.abort.signal.aborted)throw Error('예고 없이 닫힌 SSE')
  })().catch(e=>{if(!this.abort.signal.aborted)readerError??=e})
  await wait(()=>!!this.view,'첫 상태')
  return this
 }
 async close(){
  if(this.active){this.active=false;traffic.live--}
  this.abort.abort()
  await this.reading
 }
 async post(method,body,expect=200){
  const r=await request('/api/'+method+this.query,{method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({epoch:this.view.epoch,...body})})
  traffic.posts++
  const value=r.status===204?{}:await r.json()
  assert.equal(r.status,expect,body.type+' '+(value.error??''))
  if(value.offline||value.occupied||!r.ok)traffic.refused++
  if(method==='event'&&value.rev!==undefined){
    traffic.receipts++
    if(value.duplicate)traffic.duplicateReceipts++
    assert.equal(value.epoch,this.view.epoch)
    assert.equal(value.duplicate,!value.changed)
  }
  return value
 }
 event(type,data={},id=randomUUID(),expect=200){return this.post('event',{type,data,id},expect)}
 join(id){return this.event('join',{look:defaultLook(this.number-1)},id)}
 async state(){return (await request('/api/state'+this.query)).json()}
}
const live=room=>streams.filter(p=>p.active&&p.room===room)
const students=room=>live(room).filter(p=>p.role==='student')
async function synced(teacher){
 const snap=await teacher.state()
 const peers=live(teacher.room)
 await wait(()=>peers.every(p=>p.view.rev===snap.rev),'상태 '+snap.rev)
 const seats=snap.seats.join(',')
 for(const p of peers){
   const v=p.view
   assert.equal(v.epoch,snap.epoch);assert.equal(v.count,snap.count);assert.equal(v.mode,snap.mode)
   assert.equal(v.returnAt,snap.returnAt);assert.equal(v.season,snap.season)
   assert.equal(v.layout,snap.layout);assert.deepEqual(v.broadcast,snap.broadcast)
   assert.equal(v.shares.length,snap.shares.length)
   if(p.role==='teacher')continue
   assert.equal(v.seats.map(s=>s.id).join(','),seats)
   assert.equal(v.seats.filter(s=>s.online).length,snap.count)
   if(p.role==='student')assert.equal(v.me.online,snap.pupils.find(q=>q.id===p.id).online)
 }
 return snap
}
async function retry(p,type,data,id,times=3){
 const before=p.view.rev
 const replies=await Promise.all(Array.from({length:times},()=>p.event(type,data,id)))
 assert.equal(replies.filter(v=>v.changed).length,1)
 assert.equal(replies.filter(v=>v.duplicate).length,times-1)
 assert.ok(replies.every(v=>v.rev===before+1))
 await wait(()=>p.view.rev===before+1,'중복 재전송 결과')
 return {sent:times,applied:1,duplicates:times-1}
}
const active=new Map()
const a=n=>active.get(n)
async function run(){
 await wait(()=>log.includes('http://127.0.0.1:'),'새 서버 시작',6500)
 assert.ok(!log.includes('실행 중인 학급 연결'))
 base=log.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
 const health=await (await request('/api/health')).json()
 check(health.app==='gs2-town'&&health.dev===false&&base==='http://127.0.0.1:'+health.port,'시험 프로세스의 임시 루프백 포트 확인')
 report.build={...await release(),server:health.build,serverSource}
 mark('자체 기동',{build:report.build.hash,api:health.build})
 const [teacher,tv,right,rightTV,neighbor]=await Promise.all([
    new Listener(main,'teacher').open(),new Listener(main,'tv').open(),new Listener(other,'teacher').open(),
    new Listener(other,'tv').open(),new Listener(other).open()
 ])
 check([teacher,tv,right,rightTV,neighbor].every(p=>p.view.rev===0&&p.view.count===0)&&
       teacher.view.epoch!==right.view.epoch,'새 서버 양쪽 방의 초기 상태와 별도 세션 확인')
 const sameJoin='cohorts-join',sameNotice='cohorts-notice'
 await neighbor.join(sameJoin)
 await neighbor.event('zone',{zone:'hall'})
 await neighbor.event('zone',{zone:'yard'})
 await right.event('broadcast',{text:secondary},sameNotice)
 const side=await synced(right)
 const recordsBefore=live(other).map(p=>p.revs.length)
 assert.equal(side.pupils.filter(p=>p.online&&p.simulation).length,4)
 const homeId=randomUUID(),shareId=randomUUID()
 report.retries={}
 let count=0
 for(const target of [2,6,12,24]){
    const snapshot=await synced(teacher)
    const fresh=await Promise.all(Array.from({length:target-count},(_,i)=>new Listener(main,'student',count+i+1).open()))
    const restored=fresh.filter(p=>p.firstHadCard).length
    check(fresh.every(({view:v})=>v.count===count&&v.rev===snapshot.rev&&!v.me.online&&v.epoch===snapshot.epoch),
      target+'명 단계에서 신규 연결이 등교 전 상태를 정확히 받아옴')
    if(count){
      check(restored===fresh.length&&fresh.every(({view:v})=>v.shares[0].photo===card&&v.seats[1].id==='s24'&&
       v.layout==='groups'&&v.season==='autumn'&&v.broadcast?.text===initialMessage),target+'명 단계 첫 패킷에 엽서·바뀐 자리·계절·공지 일치')
    }
    for(const p of fresh)active.set(p.number,p)
    const accepted=await Promise.all(fresh.map(p=>p.join(sameJoin)))
    assert.ok(accepted.every(r=>r.changed))
    const snap=await synced(teacher)
    check(snap.rev===snapshot.rev+fresh.length&&snap.count===target&&students(main).length===target&&
       snap.pupils.every(p=>!p.simulation)&&students(main).every(p=>p.view.me.online)&&unique(accepted.map(r=>r.rev))===fresh.length,
       target+'명 등교 반영과 교사·TV·학생 상태 번호 일치')
    const step={before:count,count:target,late:fresh.length,restored,rev:snap.rev,observers:live(main).length}
    report.ramp.push(step);mark('늦은 합류',step)
    count=target
    if(target===2){
      await teacher.event('layout',{value:'groups'})
      await teacher.event('swap',{a:'s02',b:'s24',from:1,to:23})
      await teacher.event('season',{season:'autumn'})
      await teacher.event('memo',{student:'s24',text:marker})
      await teacher.event('broadcast',{text:initialMessage},sameNotice)
      const artist=a(2)
      for(const zone of ['hall','yard','town'])await artist.event('zone',{zone})
      const first=randomUUID()
      await artist.event('start',{item:'explore',site:'P9'},first)
      await artist.event('finish',{run:first,point:'P9',photo:card})
      await synced(teacher)
      report.retries.home=await retry(artist,'home',{},homeId)
      check(artist.view.me.returnNo===1,'같은 귀환 POST 3개로 귀환 횟수 한 번만 증가')
      await artist.event('display',{item:'explore',point:'P9'})
      await synced(teacher)
      check(!tv.view.shares.length&&tv.view.seats.find(s=>s.id==='s02').display===null,'공유 전 교실 TV에는 개인 엽서가 나타나지 않음')
      report.retries.share=await retry(artist,'share',{item:'explore'},shareId)
      const shared=await synced(teacher)
      check(shared.shares.length===1&&tv.view.shares[0].photo===card&&shared.logs.filter(v=>v.kind==='share').length===1,
        '공유 POST 3개의 전시·교사 기록이 한 건씩만 생성됨')
    }
 }
 report.firstPackets={late:report.ramp.slice(1).reduce((n,r)=>n+r.late,0),withCard:report.ramp.reduce((n,r)=>n+r.restored,0)}
 const seatId=randomUUID()
 const both=await Promise.all([a(20).event('sit',{value:true},seatId),a(21).event('sit',{value:true},seatId)])
 const stood=await a(20).event('sit',{value:false})
 const stale=await a(20).event('sit',{value:true},seatId)
 await synced(teacher)
 check(both.every(v=>v.changed)&&stale.duplicate&&stale.rev===stood.rev&&!a(20).view.me.sit&&a(21).view.me.sit,
   '같은 요청 번호를 다른 학생은 사용 가능하고 늦은 재전송은 이후 착석 상태를 뒤집지 않음')
 const destinations=[[1,'yard'],[2,'town'],[3,'town'],[5,'hall'],[23,'town'],[24,'yard']]
 for(const [n,target] of destinations)for(const zone of ['hall','yard','town']){
    await a(n).event('zone',{zone})
    if(zone===target)break
 }
 const runA=randomUUID(),runB=randomUUID()
 await a(3).event('start',{item:'quest'},runA)
 await a(23).event('start',{item:'life'},runB)
 const spot={zone:'town',x:61.7,z:27.5,yaw:.1,move:false}
 await a(23).post('position',spot,204)
 await a(1).post('position',{zone:'yard',x:31,z:4,yaw:.61,move:true},204)
 const hello=await a(1).post('greet',{kind:'wave',zone:'yard'})
 const again=await a(1).post('greet',{kind:'wave',zone:'yard'})
 const ready=await synced(teacher)
 await wait(()=>a(24).moves.length&&a(24).greetings.length&&a(2).moves.length&&a(3).moves.length,'구역별 위치·인사 전달')
 const moved=live(main).filter(p=>p.moves.length),greeted=live(main).filter(p=>p.greetings.length)
 check(moved.length===3&&traffic.moves===3&&a(2).moves[0].id==='s23'&&a(3).moves[0].id==='s23'&&a(24).moves[0].id==='s01',
   '위치는 보낸 학생을 제외한 같은 방·같은 구역의 학생에게만 전달')
 check(hello.ok&&!again.ok&&greeted.length===2&&a(1).greetings.length===1&&a(24).greetings.length===1,
   '인사는 구역에 있는 두 명만 수신하고 즉시 반복한 요청은 억제')
 const startedReturns=new Map(ready.pupils.map(p=>[p.id,p.returnNo]))
 const detached=[2,3,23,24],lost=ms()
 await Promise.all(detached.map(i=>a(i).close()))
 await sleep(130)
 const offline=await a(2).event('home',{},homeId)
 check(offline.offline===true&&offline.ok===false,'연결이 닫힌 뒤 남아 있던 전송을 거부')
 const noticeId=randomUUID(),recallId=randomUUID()
 const notice=await teacher.event('broadcast',{text:getReady},noticeId)
 const msg=await synced(teacher)
 const recipients=live(main).filter(p=>p.view.broadcast?.text===getReady).length
 check(msg.count===24&&recipients===22&&students(main).length===20,'유예 중 접속 인원 24명 유지, 학생 20개와 교사·TV의 연결에 방송 도착')
 const call=await teacher.event('recall',{},recallId)
 const recalling=await synced(teacher)
 const due=recalling.returnAt
 check(recalling.mode==='recall'&&call.rev===notice.rev+1&&due>recalling.serverTime,'방송 이후 교실 복귀 예고가 열림')
 const hot=await new Listener(main,'student',23,a(23).pane).open()
 const newPane=await new Listener(main,'student',24).open()
 active.set(23,hot);active.set(24,newPane)
 const accepted=await newPane.join()
 const warmTime=ms()-lost
 check(warmTime<5500&&hot.view.me.activity?.id===runB&&hot.view.me.zone==='town'&&
    hot.view.me.position?.x===spot.x&&newPane.view.me.zone==='yard'&&accepted.duplicate&&
    [hot,newPane].every(p=>p.view.mode==='recall'&&p.view.returnAt===due&&p.view.broadcast?.text===getReady&&p.firstHadCard),
    '유예 안 같은 연결 번호와 새 번호의 재접속이 활동·위치·방송·복귀 시한을 유지')
 const denied=await newPane.event('zone',{zone:'town'},randomUUID(),409)
 assert.ok(denied.error)
 report.retries.finish=await retry(hot,'finish',{run:runB,kind:1},randomUUID())
 const current=await synced(teacher)
 check(hot.view.me.bag.filter(x=>x==='life').length===1&&current.logs.filter(v=>v.student==='s23'&&v.text==='곤충 관찰 완료').length===1,
    '유예 중 완료 요청을 세 번 보내도 보상·완료 기록은 각각 한 건')
 mark('유예 전 재접속',{msSinceClose:warmTime,restored:2})
 await wait(()=>teacher.view.count===22,'5.5초 경과 후 접속 해제',7300)
 const expired=await synced(teacher)
 const expiryTime=ms()-lost
 check(expired.mode==='recall'&&expiryTime>=5500&&expired.pupils.filter(p=>!p.online).map(p=>p.id).join(',')==='s02,s03'&&
   expired.doing.quest===0&&expired.logs.filter(v=>v.text==='접속 종료').length===2,
   '유예가 지난 두 사람만 접속 해제, 진행 중 퀘스트 정리')
 await teacher.event('broadcast',{text:finalMessage})
 await synced(teacher)
 const cold=await Promise.all([2,3].map(n=>new Listener(main,'student',n).open()))
 check(cold.every(p=>!p.view.me.online&&p.view.me.zone==='class'&&!p.view.me.activity&&!p.view.me.position&&p.firstHadCard&&
      p.view.returnAt===due&&p.view.mode==='recall'&&p.view.broadcast?.text===finalMessage),
      '긴 끊김 뒤 첫 상태에 대기 중 방송·복귀 시한·전시 포함, 오래된 위치와 활동은 없음')
 for(const p of cold)active.set(p.number,p)
 const rejoins=await Promise.all(cold.map(p=>p.join()))
 const returned=await synced(teacher)
 const coldTime=ms()-lost
 check(rejoins.every(v=>v.changed)&&returned.mode==='recall'&&returned.count===24&&a(2).view.me.photos.P9===card&&
    a(2).view.me.bag.includes('explore')&&a(2).view.me.shared.includes('explore')&&returned.seats[23]==='s02',
    '긴 끊김 뒤 재등교해도 보관함·공유·자리 유지')
 const ignored=[
   await a(3).event('finish',{run:runA}),
   await a(2).event('home',{},homeId),
   await a(2).event('share',{item:'explore'},shareId),
   await teacher.event('broadcast',{text:getReady},noticeId),
   await teacher.event('recall',{},recallId),await teacher.event('recall')
 ]
 const barrier=await synced(teacher)
 check(ignored.every(v=>!v.changed&&v.rev===returned.rev)&&barrier.returnAt===due&&barrier.broadcast.text===finalMessage&&
    a(2).view.me.returnNo===1&&!a(3).view.me.bag.includes('quest')&&barrier.shares.length===1,
    '기한 뒤 전달된 취소 활동과 늦은 재전송 여섯 건이 상태·공지·복귀 시한을 바꾸지 않음')
 report.reconnect={dropped:4,noticeWhileOffline:{studentStreams:20,allRecipients:recipients,presenceCount:msg.count},
   graceMs:5500,warm:{count:2,afterMs:warmTime},expired:{afterMs:expiryTime,count:2,remaining:expired.count},
   rejoined:{afterMs:coldTime,count:cold.length,online:returned.count,untilReturnMs:due-returned.serverTime},staleNoChange:ignored.length}
 mark('유예 후 복귀 대기 중 재등교',report.reconnect.rejoined)
 await wait(()=>teacher.view.mode==='free','실시간 복귀 시한 완료',11500)
 const gathered=await synced(teacher)
 const all=students(main)
 const elapsed=gathered.serverTime-(due-10000)
 const completed=all.filter(p=>p.view.me.online&&p.view.me.zone==='class'&&
   p.view.me.returnNo===startedReturns.get(p.id)+1&&p.view.me.activity===null&&p.view.me.position===null)
 check(gathered.count===24&&completed.length===24&&gathered.mode==='free'&&gathered.returnAt===0&&elapsed>=10000&&
   gathered.logs.filter(v=>v.text==='내 자리로 복귀').length===24&&tv.view.seats.filter(v=>v.online&&!v.seated).length===24,
   '24명 모두 시한 후 한 번씩 복귀, 진행 활동·좌표 제거')
 check(all.every(p=>p.view.me.look&&p.view.me.look.skin===1&&p.view.broadcast?.text===finalMessage&&p.view.shares[0].photo===card)&&
   gathered.pupils.find(p=>p.id==='s24').note===marker&&gathered.seats[1]==='s24'&&gathered.seats[23]==='s02',
   '교사 전용 메모와 교환한 좌석을 유지하며 모든 학생에게 최신 안내와 전시가 일치')
 const cast=live(main).length
 const clear=await teacher.event('clear')
 await synced(teacher)
 check(clear.changed&&live(main).every(p=>p.view.broadcast===null),'교사의 방송 내리기 결과를 연결 전체가 수신')
 const sideFinal=await synced(right)
 check(sideFinal.epoch===side.epoch&&sideFinal.rev===side.rev&&sideFinal.mode==='free'&&sideFinal.count===side.count&&
   sideFinal.broadcast.text===secondary&&sideFinal.shares.length===0&&sideFinal.season==='spring'&&
   live(other).every((p,i)=>p.revs.length===recordsBefore[i]&&!p.moves.length&&!p.greetings.length),
   '같은 학생·요청 번호를 쓴 옆 반의 상태와 방송에는 본반의 변경·이동·인사가 없음')
 const lastMain=teacher.view.rev
 await right.event('clear')
 const neighborEnd=await synced(right)
 await synced(teacher)
 check(rightTV.view.broadcast===null&&neighborEnd.rev===side.rev+1&&teacher.view.rev===lastMain,
   '옆 반에서만 보낸 변경도 본반 상태에 영향 없음')
 report.adjacent={activeStreams:3,teacherCount:side.count,simulatedByGame:4,startRev:side.rev,
    endBeforeOwnClear:sideFinal.rev,unwantedEvents:0,isolatedBothWays:true}
 report.recall={actualMs:elapsed,allOnline:gathered.count,returnedOnce:completed.length,
   reachedObservers:cast,finishedRevision:gathered.rev,finalRevision:lastMain,activityRemaining:gathered.pupils.filter(p=>p.activity).length,
   uniqueShares:gathered.shares.length,joins:gathered.logs.filter(v=>v.text==='등교했어요').length,exits:gathered.logs.filter(v=>v.text==='접속 종료').length}
 report.continuity=streams.map(p=>({room:p.room,role:p.role,slot:p.role==='student'?p.number:undefined,
    from:p.revs[0],to:p.revs.at(-1),received:p.revs.length,firstCard:p.firstHadCard}))
 check(report.continuity.every(p=>p.to-p.from+1===p.received)&&traffic.firstWithCard===26&&traffic.referencePictures>0,
    '모든 SSE 연결에서 상태 번호가 연속되고 늦은 합류 22건·복원 4건의 사진 사전이 독립적임')
 mark('교실 복귀와 옆 반 분리',report.recall)
 const end=await release()
 const serverAtEnd=await sourceHashes()
 check(end.hash===report.build.hash&&JSON.stringify(serverSource)===JSON.stringify(serverAtEnd),'시험 중 릴리스와 서버 소스 지문 동일')
}
let failure
try{
 await run()
 if(readerError)throw readerError
 assert.equal(stderr,'')
} catch(e){failure=e}
finally{
 await Promise.allSettled(streams.map(p=>p.close()))
 abandon()
 const [code,signal]=await exited
 report.shutdown={closed:child.exitCode!==null||child.signalCode!==null,code,signal,openStreams:traffic.live}
 report.durationMs=ms()
 if(failure||readerError)report.errors.push((failure??readerError).message.slice(0,470))
 if(stderr)report.errors.push('시험 서버 표준 오류 수신')
 report.ok=!report.errors.length&&report.shutdown.closed&&traffic.live===0
 await writeFile(resolve(out,'results.json'),JSON.stringify(report,null,2)+'\n')
 console.log('검증',report.checks.length,'성공',report.ok,'소요',report.durationMs,'ms',traffic,report.shutdown)
}
if(failure)throw failure
assert.equal(report.ok,true)
