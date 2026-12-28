// node test/one.mjs visit-street --stable [--paper]
// 운영 포트에서 실행할 수 없다. 학생 UI의 셔틀을 타고, 지도 안내와 WASD 입력으로 걷는다.
import assert from 'node:assert/strict'
import {camera} from './tour-clip.mjs'
const film=camera()
import {base,room,harness,quick,read,screenDir,hold,choose,delay} from './driver.mjs'
import {reach} from './routes.mjs'
const server=new URL(base)
assert.ok(process.env.GS2_URL&&room==='test'&&process.env.GS2_ROOM==='test'&&
 server.protocol==='http:'&&server.hostname==='127.0.0.1'&&+server.port>5500)
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(!health.dev&&health.app==='gs2-town'&&health.port===+server.port)
const paper=process.argv.includes('--paper'),mode=paper?'paper':'rail'
const h=await harness('renewal/final/'+mode,{viewport:{width:1540,height:792}})
const report={health,mode,browser:h.browser.version(),passed:false,walk:[],errors:h.errors}
let p
// 걷는 구간의 반 걸음 앞을 보고 여덟 방향 중 하나를 누른다. 마지막 꼭짓점만
// 바라보면 비스듬한 보도에서 대각선 입력이 늦어져 물가나 연석으로 빠질 수 있다.
async function steer(x,z){
 const start=Date.now(),a=(await read(p)).hero,dx=x-a.x,dz=z-a.z,len=Math.hypot(dx,dz)
 let release=async()=>{},last='',s
 try{
   while(Date.now()-start<18000){
     s=await read(p)
     const b=s.hero,d=Math.hypot(x-b.x,z-b.z)
     if(d<.139)return s
     const at=Math.min(1,((b.x-a.x)*dx+(b.z-a.z)*dz+len*.54)/(len*len))
     const keys=screenDir(a.x+at*dx-b.x,a.z+at*dz-b.z)
     if(d<.93)keys.push('Shift')
     if(last!==keys.join()){await release();last=keys.join();release=await hold(p,keys)}
     await delay(27)
   }
   throw Error('보행 접근 실패 '+JSON.stringify({x,z,from:[a.x,a.z],hero:s.hero}))
 }finally{await release()}
}
async function move(x,z,shot){
 if(shot==='street'||shot==='rise')await film.begin(p,mode)
 const s=await steer(x,z)
 const event={x:s.hero.x,z:s.hero.z,prompt:s.prompt,shot}
 report.walk.push(event)
 assert.ok(s.unlocked&&s.zone==='town'&&!s.activity,'그대로 걸어 다니는 필드')
 if(shot){
   await h.shot(p,shot,280)
   console.log(shot,event.x.toFixed(2),event.z.toFixed(2),event.prompt||'')
 }
}
const plaza=[[-511,-516],[-539,-506],[-543,-492],[-548,-491],[-583,-490],[-588,-477],[-594,-477],[-630,-471],[-662,-458],[-664,-442],[-677,-435],[-687,-434],[-687,-428],[-699,-392,'street'],[-701.42,-390.28,'shop']]
const bridge=[[574,-101],[573,-107],[573,-143],[574,-179],[574,-215],[575,-238.92],[587,-238.98],[604,-239.01],[611,-239],[614,-241],[614,-248],[615,-247.84],[621,-247.73,'rise'],[628,-247.55,'north'],[638,-247.2],[646,-247,'end']]
try{
 const start=await h.state()
 assert.ok(!start.count&&start.mode==='free')
 p=await h.open('student')
 await quick(p)
 const s=await reach(p,paper?'bus2':'bus4')
 console.log('정류장',s.hero.x.toFixed(2),s.hero.z.toFixed(2))
 await choose(p,'none')
 for(const step of paper?plaza:bridge)await move(...step)
 await film.finish()
 if(paper){
   await p.keyboard.press('e');await delay(380)
   const after=await read(p)
   assert.ok(after.zone==='town'&&after.unlocked&&!after.activity&&!/상점|상가|입장|구매/.test(after.prompt))
   await h.shot(p,'outside')
 }else{
   for(const step of [[639,-247.2],[629,-247.55,'back'],[615,-247.81],[614,-248],[614,-244,'lower'],[614,-238],[616,-239],[620,-238.9],[628,-238.68,'south'],[639,-238.3],[646,-238.1,'exit']])await move(...step)
 }
 assert.deepEqual(h.errors,[])
 report.passed=true
} catch(error){
 if(p){
   await h.shot(p,'problem',50).catch(()=>{})
   const last=await read(p).catch(()=>null)
   if(last)report.last={hero:last.hero,prompt:last.prompt,zone:last.zone,nav:last.nav,point:last.point,goal:last.goal}
 }
 throw error
}finally{await film.finish();await h.save('results',report);await h.close()}
