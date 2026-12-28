// node test/one.mjs class-pages --stable
// 학생마다 새 브라우저 컨텍스트를 만든다. 같은 PC와 GPU를 공유하므로 학교 24대의 FPS가 아니다.
import {base,room,harness,teacher,submit,btn,quick,read,waitState,delay} from './driver.mjs'
import {freemem} from 'node:os'
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const host=new URL(base)
assert.ok(process.env.GS2_URL&&room==='test'&&process.env.GS2_ROOM==='test'&&
 host.hostname==='127.0.0.1'&&host.protocol==='http:'&&+host.port>5500&&process.argv.includes('--stable'))
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(health.port===Number(host.port)&&!health.dev&&health.app==='gs2-town')
const build=JSON.parse(await readFile('dist/release.json','utf8')).hash
const lab='class24',tag='room='+lab
const free=()=>Math.round(freemem()/2**20)
const guard=()=>assert.ok(free()>5300,'여유 메모리가 적어 가상 교실 확대 중단')
guard()
const viewport={width:1024,height:768}
const h=await harness('renewal/final/pages24',{viewport})
const {open,state,shot,browser}=h
const report={build,version:browser.version(),viewport,room:lab,hardware:'한 컴퓨터에서 격리된 Chrome 세션',logical:0,
 phases:[],sessions:0,errors:h.errors,warnings:h.warnings,passed:false}
const students=[]
const clock=()=>performance.now()
const now=()=>Math.round(clock())
const quant=(nums,t)=>nums.slice().sort((a,b)=>a-b)[Math.min(nums.length-1,Math.floor(nums.length*t))]
const all=fn=>Promise.all(students.map(fn))
async function waitAll(fn,label,timeout=24000){
 const until=clock()+timeout
 while(clock()<until){
   const views=await all(read)
   if(views.every(fn))return views
   await delay(150)
 }
 throw Error('대기 초과 '+label)
}
async function join(i){
 guard()
 const id='s'+String(i).padStart(2,'0')
 const p=await open('student',tag+'&who='+id)
 p.setDefaultTimeout(18000)
 p.on('crash',()=>h.errors.push(id+' 렌더러 중단'))
 await quick(p)
 await waitState(p,s=>s.zone==='class'&&s.playing&&s.unlocked,12000)
 return p
}
async function sample(p){
 return p.evaluate(async()=>new Promise(resolve=>{
   const frames=[]
   let prev,start
   function take(t){
     if(start===undefined)start=t
     if(prev!==undefined&&t>prev)frames.push(t-prev)
     prev=t
     if(t-start<2350||!frames.length){requestAnimationFrame(take);return}
     const {actors,calls,triangles}=window.__gs2.read().stats
     frames.sort((a,b)=>a-b)
     resolve({actors,calls,triangles,hz:+(1000*frames.length/(t-start)).toFixed(1),p95ms:+frames[Math.floor(frames.length*.95)].toFixed(1)})
   }
   requestAnimationFrame(take)
 }))
}
async function check(count){
 await waitAll(s=>s.stats.actors===count&&s.peers.length===count-1&&s.unlocked,'학생 '+count+'명 수신')
 const a=await state('teacher',lab)
 assert.equal(a.count,count)
 assert.equal(a.pupils.filter(p=>p.online&&!p.simulation).length,count)
 assert.equal(a.pupils.filter(p=>p.simulation).length,0)
 await delay(510)
 const rows=await all(sample)
 assert.ok(rows.every(r=>r.actors===count&&r.calls>0&&r.triangles>0))
 const hz=rows.map(r=>r.hz)
 const q={count,minHz:Math.min(...hz),medianHz:quant(hz,.5),maxHz:Math.max(...hz),freeMiB:free(),sessions:rows}
 report.phases.push(q)
 report.sessions=count
 console.log('등교',count,'학생 창',q.medianHz,'Hz',q.freeMiB,'MiB')
 guard()
 await shot(students[0],'class-'+count)
}
try{
 const regular=await state('teacher','demo')
 const t=await open('teacher',tag,{viewport:{width:1280,height:720}})
 const tv=await open('tv',tag,{viewport:{width:1366,height:768}})
 assert.equal((await state('teacher',lab)).count,0)
 const notice='책상에서 한빛마을 지도를 확인해요.'
 for(const goal of [2,6,12,24]){
   while(students.length<goal){
     const first=students.length+1
     const pair=await Promise.all([join(first),join(first+1)])
     students.push(...pair)
   }
   await check(goal)
   if(goal===12){
     await teacher(t,'broadcast')
     await t.locator('#t-dialog [name=text]').fill(notice)
     await submit(t)
     await all(p=>p.locator('#s-broadcast',{hasText:notice}).waitFor())
   }
 }
 assert.equal(new Set(students.map(p=>p.context())).size,24)
 await all(p=>p.locator('#s-broadcast',{hasText:notice}).waitFor())
 await tv.locator('#v-bottom',{hasText:notice}).waitFor()
 report.late=12
 await shot(students.at(-1),'late')
 await teacher(t,'clear')
 await all(p=>p.locator('#s-broadcast',{hasText:notice}).waitFor({state:'hidden'}))
 await all(async p=>{
   await p.keyboard.press('e')
   await btn(p,'sit')
   await waitState(p,s=>s.hero.sit,15000)
 })
 await waitAll(s=>s.hero.sit&&s.stats.actors===24,'전원 착석')
 const seats=await state('tv',lab)
 report.seated=seats.seats.filter(s=>s.seated).length
 assert.equal(report.seated,24)
 await shot(students[7],'seated')
 await shot(t,'teacher')
 await shot(tv,'tv')
 const text='한빛마을에서 만난 가게 한 곳을 떠올려요.'
 await teacher(t,'broadcast')
 await t.locator('#t-dialog [name=text]').fill(text)
 const start=now()
 await submit(t)
 const transmission=await Promise.all([...students,tv].map(async p=>{
   await p.locator(p===tv?'#v-bottom':'#s-broadcast',{hasText:text}).waitFor()
   return now()-start
 }))
 report.notice={delivered:transmission.length,p50ms:quant(transmission,.5),p95ms:quant(transmission,.95),maxMs:Math.max(...transmission)}
 await shot(tv,'notice')
 await teacher(t,'clear')
 const since=now()
 await teacher(t,'recall')
 await waitAll(s=>s.mode==='recall','복귀 예고')
 await waitAll(s=>s.mode==='lesson'&&s.zone==='class'&&s.stats.actors===24,'전원 복귀')
 const returned=await state('teacher',lab)
 report.recall={elapsed:now()-since,students:returned.pupils.filter(v=>v.zone==='class'&&v.online&&v.returnNo>0).length}
 assert.equal(report.recall.students,24)
 assert.equal((await state('teacher','demo')).rev,regular.rev)
 assert.equal(returned.count,24)
 assert.deepEqual(h.errors,[])
 assert.ok(!h.warnings.some(w=>/CONTEXT_LOST|too many active webgl/i.test(w)))
 await shot(students[0],'returned')
 report.passed=true
 console.log(report.notice,report.recall)
}finally{
 await h.save('results',report)
 await h.close()
}
