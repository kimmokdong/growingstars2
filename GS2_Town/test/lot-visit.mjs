// 시험 학급에서 운영판과 같은 학생 조작으로 719동 모서리, 북쪽 건널목, 단지 상가를 지난다.
import assert from 'node:assert/strict'
import {camera} from './tour-clip.mjs'
const film=camera()
import {base,room,harness,quick,depart,choose,delay,waitState,hold,read,walk} from './driver.mjs'
const url=new URL(base)
assert.ok(process.env.GS2_ROOM==='test'&&room==='test'&&url.hostname==='127.0.0.1'&&+url.port>5500)
const health=await (await fetch(base+'/api/health')).json()
assert.ok(!health.dev&&health.app==='gs2-town'&&health.port===+url.port)
const h=await harness('renewal/walk',{viewport:{width:1648,height:768}})
let p
const report={browser:h.browser.version(),health,steps:[],passed:false}
async function visit(x,z,shot){
 if(x===-1&&z===-74)await film.begin(p,'apartment')
 if(x===63.057)await film.begin(p,'crossing')
 if(shot==='shop-street')await film.begin(p,'academy')
 const s=await walk(p,{x,z},shot ? .18 : .28,15500)
 const pt={x:s.hero.x,z:s.hero.z,zone:s.zone,prompt:s.prompt,shot}
 report.steps.push(pt)
 console.log(x,z,pt.zone,pt.prompt,shot||'')
 assert.ok(s.zone==='town'&&s.unlocked&&!s.activity)
 if(shot)await h.shot(p,shot,380)
 if(shot==='719-hud'||x===78||shot==='dojang')await film.finish()
}
try{
 const state=await h.state()
 assert.ok(!state.count&&state.mode==='free')
 p=await h.open('student')
 await quick(p);await depart(p)
 const stop=await hold(p,['Space'])
 try{await waitState(p,s=>s.hero.x>54.6,28000)}finally{await stop()}
 await delay(165)
 await choose(p,'none')
 // 구현된 길찾기가 산출한 도보 경로를 따라간다. 카메라·좌표·게임 상태를 변경하지 않는다.
 for(const pt of [[56.7,-1.8],[59,-18],[59,-49],[57,-56],[21,-59],[13,-59],[1,-64],[1,-70],[-1,-74],[-1,-85],[3.75,-84.72,'719-hud'],[11,-89],[47,-89],[63.057,-86.062,'cross-start'],[67.85,-86.002,'crossing'],[72.637,-85.942],[78,-88],[91,-88],[95,-70,'shop-street'],[94.3,-70,'academy'],[92,-72.62,'dojang']])await visit(...pt)
 const s=await read(p)
 await p.keyboard.press('e')
 await delay(380)
 const after=await read(p)
 assert.equal(after.zone,'town')
 assert.ok(!s.activity&&!after.activity&&after.unlocked&&!/상점|상가|입장|구매/.test(after.prompt))
 await h.shot(p,'shop-e',100)
 report.prompt=after.prompt
 assert.deepEqual(h.errors,[])
 report.passed=true
} catch(e) {
 if(p)await h.shot(p,'problem',65).catch(()=>{})
 throw e
} finally {
 await film.finish()
 await h.save('results',report)
 await h.close()
}
