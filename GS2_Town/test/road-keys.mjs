// node test/road-keys.mjs. 독립 개발 시험방에서 실제 학생 입력으로만 이동한다.
// 새로고침으로 동선이 바뀌지 않도록 시험 중에는 Vite의 모듈 교체를 받지 않는다.
import assert from 'node:assert/strict'
import {gameCrossings,gateWalks} from '../src/town/crossings.ts'
process.env.GS2_URL??='http://127.0.0.1:5304'
process.env.GS2_ROOM='test2'
process.env.GS2_EVIDENCE='evidence/road-fix'
const {harness,base,room,read,quick,depart,hold,walk,delay,follow,choose,waitState}=await import('./driver.mjs')
assert.match(base,/^http:\/\/127\.0\.0\.1:530[34]$/)
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(health.dev&&health.app==='gs2-town')
const state=()=>fetch(base+'/api/state?as=teacher&room='+room).then(r=>r.json())
const before=await state()
assert.ok(before.count===0&&before.mode==='free','다른 시험과 겹치지 않게 비어 있는 자유 활동 시험방을 사용합니다. '+JSON.stringify({count:before.count,mode:before.mode}))
const h=await harness('road-fix'),p=await h.browser.newPage({viewport:{width:1366,height:768}})
await p.routeWebSocket(url=>url.host===new URL(base).host,()=>{})
p.on('pageerror',error=>h.errors.push(error.message))
p.on('console',m=>{if(m.type()==='error')h.errors.push(m.text().slice(0,300))})
const report={host:base,room,chrome:h.browser.version(),points:[],errors:h.errors,passed:false}
const observe=async (name,shot=true)=>{
 const s=await read(p)
 report.points.push({name,x:s.hero.x,z:s.hero.z,zone:s.zone,prompt:s.prompt})
 console.log(name,s.hero.x.toFixed(2),s.hero.z.toFixed(2))
 if(shot)await h.shot(p,'play-'+name,170)
}
const go=async([x,z],r=.3)=>walk(p,{x,z},r,14000)
const {a,b}=gameCrossings[0]
try{
 await p.goto(base+'/student?qa=1&room='+room)
 await p.waitForFunction(()=>!!window.__gs2,null,{timeout:24000})
 await quick(p)
 await depart(p)
 const release=await hold(p,['Space'])
 try{await waitState(p,s=>s.hero.x>54.6,18500)}finally{await release()}
 await delay(250)
 await observe('gate')
 await go([56.7,-1.8])
 await go(gateWalks[0][0])
 await go(a)
 await observe('west')
 const half=[(a[0]+b[0])/2,(a[1]+b[1])/2]
 await go(half);await observe('middle')
 await go(b);await observe('east')
 await go(a);await observe('back')
 // 흰 띠에서 벗어나 북쪽 차도로 정면 접근한다. 멈추는 위치를 확인하고 다시 건넌다.
 await go([62,-13.2])
 const up=await hold(p,['d','s'])
 try{await delay(1480)}finally{await up()}
 await delay(180)
 await observe('road-blocked')
 const denied=await read(p)
 assert.ok(denied.hero.x>62.8&&denied.hero.x<63.65,'횡단부 바깥 차도 진입 차단')
 await go(a);await go(b)
 for(const [i,point]of gateWalks[1].entries()){
   await go(point,.26)
   if(i===4||i===8)await observe('arc-'+i)
 }
 await choose(p,'life');await follow(p,13000)
 await observe('flowers')
 const flowers=await read(p)
 assert.ok(flowers.point==='life'&&flowers.zone==='town')
 await choose(p,'desk')
 const returned=await follow(p,26500)
 await observe('returned')
 assert.equal(returned.zone,'yard')
 assert.equal(returned.prompt,'현관으로')
 const after=await state()
 assert.equal(after.shares.length,before.shares.length)
 assert.deepEqual(h.errors,[])
 report.passed=true
}catch(e){
 report.failure=String(e)
 await h.shot(p,'play-issue',20).catch(()=>{})
 throw e
}finally{
 await h.save('keyboard',report)
 await h.close()
}
