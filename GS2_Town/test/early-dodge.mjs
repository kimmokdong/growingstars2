// 실시간 전투에서 첫 타 도중 회피를 미리 누른 다음 손을 떼도 방향을 기억해야 한다.
import {base,room,harness,quick,read,waitState,delay,hold} from './driver.mjs'
import {reach} from './routes.mjs'
import assert from 'node:assert/strict'
const server=new URL(base)
assert.ok(room==='test'&&process.env.GS2_ROOM==='test'&&process.env.GS2_URL&&+server.port>5500&&
 server.hostname==='127.0.0.1'&&server.protocol==='http:')
const health=await fetch(base+'/api/health').then(r=>r.json())
assert.ok(!health.dev&&health.app==='gs2-town'&&health.port===+server.port)
const mode=process.argv.includes('--arena')?'arena1':'battle'
const h=await harness('renewal/final/dodge-'+mode,{viewport:{width:1024,height:768},hasTouch:true,isMobile:true})
const result={mode,version:h.browser.version(),errors:h.errors,passed:false}
const combat=s=>s.trial??s.field.foes
const data=s=>({x:s.hero.x,z:s.hero.z,action:s.hero.action,phase:s.hero.phase,attacks:combat(s)?.attacks,dodges:combat(s)?.dodges})
let p
try{
 const current=await h.state()
 assert.ok(!current.count&&current.mode==='free')
 p=await h.open('student')
 await quick(p)
 await reach(p,mode)
 const c=await p.context().newCDPSession(p)
 const center=async name=>{const b=await p.locator('#s-'+name).boundingBox();return {x:b.x+b.width/2,y:b.y+b.height/2}}
 const start=await center('stick'),right={x:start.x+46,y:start.y},dodge=await center('dodge')
 result.centers={before:start}
 await p.evaluate(()=>{
   window.points=[]
   for(const e of ['pointerdown','pointermove','pointerup'])document.addEventListener(e,ev=>{
     const rect=document.querySelector('#s-stick').getBoundingClientRect()
     window.points.push([ev.type,ev.target.id,ev.clientX,ev.clientY,rect.left+.5*rect.width,rect.top+.5*rect.height])
   },true)
 })
 const send=(type,...pts)=>c.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map((p,i)=>({...p,id:i+1}))})
 const arena=mode==='arena1'
 if(arena)await p.keyboard.press('j')
 else await p.locator('#s-attack').tap()
 const s=await waitState(p,q=>q.unlocked&&q.hero.action==='attack'&&combat(q)?.attacks===1,1900)
 result.centers.after=await center('stick')
 assert.deepEqual(result.centers.after,start,'전투가 시작돼도 스틱의 중심을 고정')
 if(arena){
   const release=await hold(p,['d'])
   try{await p.keyboard.press('k')}finally{await release()}
 }else{
   await send('touchStart',right)
   await send('touchStart',right,dodge)
   await send('touchEnd')
 }
 const cutoff=arena?.36:.50
 result.before=data(s)
 result.release=data(await read(p))
 result.points=await p.evaluate(()=>window.points)
 console.log('입력',result.before.phase,result.release.phase,result.centers)
 assert.ok(result.release.action==='attack'&&result.release.phase<=cutoff,'회피 허용 구간 전에 손을 뗐는지 검사')
 const inMotion=await waitState(p,q=>combat(q)?.dodges===1&&q.hero.action==='dodge',1400)
 result.moving=data(inMotion)
 // 대기 중에 다시 눌러도 연속 회피가 실행되지 않는다.
 await p.keyboard.press('k')
 await h.shot(p,'evade',36)
 const end=await waitState(p,q=>q.hero.action!=='dodge',1600)
 result.landing=data(end)
 const dx=end.hero.x-s.hero.x,dz=end.hero.z-s.hero.z
 console.log('도착',result.landing,dx,dz)
 assert.ok(dx>.76&&dz<-.76&&Math.abs(dx+dz)<.39,'스틱을 놓아도 오른쪽 방향으로 회피')
 await delay(580)
 const final=await read(p)
 result.final=data(final)
 assert.equal(combat(final)?.dodges,1)
 assert.equal(combat(final)?.attacks,1)
 assert.deepEqual(h.errors,[])
 result.passed=true
}finally{
 if(p&&!result.passed)result.last=await read(p).then(data).catch(()=>null)
 await h.save('results',result);await h.close()
}
